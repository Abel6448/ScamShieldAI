create table if not exists public.community_report_votes (
  report_id uuid not null references public.community_reports (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (report_id, user_id)
);

alter table public.community_report_votes enable row level security;
revoke all on public.community_report_votes from anon, authenticated;
revoke insert (reporter_id, report_type, indicator, description, category)
  on table public.community_reports from authenticated;

insert into public.community_report_votes (report_id, user_id)
select id, reporter_id
from public.community_reports
where reporter_id is not null
on conflict do nothing;

create or replace function public.record_community_report(
  p_report_type text,
  p_indicator text,
  p_description text,
  p_category text
)
returns table (report_id uuid, report_count integer, already_reported boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_report_id uuid;
  v_indicator text := btrim(coalesce(p_indicator, ''));
  v_report_created boolean := false;
  v_vote_rows integer := 0;
  v_report_count integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required to submit a community report.'
      using errcode = '42501';
  end if;

  if p_report_type is null
    or p_report_type not in ('phone', 'url', 'email', 'job', 'payment', 'message', 'crypto')
    or char_length(v_indicator) not between 3 and 300
    or char_length(btrim(coalesce(p_description, ''))) not between 10 and 2000
    or char_length(btrim(coalesce(p_category, ''))) not between 2 and 100
    or (
      p_report_type = 'url'
      and v_indicator !~* '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$'
    )
  then
    raise exception 'Invalid community report fields.'
      using errcode = '22023';
  end if;

  if p_report_type = 'url' then
    v_indicator := lower(v_indicator);
  end if;

  insert into public.community_reports (
    reporter_id,
    report_type,
    indicator,
    description,
    category
  )
  values (
    v_user_id,
    p_report_type,
    v_indicator,
    btrim(p_description),
    btrim(p_category)
  )
  on conflict (report_type, (lower(indicator))) do nothing
  returning id into v_report_id;

  if v_report_id is not null then
    v_report_created := true;
  else
    select reports.id
    into v_report_id
    from public.community_reports as reports
    where reports.report_type = p_report_type
      and lower(reports.indicator) = lower(v_indicator)
    for update;
  end if;

  if v_report_id is null then
    raise exception 'The report could not be recorded.'
      using errcode = 'P0001';
  end if;

  insert into public.community_report_votes (report_id, user_id)
  values (v_report_id, v_user_id)
  on conflict do nothing;
  get diagnostics v_vote_rows = row_count;

  if v_vote_rows = 1 and not v_report_created then
    update public.community_reports as reports
    set report_count = reports.report_count + 1
    where reports.id = v_report_id
    returning reports.report_count into v_report_count;
  else
    select reports.report_count
    into v_report_count
    from public.community_reports as reports
    where reports.id = v_report_id;
  end if;

  return query select v_report_id, v_report_count, v_vote_rows = 0;
end;
$$;

revoke all on function public.record_community_report(text, text, text, text) from public, anon, authenticated;
grant execute on function public.record_community_report(text, text, text, text) to authenticated;
