import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

test("AI preview and export show document details without reprinting the source prompt", async ({ page }) => {
  test.setTimeout(90_000);
  expect((await page.request.post("/api/auth/verify-email", { data: { email: `planning-preview-${randomUUID()}@gmail.com`, token: "654321" } })).ok()).toBe(true);
  const workspace = await (await page.request.post("/api/auth/workspaces/current")).json();
  const id = randomUUID();
  const request = "# SOURCE PROMPT\n\nCreate a fitness app.\n\n### Nutrition\n| Requirement | Expected behavior |\n|---|---|\n| Calories | Track meals |";
  const summary = "An Android and iOS app for tracking nutrition and workouts.";
  const questions = [{ id: "overview", section: "Project", label: "Application summary", hint: "" }, { id: "plan-feature-meals", section: "Nutrition", label: "Meal tracking", hint: "" }];
  const answers = { overview: summary, "plan-feature-meals": "Record meals and daily calorie totals." };
  expect((await page.request.post(`/api/auth/workspaces/${workspace.id}/briefs`, { data: { id, title: "Fitness preview", request, category: "Mobile app", createdAt: new Date().toISOString(), questions, answers, planning: { status: "ready", approvedAt: new Date().toISOString(), messages: [], plan: { name: "Fitness preview", summary, pages: [], features: [{ id: "meals", name: "Meal tracking", purpose: answers["plan-feature-meals"], selected: true, section: "Nutrition" }], questions: [], assumptions: [], stage: "draft" } } } })).ok()).toBe(true);
  await page.goto(`/dashboard/briefs/${id}/preview`);
  const preview = page.getByRole("article", { name: "Brief preview", exact: true });
  await expect(preview).toContainText(summary);
  await expect(preview).toContainText("Record meals and daily calorie totals.");
  await expect(preview).not.toContainText("SOURCE PROMPT");
  await expect(preview).not.toContainText("| Requirement |");
  await expect(preview.getByRole("heading", { name: "At a glance", exact: true })).toHaveCount(0);
  await page.reload();
  await expect(preview).not.toContainText("SOURCE PROMPT");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export brief", exact: true }).click();
  const download = await downloading;
  const contents = await readFile((await download.path())!, "utf8");
  expect(contents).toContain(summary);
  expect(contents).toContain("Record meals and daily calorie totals.");
  expect(contents).not.toContain("SOURCE PROMPT");
  const saved = await (await page.request.post("/api/auth/workspaces/current")).json();
  expect(saved.briefs.find((brief: { id: string }) => brief.id === id).request).toBe(request);

  // A manual brief's background is document content, not an AI source prompt.
  const manualId = randomUUID();
  expect((await page.request.post(`/api/auth/workspaces/${workspace.id}/briefs`, { data: { id: manualId, title: "Manual project", request: "Launch our community fitness program.", category: "Mobile app", createdAt: new Date().toISOString(), questions, answers } })).ok()).toBe(true);
  await page.goto(`/dashboard/briefs/${manualId}/preview`);
  await expect(page.getByRole("article", { name: "Brief preview", exact: true })).toContainText("Launch our community fitness program.");
});
