-- AI output is written only by the authenticated server route using the
-- server-only service role key. Existing report columns and policies remain.
alter table public.reports
  add column if not exists ai_summary text,
  add column if not exists ai_suggested_action text,
  add column if not exists ai_analysis_source text not null default 'demo';

create or replace function public.guard_report_generated_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    if tg_op = 'INSERT' then
      if new.category is not null or new.priority is not null
        or new.status is not null or new.ai_summary is not null
        or new.ai_suggested_action is not null
        or new.ai_analysis_source is distinct from 'demo' then
        raise exception 'Generated report fields are server managed';
      end if;
    elsif new.category is distinct from old.category
      or new.priority is distinct from old.priority
      or new.status is distinct from old.status
      or new.ai_summary is distinct from old.ai_summary
      or new.ai_suggested_action is distinct from old.ai_suggested_action
      or new.ai_analysis_source is distinct from old.ai_analysis_source then
      raise exception 'Generated report fields are server managed';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_report_generated_fields on public.reports;
create trigger guard_report_generated_fields
before insert or update on public.reports
for each row execute function public.guard_report_generated_fields();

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
    'create table if not exists public.report_votes (
      report_id %s not null references public.reports(id) on delete cascade,
      user_id uuid not null references auth.users(id) on delete cascade,
      created_at timestamptz not null default now(),
      primary key (report_id, user_id)
    )', report_id_type
  );
end;
$$;

alter table public.report_votes enable row level security;
revoke all on public.report_votes from anon, authenticated;
grant select, insert, delete on public.report_votes to authenticated;

create policy "Users can view their own report votes"
  on public.report_votes for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Users can cast their own report votes"
  on public.report_votes for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Users can remove their own report votes"
  on public.report_votes for delete to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.get_report_vote_stats(p_report_ids text[])
returns table (report_id text, vote_count bigint, voted_by_me boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select requested.report_id,
         count(votes.user_id)::bigint,
         coalesce(bool_or(votes.user_id = (select auth.uid())), false)
    from unnest(p_report_ids) as requested(report_id)
    left join public.report_votes as votes
      on votes.report_id::text = requested.report_id
   group by requested.report_id
$$;

revoke all on function public.get_report_vote_stats(text[]) from public, anon;
grant execute on function public.get_report_vote_stats(text[]) to authenticated;

create or replace function public.broadcast_report_vote_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed_report_id text;
begin
  changed_report_id := coalesce(new.report_id, old.report_id)::text;
  perform realtime.send(
    jsonb_build_object('report_id', changed_report_id),
    'vote_changed',
    'report_votes',
    true
  );
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists broadcast_report_vote_change on public.report_votes;
create trigger broadcast_report_vote_change
after insert or delete on public.report_votes
for each row execute function public.broadcast_report_vote_change();

create policy "Authenticated users can receive report vote updates"
  on realtime.messages for select to authenticated
  using (topic = 'report_votes');

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'reports'
    ) then
      execute 'alter publication supabase_realtime add table public.reports';
    end if;
  end if;
end;
$$;
