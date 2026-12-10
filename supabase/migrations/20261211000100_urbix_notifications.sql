create table public.platform_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  message text not null check (char_length(btrim(message)) between 1 and 2000),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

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
    'create table public.urbix_notifications (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null references auth.users(id) on delete cascade,
      report_id %s references public.reports(id) on delete cascade,
      event_type text not null check (event_type in (''report_reviewed'', ''status_changed'', ''update_posted'', ''report_resolved'', ''announcement'')),
      title text not null check (char_length(btrim(title)) between 1 and 160),
      message text not null check (char_length(btrim(message)) between 1 and 2000),
      source_activity_id uuid references public.report_activity(id) on delete cascade,
      announcement_id uuid references public.platform_announcements(id) on delete cascade,
      read_at timestamptz,
      created_at timestamptz not null default now(),
      constraint urbix_notifications_source_check check (
        (source_activity_id is not null and announcement_id is null and report_id is not null and event_type <> ''announcement'')
        or (source_activity_id is null and announcement_id is not null and report_id is null and event_type = ''announcement'')
      )
    )', report_id_type
  );
end $$;

alter table public.urbix_notifications replica identity full;

create index urbix_notifications_user_created_idx
  on public.urbix_notifications (user_id, created_at desc, id);
create index urbix_notifications_unread_user_idx
  on public.urbix_notifications (user_id, created_at desc)
  where read_at is null;
create unique index urbix_notifications_activity_once_idx
  on public.urbix_notifications (user_id, source_activity_id)
  where source_activity_id is not null;
create unique index urbix_notifications_announcement_once_idx
  on public.urbix_notifications (user_id, announcement_id)
  where announcement_id is not null;

alter table public.urbix_notifications enable row level security;
alter table public.platform_announcements enable row level security;
revoke all on public.urbix_notifications from anon, authenticated;
grant select, delete on public.urbix_notifications to authenticated;
grant update (read_at) on public.urbix_notifications to authenticated;
revoke all on public.platform_announcements from anon, authenticated;
grant select on public.platform_announcements to authenticated;

create policy "Users can read their own notifications"
  on public.urbix_notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Users can mark their own notifications read"
  on public.urbix_notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users can dismiss their own notifications"
  on public.urbix_notifications for delete to authenticated
  using (user_id = (select auth.uid()));
create policy "Authenticated users can read platform announcements"
  on public.platform_announcements for select to authenticated
  using (true);

create or replace function public.notify_followers_of_report_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  notification_title text;
begin
  if new.event_type not in ('report_reviewed', 'status_changed', 'update_posted', 'report_resolved') then
    return new;
  end if;

  notification_title := case new.event_type
    when 'report_reviewed' then 'Report reviewed'
    when 'status_changed' then 'Report status changed'
    when 'report_resolved' then 'Report resolved'
    else 'Progress update'
  end;

  insert into public.urbix_notifications
    (user_id, report_id, event_type, title, message, source_activity_id, created_at)
  select tracking.user_id, new.report_id, new.event_type, notification_title,
         new.description, new.id, new.created_at
    from public.report_tracking as tracking
   where tracking.report_id = new.report_id
     and tracking.kind = 'follow'
  on conflict do nothing;

  return new;
end;
$$;

revoke all on function public.notify_followers_of_report_activity() from public, anon, authenticated;
drop trigger if exists notify_followers_of_report_activity on public.report_activity;
create trigger notify_followers_of_report_activity
after insert on public.report_activity
for each row execute function public.notify_followers_of_report_activity();

create or replace function public.notify_users_of_announcement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.urbix_notifications
    (user_id, event_type, title, message, announcement_id, created_at)
  select users.id, 'announcement', new.title, new.message, new.id, new.created_at
    from auth.users as users
  on conflict do nothing;
  return new;
end;
$$;

revoke all on function public.notify_users_of_announcement() from public, anon, authenticated;
create trigger notify_users_of_announcement
after insert on public.platform_announcements
for each row execute function public.notify_users_of_announcement();

create or replace function public.publish_platform_announcement(
  p_title text,
  p_message text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  announcement_id uuid;
begin
  if auth.uid() is null or coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false) = false then
    raise exception 'Administrator access required';
  end if;
  if p_title is null or char_length(btrim(p_title)) < 4 or char_length(btrim(p_title)) > 160 then
    raise exception 'Announcement titles must be between 4 and 160 characters';
  end if;
  if p_message is null or char_length(btrim(p_message)) < 10 or char_length(btrim(p_message)) > 2000 then
    raise exception 'Announcement messages must be between 10 and 2000 characters';
  end if;

  insert into public.platform_announcements (title, message, created_by)
  values (btrim(p_title), btrim(p_message), auth.uid())
  returning id into announcement_id;
  return announcement_id;
end;
$$;

revoke all on function public.publish_platform_announcement(text, text) from public, anon;
grant execute on function public.publish_platform_announcement(text, text) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'urbix_notifications'
     ) then
    alter publication supabase_realtime add table public.urbix_notifications;
  end if;
end $$;

