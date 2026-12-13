import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

test.setTimeout(90_000);

async function submitLandingRequest(page: Page, request: string) {
  await page.goto("/");
  await page.getByRole("navigation", { name: "Project type", exact: true }).getByRole("button", { name: "App brief", exact: true }).click();
  await page.locator("#client-request").fill(request);
  await page.getByRole("button", { name: "Create a project brief", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
}

test("signed-in users return to the dashboard from landing and login pages", async ({ page }) => {
  expect((await page.request.post("/api/auth/verify-email", { data: {
    email: `workspace-landing-${randomUUID()}@gmail.com`, token: "654321",
  } })).ok()).toBe(true);
  for (const path of ["/", "/login", "/welcome", "/otp"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator("#client-request")).toHaveCount(0);
  }
  await page.goto("/dashboard/templates");
  await expect(page.getByRole("heading", { name: "Templates", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\/templates$/);
});

test("landing request survives login and reload, then fills the dashboard once without generating", async ({ page }) => {
  const request = "Build an appointment app.\nInclude reminders and calendar booking.";
  await submitLandingRequest(page, request);
  await page.reload();
  await page.getByLabel("Email address", { exact: true }).fill(`workspace-request-${randomUUID()}@gmail.com`);
  await page.getByRole("button", { name: "Continue with email", exact: true }).click();
  await expect(page).toHaveURL(/\/otp$/);
  await page.reload();
  await page.getByLabel("Digit 1 of 6").fill("654321");
  await page.getByRole("button", { name: "Continue to setup", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByLabel("Describe your project", { exact: true })).toHaveValue(request);
  await expect(page.getByRole("group", { name: "Project type", exact: true }).getByRole("button", { name: "App", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("briefready-pending-request"))).toBeNull();
  expect((await (await page.request.get("/api/auth/plans")).json()).promptsUsed).toBe(0);
  expect((await (await page.request.post("/api/auth/workspaces/current", { data: {} })).json()).briefs).toHaveLength(0);
  await page.reload();
  await expect(page.getByLabel("Describe your project", { exact: true })).toHaveValue("");
});

test("a new account keeps the landing request through required setup", async ({ page }) => {
  const request = "An app for my local community events";
  await submitLandingRequest(page, request);
  expect((await page.request.post("/api/auth/verify-email", { data: {
    email: `landing-new-${randomUUID()}@gmail.com`, token: "654321",
  } })).ok()).toBe(true);
  await page.reload();
  await expect(page).toHaveURL(/\/setup\/name$/);
  await page.getByLabel("Your full name", { exact: true }).fill("Landing Tester");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Date of birth", { exact: true }).fill("1997-03-01");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByText("Developer", { exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Workspace name", { exact: true }).fill("Community Studio");
  await page.getByRole("button", { name: "Create workspace", exact: true }).click();
  await expect(page).toHaveURL(/\/setup\/plans$/, { timeout: 25_000 });
  await page.reload();
  await page.getByRole("button", { name: "Continue with Free", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\?welcome=1$/);
  await page.getByRole("button", { name: "Let's get started", exact: false }).click();
  await expect(page.getByLabel("Describe your project", { exact: true })).toHaveValue(request);
  expect((await (await page.request.get("/api/auth/plans")).json()).promptsUsed).toBe(0);
});
