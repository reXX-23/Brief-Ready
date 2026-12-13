import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("approval opens brief details only after saving and dashboard keeps chat closed", async ({ page }) => {
  test.setTimeout(90_000);
  expect((await page.request.post("/api/auth/verify-email", { data: { email: `planning-approve-${randomUUID()}@gmail.com`, token: "654321" } })).ok()).toBe(true);
  const workspace = await (await page.request.post("/api/auth/workspaces/current")).json();
  const id = randomUUID();
  const plan = { name: "Fitness approval", summary: "Track daily fitness goals.", pages: [], features: [], questions: [], assumptions: [], stage: "draft" };
  const messages = [{ id: randomUUID(), role: "user", text: "Build a fitness app" }, { id: randomUUID(), role: "assistant", text: "Your fitness brief is ready." }];
  expect((await page.request.post(`/api/auth/workspaces/${workspace.id}/briefs`, { data: { id, title: plan.name, request: "Build a fitness app", category: "Mobile app", createdAt: new Date().toISOString(), questions: [{ id: "overview", label: "Application summary", section: "Project", hint: "" }], answers: { overview: plan.summary }, planning: { status: "ready", plan, messages } } })).ok()).toBe(true);
  await page.route(/\/planning\/jobs(?:\/[^/]+)?$/, (route) => route.fulfill({ json: null }));
  let failApproval = true;
  await page.route(`**/api/auth/workspaces/${workspace.id}/briefs/${id}`, async (route) => {
    if (route.request().method() === "PUT" && route.request().postDataJSON().document?.planning?.approvedAt && failApproval) {
      failApproval = false;
      return route.fulfill({ status: 503, json: { message: "Temporary approval failure" } });
    }
    return route.continue();
  });
  await page.goto(`/dashboard/briefs/${id}/plan`);
  await expect(page.getByRole("button", { name: /Edit members/ })).toHaveCount(0);
  await page.getByRole("button", { name: `View members for ${plan.name}` }).click();
  const peopleDialog = page.getByRole("dialog", { name: "People with access" });
  await expect(peopleDialog.getByRole("button", { name: "Invite member", exact: true })).toBeDisabled();
  await expect(peopleDialog.getByText("Approve this brief before inviting people.", { exact: true })).toBeVisible();
  await peopleDialog.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("button", { name: "Approve brief", exact: true }).click();
  await expect(page.getByText("Approval could not be saved. Retry saving your brief.", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/plan(?:\?|$)/);
  await page.getByRole("button", { name: `View members for ${plan.name}` }).click();
  await expect(peopleDialog.getByRole("button", { name: "Invite member", exact: true })).toBeDisabled();
  await peopleDialog.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByRole("log", { name: "Plan conversation" })).toContainText("Your fitness brief is ready.");
  await page.getByRole("button", { name: "Retry saving", exact: true }).click();
  await page.getByRole("button", { name: "Approve brief", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/briefs/${id}(?:\\?|$)`));
  await expect(page.getByRole("log", { name: "Plan conversation" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: plan.name, exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("log", { name: "Plan conversation" })).toHaveCount(0);
  const savedWorkspace = await (await page.request.post("/api/auth/workspaces/current")).json();
  const saved = savedWorkspace.briefs.find((brief: { id: string }) => brief.id === id);
  expect(saved.planning.approvedAt).toBeTruthy();
  expect(saved.planning.messages).toEqual(messages);
  await page.getByRole("button", { name: `View members for ${plan.name}` }).click();
  await expect(peopleDialog.getByRole("button", { name: "Invite member", exact: true })).toBeEnabled();
  await peopleDialog.getByRole("button", { name: "Invite member", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Share this brief" })).toBeVisible();
  await page.getByRole("dialog", { name: "Share this brief" }).getByRole("button", { name: "Done", exact: true }).click();
  await peopleDialog.getByRole("button", { name: "Done", exact: true }).click();
  await page.goto("/dashboard/briefs");
  await page.getByRole("link", { name: `Open ${plan.name}`, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/briefs/${id}(?:\\?|$)`));
  await expect(page.getByRole("log", { name: "Plan conversation" })).toHaveCount(0);
});
