import { test, expect, type BrowserContext } from "@playwright/test";
import { randomUUID } from "node:crypto";

async function signIn(
  context: BrowserContext,
  email = `session-${randomUUID()}@gmail.com`,
  complete = false,
) {
  const result = await context.request.post("/api/auth/verify-email", {
    data: { email, token: "654321" },
  });
  expect(result.status()).toBe(200);
  if (complete) {
    const profile = await context.request.post("/api/auth/complete-setup", {
      data: {
        name: "Session Tester",
        dob: "1997-03-01",
        role: "Developer",
        workspace: "Session Studio",
      },
    });
    expect(profile.status()).toBe(200);
  }
  return email;
}

async function expireAccess(context: BrowserContext) {
  await context.addCookies([
    {
      name: "briefready-access",
      value: "expired",
      domain: "127.0.0.1",
      path: "/api/auth",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
  return (await context.cookies())
    .filter((cookie) => cookie.name.startsWith("briefready-"))
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");
}

test("signed-in users skip login screens and keep their session after reload", async ({
  page,
  context,
}) => {
  await signIn(context, undefined, true);
  for (const path of ["/login", "/welcome", "/otp"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/dashboard$/);
  }
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Workspace menu", exact: true }),
  ).toBeVisible();
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "Dashboard", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Login", exact: true }),
  ).toHaveCount(0);
});

test("a logged-in user resumes saved setup instead of signing in again", async ({
  page,
  context,
}) => {
  await signIn(context);
  expect(
    (
      await context.request.patch("/api/auth/setup", {
        data: { name: "Returning member" },
      })
    ).status(),
  ).toBe(200);
  await page.goto("/login");
  await expect(page).toHaveURL(/\/setup\/dob$/);
  await expect(page.getByLabel("Date of birth", { exact: true })).toBeVisible();
});

test("authenticated login preserves the OAuth authorization destination", async ({
  page,
  context,
}) => {
  await signIn(context);
  const id = randomUUID();
  await page.goto(`/login?authorization_id=${id}`);
  await expect(page).toHaveURL(
    new RegExp(`/oauth/consent\\?authorization_id=${id}$`),
  );
  await expect(
    page.getByRole("heading", { name: "Connect MCP Inspector?" }),
  ).toBeVisible();
});

test("parallel expired-cookie requests share a refresh and logout invalidates its cached result", async ({
  context,
}) => {
  const email = await signIn(context);
  const cookie = await expireAccess(context);
  const requests = Array.from({ length: 6 }, () =>
    context.request.get("/api/auth/me", { headers: { Cookie: cookie } }),
  );
  const results = await Promise.all(requests);
  for (const result of results) {
    expect(result.status()).toBe(200);
    expect(await result.json()).toMatchObject({ user: { email } });
    expect(await result.json()).not.toHaveProperty("refresh_token");
  }
  expect(
    (await context.request.post("/api/auth/logout", { data: {} })).status(),
  ).toBe(200);
  expect(
    (
      await context.request.get("/api/auth/me", { headers: { Cookie: cookie } })
    ).status(),
  ).toBe(401);
});

test("a temporary refresh outage keeps cookies and permits another refresh attempt", async ({
  context,
}) => {
  await signIn(context, "flaky-session@gmail.com");
  const cookie = await expireAccess(context);
  const failed = await context.request.get("/api/auth/me", {
    headers: { Cookie: cookie },
  });
  expect(failed.status()).toBe(503);
  expect(failed.headers()["set-cookie"]).toBeUndefined();
  const recovered = await context.request.get("/api/auth/me", {
    headers: { Cookie: cookie },
  });
  expect(recovered.status()).toBe(200);
  expect((await recovered.json()).user.email).toBe("flaky-session@gmail.com");
});

test("an OAuth error still returns rotated cookies", async ({ context }) => {
  await signIn(context);
  const before = (await context.cookies()).find(
    (cookie) => cookie.name === "briefready-refresh",
  )!.value;
  await expireAccess(context);
  const result = await context.request.get(
    "/api/auth/oauth/authorizations/ffffffff-1111-4111-8111-111111111111",
  );
  expect(result.status()).toBe(400);
  const after = (await context.cookies()).find(
    (cookie) => cookie.name === "briefready-refresh",
  )!.value;
  expect(after).not.toBe(before);
  expect((await context.request.get("/api/auth/me")).status()).toBe(200);
});

test("a background session-check outage preserves unsaved setup input", async ({
  page,
  context,
}) => {
  await signIn(context);
  await page.clock.install();
  await page.goto("/setup/name");
  await page
    .getByLabel("Your full name", { exact: true })
    .fill("My unsaved draft");
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ message: "Temporarily unavailable" }),
    }),
  );
  const failed = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/auth/me" &&
      response.status() === 503,
  );
  await page.clock.fastForward(60_001);
  await failed;
  await expect(page.getByLabel("Your full name", { exact: true })).toHaveValue(
    "My unsaved draft",
  );
  await expect(page).toHaveURL(/\/setup\/name$/);
});

test("logging out in one tab signs out another open tab", async ({
  page,
  context,
}) => {
  await signIn(context, undefined, true);
  await page.goto("/dashboard");
  await expect(
    page.getByRole("button", { name: "Workspace menu", exact: true }),
  ).toBeVisible();
  const other = await context.newPage();
  await other.goto("/dashboard");
  await expect(
    other.getByRole("button", { name: "Workspace menu", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Workspace menu", exact: true })
    .click();
  await page.getByRole("menuitem", { name: "Log out", exact: true }).click();
  await expect(page).toHaveURL(/\/welcome$/);
  await expect(other).toHaveURL(/\/login$/);
  await expect(
    other.getByRole("button", { name: "Workspace menu", exact: true }),
  ).toHaveCount(0);
  expect((await context.request.get("/api/auth/me")).status()).toBe(401);
});

test("an unreachable logout request does not pretend to clear the session", async ({
  page,
  context,
}) => {
  await signIn(context, undefined, true);
  await page.goto("/dashboard");
  await page.route("**/api/auth/logout", (route) => route.abort("failed"));
  await page
    .getByRole("button", { name: "Workspace menu", exact: true })
    .click();
  await page.getByRole("menuitem", { name: "Log out", exact: true }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Unable to connect" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard/);
  expect((await context.request.get("/api/auth/me")).status()).toBe(200);
});

test("logout clears device cookies when provider revocation is unavailable", async ({
  context,
}) => {
  await signIn(context, "logout-outage@gmail.com");
  const result = await context.request.post("/api/auth/logout", { data: {} });
  expect(result.status()).toBe(200);
  expect(await result.json()).toEqual({ revoked: false });
  expect(
    (await context.cookies()).filter((cookie) =>
      cookie.name.startsWith("briefready-"),
    ).length,
  ).toBe(0);
  expect((await context.request.get("/api/auth/me")).status()).toBe(401);
});
