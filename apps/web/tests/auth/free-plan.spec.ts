import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

async function login(page: Page, kind = "free-plan") {
  const email = `${kind}-${randomUUID()}@gmail.com`;
  expect((await page.request.post("/api/auth/verify-email", { data: { email, token: "654321" } })).ok()).toBe(true);
  return email;
}
const plans = (page: Page) => page.getByRole("dialog", { name: "Pick a plan. Keep your ideas moving.", exact: true });
const closePlans = async (page: Page) => plans(page).getByRole("button", { name: "Close dialog", exact: true }).click();

test("Free invited viewers can copy and open an access-based preview link, but cannot export", async ({ page, context }) => {
  await login(page);
  const id = randomUUID();
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.route(`**/api/auth/sharing/shared-briefs/${id}`, (route) => route.fulfill({ json: {
    canEdit: false, document: { id, title: "Shared Free preview", request: "Shared project", category: "Custom",
      questions: [], answers: {}, createdAt: new Date().toISOString(), version: 1 },
  } }));
  await page.route(`**/api/auth/sharing/shared-briefs/${id}/members`, (route) => route.fulfill({ json: {
    count: 1, canInvite: false, members: [{ userId: randomUUID(), name: "Invited viewer", role: "viewer", scope: "brief" }],
  } }));
  await page.goto(`/dashboard/briefs/${id}`);
  await page.getByRole("button", { name: "View members for Shared Free preview", exact: true }).click();
  const people = page.getByRole("dialog", { name: "People with access", exact: true });
  await expect(people).toContainText("Only signed-in people who already have access");
  await people.getByRole("button", { name: "Copy preview link", exact: true }).click();
  await expect(people.getByRole("status")).toContainText("Preview link copied.");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`http://127.0.0.1:3100/dashboard/briefs/${id}/preview`);
  await people.getByRole("link", { name: "Open shared preview", exact: true }).click();
  await expect(page.getByRole("article", { name: "Brief preview", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit brief", exact: true })).toHaveCount(0);
  await expect(plans(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Export brief", exact: true }).click();
  await expect(plans(page)).toContainText("Export is not available on Free");
});

test("welcome closes without a repeated plan introduction", async ({ page }, testInfo) => {
  await login(page, "free-plan-free-intro");
  await page.goto("/dashboard?welcome=1");
  await expect(page.getByRole("dialog", { name: "Welcome to BriefReady", exact: true })).toBeVisible();
  const welcome = page.getByRole("dialog", { name: "Welcome to BriefReady", exact: true });
  await expect(welcome.getByText("BriefReady", { exact: true })).toBeVisible();
  await expect(welcome.getByRole("heading", { name: "Welcome, Test.", exact: true })).toHaveCSS("font-weight", "600");
  await expect(welcome.getByRole("button", { name: "Let's get started", exact: false })).toHaveCSS("min-height", "46px");
  await page.screenshot({ path: testInfo.outputPath("personalized-welcome.png"), animations: "disabled" });
  await expect(plans(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Let's get started", exact: false }).click();
  await expect(plans(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Recent briefs", exact: true })).toBeVisible();
  await expect(plans(page)).toHaveCount(0);
});

test("Free includes preview and locks file actions, other templates, and export", async ({ page }) => {
  await login(page);
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Recent briefs", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Attach files", exact: true }).click();
  await expect(plans(page)).toContainText("File uploads and attachment access are not available on Free");
  await closePlans(page);
  await page.goto("/dashboard/templates");
  await page.getByRole("button", { name: /A website that works harder/ }).click();
  await expect(plans(page)).toContainText("Free includes the Fashion shopping app starter template");
  await closePlans(page);
  await page.getByRole("button", { name: /Fashion shopping app/ }).click();
  await expect(page.getByRole("heading", { name: "Fashion shopping app", exact: true })).toBeVisible();
  const briefPath = new URL(page.url()).pathname;
  await page.getByRole("group", { name: "Brief view", exact: true }).getByRole("button", { name: "Preview", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${briefPath}/preview$`));
  await expect(page.getByRole("article", { name: "Brief preview", exact: true })).toBeVisible();
  await expect(plans(page)).toHaveCount(0);
  await page.goto(`${briefPath}/preview`);
  await expect(page.getByRole("article", { name: "Brief preview", exact: true })).toBeVisible();
  await expect(plans(page)).toHaveCount(0);
  expect((await page.request.post("/api/auth/plans/features/preview", { data: {} })).status()).toBe(200);
  await page.getByRole("button", { name: "Export brief", exact: true }).click();
  await expect(plans(page)).toContainText("Export is not available on Free");
  const direct = await page.request.post("/api/auth/plans/features/export", { data: {} });
  expect(direct.status()).toBe(402);
  expect((await direct.json()).feature).toBe("export");
});

test("exhausted Free users can claim exactly one bonus without losing their draft", async ({ page, browser }) => {
  const email = await login(page, "free-plan-exhausted");
  await page.goto("/dashboard");
  await page.getByLabel("Describe your project", { exact: true }).fill("Keep my new project idea");
  await page.locator("form").getByRole("button", { name: "Create brief", exact: true }).click();
  await expect(plans(page)).toContainText("You’ve used your Free AI prompts");
  await plans(page).getByRole("button", { name: "Claim 2 extra prompts", exact: true }).click();
  await expect(plans(page)).toHaveCount(0);
  await expect(page.getByLabel("Describe your project", { exact: true })).toHaveValue("Keep my new project idea");
  const account = await (await page.request.get("/api/auth/plans")).json();
  expect(account.promptLimit).toBe(4);
  expect(account.promptsRemaining).toBe(2);
  expect(account.bonusClaimed).toBe(true);
  expect((await (await page.request.post("/api/auth/plans/bonus", { data: {} })).json()).promptLimit).toBe(4);
  const otherDevice = await browser.newContext();
  try {
    await otherDevice.request.post("http://127.0.0.1:3100/api/auth/verify-email", { data: { email, token: "654321" } });
    const same = await (await otherDevice.request.get("http://127.0.0.1:3100/api/auth/plans")).json();
    expect(same.promptLimit).toBe(4);
    expect(same.bonusClaimed).toBe(true);
  } finally { await otherDevice.close(); }
});

test("Free users still create and edit manual briefs after their prompts run out", async ({ page }) => {
  await login(page, "free-plan-exhausted");
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "New brief", exact: true }).click();
  await page.getByRole("button", { name: /Create manually/ }).click();
  await page.getByLabel("Brief name", { exact: true }).fill("Unlimited manual work");
  await page.getByRole("dialog").getByRole("button", { name: "Create brief", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Unlimited manual work", exact: true })).toBeVisible();
  await expect(plans(page)).toHaveCount(0);
  expect((await (await page.request.get("/api/auth/plans")).json()).promptsUsed).toBe(2);
});

test("a template blocked by the brief limit shows pricing without duplicate save errors", async ({ page }) => {
  await login(page);
  const workspace = await (await page.request.post("/api/auth/workspaces/current", { data: {} })).json();
  for (let index = 0; index < 5; index++) {
    const response = await page.request.post(`/api/auth/workspaces/${workspace.id}/briefs`, { data: {
      id: randomUUID(), title: `Saved brief ${index + 1}`, category: "Custom", request: "",
      questions: [], answers: {}, createdAt: new Date().toISOString(),
    } });
    expect(response.status()).toBe(201);
  }
  await page.goto("/dashboard/templates");
  await page.getByRole("button", { name: /Fashion shopping app/ }).click();
  await expect(plans(page)).toBeVisible();
  await closePlans(page);
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
  expect((await (await page.request.get("/api/auth/plans")).json()).briefsUsed).toBe(5);
});

test("Free stops at five briefs across workspaces and a deleted brief frees a slot", async ({ page }) => {
  await login(page);
  const workspace = await (await page.request.post("/api/auth/workspaces/current", { data: {} })).json();
  const documents = Array.from({ length: 5 }, (_, index) => ({ id: randomUUID(), title: `Saved brief ${index + 1}`, category: "Custom", request: "", questions: [], answers: {}, createdAt: new Date().toISOString() }));
  for (const document of documents) expect((await page.request.post(`/api/auth/workspaces/${workspace.id}/briefs`, { data: document })).status()).toBe(201);
  const second = await (await page.request.post("/api/auth/workspaces", { data: { name: "Second workspace" } })).json();
  const denied = await page.request.post(`/api/auth/workspaces/${second.id}/briefs`, { data: { ...documents[0], id: randomUUID() } });
  expect(denied.status()).toBe(402);
  expect((await denied.json()).feature).toBe("briefs");
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "New brief", exact: true }).click();
  await page.getByRole("button", { name: /Create manually/ }).click();
  await page.getByLabel("Brief name", { exact: true }).fill("Keep this draft at the limit");
  await page.getByRole("dialog").getByRole("button", { name: "Create brief", exact: true }).click();
  await expect(plans(page)).toBeVisible();
  await expect(plans(page).getByRole("article", { name: "Free plan", exact: true })).toContainText("5 / 5 briefs used");
  await closePlans(page);
  await expect(page.getByLabel("Brief name", { exact: true })).toHaveValue("Keep this draft at the limit");
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
  expect((await page.request.delete(`/api/auth/workspaces/${workspace.id}/briefs/${documents[0]!.id}?version=1`)).status()).toBe(204);
  await page.getByRole("dialog").getByRole("button", { name: "Create brief", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Keep this draft at the limit", exact: true })).toBeVisible();
  const account = await (await page.request.get("/api/auth/plans")).json();
  expect(account.briefsUsed).toBe(5);
  expect(account.promptsUsed).toBe(0);
});
