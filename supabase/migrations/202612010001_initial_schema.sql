create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  email text,
  created_at timestamptz not null default now()
);

create table if not exists public.scan_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  scan_type text not null check (scan_type in ('message', 'email', 'job', 'payment', 'url', 'other')),
  input_preview text not null default '',
  risk_score integer not null check (risk_score between 0 and 100),
  risk_level text not null check (risk_level in ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  classification text not null check (classification in ('SAFE', 'SUSPICIOUS', 'SCAM')),
  analysis_result jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.community_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users (id) on delete set null,
  report_type text not null check (report_type in ('phone', 'url', 'email', 'job', 'payment', 'message', 'crypto')),
  indicator text not null check (char_length(indicator) between 3 and 300),
  description text not null check (char_length(description) between 10 and 2000),
  category text not null check (char_length(category) between 2 and 100),
  reported_at timestamptz not null default now(),
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'reviewed', 'confirmed', 'rejected')),
  report_count integer not null default 1 check (report_count > 0)
);

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  scan_id uuid references public.scan_history (id) on delete set null,
  feedback_type text not null check (feedback_type in ('helpful', 'not_helpful', 'comment')),
  feedback_text text check (feedback_text is null or char_length(feedback_text) <= 2000),
  created_at timestamptz not null default now()
);

create index if not exists scan_history_user_created_idx
  on public.scan_history (user_id, created_at desc);
create index if not exists community_reports_created_idx
  on public.community_reports (reported_at desc);
create index if not exists community_reports_indicator_idx
  on public.community_reports (indicator);
create unique index if not exists community_reports_type_indicator_unique_idx
  on public.community_reports (report_type, lower(indicator));
create index if not exists feedback_user_created_idx
  on public.feedback (user_id, created_at desc);

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', ''),
    new.email
  )
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.create_profile_for_new_user();

alter table public.profiles enable row level security;
alter table public.scan_history enable row level security;
alter table public.community_reports enable row level security;
alter table public.feedback enable row level security;

create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Users can read their own scans"
  on public.scan_history for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can delete their own scans"
  on public.scan_history for delete to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own scans"
  on public.scan_history for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Community reports are publicly readable"
  on public.community_reports for select to anon, authenticated
  using (verification_status <> 'rejected');
create policy "Signed-in users can submit community reports"
  on public.community_reports for insert to authenticated
  with check (reporter_id is null or reporter_id = (select auth.uid()));

create policy "Users can read their own feedback"
  on public.feedback for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can submit their own feedback"
  on public.feedback for insert to authenticated
  with check ((select auth.uid()) = user_id);

create or replace function public.submit_community_report(
  p_reporter_id uuid,
  p_report_type text,
  p_indicator text,
  p_description text,
  p_category text
)
returns table (report_id uuid, report_count integer)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
    insert into public.community_reports (reporter_id, report_type, indicator, description, category)
    values (p_reporter_id, p_report_type, p_indicator, p_description, p_category)
    on conflict (report_type, (lower(indicator)))
    do update set report_count = public.community_reports.report_count + 1
    returning id, community_reports.report_count;
end;
$$;

revoke all on public.community_reports from anon, authenticated;
grant select (id, report_type, indicator, description, category, reported_at, verification_status, report_count)
  on public.community_reports to anon, authenticated;
grant insert (reporter_id, report_type, indicator, description, category)
  on public.community_reports to authenticated;

grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant select, insert, delete on public.scan_history to authenticated;
grant select, insert on public.feedback to authenticated;

revoke all on function public.submit_community_report(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_community_report(uuid, text, text, text, text) to service_role;
