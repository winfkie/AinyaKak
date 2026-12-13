create extension if not exists pgcrypto;

create type public.plan_name as enum ('free', 'pro', 'team');
create type public.output_kind as enum ('analysis', 'gap', 'matrix', 'assistant', 'questionnaire');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  plan public.plan_name not null default 'free',
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  topic text not null default '',
  status text not null default 'In progress',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.papers (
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

create table public.research_outputs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  kind public.output_kind not null,
  title text not null default '',
  input jsonb not null default '{}'::jsonb,
  output jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.citations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  paper_id uuid references public.papers(id) on delete set null,
  style text not null default 'APA 7',
  citation_text text not null,
  created_at timestamptz not null default now()
);

create table public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  month date not null,
  usage_count integer not null default 0 check (usage_count >= 0),
  primary key (user_id, month)
);

create index projects_user_id_idx on public.projects(user_id);
create index papers_user_id_idx on public.papers(user_id);
create index research_outputs_user_kind_idx on public.research_outputs(user_id, kind);
create index citations_user_id_idx on public.citations(user_id);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.papers enable row level security;
alter table public.research_outputs enable row level security;
alter table public.citations enable row level security;
alter table public.ai_usage enable row level security;

create policy "Users read own profile" on public.profiles for select to authenticated using (auth.uid() = id);
create policy "Users update own profile" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
create policy "Admins read all profiles" on public.profiles for select to authenticated using (public.is_admin());

create or replace function public.prevent_profile_privilege_changes()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() = old.id and (new.role is distinct from old.role or new.plan is distinct from old.plan) then
    raise exception 'Profile role and plan can only be changed by an administrator';
  end if;
  return new;
end;
$$;

create trigger protect_profile_privileges
  before update on public.profiles
  for each row execute procedure public.prevent_profile_privilege_changes();

create policy "Users read own AI usage" on public.ai_usage for select to authenticated using (auth.uid() = user_id);
create policy "Admins read all AI usage" on public.ai_usage for select to authenticated using (public.is_admin());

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

  select case plan when 'free' then 5 when 'pro' then 200 when 'team' then 1000 end
    into quota from public.profiles where id = current_user_id;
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

create or replace function public.refund_ai_quota(p_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.role() <> 'service_role' then
    raise exception 'Service role required';
  end if;

  update public.ai_usage set usage_count = greatest(usage_count - 1, 0)
    where user_id = p_user_id and month = date_trunc('month', now())::date;
end;
$$;

revoke all on function public.refund_ai_quota(uuid) from public, anon, authenticated;
grant execute on function public.refund_ai_quota(uuid) to service_role;

create policy "Own projects" on public.projects for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own papers" on public.papers for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own research outputs" on public.research_outputs for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own citations" on public.citations for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('research-papers', 'research-papers', false, 26214400, array['application/pdf'])
on conflict (id) do nothing;

create policy "Users manage own research PDFs" on storage.objects for all to authenticated
using (bucket_id = 'research-papers' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'research-papers' and (storage.foldername(name))[1] = auth.uid()::text);
