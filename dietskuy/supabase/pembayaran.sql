-- =====================================================================
-- dietskuy — pembayaran Premium (SumoPod Managed Payment, sandbox)
--
-- Cara menjalankan:
--   1. Supabase Dashboard -> SQL Editor -> New query.
--   2. Tempel seluruh isi file ini, lalu klik Run.
--   3. Jalankan setelah supabase/schema.sql (butuh tabel subscriptions).
--
-- File ini aman dijalankan berulang kali (idempotent).
--
-- Isi:
--   1. Tabel payments (satu baris per pesanan)
--   2. RLS: pengguna hanya boleh membaca miliknya
--   3. aktifkan_premium()  -> dipanggil webhook, atomik & idempoten
--   4. tandai_pembayaran() -> failed/expired, hanya dari pending
--   5. Izin: hanya service_role yang boleh mengeksekusi fungsi di atas
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Tabel payments
-- ---------------------------------------------------------------------

create table if not exists public.payments (
  order_id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  amount integer not null check (amount > 0),
  status text not null default 'pending'
    check (status in ('pending', 'completed', 'failed', 'expired')),
  payment_id text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index if not exists payments_user_created_idx
  on public.payments (user_id, created_at desc);

-- ---------------------------------------------------------------------
-- 2. Row Level Security
--    Pengguna hanya boleh MEMBACA pesanannya sendiri.
--    Tidak ada policy INSERT/UPDATE/DELETE dan izin tulis dicabut,
--    jadi browser tidak bisa memalsukan status atau nominal.
--    Baris dibuat dan diubah dari server memakai service role key.
-- ---------------------------------------------------------------------

alter table public.payments enable row level security;

revoke all on public.payments from anon, authenticated;
grant select on public.payments to authenticated;
-- service role tidak terkena RLS; izinnya diberikan eksplisit.
grant select, insert, update on public.payments to service_role;

drop policy if exists "baca pembayaran sendiri" on public.payments;
create policy "baca pembayaran sendiri"
  on public.payments
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------
-- 3. Aktivasi premium: atomik + idempoten
--
--    - Kunci baris order (for update) supaya dua webhook bersamaan
--      tidak bisa menambah 120 hari.
--    - Nominal wajib 29.000 dan wajib sama dengan yang tersimpan.
--    - Order yang sudah completed tidak menambah hari lagi.
--    - premium_until = greatest(now(), premium_until) + 60 hari.
--
--    Mengembalikan: status, premium_until, sudah_aktif (true kalau
--    order ini memang sudah completed sebelumnya).
-- ---------------------------------------------------------------------

drop function if exists public.aktifkan_premium(text, text, integer);

create function public.aktifkan_premium(
  p_order_id text,
  p_payment_id text default null,
  p_amount integer default null
)
returns table (status text, premium_until timestamptz, sudah_aktif boolean)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.payments%rowtype;
  v_until timestamptz;
begin
  if p_order_id is null or length(trim(p_order_id)) = 0 then
    raise exception 'order_id kosong' using errcode = '22000';
  end if;

  select * into v_order
    from public.payments
   where order_id = p_order_id
     for update;

  if not found then
    raise exception 'order % tidak ditemukan', p_order_id using errcode = 'P0002';
  end if;

  -- Nominal harus persis harga Premium.
  if v_order.amount <> 29000 then
    raise exception 'nominal order % tidak cocok', p_order_id using errcode = '22000';
  end if;

  -- Kalau webhook mengirim nominal, harus sama dengan yang tersimpan.
  if p_amount is not null and p_amount <> v_order.amount then
    raise exception 'nominal dari webhook tidak cocok dengan order %', p_order_id
      using errcode = '22000';
  end if;

  -- Sudah pernah diaktifkan: jangan tambah hari lagi.
  if v_order.status = 'completed' then
    select s.premium_until into v_until
      from public.subscriptions s
     where s.user_id = v_order.user_id;

    return query select v_order.status, v_until, true;
    return;
  end if;

  update public.payments
     set status = 'completed',
         payment_id = coalesce(p_payment_id, payment_id),
         paid_at = coalesce(paid_at, now())
   where order_id = p_order_id;

  insert into public.subscriptions (user_id, premium_until)
  values (v_order.user_id, now() + interval '60 days')
  on conflict (user_id) do update
     set premium_until =
       greatest(coalesce(public.subscriptions.premium_until, now()), now()) + interval '60 days';

  -- Dibaca terpisah supaya nama kolom tidak bentrok dengan nama kolom keluaran.
  select s.premium_until into v_until
    from public.subscriptions s
   where s.user_id = v_order.user_id;

  return query select 'completed'::text, v_until, false;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Tandai gagal/kedaluwarsa — hanya kalau masih pending
--    Mengembalikan status akhir baris tersebut.
-- ---------------------------------------------------------------------

drop function if exists public.tandai_pembayaran(text, text, text);

create function public.tandai_pembayaran(
  p_order_id text,
  p_status text,
  p_payment_id text default null
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_status text;
begin
  if p_status is null or p_status not in ('failed', 'expired') then
    raise exception 'status % tidak didukung', p_status using errcode = '22000';
  end if;

  update public.payments
     set status = p_status,
         payment_id = coalesce(p_payment_id, payment_id)
   where order_id = p_order_id
     and status = 'pending'
  returning status into v_status;

  -- Tidak berubah (sudah completed/failed/expired): laporkan status aslinya.
  if v_status is null then
    select p.status into v_status
      from public.payments p
     where p.order_id = p_order_id;

    if v_status is null then
      raise exception 'order % tidak ditemukan', p_order_id using errcode = 'P0002';
    end if;
  end if;

  return v_status;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Izin fungsi: hanya service_role (server), bukan browser
-- ---------------------------------------------------------------------

revoke all on function public.aktifkan_premium(text, text, integer)
  from public, anon, authenticated;
revoke all on function public.tandai_pembayaran(text, text, text)
  from public, anon, authenticated;

grant execute on function public.aktifkan_premium(text, text, integer) to service_role;
grant execute on function public.tandai_pembayaran(text, text, text) to service_role;

-- ---------------------------------------------------------------------
-- 6. Cek cepat setelah Run
-- ---------------------------------------------------------------------

-- select tablename, rowsecurity from pg_tables
--   where schemaname = 'public' and tablename = 'payments';

-- select p.proname,
--        has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_boleh,
--        has_function_privilege('service_role',  p.oid, 'EXECUTE') as service_role_boleh
--   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--  where n.nspname = 'public' and p.proname in ('aktifkan_premium', 'tandai_pembayaran');
