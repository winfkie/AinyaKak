-- ScholarPrep — skema riwayat & kuota (Supabase / Postgres)
-- Jalankan di Supabase Dashboard → SQL Editor (branch main), lalu set
-- SCHOLARPREP_STORE=supabase di .env.local bila adapter Supabase diaktifkan.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- user_quotas: satu baris per user (auth.users.id)
-- ---------------------------------------------------------------------------
create table if not exists public.user_quotas (
  user_id            uuid primary key references auth.users (id) on delete cascade,
  email              text,
  plan               text not null default 'free' check (plan in ('free', 'session', 'sprint')),
  essay_credits      integer not null default 0 check (essay_credits >= 0),
  interview_credits  integer not null default 0 check (interview_credits >= 0),
  free_essay_used    integer not null default 0 check (free_essay_used >= 0),
  expires_at         timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- essay_histories: hasil analisis esai
-- ---------------------------------------------------------------------------
create table if not exists public.essay_histories (
  id            text primary key,                    -- ES-xxxxxxxxxxxx
  user_id       uuid references auth.users (id) on delete set null,
  guest_id      text,                                -- cookie tamu sebelum login
  email         text,
  scholarship   text not null,
  essay_type    text not null,
  word_count    integer not null default 0,
  score         integer not null default 0 check (score between 0 and 100),
  analysis      jsonb not null default '{}'::jsonb,  -- ringkasan + per paragraf + rewrite
  unlocked      boolean not null default false,
  created_at    timestamptz not null default now()
);

create index if not exists essay_histories_user_idx  on public.essay_histories (user_id, created_at desc);
create index if not exists essay_histories_guest_idx on public.essay_histories (guest_id);

-- ---------------------------------------------------------------------------
-- interview_histories: sesi simulasi wawancara
-- ---------------------------------------------------------------------------
create table if not exists public.interview_histories (
  id            text primary key,                    -- IV-xxxxxxxxxxxx
  user_id       uuid references auth.users (id) on delete set null,
  guest_id      text,
  email         text,
  target        text not null,
  background    text not null default '',
  turns         jsonb not null default '[]'::jsonb,  -- [{role, content}]
  question_count integer not null default 0,
  report        jsonb,                               -- skor + catatan panelis
  score         integer check (score between 0 and 100),
  unlocked      boolean not null default false,
  completed     boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists interview_histories_user_idx  on public.interview_histories (user_id, created_at desc);
create index if not exists interview_histories_guest_idx on public.interview_histories (guest_id);

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists user_quotas_touch on public.user_quotas;
create trigger user_quotas_touch before update on public.user_quotas
  for each row execute function public.touch_updated_at();

drop trigger if exists interview_histories_touch on public.interview_histories;
create trigger interview_histories_touch before update on public.interview_histories
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security: user hanya melihat barisnya sendiri
-- ---------------------------------------------------------------------------
alter table public.user_quotas         enable row level security;
alter table public.essay_histories     enable row level security;
alter table public.interview_histories enable row level security;

drop policy if exists "own quota" on public.user_quotas;
create policy "own quota" on public.user_quotas
  for select using (auth.uid() = user_id);

drop policy if exists "own essays" on public.essay_histories;
create policy "own essays" on public.essay_histories
  for select using (auth.uid() = user_id);

drop policy if exists "own interviews" on public.interview_histories;
create policy "own interviews" on public.interview_histories
  for select using (auth.uid() = user_id);

-- Tulis hanya lewat server (service role / API route), bukan klien.
