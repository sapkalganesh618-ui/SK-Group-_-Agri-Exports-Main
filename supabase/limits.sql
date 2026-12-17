-- =========================================================
-- SK Group — form limits (run in Supabase → SQL Editor, after schema.sql and analytics.sql)
-- Safe to run again; it keeps the limits you have set.
--   · form_limits: the numbers. Change them any time, no redeploy needed:
--       update public.form_limits set emails_per_day = 80;
--       update public.form_limits set emails_per_day = 0;   -- stop all form emails now
--   · form_sends: what was accepted in the last 2 days. Holds keyed hashes, never a
--     readable IP or email address.
--   · submit_form(): checks every limit, saves the enquiry and reserves the email in one
--     step. Only the submit-form Edge Function can call it.
--   · Closes direct inserts into enquiries/quotes, which would skip all of the above.
-- =========================================================

create table if not exists public.form_limits (
  id               boolean primary key default true check (id),  -- only ever one row
  ip_per_hour      int not null default 5   check (ip_per_hour >= 0),
  ip_per_day       int not null default 20  check (ip_per_day >= 0),
  email_per_day    int not null default 5   check (email_per_day >= 0),
  cooldown_minutes int not null default 10  check (cooldown_minutes >= 0),
  emails_per_day   int not null default 50  check (emails_per_day >= 0)  -- daily spending cap, all forms together
);
insert into public.form_limits (id) values (true) on conflict do nothing;

create table if not exists public.form_sends (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  form        text not null,
  ip_hash     text not null,
  email_hash  text not null,
  emailed     boolean not null
);
create index if not exists form_sends_ip_idx      on public.form_sends (ip_hash, created_at);
create index if not exists form_sends_email_idx   on public.form_sends (email_hash, created_at);
create index if not exists form_sends_created_idx on public.form_sends (created_at);

-- No policies: the public key and signed-in users can't read or change either table.
alter table public.form_limits enable row level security;
alter table public.form_sends  enable row level security;
revoke all on public.form_limits, public.form_sends from public, anon, authenticated;

alter table public.enquiries add column if not exists country text check (char_length(country) = 2);
alter table public.quotes    add column if not exists country text check (char_length(country) = 2);

create or replace function public.submit_form(p_form text, p_ip_hash text, p_email_hash text, p_row jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  lim         form_limits;
  t           timestamptz;
  n_ip_hour   int;
  n_ip_day    int;
  n_email_day int;
  n_today     int;
  hold        text := null;   -- why no email goes out, if it doesn't
begin
  if p_form not in ('contact', 'quote', 'popup') then
    raise exception 'Unknown form %', p_form;
  end if;

  -- One submission at a time, so simultaneous requests can't all pass the same count
  perform pg_advisory_xact_lock(hashtext('sk-submit-form'));
  t := clock_timestamp();   -- after the wait, not when the request started
  select * into strict lim from form_limits;

  delete from form_sends where created_at < t - interval '2 days';

  select count(*) filter (where created_at > t - interval '1 hour'), count(*)
    into n_ip_hour, n_ip_day
    from form_sends where ip_hash = p_ip_hash and created_at > t - interval '1 day';
  select count(*) into n_email_day
    from form_sends where email_hash = p_email_hash and created_at > t - interval '1 day';

  if n_ip_hour >= lim.ip_per_hour or n_ip_day >= lim.ip_per_day or n_email_day >= lim.email_per_day then
    return jsonb_build_object('status', 'limited');
  end if;

  -- Daily cap: counted before sending and never given back, so it can't be overshot
  select count(*) into n_today from form_sends
    where emailed and created_at >= date_trunc('day', t at time zone 'UTC') at time zone 'UTC';
  if n_today >= lim.emails_per_day then
    hold := 'daily_cap';
  elsif exists (select 1 from form_sends where emailed and email_hash = p_email_hash
                  and created_at > t - make_interval(mins => lim.cooldown_minutes)) then
    hold := 'cooldown';
  end if;

  if p_form = 'quote' then
    insert into quotes (name, email, product, port, message, country)
    values (p_row ->> 'name', p_row ->> 'email', p_row ->> 'product', p_row ->> 'port', p_row ->> 'message', p_row ->> 'country');
  else
    insert into enquiries (name, email, product, message, page, country)
    values (p_row ->> 'name', p_row ->> 'email', p_row ->> 'product', p_row ->> 'message', p_row ->> 'page', p_row ->> 'country');
  end if;

  insert into form_sends (created_at, form, ip_hash, email_hash, emailed)
  values (t, p_form, p_ip_hash, p_email_hash, hold is null);

  return jsonb_build_object('status', 'saved', 'send_email', hold is null, 'hold', hold);
end $$;

revoke execute on function public.submit_form(text, text, text, jsonb) from public, anon, authenticated;
grant usage on schema public to service_role;
grant execute on function public.submit_form(text, text, text, jsonb) to service_role;

-- ---------- Close the way around ----------
drop policy if exists "visitors send enquiries" on public.enquiries;
drop policy if exists "visitors send quotes"    on public.quotes;
revoke insert on public.enquiries, public.quotes from anon, authenticated;
