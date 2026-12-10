create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Community member'
    check (char_length(btrim(display_name)) between 2 and 60),
  bio text not null default '' check (char_length(btrim(bio)) <= 280),
  avatar_path text,
  is_public boolean not null default false,
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_avatar_path_owner_check
    check (avatar_path is null or avatar_path = (id::text || '/avatar'))
);

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_name text;
begin
  requested_name := left(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 60);
  if char_length(requested_name) < 2 then
    requested_name := 'Community member';
  end if;

  insert into public.profiles (id, display_name, joined_at)
  values (new.id, requested_name, coalesce(new.created_at, now()))
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.create_profile_for_new_user() from public, anon, authenticated;
create trigger create_profile_after_auth_signup
after insert on auth.users
for each row execute function public.create_profile_for_new_user();

insert into public.profiles (id, display_name, joined_at)
select users.id,
       case
         when char_length(left(btrim(coalesce(users.raw_user_meta_data ->> 'display_name', '')), 60)) >= 2
           then left(btrim(users.raw_user_meta_data ->> 'display_name'), 60)
         else 'Community member'
       end,
       coalesce(users.created_at, now())
  from auth.users as users
on conflict (id) do nothing;

create or replace function public.touch_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger touch_profile_updated_at
before update on public.profiles
for each row execute function public.touch_profile_updated_at();

create index reports_user_created_idx on public.reports (user_id, created_at desc);
create index report_votes_user_created_idx on public.report_votes (user_id, created_at desc);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, bio, is_public, avatar_path) on public.profiles to authenticated;

create policy "Members can view their own and public profiles"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or is_public);
create policy "Members can update only their own profiles"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create or replace function public.get_profile_contribution_stats(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  report_total bigint;
  vote_total bigint;
  follow_total bigint := null;
  saved_total bigint := null;
  resolved_total bigint;
  meaningful_report_total bigint;
  distinct_vote_total bigint;
  unique_resolved_total bigint;
  badge_codes text[] := array[]::text[];
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles as profile
     where profile.id = p_user_id
       and (profile.id = (select auth.uid()) or profile.is_public)
  ) then
    return null;
  end if;

  select count(*)::bigint,
         (count(*) filter (where lower(coalesce(report.status::text, '')) in ('resolved', 'closed', 'done')))::bigint,
         (count(distinct (lower(btrim(coalesce(report.title, ''))), lower(btrim(coalesce(report.area, '')))))
           filter (where lower(coalesce(report.status::text, '')) in ('resolved', 'closed', 'done')))::bigint
    into report_total, resolved_total, unique_resolved_total
    from public.reports as report
   where report.user_id = p_user_id;

  select count(*)::bigint into vote_total
    from public.report_votes as vote
   where vote.user_id = p_user_id;

  select count(distinct (lower(btrim(coalesce(report.title, ''))), lower(btrim(coalesce(report.area, '')))))::bigint
    into distinct_vote_total
    from public.report_votes as vote
    join public.reports as report on report.id = vote.report_id
   where vote.user_id = p_user_id;

  -- Normalize title and area so repeated submissions of the same issue do not
  -- multiply contribution badges.
  select count(distinct (lower(btrim(coalesce(report.title, ''))), lower(btrim(coalesce(report.area, '')))))::bigint
    into meaningful_report_total
    from public.reports as report
   where report.user_id = p_user_id
     and (
       lower(coalesce(report.status::text, '')) in ('resolved', 'closed', 'done')
       or exists (
         select 1 from public.report_votes as other_vote
          where other_vote.report_id = report.id
            and other_vote.user_id <> p_user_id
       )
     );

  if p_user_id = (select auth.uid()) then
    select count(*) filter (where tracking.kind = 'follow')::bigint,
           count(*) filter (where tracking.kind = 'bookmark')::bigint
      into follow_total, saved_total
      from public.report_tracking as tracking
     where tracking.user_id = p_user_id;
  end if;

  if meaningful_report_total >= 1 then badge_codes := array_append(badge_codes, 'first_report'); end if;
  if meaningful_report_total >= 3 then badge_codes := array_append(badge_codes, 'active_contributor'); end if;
  if distinct_vote_total >= 5 then badge_codes := array_append(badge_codes, 'community_supporter'); end if;
  if unique_resolved_total >= 3 and distinct_vote_total >= 10 then badge_codes := array_append(badge_codes, 'civic_champion'); end if;

  return jsonb_build_object(
    'reports_submitted', report_total,
    'community_votes', vote_total,
    'followed_reports', follow_total,
    'saved_reports', saved_total,
    'resolved_reports', resolved_total,
    'badges', badge_codes
  );
end;
$$;

revoke all on function public.get_profile_contribution_stats(uuid) from public, anon;
grant execute on function public.get_profile_contribution_stats(uuid) to authenticated;

create or replace function public.get_profile_recent_contributions(
  p_user_id uuid,
  p_limit integer default 12
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  contribution_rows jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles as profile
     where profile.id = p_user_id
       and (profile.id = (select auth.uid()) or profile.is_public)
  ) then
    return null;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'event_id', recent.event_id,
           'event_type', recent.event_type,
           'report_id', recent.report_id,
           'title', recent.title,
           'created_at', recent.created_at
         ) order by recent.created_at desc), '[]'::jsonb)
    into contribution_rows
    from (
      select entries.event_id, entries.event_type, entries.report_id, entries.title, entries.created_at
        from (
          select 'report:' || report.id::text as event_id,
                 'report_submitted'::text as event_type,
                 report.id::text as report_id,
                 coalesce(report.title, 'Untitled report') as title,
                 report.created_at
            from public.reports as report
           where report.user_id = p_user_id
          union all
          select 'vote:' || vote.report_id::text,
                 'community_vote'::text,
                 report.id::text,
                 coalesce(report.title, 'Untitled report'),
                 vote.created_at
            from public.report_votes as vote
            join public.reports as report on report.id = vote.report_id
           where vote.user_id = p_user_id
          union all
          select tracking.kind || ':' || tracking.report_id::text,
                 case tracking.kind when 'follow' then 'report_followed' else 'report_saved' end,
                 report.id::text,
                 coalesce(report.title, 'Untitled report'),
                 tracking.created_at
            from public.report_tracking as tracking
            join public.reports as report on report.id = tracking.report_id
           where tracking.user_id = p_user_id
             and p_user_id = (select auth.uid())
        ) as entries
       order by entries.created_at desc
       limit greatest(1, least(coalesce(p_limit, 12), 30))
    ) as recent;

  return contribution_rows;
end;
$$;

revoke all on function public.get_profile_recent_contributions(uuid, integer) from public, anon;
grant execute on function public.get_profile_recent_contributions(uuid, integer) to authenticated;

create or replace function public.get_profile_resolved_reports(
  p_user_id uuid,
  p_limit integer default 6
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  report_rows jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles as profile
     where profile.id = p_user_id
       and (profile.id = (select auth.uid()) or profile.is_public)
  ) then
    return null;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', recent.id,
           'title', recent.title,
           'area', recent.area,
           'created_at', recent.created_at
         ) order by recent.created_at desc), '[]'::jsonb)
    into report_rows
    from (
      select report.id::text as id,
             report.title,
             report.area,
             report.created_at
        from public.reports as report
       where report.user_id = p_user_id
         and lower(coalesce(report.status::text, '')) in ('resolved', 'closed', 'done')
       order by report.created_at desc
       limit greatest(1, least(coalesce(p_limit, 6), 30))
    ) as recent;

  return report_rows;
end;
$$;

revoke all on function public.get_profile_resolved_reports(uuid, integer) from public, anon;
grant execute on function public.get_profile_resolved_reports(uuid, integer) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-avatars', 'profile-avatars', false, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

alter table storage.objects enable row level security;

create policy "Members can view their own and public profile avatars"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'profile-avatars'
    and storage.filename(name) = 'avatar'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1 from public.profiles as profile
         where profile.id::text = (storage.foldername(name))[1]
           and profile.is_public
      )
    )
  );
create policy "Members can upload their own profile avatar"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'profile-avatars'
    and storage.filename(name) = 'avatar'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Members can replace their own profile avatar"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'profile-avatars'
    and storage.filename(name) = 'avatar'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'profile-avatars'
    and storage.filename(name) = 'avatar'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Members can remove their own profile avatar"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'profile-avatars'
    and storage.filename(name) = 'avatar'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
