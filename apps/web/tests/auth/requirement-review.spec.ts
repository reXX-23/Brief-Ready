import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("request review preserves evidence and supports checklist edits, client questions and copying", async ({ page, context }) => {
  test.setTimeout(120_000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  expect((await page.request.post("/api/auth/verify-email", { data: { email: `workspace-review-${randomUUID()}@gmail.com`, token: "654321" } })).ok()).toBe(true);
  const workspace = await (await page.request.post("/api/auth/workspaces/current")).json();
  const id = randomUUID();
  const original = "Build a modern website quickly with a contact form.";
  const requirements = [
    { id: "contact", label: "Contact form", detail: "Provide a contact form", kind: "feature", status: "confirmed", quote: "contact form", source: "request", question: "", priority: 1 },
    { id: "style", label: "Visual style", detail: "To be confirmed", kind: "other", status: "unclear", quote: "modern", source: "request", question: "Which references define modern?", priority: 3 },
    { id: "deadline", label: "Deadline", detail: "To be confirmed", kind: "deadline", status: "unclear", quote: "quickly", source: "request", question: "What is the exact delivery date?", priority: 1 },
    { id: "content", label: "Content owner", detail: "To be confirmed", kind: "content", status: "missing", quote: "", source: "request", question: "Who supplies the content?", priority: 2 },
  ];
  const plan = { name: "Website review", summary: "Provide a contact form", requirements, pages: [], features: [], questions: [], assumptions: [], stage: "draft" };
  expect((await page.request.post(`/api/auth/workspaces/${workspace.id}/briefs`, { data: { id, title: "Website review", request: original, category: "Website", createdAt: new Date().toISOString(), questions: [], answers: {}, planning: { status: "generating", messages: [{ id: randomUUID(), role: "user", text: original }] } } })).ok()).toBe(true);
  await page.route(/\/api\/auth\/workspaces\/[^/]+\/briefs\/[^/]+\/planning\/jobs(?:\/[^/]+)?$/, async (route) => route.fulfill({ status: route.request().method() === "POST" ? 202 : 200, json: route.request().method() === "POST" ? { id: randomUUID(), status: "ready", error: null, result: { plan, reply: "Review confirmed scope and ask the client about open decisions.", changed: true } } : null }));
  await page.goto(`/dashboard/briefs/${id}/plan`);
  const review = page.getByRole("region", { name: "Project request review", exact: true });
  await expect(review.getByText(original, { exact: true })).toBeVisible();
  await expect(page.getByRole("blockquote").filter({ hasText: /^modern$/ })).toBeVisible();
  await expect(page.getByText("Not stated in the request.", { exact: true })).toBeVisible();
  const checklist = review.getByRole("region", { name: "Deliverables checklist" });
  await expect(checklist.getByRole("checkbox")).toHaveCount(1);
  await checklist.getByRole("checkbox", { name: "Complete Contact form", exact: true }).check();
  await expect(checklist.getByRole("checkbox", { name: "Complete Contact form", exact: true })).toBeEnabled();
  await page.reload();
  await expect(checklist.getByRole("checkbox", { name: "Complete Contact form", exact: true })).toBeChecked();
  await review.getByRole("button", { name: "Copy questions", exact: true }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("1. What is the exact delivery date?");
  await page.getByRole("button", { name: "Copy brief", exact: true }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("## Confirmed scope");
  expect(copied).toContain("Source quote: modern");
  expect(copied).toContain("Content owner: To be confirmed");
  expect(copied).not.toContain("Checkout");
  await expect(checklist.getByLabel("Edit Contact form", { exact: true })).toHaveCount(0);
  await checklist.getByRole("button", { name: "Rename Contact form", exact: true }).click();
  await checklist.getByLabel("Edit Contact form", { exact: true }).fill("Contact form with file upload");
  await checklist.getByRole("button", { name: "Save name", exact: true }).click();
  await expect(checklist.getByRole("checkbox", { name: "Complete Contact form with file upload", exact: true })).toBeDisabled();
  await expect(checklist.getByRole("checkbox", { name: "Complete Contact form with file upload", exact: true })).not.toBeChecked();
  await checklist.getByLabel("Add a deliverable", { exact: true }).fill("FAQ page");
  await checklist.getByRole("button", { name: "Add to checklist", exact: true }).click();
  await expect(checklist.getByRole("checkbox", { name: "Complete FAQ page", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Change status for FAQ page", exact: true }).click();
  await page.getByRole("menuitemradio", { name: "Confirmed", exact: true }).click();
  await expect(checklist.getByRole("checkbox", { name: "Complete FAQ page", exact: true })).toBeEnabled();
  await checklist.getByRole("button", { name: "Move FAQ page up", exact: true }).click();
  await expect(checklist.getByRole("checkbox").first()).toHaveAccessibleName("Complete FAQ page");
  await checklist.getByRole("button", { name: "Remove Contact form with file upload from checklist", exact: true }).click();
  await page.reload();
  await expect(checklist.getByRole("checkbox")).toHaveCount(1);
  await expect(page.getByText("Confirmed by user", { exact: true })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("review-desktop.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Plan & templates", exact: true }).click();
  await expect(review).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: test.info().outputPath("review-mobile.png") });
});
