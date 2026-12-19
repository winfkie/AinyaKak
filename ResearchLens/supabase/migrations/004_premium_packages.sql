alter table public.payment_requests
  rename column amount to legacy_amount;
alter table public.payment_requests
  alter column legacy_amount drop expression;
alter table public.payment_requests
  add column billing_period text not null default 'legacy'
    check (billing_period in ('daily', 'monthly', 'legacy'));
alter table public.payment_requests
  add column amount integer generated always as (
    case billing_period
      when 'daily' then 1500
      when 'monthly' then 30000
      else legacy_amount
    end
  ) stored;

revoke insert on public.payment_requests from authenticated;
revoke insert (user_id, plan) on public.payment_requests from authenticated;
grant insert (user_id, plan, billing_period) on public.payment_requests to authenticated;

drop policy if exists "Users create own payment requests" on public.payment_requests;
create policy "Users create own payment requests" on public.payment_requests
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'pending'
    and proof_path is null
    and plan = 'pro'
    and billing_period in ('daily', 'monthly')
  );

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
    set plan = case
          when v_request.billing_period = 'legacy' then v_request.plan
          else 'pro'::public.plan_name
        end,
        plan_expires_at = greatest(coalesce(plan_expires_at, now()), now())
          + case when v_request.billing_period = 'daily'
            then interval '1 day'
            else interval '30 days'
          end,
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

create or replace function public.has_active_paid_plan()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and (
        role = 'admin'
        or (
          plan <> 'free'
          and (plan_expires_at is null or plan_expires_at > now())
        )
      )
  );
$$;

revoke all on function public.has_active_paid_plan() from public;
grant execute on function public.has_active_paid_plan() to authenticated;

drop policy if exists "Own projects" on public.projects;
create policy "Own projects" on public.projects
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Own research outputs" on public.research_outputs;
create policy "Own research outputs" on public.research_outputs
  for all to authenticated
  using ((select auth.uid()) = user_id and public.has_active_paid_plan())
  with check ((select auth.uid()) = user_id and public.has_active_paid_plan());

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
      when role = 'admin' then 1000
      when plan_expires_at is not null and plan_expires_at <= now() then 0
      when plan = 'free' then 0
      when plan = 'pro' then 200
      when plan = 'team' then 1000
      else 0
    end
    into quota
  from public.profiles
  where id = current_user_id;
  if quota is null then
    raise exception 'User profile not found';
  end if;

  if quota = 0 then
    select coalesce((
      select usage_count from public.ai_usage
      where user_id = current_user_id and month = current_month
    ), 0) into current_count;
    return query select false, current_count, quota;
    return;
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
