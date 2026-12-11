import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

test.setTimeout(90_000);

async function login(page: Page) {
  const response = await page.request.post("/api/auth/verify-email", {
    data: { email: `workspace-${randomUUID()}@gmail.com`, token: "654321" },
  });
  expect(response.ok()).toBe(true);
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Recent briefs" })).toBeVisible();
}

async function manualBrief(page: Page, title: string) {
  await page.getByRole("button", { name: "New brief", exact: true }).click();
  await page.getByRole("button", { name: /Create manually/ }).click();
  await page.getByLabel("Brief name", { exact: true }).fill(title);
  await page.getByRole("dialog").getByRole("button", { name: "Create brief", exact: true }).click();
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible({ timeout: 60_000 });
}

test("manual workspace and brief persist across reloads without browser data", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("briefready-workspace-v1", JSON.stringify({ name: "Old local workspace", briefs: [{ id: "old", title: "Old browser brief", request: "", category: "Website", createdAt: "2026-12-11" }], sources: [] })));
  await login(page);
  await expect(page.getByText("Old browser brief", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Workspace menu", exact: true }).click();
  await page.getByRole("menuitem", { name: "Create workspace", exact: true }).click();
  await page.getByLabel("Workspace name", { exact: true }).fill("Client Alpha");
  await page.getByRole("button", { name: "Create workspace", exact: true }).click();
  await expect(page.getByRole("button", { name: "Workspace menu", exact: true })).toContainText("Client Alpha");
  await expect(page).toHaveURL(/workspace=/);
  await manualBrief(page, "Cloud manual brief");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Cloud manual brief", exact: true })).toBeVisible();
  await expect(page.getByText("Demo", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Workspace menu", exact: true })).toContainText("Client Alpha");
  const stored = await page.evaluate(() => localStorage.getItem("briefready-workspace-v1"));
  expect(stored).not.toContain("Cloud manual brief");
  const all = await page.request.get("/api/auth/workspaces");
  expect((await all.json()).some((item: { name: string }) => item.name === "Client Alpha")).toBe(true);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Workspace menu", exact: true }).click();
  await page.getByRole("menuitem", { name: "My workspace", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Recent briefs" })).toBeVisible();
  await expect(page.getByText("Cloud manual brief", { exact: true })).toHaveCount(0);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Workspace menu", exact: true }).click();
  await page.getByRole("menuitem", { name: "Client Alpha", exact: true }).click();
  await expect(page.getByText("Cloud manual brief", { exact: true })).toBeVisible();
});

test("detail notes, contributors, preview and export persist", async ({ page }) => {
  await login(page);
  await manualBrief(page, "Detailed brief");
  await page.getByRole("button", { name: "Add to brief", exact: true }).click();
  await page.getByRole("menuitem", { name: "Add table", exact: true }).click();
  await page.getByLabel("Detail title", { exact: false }).fill("Audience");
  await page.getByLabel("Notes", { exact: true }).fill("Independent makers");
  await page.getByLabel("Attach images", { exact: true }).setInputFiles({ name: "proof.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZfoAAAAASUVORK5CYII=", "base64") });
  await page.getByRole("button", { name: "Add detail", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit Audience", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "View members for Detailed brief", exact: true }).click();
  await page.getByRole("dialog").locator("summary").filter({ hasText: "Contributor names" }).click();
  await page.getByLabel("Contributor names", { exact: true }).fill("Alex\nSam");
  await page.getByRole("button", { name: "Save contributors", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Edit notes for Audience", exact: true })).toContainText("Independent makers");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(page.getByRole("article", { name: "Brief preview" })).toContainText("Independent makers");
  await expect(page.getByRole("article", { name: "Brief preview" }).getByRole("img", { name: "proof.png" })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export brief", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("Detailed-brief-brief.md");
});

test("failed saves keep the manual brief dialog and entered title", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await login(page);
  await page.route("**/api/auth/workspaces/*/briefs", (route) => route.fulfill({ status: 503, json: { message: "Storage temporarily unavailable" } }));
  await page.getByRole("button", { name: "New brief", exact: true }).click();
  await page.getByRole("button", { name: /Create manually/ }).click();
  await page.getByLabel("Brief name", { exact: true }).fill("Keep this draft");
  await page.getByRole("dialog").getByRole("button", { name: "Create brief", exact: true }).click();
  await expect(page.getByLabel("Brief name", { exact: true })).toHaveValue("Keep this draft");
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText("could not be saved");
  const bounds = await page.getByRole("dialog").boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(376);
});

test("failed attachment saves show one error and preserve drafts for retry", async ({ page }) => {
  await login(page);
  await manualBrief(page, "Attachment retry");
  await page.getByRole("button", { name: "Add to brief", exact: true }).click();
  await page.getByRole("menuitem", { name: "Add table", exact: true }).click();
  await page.getByLabel("Detail title", { exact: false }).fill("References");
  await page.getByLabel("Notes", { exact: true }).fill("Keep these notes");
  await page.getByLabel("Attach images", { exact: true }).setInputFiles({ name: "reference.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZfoAAAAASUVORK5CYII=", "base64") });
  const pattern = "**/api/auth/workspaces/*/briefs/*";
  const message = "Attachments could not be uploaded because workspace storage permissions need an update.";
  await page.route(pattern, (route) => route.fulfill({ status: 503, json: { message } }));
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Add detail", exact: true }).click();
  await expect(dialog.getByRole("alert")).toHaveCount(1);
  await expect(dialog.getByRole("alert")).toHaveText(message);
  await expect(page.getByLabel("Notes", { exact: true })).toHaveValue("Keep these notes");
  await expect(dialog.getByRole("img", { name: "reference.png" })).toBeVisible();
  await expect(dialog).toContainText("private workspace");
  await page.unroute(pattern);
  await dialog.getByRole("button", { name: "Add detail", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Edit notes for References", exact: true })).toContainText("Keep these notes");
});

test("workspace rename, request briefs and source uploads use the backend", async ({ page }) => {
  await login(page);
  await page.goto("/settings");
  await page.getByLabel("Workspace name", { exact: true }).fill("Renamed Studio");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await page.reload();
  await expect(page.getByLabel("Workspace name", { exact: true })).toHaveValue("Renamed Studio");
  await page.goto("/dashboard");
  await page.getByLabel("Describe your project").fill("Build a genuine project");
  await page.locator("form").getByRole("button", { name: "Create brief", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Build a genuine project", exact: true })).toBeVisible();
  await page.goto("/dashboard/sources");
  await expect(page.getByRole("heading", { name: "Sources", exact: true })).toBeVisible();
  const uploaded = page.waitForResponse((response) => response.url().endsWith("/sources") && response.request().method() === "POST");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add source", exact: true }).click();
  await (await chooser).setFiles({ name: "notes.md", mimeType: "text/markdown", buffer: Buffer.from("Client notes") });
  expect((await uploaded).ok()).toBe(true);
  const current = await page.request.post("/api/auth/workspaces/current", { data: {} });
  expect((await current.json()).sources.some((item: { name: string }) => item.name === "notes.md")).toBe(true);
});

test("proxy rejects cross-origin writes and unauthenticated reads", async ({ request }) => {
  expect((await request.get("/api/auth/workspaces")).status()).toBe(401);
  const response = await request.post("/api/auth/workspaces", { data: { name: "Rejected" }, headers: { Origin: "https://untrusted.example" } });
  expect(response.status()).toBe(403);
});

test("template briefs support rename search views and confirmed deletion", async ({ page }) => {
  await login(page);
  await page.goto("/dashboard/templates");
  await page.getByRole("button", { name: /Fashion shopping app/ }).click();
  await expect(page.getByRole("heading", { name: "Fashion shopping app", exact: true })).toBeVisible();
  await page.goto("/dashboard/briefs");
  await page.getByRole("button", { name: "Modify Fashion shopping app", exact: true }).click();
  await page.getByRole("menuitem", { name: "Rename", exact: true }).click();
  await page.getByLabel("Brief name", { exact: true }).fill("Shop launch");
  await page.getByRole("button", { name: "Save name", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Search briefs" }).fill("Shop launch");
  for (const view of ["Grid view", "List view", "Table view"]) {
    await page.getByRole("button", { name: view, exact: true }).click();
    await expect(page.getByText("Shop launch", { exact: true })).toBeVisible();
  }
  await page.getByRole("button", { name: "Modify Shop launch", exact: true }).click();
  await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete brief", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Shop launch", { exact: true })).toHaveCount(0);
});

test("a concurrent server edit returns conflict and keeps the editor draft", async ({ page }) => {
  await login(page);
  await manualBrief(page, "Conflict brief");
  const snapshot = await (await page.request.post("/api/auth/workspaces/current", { data: {} })).json();
  const document = snapshot.briefs[0];
  const updated = await page.request.put(`/api/auth/workspaces/${snapshot.id}/briefs/${document.id}`, { data: { document: { ...document, title: "Newer server version" }, expectedVersion: document.version } });
  expect(updated.ok()).toBe(true);
  await page.getByRole("button", { name: "Conflict brief", exact: true }).click();
  await page.getByLabel("Project name", { exact: false }).fill("My unsaved draft");
  await page.getByRole("button", { name: "Save project", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("This brief changed");
  await expect(page.getByLabel("Project name", { exact: false })).toHaveValue("My unsaved draft");
  const saved = await (await page.request.post("/api/auth/workspaces/current", { data: {} })).json();
  expect(saved.briefs[0].title).toBe("Newer server version");
});


test("detail columns contain long text and support pointer and keyboard resizing", async ({ page }) => {
  await login(page);
  await manualBrief(page, "Resizable details");
  const title = "Which pages and features should be selected for the shopping application? ".repeat(2);
  await page.getByRole("button", { name: "Add to brief", exact: true }).click();
  await page.getByRole("menuitem", { name: "Add table", exact: true }).click();
  await page.getByLabel("Detail title", { exact: false }).fill(title.trim());
  await page.getByLabel("Notes", { exact: true }).fill("Long notes about the shopping app. ".repeat(20));
  await page.getByRole("button", { name: "Add detail", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const detail = page.getByRole("button", { name: `Edit ${title.trim()}`, exact: true });
  const table = page.getByRole("table").filter({ has: detail });
  const header = table.locator("thead th").first();
  const initialWidth = (await header.boundingBox())!.width;
  const tableWidth = (await table.boundingBox())!.width;
  expect(initialWidth).toBeLessThan(600);
  const text = detail.locator("span");
  expect(await text.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
  const handle = table.getByRole("separator", { name: "Resize Detail column" });
  const bounds = (await handle.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 + 60, bounds.y + bounds.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await header.boundingBox())!.width).toBeCloseTo(initialWidth + 60, 0);
  expect((await table.boundingBox())!.width).toBeCloseTo(tableWidth, 0);
  await handle.focus();
  await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => (await header.boundingBox())!.width).toBeCloseTo(initialWidth + 50, 0);
  await page.keyboard.press("Home");
  await expect.poll(async () => (await header.boundingBox())!.width).toBeCloseTo(320, 0);
  expect((await table.boundingBox())!.width).toBeCloseTo(tableWidth, 0);
  const containerWidth = await table.evaluate((element) => element.parentElement!.clientWidth);
  expect((await table.boundingBox())!.width).toBeCloseTo(containerWidth, 0);
  await detail.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByLabel("Detail title", { exact: false })).toHaveValue(title.trim());
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.setViewportSize({ width: 375, height: 812 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
