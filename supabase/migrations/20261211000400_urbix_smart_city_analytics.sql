-- Analytics are returned as aggregate-only JSON. No report descriptions,
-- resident IDs, or exact coordinates leave the database through this function.
create index if not exists reports_analytics_created_idx
  on public.reports (created_at desc);
create index if not exists reports_analytics_area_category_idx
  on public.reports (area, category, created_at desc);

create or replace function public.get_urbix_report_analytics(
  p_from date default null,
  p_to date default null,
  p_category text default null,
  p_area text default null,
  p_priority text default null,
  p_status text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
  window_end timestamptz;
  window_start timestamptz;
  window_size interval;
  series_start timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Sign in to view community analytics';
  end if;
  if p_from is not null and p_to is not null and p_from > p_to then
    raise exception 'Start date must be on or before end date';
  end if;
  if p_from is not null and coalesce(p_to, current_date) - p_from > 3660 then
    raise exception 'Analytics date ranges cannot exceed ten years';
  end if;
  if p_category is not null and char_length(p_category) > 100 then
    raise exception 'Invalid category filter';
  end if;
  if p_area is not null and char_length(p_area) > 160 then
    raise exception 'Invalid area filter';
  end if;
  if p_priority is not null and char_length(p_priority) > 50 then
    raise exception 'Invalid priority filter';
  end if;
  if p_status is not null and char_length(p_status) > 60 then
    raise exception 'Invalid status filter';
  end if;

  window_end := coalesce(
    case when p_to is not null then ((p_to + 1)::timestamp at time zone 'UTC') end,
    date_trunc('day', now()) + interval '1 day'
  );
  window_start := coalesce(
    case when p_from is not null then (p_from::timestamp at time zone 'UTC') end,
    window_end - interval '30 days'
  );
  window_size := greatest(window_end - window_start, interval '1 day');
  series_start := coalesce(
    case when p_from is not null then (p_from::timestamp at time zone 'UTC') end,
    window_end - interval '12 months'
  );

  with filtered_reports as materialized (
    select report.id,
           report.created_at,
           report.user_id,
           report.latitude,
           report.longitude,
           coalesce(nullif(btrim(report.category::text), ''), 'Uncategorized') as category,
           coalesce(nullif(btrim(report.area), ''), 'Area not provided') as area,
           coalesce(nullif(btrim(report.priority::text), ''), 'Unknown') as priority,
           initcap(replace(lower(coalesce(nullif(btrim(report.status::text), ''), 'Unknown')), '_', ' ')) as status,
           replace(lower(coalesce(nullif(btrim(report.status::text), ''), '')), '_', ' ') as status_key
      from public.reports as report
     where (p_from is null or report.created_at >= (p_from::timestamp at time zone 'UTC'))
       and (p_to is null or report.created_at < ((p_to + 1)::timestamp at time zone 'UTC'))
       and (p_category is null or lower(coalesce(nullif(btrim(report.category::text), ''), 'Uncategorized')) = lower(btrim(p_category)))
       and (p_area is null or lower(coalesce(nullif(btrim(report.area), ''), 'Area not provided')) = lower(btrim(p_area)))
       and (p_priority is null or lower(coalesce(nullif(btrim(report.priority::text), ''), 'Unknown')) = lower(btrim(p_priority)))
       and (p_status is null or replace(lower(coalesce(nullif(btrim(report.status::text), ''), 'Unknown')), '_', ' ') = replace(lower(btrim(p_status)), '_', ' '))
  ),
  resolution_rows as materialized (
    select report.id, report.created_at, resolved.resolved_at
      from filtered_reports as report
      left join lateral (
        select max(activity.created_at) as resolved_at
          from public.report_activity as activity
         where activity.report_id = report.id
           and activity.event_type = 'report_resolved'
           and activity.created_at >= report.created_at
      ) as resolved on true
     where report.status_key in ('resolved', 'closed', 'done')
  ),
  vote_summary as (
    select count(*)::bigint as total_votes
      from public.report_votes as vote
      join filtered_reports as report on report.id = vote.report_id
  ),
  participant_summary as (
    select count(distinct participant.user_id)::bigint as participant_count
      from (
        select report.user_id from filtered_reports as report
        union
        select vote.user_id from public.report_votes as vote
        join filtered_reports as report on report.id = vote.report_id
      ) as participant
  ),
  category_rows as (
    select report.category as label, count(*)::bigint as total
      from filtered_reports as report group by report.category
  ),
  priority_rows as (
    select report.priority as label, count(*)::bigint as total
      from filtered_reports as report group by report.priority
  ),
  status_rows as (
    select report.status as label, count(*)::bigint as total
      from filtered_reports as report group by report.status
  ),
  area_rows as (
    select report.area as label, count(*)::bigint as total
      from filtered_reports as report group by report.area
  ),
  recurring_rows as (
    select report.area, report.category, count(*)::bigint as total
      from filtered_reports as report
     group by report.area, report.category
    having count(*) > 1
     order by total desc, report.area, report.category
     limit 8
  ),
  resolution_month_rows as (
    select date_trunc('month', resolution.resolved_at at time zone 'UTC') as month_start,
           count(*)::bigint as total
      from resolution_rows as resolution
     where resolution.resolved_at is not null
       and resolution.resolved_at >= series_start
       and resolution.resolved_at < window_end
     group by date_trunc('month', resolution.resolved_at at time zone 'UTC')
  ),
  resolution_month_series as (
    select generate_series(
      date_trunc('month', series_start at time zone 'UTC'),
      date_trunc('month', (window_end - interval '1 microsecond') at time zone 'UTC'),
      interval '1 month'
    ) as month_start
     where exists (select 1 from resolution_month_rows)
  ),
  resolution_output as (
    select to_char(series.month_start, 'YYYY-MM') as month,
           coalesce(monthly.total, 0)::bigint as total
      from resolution_month_series as series
      left join resolution_month_rows as monthly using (month_start)
  ),
  geo_bins as (
    select floor(report.latitude * 20)::integer as latitude_bin,
           floor(report.longitude * 20)::integer as longitude_bin
      from filtered_reports as report
     where report.latitude is not null and report.longitude is not null
  ),
  geo_rows as (
    select least(90.0, bins.latitude_bin / 20.0 + 0.025)::double precision as latitude,
           case when bins.longitude_bin / 20.0 + 0.025 > 180
             then (bins.longitude_bin / 20.0 - 359.975)::double precision
             else (bins.longitude_bin / 20.0 + 0.025)::double precision
           end as longitude,
           count(*)::bigint as total
      from geo_bins as bins
     group by bins.latitude_bin, bins.longitude_bin
  ),
  scope_reports as (
    select coalesce(nullif(btrim(report.category::text), ''), 'Uncategorized') as category,
           coalesce(nullif(btrim(report.area), ''), 'Area not provided') as area,
           coalesce(nullif(btrim(report.priority::text), ''), 'Unknown') as priority,
           replace(lower(coalesce(nullif(btrim(report.status::text), ''), 'Unknown')), '_', ' ') as status_key,
           report.created_at
      from public.reports as report
     where (p_category is null or lower(coalesce(nullif(btrim(report.category::text), ''), 'Uncategorized')) = lower(btrim(p_category)))
       and (p_area is null or lower(coalesce(nullif(btrim(report.area), ''), 'Area not provided')) = lower(btrim(p_area)))
       and (p_priority is null or lower(coalesce(nullif(btrim(report.priority::text), ''), 'Unknown')) = lower(btrim(p_priority)))
       and (p_status is null or replace(lower(coalesce(nullif(btrim(report.status::text), ''), 'Unknown')), '_', ' ') = replace(lower(btrim(p_status)), '_', ' '))
  ),
  trend_rows as (
    select report.area, report.category,
           count(*) filter (where report.created_at >= window_start and report.created_at < window_end)::bigint as recent_total,
           count(*) filter (where report.created_at >= window_start - window_size and report.created_at < window_start)::bigint as previous_total
      from scope_reports as report
     where report.created_at >= window_start - window_size and report.created_at < window_end
     group by report.area, report.category
    having count(*) filter (where report.created_at >= window_start and report.created_at < window_end) >= 3
       and count(*) filter (where report.created_at >= window_start and report.created_at < window_end)
         > count(*) filter (where report.created_at >= window_start - window_size and report.created_at < window_start)
     order by (count(*) filter (where report.created_at >= window_start and report.created_at < window_end)
              - count(*) filter (where report.created_at >= window_start - window_size and report.created_at < window_start)) desc,
              report.area, report.category
     limit 5
  )
  select jsonb_build_object(
    'total_reports', (select count(*)::bigint from filtered_reports),
    'active_reports', (select count(*)::bigint from filtered_reports where status_key not in ('resolved', 'closed', 'done')),
    'resolved_reports', (select count(*)::bigint from filtered_reports where status_key in ('resolved', 'closed', 'done')),
    'awaiting_review_reports', (select count(*)::bigint from filtered_reports where status_key in ('open', 'new', 'pending')),
    'total_community_votes', (select total_votes from vote_summary),
    'unique_participating_residents', (select participant_count from participant_summary),
    'category_distribution', coalesce((select jsonb_agg(jsonb_build_object('label', label, 'count', total) order by total desc, label) from category_rows), '[]'::jsonb),
    'priority_distribution', coalesce((select jsonb_agg(jsonb_build_object('label', label, 'count', total) order by total desc, label) from priority_rows), '[]'::jsonb),
    'status_distribution', coalesce((select jsonb_agg(jsonb_build_object('label', label, 'count', total) order by total desc, label) from status_rows), '[]'::jsonb),
    'area_distribution', coalesce((select jsonb_agg(jsonb_build_object('label', label, 'count', total) order by total desc, label) from area_rows), '[]'::jsonb),
    'recurring_patterns', coalesce((select jsonb_agg(jsonb_build_object('area', area, 'category', category, 'count', total) order by total desc, area, category) from recurring_rows), '[]'::jsonb),
    'emerging_patterns', coalesce((select jsonb_agg(jsonb_build_object('area', area, 'category', category, 'recent_count', recent_total, 'previous_count', previous_total, 'change', recent_total - previous_total) order by (recent_total - previous_total) desc, area, category) from trend_rows), '[]'::jsonb),
    'resolved_over_time', coalesce((select jsonb_agg(jsonb_build_object('month', month, 'count', total) order by month) from resolution_output), '[]'::jsonb),
    'reliable_resolution_count', (select count(*)::bigint from resolution_rows where resolved_at is not null and created_at is not null),
    'resolved_without_timestamp_count', (select count(*)::bigint from resolution_rows where resolved_at is null or created_at is null),
    'average_resolution_days', (select round(avg(extract(epoch from (resolved_at - created_at)) / 86400)::numeric, 1) from resolution_rows where resolved_at is not null and created_at is not null and resolved_at >= created_at),
    'trend_period_days', greatest(1, ceil(extract(epoch from window_size) / 86400)::integer),
    'located_report_count', (select count(*)::bigint from filtered_reports where latitude is not null and longitude is not null),
    'reports_without_coordinates', (select count(*)::bigint from filtered_reports where latitude is null or longitude is null),
    'coordinate_heatmap', coalesce((select jsonb_agg(jsonb_build_object('latitude', latitude, 'longitude', longitude, 'count', total) order by total desc) from geo_rows), '[]'::jsonb),
    'filter_options', jsonb_build_object(
      'categories', coalesce((select jsonb_agg(label order by label) from (select distinct coalesce(nullif(btrim(category::text), ''), 'Uncategorized') as label from public.reports) as options), '[]'::jsonb),
      'areas', coalesce((select jsonb_agg(label order by label) from (select distinct coalesce(nullif(btrim(area), ''), 'Area not provided') as label from public.reports) as options), '[]'::jsonb),
      'priorities', coalesce((select jsonb_agg(label order by label) from (select distinct coalesce(nullif(btrim(priority::text), ''), 'Unknown') as label from public.reports) as options), '[]'::jsonb),
      'statuses', coalesce((select jsonb_agg(label order by label) from (select distinct initcap(replace(lower(coalesce(nullif(btrim(status::text), ''), 'Unknown')), '_', ' ')) as label from public.reports) as options), '[]'::jsonb)
    )
  ) into result;

  return result;
end;
$$;

revoke all on function public.get_urbix_report_analytics(date, date, text, text, text, text) from public, anon;
grant execute on function public.get_urbix_report_analytics(date, date, text, text, text, text) to authenticated;
