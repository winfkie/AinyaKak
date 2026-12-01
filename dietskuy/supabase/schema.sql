-- =====================================================================
-- dietskuy — skema Supabase (profiles, photo_usage, subscriptions)
--
-- Cara menjalankan:
--   1. Buka Supabase Dashboard -> SQL Editor -> New query.
--   2. Tempel seluruh isi file ini, lalu klik Run.
--   3. Cek Authentication -> Providers -> Email aktif.
--      Kalau "Confirm email" menyala, pengguna harus klik tautan di email
--      sebelum bisa masuk (aplikasi sudah menangani pesannya).
--   4. Authentication -> URL Configuration:
--        Site URL            : http://localhost:3000
--        Redirect URLs       : http://localhost:3000/auth/konfirmasi
--      Ganti dengan domain asli saat sudah online.
--
-- File ini aman dijalankan berulang kali (idempotent).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Tabel
-- ---------------------------------------------------------------------

-- Satu baris per pengguna. Dibuat otomatis oleh trigger di bawah.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Pemakaian fitur foto: satu baris per pengguna per hari.
create table if not exists public.photo_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  usage_date date not null default (timezone('utc', now()))::date,
  jumlah integer not null default 0 check (jumlah >= 0),
  primary key (user_id, usage_date)
);

-- Status premium. premium_until NULL atau sudah lewat = bukan premium.
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  premium_until timestamptz
);

-- ---------------------------------------------------------------------
-- 2. Row Level Security
--    Pengguna hanya boleh MEMBACA barisnya sendiri.
--    Tidak ada policy INSERT/UPDATE/DELETE, dan izin tulis dicabut,
--    jadi browser tidak bisa mengubah jumlah pemakaian atau premium_until.
-- ---------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.photo_usage enable row level security;
alter table public.subscriptions enable row level security;

-- Cabut semua izin bawaan, lalu beri baca saja.
revoke all on public.profiles, public.photo_usage, public.subscriptions from anon, authenticated;
grant select on public.profiles, public.photo_usage, public.subscriptions to authenticated;

drop policy if exists "baca profil sendiri" on public.profiles;
create policy "baca profil sendiri"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "baca pemakaian sendiri" on public.photo_usage;
create policy "baca pemakaian sendiri"
  on public.photo_usage
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "baca langganan sendiri" on public.subscriptions;
create policy "baca langganan sendiri"
  on public.subscriptions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------
-- 3. Profil otomatis saat pengguna baru mendaftar
-- ---------------------------------------------------------------------

create or replace function public.buat_profil()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists buat_profil_setelah_daftar on auth.users;
create trigger buat_profil_setelah_daftar
  after insert on auth.users
  for each row execute function public.buat_profil();

-- Isi profil untuk pengguna yang sudah ada sebelum file ini dijalankan.
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 4. Pencatat pemakaian foto
--    Dipanggil dari server (app/api/foto/route.ts) sebagai pengguna yang
--    sedang login. SECURITY DEFINER membuat fungsi ini boleh menulis ke
--    photo_usage walau RLS hanya mengizinkan baca untuk pengguna biasa.
--    Tidak ada service role key di mana pun.
-- ---------------------------------------------------------------------

create or replace function public.catat_pemakaian_foto()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  total integer;
begin
  if uid is null then
    raise exception 'harus login' using errcode = '28000';
  end if;

  insert into public.photo_usage (user_id, usage_date, jumlah)
  values (uid, (timezone('utc', now()))::date, 1)
  on conflict (user_id, usage_date)
    do update set jumlah = public.photo_usage.jumlah + 1
  returning jumlah into total;

  return total;
end;
$$;

-- Hanya pengguna login yang boleh memanggil; anon dan public dicabut.
revoke all on function public.catat_pemakaian_foto() from public, anon;
grant execute on function public.catat_pemakaian_foto() to authenticated;

-- ---------------------------------------------------------------------
-- 5. Cek cepat setelah Run
-- ---------------------------------------------------------------------

-- select tablename, rowsecurity from pg_tables
--   where schemaname = 'public' order by tablename;

-- select schemaname, tablename, policyname, cmd
--   from pg_policies where schemaname = 'public' order by tablename;
