import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("fitness suggestions require Add, preview and Apply, and stay added after reload", async ({ page }) => {
  test.setTimeout(120_000);
  expect((await page.request.post("/api/auth/verify-email", { data: { email: `planning-fitness-${randomUUID()}@gmail.com`, token: "654321" } })).ok()).toBe(true);
  const workspace = await (await page.request.post("/api/auth/workspaces/current")).json();
  const id = randomUUID();
  const plan = { name: "Fitness Project Brief", summary: "A fitness app", pages: [], features: [], questions: [], assumptions: [], stage: "clarifying" };
  expect((await page.request.post(`/api/auth/workspaces/${workspace.id}/briefs`, { data: { id, title: plan.name, request: "A fitness application", category: "Mobile app", createdAt: new Date().toISOString(), sections: ["Project", "Process"], questions: [{ id: "overview", section: "Project", label: "Application summary", hint: "" }, { id: "process", section: "Process", label: "Old process", hint: "" }], answers: { overview: plan.summary }, planning: { status: "ready", plan, messages: [] } } })).ok()).toBe(true);
  let requests = 0;
  await page.route(/\/planning\/jobs(?:\/[^/]+)?$/, async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: null });
    requests++;
    const payload = route.request().postDataJSON();
    const adding = payload.instruction.startsWith("Add the suggestions from assistant message");
    return route.fulfill({ status: 202, json: { id: randomUUID(), status: "ready", error: null, result: {
      plan: payload.plan, baseVersion: payload.expectedVersion, changed: adding,
      reply: adding ? "Proposed workout tracking requirements and removal of Process." : "Build a fitness app with workout tracking. Require exercise logs and progress charts. Remove the Process section when adding this suggestion.",
      edits: adding ? [{ action: "add_detail", targetId: "chat-workouts", value: "Workout tracking" }, { action: "set_detail_section", targetId: "chat-workouts", value: "Requirements" }, { action: "set_detail_notes", targetId: "chat-workouts", value: "Record exercise logs and progress charts." }, { action: "remove_section", targetId: "Process", value: "" }] : [],
    } } });
  });
  await page.goto(`/dashboard/briefs/${id}/plan`);
  await page.getByLabel("Customize your plan").fill("Suggest a fitness app with all requirements and remove Process when I add it.");
  await page.getByRole("button", { name: "Send plan change", exact: true }).click();
  const chat = page.getByRole("log", { name: "Plan conversation" });
  await expect(chat).toContainText("Build a fitness app");
  await expect(page.getByRole("button", { name: "Edit Workout tracking", exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Process", exact: true })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole("log", { name: "Plan conversation" }).getByRole("button", { name: "Add to brief", exact: true }).click();
  const preview = page.getByRole("region", { name: "Proposed chat changes" });
  await expect(preview).toBeVisible();
  await expect(preview).toContainText("Workout tracking");
  await preview.getByRole("button", { name: "Discard", exact: true }).click();
  await page.getByRole("button", { name: "AI chat", exact: true }).click();
  await page.getByRole("log", { name: "Plan conversation" }).getByRole("button", { name: "Add to brief", exact: true }).click();
  await preview.getByRole("button", { name: "Apply changes", exact: true }).click();
  await expect(preview).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Process", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit Workout tracking", exact: true })).toHaveCount(1);
  await page.reload();
  await expect(chat.getByText("Added to brief", { exact: true })).toHaveCount(2);
  await expect(page.getByRole("log", { name: "Plan conversation" }).getByRole("button", { name: "Add to brief", exact: true })).toHaveCount(0);
  expect(requests).toBe(3);
});

test("a fitness brief uses domain tables and preserves existing row properties after regrouping", async ({ page }) => {
  test.setTimeout(90_000);
  expect((await page.request.post("/api/auth/verify-email", { data: { email: `planning-groups-${randomUUID()}@gmail.com`, token: "654321" } })).ok()).toBe(true);
  const workspace = await (await page.request.post("/api/auth/workspaces/current")).json();
  const id = randomUUID();
  const plan = { name: "Fitness & wellness", summary: "An affordable Android and iOS fitness app.", pages: [], features: [{ id: "calories", name: "Calorie tracking", purpose: "Track daily calories.", selected: true }], questions: [], assumptions: [], stage: "draft" };
  const request = "Track calories, meals, protein, water, steps, workouts and weight. Personalize goals and recommendations. Show daily dashboards, weekly reports and achievements. Add rewards, community and challenges. Premium minimal design, light and dark modes. Secure authentication, cloud sync and health integrations. Android and iOS, scalable and secure. Launch quickly at low cost; AI coaching and subscriptions are future scope.";
  expect((await page.request.post(`/api/auth/workspaces/${workspace.id}/briefs`, { data: { id, title: plan.name, request, category: "Mobile app", createdAt: new Date().toISOString(), questions: [{ id: "plan-feature-calories", label: "Calorie tracking", section: "Features", hint: "", statusLabel: "Client reviewed", tone: "purple" }], answers: { "plan-feature-calories": "Track daily calories." }, planning: { status: "ready", plan, messages: [] } } })).ok()).toBe(true);
  const groups = [
    ["Nutrition & hydration", "calories", "Calorie tracking"],
    ["Nutrition & hydration", "protein", "Protein and meal logs"],
    ["Nutrition & hydration", "water", "Water consumption"],
    ["Activity & workouts", "steps", "Step tracking"],
    ["Activity & workouts", "workouts", "Workout logs"],
    ["Goals & progress", "weight", "Weight progress"],
    ["Goals & progress", "personalization", "Personalized recommendations"],
    ["Dashboard & reports", "dashboard", "Daily progress dashboard"],
    ["Dashboard & reports", "weekly", "Weekly reports and achievements"],
    ["Rewards & community", "rewards", "Motivation rewards"],
    ["Rewards & community", "challenges", "Community challenges"],
    ["Design & accessibility", "themes", "Light and dark themes"],
    ["Accounts & security", "auth", "Secure authentication"],
    ["Data & integrations", "sync", "Cloud synchronization"],
    ["Data & integrations", "health", "Health platform integration"],
    ["Platforms & performance", "platforms", "Android and iOS"],
    ["Platforms & performance", "scale", "Scalable architecture"],
    ["Launch scope", "mvp", "Affordable initial release"],
    ["Future scope", "coaching", "AI coaching"],
    ["Future scope", "premium", "Premium subscriptions"],
  ];
  await page.route(/\/planning\/jobs(?:\/[^/]+)?$/, async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: null });
    const payload = route.request().postDataJSON();
    return route.fulfill({ status: 202, json: { id: randomUUID(), status: "ready", error: null, result: { baseVersion: payload.expectedVersion, plan: { ...plan, pages: [{ id: "home", name: "Home dashboard", purpose: "Open today's progress.", selected: true, section: "App screens" }], features: groups.map(([section, rowId, name]) => ({ id: rowId, name, purpose: section === "Future scope" ? "Deferred until after the initial release." : `Requirement: ${name}.`, selected: true, section })) }, reply: "Organized requirements into domain tables, with launch and future scope separated.", changed: true, edits: [] } } });
  });
  await page.goto(`/dashboard/briefs/${id}/plan`);
  await page.getByLabel("Customize your plan").fill("Organize all the requirements from my original fitness brief into separate tables. Preserve the existing notes and properties.");
  await page.getByRole("button", { name: "Send plan change", exact: true }).click();
  await page.getByRole("log", { name: "Plan conversation" }).getByRole("button", { name: "Add to brief", exact: true }).click();
  await page.getByRole("button", { name: "Apply changes", exact: true }).click();
  await page.reload();
  for (const section of new Set(["App screens", ...groups.map(([section]) => section!)])) {
    await expect(page.getByRole("heading", { name: section, exact: true })).toBeVisible();
  }
  const calories = page.getByRole("row").filter({ has: page.getByRole("button", { name: "Edit Calorie tracking", exact: true }) });
  await expect(calories).toContainText("Client reviewed");
  const saved = await (await page.request.post("/api/auth/workspaces/current")).json();
  const brief = saved.briefs.find((item: { id: string }) => item.id === id);
  expect(brief.questions.filter((item: { id: string }) => item.id === "plan-feature-calories")).toHaveLength(1);
  expect(brief.questions.find((item: { id: string }) => item.id === "plan-feature-coaching").section).toBe("Future scope");
  expect(brief.questions.find((item: { id: string }) => item.id === "plan-feature-calories").tone).toBe("purple");
});
