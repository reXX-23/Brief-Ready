import { test, expect } from "@playwright/test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const approvalId = "a2kldu7urucgse5ct4it4mbrfjbmyug5";
const denialId = "b2kldu7urucgse5ct4it4mbrfjbmyug5";
const consentPath = (id: string) => `/oauth/consent?authorization_id=${id}`;

test("login and OTP preserve authorization across reloads; Allow connects whoami", async ({ page, context, request }) => {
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
  await page.goto("/oauth/consent");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Missing or invalid");
  await expect(page.getByRole("button", { name: "Allow", exact: true })).toHaveCount(0);
  expect((await context.request.get(`/api/auth/oauth/authorizations/${approvalId}`)).status()).toBe(401);
  await context.request.post("/api/auth/verify-email", { data: { email: "oauth-security@gmail.com", token: "654321" } });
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
