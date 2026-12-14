-- 0002: izin tabel untuk peran Supabase.
-- Wajib dijalankan setelah 0001_init.sql, jika tidak REST API menjawab
-- 42501 "permission denied for table ...".

grant usage on schema public to anon, authenticated, service_role;

grant all privileges on table
  public.user_quotas,
  public.essay_histories,
  public.interview_histories
  to service_role;

grant select, insert, update on table
  public.user_quotas,
  public.essay_histories,
  public.interview_histories
  to authenticated;

-- Tamu (anon) hanya butuh membaca baris miliknya lewat cookie perangkat;
-- penulisan tetap lewat server dengan service role.
grant select on table
  public.user_quotas,
  public.essay_histories,
  public.interview_histories
  to anon;

alter default privileges in schema public
  grant all privileges on tables to service_role;
alter default privileges in schema public
  grant select, insert, update on tables to authenticated;
