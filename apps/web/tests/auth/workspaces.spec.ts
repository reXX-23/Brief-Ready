import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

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
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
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
});

test("detail notes, contributors, preview and export persist", async ({ page }) => {
  await login(page);
  await manualBrief(page, "Detailed brief");
  await page.getByRole("button", { name: "Add to brief", exact: true }).click();
  await page.getByRole("menuitem", { name: "Add table", exact: true }).click();
  await page.getByLabel("Detail title", { exact: false }).fill("Audience");
  await page.getByLabel("Notes", { exact: true }).fill("Independent makers");
  await page.getByRole("button", { name: "Add detail", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit Audience", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit members for Detailed brief", exact: true }).click();
  await page.getByLabel("Contributor names", { exact: true }).fill("Alex\nSam");
  await page.getByRole("button", { name: "Save contributors", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Edit notes for Audience", exact: true })).toContainText("Independent makers");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(page.getByRole("article", { name: "Brief preview" })).toContainText("Independent makers");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export brief", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("Detailed-brief-brief.md");
});

test("failed saves keep the manual brief dialog and entered title", async ({ page }) => {
  await login(page);
  await page.route("**/api/auth/workspaces/*/briefs", (route) => route.fulfill({ status: 503, json: { message: "Storage temporarily unavailable" } }));
  await page.getByRole("button", { name: "New brief", exact: true }).click();
  await page.getByRole("button", { name: /Create manually/ }).click();
  await page.getByLabel("Brief name", { exact: true }).fill("Keep this draft");
  await page.getByRole("dialog").getByRole("button", { name: "Create brief", exact: true }).click();
  await expect(page.getByLabel("Brief name", { exact: true })).toHaveValue("Keep this draft");
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText("could not be saved");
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
  const uploaded = page.waitForResponse((response) => response.url().endsWith("/sources") && response.request().method() === "POST");
  await page.getByLabel("Upload a text source", { exact: true }).setInputFiles({ name: "notes.md", mimeType: "text/markdown", buffer: Buffer.from("Client notes") });
  expect((await uploaded).ok()).toBe(true);
  const current = await page.request.post("/api/auth/workspaces/current", { data: {} });
  expect((await current.json()).sources.some((item: { name: string }) => item.name === "notes.md")).toBe(true);
});

test("proxy rejects cross-origin writes and unauthenticated reads", async ({ request }) => {
  expect((await request.get("/api/auth/workspaces")).status()).toBe(401);
  const response = await request.post("/api/auth/workspaces", { data: { name: "Rejected" }, headers: { Origin: "https://untrusted.example" } });
  expect(response.status()).toBe(403);
});
