import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

test("welcome guide opens as an editable, searchable, deletable workspace brief", async ({ page }) => {
  const login = await page.request.post("/api/auth/verify-email", {
    data: { email: `welcome-${randomUUID()}@gmail.com`, token: "654321" },
  });
  expect(login.ok()).toBe(true);
  const snapshot = await (await page.request.post("/api/auth/workspaces/current", { data: {} })).json();
  const migration = await readFile(new URL("../../../backend/supabase/migrations/202612130001_workspace_welcome_brief.sql", import.meta.url), "utf8");
  const guide = JSON.parse(migration.split("$welcome$")[1]!);
  // The mock backend does not run database triggers. Use the exact seed content.
  const id = randomUUID();
  const created = await page.request.post(`/api/auth/workspaces/${snapshot.id}/briefs`, {
    data: { ...guide, id, createdAt: new Date().toISOString() },
  });
  expect(created.ok()).toBe(true);
  await page.goto(`/dashboard/briefs/${id}`);
  await expect(page.getByRole("heading", { name: "Welcome to BriefReady", exact: true })).toBeVisible();
  const scope = page.getByRole("region", { name: "Project scope", exact: true });
  await expect(scope.getByRole("button", { name: "Edit Project goal summary", exact: true })).toBeVisible();
  await expect(scope.getByRole("button", { name: "Edit In scope summary", exact: true })).toBeVisible();
  const search = page.getByRole("searchbox", { name: "Search brief details", exact: true });
  await search.fill("invite someone");
  await expect(page.getByRole("textbox", { name: "Detail title for Invite someone or join a shared brief", exact: true })).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(1);
  await page.getByRole("button", { name: "Clear detail search", exact: true }).click();
  await page.getByRole("button", { name: "Edit Try your first edit", exact: true }).click();
  await expect(page.getByRole("region", { name: "Detail editor", exact: true })).toBeVisible();
  await page.getByLabel("Notes", { exact: true }).fill("I made my first edit.");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Edit notes for Try your first edit", exact: true })).toHaveValue("I made my first edit.");
  await page.goto("/dashboard/briefs");
  await page.getByRole("button", { name: "Modify Welcome to BriefReady", exact: true }).click();
  await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete brief", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Welcome to BriefReady", { exact: true })).toHaveCount(0);
});
