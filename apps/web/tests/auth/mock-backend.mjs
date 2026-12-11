// Synthetic backend for frontend tests only. Never started by app scripts.
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

const accessTokens = new Map();
const refreshTokens = new Map();
const users = new Map();
const profiles = new Map();
const failedSaves = new Set();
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
