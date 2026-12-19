alter table public.payment_requests
  add column if not exists provider text,
  add column if not exists provider_order_id text,
  add column if not exists provider_reference text,
  add column if not exists provider_payment_url text,
  add column if not exists provider_status text,
  add column if not exists webhook_received_at timestamptz;

create unique index if not exists payment_requests_provider_order_id_idx
  on public.payment_requests(provider_order_id)
  where provider_order_id is not null;

create or replace function public.activate_provider_payment(
  p_request_id uuid,
  p_provider_status text
)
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
  if p_provider_status is null or p_provider_status not in ('completed', 'success', 'paid') then
    raise exception 'Payment is not completed';
  end if;

  select * into v_request
  from public.payment_requests
  where id = p_request_id
  for update;
  if not found or v_request.status <> 'pending' then
    raise exception 'Payment request is missing or already reviewed';
  end if;

  update public.profiles
  set plan = 'pro'::public.plan_name,
      plan_expires_at = greatest(coalesce(plan_expires_at, now()), now())
        + case when v_request.billing_period = 'daily'
          then interval '24 hours'
          else interval '30 days'
        end,
      updated_at = now()
  where id = v_request.user_id;
  if not found then
    raise exception 'Payment owner profile was not found';
  end if;

  update public.payment_requests
  set status = 'approved',
      provider_status = p_provider_status,
      webhook_received_at = now(),
      reviewed_at = now()
  where id = p_request_id;
end;
$$;

revoke all on function public.activate_provider_payment(uuid, text) from public, anon, authenticated;
grant execute on function public.activate_provider_payment(uuid, text) to service_role;
