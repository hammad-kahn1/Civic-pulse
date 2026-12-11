alter table public.reports
  add column if not exists ai_suggested_category text,
  add column if not exists ai_suggested_priority text,
  add column if not exists ai_key_issue text,
  add column if not exists ai_analysis_note text,
  add column if not exists ai_explanation text;

-- Preserve earlier model/demo classifications as explicitly labeled suggestions.
update public.reports
   set ai_suggested_category = coalesce(ai_suggested_category, category::text),
       ai_suggested_priority = coalesce(ai_suggested_priority, priority::text)
 where ai_summary is not null
   and (ai_suggested_category is null or ai_suggested_priority is null);
update public.reports
   set ai_analysis_note = 'Legacy demo fallback; the original fallback reason was not recorded.'
 where ai_analysis_source = 'demo' and ai_analysis_note is null and ai_summary is not null;

-- Preserve the existing service-only guard for all generated report fields.
create or replace function public.guard_report_generated_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  is_admin boolean := coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
begin
  if coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.category is not null or new.priority is not null
      or new.status is not null or new.ai_summary is not null
      or new.ai_suggested_action is not null
      or new.ai_analysis_source is distinct from 'demo'
      or new.ai_suggested_category is not null
      or new.ai_suggested_priority is not null
      or new.ai_key_issue is not null
      or new.ai_analysis_note is not null
      or new.ai_explanation is not null then
      raise exception 'Generated report fields are server managed';
    end if;
  else
    if new.category is distinct from old.category
      or new.priority is distinct from old.priority
      or new.ai_summary is distinct from old.ai_summary
      or new.ai_suggested_action is distinct from old.ai_suggested_action
      or new.ai_analysis_source is distinct from old.ai_analysis_source
      or new.ai_suggested_category is distinct from old.ai_suggested_category
      or new.ai_suggested_priority is distinct from old.ai_suggested_priority
      or new.ai_key_issue is distinct from old.ai_key_issue
      or new.ai_analysis_note is distinct from old.ai_analysis_note
      or new.ai_explanation is distinct from old.ai_explanation then
      raise exception 'Generated report fields are server managed';
    end if;
    if new.status is distinct from old.status and not is_admin then
      raise exception 'Only administrators can change report status';
    end if;
  end if;
  return new;
end;
$$;

create table if not exists public.urbix_ai_rate_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('similarity', 'report_analysis')),
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0),
  primary key (user_id, action)
);

alter table public.urbix_ai_rate_limits enable row level security;
revoke all on public.urbix_ai_rate_limits from anon, authenticated;

create or replace function public.consume_urbix_ai_quota(p_action text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_limit integer;
  window_seconds integer;
  current_count integer;
  now_at timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'Sign in required';
  end if;
  if p_action = 'similarity' then
    request_limit := 30;
    window_seconds := 60;
  elsif p_action = 'report_analysis' then
    request_limit := 5;
    window_seconds := 600;
  else
    raise exception 'Unsupported quota action';
  end if;

  insert into public.urbix_ai_rate_limits as rate_limit (user_id, action, window_started_at, request_count)
  values (auth.uid(), p_action, now_at, 1)
  on conflict (user_id, action) do update
    set window_started_at = case
          when now_at - rate_limit.window_started_at >= window_seconds * interval '1 second' then now_at
          else rate_limit.window_started_at
        end,
        request_count = case
          when now_at - rate_limit.window_started_at >= window_seconds * interval '1 second' then 1
          else rate_limit.request_count + 1
        end
  returning request_count into current_count;

  return current_count <= request_limit;
end;
$$;

revoke all on function public.consume_urbix_ai_quota(text) from public, anon;
grant execute on function public.consume_urbix_ai_quota(text) to authenticated;

do $$
declare
  report_id_type text;
begin
  select format_type(a.atttypid, a.atttypmod)
    into report_id_type
    from pg_attribute as a
   where a.attrelid = 'public.reports'::regclass
     and a.attname = 'id'
     and a.attnum > 0
     and not a.attisdropped;
  if report_id_type is null then
    raise exception 'public.reports must have an id column before this migration';
  end if;
  execute format(
    'create table if not exists public.urbix_ai_suggestion_reviews (
      id uuid primary key default gen_random_uuid(),
      report_id %s not null references public.reports(id) on delete restrict,
      admin_id uuid not null references auth.users(id) on delete restrict,
      suggestion_type text not null check (suggestion_type in (''report_analysis'', ''possible_duplicate'')),
      decision text not null check (decision in (''reviewed'', ''dismissed'')),
      note text not null check (char_length(btrim(note)) between 3 and 1000),
      created_at timestamptz not null default now()
    )', report_id_type
  );
end;
$$;

create index if not exists urbix_ai_suggestion_reviews_report_time_idx
  on public.urbix_ai_suggestion_reviews (report_id, created_at desc);
alter table public.urbix_ai_suggestion_reviews enable row level security;
revoke all on public.urbix_ai_suggestion_reviews from anon, authenticated;
grant select on public.urbix_ai_suggestion_reviews to authenticated;

create policy "Administrators can view AI suggestion review history"
  on public.urbix_ai_suggestion_reviews for select to authenticated
  using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false));

create or replace function public.review_urbix_ai_suggestion(
  p_report_id text,
  p_suggestion_type text,
  p_decision text,
  p_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  review_id uuid;
begin
  if auth.uid() is null or coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false) = false then
    raise exception 'Administrator access required';
  end if;
  if p_suggestion_type not in ('report_analysis', 'possible_duplicate') then
    raise exception 'Unsupported suggestion type';
  end if;
  if p_decision not in ('reviewed', 'dismissed') then
    raise exception 'Unsupported decision';
  end if;
  if p_note is null or char_length(btrim(p_note)) < 3 or char_length(btrim(p_note)) > 1000 then
    raise exception 'Review note must be between 3 and 1000 characters';
  end if;

  insert into public.urbix_ai_suggestion_reviews (report_id, admin_id, suggestion_type, decision, note)
  select report.id, auth.uid(), p_suggestion_type, p_decision, btrim(p_note)
    from public.reports as report
   where report.id::text = p_report_id
  returning id into review_id;
  if review_id is null then
    raise exception 'Report not found';
  end if;
  return review_id;
end;
$$;

revoke all on function public.review_urbix_ai_suggestion(text, text, text, text) from public, anon;
grant execute on function public.review_urbix_ai_suggestion(text, text, text, text) to authenticated;

create or replace function public.get_urbix_civic_intelligence()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if auth.uid() is null then
    raise exception 'Sign in to view civic intelligence';
  end if;

  with report_rows as materialized (
    select report.id,
           report.title,
           report.created_at,
           report.status::text as status,
           coalesce(nullif(btrim(report.area), ''), 'Area not provided') as area,
           coalesce(nullif(btrim(report.category::text), ''), 'Uncategorized') as category,
           coalesce(nullif(regexp_replace(lower(btrim(report.title)), '\s+', ' ', 'g'), ''), '[untitled]') as title_key
      from public.reports as report
  ),
  recurring_groups as (
    select area, category, count(*)::bigint as total
      from report_rows
     group by area, category
    having count(*) > 1
     order by total desc, area, category
     limit 10
  ),
  duplicate_groups as (
    select title_key, min(title) as title, area, category, count(*)::bigint as total
      from report_rows
     where title_key <> '[untitled]'
     group by title_key, area, category
    having count(*) > 1
     order by total desc, area, category, title
     limit 10
  ),
  emerging_groups as (
    select area, category,
           count(*) filter (where created_at >= now() - interval '30 days')::bigint as recent_total,
           count(*) filter (where created_at >= now() - interval '60 days' and created_at < now() - interval '30 days')::bigint as previous_total
      from report_rows
     where created_at >= now() - interval '60 days'
     group by area, category
    having count(*) filter (where created_at >= now() - interval '30 days') >= 3
       and count(*) filter (where created_at >= now() - interval '30 days')
         > count(*) filter (where created_at >= now() - interval '60 days' and created_at < now() - interval '30 days')
     order by (count(*) filter (where created_at >= now() - interval '30 days')
              - count(*) filter (where created_at >= now() - interval '60 days' and created_at < now() - interval '30 days')) desc,
              area, category
     limit 10
  ),
  ai_suggestions as (
    select report.id::text as report_id,
           report.title,
           report.created_at,
           report.category::text as category,
           report.priority::text as reported_priority,
           report.ai_suggested_category,
           report.ai_suggested_priority,
           report.ai_key_issue,
           report.ai_analysis_note,
           report.ai_summary,
           report.ai_suggested_action,
           report.ai_explanation,
           report.ai_analysis_source
      from public.reports as report
     where report.ai_suggested_action is not null
     order by report.created_at desc
     limit 20
  )
  select jsonb_build_object(
    'report_count', (select count(*)::bigint from report_rows),
    'recurring_patterns', coalesce((
      select jsonb_agg(jsonb_build_object(
        'area', groups.area, 'category', groups.category, 'count', groups.total,
        'suggested_action', 'Review whether these reports describe a shared infrastructure issue; verify each report before deciding on work.',
        'reports', coalesce((
          select jsonb_agg(jsonb_build_object('id', evidence.id::text, 'title', evidence.title, 'created_at', evidence.created_at, 'status', evidence.status) order by evidence.created_at desc)
            from (select rows.id, rows.title, rows.created_at, rows.status from report_rows as rows where rows.area = groups.area and rows.category = groups.category order by rows.created_at desc limit 6) as evidence
        ), '[]'::jsonb)
      ) order by groups.total desc, groups.area, groups.category)
        from recurring_groups as groups
    ), '[]'::jsonb),
    'duplicate_clusters', coalesce((
      select jsonb_agg(jsonb_build_object(
        'title', groups.title, 'area', groups.area, 'category', groups.category, 'count', groups.total,
        'match_rule', 'Normalized title, area, and category match exactly.',
        'reports', coalesce((
          select jsonb_agg(jsonb_build_object('id', evidence.id::text, 'title', evidence.title, 'created_at', evidence.created_at, 'status', evidence.status) order by evidence.created_at desc)
            from (select rows.id, rows.title, rows.created_at, rows.status from report_rows as rows where rows.title_key = groups.title_key and rows.area = groups.area and rows.category = groups.category order by rows.created_at desc limit 8) as evidence
        ), '[]'::jsonb)
      ) order by groups.total desc, groups.area, groups.category, groups.title)
        from duplicate_groups as groups
    ), '[]'::jsonb),
    'emerging_patterns', coalesce((
      select jsonb_agg(jsonb_build_object(
        'area', groups.area, 'category', groups.category,
        'recent_count', groups.recent_total, 'previous_count', groups.previous_total,
        'change', groups.recent_total - groups.previous_total,
        'recent_reports', coalesce((
          select jsonb_agg(jsonb_build_object('id', evidence.id::text, 'title', evidence.title, 'created_at', evidence.created_at, 'status', evidence.status) order by evidence.created_at desc)
            from (select rows.id, rows.title, rows.created_at, rows.status from report_rows as rows where rows.area = groups.area and rows.category = groups.category and rows.created_at >= now() - interval '30 days' order by rows.created_at desc limit 6) as evidence
        ), '[]'::jsonb),
        'historical_reports', coalesce((
          select jsonb_agg(jsonb_build_object('id', evidence.id::text, 'title', evidence.title, 'created_at', evidence.created_at, 'status', evidence.status) order by evidence.created_at desc)
            from (select rows.id, rows.title, rows.created_at, rows.status from report_rows as rows where rows.area = groups.area and rows.category = groups.category and rows.created_at >= now() - interval '60 days' and rows.created_at < now() - interval '30 days' order by rows.created_at desc limit 6) as evidence
        ), '[]'::jsonb)
      ) order by groups.recent_total - groups.previous_total desc, groups.area, groups.category)
        from emerging_groups as groups
    ), '[]'::jsonb),
    'ai_suggestions', coalesce((
      select jsonb_agg(to_jsonb(suggestion) order by suggestion.created_at desc) from ai_suggestions as suggestion
    ), '[]'::jsonb)
  ) into result;

  return result;
end;
$$;

revoke all on function public.get_urbix_civic_intelligence() from public, anon;
grant execute on function public.get_urbix_civic_intelligence() to authenticated;
