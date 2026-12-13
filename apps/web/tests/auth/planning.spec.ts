import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("long change previews stay inside the right panel without moving chat", async ({ page }) => {
  test.setTimeout(90_000);
  expect((await page.request.post("/api/auth/verify-email", { data: { email: `preview-layout-${randomUUID()}@gmail.com`, token: "654321" } })).ok()).toBe(true);
  const workspace = await (await page.request.post("/api/auth/workspaces/current")).json();
  const id = randomUUID();
  const plan = { name: "Layout check", summary: "Original summary", pages: [], features: [], questions: [], assumptions: [], stage: "draft" };
  expect((await page.request.post(`/api/auth/workspaces/${workspace.id}/briefs`, { data: { id, title: plan.name, request: "Create a project plan", category: "Website", createdAt: new Date().toISOString(), questions: [{ id: "overview", section: "Project", label: "Application summary", hint: "" }], answers: { overview: plan.summary }, planning: { status: "ready", plan, messages: [] } } })).ok()).toBe(true);
  await page.route(/\/api\/auth\/workspaces\/[^/]+\/briefs\/[^/]+\/planning\/jobs(?:\/[^/]+)?$/, async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: null });
    const payload = route.request().postDataJSON();
    const summary = "A detailed project requirement with validation and error states. ".repeat(40);
    const edits = [{ action: "set_detail_notes", targetId: "overview", value: summary }];
    for (let i = 0; i < 15; i++) edits.push({ action: "add_detail", targetId: `chat-long-${i}`, value: `Requirement ${i + 1}` }, { action: "set_detail_notes", targetId: `chat-long-${i}`, value: summary });
    return route.fulfill({ status: 202, json: { id: randomUUID(), status: "ready", result: { plan: { ...plan, summary }, reply: "Proposed project requirements for your review. ".repeat(20), changed: true, edits, baseVersion: payload.expectedVersion }, error: null } });
  });
  await page.goto(`/dashboard/briefs/${id}/plan`);
  const chat = page.getByRole("complementary", { name: "Plan customization" });
  const right = page.getByRole("region", { name: "Plan and templates", exact: true });
  await expect(page.getByLabel("Customize your plan")).toBeEnabled({ timeout: 60_000 });
  const chatBefore = (await chat.boundingBox())!;
  const rightBefore = (await right.boundingBox())!;
  await page.getByLabel("Customize your plan").fill("Expand the requirements");
  await page.getByRole("button", { name: "Send plan change", exact: true }).click();
  await page.getByRole("log", { name: "Plan conversation" }).getByRole("button", { name: "Add to brief", exact: true }).click();
  const preview = page.getByRole("region", { name: "Proposed chat changes" });
  await expect(preview).toBeVisible();
  const chatAfter = (await chat.boundingBox())!;
  const rightAfter = (await right.boundingBox())!;
  expect(Math.abs(chatAfter.y - chatBefore.y)).toBeLessThan(2);
  expect(Math.abs(chatAfter.height - chatBefore.height)).toBeLessThan(2);
  expect(Math.abs(rightAfter.y - rightBefore.y)).toBeLessThan(2);
  expect((await preview.boundingBox())!.x).toBeGreaterThanOrEqual(rightAfter.x);
  await preview.locator("summary").filter({ hasText: /^Application summary$/ }).click();
  const footer = preview.getByRole("button", { name: "Apply changes", exact: true });
  expect((await footer.boundingBox())!.y + (await footer.boundingBox())!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  const composer = (await page.getByLabel("Customize your plan").boundingBox())!;
  expect(composer.y + composer.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await page.screenshot({ path: test.info().outputPath("preview-desktop.png") });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole("button", { name: "Review changes", exact: true }).click();
  await expect(preview).toBeVisible();
  const mobile = (await preview.boundingBox())!;
  expect(mobile.x).toBeGreaterThanOrEqual(0);
  expect(mobile.x + mobile.width).toBeLessThanOrEqual(375);
  expect(mobile.y + mobile.height).toBeLessThanOrEqual(812);
  expect((await footer.boundingBox())!.y + (await footer.boundingBox())!.height).toBeLessThanOrEqual(812);
  await page.screenshot({ path: test.info().outputPath("preview-mobile.png") });
  await preview.getByRole("button", { name: "Discard", exact: true }).click();
  await expect(preview).toHaveCount(0);
});

test("dashboard paperclip saves project attachments and retains them after a failed save", async ({ page }) => {
  test.setTimeout(90_000);
  expect((await page.request.post("/api/auth/verify-email", { data: { email: `project-files-${randomUUID()}@gmail.com`, token: "654321" } })).ok()).toBe(true);
  let failSave = true;
  await page.route(/\/api\/auth\/workspaces\/[^/]+\/briefs$/, async (route) => {
    if (route.request().method() === "POST" && failSave) {
      failSave = false;
      return route.fulfill({ status: 503, json: { message: "Temporary save failure" } });
    }
    return route.continue();
  });
  await page.route(/\/api\/auth\/workspaces\/[^/]+\/briefs\/[^/]+\/planning\/jobs(?:\/[^/]+)?$/, async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: null });
    const payload = route.request().postDataJSON();
    expect(payload.operation).toBe("analyze");
    const workspace = await (await page.request.post("/api/auth/workspaces/current")).json();
    const saved = workspace.briefs[0];
    expect(saved.questions[0].attachments[0].name).toBe("project-notes.md");
    expect(saved.questions[0].attachments[0].storagePath).toBeTruthy();
    return route.fulfill({ status: 202, json: { id: randomUUID(), status: "ready", error: null, result: { plan: { name: "Project from attachments", summary: "Plan from saved project files", pages: [], features: [], questions: [], assumptions: [], stage: "clarifying" }, reply: "Your project files are ready for planning.", changed: true } } });
  });
  await page.goto("/dashboard");
  const composer = page.locator("form").filter({ has: page.locator("#dashboard-request") });
  await expect(composer).toBeVisible({ timeout: 60_000 });
  await expect(composer.getByRole("button", { name: "Add a link" })).toHaveCount(0);
  const chooserPromise = page.waitForEvent("filechooser");
  await composer.getByRole("button", { name: "Attach files", exact: true }).click();
  const attachment = { name: "project-notes.md", mimeType: "text/markdown", buffer: Buffer.from("Build a clothing store with local delivery.") };
  await (await chooserPromise).setFiles(attachment);
  await expect(page.getByRole("list", { name: "Project attachments" })).toContainText("project-notes.md");
  await composer.getByRole("button", { name: "Remove attachment project-notes.md" }).click();
  await expect(page.getByRole("list", { name: "Project attachments" })).toHaveCount(0);
  await page.getByLabel("Attach project files").setInputFiles(attachment);
  await expect(composer.getByRole("button", { name: "Create brief", exact: true })).toBeEnabled();
  await composer.getByRole("button", { name: "Create brief", exact: true }).click();
  await expect(page.getByRole("list", { name: "Project attachments" })).toContainText("project-notes.md");
  await expect(page.getByText("Your brief could not be saved. Please try again.", { exact: true })).toBeVisible();
  await composer.getByRole("button", { name: "Create brief", exact: true }).click();
  await expect(page).toHaveURL(/\/briefs\/[^/]+\/plan/);
  await expect(page.getByRole("log", { name: "Plan conversation" })).toContainText("Your project files are ready for planning.");
  const workspace = await (await page.request.post("/api/auth/workspaces/current")).json();
  expect(workspace.briefs[0].questions.some((q: { attachments?: { name: string }[] }) => q.attachments?.some((file) => file.name === "project-notes.md"))).toBe(true);
});

test("dashboard request opens clarification chat, generates a plan, and saves approval", async ({ page }) => {
  test.setTimeout(120_000);
  expect((await page.request.post("/api/auth/verify-email", { data: { email: `planning-${randomUUID()}@gmail.com`, token: "654321" } })).ok()).toBe(true);
  const id = randomUUID();
  let revisions = 0;
  let draftId = "";
  const plan = { name: "Clothing store", summary: "Sell clothing online with card payments and local delivery.", pages: [] as { id: string; name: string; purpose: string; selected: boolean }[], features: [] as { id: string; name: string; purpose: string; selected: boolean }[], questions: [{ id: "payments", question: "Which payment methods do you need?", answer: "" }], assumptions: ["Launch in one country."], stage: "clarifying" };
  await page.route(/\/api\/auth\/workspaces\/[^/]+\/briefs\/[^/]+\/planning\/jobs(?:\/[^/]+)?$/, async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: null });
    const payload = route.request().postDataJSON();
    draftId = new URL(route.request().url()).pathname.split("/")[6]!;
    if (payload.operation === "revise") {
      revisions++;
      if (payload.instruction === "Organize the brief") {
        return route.fulfill({ status: 202, json: { id: randomUUID(), status: "ready", error: null, result: { plan: payload.plan, reply: "Proposed bulk organization.", changed: true, edits: [
          { action: "add_section", targetId: "Release two", value: "Release two" },
          { action: "add_section", targetId: "Empty table", value: "Empty table" },
          { action: "duplicate_detail", targetId: "plan-page-catalog", value: "chat-copy" },
          { action: "set_detail_name", targetId: "chat-copy", value: "Catalog expansion" },
          { action: "set_detail_section", targetId: "chat-copy", value: "Release two" },
          { action: "set_detail_priority", targetId: "chat-copy", value: "Later" },
          { action: "set_detail_milestone", targetId: "chat-copy", value: "Release 2" },
          { action: "set_detail_links", targetId: "chat-copy", value: '["https://example.com/design"]' },
          { action: "rename_section", targetId: "Features", value: "Work" },
          { action: "clear_section", targetId: "Questions", value: "" },
          { action: "remove_section", targetId: "Requirements", value: "" },
          { action: "reorder_sections", targetId: "sections", value: '["Empty table","Release two","Store pages","Project","Work","Questions"]' },
          { action: "reorder_details", targetId: "Release two", value: '["chat-copy"]' },
        ], model: "test-model" } } });
      }
      if (payload.instruction === "Remove all pages") {
        return route.fulfill({ status: 202, json: { id: randomUUID(), status: "ready", error: null, result: { plan: { ...payload.plan, pages: [] }, reply: "Removed all pages. Features and project details are preserved.", changed: true, edits: [{ action: "remove_all_pages", targetId: "pages", value: "" }], model: "test-model" } } });
      }
      if (payload.instruction.startsWith("Rename")) {
        return route.fulfill({ status: 202, json: { id: randomUUID(), status: "ready", error: null, result: { plan: { ...payload.plan, name: "North Store", pages: payload.plan.pages.map((item: { id: string }) => item.id === "catalog" ? { ...item, name: "Shop" } : item) }, reply: "Renamed the brief, section and detail, and added your custom pills and delivery detail.", changed: true, edits: [
          { action: "set_brief_title", targetId: null, value: "North Store" },
          { action: "set_detail_name", targetId: "plan-page-catalog", value: "Shop" },
          { action: "rename_section", targetId: "Pages", value: "Store pages" },
          { action: "set_category_label", targetId: "plan-page-catalog", value: "Storefront" },
          { action: "set_status_label", targetId: "plan-page-catalog", value: "Client approved" },
          { action: "set_detail_tone", targetId: "plan-page-catalog", value: "purple" },
          { action: "add_detail", targetId: "chat-delivery", value: "Delivery policy" },
          { action: "set_detail_section", targetId: "chat-delivery", value: "Requirements" },
          { action: "set_detail_notes", targetId: "chat-delivery", value: "Deliver within three working days." },
          { action: "set_status_label", targetId: "chat-delivery", value: "Needs review" },
        ], model: "test-model" } } });
      }
      expect(payload.instruction).toContain("card payments");
      return route.fulfill({ status: 202, json: { id, status: "ready", error: null, result: { plan: { ...plan, stage: "draft", questions: [{ ...plan.questions[0], answer: "Card payments and local delivery" }], pages: [{ id: "catalog", name: "Product catalog", purpose: "Browse clothing by category and size.", selected: true }], features: [{ id: "checkout", name: "Secure checkout", purpose: "Accept card payments and collect delivery details.", selected: true }] }, reply: "Your clothing store plan is ready for review.", changed: true, model: "test-model" } } });
    }
    expect(payload.operation).toBe("analyze");
    expect(payload.expectedVersion).toBeGreaterThan(0);
    return route.fulfill({ status: 202, json: { id, status: "ready", error: null, result: { plan, reply: "Which payment methods do you need? Where will you deliver?", changed: true, model: "test-model" } } });
  });
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Recent briefs" })).toBeVisible({ timeout: 60_000 });
  await page.locator("#dashboard-request").fill("Build an online clothing store");
  await page.locator("form").filter({ has: page.locator("#dashboard-request") }).getByRole("button", { name: "Create brief", exact: true }).click();
  await expect(page).toHaveURL(/\/briefs\/[^/]+\/plan/);
  const conversation = page.getByRole("log", { name: "Plan conversation" });
  await expect(conversation).toContainText("Which payment methods do you need?");
  await expect(page.getByText("AI planning is not connected yet.")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Generate plan", exact: true })).toBeEnabled();
  await expect(page.getByText("Saving…", { exact: true })).toHaveCount(0);
  await page.getByLabel("Customize your plan").fill("Use card payments and local delivery. Generate the plan.");
  await page.getByRole("button", { name: "Send plan change", exact: true }).click();
  await page.getByRole("log", { name: "Plan conversation" }).getByRole("button", { name: "Add to brief", exact: true }).click();
  await expect(page.getByRole("region", { name: "Proposed chat changes" })).toContainText("Your clothing store plan is ready for review.");
  await page.getByRole("button", { name: "Apply changes", exact: true }).click();
  await expect(conversation).toContainText("Your clothing store plan is ready for review.");
  await expect(page.getByRole("button", { name: "Approve brief", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Approve brief", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/briefs/${draftId}(?:\\?|$)`));
  await expect(page.getByRole("log", { name: "Plan conversation" })).toHaveCount(0);
  expect(revisions).toBe(1);
  expect(draftId).toBeTruthy();
  await page.reload();
  await expect(page).toHaveURL(new RegExp(`/dashboard/briefs/${draftId}(?:\\?|$)`));
  await expect(page.getByRole("log", { name: "Plan conversation" })).toHaveCount(0);
  await page.goto(`/dashboard/briefs/${draftId}/plan`);
  await expect(conversation).toContainText("Use card payments and local delivery.");
  await page.getByLabel("Customize your plan").fill("Rename the brief North Store and catalog Shop, rename Pages to Store pages, add Storefront and Client approved pills, and a Delivery policy detail in Requirements.");
  await page.getByRole("button", { name: "Send plan change", exact: true }).click();
  await page.getByRole("log", { name: "Plan conversation" }).getByRole("button", { name: "Add to brief", exact: true }).click();
  await expect(page.getByRole("region", { name: "Proposed chat changes" })).toContainText("Renamed the brief, section and detail");
  await page.getByRole("button", { name: "Apply changes", exact: true }).click();
  await expect(conversation).toContainText("Renamed the brief, section and detail");
  await expect(page.getByRole("heading", { name: "North Store", exact: true })).toBeVisible();
  const shop = page.getByRole("row").filter({ has: page.getByRole("button", { name: "Edit Shop", exact: true }) });
  await expect(shop).toContainText("Storefront");
  await expect(shop).toContainText("Client approved");
  await expect(page.getByRole("heading", { name: "Store pages", exact: true })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Delivery policy" })).toContainText("Needs review");
  await expect(page.getByRole("button", { name: "Approve brief", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Approve brief", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/briefs/${draftId}(?:\\?|$)`));
  await expect(page.getByRole("log", { name: "Plan conversation" })).toHaveCount(0);
  await page.reload();
  await expect(shop).toContainText("Storefront");
  await expect(page.getByRole("button", { name: "Edit Delivery policy", exact: true })).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Store pages", exact: true })).toBeVisible();
  await page.goto(`/dashboard/briefs/${draftId}/plan`);
  await page.getByLabel("Customize your plan").fill("Remove all pages");
  await page.getByRole("button", { name: "Send plan change", exact: true }).click();
  await page.getByRole("log", { name: "Plan conversation" }).getByRole("button", { name: "Add to brief", exact: true }).click();
  await expect(page.getByRole("region", { name: "Proposed chat changes" })).toContainText("Removed all pages.");
  await page.getByRole("button", { name: "Apply changes", exact: true }).click();
  await expect(conversation).toContainText("Removed all pages.");
  await expect(page.getByRole("heading", { name: "Store pages", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit Shop", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit Secure checkout", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve brief", exact: true })).toBeEnabled();
  await page.reload();
  await expect(page.getByRole("button", { name: "Edit Secure checkout", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit Shop", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Compare previous version", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Undo / restore previous content", exact: true })).toHaveCount(0);
  await page.getByLabel("Customize your plan").fill("Undo");
  await page.getByRole("button", { name: "Send plan change", exact: true }).click();
  await expect(page.getByRole("button", { name: "Edit Shop", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Edit Shop", exact: true })).toBeVisible();
  await page.getByLabel("Customize your plan").fill("Organize the brief");
  await page.getByRole("button", { name: "Send plan change", exact: true }).click();
  await page.getByRole("log", { name: "Plan conversation" }).getByRole("button", { name: "Add to brief", exact: true }).click();
  await expect(page.getByRole("region", { name: "Proposed chat changes" })).toContainText("Proposed bulk organization.");
  await expect(page.getByRole("heading", { name: "Empty table", exact: true })).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath("change-preview.png") });
  await page.getByRole("region", { name: "Proposed chat changes" }).getByRole("button", { name: "Discard", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Empty table", exact: true })).toHaveCount(0);
  await page.getByLabel("Customize your plan").fill("Organize the brief");
  await page.getByRole("button", { name: "Send plan change", exact: true }).click();
  await page.getByRole("log", { name: "Plan conversation" }).getByRole("button", { name: "Add to brief", exact: true }).click();
  await page.getByRole("button", { name: "Apply changes", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Empty table", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Requirements", exact: true })).toHaveCount(0);
  const expanded = page.getByRole("row").filter({ hasText: "Catalog expansion" });
  await expect(expanded).toContainText("Later");
  await expect(expanded).toContainText("Release 2");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Empty table", exact: true })).toBeVisible();
  await expect(expanded).toContainText("Later");
  await page.getByRole("button", { name: "Edit Catalog expansion", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Catalog expansion", exact: true })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "https://example.com/design", exact: true })).toBeVisible();
});

test("queued generation survives reload without another draft", async ({ page }) => {
  expect((await page.request.post("/api/auth/verify-email", { data: { email: `queued-${randomUUID()}@gmail.com`, token: "654321" } })).ok()).toBe(true);
  const jobId = randomUUID();
  let complete = false;
  const result = { plan: { name: "A clothing shop", summary: "Sell clothing online", pages: [], features: [], questions: [{ id: "delivery", question: "Where will you deliver?", answer: "" }], assumptions: [], stage: "clarifying" }, reply: "Where will you deliver?", changed: true, model: "test-model" };
  await page.route(/\/api\/auth\/workspaces\/[^/]+\/briefs\/[^/]+\/planning\/jobs(?:\/[^/]+)?$/, (route) => route.fulfill({ status: route.request().method() === "POST" ? 202 : 200, json: { id: jobId, status: complete ? "ready" : "running", result: complete ? result : null, error: null } }));
  await page.goto("/dashboard");
  await expect(page.locator("#dashboard-request")).toBeVisible({ timeout: 60_000 });
  await page.locator("#dashboard-request").fill("I want to sell clothes online");
  await page.locator("form").filter({ has: page.locator("#dashboard-request") }).getByRole("button", { name: "Create brief", exact: true }).click();
  await expect(page.getByRole("button", { name: "Cancel generation", exact: true })).toBeVisible();
  const url = page.url();
  complete = true;
  await page.reload();
  await expect(page.getByRole("log", { name: "Plan conversation" })).toContainText("Where will you deliver?");
  expect(page.url()).toBe(url);
  const response = await page.request.post("/api/auth/workspaces/current");
  const workspace = await response.json();
  expect(workspace.briefs.filter((brief: { request: string }) => brief.request === "I want to sell clothes online")).toHaveLength(1);
});


test("chat composer saves reference files, removes pending files, and stays compact", async ({ page }) => {
  test.setTimeout(90_000);
  expect((await page.request.post("/api/auth/verify-email", { data: { email: `attachments-${randomUUID()}@gmail.com`, token: "654321" } })).ok()).toBe(true);
  let instruction = "";
  const plan = { name: "Attachment chat", summary: "A simple store", pages: [], features: [], questions: [], assumptions: [], stage: "draft" };
  await page.route(/\/api\/auth\/workspaces\/[^/]+\/briefs\/[^/]+\/planning\/jobs(?:\/[^/]+)?$/, async (route) => {
    const payload = route.request().method() === "POST" ? route.request().postDataJSON() : {};
    if (payload.operation === "revise") instruction = payload.instruction;
    await route.fulfill({ status: payload.operation ? 202 : 200, json: { id: randomUUID(), status: "ready", error: null, result: { plan, reply: instruction ? "Applied the attached requirements." : "Ready for changes.", changed: true, model: "test-model" } } });
  });
  await page.goto("/dashboard");
  await expect(page.locator("#dashboard-request")).toBeVisible({ timeout: 60_000 });
  await page.locator("#dashboard-request").fill("Create a simple store");
  await page.locator("form").filter({ has: page.locator("#dashboard-request") }).getByRole("button", { name: "Create brief", exact: true }).click();
  const input = page.getByLabel("Customize your plan");
  await expect(input).toBeEnabled();
  await input.focus();
  expect(await input.evaluate((element) => getComputedStyle(element).outlineStyle)).toBe("none");
  expect((await input.boundingBox())!.height).toBeLessThan(80);
  const attachment = { name: "requirements.md", mimeType: "text/markdown", buffer: Buffer.from("Support local delivery and card payments.") };
  await page.getByLabel("Attach reference files").setInputFiles(attachment);
  await expect(page.getByRole("list", { name: "Attached files" })).toContainText("requirements.md");
  await page.getByRole("button", { name: "Remove attachment requirements.md" }).click();
  await expect(page.getByRole("list", { name: "Attached files" })).toHaveCount(0);
  await page.getByLabel("Attach reference files").setInputFiles({ name: "unsupported.exe", mimeType: "application/octet-stream", buffer: Buffer.from("image") });
  await expect(page.getByRole("complementary", { name: "Plan customization" }).getByRole("alert")).toContainText("Choose PDF, DOCX, TXT, Markdown, CSV, JSON, image or audio files.");
  await page.getByLabel("Attach reference files").setInputFiles(attachment);
  await expect(page.getByRole("button", { name: "Send plan change" })).toBeEnabled();
  await page.screenshot({ path: test.info().outputPath("chat-composer.png") });
  await page.getByRole("button", { name: "Send plan change" }).click();
  await expect(page.getByRole("log", { name: "Plan conversation" })).toContainText("Applied the attached requirements.");
  expect(instruction).toContain("requirements.md");
  const snapshot = await (await page.request.post("/api/auth/workspaces/current")).json();
  const files = snapshot.briefs.flatMap((brief: { questions?: { attachments?: { name: string; storagePath: string }[] }[] }) => brief.questions?.flatMap((question) => question.attachments ?? []) ?? []);
  expect(files.some((file: { name: string; storagePath: string }) => file.name === "requirements.md" && file.storagePath)).toBe(true);
  await expect(page.getByRole("list", { name: "Attached files" })).toHaveCount(0);
  await page.setViewportSize({ width: 375, height: 812 });
  const bounds = (await input.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(375);
});
