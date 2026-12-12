// Explicit opt-in: contacts real Supabase and registers temporary OAuth clients.
import { test, expect } from "@playwright/test";
import { randomBytes, createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { readdir, access } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

test.skip(process.env.BRIEFREADY_LIVE_OAUTH_TEST !== "1", "Enable the live OAuth test explicitly.");
const run = promisify(execFile);

async function inspectorEntry() {
  if (process.env.MCP_INSPECTOR_ENTRY) return process.env.MCP_INSPECTOR_ENTRY;
  const cache = path.join(process.env.LOCALAPPDATA || "", "npm-cache", "_npx");
  for (const entry of await readdir(cache)) {
    const candidate = path.join(cache, entry, "node_modules", "@modelcontextprotocol", "inspector", "cli", "build", "cli.js");
    try { await access(candidate); return candidate; } catch { /* Continue to the next npx cache entry. */ }
  }
  throw new Error("Install MCP Inspector with npx.cmd @modelcontextprotocol/inspector --help first.");
}

for (const decision of ["approve", "deny"] as const) {
  test(`live Supabase ${decision} with login, consent and Inspector`, async ({ page, context, request }) => {
    const metadata = await (await request.get("/.well-known/oauth-protected-resource/api/mcp")).json();
    const issuer = new URL(metadata.authorization_servers[0]);
    const discoveryUrl = new URL(`/.well-known/oauth-authorization-server${issuer.pathname}`, issuer.origin);
    const discoveryResponse = await request.get(discoveryUrl.href);
    expect(discoveryResponse.status(), "Supabase OAuth discovery must be enabled").toBe(200);
    const discovery = await discoveryResponse.json();
    const callback = "http://localhost:3000/mcp-test-callback";
    const registrationResponse = await request.post(discovery.registration_endpoint, { data: {
      client_name: `BriefReady Inspector ${decision} test`, redirect_uris: [callback],
      grant_types: ["authorization_code", "refresh_token"], response_types: ["code"],
      token_endpoint_auth_method: "none", client_type: "public",
    } });
    expect(registrationResponse.ok(), "Enable Supabase dynamic client registration").toBe(true);
    const registration = await registrationResponse.json();
    // Print only the public client ID, to make dashboard cleanup possible.
    console.log(`Temporary ${decision} client ID: ${registration.client_id}`);
    const verifier = randomBytes(48).toString("base64url");
    const state = randomBytes(24).toString("base64url");
    const authorization = new URL(discovery.authorization_endpoint);
    authorization.search = new URLSearchParams({
      client_id: registration.client_id, response_type: "code", redirect_uri: callback,
      scope: "openid email profile", state, code_challenge_method: "S256",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    }).toString();
    const start = await request.get(authorization.href, { maxRedirects: 0 });
    expect([302, 303, 307]).toContain(start.status());
    const consent = new URL(start.headers().location!, authorization.origin);
    expect(consent.origin, "Set Supabase Site URL to http://localhost:3000 for local testing").toBe("http://localhost:3000");
    expect(consent.pathname, "Set Supabase authorization path to /oauth/consent").toBe("/oauth/consent");
    await page.route(`${callback}?**`, (route) => route.fulfill({ contentType: "text/plain", body: "OAuth test callback" }));
    await page.goto(consent.href);
    await expect(page).toHaveURL(/\/login\?authorization_id=/);
    await page.getByLabel("Email address", { exact: true }).fill("ayush@example.com");
    await page.getByRole("button", { name: "Continue with email", exact: true }).click();
    await expect(page).toHaveURL(/\/otp\?authorization_id=/);
    await page.reload();
    await page.getByLabel("Digit 1 of 6").fill("123456");
    await page.getByRole("button", { name: "Continue to authorization" }).click();
    await expect(page.getByRole("heading", { name: `Connect BriefReady Inspector ${decision} test?` })).toBeVisible();
    const me = await context.request.get("/api/auth/me");
    expect(me.status()).toBe(200);
    const user = (await me.json()).user;
    await page.getByRole("button", { name: decision === "approve" ? "Allow" : "Deny", exact: true }).click();
    await expect(page).toHaveURL(new RegExp("/mcp-test-callback\\?"));
    const result = new URL(page.url());
    expect(result.searchParams.get("state")).toBe(state);
    if (decision === "deny") {
      expect(result.searchParams.get("error")).toBe("access_denied");
      expect(result.searchParams.has("code")).toBe(false);
      expect((await request.post("/api/mcp", { data: {} })).status()).toBe(401);
      let inspectorRefused = false;
      try {
        await run(process.execPath, [await inspectorEntry(), "--cli", "http://localhost:3000/api/mcp",
          "--transport", "http", "--method", "tools/list"], { timeout: 20_000, maxBuffer: 1024 * 1024 });
      } catch (error) {
        const code = typeof error === "object" && error && "code" in error ? error.code : undefined;
        inspectorRefused = typeof code === "number" && code !== 0;
      }
      expect(inspectorRefused, "Inspector must refuse the connection without an approved OAuth token").toBe(true);
      console.log("Denial returned access_denied; MCP Inspector refused the unauthenticated connection.");
      return;
    }
    const code = result.searchParams.get("code");
    expect(!!code).toBe(true);
    const exchange = await request.post(discovery.token_endpoint, { form: {
      grant_type: "authorization_code", client_id: registration.client_id,
      redirect_uri: callback, code: code!, code_verifier: verifier,
    } });
    expect(exchange.status(), "Supabase PKCE exchange must succeed").toBe(200);
    const tokens = await exchange.json();
    const probe = await request.post("/api/mcp", {
      headers: { Authorization: `Bearer ${tokens.access_token}`, Accept: "application/json, text/event-stream" },
      data: { jsonrpc: "2.0", id: 1, method: "initialize", params: {
        protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "live-probe", version: "1.0.0" },
      } },
    });
    expect(probe.status(), "MCP must accept the real Supabase OAuth token").toBe(200);
    let stdout: string;
    try {
      ({ stdout } = await run(process.execPath, [await inspectorEntry(), "--cli", "http://localhost:3000/api/mcp", "--transport", "http",
        "--method", "tools/call", "--tool-name", "whoami",
        "--header", `Authorization: Bearer ${tokens.access_token}`], { timeout: 45_000, maxBuffer: 1024 * 1024 }));
    } catch (error) {
      const stderr = typeof error === "object" && error && "stderr" in error ? String(error.stderr) : "";
      const safe = stderr.replaceAll(tokens.access_token, "[redacted]")
        .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[redacted]");
      // eslint-disable-next-line preserve-caught-error -- The child error includes the access token in its command; expose only redacted stderr.
      throw new Error(`MCP Inspector could not call whoami. ${safe.slice(-2000)}`);
    }
    expect(stdout.includes(user.id), "Inspector whoami must return the signed-in user's ID").toBe(true);
    console.log("Inspector successfully called whoami using the live approved OAuth token.");
  });
}
