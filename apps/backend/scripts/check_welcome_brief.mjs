// Isolated SQL regression checks. No network, credentials, or production database.
// Provide @electric-sql/pglite via BRIEFREADY_PGLITE_PACKAGE or install it locally.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { PGlite } = require(process.env.BRIEFREADY_PGLITE_PACKAGE || "@electric-sql/pglite");
const db = new PGlite();
const migrations = new URL("../supabase/migrations/", import.meta.url);
const welcome = await readFile(new URL("202612130001_workspace_welcome_brief.sql", migrations), "utf8");
const owner = "10000000-0000-0000-0000-000000000001";
const viewer = "10000000-0000-0000-0000-000000000002";
const outsider = "10000000-0000-0000-0000-000000000003";
const query = async (sql, values = []) => (await db.query(sql, values)).rows;
const scalar = async (sql, values = []) => Object.values((await query(sql, values))[0])[0];
const asUser = (id) => query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
const briefs = (workspace) => query("select * from public.briefs where workspace_id = $1 order by id", [workspace]);
const check = (message) => process.stdout.write(`PASS ${message}\n`);

try {
  // Only Supabase-owned auth/storage primitives are stubbed. Workspace tables,
  // RLS, RPCs, versioning, triggers and the welcome migration run as real SQL.
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean,
      file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security;
    create function storage.foldername(text) returns text[] language sql immutable as
      $$ select string_to_array($1, '/') $$;
  `);
  for (const name of ["202612110001_auth_profiles.sql", "202612110002_profile_setup.sql",
    "202612110003_workspace_storage.sql", "202612110004_workspace_management.sql"]) {
    await db.exec(await readFile(new URL(name, migrations), "utf8"));
  }
  await query("insert into auth.users(id) values ($1), ($2), ($3)", [owner, viewer, outsider]);
  await asUser(owner);
  const legacy = (await scalar("select public.create_workspace('Existing workspace')")).id;
  const originalId = "20000000-0000-0000-0000-000000000001";
  const original = { id: originalId, title: "Keep my existing work", request: "", category: "Custom", questions: [], answers: {} };
  await query("select public.save_workspace_brief($1, $2, $3::jsonb)", [legacy, originalId, JSON.stringify(original)]);
  await db.exec(welcome);
  const existing = await briefs(legacy);
  assert.equal(existing.length, 2);
  assert.equal(existing.find((row) => row.id === originalId).document.title, original.title);
  const guide = existing.find((row) => row.id !== originalId);
  assert.equal(guide.document.title, "Welcome to BriefReady");
  assert.equal(await scalar("select count(*)::int from public.brief_versions where brief_id = $1", [guide.id]), 1);
  check("backfill preserves existing briefs and records welcome version 1");

  const personal = (await scalar("select public.ensure_personal_workspace()")).id;
  const first = (await briefs(personal))[0];
  assert.equal(first.document.title, "Welcome to BriefReady");
  assert.notEqual(first.id, guide.id);
  for (let index = 0; index < 3; index++) await query("select public.ensure_personal_workspace()");
  assert.equal((await briefs(personal)).length, 1);
  const additional = (await scalar("select public.create_workspace('Another workspace')")).id;
  assert.equal((await briefs(additional)).length, 1);
  check("personal and additional workspaces get independent copies without login duplicates");

  const edited = { ...first.document, title: "My edited guide" };
  await query("select public.save_workspace_brief($1, $2, $3::jsonb, 1)", [personal, first.id, JSON.stringify(edited)]);
  await db.exec(welcome);
  assert.equal((await briefs(personal))[0].document.title, edited.title);
  assert.equal((await briefs(personal))[0].version, 2);
  assert.equal((await briefs(additional))[0].document.title, "Welcome to BriefReady");
  check("edits and repeat migration runs preserve independent workspace content");

  await query("insert into public.workspace_members values ($1, $2, 'viewer')", [personal, viewer]);
  await asUser(viewer);
  await db.exec("set role authenticated");
  assert.equal((await briefs(personal)).length, 1);
  await assert.rejects(query("select public.delete_workspace_brief($1, $2, 2)", [personal, first.id]), { code: "42501" });
  await assert.rejects(query("select public.seed_workspace_welcome_brief($1)", [personal]), { code: "42501" });
  await db.exec("reset role");
  await asUser(outsider);
  await db.exec("set role authenticated");
  assert.equal((await briefs(personal)).length, 0);
  await db.exec("reset role");
  check("viewers cannot delete or reseed guides and outsiders cannot read them");

  await asUser(owner);
  await query("select public.delete_workspace_brief($1, $2, 2)", [personal, first.id]);
  await query("select public.ensure_personal_workspace()");
  await db.exec(welcome);
  assert.equal((await briefs(personal)).length, 0);
  assert.equal(await scalar("select count(*)::int from public.brief_versions where brief_id = $1", [first.id]), 0);
  assert.ok(await scalar("select welcome_brief_seeded_at from public.workspaces where id = $1", [personal]));
  assert.equal((await briefs(additional)).length, 1);
  check("deletion survives login and migration retries and affects only its workspace");

  await db.exec(`
    create function public.fail_test_welcome() returns trigger language plpgsql as $$
    begin raise exception 'Simulated insert failure'; end; $$;
    create trigger fail_test_welcome before insert on public.briefs
      for each row execute function public.fail_test_welcome();
  `);
  const before = await scalar("select count(*)::int from public.workspaces");
  await assert.rejects(query("select public.create_workspace('Retry workspace')"), /Simulated insert failure/);
  assert.equal(await scalar("select count(*)::int from public.workspaces"), before);
  await db.exec("drop trigger fail_test_welcome on public.briefs; drop function public.fail_test_welcome()");
  const retried = (await scalar("select public.create_workspace('Retry workspace')")).id;
  assert.equal((await briefs(retried)).length, 1);
  check("failed creation rolls back the marker and workspace so retry can succeed");
} finally {
  await db.close();
}
