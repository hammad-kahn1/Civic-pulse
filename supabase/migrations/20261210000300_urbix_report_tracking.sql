do $$
declare
  report_id_type text;
begin
  select format_type(a.atttypid, a.atttypmod)
    into report_id_type
    from pg_attribute a
   where a.attrelid = 'public.reports'::regclass
     and a.attname = 'id'
     and a.attnum > 0
     and not a.attisdropped;

  if report_id_type is null then
    raise exception 'public.reports must have an id column before this migration';
  end if;

  execute format(
    'create table if not exists public.report_tracking (
      report_id %s not null references public.reports(id) on delete cascade,
      user_id uuid not null references auth.users(id) on delete cascade,
      kind text not null check (kind in (''follow'', ''bookmark'')),
      created_at timestamptz not null default now(),
      primary key (report_id, user_id, kind)
    )', report_id_type
  );

  execute format(
    'create table if not exists public.report_activity (
      id uuid primary key default gen_random_uuid(),
      report_id %s not null references public.reports(id) on delete cascade,
      event_type text not null check (event_type in (''report_submitted'', ''report_reviewed'', ''status_changed'', ''update_posted'', ''report_resolved'')),
      description text not null check (char_length(btrim(description)) between 1 and 2000),
      actor_id uuid references auth.users(id) on delete set null,
      created_at timestamptz not null default now()
    )', report_id_type
  );
end $$;

create index if not exists report_tracking_user_kind_idx
  on public.report_tracking (user_id, kind, created_at desc);
create index if not exists report_activity_report_time_idx
  on public.report_activity (report_id, created_at, id);

alter table public.report_tracking enable row level security;
alter table public.report_activity enable row level security;

revoke all on public.report_tracking from anon, authenticated;
grant select, insert, delete on public.report_tracking to authenticated;
revoke all on public.report_activity from anon, authenticated;
grant select, insert on public.report_activity to authenticated;

create policy "Users can view their own report tracking"
  on public.report_tracking for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Users can follow or bookmark reports for themselves"
  on public.report_tracking for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Users can remove their own follows and bookmarks"
  on public.report_tracking for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can view activity for visible reports"
  on public.report_activity for select to authenticated
  using (exists (
    select 1 from public.reports as r where r.id = report_activity.report_id
  ));
create policy "Only admins can post report updates"
  on public.report_activity for insert to authenticated
  with check (
    coalesce((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
    and actor_id = (select auth.uid())
    and event_type = 'update_posted'
  );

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
      or new.ai_analysis_source is distinct from 'demo' then
      raise exception 'Generated report fields are server managed';
    end if;
  else
    if new.category is distinct from old.category
      or new.priority is distinct from old.priority
      or new.ai_summary is distinct from old.ai_summary
      or new.ai_suggested_action is distinct from old.ai_suggested_action
      or new.ai_analysis_source is distinct from old.ai_analysis_source then
      raise exception 'Generated report fields are server managed';
    end if;
    if new.status is distinct from old.status and not is_admin then
      raise exception 'Only administrators can change report status';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_report_generated_fields on public.reports;
create trigger guard_report_generated_fields
before insert or update on public.reports
for each row execute function public.guard_report_generated_fields();

create or replace function public.record_report_submission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.report_activity (report_id, event_type, description, actor_id, created_at)
  values (new.id, 'report_submitted', 'Report submitted.', new.user_id, coalesce(new.created_at, now()));
  return new;
end;
$$;

create or replace function public.record_report_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed_event text;
  event_description text;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  if lower(trim(new.status::text)) in ('resolved', 'closed', 'done') then
    changed_event := 'report_resolved';
  elsif lower(trim(new.status::text)) in ('in progress', 'in_progress', 'reviewed') then
    changed_event := 'report_reviewed';
  else
    changed_event := 'status_changed';
  end if;
  event_description := format('Status changed from %s to %s.', coalesce(old.status::text, 'unknown'), coalesce(new.status::text, 'unknown'));

  insert into public.report_activity (report_id, event_type, description, actor_id)
  values (new.id, changed_event, event_description, auth.uid());
  return new;
end;
$$;

revoke all on function public.record_report_submission() from public, anon, authenticated;
revoke all on function public.record_report_status_change() from public, anon, authenticated;

drop trigger if exists record_report_submission on public.reports;
create trigger record_report_submission
after insert on public.reports
for each row execute function public.record_report_submission();

drop trigger if exists record_report_status_change on public.reports;
create trigger record_report_status_change
after update of status on public.reports
for each row execute function public.record_report_status_change();

insert into public.report_activity (report_id, event_type, description, actor_id, created_at)
select r.id, 'report_submitted', 'Report submitted.', r.user_id, coalesce(r.created_at, now())
  from public.reports as r
 where not exists (
   select 1 from public.report_activity as activity
    where activity.report_id = r.id and activity.event_type = 'report_submitted'
 );

create or replace function public.publish_report_update(
  p_report_id text,
  p_description text,
  p_status text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  status_type text;
  status_value text;
  matching_enum_status text;
begin
  if auth.uid() is null or coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false) = false then
    raise exception 'Administrator access required';
  end if;
  if p_description is null or char_length(btrim(p_description)) < 10 or char_length(btrim(p_description)) > 2000 then
    raise exception 'Update description must be between 10 and 2000 characters';
  end if;
  if p_status is not null and lower(btrim(p_status)) not in (
    'open', 'new', 'pending', 'in progress', 'in_progress', 'reviewed',
    'resolved', 'closed', 'done'
  ) then
    raise exception 'Unsupported report status';
  end if;
  if not exists (select 1 from public.reports as r where r.id::text = p_report_id) then
    raise exception 'Report not found';
  end if;

  insert into public.report_activity (report_id, event_type, description, actor_id)
  select r.id, 'update_posted', btrim(p_description), auth.uid()
    from public.reports as r
   where r.id::text = p_report_id;

  if p_status is not null then
    select format_type(a.atttypid, a.atttypmod)
      into status_type
      from pg_attribute as a
     where a.attrelid = 'public.reports'::regclass
       and a.attname = 'status'
       and a.attnum > 0
       and not a.attisdropped;
    if status_type is null then
      raise exception 'public.reports must have a status column';
    end if;
    status_value := btrim(p_status);
    select enum_value.enumlabel
      into matching_enum_status
      from pg_enum as enum_value
      join pg_attribute as status_attribute
        on status_attribute.attrelid = 'public.reports'::regclass
       and status_attribute.attname = 'status'
       and status_attribute.attnum > 0
       and not status_attribute.attisdropped
       and status_attribute.atttypid = enum_value.enumtypid
     where lower(enum_value.enumlabel) = lower(btrim(p_status))
        or lower(enum_value.enumlabel) = replace(lower(btrim(p_status)), ' ', '_')
     limit 1;
    if matching_enum_status is not null then
      status_value := matching_enum_status;
    end if;
    execute format('update public.reports set status = $1::%s where id::text = $2', status_type)
      using status_value, p_report_id;
  end if;
end;
$$;

revoke all on function public.publish_report_update(text, text, text) from public, anon;
grant execute on function public.publish_report_update(text, text, text) to authenticated;
