-- =========================================================
-- SK Group — two-step sign-in for the admin (run once in Supabase → SQL Editor)
-- Safe to run again. Run it only AFTER the new admin pages are live and you have
-- set up your authenticator app (see docs/ADMIN-SECURITY.md), or the admin will
-- show no data until you sign in with a code.
--
-- From then on the database only treats a session as an admin when the person
-- is on the admins list AND signed in with password + authenticator code
-- (Supabase calls this level "aal2"). The same rule is in schema.sql.
-- =========================================================

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from public.admins where email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

-- Used by the sign-in page between the password and the code: "is my own email on the list?"
create or replace function public.is_admin_email()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.admins where email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_admin_email() to anon, authenticated;
