import { test, expect } from "@playwright/test";

test("email then OTP verifies with the backend and keeps tokens HTTP-only", async ({ page, context }) => {
  await page.goto("/login");
  await expect(page.getByLabel("Email address", { exact: true })).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  await page.getByLabel("Email address", { exact: true }).fill("member@gmail.com");
  await page.getByRole("button", { name: "Continue with email", exact: true }).click();
  await expect(page).toHaveURL(/\/otp$/);
  await expect(page.getByText("for member@gmail.com", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Resend code in/ })).toBeDisabled();
  await page.reload();
  await expect(page.getByText("for member@gmail.com", { exact: true })).toBeVisible();
  await page.getByLabel("Digit 1 of 6").fill("123456");
  await page.getByRole("button", { name: "Continue to setup" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("invalid or expired");
  await expect(page).toHaveURL(/\/otp$/);
  await page.getByLabel("Digit 1 of 6").fill("654321");
  const verification = page.waitForResponse("**/api/auth/verify-email");
  await page.getByRole("button", { name: "Continue to setup" }).click();
  const response = await verification;
  expect(await response.json()).not.toHaveProperty("access_token");
  await expect(page).toHaveURL(/\/setup\/name$/);
  const cookies = (await context.cookies()).filter((cookie) => cookie.name.startsWith("briefready-"));
  expect(cookies).toHaveLength(2);
  expect(cookies.every((cookie) => cookie.httpOnly && cookie.sameSite === "Lax")).toBe(true);
  expect(await page.evaluate(() => document.cookie)).not.toContain("briefready-access");
  const storage = await page.evaluate(() => ({ local: { ...localStorage }, session: { ...sessionStorage } }));
  expect(JSON.stringify(storage)).not.toContain("access-");
  expect(JSON.stringify(storage)).not.toContain("refresh-");
  expect(JSON.stringify(storage)).not.toContain("654321");
});

test("failed code requests stay on the email screen", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email address", { exact: true }).fill("offline@gmail.com");
  await page.getByRole("button", { name: "Continue with email" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("try again");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: "Continue with email" })).toBeEnabled();
});

test("anonymous users cannot open the dashboard", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
});

test("email limits show a clear error and prevent immediate retry", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email address", { exact: true }).fill("limited@gmail.com");
  await page.getByRole("button", { name: "Continue with email" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("Email delivery is temporarily limited");
  await expect(page.getByRole("button", { name: /Try again in/ })).toBeDisabled();
  await expect(page).toHaveURL(/\/login$/);
});

test("expired access cookies refresh and rotate without exposing tokens", async ({ context }) => {
  const request = context.request;
  const verified = await request.post("/api/auth/verify-email", {
    data: { email: "refresh@gmail.com", token: "654321" },
  });
  expect(verified.ok()).toBe(true);
  const previous = (await context.cookies()).find((cookie) => cookie.name === "briefready-refresh")!;
  await context.addCookies([{ name: "briefready-access", value: "expired", domain: "127.0.0.1",
    path: "/api/auth", httpOnly: true, sameSite: "Lax" }]);
  const refreshed = await request.get("/api/auth/me");
  expect(refreshed.status()).toBe(200);
  expect((await refreshed.json()).user.email).toBe("refresh@gmail.com");
  const current = (await context.cookies()).find((cookie) => cookie.name === "briefready-refresh")!;
  expect(current.value).not.toBe(previous.value);
  expect(await refreshed.json()).not.toHaveProperty("refresh_token");
});

test("logout revokes the session and clears cookies", async ({ page, context }) => {
  const request = context.request;
  await request.post("/api/auth/verify-email", { data: { email: "logout@gmail.com", token: "654321" } });
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Workspace menu", exact: true }).click();
  await page.getByRole("menuitem", { name: "Log out", exact: true }).click();
  await expect(page).toHaveURL(/\/welcome$/);
  expect((await context.cookies()).filter((cookie) => cookie.name.startsWith("briefready-")).length).toBe(0);
  expect((await request.get("/api/auth/me")).status()).toBe(401);
});

test("cross-origin auth mutations are rejected", async ({ request }) => {
  const response = await request.post("/api/auth/request-code", {
    headers: { origin: "https://untrusted.example" }, data: { email: "member@gmail.com" },
  });
  expect(response.status()).toBe(403);
});

test("email and OTP screens fit mobile widths", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/login");
  await page.getByLabel("Email address", { exact: true }).fill("mobile@gmail.com");
  await page.screenshot({ path: testInfo.outputPath("email-mobile.png"), fullPage: true });
  await page.getByRole("button", { name: "Continue with email" }).click();
  await expect(page).toHaveURL(/\/otp$/);
  await expect(page.getByLabel("Digit 6 of 6")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("otp-mobile.png"), fullPage: true });
});

test("normal email login cannot bypass OTP verification with 123456", async ({ context }) => {
  const response = await context.request.post("/api/auth/verify-email", {
    data: { email: "member@gmail.com", token: "123456" },
  });
  expect(response.status()).toBe(400);
  expect((await context.cookies()).filter((cookie) => cookie.name.startsWith("briefready-")).length).toBe(0);
  expect((await context.request.get("/api/auth/me")).status()).toBe(401);
});

test("development example.com login uses 123456 without waiting for email", async ({ page, context }) => {
  await page.goto("/login");
  await page.getByLabel("Email address", { exact: true }).fill("ayush@example.com");
  await page.getByRole("button", { name: "Continue with email" }).click();
  await expect(page).toHaveURL(/\/otp$/);
  await expect(page.getByRole("heading", { name: "Enter your test code" })).toBeVisible();
  await expect(page.getByText("Development test mode. No email is sent.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Enter your test code" })).toBeVisible();
  await page.getByLabel("Digit 1 of 6").fill("999999");
  await page.getByRole("button", { name: "Continue to setup" }).click();
  await expect(page.locator("form").getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/\/otp$/);
  await page.getByLabel("Digit 1 of 6").fill("123456");
  await page.getByRole("button", { name: "Continue to setup" }).click();
  await expect(page).toHaveURL(/\/setup\/name$/);
  const response = await context.request.get("/api/auth/me");
  expect((await response.json()).user.email).toBe("ayush@example.com");
});
