alter table public.profiles
  add column if not exists plan_expires_at timestamptz;

create table if not exists public.payment_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan public.plan_name not null check (plan in ('pro', 'team')),
  amount integer generated always as (
    case plan when 'pro' then 25000 when 'team' then 70000 else 0 end
  ) stored,
  proof_path text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create unique index if not exists payment_requests_one_pending_per_user_idx
  on public.payment_requests(user_id) where status = 'pending';
create index if not exists payment_requests_created_at_idx
  on public.payment_requests(created_at desc);

alter table public.payment_requests enable row level security;
revoke all on public.payment_requests from anon, authenticated;
grant select on public.payment_requests to authenticated;
grant insert (user_id, plan) on public.payment_requests to authenticated;
grant update (proof_path) on public.payment_requests to authenticated;
grant all on public.payment_requests to service_role;

drop policy if exists "Users read own payment requests" on public.payment_requests;
create policy "Users read own payment requests" on public.payment_requests
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users create own payment requests" on public.payment_requests;
create policy "Users create own payment requests" on public.payment_requests
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'pending'
    and proof_path is null
    and plan in ('pro', 'team')
  );

drop policy if exists "Users attach proof to own pending payment" on public.payment_requests;
create policy "Users attach proof to own pending payment" on public.payment_requests
  for update to authenticated
  using ((select auth.uid()) = user_id and status = 'pending')
  with check (
    (select auth.uid()) = user_id
    and status = 'pending'
    and (
      proof_path is null
      or proof_path ~ ('^' || user_id::text || '/' || id::text || '/proof\.(jpg|jpeg|png|webp)$')
    )
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs', 'payment-proofs', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Users upload own payment proofs" on storage.objects;
create policy "Users upload own payment proofs" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.payment_requests p
      where p.id::text = (storage.foldername(name))[2]
        and p.user_id = (select auth.uid())
        and p.status = 'pending'
    )
  );

drop policy if exists "Users replace own pending payment proofs" on storage.objects;
create policy "Users replace own pending payment proofs" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.payment_requests p
      where p.id::text = (storage.foldername(name))[2]
        and p.user_id = (select auth.uid())
        and p.status = 'pending'
    )
  )
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.payment_requests p
      where p.id::text = (storage.foldername(name))[2]
        and p.user_id = (select auth.uid())
        and p.status = 'pending'
    )
  );

drop policy if exists "Users read own payment proofs" on storage.objects;
create policy "Users read own payment proofs" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.payment_requests p
      where p.id::text = (storage.foldername(name))[2]
        and p.user_id = (select auth.uid())
    )
  );

create or replace function public.prevent_profile_privilege_changes()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() = old.id and (
    new.role is distinct from old.role
    or new.plan is distinct from old.plan
    or new.plan_expires_at is distinct from old.plan_expires_at
  ) then
    raise exception 'Profile role and plan can only be changed by an administrator';
  end if;
  return new;
end;
$$;

create or replace function public.review_payment_request(p_request_id uuid, p_decision text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.payment_requests%rowtype;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_decision is null or p_decision not in ('approved', 'rejected') then
    raise exception 'A valid payment decision is required';
  end if;

  select * into v_request
  from public.payment_requests
  where id = p_request_id
  for update;
  if not found or v_request.status <> 'pending' then
    raise exception 'Payment request is missing or already reviewed';
  end if;
  if p_decision = 'approved' then
    if v_request.proof_path is null then
      raise exception 'Payment proof is required before approval';
    end if;
    update public.profiles
    set plan = v_request.plan,
        plan_expires_at = greatest(coalesce(plan_expires_at, now()), now()) + interval '30 days',
        updated_at = now()
    where id = v_request.user_id;
    if not found then
      raise exception 'Payment owner profile was not found';
    end if;
  end if;

  update public.payment_requests
  set status = p_decision, reviewed_at = now()
  where id = p_request_id;
end;
$$;

revoke all on function public.review_payment_request(uuid, text) from public, anon, authenticated;
grant execute on function public.review_payment_request(uuid, text) to service_role;

create or replace function public.consume_ai_quota()
returns table (allowed boolean, used integer, monthly_limit integer)
language plpgsql security definer set search_path = '' as $$
declare
  current_user_id uuid := auth.uid();
  current_month date := date_trunc('month', now())::date;
  quota integer;
  current_count integer;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  select case
      when plan_expires_at is not null and plan_expires_at <= now() then 5
      else case plan when 'free' then 5 when 'pro' then 200 when 'team' then 1000 end
    end
    into quota
  from public.profiles
  where id = current_user_id;
  if quota is null then
    raise exception 'User profile not found';
  end if;

  insert into public.ai_usage (user_id, month, usage_count)
  values (current_user_id, current_month, 1)
  on conflict (user_id, month) do update
    set usage_count = public.ai_usage.usage_count + 1
    where public.ai_usage.usage_count < quota
  returning public.ai_usage.usage_count into current_count;

  if current_count is null then
    select usage_count into current_count from public.ai_usage
      where user_id = current_user_id and month = current_month;
    return query select false, current_count, quota;
  else
    return query select true, current_count, quota;
  end if;
end;
$$;

revoke all on function public.consume_ai_quota() from public;
grant execute on function public.consume_ai_quota() to authenticated;
