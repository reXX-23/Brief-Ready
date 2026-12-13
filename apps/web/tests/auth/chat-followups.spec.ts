import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("follow-up messages and new briefs work without refreshing, including pending previews", async ({ page }) => {
  test.setTimeout(120_000);
  expect((await page.request.post("/api/auth/verify-email", { data: { email: `planning-followups-${randomUUID()}@gmail.com`, token: "654321" } })).ok()).toBe(true);
  const workspace = await (await page.request.post("/api/auth/workspaces/current")).json();
  let analyses = 0;
  const instructions: string[] = [];
  await page.route(/\/planning\/jobs(?:\/[^/]+)?$/, async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: null });
    const payload = route.request().postDataJSON();
    if (payload.operation === "analyze") analyses++;
    else instructions.push(payload.instruction);
    const plan = payload.plan ?? { name: `Chat project ${analyses}`, summary: "A saved project plan", pages: [], features: [], questions: [], assumptions: [], stage: "draft" };
    const edits = payload.instruction === "Update the request" ? [{ action: "set_brief_request", targetId: null, value: "Updated project request" }] : [];
    return route.fulfill({ status: 202, json: { id: randomUUID(), status: "ready", error: null, result: {
      plan, baseVersion: payload.expectedVersion, changed: edits.length > 0,
      reply: edits.length ? "Proposed a new project request." : `Reply: ${payload.instruction || "Initial plan ready"}`,
      edits,
    } } });
  });
  await page.goto("/dashboard");
  // A marker verifies that all subsequent navigation stays in this document.
  await page.evaluate(() => { (window as Window & { chatNavigation?: string }).chatNavigation = "same-document"; });
  async function createProject(prompt: string) {
    await page.locator("#dashboard-request").fill(prompt);
    await page.locator("form").filter({ has: page.locator("#dashboard-request") }).getByRole("button", { name: "Create brief", exact: true }).click();
    await expect(page).toHaveURL(/\/plan(?:\?|$)/);
    await expect(page.getByLabel("Customize your plan")).toBeEnabled();
  }
  async function send(text: string) {
    await page.getByLabel("Customize your plan").fill(text);
    await page.getByRole("button", { name: "Send plan change", exact: true }).click();
  }
  const chat = page.getByRole("log", { name: "Plan conversation" });
  await createProject("Create a roommate expense app");
  await send("Update the request");
  await expect(chat).toContainText("Proposed a new project request.");
  await expect(page.getByLabel("Customize your plan")).toBeEnabled();
  await send("What questions remain?");
  await expect(chat).toContainText("Reply: What questions remain?");
  await expect(chat).toContainText("Proposed a new project request.");
  const saved = await (await page.request.get(`/api/auth/workspaces/${workspace.id}`)).json();
  expect(saved.briefs[0].request).toBe("Create a roommate expense app");
  await send("Update the request");
  await expect(chat.getByText("Proposed a new project request.", { exact: true })).toHaveCount(2);
  await chat.getByRole("button", { name: "Add to brief", exact: true }).last().click();
  await page.getByRole("button", { name: "Apply changes", exact: true }).click();
  await expect(page.getByRole("region", { name: "Proposed chat changes" })).toHaveCount(0);
  await send("Summarize the saved brief");
  await expect(chat).toContainText("Reply: Summarize the saved brief");
  expect(analyses).toBe(1);
  await page.getByRole("link", { name: "Briefs", exact: true }).click();
  await page.getByRole("button", { name: "New brief", exact: true }).first().click();
  await page.getByRole("button", { name: /Start from a request/ }).click();
  await createProject("Create a fitness coaching app");
  await send("List the next steps");
  await expect(chat).toContainText("Reply: List the next steps");
  await expect(chat).not.toContainText("What questions remain?");
  expect(await page.evaluate(() => (window as Window & { chatNavigation?: string }).chatNavigation)).toBe("same-document");
  expect(analyses).toBe(2);
  expect(instructions).toEqual(["Update the request", "What questions remain?", "Update the request", "Summarize the saved brief", "List the next steps"]);
});
