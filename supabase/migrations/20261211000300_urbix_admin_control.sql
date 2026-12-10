-- Administrator control center audit records. The existing reports relation is
-- supplied by the project database; derive its id type to stay schema-compatible.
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
    'create table if not exists public.report_moderation_events (
      id uuid primary key default gen_random_uuid(),
      report_id %s not null references public.reports(id) on delete restrict,
      related_report_id %s references public.reports(id) on delete set null,
      actor_id uuid references auth.users(id) on delete set null,
      category text not null check (category in (''inappropriate'', ''misleading'', ''duplicate'', ''abusive'', ''other'')),
      decision text not null check (decision in (''no_action'', ''marked_duplicate'', ''actioned'', ''restored'')),
      reason text not null check (char_length(btrim(reason)) between 3 and 2000),
      created_at timestamptz not null default now(),
      check (related_report_id is null or related_report_id <> report_id)
    )', report_id_type, report_id_type
  );
end $$;

create table if not exists public.user_moderation_events (
  id uuid primary key default gen_random_uuid(),
  target_user_id uuid references auth.users(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('suspended', 'restored')),
  reason text not null check (char_length(btrim(reason)) between 3 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists report_moderation_report_time_idx
  on public.report_moderation_events (report_id, created_at desc);
create index if not exists report_moderation_actor_time_idx
  on public.report_moderation_events (actor_id, created_at desc);
create index if not exists user_moderation_target_time_idx
  on public.user_moderation_events (target_user_id, created_at desc);
create index if not exists user_moderation_actor_time_idx
  on public.user_moderation_events (actor_id, created_at desc);

alter table public.report_moderation_events enable row level security;
alter table public.user_moderation_events enable row level security;
revoke all on public.report_moderation_events from anon, authenticated;
revoke all on public.user_moderation_events from anon, authenticated;
grant select on public.report_moderation_events to authenticated;
grant select on public.user_moderation_events to authenticated;

create policy "Administrators can read report moderation history"
  on public.report_moderation_events for select to authenticated
  using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false));
create policy "Administrators can read account moderation history"
  on public.user_moderation_events for select to authenticated
  using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false));

create or replace function public.record_report_moderation(
  p_report_id text,
  p_category text,
  p_decision text,
  p_reason text,
  p_related_report_id text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  event_id uuid;
begin
  if auth.uid() is null or coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false) = false then
    raise exception 'Administrator access required';
  end if;
  if p_category not in ('inappropriate', 'misleading', 'duplicate', 'abusive', 'other') then
    raise exception 'Unsupported moderation category';
  end if;
  if p_decision not in ('no_action', 'marked_duplicate', 'actioned', 'restored') then
    raise exception 'Unsupported moderation decision';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(btrim(p_reason)) > 2000 then
    raise exception 'Moderation reason must be between 3 and 2000 characters';
  end if;
  if not exists (select 1 from public.reports as report where report.id::text = p_report_id) then
    raise exception 'Report not found';
  end if;
  if p_related_report_id is not null and (
    p_related_report_id = p_report_id or
    not exists (select 1 from public.reports as report where report.id::text = p_related_report_id)
  ) then
    raise exception 'Related report is invalid';
  end if;

  insert into public.report_moderation_events (
    report_id, related_report_id, actor_id, category, decision, reason
  )
  select report.id, related.id, auth.uid(), p_category, p_decision, btrim(p_reason)
    from public.reports as report
    left join public.reports as related on related.id::text = p_related_report_id
   where report.id::text = p_report_id
  returning id into event_id;
  return event_id;
end;
$$;

revoke all on function public.record_report_moderation(text, text, text, text, text) from public, anon;
grant execute on function public.record_report_moderation(text, text, text, text, text) to authenticated;

create or replace function public.get_admin_control_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  activity_rows jsonb;
begin
  if auth.uid() is null or coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false) = false then
    raise exception 'Administrator access required';
  end if;

  select coalesce(jsonb_agg(to_jsonb(activity) order by activity.created_at desc), '[]'::jsonb)
    into activity_rows
    from (
      select 'report:' || event.id::text as event_id,
             event.event_type as event_type,
             event.description,
             event.created_at,
             event.report_id::text as report_id,
             coalesce(profile.display_name, 'Community member') as actor_name,
             coalesce(report.title, 'Report') as report_title
        from public.report_activity as event
        left join public.profiles as profile on profile.id = event.actor_id
        left join public.reports as report on report.id = event.report_id
      union all
      select 'moderation:' || event.id::text,
             'report_moderated',
             event.category || ': ' || event.decision || ' — ' || event.reason,
             event.created_at,
             event.report_id::text,
             coalesce(profile.display_name, 'Administrator'),
             coalesce(report.title, 'Report')
        from public.report_moderation_events as event
        left join public.profiles as profile on profile.id = event.actor_id
        left join public.reports as report on report.id = event.report_id
      union all
      select 'account:' || event.id::text,
             'account_' || event.action,
             'Account ' || coalesce(event.target_user_id::text, 'deleted') || ' moderation: ' || event.action || ' — ' || event.reason,
             event.created_at,
             null::text,
             coalesce(profile.display_name, 'Administrator'),
             null::text
        from public.user_moderation_events as event
        left join public.profiles as profile on profile.id = event.actor_id
      order by created_at desc
      limit 30
    ) as activity;

  return jsonb_build_object(
    'total_users', (select count(*) from auth.users),
    'total_reports', (select count(*) from public.reports),
    'pending_reports', (select count(*) from public.reports where lower(btrim(coalesce(status::text, ''))) in ('open', 'new', 'pending')),
    'under_review_reports', (select count(*) from public.reports where lower(btrim(coalesce(status::text, ''))) in ('in progress', 'in_progress', 'reviewed', 'under review', 'under_review')),
    'resolved_reports', (select count(*) from public.reports where lower(btrim(coalesce(status::text, ''))) in ('resolved', 'closed', 'done')),
    'recent_activity', activity_rows
  );
end;
$$;

revoke all on function public.get_admin_control_overview() from public, anon;
grant execute on function public.get_admin_control_overview() to authenticated;
