-- =====================================================================
-- dietskuy — jatah foto kulkas (gratis 2/hari, premium 30/hari)
--
-- Jalankan SETELAH supabase/schema.sql.
--   Supabase Dashboard -> SQL Editor -> New query -> tempel semua -> Run.
-- Aman dijalankan berulang kali (drop + create, lalu grant ulang).
--
-- Hari dihitung dengan zona waktu Asia/Jakarta (reset pukul 00.00 WIB).
-- Batas dijaga di database, bukan di browser.
-- =====================================================================

-- Fungsi lama dari schema.sql tidak dipakai lagi; digantikan pakai_jatah_foto().
drop function if exists public.catat_pemakaian_foto();

-- ---------------------------------------------------------------------
-- 1. pakai_jatah_foto()
--    Cek batas + tambah jumlah dalam SATU statement atomik:
--    "insert ... on conflict do update ... where jumlah < batas".
--    Kalau baris hari ini sudah mentok, update-nya tidak jalan dan
--    fungsi mengembalikan diizinkan = false.
-- ---------------------------------------------------------------------
drop function if exists public.pakai_jatah_foto();

create function public.pakai_jatah_foto()
returns table (
  diizinkan boolean,
  terpakai integer,
  batas integer,
  sisa integer,
  premium boolean
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  v_hari date := (now() at time zone 'Asia/Jakarta')::date;
  v_premium boolean;
  v_batas integer;
  v_terpakai integer;
begin
  if uid is null then
    raise exception 'harus login' using errcode = '28000';
  end if;

  select exists (
    select 1
      from public.subscriptions s
     where s.user_id = uid
       and s.premium_until is not null
       and s.premium_until > now()
  ) into v_premium;

  v_batas := case when v_premium then 30 else 2 end;

  insert into public.photo_usage as p (user_id, usage_date, jumlah)
  values (uid, v_hari, 1)
  on conflict (user_id, usage_date) do update
     set jumlah = p.jumlah + 1
   where p.jumlah < v_batas
  returning jumlah into v_terpakai;

  -- v_terpakai NULL = baris hari ini sudah mentok, tidak ada yang ditambah.
  if v_terpakai is null then
    select p2.jumlah
      into v_terpakai
      from public.photo_usage p2
     where p2.user_id = uid
       and p2.usage_date = v_hari;

    v_terpakai := coalesce(v_terpakai, 0);

    return query
      select false, v_terpakai, v_batas, greatest(v_batas - v_terpakai, 0), v_premium;
    return;
  end if;

  return query
    select true, v_terpakai, v_batas, greatest(v_batas - v_terpakai, 0), v_premium;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. kembalikan_jatah_foto()
--    Dipanggil server kalau panggilan AI gagal, supaya jatah tidak
--    terbuang. Tidak pernah turun di bawah 0.
-- ---------------------------------------------------------------------
drop function if exists public.kembalikan_jatah_foto();

create function public.kembalikan_jatah_foto()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  v_hari date := (now() at time zone 'Asia/Jakarta')::date;
  v_jumlah integer;
begin
  if uid is null then
    raise exception 'harus login' using errcode = '28000';
  end if;

  update public.photo_usage p
     set jumlah = greatest(p.jumlah - 1, 0)
   where p.user_id = uid
     and p.usage_date = v_hari
  returning jumlah into v_jumlah;

  return coalesce(v_jumlah, 0);
end;
$$;

-- ---------------------------------------------------------------------
-- 3. lihat_jatah_foto()
--    Hanya membaca, tidak membuat baris baru. Dipakai halaman untuk
--    menampilkan sisa jatah.
-- ---------------------------------------------------------------------
drop function if exists public.lihat_jatah_foto();

create function public.lihat_jatah_foto()
returns table (
  terpakai integer,
  batas integer,
  sisa integer,
  premium boolean
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  v_hari date := (now() at time zone 'Asia/Jakarta')::date;
  v_premium boolean;
  v_batas integer;
  v_terpakai integer;
begin
  if uid is null then
    raise exception 'harus login' using errcode = '28000';
  end if;

  select exists (
    select 1
      from public.subscriptions s
     where s.user_id = uid
       and s.premium_until is not null
       and s.premium_until > now()
  ) into v_premium;

  v_batas := case when v_premium then 30 else 2 end;

  select p.jumlah
    into v_terpakai
    from public.photo_usage p
   where p.user_id = uid
     and p.usage_date = v_hari;

  v_terpakai := coalesce(v_terpakai, 0);

  return query
    select v_terpakai, v_batas, greatest(v_batas - v_terpakai, 0), v_premium;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Izin: hanya pengguna login. anon dan public tidak boleh memanggil.
-- ---------------------------------------------------------------------
revoke all on function public.pakai_jatah_foto() from public;
revoke all on function public.pakai_jatah_foto() from anon;
grant execute on function public.pakai_jatah_foto() to authenticated;

revoke all on function public.kembalikan_jatah_foto() from public, anon, authenticated;

revoke all on function public.lihat_jatah_foto() from public;
revoke all on function public.lihat_jatah_foto() from anon;
grant execute on function public.lihat_jatah_foto() to authenticated;

-- ---------------------------------------------------------------------
-- 5. Cek cepat setelah Run (opsional, jalankan manual):
--
--    select proname, proacl from pg_proc
--     where pronamespace = 'public'::regnamespace
--       and proname like '%jatah_foto%';
--
--    -- jatah hari ini untuk pengguna yang sedang login:
--    select * from public.lihat_jatah_foto();
-- ---------------------------------------------------------------------
