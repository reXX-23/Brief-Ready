// Synthetic backend for frontend tests only. Never started by app scripts.
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

const accessTokens = new Map();
const refreshTokens = new Map();
const users = new Map();
const profiles = new Map();
const accountPlans = new Map();
function plan(email) {
  if (!accountPlans.has(email)) {
    // Existing scenarios use file-enabled fixtures; Free policy tests opt in by name.
    const free = email.includes("free-plan") || email.startsWith("setup-");
    accountPlans.set(email, { plan: free ? "free" : "premium", promptLimit: 2,
      promptsUsed: email.includes("exhausted") ? 2 : 0, bonusClaimed: false,
      introSeen: !email.includes("free-intro"), files: !free, preview: true, export: !free,
      freeTemplate: "Fashion shopping app" });
  }
  const account = accountPlans.get(email);
  const briefLimit = account.plan === "free" ? 5 : account.plan === "premium" ? 20 : null;
  const briefsUsed = [...workspaces.values()].filter((workspace) => workspace.owner === users.get(email)?.id).reduce((total, workspace) => total + workspace.briefs.length, 0);
  return { ...account, briefLimit, briefsUsed, briefsRemaining: briefLimit === null ? null : Math.max(0, briefLimit-briefsUsed), promptsRemaining: Math.max(0, account.promptLimit-account.promptsUsed),
    bonusAvailable: account.plan === "free" && !account.bonusClaimed && account.promptsUsed >= account.promptLimit };
}
const failedSaves = new Set();
const failedRefreshes = new Set();
const workspaces = new Map();
const oauthRequests = new Map();
const oauthCodes = new Map();
const issuedOAuthTokens = new Map();
const mcpCreations = new Map();
const mcpUser1 = "c962a416-a226-4ee8-8b7f-f6659b889770";
const mcpUser2 = "d962a416-a226-4ee8-8b7f-f6659b889771";
const mcpBriefs = [
  { brief_id: "11111111-1111-4111-8111-111111111111", title: "User one private brief", readers: [mcpUser1] },
  { brief_id: "22222222-2222-4222-8222-222222222222", title: "User two private brief", readers: [mcpUser2] },
  { brief_id: "33333333-3333-4333-8333-333333333333", title: "Shared workspace brief", readers: [mcpUser1, mcpUser2] },
];
function user(email) {
  if (!users.has(email)) {
    users.set(email, { id: randomUUID(), email,
      email_confirmed_at: "2026-12-11T12:00:00Z", created_at: "2026-12-11T12:00:00Z" });
    profiles.set(email, { user_id: users.get(email).id, name: "", dob: null, role: null,
      workspace: null, completed_at: null, updated_at: new Date().toISOString() });
    // Dashboard scenarios begin with an already onboarded test account.
    if (/^(workspace-|plans-|free-plan-|preview-layout-|welcome-|brief-review-|cards-|share-ui-|owner-|invite-|guest-|read-|leave-|join-|project-files-|planning-|queued-|attachments-|logout@)/.test(email)) {
      Object.assign(profiles.get(email), { name: "Test member", dob: "1997-03-01", role: "Developer", workspace: "My workspace", completed_at: new Date().toISOString() });
    }
  }
  return users.get(email);
}
function session(email) {
  const access_token = `access-${randomUUID()}`;
  const refresh_token = `refresh-${randomUUID()}`;
  accessTokens.set(access_token, email);
  refreshTokens.set(refresh_token, email);
  return { access_token, refresh_token, token_type: "bearer", expires_in: 3600, user: user(email) };
}
createServer(async (request, response) => {
  const reply = (status, body) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(body === undefined ? undefined : JSON.stringify(body));
  };
  if (request.url === "/health") return reply(200, { status: "ok" });
  if (request.url === "/api/v1/oauth/resource") return reply(200, {
    resource: "http://127.0.0.1:3100/api/mcp",
    authorization_servers: ["https://test.supabase.co/auth/v1"],
    bearer_methods_supported: ["header"], scopes_supported: ["openid"],
    resource_name: "BriefReady MCP",
  });
  if (request.url === "/api/v1/oauth/identity") {
    const oauthToken = request.headers.authorization;
    const issued = issuedOAuthTokens.get(oauthToken?.replace("Bearer ", ""));
    if (issued) return reply(200, { user_id: issued, client_id: "test-client", expires_at: Math.floor(Date.now() / 1000) + 3600 });
    if (!/^Bearer test-oauth-[12]$/.test(oauthToken ?? "")) return reply(401, {});
    return reply(200, {
      user_id: oauthToken.endsWith("1") ? "c962a416-a226-4ee8-8b7f-f6659b889770" : "d962a416-a226-4ee8-8b7f-f6659b889771",
      client_id: "test-client", expires_at: Math.floor(Date.now() / 1000) + 3600,
    });
  }
  let text = "";
  for await (const chunk of request) text += chunk;
  const body = text ? JSON.parse(text) : {};
  const token = request.headers.authorization?.replace("Bearer ", "");
  if (request.url === "/api/v1/plans" || request.url.startsWith("/api/v1/plans/")) {
    const email = accessTokens.get(token);
    if (!email) return reply(401, {});
    const account = plan(email);
    if (request.url === "/api/v1/plans/intro" && request.method === "POST") accountPlans.get(email).introSeen = true;
    if (request.url === "/api/v1/plans/bonus" && request.method === "POST" && account.bonusAvailable) {
      accountPlans.get(email).promptLimit += 2; accountPlans.get(email).bonusClaimed = true;
    }
    if (request.url.startsWith("/api/v1/plans/features/")) {
      const feature = request.url.split("/").at(-1);
      return account.plan === "free" && feature !== "preview" ? reply(402, { detail: { code: "plan_required", feature, message: "This feature is not available on Free." } }) : reply(200, { allowed: true });
    }
    return reply(200, plan(email));
  }
  if (request.url.startsWith("/api/v1/mcp/")) {
    const actor = token === "test-oauth-1" ? mcpUser1 : token === "test-oauth-2" ? mcpUser2 : issuedOAuthTokens.get(token) ?? (accessTokens.has(token) ? user(accessTokens.get(token)).id : undefined);
    if (!actor) return reply(401, {});
    const url = new URL(request.url, "http://localhost");
    const workspaceId = "44444444-4444-4444-8444-444444444444";
    const owned = [...workspaces.values()].filter((workspace) => workspace.owner === actor);
    if (url.pathname === "/api/v1/mcp/workspaces") return reply(200, { workspaces: owned.map((workspace) => ({ workspace_id: workspace.id, name: workspace.name, can_create: true })) });
    if (url.pathname === "/api/v1/mcp/brief-rules") return reply(200, {
      schema_version: 1, categories: ["Website", "App", "Design", "Campaign"], statuses: ["draft", "in-progress", "ready"],
      priorities: ["Must-have", "Should-have", "Later"], detail_fields: ["id", "label", "section", "notes", "priority", "milestone"],
      limits: { details: 200 }, storage: { notes: "answers[detail.id]" }, workflow: ["Review before saving"],
      unsupported: ["column customization"], clearing_properties: "null clears optional properties",
    });
    const savedResult = (workspace, document) => ({ brief_id: document.id, workspace_id: workspace.id, version: document.version, can_edit: true, document,
      editor_url: `http://127.0.0.1:3100/dashboard/briefs/${document.id}?workspace=${workspace.id}`,
      preview_url: `http://127.0.0.1:3100/dashboard/briefs/${document.id}/preview?workspace=${workspace.id}` });
    if (request.method === "POST" && url.pathname === "/api/v1/mcp/briefs") {
      const workspace = owned.find((item) => item.id === body.workspace_id);
      if (!workspace) return reply(403, {});
      const key = `${actor}:${workspace.id}:${body.idempotency_key}`;
      const previous = mcpCreations.get(key);
      if (previous) {
        if (previous.payload !== JSON.stringify(body)) return reply(409, {});
        return reply(200, savedResult(workspace, workspace.briefs.find((item) => item.id === previous.id)));
      }
      const document = { id: randomUUID(), title: body.title, request: body.request, category: body.category,
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), version: 1,
        sections: body.sections ?? [], questions: body.details.map((detail) => { const row = { hint: "", ...detail }; delete row.notes; return row; }),
        answers: Object.fromEntries(body.details.map((detail) => [detail.id, detail.notes ?? ""])) };
      workspace.briefs.unshift(document);
      mcpCreations.set(key, { id: document.id, payload: JSON.stringify(body) });
      return reply(200, savedResult(workspace, document));
    }
    const identifier = url.pathname.split("/").at(-1);
    const storedWorkspace = owned.find((workspace) => workspace.briefs.some((document) => document.id === identifier));
    if (storedWorkspace) {
      const document = storedWorkspace.briefs.find((item) => item.id === identifier);
      if (request.method === "PATCH") {
        if (document.version !== body.expected_version) return reply(409, {});
        for (const field of ["title", "request", "category"]) if (body[field] !== undefined) document[field] = body[field];
        for (const { detail_id, changes } of body.details ?? []) {
          const detail = document.questions.find((item) => item.id === detail_id);
          if (!detail) return reply(422, {});
          for (const [field, value] of Object.entries(changes)) {
            if (field === "notes") document.answers[detail_id] = value;
            else if (value === null) delete detail[field];
            else detail[field] = value;
          }
        }
        for (const detail of body.add_details ?? []) {
          const { notes = "", ...row } = detail;
          document.questions.push({ hint: "", ...row });
          document.answers[row.id] = notes;
        }
        for (const identifier of body.remove_detail_ids ?? []) {
          document.questions = document.questions.filter((detail) => detail.id !== identifier);
          delete document.answers[identifier];
        }
        if (body.sections) document.sections = body.sections;
        document.version++;
        document.updatedAt = new Date().toISOString();
      }
      return reply(200, savedResult(storedWorkspace, document));
    }
    if (request.method === "PATCH") return reply(403, {});
    const visible = mcpBriefs.filter((brief) => brief.readers.includes(actor));
    const summary = (brief) => ({ brief_id: brief.brief_id, title: brief.title, workspace_id: workspaceId, category: "Website", version: 1,
      created_at: "2026-12-12T00:00:00Z", updated_at: "2026-12-12T00:00:00Z" });
    if (url.pathname === "/api/v1/mcp/briefs") {
      const filtered = url.searchParams.has("workspace_id") && url.searchParams.get("workspace_id") !== workspaceId ? [] : visible;
      const offset = Number(url.searchParams.get("offset") || 0), limit = Number(url.searchParams.get("limit") || 20);
      const all = [...filtered.map(summary), ...owned.filter((workspace) => !url.searchParams.has("workspace_id") || url.searchParams.get("workspace_id") === workspace.id).flatMap((workspace) => workspace.briefs.map((document) => ({ brief_id: document.id, workspace_id: workspace.id, title: document.title, category: document.category, version: document.version, created_at: document.createdAt, updated_at: document.updatedAt })))];
      return reply(200, { briefs: all.slice(offset, offset + limit), next_offset: all.length > offset + limit ? offset + limit : null });
    }
    const brief = visible.find((item) => item.brief_id === url.pathname.split("/").at(-1));
    return brief ? reply(200, { brief_id: brief.brief_id, workspace_id: workspaceId, version: 1,
      document: { id: brief.brief_id, title: brief.title, request: `Contents of ${brief.title}`, category: "Website",
        createdAt: "2026-12-12T00:00:00Z", questions: [], answers: {} } }) : reply(404, { detail: "Brief not found" });
  }
  if (request.url === "/test/oauth/token") {
    const codeUser = oauthCodes.get(body.code);
    if (!codeUser) return reply(400, { error: "invalid_grant" });
    oauthCodes.delete(body.code);
    const oauthToken = `approved-oauth-${randomUUID()}`;
    issuedOAuthTokens.set(oauthToken, codeUser);
    return reply(200, { access_token: oauthToken, token_type: "Bearer" });
  }
  if (request.url.startsWith("/api/v1/oauth/authorizations/")) {
    const email = accessTokens.get(token);
    if (!email) return reply(401, {});
    const id = request.url.split("/")[5];
    if (id.startsWith("ffffffff")) return reply(400, {});
    const callback = "http://127.0.0.1:3100/oauth-test-callback";
    if (request.method === "GET") {
      if (id.startsWith("cccccccc")) return reply(200, { redirect_url: `${callback}?code=previously-approved&state=original` });
      if (!oauthRequests.has(id)) oauthRequests.set(id, { owner: email, decided: false });
      return reply(200, { authorization_id: id, client: { id: "inspector", name: "MCP Inspector", uri: "https://modelcontextprotocol.io" },
        redirect_uri: callback, scope: "openid email profile" });
    }
    const authorization = oauthRequests.get(id);
    if (!authorization || authorization.owner !== email || authorization.decided) return reply(400, {});
    authorization.decided = true;
    if (body.decision === "approve") {
      const code = randomUUID();
      oauthCodes.set(code, user(email).id);
      return reply(200, { redirect_url: `${callback}?code=${code}&state=original` });
    }
    if (body.decision === "deny") return reply(200, { redirect_url: `${callback}?error=access_denied&state=original` });
    return reply(400, {});
  }
  if (request.method === "GET" && request.url.startsWith("/api/v1/invitations?")) return reply(accessTokens.has(token) ? 200 : 401, []);
  if (/^\/api\/v1\/shared-briefs\/[^/]+\/activity$/.test(request.url)) {
    const email = accessTokens.get(token);
    if (!email) return reply(401, {});
    const actor = user(email), briefId = request.url.split("/")[4];
    const workspace = [...workspaces.values()].find((item) => item.owner === actor.id && item.briefs.some((brief) => brief.id === briefId));
    const brief = workspace?.briefs.find((item) => item.id === briefId);
    return brief ? reply(200, [{ id: `created-${brief.id}`, action: "created", actor: profiles.get(email).name || "Workspace owner", createdAt: brief.createdAt }]) : reply(404, {});
  }
  if (request.url === "/api/v1/shared-briefs?guest_only=true") return reply(accessTokens.has(token) ? 200 : 401, []);
  if (/^\/api\/v1\/shared-briefs\/[^/]+\/members$/.test(request.url)) {
    const email = accessTokens.get(token);
    if (!email) return reply(401, {});
    const actor = user(email);
    const briefId = request.url.split("/")[4];
    const workspace = [...workspaces.values()].find((item) => item.owner === actor.id && item.briefs.some((brief) => brief.id === briefId));
    return workspace ? reply(200, { count: 1, workspaceId: workspace.id, canInvite: true, isOwner: true, canLeaveBrief: false, canLeaveWorkspace: false, members: [{ userId: actor.id, name: profiles.get(email).name || "Workspace owner", role: "owner", scope: "workspace" }] }) : reply(404, {});
  }
  if (request.url.startsWith("/api/v1/workspaces")) {
    const email = accessTokens.get(token);
    if (!email) return reply(401, {});
    const actor = user(email).id;
    const account = plan(email);
    const restrict = (feature) => reply(402, { detail: { code: "plan_required", feature, message: "This feature is not available on Free." } });
    if (account.plan === "free" && request.method !== "GET") {
      if (request.url.endsWith("/sources")) return restrict("files");
      const document = body.document ?? body;
      if (document.questions?.some((question) => question.attachments?.some((file) => file.dataUrl && !file.storagePath))) return restrict("files");
      if (request.method === "POST" && document.templateName && document.templateName !== account.freeTemplate) return restrict("templates");
    }
    const url = new URL(request.url, "http://localhost");
    const segments = url.pathname.slice("/api/v1/workspaces".length).split("/").filter(Boolean);
    const make = (name, personal = false) => {
      const workspace = { id: randomUUID(), name, owner: actor, personal, briefs: [], sources: [], members: [{ userId: actor, role: "owner" }] };
      workspaces.set(workspace.id, workspace);
      return workspace;
    };
    const summary = (workspace) => ({ id: workspace.id, name: workspace.name });
    const snapshot = (workspace) => ({ ...summary(workspace), briefs: workspace.briefs, sources: workspace.sources, members: workspace.members });
    if (segments[0] === "current") {
      const workspace = [...workspaces.values()].find((item) => item.owner === actor && item.personal) ?? make(profiles.get(email).workspace || "My workspace", true);
      return reply(200, snapshot(workspace));
    }
    if (!segments.length) {
      if (request.method === "GET") return reply(200, [...workspaces.values()].filter((item) => item.owner === actor).map(summary));
      if (!body.name?.trim()) return reply(422, {});
      return reply(201, summary(make(body.name.trim())));
    }
    const workspace = workspaces.get(segments[0]);
    if (!workspace || workspace.owner !== actor) return reply(request.method === "GET" ? 404 : 403, {});
    if (segments.length === 1) {
      if (request.method === "PATCH") { workspace.name = body.name.trim(); return reply(200, summary(workspace)); }
      return reply(200, snapshot(workspace));
    }
    if (segments[1] === "sources") { workspace.sources.unshift(body); return reply(201, body); }
    if (segments[1] === "briefs") {
      if (request.method === "DELETE") {
        const document = workspace.briefs.find((item) => item.id === segments[2]);
        if (!document) return reply(404, {});
        if (document.version !== Number(url.searchParams.get("version"))) return reply(409, {});
        workspace.briefs = workspace.briefs.filter((item) => item.id !== document.id);
        return reply(204);
      }
      const document = request.method === "POST" ? body : body.document;
      const previous = workspace.briefs.find((item) => item.id === document.id);
      if (!previous && account.briefLimit !== null && account.briefsRemaining === 0) return reply(402, { detail: { code: "plan_required", feature: "briefs", message: `Your plan includes ${account.briefLimit} briefs across your account. Delete a brief to free a slot.` } });
      if ((previous && (request.method === "POST" || previous.version !== body.expectedVersion)) || (!previous && request.method === "PUT")) return reply(409, {});
      const saved = { ...document, version: (previous?.version || 0) + 1, updatedAt: new Date().toISOString() };
      for (const question of saved.questions || []) {
        for (const file of question.attachments || []) file.storagePath ||= `${workspace.id}/${document.id}/${randomUUID()}`;
      }
      workspace.briefs = [saved, ...workspace.briefs.filter((item) => item.id !== saved.id)];
      return reply(request.method === "POST" ? 201 : 200, saved);
    }
    return reply(404, {});
  }
  switch (request.url) {
    case "/api/v1/setup":
    case "/api/v1/setup/complete": {
      const email = accessTokens.get(token);
      if (!email) return reply(401, {});
      const profile = profiles.get(email);
      if (request.method === "GET") return reply(200, profile);
      if ((body.name === "Fail once" || body.workspace === "Fail once") && !failedSaves.has(email)) {
        failedSaves.add(email);
        return reply(503, {});
      }
      if (request.url.endsWith("/complete") && (!body.name || !body.dob || !body.role || !body.workspace)) {
        return reply(422, {});
      }
      Object.assign(profile, body, { updated_at: new Date().toISOString() });
      if (request.url.endsWith("/complete")) profile.completed_at ||= new Date().toISOString();
      return reply(200, profile);
    }
    case "/api/v1/auth/request-code":
      if (body.email === "limited@gmail.com") {
        response.setHeader("Retry-After", "60");
        return reply(429, { detail: { code: "email_rate_limit", retry_after: 60 } });
      }
      if (body.email === "offline@gmail.com") return reply(503, { detail: "provider unavailable" });
      if (!body.email?.includes("@")) return reply(422, { detail: "invalid email" });
      if (body.email === "ayush@example.com") return reply(202, { test_mode: true });
      return reply(202, { message: "Code requested" });
    case "/api/v1/auth/verify-email":
      if (body.email === "ayush@example.com") {
        return body.token === "123456" ? reply(200, session(body.email)) : reply(400, {});
      }
      if (body.token !== "654321") return reply(400, { detail: "invalid OTP" });
      return reply(200, session(body.email));
    case "/api/v1/auth/me":
      return accessTokens.has(token) ? reply(200, user(accessTokens.get(token))) : reply(401, {});
    case "/api/v1/auth/account": {
      const email = accessTokens.get(token);
      if (!email) return reply(401, {});
      if (request.method !== "DELETE" || body.confirmation !== "DELETE") return reply(422, {});
      if (email.startsWith("delete-outage-")) return reply(503, {});
      const id = users.get(email).id;
      for (const [key, workspace] of workspaces) {
        if (workspace.owner === id) workspaces.delete(key);
      }
      for (const [key, account] of accessTokens) if (account === email) accessTokens.delete(key);
      for (const [key, account] of refreshTokens) if (account === email) refreshTokens.delete(key);
      profiles.delete(email);
      accountPlans.delete(email);
      users.delete(email);
      return reply(204);
    }
    case "/api/v1/auth/refresh": {
      const email = refreshTokens.get(body.refresh_token);
      if (!email) return reply(401, {});
      if (email === "flaky-session@gmail.com" && !failedRefreshes.has(body.refresh_token)) {
        failedRefreshes.add(body.refresh_token);
        return reply(503, {});
      }
      refreshTokens.delete(body.refresh_token);
      return reply(200, session(email));
    }
    case "/api/v1/auth/logout":
      if (!accessTokens.has(token)) return reply(401, {});
      if (accessTokens.get(token) === "logout-outage@gmail.com") return reply(503, {});
      for (const [refresh, email] of refreshTokens) {
        if (email === accessTokens.get(token)) refreshTokens.delete(refresh);
      }
      return reply(204);
    default: return reply(404, {});
  }
}).listen(18080, "127.0.0.1");
