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
  // Workspace creation is an API fixture; the menu now only switches saved workspaces.
  const createdWorkspace = await page.request.post("/api/auth/workspaces", { data: { name: "Client Alpha" } });
  expect(createdWorkspace.status()).toBe(201);
  const clientWorkspace = await createdWorkspace.json();
  await page.goto(`/dashboard?workspace=${clientWorkspace.id}`);
  await expect(page.getByRole("button", { name: "Workspace menu", exact: true }).getByTitle("Client Alpha", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/workspace=/);
  await manualBrief(page, "Cloud manual brief");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Cloud manual brief", exact: true })).toBeVisible();
  await expect(page.getByText("Demo", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Workspace menu", exact: true }).getByTitle("Client Alpha", { exact: true })).toBeVisible();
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
  await expect(page.getByRole("textbox", { name: "Edit notes for Audience", exact: true })).toHaveValue("Independent makers");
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

test("brief buttons show creation and deletion progress and recover after failure", async ({ page }) => {
  await login(page);
  let releaseCreate!: () => void;
  const creating = new Promise<void>((resolve) => { releaseCreate = resolve; });
  const createPattern = "**/api/auth/workspaces/*/briefs";
  await page.route(createPattern, async (route) => { await creating; await route.fulfill({ status: 503, json: { message: "Try again" } }); });
  await page.getByRole("button", { name: "New brief", exact: true }).click();
  await page.getByRole("button", { name: /Create manually/ }).click();
  await page.getByLabel("Brief name", { exact: true }).fill("Button progress");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Create brief", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Creating…", exact: true, includeHidden: true })).toBeDisabled();
  await expect(dialog.locator('p[role="status"]')).toHaveCount(0);
  releaseCreate();
  await expect(dialog.getByRole("button", { name: "Create brief", exact: true })).toBeEnabled();
  await expect(page.getByLabel("Brief name", { exact: true })).toHaveValue("Button progress");
  await page.unroute(createPattern);
  await dialog.getByRole("button", { name: "Create brief", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Button progress", exact: true })).toBeVisible();
  await page.goto("/dashboard/briefs");
  await page.getByRole("button", { name: "Modify Button progress", exact: true }).click();
  await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
  let releaseDelete!: () => void;
  const deleting = new Promise<void>((resolve) => { releaseDelete = resolve; });
  const deletePattern = "**/api/auth/workspaces/*/briefs/*";
  await page.route(deletePattern, async (route) => { await deleting; await route.fulfill({ status: 503, json: { message: "Try again" } }); });
  await dialog.getByRole("button", { name: "Delete brief", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Deleting…", exact: true, includeHidden: true })).toBeDisabled();
  await expect(dialog.locator('p[role="status"]')).toHaveCount(0);
  releaseDelete();
  await expect(dialog.getByRole("button", { name: "Delete brief", exact: true })).toBeEnabled();
  await page.unroute(deletePattern);
  await dialog.getByRole("button", { name: "Delete brief", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Button progress", { exact: true })).toHaveCount(0);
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
  await expect(page.getByRole("textbox", { name: "Edit notes for References", exact: true })).toHaveValue("Keep these notes");
});

test("table titles and notes save inline and expand into the full editor", async ({ page }) => {
  await login(page);
  await manualBrief(page, "Inline table editing");
  await page.getByRole("button", { name: "Add to brief", exact: true }).click();
  await page.getByRole("menuitem", { name: "Add table", exact: true }).click();
  await page.getByLabel("Detail title", { exact: false }).fill("Project goal");
  await page.getByRole("dialog").getByRole("button", { name: "Add detail", exact: true }).click();
  const title = page.getByRole("textbox", { name: "Detail title for Project goal", exact: true });
  await expect(page.getByRole("button", { name: "Edit", exact: true })).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Edit notes for Project goal", exact: true })).toBeEditable();
  await expect(title).toBeEditable();
  await expect(title).toHaveCSS("font-weight", "600");
  let releaseSave!: () => void;
  const gate = new Promise<void>((resolve) => { releaseSave = resolve; });
  const updatePattern = "**/api/auth/workspaces/*/briefs/*";
  let updateCount = 0;
  await page.route(updatePattern, async (route) => {
    updateCount++;
    await gate;
    await route.continue();
  });
  await title.fill("Launch goals");
  await title.press("Enter");
  const pendingNotes = page.getByRole("textbox", { name: "Edit notes for Project goal", exact: true });
  await pendingNotes.fill("Ship the first version.\nCollect feedback.");
  await pendingNotes.press("Control+Enter");
  try {
    await expect(page.locator('[data-state="saving"]')).toHaveText("Saving…");
    await expect.poll(() => updateCount).toBe(1);
  } finally { releaseSave(); }
  const notes = page.getByRole("textbox", { name: "Edit notes for Launch goals", exact: true });
  await expect(page.locator('[data-state="saved"]')).toHaveText("All changes saved");
  await expect(notes).toHaveValue("Ship the first version.\nCollect feedback.");
  await page.unroute(updatePattern);
  await page.getByRole("button", { name: "Expand notes for Launch goals", exact: true }).click();
  await expect(page).toHaveURL(/\/details\//);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Detail editor" })).toBeVisible();
  await expect(page.getByLabel("Notes", { exact: true })).toHaveValue("Ship the first version.\nCollect feedback.");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(notes).toBeEditable();
  await page.getByRole("button", { name: "Expand notes for Launch goals", exact: true }).click();
  await expect(page.getByRole("region", { name: "Detail editor" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page).not.toHaveURL(/\/details\//);
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Detail title for Launch goals", exact: true })).toHaveValue("Launch goals");
  const savedNotes = page.getByRole("textbox", { name: "Edit notes for Launch goals", exact: true });
  await expect(savedNotes).toHaveValue("Ship the first version.\nCollect feedback.");
  await expect(savedNotes).toBeEditable();
  await expect(savedNotes).toHaveCSS("font-weight", "600");
  const pattern = "**/api/auth/workspaces/*/briefs/*";
  await page.route(pattern, (route) => route.fulfill({ status: 503, json: { message: "Storage unavailable" } }));
  await savedNotes.fill("Keep this failed edit");
  await savedNotes.press("Control+Enter");
  await expect(page.getByText("Could not save. Leave the field again to retry.")).toBeVisible();
  await expect(savedNotes).toHaveValue("Keep this failed edit");
  await page.unroute(pattern);
  await savedNotes.focus();
  await savedNotes.press("Control+Enter");
  await expect(page.getByText("Could not save. Leave the field again to retry.")).toHaveCount(0);
  await page.reload();
  await expect(savedNotes).toHaveValue("Keep this failed edit");
});

test("category pills follow headings and support creating renaming and deleting headings", async ({ page }) => {
  await login(page);
  await manualBrief(page, "Heading categories");
  await page.getByRole("button", { name: "Add to brief", exact: true }).click();
  await page.getByRole("menuitem", { name: "Add table", exact: true }).click();
  await page.getByLabel("Detail title", { exact: false }).fill("Goal");
  await page.getByLabel("Group", { exact: true }).fill("Project");
  await page.getByRole("dialog").getByRole("button", { name: "Add detail", exact: true }).click();
  await page.getByRole("button", { name: "Change category for Goal", exact: true }).click();
  const menu = page.getByRole("menu", { name: "Category", exact: true });
  await expect(menu.getByRole("menuitemradio")).toHaveCount(1);
  await expect(menu.getByRole("menuitemradio", { name: "Project", exact: true })).toBeVisible();
  await menu.getByRole("menuitem", { name: "Add new", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "New heading", exact: true });
  await dialog.getByLabel("Heading name", { exact: true }).fill("Content");
  let releaseCreate!: () => void;
  const gate = new Promise<void>((resolve) => { releaseCreate = resolve; });
  const pattern = "**/api/auth/workspaces/*/briefs/*";
  await page.route(pattern, async (route) => { await gate; await route.continue(); });
  await dialog.getByRole("button", { name: "Create heading", exact: true }).click();
  try {
    const creating = page.locator("dialog[open]").getByRole("button", { name: "Creating heading…", exact: true, includeHidden: true });
    await expect(creating).toBeDisabled();
    await expect(creating).toHaveCSS("background-color", "rgb(23, 23, 23)");
    await expect(page.locator("dialog[open] form > p[role='status']")).toHaveCount(0);
  } finally { releaseCreate(); }
  await expect(dialog).toHaveCount(0);
  await page.unroute(pattern);
  await expect(page.getByRole("region", { name: "Content details", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Change category for Goal", exact: true }).click();
  await expect(menu.getByRole("menuitemradio")).toHaveCount(2);
  await menu.getByRole("menuitem", { name: "Add new", exact: true }).click();
  await dialog.getByLabel("Heading name", { exact: true }).fill("content");
  await dialog.getByRole("button", { name: "Create heading", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("already exists");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Actions for Content", exact: true }).click();
  await page.getByRole("menuitem", { name: "Rename", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Group name", { exact: true }).fill("Deliverables");
  await page.getByRole("button", { name: "Save name", exact: true }).click();
  await expect(page.getByRole("button", { name: "Change category for Goal", exact: true })).toContainText("Deliverables");
  await page.getByRole("region", { name: "Project details", exact: true }).getByRole("button", { name: "Add detail", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Detail title", { exact: false }).fill("Research");
  await page.getByRole("dialog").getByRole("button", { name: "Add detail", exact: true }).click();
  await page.getByRole("button", { name: "Change category for Research", exact: true }).click();
  await menu.getByRole("menuitemradio", { name: "Deliverables", exact: true }).hover();
  await menu.getByRole("menuitem", { name: "Actions for Deliverables", exact: true }).click();
  await menu.getByRole("menuitem", { name: "Delete Deliverables", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete group", exact: true }).click();
  await expect(page.getByRole("region", { name: "Deliverables details", exact: true })).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: "Change category for Research", exact: true }).click();
  await expect(menu.getByRole("menuitemradio")).toHaveCount(1);
  await expect(menu.getByRole("menuitemradio", { name: "Project", exact: true })).toBeVisible();
  await expect(menu.getByRole("menuitemradio", { name: "Deliverables", exact: true })).toHaveCount(0);
});

test("status selection updates immediately and restores the saved value on failure", async ({ page }) => {
  await login(page);
  await manualBrief(page, "Responsive status changes");
  await page.getByRole("button", { name: "Add to brief", exact: true }).click();
  await page.getByRole("menuitem", { name: "Add table", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Detail title", { exact: false }).fill("Goal");
  await page.getByRole("dialog").getByRole("button", { name: "Add detail", exact: true }).click();
  const trigger = page.getByRole("button", { name: "Change status for Goal", exact: true });
  await expect(trigger).toContainText("Unclear");
  let releaseSave!: () => void;
  const gate = new Promise<void>((resolve) => { releaseSave = resolve; });
  const pattern = "**/api/auth/workspaces/*/briefs/*";
  await page.route(pattern, async (route) => {
    await gate;
    await route.fulfill({ status: 503, json: { message: "Storage unavailable" } });
  });
  await trigger.click();
  await page.getByRole("menuitemradio", { name: "Ready", exact: true }).click();
  try {
    await expect(trigger).toContainText("Ready");
    await expect(page.getByRole("menu", { name: "Status", exact: true })).toHaveCount(0);
    await expect(page.locator('[data-state="saving"]')).toHaveText("Saving…");
  } finally { releaseSave(); }
  await expect(trigger).toContainText("Unclear");
  await expect(trigger.locator("..").getByRole("alert")).toContainText("Could not save.");
  await page.unroute(pattern);
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.locator('[data-state="saved"]')).toHaveText("All changes saved");
  await expect(trigger).toContainText("Ready");
  await page.reload();
  await expect(trigger).toContainText("Ready");
});

test("status options can be created and deleted from hover actions without deleting details", async ({ page }) => {
  await login(page);
  await manualBrief(page, "Custom statuses");
  await page.getByRole("button", { name: "Add to brief", exact: true }).click();
  await page.getByRole("menuitem", { name: "Add table", exact: true }).click();
  await page.getByLabel("Detail title", { exact: false }).fill("Goal");
  await page.getByRole("dialog").getByRole("button", { name: "Add detail", exact: true }).click();
  const trigger = page.getByRole("button", { name: "Change status for Goal", exact: true });
  const menu = page.getByRole("menu", { name: "Status", exact: true });
  await trigger.click();
  await menu.getByRole("menuitem", { name: "Add new", exact: true }).click();
  const create = page.getByRole("dialog", { name: "New status", exact: true });
  await create.getByLabel("Status name", { exact: true }).fill("In review");
  await create.getByLabel("Status value", { exact: true }).selectOption("in-progress");
  const pattern = "**/api/auth/workspaces/*/briefs/*";
  await page.route(pattern, (route) => route.fulfill({ status: 503, json: { message: "The server needs an update before status options can be created or deleted. Your changes have not been saved." } }));
  await create.getByRole("button", { name: "Create status", exact: true }).click();
  await expect(create.getByRole("alert")).toContainText("The server needs an update");
  await expect(create.getByLabel("Status name", { exact: true })).toHaveValue("In review");
  await page.unroute(pattern);
  await create.getByRole("button", { name: "Create status", exact: true }).click();
  await expect(create).toHaveCount(0);
  await expect(trigger).toContainText("In review");
  await page.reload();
  await expect(trigger).toContainText("In review");
  await page.getByRole("button", { name: "Edit Goal", exact: true }).click();
  await expect(page.getByLabel("Status", { exact: true })).toHaveValue("In review");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await trigger.click();
  const selected = menu.getByRole("menuitemradio", { name: "In review", exact: true });
  await selected.hover();
  await expect(selected.locator("svg")).toBeHidden();
  await menu.getByRole("menuitem", { name: "Actions for In review", exact: true }).click();
  await menu.getByRole("menuitem", { name: "Delete In review", exact: true }).click();
  const confirmation = page.getByRole("dialog", { name: "Delete status?", exact: true });
  await expect(confirmation).toContainText('move to "Unclear"');
  await confirmation.getByRole("button", { name: "Delete status", exact: true }).click();
  await expect(confirmation).toHaveCount(0);
  await expect(trigger).toContainText("Unclear");
  await page.reload();
  await trigger.click();
  await expect(menu.getByRole("menuitemradio", { name: "In review", exact: true })).toHaveCount(0);
  await expect(menu.getByRole("menuitemradio")).toHaveCount(6);
  await menu.getByRole("menuitemradio", { name: "Ready", exact: true }).hover();
  await menu.getByRole("menuitem", { name: "Actions for Ready", exact: true }).click();
  await menu.getByRole("menuitem", { name: "Delete Ready", exact: true }).click();
  await confirmation.getByRole("button", { name: "Delete status", exact: true }).click();
  await expect(confirmation).toHaveCount(0);
  await trigger.click();
  await menu.getByRole("menuitemradio", { name: "Draft", exact: true }).hover();
  await menu.getByRole("menuitem", { name: "Actions for Draft", exact: true }).click();
  await menu.getByRole("menuitem", { name: "Delete Draft", exact: true }).click();
  await confirmation.getByRole("button", { name: "Delete status", exact: true }).click();
  await expect(confirmation).toHaveCount(0);
  await expect(trigger).toContainText("Unclear");
  await trigger.click();
  await menu.getByRole("menuitemradio", { name: "Unclear", exact: true }).hover();
  await menu.getByRole("menuitem", { name: "Actions for Unclear", exact: true }).click();
  await expect(menu.getByRole("menuitem", { name: "Delete Unclear", exact: true })).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Add detail", exact: true }).click();
  const detailDialog = page.getByRole("dialog", { name: "Add detail", exact: true });
  await expect(detailDialog.getByLabel("Status", { exact: true })).toHaveValue("Unclear");
  await detailDialog.getByLabel("Detail title", { exact: false }).fill("Second detail");
  await detailDialog.getByRole("button", { name: "Add detail", exact: true }).click();
  await expect(detailDialog).toHaveCount(0);
  await page.getByRole("button", { name: "Change status for Second detail", exact: true }).click();
  await expect(menu.getByRole("menuitemradio")).toHaveCount(4);
  await expect(menu.getByRole("menuitemradio", { name: "Draft", exact: true })).toHaveCount(0);
});

test("detail document opens at its own URL and saves properties and notes", async ({ page }) => {
  await login(page);
  await manualBrief(page, "Document brief");
  await page.getByRole("button", { name: "Add to brief", exact: true }).click();
  await page.getByRole("menuitem", { name: "Add table", exact: true }).click();
  await page.getByLabel("Detail title", { exact: false }).fill("Project overview");
  await page.getByLabel("Notes", { exact: true }).fill("Build a focused workspace for the team.");
  await page.getByRole("dialog").getByRole("button", { name: "Add detail", exact: true }).click();
  await page.getByRole("button", { name: "Edit Project overview", exact: true }).click();
  await expect(page).toHaveURL(/\/details\//);
  await expect(page.getByRole("region", { name: "Detail editor" })).toBeVisible();
  const detailUrl = page.url();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Project overview", exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByLabel("Group", { exact: true }).fill("Scope");
  await page.getByLabel("Status", { exact: true }).selectOption({ label: "Ready" });
  await page.getByLabel("Notes", { exact: true }).fill("Keep the first release focused on collaboration.");
  const pattern = "**/api/auth/workspaces/*/briefs/*";
  let finishSave!: () => void;
  const saveGate = new Promise<void>((resolve) => { finishSave = resolve; });
  await page.route(pattern, async (route) => {
    await saveGate;
    await route.fulfill({ status: 503, json: { message: "Storage unavailable" } });
  });
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  try {
    await expect(page.locator("footer [role='status']")).toHaveText("Saving…");
    await expect(page.getByRole("button", { name: "Saving…", exact: true, includeHidden: true })).toBeDisabled();
    await expect(page.locator("form > p[role='status']")).toHaveCount(0);
  } finally { finishSave(); }
  await expect(page.getByRole("region", { name: "Detail editor" }).getByRole("alert")).toContainText("Storage unavailable");
  await expect(page.getByLabel("Notes", { exact: true })).toHaveValue("Keep the first release focused on collaboration.");
  await page.unroute(pattern);
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("button", { name: "Change status for Project overview", exact: true })).toContainText("Ready");
  await page.goto(detailUrl);
  await expect(page.getByLabel("Group", { exact: true })).toHaveValue("Scope");
  await expect(page.getByLabel("Notes", { exact: true })).toHaveValue("Keep the first release focused on collaboration.");
  await page.screenshot({ path: "test-results/detail-document-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel("Detail title", { exact: false }).fill("Unsaved title");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText("Discard your changes?", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(page.getByLabel("Detail title", { exact: false })).toHaveValue("Unsaved title");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/detail-document-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Discard changes", exact: true }).click();
  await expect(page.getByRole("button", { name: "Edit Project overview", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit Project overview", exact: true }).click();
  await page.getByRole("button", { name: "Delete detail", exact: true }).click();
  const confirmation = page.getByRole("dialog", { name: "Delete this detail?", exact: true });
  await expect(confirmation).toBeVisible();
  await expect(confirmation.getByRole("button", { name: "Keep editing", exact: true })).toHaveCSS("border-radius", "999px");
  await expect(confirmation.getByRole("button", { name: "Delete detail", exact: true })).toHaveCSS("border-radius", "999px");
  await confirmation.getByRole("button", { name: "Delete detail", exact: true }).click();
  await expect(page).not.toHaveURL(/\/details\//);
  await expect(page.getByRole("button", { name: "Edit Project overview", exact: true })).toHaveCount(0);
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


test("brief search filters scope cards and details without changing saved content", async ({ page }) => {
  await login(page);
  await manualBrief(page, "Searchable brief");
  const snapshot = await (await page.request.post("/api/auth/workspaces/current", { data: {} })).json();
  const document = snapshot.briefs[0];
  const questions = [
    { id: "deliverables", section: "Scope", label: "Shopping checkout", hint: "", status: "ready", attachments: [{ id: "reference", name: "payments-guide.pdf", kind: "document", mimeType: "application/pdf", dataUrl: "", storagePath: "reference.pdf" }] },
    { id: "constraints", section: "Planning", label: "Launch budget", hint: "", status: "draft" },
  ];
  const answers = { deliverables: "Accept Stripe payments", constraints: "Keep costs low" };
  const updated = await page.request.put(`/api/auth/workspaces/${snapshot.id}/briefs/${document.id}`, { data: { document: { ...document, questions, answers }, expectedVersion: document.version } });
  expect(updated.ok()).toBe(true);
  await page.reload();
  const search = page.getByRole("searchbox", { name: "Search brief details", exact: true });
  const scope = page.getByRole("region", { name: "Project scope", exact: true });
  await expect(scope.getByRole("button")).toHaveCount(2);
  for (const query of ["CHECKOUT", "stripe", "Scope", "ready", "payments-guide.pdf", "shopping stripe"]) {
    await search.fill(query);
    await expect(page.getByRole("textbox", { name: "Detail title for Shopping checkout", exact: true })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Detail title for Launch budget", exact: true })).toHaveCount(0);
    await expect(scope.getByRole("button")).toHaveCount(1);
    await expect(page.getByRole("status").filter({ hasText: "1 of 2 details" })).toBeVisible();
  }
  await page.getByRole("group", { name: "Detail view", exact: true }).getByRole("button", { name: "Cards", exact: true }).click();
  await expect(page.getByRole("button", { name: "Edit Shopping checkout in card", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit Launch budget in card", exact: true })).toHaveCount(0);
  await search.fill("no matching detail");
  await expect(page.getByText("No details match", { exact: false })).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  await page.getByRole("button", { name: "Clear detail search", exact: true }).click();
  await expect(search).toHaveValue("");
  await expect(scope.getByRole("button")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Edit Launch budget in card", exact: true })).toBeVisible();
  const saved = await (await page.request.post("/api/auth/workspaces/current", { data: {} })).json();
  expect(saved.briefs[0].questions).toEqual(questions);
  expect(saved.briefs[0].answers).toEqual(answers);
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(search).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("detail column names can be typed and persist after reload", async ({ page }) => {
  await login(page);
  await manualBrief(page, "Custom column names");
  await page.getByRole("button", { name: "Add to brief", exact: true }).click();
  await page.getByRole("menuitem", { name: "Add table", exact: true }).click();
  await page.getByLabel("Detail title", { exact: false }).fill("First task");
  await page.getByRole("button", { name: "Add detail", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const names = [["Detail", "Task"], ["Notes", "Description"], ["Category", "Team"], ["Status", "Progress"]];
  for (const [original, renamed] of names) {
    const field = page.getByRole("textbox", { name: `Rename ${original} column`, exact: true });
    await field.fill(renamed!);
    const saved = page.waitForResponse((response) => response.request().method() === "PUT" && response.url().includes("/briefs/"));
    await field.press("Enter");
    expect((await saved).ok()).toBe(true);
    await expect(field).toHaveValue(renamed!);
    await expect(field).toBeEditable();
  }
  const title = page.getByRole("textbox", { name: "Rename Detail column", exact: true });
  await title.focus();
  await expect(title).toHaveCSS("outline-style", "none");
  await expect(title).toHaveCSS("box-shadow", "none");
  await title.fill("Discard this");
  await title.press("Escape");
  await expect(title).toHaveValue("Task");
  await title.fill(" ");
  await title.press("Tab");
  await expect(title).toHaveValue("Task");
  await page.reload();
  for (const [original, renamed] of names) {
    await expect(page.getByRole("textbox", { name: `Rename ${original} column`, exact: true })).toHaveValue(renamed!);
  }
  await expect(page.getByRole("textbox", { name: "Detail title for First task", exact: true })).toHaveValue("First task");
  const pattern = "**/api/auth/workspaces/*/briefs/*";
  const message = "The server needs an update before column names can be saved. Your changes have not been saved.";
  await page.route(pattern, (route) => route.fulfill({ status: 503, json: { message } }));
  const notesHeading = page.getByRole("textbox", { name: "Rename Notes column", exact: true });
  await notesHeading.fill("More information");
  await notesHeading.press("Enter");
  await expect(notesHeading.locator("..").getByRole("alert")).toHaveText(message);
  await expect(notesHeading).toHaveValue("More information");
  await page.unroute(pattern);
  await notesHeading.focus();
  await notesHeading.press("Enter");
  await expect(notesHeading.locator("..").getByRole("alert")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Rename Notes column", exact: true })).toHaveValue("More information");
});

test("detail rows and columns resize with pointer and keyboard and reset safely", async ({ page }) => {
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
  const text = table.getByRole("textbox", { name: `Detail title for ${title.trim()}`, exact: true });
  await expect(text).toHaveJSProperty("tagName", "TEXTAREA");
  expect(await text.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  expect(await text.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  const notes = table.getByRole("textbox", { name: `Edit notes for ${title.trim()}`, exact: true });
  await expect(notes).toHaveCSS("resize", "none");
  await expect(notes).toHaveCSS("height", "32px");
  const columnHandle = table.getByRole("separator", { name: "Resize Detail column", exact: true });
  const columnBounds = (await columnHandle.boundingBox())!;
  await page.mouse.move(columnBounds.x + columnBounds.width / 2, columnBounds.y + columnBounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(columnBounds.x + columnBounds.width / 2 + 48, columnBounds.y + columnBounds.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await header.boundingBox())!.width).toBeCloseTo(initialWidth + 48, 0);
  await columnHandle.focus();
  await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => (await header.boundingBox())!.width).toBeCloseTo(initialWidth + 40, 0);
  await page.keyboard.press("Home");
  await expect.poll(async () => (await header.boundingBox())!.width).toBeCloseTo(initialWidth, 0);
  const rowHandle = table.getByRole("separator", { name: `Resize row for ${title.trim()}`, exact: true });
  const row = table.locator("tbody tr").first();
  const bodyColumnHandles = row.locator('[data-resize-axis="column"]');
  await expect(bodyColumnHandles).toHaveCount(3);
  for (const index of [0, 1, 2]) {
    const edge = bodyColumnHandles.nth(index);
    const heading = table.locator("thead th").nth(index);
    const before = (await heading.boundingBox())!.width;
    const bounds = (await edge.boundingBox())!;
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    await page.mouse.down();
    await page.mouse.move(bounds.x + bounds.width / 2 + 24, bounds.y + bounds.height / 2, { steps: 4 });
    await page.mouse.up();
    await expect.poll(async () => (await heading.boundingBox())!.width).toBeCloseTo(before + 24, 0);
    await edge.dblclick();
    await expect.poll(async () => (await heading.boundingBox())!.width).toBeCloseTo(before, 0);
  }
  const initialHeight = (await row.boundingBox())!.height;
  const rowBounds = (await rowHandle.boundingBox())!;
  await page.mouse.move(rowBounds.x + rowBounds.width / 2, rowBounds.y + rowBounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(rowBounds.x + rowBounds.width / 2, rowBounds.y + rowBounds.height / 2 + 64, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await row.boundingBox())!.height).toBeCloseTo(initialHeight + 64, 0);
  expect((await text.boundingBox())!.y - (await row.boundingBox())!.y).toBeLessThan(12);
  await expect(notes).toHaveCSS("height", `${initialHeight + 52}px`);
  await expect(text).toHaveCSS("height", `${initialHeight + 52}px`);
  await rowHandle.focus();
  await page.keyboard.press("ArrowDown");
  await expect(notes).toHaveCSS("height", `${initialHeight + 60}px`);
  await page.keyboard.press("Home");
  await expect(notes).toHaveCSS("height", "32px");
  await page.keyboard.press("ArrowUp");
  await expect(notes).toHaveCSS("height", "32px");
  const edgeHandles = row.locator('[data-resize-axis="row"]');
  await expect(edgeHandles).toHaveCount(4);
  for (const index of [1, 2, 3]) {
    const edge = edgeHandles.nth(index);
    const before = (await row.boundingBox())!.height;
    const bounds = (await edge.boundingBox())!;
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    await page.mouse.down();
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2 + 24, { steps: 4 });
    await page.mouse.up();
    await expect.poll(async () => (await row.boundingBox())!.height).toBeCloseTo(before + 24, 0);
    await edge.dblclick();
    await expect(notes).toHaveCSS("height", "32px");
  }
  expect((await table.boundingBox())!.width).toBeCloseTo(tableWidth, 0);
  const containerWidth = await table.evaluate((element) => element.parentElement!.clientWidth);
  expect((await table.boundingBox())!.width).toBeCloseTo(containerWidth, 0);
  await detail.click();
  await expect(page.getByRole("region", { name: "Detail editor" })).toBeVisible();
  await expect(page.getByLabel("Detail title", { exact: false })).toHaveValue(title.trim());
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.setViewportSize({ width: 375, height: 812 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});


test("requirement statuses survive reload without inferring confirmation from notes", async ({ page }) => {
  await login(page);
  await manualBrief(page, "Requirement review");
  await page.getByRole("button", { name: "Add to brief", exact: true }).click();
  await page.getByRole("menuitem", { name: "Add table", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Add detail", exact: true });
  await dialog.getByLabel("Detail title", { exact: false }).fill("Delivery date");
  await dialog.getByLabel("Notes", { exact: true }).fill("Client asked for ASAP");
  await dialog.getByRole("button", { name: "Add detail", exact: true }).click();
  const trigger = page.getByRole("button", { name: "Change status for Delivery date", exact: true });
  await expect(trigger).toContainText("Unclear");
  for (const label of ["Confirmed", "Missing", "Unclear"]) {
    await trigger.click();
    await page.getByRole("menuitemradio", { name: label, exact: true }).click();
    await expect(page.locator('[data-state="saved"]')).toHaveText("All changes saved");
    await page.reload();
    await expect(trigger).toContainText(label);
  }
});
