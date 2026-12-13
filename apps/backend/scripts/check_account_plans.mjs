// Real SQL checks in isolated in-memory PostgreSQL. No hosted credentials.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { PGlite } = require(process.env.BRIEFREADY_PGLITE_PACKAGE || "@electric-sql/pglite");
const db = new PGlite();
const migrations = new URL("../supabase/migrations/", import.meta.url);
const query = async (sql, values = []) => (await db.query(sql, values)).rows;
const scalar = async (sql, values = []) => Object.values((await query(sql, values))[0])[0];
const user = (id) => query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
const account = () => scalar("select public.account_plan()");
const reserve = (key, secret) => scalar("select public.reserve_ai_prompt($1,$2)", [key, secret]);
const refund = (key, secret) => query("select public.refund_ai_prompt($1,$2)", [key, secret]);
const denied = (operation, code = "PT402") => assert.rejects(operation, { code });
const pass = (name) => process.stdout.write(`PASS ${name}\n`);
const owner = randomUUID(), other = randomUUID();
const secret = "server-only-reservation-secret-0000000001";

try {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,
      file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,metadata jsonb default '{}');
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated;
    grant select,insert on storage.objects to authenticated;
    create function storage.foldername(text) returns text[] language sql immutable as
      $$ select string_to_array($1,'/') $$;
  `);
  for (const file of ["202612110001_auth_profiles.sql", "202612110002_profile_setup.sql",
    "202612110003_workspace_storage.sql", "202612110004_workspace_management.sql",
    "202612120005_mcp_brief_writes.sql"]) {
    await db.exec(await readFile(new URL(file, migrations), "utf8"));
  }
  await query("insert into auth.users(id) values($1)", [owner]);
  await db.exec(await readFile(new URL("202612130002_account_plans.sql", migrations), "utf8"));
  await query("insert into auth.users(id) values($1)", [other]);
  await user(owner);
  const free = await account();
  assert.equal(free.plan, "free");
  assert.equal(free.promptsRemaining, 2);
  assert.equal(free.introSeen, false);
  assert.deepEqual([free.files, free.preview, free.export], [false, false, false]);
  await query("select public.claim_free_prompt_bonus()");
  assert.equal((await account()).promptLimit, 2);
  pass("existing and newly created accounts start Free with 2 prompts and locked features");

  await db.exec("set role authenticated");
  assert.equal(await scalar("select count(*)::int from public.account_plans"), 1);
  await denied(query("update public.account_plans set plan='premium'"), "42501");
  await denied(query("select * from public.ai_prompt_reservations"), "42501");
  await db.exec("reset role");
  await reserve("one", secret);
  await reserve("one", secret);
  assert.equal((await account()).promptsUsed, 1);
  await reserve("two", secret);
  await denied(reserve("three", secret));
  await denied(reserve("one", secret + "wrong"), "42501");
  await refund("one", secret + "wrong");
  assert.equal((await account()).promptsUsed, 2);
  await refund("one", secret);
  await refund("one", secret);
  assert.equal((await account()).promptsUsed, 1);
  await reserve("one", secret);
  assert.equal((await account()).promptsUsed, 2);
  pass("duplicates do not charge twice and only the private worker secret can refund");

  await Promise.all([query("select public.claim_free_prompt_bonus()"), query("select public.claim_free_prompt_bonus()")]);
  assert.equal((await account()).promptLimit, 4);
  assert.equal((await account()).promptsRemaining, 2);
  await reserve("three", secret); await reserve("four", secret);
  await denied(reserve("five", secret));
  await query("select public.claim_free_prompt_bonus()");
  assert.equal((await account()).promptLimit, 4);
  await user(other);
  assert.equal((await account()).promptsRemaining, 2);
  await user(owner);
  for (const feature of ["files", "preview", "export", "templates"]) {
    await denied(query("select public.require_plan_feature($1)", [feature]));
  }
  await query("select public.mark_plan_intro_seen()");
  assert.equal((await account()).introSeen, true);
  pass("the 2-prompt bonus is one-time, limits are account-scoped, and introduction is persistent");

  const workspace = (await scalar("select public.create_workspace('Free workspace')")).id;
  const create = async (document) => scalar("select public.save_workspace_brief($1,$2,$3::jsonb)", [workspace, document.id, JSON.stringify(document)]);
  const document = (values = {}) => ({ id: randomUUID(), title: "Manual brief", request: "", category: "Custom", questions: [], answers: {}, ...values });
  await create(document({ templateName: "Fashion shopping app" }));
  await denied(create(document({ templateName: "Another template" })));
  await create(document()); await create(document());
  for (let index = 0; index < 5; index++) {
    const draft = document();
    await query("select public.create_mcp_brief($1,$2,$3,$4::jsonb)", [workspace, `mcp-${index}`, "a".repeat(64), JSON.stringify(draft)]);
  }
  assert.equal((await account()).promptsUsed, 4);
  await denied(query("select public.add_workspace_source($1,$2,'file.txt','Secret text')", [workspace, randomUUID()]));
  const withFile = document({ questions: [{ id: "file", section: "Files", label: "Reference", attachments: [{ id: "f1", storagePath: "saved-file", name: "Reference.png" }] }] });
  await denied(create(withFile));
  pass("manual and MCP creation do not consume AI prompts; locked templates and file writes fail");

  await query("update public.account_plans set plan='premium' where user_id=$1", [owner]);
  const saved = await create(withFile);
  const objectPath = `${workspace}/${withFile.id}/reference.png`;
  await query("insert into storage.objects(bucket_id,name) values('workspace-files',$1)", [objectPath]);
  await db.exec("set role authenticated");
  assert.equal(await scalar("select count(*)::int from storage.objects"), 1);
  await db.exec("reset role");
  await query("update public.account_plans set plan='free' where user_id=$1", [owner]);
  await query("select public.save_workspace_brief($1,$2,$3::jsonb,1)", [workspace, withFile.id, JSON.stringify({ ...saved.document, title: "Preserve old file" })]);
  await db.exec("set role authenticated");
  assert.equal(await scalar("select count(*)::int from storage.objects"), 0);
  await denied(query("insert into storage.objects(bucket_id,name) values('workspace-files',$1)", [objectPath + "-new"]), "42501");
  await db.exec("reset role");
  pass("storage RLS blocks direct Free file access while existing references survive text edits");

  // Apply the new cap after legacy accounts already have briefs above their limit.
  await user("");
  await db.exec(await readFile(new URL("202612130001_workspace_welcome_brief.sql", migrations), "utf8"));
  await db.exec(await readFile(new URL("202612130003_brief_limits.sql", migrations), "utf8"));
  assert.doesNotMatch(await scalar("select pg_get_functiondef('public.seed_workspace_welcome_brief(uuid)'::regprocedure)"), /unlimited manual and MCP briefs|MCP brief editing remain unlimited/);
  await user(owner);
  assert.ok((await account()).briefsUsed > 5);
  await query("select public.save_workspace_brief($1,$2,$3::jsonb,2)", [workspace, withFile.id, JSON.stringify({ ...saved.document, title: "Edit over the cap" })]);
  await denied(create(document()));
  pass("existing over-limit briefs remain editable, but additional creation is blocked");

  const limitedUser = randomUUID();
  await query("insert into auth.users(id) values($1)", [limitedUser]);
  await user(limitedUser);
  const limitedWorkspace = (await scalar("select public.create_workspace('Limited workspace')")).id;
  const secondWorkspace = (await scalar("select public.create_workspace('Another workspace')")).id;
  assert.equal((await account()).briefLimit, 5);
  assert.equal((await account()).briefsUsed, 0);
  assert.equal(await scalar("select count(*)::int from public.briefs where created_by=$1 and is_welcome", [limitedUser]), 2);
  const limitedCreate = async (draft, target = limitedWorkspace) => scalar("select public.save_workspace_brief($1,$2,$3::jsonb)", [target, draft.id, JSON.stringify(draft)]);
  const firstDraft = document();
  await limitedCreate(firstDraft);
  await limitedCreate(document());
  const mcpDraft = document();
  const mcpArgs = [limitedWorkspace, "limited-mcp", "b".repeat(64), JSON.stringify(mcpDraft)];
  await query("select public.create_mcp_brief($1,$2,$3,$4::jsonb)", mcpArgs);
  await query("select public.create_mcp_brief($1,$2,$3,$4::jsonb)", mcpArgs);
  await limitedCreate(document(), secondWorkspace);
  // Copying the welcome text through an ordinary create does not grant an exemption.
  await limitedCreate(document({ title: "Welcome to BriefReady", questions: [{ id: "welcome-request" }, { id: "welcome-delete" }] }));
  assert.equal((await account()).briefsUsed, 5);
  await denied(limitedCreate(document(), secondWorkspace));
  const blockedMcp = document();
  await denied(query("select public.create_mcp_brief($1,$2,$3,$4::jsonb)", [secondWorkspace, "blocked-mcp", "c".repeat(64), JSON.stringify(blockedMcp)]));
  await query("select public.save_workspace_brief($1,$2,$3::jsonb,1)", [limitedWorkspace, firstDraft.id, JSON.stringify({ ...firstDraft, title: "Still editable" })]);
  await query("select public.delete_workspace_brief($1,$2,2)", [limitedWorkspace, firstDraft.id]);
  assert.equal((await account()).briefsRemaining, 1);
  await limitedCreate(document());
  assert.equal((await account()).briefsUsed, 5);
  pass("Free has 5 slots across workspaces and MCP; deletion frees a slot and welcome guides are exempt");

  await query("update public.account_plans set plan='premium' where user_id=$1", [limitedUser]);
  for (let index = 5; index < 20; index++) await limitedCreate(document());
  assert.equal((await account()).briefLimit, 20);
  assert.equal((await account()).briefsUsed, 20);
  await denied(limitedCreate(document()));
  for (const paid of ["pro", "team"]) {
    await query("update public.account_plans set plan=$1 where user_id=$2", [paid, limitedUser]);
    assert.equal((await account()).briefLimit, null);
    for (let index = 0; index < 5; index++) await limitedCreate(document());
    assert.equal((await account()).briefsRemaining, null);
  }
  await user(other);
  assert.equal((await account()).briefsUsed, 0);
  pass("Premium stops at 20, Pro and Team are unlimited, and account counts are isolated");

  await db.exec(await readFile(new URL("202612130004_free_preview.sql", migrations), "utf8"));
  assert.equal((await account()).plan, "free");
  assert.equal((await account()).preview, true);
  assert.equal((await account()).export, false);
  assert.equal((await account()).briefLimit, 5);
  await query("select public.require_plan_feature('preview')");
  await denied(query("select public.require_plan_feature('export')"));
  await denied(query("select public.require_plan_feature('files')"));
  assert.doesNotMatch(await scalar("select pg_get_functiondef('public.seed_workspace_welcome_brief(uuid)'::regprocedure)"), /Preview and export are unavailable|Sources, preview, and export are locked/);
  await user("");
  assert.equal(await scalar("select public.plan_allows('preview')"), false);
  pass("Free includes preview while export, file access, and anonymous access stay restricted");
  await db.exec(await readFile(new URL("202612140001_free_brief_images.sql", migrations), "utf8"));
  await user(other);
  assert.equal((await account()).briefImages, true);
  assert.equal((await account()).files, false);
  await query("select public.require_plan_feature('briefImages')");
  await denied(query("select public.require_plan_feature('files')"));
  const imageWorkspace = (await scalar("select public.create_workspace('Free images')")).id;
  const imageId = randomUUID();
  const imagePath = `${imageWorkspace}/${imageId}/images/${randomUUID()}`;
  const imageDraft = document({ id: imageId, questions: [{ id: "image-row", attachments: [{ id: "image", kind: "image", name: "reference.png", mimeType: "image/png", storagePath: imagePath }] }] });
  await scalar("select public.save_workspace_brief($1,$2,$3::jsonb)", [imageWorkspace, imageId, JSON.stringify(imageDraft)]);
  const blockedAudio = document({ questions: [{ id: "audio-row", attachments: [{ id: "audio", kind: "audio", storagePath: `${imageWorkspace}/${imageId}/${randomUUID()}` }] }] });
  await denied(scalar("select public.save_workspace_brief($1,$2,$3::jsonb)", [imageWorkspace, blockedAudio.id, JSON.stringify(blockedAudio)]));
  await db.exec("set role authenticated");
  await query("insert into storage.objects(bucket_id,name,metadata) values('workspace-files',$1,$2::jsonb)", [imagePath, JSON.stringify({ mimetype: "image/png" })]);
  assert.equal(await scalar("select count(*)::int from storage.objects where name=$1", [imagePath]), 1);
  await denied(query("insert into storage.objects(bucket_id,name,metadata) values('workspace-files',$1,$2::jsonb)", [`${imageWorkspace}/${imageId}/${randomUUID()}`, JSON.stringify({ mimetype: "audio/mpeg" })]), "42501");
  await denied(query("insert into storage.objects(bucket_id,name,metadata) values('workspace-files',$1,$2::jsonb)", [`${imageWorkspace}/${imageId}/images/${randomUUID()}`, JSON.stringify({ mimetype: "audio/mpeg" })]), "42501");
  await db.exec("reset role");
  await user(owner);
  await db.exec("set role authenticated");
  assert.equal(await scalar("select count(*)::int from storage.objects where name=$1", [imagePath]), 0);
  await db.exec("reset role");
  await user("");
  assert.equal(await scalar("select public.plan_allows('briefImages')"), false);
  pass("Free brief images pass real SQL and storage RLS; audio, AI file access, other accounts and anonymous access stay restricted");
} finally { await db.close(); }
