-- =========================================================
-- SK Group — database schema for Supabase (Postgres)
-- Run once in Supabase → SQL Editor → New query → paste → Run.
-- Then run seed.sql to load the 8 categories and 44 products the site shows today.
-- Safe to re-run: everything uses "if not exists" / "or replace".
-- =========================================================

create extension if not exists pgcrypto;

-- ---------- Who may use the admin ----------
-- Only emails listed here can change data, even if someone else creates a login.
create table if not exists public.admins (
  email text primary key check (email = lower(email))
);

-- An admin is on the list AND has finished two-step sign-in (password + authenticator code).
-- A stolen password alone gives a session at level "aal1", which reaches no admin data.
-- Keep in step with mfa.sql.
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from public.admins where email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

-- Only for the sign-in page, between the password and the code: "is my own email on the list?"
-- Reveals nothing about anyone else and opens no data.
create or replace function public.is_admin_email()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.admins where email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

-- ---------- Catalogue ----------
create table if not exists public.categories (
  slug        text primary key,
  name        text not null,
  sort        int  not null default 100,
  updated_at  timestamptz not null default now()
);

create table if not exists public.products (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique,
  name         text not null check (char_length(name) between 2 and 80),
  category_slug text not null references public.categories(slug) on update cascade,
  description  text not null default '' check (char_length(description) <= 160),
  specs        jsonb not null default '[]'::jsonb,       -- [{ "label": "Packing", "value": "Bags" }]
  photo_url    text,
  status       text not null default 'published' check (status in ('published', 'draft')),
  featured     boolean not null default false,          -- "Feature on home page"
  sort         int  not null default 100,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists products_category_idx on public.products (category_slug, sort);

-- ---------- Sales (written by the public forms) ----------
create table if not exists public.enquiries (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) <= 120),
  email       text not null check (char_length(email) <= 200),
  product     text check (char_length(product) <= 120),
  message     text check (char_length(message) <= 4000),
  page        text,
  status      text not null default 'open' check (status in ('open', 'replied', 'closed')),
  created_at  timestamptz not null default now()
);

create table if not exists public.quotes (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) <= 120),
  email       text not null check (char_length(email) <= 200),
  product     text check (char_length(product) <= 120),
  port        text check (char_length(port) <= 120),
  message     text check (char_length(message) <= 4000),
  status      text not null default 'new' check (status in ('new', 'replied', 'closed')),
  created_at  timestamptz not null default now()
);

-- ---------- Settings + activity log ----------
create table if not exists public.settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

create table if not exists public.activity (
  id          bigint generated always as identity primary key,
  event       text not null,
  detail      text,
  actor       text,
  created_at  timestamptz not null default now()
);

-- ---------- Triggers: timestamps + activity ----------
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products for each row execute function public.touch_updated_at();
drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before update on public.settings for each row execute function public.touch_updated_at();

create or replace function public.log_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare who text := coalesce(auth.jwt() ->> 'email', 'Website');
begin
  if tg_table_name = 'products' then
    insert into activity(event, detail, actor) values (
      case tg_op when 'INSERT' then 'Product added' when 'DELETE' then 'Product deleted'
                 else case when new.status = 'draft' then 'Draft saved' else 'Product updated' end end,
      coalesce(new.name, old.name), who);
  elsif tg_table_name = 'enquiries' then
    insert into activity(event, detail, actor) values ('Enquiry', new.product, 'Website');
  elsif tg_table_name = 'quotes' then
    insert into activity(event, detail, actor) values ('Quote request', concat_ws(' · ', new.product, new.port), 'Website');
  end if;
  return coalesce(new, old);
end $$;

drop trigger if exists products_log on public.products;
create trigger products_log after insert or update or delete on public.products for each row execute function public.log_activity();
drop trigger if exists enquiries_log on public.enquiries;
create trigger enquiries_log after insert on public.enquiries for each row execute function public.log_activity();
drop trigger if exists quotes_log on public.quotes;
create trigger quotes_log after insert on public.quotes for each row execute function public.log_activity();

-- ---------- Row Level Security ----------
alter table public.admins     enable row level security;
alter table public.categories enable row level security;
alter table public.products   enable row level security;
alter table public.enquiries  enable row level security;
alter table public.quotes     enable row level security;
alter table public.settings   enable row level security;
alter table public.activity   enable row level security;

-- Visitors: read the catalogue (published only) and public settings.
-- Forms go through the submit-form Edge Function (limits.sql), never straight into the tables.
drop policy if exists "public reads categories" on public.categories;
create policy "public reads categories" on public.categories for select using (true);

drop policy if exists "public reads published products" on public.products;
create policy "public reads published products" on public.products for select using (status = 'published' or public.is_admin());

drop policy if exists "public reads settings" on public.settings;
create policy "public reads settings" on public.settings for select using (key in ('company') or public.is_admin());

drop policy if exists "visitors send enquiries" on public.enquiries;
drop policy if exists "visitors send quotes" on public.quotes;

-- Admins: everything.
drop policy if exists "admins manage categories" on public.categories;
create policy "admins manage categories" on public.categories for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins manage products" on public.products;
create policy "admins manage products" on public.products for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins manage enquiries" on public.enquiries;
create policy "admins manage enquiries" on public.enquiries for select using (public.is_admin());
drop policy if exists "admins update enquiries" on public.enquiries;
create policy "admins update enquiries" on public.enquiries for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins manage quotes" on public.quotes;
create policy "admins manage quotes" on public.quotes for select using (public.is_admin());
drop policy if exists "admins update quotes" on public.quotes;
create policy "admins update quotes" on public.quotes for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins manage settings" on public.settings;
create policy "admins manage settings" on public.settings for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins read activity" on public.activity;
create policy "admins read activity" on public.activity for select using (public.is_admin());
drop policy if exists "admins read admins" on public.admins;
create policy "admins read admins" on public.admins for select using (public.is_admin());

-- ---------- Photo storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-photos', 'product-photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "public reads product photos" on storage.objects;
-- Visitors open photos by their public URL, which needs no rule here. A public select rule would
-- also let anyone list the whole bucket, photos of unpublished drafts included.
drop policy if exists "admins list product photos" on storage.objects;
create policy "admins list product photos" on storage.objects for select using (bucket_id = 'product-photos' and public.is_admin());
drop policy if exists "admins upload product photos" on storage.objects;
create policy "admins upload product photos" on storage.objects for insert with check (bucket_id = 'product-photos' and public.is_admin());
drop policy if exists "admins change product photos" on storage.objects;
create policy "admins change product photos" on storage.objects for update using (bucket_id = 'product-photos' and public.is_admin());
drop policy if exists "admins delete product photos" on storage.objects;
create policy "admins delete product photos" on storage.objects for delete using (bucket_id = 'product-photos' and public.is_admin());

-- ---------- Your admin login ----------
-- 1. Supabase → Authentication → Users → Add user (email + password, tick "Auto confirm").
-- 2. Put that same email here and run this line:
-- insert into public.admins (email) values ('contact@skgrouplimited.com') on conflict do nothing;

-- ---------------------------------------------------------------------------
-- API access. Needed when "Grant API access to new tables automatically" was
-- off at project creation. Row-level security above still decides what each
-- role may actually see or change; these grants only open the door to try.
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.categories, public.products, public.settings to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_admin_email() to anon, authenticated;
