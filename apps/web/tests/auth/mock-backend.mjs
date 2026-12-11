// Synthetic backend for frontend tests only. Never started by app scripts.
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

const accessTokens = new Map();
const refreshTokens = new Map();
const users = new Map();
const profiles = new Map();
const failedSaves = new Set();
const workspaces = new Map();
function user(email) {
  if (!users.has(email)) {
    users.set(email, { id: randomUUID(), email,
      email_confirmed_at: "2026-12-11T12:00:00Z", created_at: "2026-12-11T12:00:00Z" });
    profiles.set(email, { user_id: users.get(email).id, name: "", dob: null, role: null,
      workspace: null, completed_at: null, updated_at: new Date().toISOString() });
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
  let text = "";
  for await (const chunk of request) text += chunk;
  const body = text ? JSON.parse(text) : {};
  const token = request.headers.authorization?.replace("Bearer ", "");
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
    case "/api/v1/auth/refresh": {
      const email = refreshTokens.get(body.refresh_token);
      if (!email) return reply(401, {});
      refreshTokens.delete(body.refresh_token);
      return reply(200, session(email));
    }
    case "/api/v1/auth/logout":
      if (!accessTokens.has(token)) return reply(401, {});
      for (const [refresh, email] of refreshTokens) {
        if (email === accessTokens.get(token)) refreshTokens.delete(refresh);
      }
      return reply(204);
    default: return reply(404, {});
  }
}).listen(18080, "127.0.0.1");
