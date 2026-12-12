import { test, expect } from "@playwright/test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const approvalId = "a2kldu7urucgse5ct4it4mbrfjbmyug5";
const denialId = "b2kldu7urucgse5ct4it4mbrfjbmyug5";
const consentPath = (id: string) => `/oauth/consent?authorization_id=${id}`;

test("login and OTP preserve authorization across reloads; Allow connects whoami", async ({ page, context, request }) => {
  test.setTimeout(90_000);
  await page.route("**/oauth-test-callback?**", (route) => route.fulfill({ body: "OAuth callback received" }));
  await page.goto(consentPath(approvalId));
  await expect(page).toHaveURL(new RegExp(`/login\\?authorization_id=${approvalId}$`));
  await page.reload();
  await page.getByLabel("Email address", { exact: true }).fill("oauth-approval@gmail.com");
  await page.getByRole("button", { name: "Continue with email", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/otp\\?authorization_id=${approvalId}$`));
  await page.reload();
  await page.getByRole("link", { name: "Use a different email" }).click();
  await expect(page).toHaveURL(new RegExp(`/login\\?authorization_id=${approvalId}$`));
  await page.goBack();
  await page.reload();
  await page.getByLabel("Digit 1 of 6").fill("654321");
  await page.getByRole("button", { name: "Continue to authorization" }).click();
  await expect(page).toHaveURL(new RegExp(`/oauth/consent\\?authorization_id=${approvalId}$`));
  await expect(page.getByRole("heading", { name: "Connect MCP Inspector?" })).toBeVisible();
  await expect(page.getByText("View your email address", { exact: false })).toBeVisible();
  await expect(page.getByText("View your profile information", { exact: false })).toBeVisible();
  await expect(page.getByText("Connected apps can read your accessible briefs", { exact: false })).toBeVisible();
  const user = (await (await context.request.get("/api/auth/me")).json()).user;
  const decision = page.waitForResponse((response) => response.url().endsWith(`/api/auth/oauth/authorizations/${approvalId}`) && response.request().method() === "POST");
  await page.getByRole("button", { name: "Allow", exact: true }).click();
  const response = await decision;
  expect(response.request().postDataJSON()).toEqual({ decision: "approve" });
  expect(response.status()).toBe(200);
  await expect(page).toHaveURL(/oauth-test-callback\?code=.+&state=original/);
  const code = new URL(page.url()).searchParams.get("code");
  const exchange = await request.post("http://127.0.0.1:18080/test/oauth/token", { data: { code } });
  expect(exchange.status()).toBe(200);
  const { access_token } = await exchange.json();
  const client = new Client({ name: "oauth-test", version: "1.0.0" });
  try {
    await client.connect(new StreamableHTTPClientTransport(new URL("http://127.0.0.1:3100/api/mcp"), {
      requestInit: { headers: { Authorization: `Bearer ${access_token}` } },
    }));
    expect((await client.callTool({ name: "whoami", arguments: {} })).structuredContent).toEqual({ user_id: user.id });
    const workspace = await (await context.request.post("/api/auth/workspaces/current")).json();
    const destinations = await client.callTool({ name: "list_workspaces", arguments: {} });
    expect(destinations.structuredContent).toEqual({ workspaces: [{ workspace_id: workspace.id, name: workspace.name, can_create: true }] });
    const rules = await client.callTool({ name: "get_brief_rules", arguments: {} });
    expect(rules.isError).not.toBe(true);
    const draft = { workspace_id: workspace.id, idempotency_key: "oauth-shopping-app", title: "MCP shopping app", request: "An app for handmade clothes", category: "App", sections: ["Features"], details: [{ id: "cart", section: "Features", label: "Shopping cart", notes: "Keep items across sessions", priority: "Should-have" }] };
    const created = await client.callTool({ name: "create_brief", arguments: draft });
    expect(created.isError).not.toBe(true);
    const saved = created.structuredContent as { brief_id: string; version: number; editor_url: string; preview_url: string };
    expect(saved.version).toBe(1);
    const retry = await client.callTool({ name: "create_brief", arguments: draft });
    expect(retry.structuredContent).toEqual(created.structuredContent);
    const updated = await client.callTool({ name: "update_brief", arguments: { brief_id: saved.brief_id, expected_version: saved.version, details: [{ detail_id: "cart", changes: { priority: "Must-have", milestone: "Phase 1" } }] } });
    expect(updated.isError).not.toBe(true);
    expect((updated.structuredContent as { version: number }).version).toBe(2);
    const stale = await client.callTool({ name: "update_brief", arguments: { brief_id: saved.brief_id, expected_version: 1, title: "Stale update" } });
    expect(stale.isError).toBe(true);
    expect(JSON.stringify(stale)).toContain("changed");
    await page.goto(saved.editor_url);
    await expect(page.getByRole("heading", { name: "MCP shopping app", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Edit Shopping cart", exact: true })).toBeVisible();
    await page.goto(saved.preview_url);
    const preview = page.getByRole("article", { name: "Brief preview" });
    await expect(preview.getByText("Keep items across sessions", { exact: true })).toBeVisible();
    await expect(preview.getByText("Must-have", { exact: true })).toBeVisible();
    await expect(preview.getByText("Phase 1", { exact: true })).toBeVisible();
  } finally { await client.close(); }
});

test("Deny returns access_denied and cannot issue a token or connect MCP", async ({ page, context, request }) => {
  await context.request.post("/api/auth/verify-email", { data: { email: "oauth-denial@gmail.com", token: "654321" } });
  await page.route("**/oauth-test-callback?**", (route) => route.fulfill({ body: "OAuth denied" }));
  await page.goto(consentPath(denialId));
  await expect(page.getByRole("heading", { name: "Connect MCP Inspector?" })).toBeVisible();
  await page.getByRole("button", { name: "Deny", exact: true }).click();
  await expect(page).toHaveURL(/oauth-test-callback\?error=access_denied&state=original/);
  expect(new URL(page.url()).searchParams.has("code")).toBe(false);
  expect((await request.post("http://127.0.0.1:18080/test/oauth/token", { data: { code: denialId } })).status()).toBe(400);
  expect((await request.post("/api/mcp", { data: {}, headers: { Authorization: "Bearer denied" } })).status()).toBe(401);
});

test("consent requires a valid request and rejects cross-origin decisions", async ({ page, context }) => {
  // Finish the anonymous session check before API login sets new session cookies.
  const anonymousSession = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/auth/me" && response.status() === 401);
  await page.goto("/oauth/consent");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Missing or invalid");
  await expect(page.getByRole("button", { name: "Allow", exact: true })).toHaveCount(0);
  await (await anonymousSession).finished();
  expect((await context.request.get(`/api/auth/oauth/authorizations/${approvalId}`)).status()).toBe(401);
  expect((await context.request.post("/api/auth/verify-email", { data: { email: "oauth-security@gmail.com", token: "654321" } })).ok()).toBe(true);
  const decision = await context.request.post(`/api/auth/oauth/authorizations/${approvalId}`, {
    data: { decision: "approve" }, headers: { Origin: "https://untrusted.example" },
  });
  expect(decision.status()).toBe(403);
  await page.goto(consentPath("ffffffff-1111-4111-8111-111111111111"));
  await expect(page.getByRole("main").getByRole("alert")).toContainText("invalid or expired");
});

test("previously approved consent follows Supabase's redirect", async ({ page, context }) => {
  await context.request.post("/api/auth/verify-email", { data: { email: "oauth-returning@gmail.com", token: "654321" } });
  await page.route("**/oauth-test-callback?**", (route) => route.fulfill({ body: "Already approved" }));
  await page.goto(consentPath("cccccccc-1111-4111-8111-111111111111"));
  await expect(page).toHaveURL(/oauth-test-callback\?code=previously-approved&state=original/);
});
