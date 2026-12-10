alter table public.reports
  add column if not exists latitude double precision,
  add column if not exists longitude double precision;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.reports'::regclass
      and conname = 'reports_coordinates_pair_check'
  ) then
    alter table public.reports
      add constraint reports_coordinates_pair_check
      check ((latitude is null) = (longitude is null));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.reports'::regclass
      and conname = 'reports_latitude_range_check'
  ) then
    alter table public.reports
      add constraint reports_latitude_range_check
      check (latitude is null or latitude between -90 and 90);
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.reports'::regclass
      and conname = 'reports_longitude_range_check'
  ) then
    alter table public.reports
      add constraint reports_longitude_range_check
      check (longitude is null or longitude between -180 and 180);
  end if;
end $$;

create index if not exists reports_coordinates_idx
  on public.reports (latitude, longitude)
  where latitude is not null and longitude is not null;
