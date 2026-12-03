-- Run this file in SQL Editor after a partial application of 001_researchlens.sql.
-- Safe to run repeatedly; do not rerun 001_researchlens.sql.
-- This migration does not drop tables, rows, or enum types.

create extension if not exists pgcrypto;

do $$
begin
  create type public.plan_name as enum ('free', 'pro', 'team');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.output_kind as enum ('analysis', 'gap', 'matrix', 'assistant', 'questionnaire');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  if exists (
    select expected.label
    from (values ('free'), ('pro'), ('team')) as expected(label)
    where not exists (
      select 1
      from pg_type t
      join pg_namespace n on n.oid = t.typnamespace
      join pg_enum e on e.enumtypid = t.oid
      where n.nspname = 'public'
        and t.typname = 'plan_name'
        and e.enumlabel = expected.label
    )
  ) then
    raise exception 'public.plan_name exists but is missing one or more required values: free, pro, team';
  end if;

  if exists (
    select expected.label
    from (values ('analysis'), ('gap'), ('matrix'), ('assistant'), ('questionnaire')) as expected(label)
    where not exists (
      select 1
      from pg_type t
      join pg_namespace n on n.oid = t.typnamespace
      join pg_enum e on e.enumtypid = t.oid
      where n.nspname = 'public'
        and t.typname = 'output_kind'
        and e.enumlabel = expected.label
    )
  ) then
    raise exception 'public.output_kind exists but is missing one or more required values';
  end if;
end
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  plan public.plan_name not null default 'free',
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  topic text not null default '',
  status text not null default 'In progress',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.papers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  title text not null,
  authors text[] not null default '{}',
  year integer,
  journal text not null default '',
  doi text,
  abstract text not null default '',
  url text,
  storage_path text,
  extracted_text text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.research_outputs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  kind public.output_kind not null,
  title text not null default '',
  input jsonb not null default '{}'::jsonb,
  output jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.citations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  paper_id uuid references public.papers(id) on delete set null,
  style text not null default 'APA 7',
  citation_text text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  month date not null,
  usage_count integer not null default 0 check (usage_count >= 0),
  primary key (user_id, month)
);

-- Fill columns that may be absent from an interrupted/older table creation.
alter table public.profiles add column if not exists id uuid;
alter table public.profiles add column if not exists full_name text not null default '';
alter table public.profiles add column if not exists plan public.plan_name not null default 'free';
alter table public.profiles add column if not exists role text not null default 'user';
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

alter table public.projects add column if not exists id uuid default gen_random_uuid();
alter table public.projects add column if not exists user_id uuid;
alter table public.projects add column if not exists title text not null default '';
alter table public.projects add column if not exists description text not null default '';
alter table public.projects add column if not exists topic text not null default '';
alter table public.projects add column if not exists status text not null default 'In progress';
alter table public.projects add column if not exists created_at timestamptz not null default now();
alter table public.projects add column if not exists updated_at timestamptz not null default now();

alter table public.papers add column if not exists id uuid default gen_random_uuid();
alter table public.papers add column if not exists user_id uuid;
alter table public.papers add column if not exists project_id uuid;
alter table public.papers add column if not exists title text not null default '';
alter table public.papers add column if not exists authors text[] not null default '{}';
alter table public.papers add column if not exists year integer;
alter table public.papers add column if not exists journal text not null default '';
alter table public.papers add column if not exists doi text;
alter table public.papers add column if not exists abstract text not null default '';
alter table public.papers add column if not exists url text;
alter table public.papers add column if not exists storage_path text;
alter table public.papers add column if not exists extracted_text text not null default '';
alter table public.papers add column if not exists created_at timestamptz not null default now();

alter table public.research_outputs add column if not exists id uuid default gen_random_uuid();
alter table public.research_outputs add column if not exists user_id uuid;
alter table public.research_outputs add column if not exists project_id uuid;
alter table public.research_outputs add column if not exists kind public.output_kind not null default 'assistant';
alter table public.research_outputs add column if not exists title text not null default '';
alter table public.research_outputs add column if not exists input jsonb not null default '{}'::jsonb;
alter table public.research_outputs add column if not exists output jsonb not null default '{}'::jsonb;
alter table public.research_outputs add column if not exists created_at timestamptz not null default now();

alter table public.citations add column if not exists id uuid default gen_random_uuid();
alter table public.citations add column if not exists user_id uuid;
alter table public.citations add column if not exists paper_id uuid;
alter table public.citations add column if not exists style text not null default 'APA 7';
alter table public.citations add column if not exists citation_text text not null default '';
alter table public.citations add column if not exists created_at timestamptz not null default now();

alter table public.ai_usage add column if not exists user_id uuid;
alter table public.ai_usage add column if not exists month date;
alter table public.ai_usage add column if not exists usage_count integer not null default 0;

-- Repair generated IDs and harmless nullable defaults; refuse to guess ownership
-- or identity when legacy rows cannot be mapped safely.
update public.projects set id = gen_random_uuid() where id is null;
update public.papers set id = gen_random_uuid() where id is null;
update public.research_outputs set id = gen_random_uuid() where id is null;
update public.citations set id = gen_random_uuid() where id is null;

update public.profiles
set full_name = coalesce(full_name, ''),
    plan = coalesce(plan, 'free'::public.plan_name),
    role = coalesce(role, 'user'),
    created_at = coalesce(created_at, now()),
    updated_at = coalesce(updated_at, now())
where full_name is null or plan is null or role is null
   or created_at is null or updated_at is null;

update public.projects
set title = coalesce(title, ''),
    description = coalesce(description, ''),
    topic = coalesce(topic, ''),
    status = coalesce(status, 'In progress'),
    created_at = coalesce(created_at, now()),
    updated_at = coalesce(updated_at, now())
where title is null or description is null or topic is null or status is null
   or created_at is null or updated_at is null;

update public.papers
set title = coalesce(title, ''),
    authors = coalesce(authors, '{}'::text[]),
    journal = coalesce(journal, ''),
    abstract = coalesce(abstract, ''),
    extracted_text = coalesce(extracted_text, ''),
    created_at = coalesce(created_at, now())
where title is null or authors is null or journal is null or abstract is null
   or extracted_text is null or created_at is null;

update public.research_outputs
set kind = coalesce(kind, 'assistant'::public.output_kind),
    title = coalesce(title, ''),
    input = coalesce(input, '{}'::jsonb),
    output = coalesce(output, '{}'::jsonb),
    created_at = coalesce(created_at, now())
where kind is null or title is null or input is null or output is null or created_at is null;

update public.citations
set style = coalesce(style, 'APA 7'),
    citation_text = coalesce(citation_text, ''),
    created_at = coalesce(created_at, now())
where style is null or citation_text is null or created_at is null;

update public.ai_usage set usage_count = 0 where usage_count is null;

alter table public.profiles alter column full_name set default '';
alter table public.profiles alter column full_name set not null;
alter table public.profiles alter column plan set default 'free';
alter table public.profiles alter column plan set not null;
alter table public.profiles alter column role set default 'user';
alter table public.profiles alter column role set not null;
alter table public.profiles alter column created_at set default now();
alter table public.profiles alter column created_at set not null;
alter table public.profiles alter column updated_at set default now();
alter table public.profiles alter column updated_at set not null;

alter table public.projects alter column title set default '';
alter table public.projects alter column title set not null;
alter table public.projects alter column description set default '';
alter table public.projects alter column description set not null;
alter table public.projects alter column topic set default '';
alter table public.projects alter column topic set not null;
alter table public.projects alter column status set default 'In progress';
alter table public.projects alter column status set not null;
alter table public.projects alter column created_at set default now();
alter table public.projects alter column created_at set not null;
alter table public.projects alter column updated_at set default now();
alter table public.projects alter column updated_at set not null;

alter table public.papers alter column title set default '';
alter table public.papers alter column title set not null;
alter table public.papers alter column authors set default '{}';
alter table public.papers alter column authors set not null;
alter table public.papers alter column journal set default '';
alter table public.papers alter column journal set not null;
alter table public.papers alter column abstract set default '';
alter table public.papers alter column abstract set not null;
alter table public.papers alter column extracted_text set default '';
alter table public.papers alter column extracted_text set not null;
alter table public.papers alter column created_at set default now();
alter table public.papers alter column created_at set not null;

alter table public.research_outputs alter column kind set default 'assistant';
alter table public.research_outputs alter column kind set not null;
alter table public.research_outputs alter column title set default '';
alter table public.research_outputs alter column title set not null;
alter table public.research_outputs alter column input set default '{}'::jsonb;
alter table public.research_outputs alter column input set not null;
alter table public.research_outputs alter column output set default '{}'::jsonb;
alter table public.research_outputs alter column output set not null;
alter table public.research_outputs alter column created_at set default now();
alter table public.research_outputs alter column created_at set not null;

alter table public.citations alter column style set default 'APA 7';
alter table public.citations alter column style set not null;
alter table public.citations alter column citation_text set default '';
alter table public.citations alter column citation_text set not null;
alter table public.citations alter column created_at set default now();
alter table public.citations alter column created_at set not null;

alter table public.ai_usage alter column usage_count set default 0;
alter table public.ai_usage alter column usage_count set not null;

do $$
begin
  if exists (select 1 from public.profiles where id is null)
     or exists (select 1 from public.projects where user_id is null)
     or exists (select 1 from public.papers where user_id is null)
     or exists (select 1 from public.research_outputs where user_id is null)
     or exists (select 1 from public.citations where user_id is null)
     or exists (select 1 from public.ai_usage where user_id is null or month is null) then
    raise exception 'Existing rows are missing an owner or primary identity. No rows were deleted; map these fields before rerunning this migration.';
  end if;

  alter table public.profiles alter column id set not null;
  alter table public.projects alter column id set not null;
  alter table public.projects alter column user_id set not null;
  alter table public.papers alter column id set not null;
  alter table public.papers alter column user_id set not null;
  alter table public.research_outputs alter column id set not null;
  alter table public.research_outputs alter column user_id set not null;
  alter table public.citations alter column id set not null;
  alter table public.citations alter column user_id set not null;
  alter table public.ai_usage alter column user_id set not null;
  alter table public.ai_usage alter column month set not null;
end
$$;

alter table public.projects alter column id set default gen_random_uuid();
alter table public.papers alter column id set default gen_random_uuid();
alter table public.research_outputs alter column id set default gen_random_uuid();
alter table public.citations alter column id set default gen_random_uuid();

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_role_check'
      and contype = 'c'
  ) then
    alter table public.profiles
      add constraint profiles_role_check check (role in ('user', 'admin'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.ai_usage'::regclass
      and conname = 'ai_usage_usage_count_check'
      and contype = 'c'
  ) then
    alter table public.ai_usage
      add constraint ai_usage_usage_count_check check (usage_count >= 0);
  end if;
end
$$;

-- Ensure primary and foreign keys exist without replacing any table or row.
do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.profiles'::regclass and contype = 'p') then
    alter table public.profiles add constraint profiles_pkey primary key (id);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.projects'::regclass and contype = 'p') then
    alter table public.projects add constraint projects_pkey primary key (id);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.papers'::regclass and contype = 'p') then
    alter table public.papers add constraint papers_pkey primary key (id);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.research_outputs'::regclass and contype = 'p') then
    alter table public.research_outputs add constraint research_outputs_pkey primary key (id);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.citations'::regclass and contype = 'p') then
    alter table public.citations add constraint citations_pkey primary key (id);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.ai_usage'::regclass and contype = 'p') then
    alter table public.ai_usage add constraint ai_usage_pkey primary key (user_id, month);
  end if;

  if not exists (select 1 from pg_constraint where conrelid = 'public.profiles'::regclass and conname = 'profiles_id_fkey') then
    alter table public.profiles add constraint profiles_id_fkey
      foreign key (id) references auth.users(id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.projects'::regclass and conname = 'projects_user_id_fkey') then
    alter table public.projects add constraint projects_user_id_fkey
      foreign key (user_id) references auth.users(id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.papers'::regclass and conname = 'papers_user_id_fkey') then
    alter table public.papers add constraint papers_user_id_fkey
      foreign key (user_id) references auth.users(id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.papers'::regclass and conname = 'papers_project_id_fkey') then
    alter table public.papers add constraint papers_project_id_fkey
      foreign key (project_id) references public.projects(id) on delete set null;
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.research_outputs'::regclass and conname = 'research_outputs_user_id_fkey') then
    alter table public.research_outputs add constraint research_outputs_user_id_fkey
      foreign key (user_id) references auth.users(id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.research_outputs'::regclass and conname = 'research_outputs_project_id_fkey') then
    alter table public.research_outputs add constraint research_outputs_project_id_fkey
      foreign key (project_id) references public.projects(id) on delete set null;
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.citations'::regclass and conname = 'citations_user_id_fkey') then
    alter table public.citations add constraint citations_user_id_fkey
      foreign key (user_id) references auth.users(id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.citations'::regclass and conname = 'citations_paper_id_fkey') then
    alter table public.citations add constraint citations_paper_id_fkey
      foreign key (paper_id) references public.papers(id) on delete set null;
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.ai_usage'::regclass and conname = 'ai_usage_user_id_fkey') then
    alter table public.ai_usage add constraint ai_usage_user_id_fkey
      foreign key (user_id) references auth.users(id) on delete cascade;
  end if;
end
$$;

create index if not exists projects_user_id_idx on public.projects(user_id);
create index if not exists papers_user_id_idx on public.papers(user_id);
create index if not exists research_outputs_user_kind_idx on public.research_outputs(user_id, kind);
create index if not exists citations_user_id_idx on public.citations(user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function public.prevent_profile_privilege_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) = old.id
     and (new.role is distinct from old.role or new.plan is distinct from old.plan) then
    raise exception 'Profile role and plan can only be changed by an administrator';
  end if;
  return new;
end;
$$;

create or replace function public.consume_ai_quota()
returns table (allowed boolean, used integer, monthly_limit integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  current_month date := date_trunc('month', now())::date;
  quota integer;
  current_count integer;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  select case plan
    when 'free' then 5
    when 'pro' then 200
    when 'team' then 1000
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
    select usage_count into current_count
    from public.ai_usage
    where user_id = current_user_id and month = current_month;
    return query select false, current_count, quota;
  else
    return query select true, current_count, quota;
  end if;
end;
$$;

-- Remove the insecure legacy overload, if 001 was applied before this fix.
drop function if exists public.refund_ai_quota();

create or replace function public.refund_ai_quota(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;

  update public.ai_usage
  set usage_count = greatest(usage_count - 1, 0)
  where user_id = p_user_id
    and month = date_trunc('month', now())::date;
end;
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

revoke all on function public.consume_ai_quota() from public, anon;
grant execute on function public.consume_ai_quota() to authenticated;

revoke all on function public.refund_ai_quota(uuid) from public, anon, authenticated;
grant execute on function public.refund_ai_quota(uuid) to service_role;

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.prevent_profile_privilege_changes() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

drop trigger if exists protect_profile_privileges on public.profiles;
create trigger protect_profile_privileges
  before update on public.profiles
  for each row execute procedure public.prevent_profile_privilege_changes();

insert into public.profiles (id, full_name)
select id, coalesce(raw_user_meta_data ->> 'full_name', '')
from auth.users
on conflict (id) do nothing;

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.papers enable row level security;
alter table public.research_outputs enable row level security;
alter table public.citations enable row level security;
alter table public.ai_usage enable row level security;

grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, update, delete on public.papers to authenticated;
grant select, insert, update, delete on public.research_outputs to authenticated;
grant select, insert, update, delete on public.citations to authenticated;
grant select on public.ai_usage to authenticated;

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Admins read all profiles" on public.profiles;
create policy "Admins read all profiles" on public.profiles
  for select to authenticated using (public.is_admin());

drop policy if exists "Own projects" on public.projects;
create policy "Own projects" on public.projects
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Own papers" on public.papers;
create policy "Own papers" on public.papers
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Own research outputs" on public.research_outputs;
create policy "Own research outputs" on public.research_outputs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Own citations" on public.citations;
create policy "Own citations" on public.citations
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users read own AI usage" on public.ai_usage;
create policy "Users read own AI usage" on public.ai_usage
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Admins read all AI usage" on public.ai_usage;
create policy "Admins read all AI usage" on public.ai_usage
  for select to authenticated using (public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('research-papers', 'research-papers', false, 26214400, array['application/pdf'])
on conflict (id) do update
set public = false,
    file_size_limit = 26214400,
    allowed_mime_types = array['application/pdf'];

drop policy if exists "Users manage own research PDFs" on storage.objects;
create policy "Users manage own research PDFs" on storage.objects
  for all to authenticated
  using (
    bucket_id = 'research-papers'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'research-papers'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Fail with a clear error if a partial schema could not be reconciled.
do $$
declare
  required_table text;
begin
  foreach required_table in array array[
    'profiles', 'projects', 'papers', 'research_outputs', 'citations', 'ai_usage'
  ] loop
    if not exists (
      select 1 from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public'
        and c.relname = required_table
        and c.relkind = 'r'
        and c.relrowsecurity
    ) then
      raise exception 'Required table public.% is missing or RLS is disabled', required_table;
    end if;
  end loop;

  if exists (
    select required.table_name, required.column_name
    from (values
      ('profiles', 'id'), ('profiles', 'full_name'), ('profiles', 'plan'), ('profiles', 'role'),
      ('projects', 'id'), ('projects', 'user_id'), ('projects', 'title'), ('projects', 'topic'),
      ('papers', 'id'), ('papers', 'user_id'), ('papers', 'project_id'), ('papers', 'title'),
      ('papers', 'extracted_text'), ('research_outputs', 'id'), ('research_outputs', 'user_id'),
      ('research_outputs', 'project_id'), ('research_outputs', 'kind'), ('research_outputs', 'input'),
      ('research_outputs', 'output'), ('citations', 'id'), ('citations', 'user_id'),
      ('citations', 'paper_id'), ('citations', 'citation_text'), ('ai_usage', 'user_id'),
      ('ai_usage', 'month'), ('ai_usage', 'usage_count')
    ) as required(table_name, column_name)
    where not exists (
      select 1 from information_schema.columns actual
      where actual.table_schema = 'public'
        and actual.table_name = required.table_name
        and actual.column_name = required.column_name
    )
  ) then
    raise exception 'One or more required ResearchLens table columns are missing';
  end if;

  if exists (
    select required.relation_name, required.constraint_name
    from (values
      ('public.profiles'::regclass, 'profiles_pkey', 'p'),
      ('public.projects'::regclass, 'projects_pkey', 'p'),
      ('public.papers'::regclass, 'papers_pkey', 'p'),
      ('public.research_outputs'::regclass, 'research_outputs_pkey', 'p'),
      ('public.citations'::regclass, 'citations_pkey', 'p'),
      ('public.ai_usage'::regclass, 'ai_usage_pkey', 'p'),
      ('public.profiles'::regclass, 'profiles_id_fkey', 'f'),
      ('public.projects'::regclass, 'projects_user_id_fkey', 'f'),
      ('public.papers'::regclass, 'papers_user_id_fkey', 'f'),
      ('public.papers'::regclass, 'papers_project_id_fkey', 'f'),
      ('public.research_outputs'::regclass, 'research_outputs_user_id_fkey', 'f'),
      ('public.research_outputs'::regclass, 'research_outputs_project_id_fkey', 'f'),
      ('public.citations'::regclass, 'citations_user_id_fkey', 'f'),
      ('public.citations'::regclass, 'citations_paper_id_fkey', 'f'),
      ('public.ai_usage'::regclass, 'ai_usage_user_id_fkey', 'f')
    ) as required(relation_name, constraint_name, constraint_type)
    where not exists (
      select 1 from pg_constraint actual
      where actual.conrelid = required.relation_name
        and actual.conname = required.constraint_name
        and actual.contype::text = required.constraint_type
    )
  ) then
    raise exception 'One or more required primary or foreign key constraints are missing';
  end if;

  if exists (
    select required.schema_name, required.table_name, required.policy_name
    from (values
      ('public', 'profiles', 'Users read own profile'),
      ('public', 'profiles', 'Users update own profile'),
      ('public', 'profiles', 'Admins read all profiles'),
      ('public', 'projects', 'Own projects'),
      ('public', 'papers', 'Own papers'),
      ('public', 'research_outputs', 'Own research outputs'),
      ('public', 'citations', 'Own citations'),
      ('public', 'ai_usage', 'Users read own AI usage'),
      ('public', 'ai_usage', 'Admins read all AI usage'),
      ('storage', 'objects', 'Users manage own research PDFs')
    ) as required(schema_name, table_name, policy_name)
    where not exists (
      select 1 from pg_policies actual
      where actual.schemaname = required.schema_name
        and actual.tablename = required.table_name
        and actual.policyname = required.policy_name
    )
  ) then
    raise exception 'One or more required RLS policies are missing';
  end if;

  if exists (
    select required.table_name
    from (values
      ('public.profiles'::regclass), ('public.projects'::regclass),
      ('public.papers'::regclass), ('public.research_outputs'::regclass),
      ('public.citations'::regclass), ('public.ai_usage'::regclass),
      ('storage.objects'::regclass)
    ) as required(table_name)
    where not exists (
      select 1 from pg_class actual
      where actual.oid = required.table_name and actual.relrowsecurity
    )
  ) then
    raise exception 'RLS is disabled on one or more ResearchLens or Storage tables';
  end if;

  if not exists (
    select 1 from storage.buckets
    where id = 'research-papers' and public = false
  ) or not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Users manage own research PDFs'
  ) then
    raise exception 'Private research-papers storage bucket or its RLS policy is missing';
  end if;

  if to_regclass('public.projects_user_id_idx') is null
     or to_regclass('public.papers_user_id_idx') is null
     or to_regclass('public.research_outputs_user_kind_idx') is null
     or to_regclass('public.citations_user_id_idx') is null then
    raise exception 'One or more expected ResearchLens indexes are missing';
  end if;

  if not exists (
    select 1 from pg_trigger
    where tgrelid = 'auth.users'::regclass
      and tgname = 'on_auth_user_created'
      and not tgisinternal
  ) or not exists (
    select 1 from pg_trigger
    where tgrelid = 'public.profiles'::regclass
      and tgname = 'protect_profile_privileges'
      and not tgisinternal
  ) then
    raise exception 'One or more required profile triggers are missing';
  end if;

  if to_regprocedure('public.is_admin()') is null
     or to_regprocedure('public.consume_ai_quota()') is null
     or to_regprocedure('public.refund_ai_quota(uuid)') is null
     or to_regprocedure('public.handle_new_user()') is null
     or to_regprocedure('public.prevent_profile_privilege_changes()') is null then
    raise exception 'One or more required ResearchLens functions are missing';
  end if;
end
$$;

-- Summary rows displayed by Supabase SQL Editor after successful execution.
select c.relname as table_name,
       c.relrowsecurity as rls_enabled,
       (select count(*) from pg_policies p
        where p.schemaname = 'public' and p.tablename = c.relname) as policy_count
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('profiles', 'projects', 'papers', 'research_outputs', 'citations', 'ai_usage')
  and c.relkind = 'r'
order by c.relname;
