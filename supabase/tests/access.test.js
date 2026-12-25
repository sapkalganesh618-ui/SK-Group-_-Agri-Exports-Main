// Can one user reach another user's records?
// Runs the real schema.sql, analytics.sql and limits.sql in an in-memory Postgres (nothing touches
// the live project), then signs in as different people and goes after known record ids, the way the
// Supabase API would. Run: npm install && npm test
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const db = new PGlite({ extensions: { pgcrypto } });
// A finished two-step sign-in (password + authenticator code) is level "aal2"
const ADMIN = { role: "authenticated", email: "admin@sk.test", aal: "aal2" };
// The admin's own email and password, but no authenticator code yet: what a stolen password gets
const PASSWORD_ONLY = { role: "authenticated", email: "admin@sk.test", aal: "aal1" };
// Bob has a real login but isn't an admin. He also claims to be one in the metadata users can edit themselves.
const BOB = { role: "authenticated", email: "bob@buyer.test", user_metadata: { email: "admin@sk.test", role: "admin" } };
const VISITOR = { role: "anon" };
const OUTSIDERS = [["another signed-in user", BOB], ["a visitor", VISITOR], ["the admin's password without the code", PASSWORD_ONLY]];

/** Run one statement as this person and undo it. Returns the rows reached; a refused statement reaches none. */
async function reach(who, sql, args = []) {
  let rows = [];
  await db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(who)]);
    await tx.exec(`set local role ${who.role}`);
    try { rows = (await tx.query(sql, args)).rows; } catch (err) {
      if (err.code !== "42501") throw err; // only "not allowed" counts as refused; a typo must fail the test
    }
    await tx.rollback();
  });
  return rows;
}

// Alice's enquiry and quote, plus every other record only admins may touch
const ID = "11111111-1111-4111-8111-111111111111";
const RECORDS = [
  { table: "public.enquiries", key: "id", id: ID, set: "status = 'closed'", adminDeletes: false },
  { table: "public.quotes", key: "id", id: ID, set: "status = 'closed'", adminDeletes: false },
  { table: "public.products", key: "id", id: ID, set: "status = 'published'" }, // a draft
  { table: "public.settings", key: "key", id: "tracking", set: "value = '{}'" },
  { table: "public.activity", key: "event", id: "Secret", set: "detail = 'x'", adminEdits: false, adminDeletes: false },
  { table: "public.admins", key: "email", id: "admin@sk.test", set: "email = 'bob@buyer.test'", adminEdits: false, adminDeletes: false },
  { table: "public.page_views", key: "visitor", id: "visitor-1", set: "path = '/x'", adminEdits: false },
  { table: "storage.objects", key: "name", id: "draft.jpg", set: "name = 'x.jpg'" },
];

before(async () => {
  // The parts Supabase provides. Grants are as wide as Supabase ever makes them, so the rules alone must hold.
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create schema storage;
    create function auth.jwt() returns jsonb language sql stable as
      $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant usage on schema auth, storage to anon, authenticated;
    grant all on storage.objects to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;`);
  for (const file of ["schema", "analytics", "limits", "mfa"]) await db.exec(readFileSync(new URL(`../${file}.sql`, import.meta.url), "utf8"));
  await db.exec(`
    insert into admins values ('admin@sk.test');
    insert into categories (slug, name) values ('spices', 'Spices');
    insert into products (id, slug, name, category_slug, status) values ('${ID}', 'secret', 'Secret draft', 'spices', 'draft');
    insert into products (slug, name, category_slug) values ('live', 'Live product', 'spices');
    insert into enquiries (id, name, email, message) values ('${ID}', 'Alice', 'alice@buyer.test', 'private');
    insert into quotes (id, name, email, port) values ('${ID}', 'Alice', 'alice@buyer.test', 'Felixstowe');
    insert into settings (key, value) values ('tracking', '{"a":1}'), ('company', '{}');
    insert into activity (event) values ('Secret');
    insert into page_views (visitor, session, path) values ('visitor-1', 'session-1', '/');
    insert into storage.objects (bucket_id, name) values ('product-photos', 'draft.jpg');`);
});

for (const r of RECORDS) {
  const load = `select * from ${r.table} where ${r.key} = $1`;
  const edit = `update ${r.table} set ${r.set} where ${r.key} = $1 returning 1`;
  const del = `delete from ${r.table} where ${r.key} = $1 returning 1`;

  for (const [label, who] of OUTSIDERS) {
    test(`${r.table}: ${label} can't load, edit or delete it by id`, async () => {
      assert.equal((await reach(who, load, [r.id])).length, 0, "loaded it");
      assert.equal((await reach(who, edit, [r.id])).length, 0, "edited it");
      assert.equal((await reach(who, del, [r.id])).length, 0, "deleted it");
      // Finding a row by id needs read access, which can hide a write rule that is too open.
      // A write with no filter hits every row it's allowed to, so try that and look at the record afterwards.
      for (const sql of [`update ${r.table} set ${r.set}`, `delete from ${r.table}`]) assert.ok(await untouched(who, sql, r), `worked: ${sql}`);
    });
  }

  test(`${r.table}: an admin still can`, async () => {
    assert.equal((await reach(ADMIN, load, [r.id])).length, 1);
    assert.equal((await reach(ADMIN, edit, [r.id])).length, r.adminEdits === false ? 0 : 1);
    assert.equal((await reach(ADMIN, del, [r.id])).length, r.adminDeletes === false ? 0 : 1);
  });
}

/** Run a write as this person, then compare the record as the database owner sees it. */
async function untouched(who, sql, r) {
  const look = `select to_jsonb(t) as v from ${r.table} t where ${r.key} = $1`;
  let same = false;
  await db.transaction(async (tx) => {
    const first = (await tx.query(look, [r.id])).rows;
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(who)]);
    await tx.exec(`savepoint s; set local role ${who.role}`);
    try { await tx.query(sql); } catch (err) { if (err.code !== "42501") throw err; await tx.exec("rollback to savepoint s"); }
    await tx.exec("reset role");
    same = JSON.stringify((await tx.query(look, [r.id])).rows) === JSON.stringify(first);
    await tx.rollback();
  });
  return same;
}

test("nobody can make themselves an admin or read the visitor figures", async () => {
  for (const [, who] of OUTSIDERS) {
    assert.equal((await reach(who, "insert into admins values ('bob@buyer.test') returning 1")).length, 0);
    assert.equal((await reach(who, "select admin_analytics(30)")).length, 0);
    assert.equal((await reach(who, "select is_admin() as yes"))[0].yes, false);
  }
  assert.equal((await reach(ADMIN, "select admin_analytics(30)")).length, 1);
});

test("the sign-in page can check the admin list before the code, and only for your own email", async () => {
  assert.equal((await reach(PASSWORD_ONLY, "select is_admin_email() as yes"))[0].yes, true);
  assert.equal((await reach(BOB, "select is_admin_email() as yes"))[0].yes, false);
  assert.equal((await reach(VISITOR, "select is_admin_email() as yes"))[0].yes, false);
});

test("the public catalogue still works, without drafts", async () => {
  const seen = await reach(VISITOR, "select slug from products");
  assert.deepEqual(seen.map((p) => p.slug), ["live"]);
});

test("every table has row-level security on", async () => {
  const { rows } = await db.query("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
  assert.deepEqual(rows, []);
});
