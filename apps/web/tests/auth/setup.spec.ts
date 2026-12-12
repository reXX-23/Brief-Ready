import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import type { BrowserContext, Page } from "@playwright/test";

async function signIn(context: BrowserContext) {
  const email = `setup-${randomUUID()}@gmail.com`;
  const response = await context.request.post("/api/auth/verify-email", {
    data: { email, token: "654321" },
  });
  expect(response.status()).toBe(200);
  return email;
}

async function fillThroughRole(page: Page) {
  await page.goto("/setup/name");
  await page.getByLabel("Your full name", { exact: true }).fill("Setup Tester");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/\/setup\/dob$/);
  await page.getByLabel("Date of birth", { exact: true }).fill("1997-03-01");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/\/setup\/role$/);
  await page.getByText("Developer", { exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/\/setup\/workspace$/);
}

test("each step saves and reload restores earlier progress", async ({
  page,
  context,
}) => {
  await signIn(context);
  await page.goto("/setup/name");
  await page
    .getByLabel("Your full name", { exact: true })
    .fill("Reload Tester");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/\/setup\/dob$/);
  await page.reload();
  await expect(page.getByLabel("Date of birth", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Back", exact: true }).click();
  await expect(page.getByLabel("Your full name", { exact: true })).toHaveValue(
    "Reload Tester",
  );
  const profile = await (await context.request.get("/api/auth/setup")).json();
  expect(profile.name).toBe("Reload Tester");
  expect(profile.completed_at).toBeNull();
});

test("workspace and loader lead to plan selection before completion and dashboard access", async ({
  page,
  context,
}) => {
  test.setTimeout(90_000);
  const email = await signIn(context);
  await fillThroughRole(page);
  await page
    .getByLabel("Workspace name", { exact: true })
    .fill("Persisted Studio");
  await page
    .getByRole("button", { name: "Create workspace", exact: true })
    .click();
  await expect(page).toHaveURL(/\/setup\/complete$/);
  const profile = await (await context.request.get("/api/auth/setup")).json();
  expect(profile).toMatchObject({
    name: "Setup Tester",
    dob: "1997-03-01",
    role: "Developer",
    workspace: "Persisted Studio",
  });
  expect(profile.completed_at).toBeNull();
  const storage = await page.evaluate(() =>
    JSON.stringify({
      local: { ...localStorage },
      session: { ...sessionStorage },
    }),
  );
  expect(storage).not.toContain("1997-03-01");
  await expect(page).toHaveURL(/\/setup\/plans$/, { timeout: 25_000 });
  await expect(page.getByRole("radio", { name: "Free plan selected" })).toBeChecked();
  await expect(page.getByRole("article", { name: "Free plan", exact: true })).toContainText("5 briefs");
  await expect(page.getByRole("article", { name: "Premium plan", exact: true })).toContainText("20 briefs");
  await expect(page.getByRole("article", { name: "Pro plan", exact: true })).toContainText("Unlimited briefs");
  await page.reload();
  await expect(page.getByRole("button", { name: "Continue with Free", exact: true })).toBeEnabled();
  expect((await (await context.request.get("/api/auth/setup")).json()).completed_at).toBeNull();
  await page.getByRole("button", { name: "Continue with Free", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\?welcome=1$/);
  expect((await (await context.request.get("/api/auth/setup")).json()).completed_at).not.toBeNull();
  await page.getByRole("button", { name: "Let's get started", exact: false }).click();
  await expect(page.getByRole("dialog", { name: "Pick a plan. Keep your ideas moving.", exact: true })).toHaveCount(0);
  await expect(
    page
      .getByRole("button", { name: "Workspace menu", exact: true })
      .getByTitle("Persisted Studio", { exact: true }),
  ).toBeVisible();
  await context.request.post("/api/auth/logout", { data: {} });
  await page.goto("/login");
  await page.getByLabel("Email address", { exact: true }).fill(email);
  await page
    .getByRole("button", { name: "Continue with email", exact: true })
    .click();
  await expect(page).toHaveURL(/\/otp$/);
  await page.getByLabel("Digit 1 of 6").fill("654321");
  await page.getByRole("button", { name: "Continue to setup" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("failed final save keeps input and does not claim completion", async ({
  page,
  context,
}) => {
  await signIn(context);
  await fillThroughRole(page);
  await page.getByLabel("Workspace name", { exact: true }).fill("Fail once");
  await page
    .getByRole("button", { name: "Create workspace", exact: true })
    .click();
  await expect(page.locator("form").getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/\/setup\/workspace$/);
  await expect(page.getByLabel("Workspace name", { exact: true })).toHaveValue(
    "Fail once",
  );
  expect(
    (await (await context.request.get("/api/auth/setup")).json()).completed_at,
  ).toBeNull();
  await page
    .getByRole("button", { name: "Create workspace", exact: true })
    .click();
  await expect(page).toHaveURL(/\/setup\/complete$/);
});

test("later steps require earlier saved details", async ({ page, context }) => {
  await signIn(context);
  await page.goto("/setup/workspace");
  await expect(page).toHaveURL(/\/setup\/name$/);
  await page.goto("/setup/complete");
  await expect(page).toHaveURL(/\/setup\/name$/);
  await page.goto("/setup/plans");
  await expect(page).toHaveURL(/\/setup\/name$/);
});

test("plan selection keeps progress on failure and blocks dashboard access until completion", async ({ page, context }, testInfo) => {
  await signIn(context);
  expect((await context.request.patch("/api/auth/setup", { data: { name: "Plan Tester", dob: "1997-03-01", role: "Developer", workspace: "Plan Studio" } })).ok()).toBe(true);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/setup\/plans$/);
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(page.getByRole("radio", { name: "Free plan selected" })).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("plan-selection-mobile.png"), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({ path: testInfo.outputPath("plan-selection-desktop.png"), fullPage: true });
  let attempts = 0;
  await page.route("**/api/auth/complete-setup", async (route) => {
    if (attempts++ === 0) return route.fulfill({ status: 503, json: { message: "Could not finish setup. Please retry." } });
    return route.continue();
  });
  await page.getByRole("button", { name: "Continue with Free", exact: true }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("Please retry");
  await expect(page.getByRole("radio", { name: "Free plan selected" })).toBeChecked();
  expect((await (await context.request.get("/api/auth/setup")).json()).completed_at).toBeNull();
  await page.getByRole("button", { name: "Continue with Free", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\?welcome=1$/);
});

test("a failed step save can retry without losing the draft", async ({
  page,
  context,
}) => {
  await signIn(context);
  await page.goto("/setup/name");
  await page.getByLabel("Your full name", { exact: true }).fill("Fail once");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.locator("form").getByRole("alert")).toBeVisible();
  await expect(page.getByLabel("Your full name", { exact: true })).toHaveValue(
    "Fail once",
  );
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/\/setup\/dob$/);
});

test("setup rejects cross-origin writes", async ({ context }) => {
  await signIn(context);
  const response = await context.request.patch("/api/auth/setup", {
    data: { name: "Untrusted" },
    headers: { origin: "https://untrusted.example" },
  });
  expect(response.status()).toBe(403);
});

test("an unsaved birthday draft survives going back and saving a name change", async ({
  page,
  context,
}) => {
  await signIn(context);
  await page.goto("/setup/name");
  await page.getByLabel("Your full name", { exact: true }).fill("Draft Tester");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/\/setup\/dob$/);
  await page.getByLabel("Date of birth", { exact: true }).fill("1998-04-02");
  await page.getByRole("link", { name: "Back", exact: true }).click();
  await page
    .getByLabel("Your full name", { exact: true })
    .fill("Updated Tester");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/\/setup\/dob$/);
  await expect(page.getByLabel("Date of birth", { exact: true })).toHaveValue(
    "1998-04-02",
  );
  expect(
    (await (await context.request.get("/api/auth/setup")).json()).dob,
  ).toBeNull();
});
