-- =========================================================
-- SK Group — website visitor figures (run once in Supabase → SQL Editor)
-- Safe to run again. Adds:
--   · page_views: one row per page a visitor opens on the public site.
--     Stores no IP address, name or email: only random visitor/visit ids
--     kept in the visitor's browser, the page, where they came from,
--     an estimated country (from the browser's time zone) and device type.
--   · a country column on enquiries and quotes (same estimate).
--   · admin_analytics(days): the figures for the admin Dashboard, Traffic and
--     Regions pages. Only signed-in admins can call it.
-- =========================================================

create table if not exists public.page_views (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  visitor     text not null check (char_length(visitor) between 8 and 40),
  session     text not null check (char_length(session) between 8 and 40),
  path        text not null check (char_length(path) <= 300),
  title       text check (char_length(title) <= 200),
  referrer    text check (char_length(referrer) <= 200),
  country     text check (char_length(country) = 2),
  device      text check (device in ('desktop', 'mobile', 'tablet'))
);
create index if not exists page_views_created_at_idx on public.page_views (created_at);
create index if not exists page_views_session_idx on public.page_views (session);

alter table public.page_views enable row level security;
drop policy if exists "visitors log page views" on public.page_views;
create policy "visitors log page views" on public.page_views for insert
  with check (created_at > now() - interval '5 minutes' and created_at < now() + interval '5 minutes');
drop policy if exists "admins read page views" on public.page_views;
create policy "admins read page views" on public.page_views for select using (public.is_admin());
drop policy if exists "admins delete page views" on public.page_views;
create policy "admins delete page views" on public.page_views for delete using (public.is_admin());

grant insert on public.page_views to anon, authenticated;
grant select, delete on public.page_views to authenticated;

alter table public.enquiries add column if not exists country text check (char_length(country) = 2);
alter table public.quotes    add column if not exists country text check (char_length(country) = 2);

-- ---------- Figures for the admin ----------
create or replace function public.admin_analytics(days int default 30)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  d      int := greatest(1, least(coalesce(days, 30), 365));
  t_now  timestamptz := now();
  t_from timestamptz := now() - make_interval(days => d);
  t_prev timestamptz := now() - make_interval(days => 2 * d);
  result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Only admins can read visitor figures' using errcode = '42501';
  end if;

  with cur as (select * from page_views where created_at >= t_from),
  prev as (select * from page_views where created_at >= t_prev and created_at < t_from),
  sess as (
    select session, count(*) as views, extract(epoch from max(created_at) - min(created_at)) as secs
    from cur group by session
  ),
  prev_sess as (
    select session, count(*) as views, extract(epoch from max(created_at) - min(created_at)) as secs
    from prev group by session
  ),
  days_s as (
    select generate_series((t_now - make_interval(days => d - 1)) at time zone 'Asia/Kolkata',
                           t_now at time zone 'Asia/Kolkata', interval '1 day')::date as day
  ),
  daily as (
    select ds.day,
           count(distinct c.visitor) as visitors,
           count(c.id) as views
    from days_s ds
    left join cur c on (c.created_at at time zone 'Asia/Kolkata')::date = ds.day
    group by ds.day order by ds.day
  ),
  enq as (
    select country from enquiries where created_at >= t_from
    union all
    select country from quotes where created_at >= t_from
  )
  select jsonb_build_object(
    'days', d,
    'visitors',      (select count(distinct visitor) from cur),
    'views',         (select count(*) from cur),
    'sessions',      (select count(*) from sess),
    'bounce',        (select coalesce(round(100.0 * count(*) filter (where views = 1) / nullif(count(*), 0)), 0) from sess),
    'avg_secs',      (select coalesce(round(avg(secs)), 0) from sess),
    'prev_visitors', (select count(distinct visitor) from prev),
    'prev_views',    (select count(*) from prev),
    'prev_sessions', (select count(*) from prev_sess),
    'prev_bounce',   (select coalesce(round(100.0 * count(*) filter (where views = 1) / nullif(count(*), 0)), 0) from prev_sess),
    'prev_avg_secs', (select coalesce(round(avg(secs)), 0) from prev_sess),
    'daily',     (select coalesce(jsonb_agg(jsonb_build_object('day', day, 'visitors', visitors, 'views', views) order by day), '[]') from daily),
    'pages',     (select coalesce(jsonb_agg(p order by p.views desc), '[]') from (
                    select path, max(title) as title, count(*) as views from cur group by path order by count(*) desc limit 20) p),
    'referrers', (select coalesce(jsonb_agg(r), '[]') from (
                    select coalesce(nullif(referrer, ''), '') as referrer, count(distinct session) as sessions from cur group by 1) r),
    'devices',   (select coalesce(jsonb_agg(v), '[]') from (
                    select coalesce(device, 'desktop') as device, count(distinct visitor) as visitors from cur group by 1) v),
    'countries', (select coalesce(jsonb_agg(c order by c.visitors desc), '[]') from (
                    select country, count(distinct visitor) as visitors from cur where country is not null group by country) c),
    'new_countries', (select count(*) from (
                    select distinct country from cur where country is not null
                    except select distinct country from page_views where created_at < t_from and country is not null) n),
    'enquiries', (select coalesce(jsonb_agg(e), '[]') from (
                    select country, count(*) as count from enq group by country) e)
  ) into result;
  return result;
end;
$$;

revoke execute on function public.admin_analytics(int) from public, anon;
grant execute on function public.admin_analytics(int) to authenticated;
