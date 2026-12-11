import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

test.setTimeout(120_000);

test("share action is black and rounded above the title with an actual member count", async ({ page }, testInfo) => {
  expect((await page.request.post("/api/auth/verify-email", { data: { email: `owner-${randomUUID()}@gmail.com`, token: "654321" } })).ok()).toBe(true);
  const workspace = (await (await page.request.post("/api/auth/workspaces/current")).json()).id;
  const id = randomUUID();
  expect((await page.request.post(`/api/auth/workspaces/${workspace}/briefs`, { data: { id, title: "Share controls", request: "", category: "Website", questions: [], answers: {}, createdAt: "2026-12-12T00:00:00Z" } })).ok()).toBe(true);
  await page.goto(`/dashboard/briefs/${id}`);
  const share = page.getByRole("button", { name: "Share brief", exact: true });
  await expect(share).toBeVisible({ timeout: 60_000 });
  const style = await share.evaluate((element) => ({ background: getComputedStyle(element).backgroundColor, radius: getComputedStyle(element).borderRadius }));
  expect(style.background).toBe("rgb(23, 23, 23)");
  expect(parseFloat(style.radius)).toBeGreaterThan(20);
  expect((await share.boundingBox())!.y).toBeLessThan((await page.getByRole("heading", { name: "Share controls", exact: true }).boundingBox())!.y);
  const members = page.getByRole("button", { name: "View members for Share controls", exact: true });
  await expect(members).toContainText("1");
  await page.screenshot({ path: testInfo.outputPath("share-and-members.png"), fullPage: true });
  await members.click();
  const dialog = page.getByRole("dialog", { name: "People with access", exact: true });
  await expect(dialog).toContainText("1 member");
  await expect(dialog).toContainText("Owner");
  await expect(dialog.getByRole("complementary", { name: "Brief activity", exact: true })).toContainText("created the brief");
  await dialog.getByRole("button", { name: "Invite member", exact: true }).click();
  const shareDialog = page.getByRole("dialog", { name: "Share this brief", exact: true });
  await expect(shareDialog).toBeVisible();
  await expect(shareDialog.getByLabel("Invitation method")).toHaveValue("link");
  await shareDialog.getByRole("button", { name: "Close dialog", exact: true }).click();
  await expect(dialog).toBeVisible();
  await dialog.locator("summary").filter({ hasText: "Contributor names" }).click();
  await dialog.getByLabel("Contributor names", { exact: true }).fill("Alex\nSam");
  await dialog.getByRole("button", { name: "Save contributors", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(members).toContainText("1");
});

test("workspace owners can create and revoke a single-use invitation code", async ({ page }) => {
  expect((await page.request.post("/api/auth/verify-email", { data: { email: `invite-${randomUUID()}@gmail.com`, token: "654321" } })).ok()).toBe(true);
  let created = false;
  let revoked = false;
  const id = randomUUID();
  const invitation = { id, brief_id: null, scope: "workspace", role: "viewer", email: null, method: "code", expires_at: "2099-01-01T00:00:00Z", accepted_at: null, revoked_at: null };
  await page.route("**/api/auth/sharing/invitations**", async (route) => {
    const request = route.request();
    if (request.method() === "GET") return route.fulfill({ json: created ? [{ ...invitation, revoked_at: revoked ? "2026-12-12T00:00:00Z" : null }] : [] });
    if (request.method() === "DELETE") { revoked = true; return route.fulfill({ status: 204 }); }
    const input = request.postDataJSON();
    expect(input.scope).toBe("workspace");
    expect(input.method).toBe("code");
    expect(input.briefId).toBeUndefined();
    created = true;
    return route.fulfill({ status: 201, json: { invitation, code: "K7MX-P9TR-W4QN-Z8BC", link: null } });
  });
  await page.goto("/settings/members");
  await page.getByRole("button", { name: "Invite members", exact: true }).click({ timeout: 60_000 });
  await expect(page.getByLabel("Invitation method")).toHaveValue("link");
  await expect(page.getByRole("option", { name: "Send email", exact: true })).toHaveCount(0);
  await expect(page.getByRole("dialog").locator('input[type="email"]')).toHaveCount(0);
  await page.getByLabel("Invitation method").selectOption("code");
  await page.getByRole("button", { name: "Create invitation", exact: true }).click();
  await expect(page.getByLabel("Invitation code", { exact: true })).toHaveValue("K7MX-P9TR-W4QN-Z8BC");
  await expect(page.getByRole("dialog")).toContainText("Any signed-in person");
  await page.getByRole("button", { name: "Revoke", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("Revoked");
  expect(revoked).toBe(true);
});

for (const kind of ["link", "code"] as const) {
test(`accepted brief ${kind} joins the same list and opens regular read-only details`, async ({ page }, testInfo) => {
  expect((await page.request.post("/api/auth/verify-email", { data: { email: `guest-${randomUUID()}@gmail.com`, token: "654321" } })).ok()).toBe(true);
  const id = randomUUID(), workspace = randomUUID();
  const personal = await page.request.post("/api/auth/workspaces/current");
  expect(personal.ok()).toBe(true);
  const personalId = (await personal.json()).id;
  expect((await page.request.post(`/api/auth/workspaces/${personalId}/briefs`, { data: {
    id: randomUUID(), title: "My private brief", request: "", category: "Website", questions: [], answers: {}, createdAt: "2026-12-12T00:00:00Z",
  } })).ok()).toBe(true);
  const secret = kind === "link" ? "a-long-random-invitation-token-for-test-only" : "K7MX-P9TR-W4QN-Z8BC";
  let accepted = false;
  let attempts = 0, workspaceLoads = 0;
  await page.route("**/api/auth/workspaces**", (route) => {
    if (!route.request().url().includes(workspace)) return route.continue();
    workspaceLoads++; return route.fulfill({ status: 403, json: { message: "No workspace access" } });
  });
  await page.route("**/api/auth/sharing/shared-briefs?guest_only=true", (route) => route.fulfill({ json: accepted ? [{
    id, title: "Client brief only", category: "Website", role: "viewer", createdAt: "2026-12-12T00:00:00Z", updatedAt: "2026-12-12T00:00:00Z", detailCount: 1, answeredCount: 1,
  }] : [] }));
  await page.route("**/api/auth/sharing/invitations/accept", (route) => {
    attempts++;
    expect(route.request().postDataJSON()).toEqual({ secret, method: kind });
    if (attempts > 1) accepted = true;
    return route.fulfill(attempts === 1
      ? { status: 400, json: { message: "Invitation is expired or already used." } }
      : { json: { scope: "brief", workspaceId: workspace, briefId: id } });
  });
  await page.route(`**/api/auth/sharing/shared-briefs/${id}`, (route) => route.fulfill({ json: {
    canEdit: false, document: { id, title: "Client brief only", request: "Client context", category: "Website", createdAt: "2026-12-12T00:00:00Z", version: 1,
      questions: [{ id: "q1", label: "Audience", section: "Goals", hint: "", attachments: [{ id: "image1", kind: "image", name: "shared-reference.png", mimeType: "image/png", dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZfoAAAAASUVORK5CYII=" }] }], answers: { q1: "Only this content" } },
  } }));
  await page.route(`**/api/auth/sharing/shared-briefs/${id}/members`, (route) => route.fulfill({ json: { count: 2, workspaceId: workspace, canInvite: false, isOwner: false, canLeaveBrief: true, canLeaveWorkspace: false, members: [
    { userId: randomUUID(), name: "Project Owner", role: "owner", scope: "workspace" },
    { userId: randomUUID(), name: "Invited Client", role: "viewer", scope: "brief" },
  ] } }));
  await page.route(`**/api/auth/sharing/shared-briefs/${id}/activity`, (route) => route.fulfill({ json: [
    { id: "v1", action: "created", actor: "Project Owner", createdAt: "2026-12-12T00:00:00Z" },
    { id: "join", action: "joined", actor: "Invited Client", createdAt: "2026-12-12T01:00:00Z" },
  ] }));
  if (kind === "link") await page.goto(`/invitations#token=${secret}`);
  else {
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Workspace menu", exact: true }).click();
    await page.getByRole("menuitem", { name: "Join with link or code", exact: true }).click();
    await page.getByLabel("Invitation link or code").fill(secret);
  }
  await expect(page.getByRole("button", { name: "Accept invitation", exact: true })).toBeVisible({ timeout: 60_000 });
  expect(attempts).toBe(0);
  await page.getByRole("button", { name: "Accept invitation", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("expired or already used");
  if (kind === "link") expect(page.url()).toContain(`#token=${secret}`);
  else await expect(page.getByLabel("Invitation link or code")).toHaveValue(secret);
  await page.getByRole("button", { name: "Accept invitation", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Briefs", exact: true })).toBeVisible({ timeout: 60_000 });
  const shared = page.getByRole("region", { name: "Your briefs", exact: true });
  await expect(shared.getByRole("link", { name: "Open Client brief only", exact: true })).toBeVisible();
  const table = shared.getByRole("table");
  await expect(table).toHaveCount(1);
  await expect(table.getByRole("link", { name: "Open My private brief", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Shared with you", exact: true })).toHaveCount(0);
  await expect(shared.getByRole("table").getByText("Viewer", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Create your first brief", exact: true })).toHaveCount(0);
  await page.reload();
  await expect(shared.getByRole("link", { name: "Open Client brief only", exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("navigation", { name: "Your workspace", exact: true })).toContainText("2");
  const guestRow = table.getByRole("row").filter({ has: page.getByRole("link", { name: "Open Client brief only", exact: true }) });
  await expect(guestRow.getByRole("button", { name: "Modify Client brief only", exact: true })).toBeVisible();
  await guestRow.getByRole("button", { name: "Modify Client brief only", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "Leave brief", exact: true })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Delete", exact: true })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(table.getByRole("button", { name: "Modify My private brief", exact: true })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search briefs", exact: true }).fill("No matching project");
  await expect(shared).toContainText("No briefs found");
  await page.getByRole("searchbox", { name: "Search briefs", exact: true }).fill("Client brief");
  await page.getByRole("button", { name: "Grid view", exact: true }).click();
  await expect(shared.getByRole("button", { name: "Open Client brief only", exact: true })).toBeVisible();
  await shared.getByRole("button", { name: "Open Client brief only", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Client brief only", exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(page).toHaveURL(new RegExp(`/dashboard/briefs/${id}(?:\\?.*)?$`));
  await expect(page.getByRole("complementary", { name: "Workspace navigation", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Brief details", exact: true })).toBeVisible();
  const membersButton = page.getByRole("button", { name: "View members for Client brief only", exact: true });
  await expect(membersButton).toContainText("2");
  await membersButton.click();
  const roster = page.getByRole("dialog", { name: "People with access", exact: true });
  await expect(roster).toContainText("2 members");
  await expect(roster).toContainText("Project Owner");
  await expect(roster).toContainText("Invited Client");
  await expect(roster).toContainText("Viewer");
  await expect(roster.getByRole("complementary", { name: "Brief activity", exact: true })).toContainText("joined the brief");
  await expect(roster.getByRole("button", { name: "Invite member", exact: true })).toHaveCount(0);
  await expect(roster.locator("input, textarea, select")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("shared-brief-members.png"), fullPage: true });
  await roster.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByRole("button", { name: /Edit brief|Add to brief|Save changes|Change status|Change category/ })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("shared-brief-details.png"), fullPage: true });
  await page.getByRole("button", { name: "View notes for Audience", exact: true }).click();
  const detailDialog = page.getByRole("dialog", { name: "Audience", exact: true });
  await expect(detailDialog).toContainText("Only this content");
  await expect(detailDialog.getByRole("img", { name: "shared-reference.png", exact: true })).toBeVisible();
  await expect(detailDialog.locator("input, textarea, select")).toHaveCount(0);
  await expect(detailDialog.getByRole("button", { name: /Save|Delete|Add/ })).toHaveCount(0);
  await detailDialog.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(page.getByRole("article", { name: "Brief preview", exact: true })).toContainText("Only this content");
  await expect(page.getByRole("link", { name: "Edit brief", exact: true })).toHaveCount(0);
  expect(workspaceLoads).toBe(0);
});
}

for (const blank of [false, true]) {
  test(`shared viewer preserves ${blank ? "intentionally blank" : "default-question"} details`, async ({ page }) => {
    expect((await page.request.post("/api/auth/verify-email", { data: { email: `read-${randomUUID()}@gmail.com`, token: "654321" } })).ok()).toBe(true);
    const id = randomUUID();
    await page.route(`**/api/auth/sharing/shared-briefs/${id}`, (route) => route.fulfill({ json: { canEdit: false, document: {
      id, title: "Shared default brief", request: "Saved project background", category: "Website", createdAt: "2026-12-12T00:00:00Z", version: 1,
      answers: blank ? {} : { overview: "Saved default overview", audience: "Saved default audience" }, ...(blank ? { questions: [] } : {}),
    } } }));
    await page.goto(`/shared-briefs/${id}`);
    await expect(page).toHaveURL(new RegExp(`/dashboard/briefs/${id}$`));
    await expect(page.getByRole("heading", { name: "Shared default brief", exact: true })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("Saved project background", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Add to brief|Edit project|Save changes/ })).toHaveCount(0);
    if (blank) {
      await expect(page.getByText("No details have been added to this brief yet.", { exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "View Audience", exact: true })).toHaveCount(0);
    } else {
      await page.getByRole("button", { name: "View notes for Audience", exact: true }).click();
      await expect(page.getByRole("dialog", { name: "Audience", exact: true })).toContainText("Saved default audience");
    }
  });
}

test("shared Modify confirms leaving, retains access on failure, and removes the brief on success", async ({ page }) => {
  expect((await page.request.post("/api/auth/verify-email", { data: { email: `leave-${randomUUID()}@gmail.com`, token: "654321" } })).ok()).toBe(true);
  const id = randomUUID(), workspaceId = randomUUID();
  let active = true, attempts = 0;
  await page.route("**/api/auth/sharing/shared-briefs?guest_only=true", (route) => route.fulfill({ json: active ? [{ id, title: "Leaving client brief", category: "Website", role: "editor", detailCount: 0, answeredCount: 0, createdAt: "2026-12-12T00:00:00Z", updatedAt: "2026-12-12T00:00:00Z" }] : [] }));
  await page.route(`**/api/auth/sharing/shared-briefs/${id}/members`, (route) => route.fulfill({ json: { count: 2, members: [], canLeaveBrief: true } }));
  await page.route(`**/api/auth/sharing/shared-briefs/${id}/leave`, (route) => {
    attempts++;
    expect(route.request().postDataJSON()).toEqual({ scope: "brief" });
    if (attempts === 1) return route.fulfill({ status: 503, json: { message: "Could not leave. Try again." } });
    active = false;
    return route.fulfill({ json: { scope: "brief", workspaceId } });
  });
  await page.goto("/dashboard/briefs");
  const modify = page.getByRole("button", { name: "Modify Leaving client brief", exact: true });
  await expect(modify).toBeVisible({ timeout: 60_000 });
  expect(await modify.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgb(23, 23, 23)");
  await modify.click();
  await page.getByRole("menuitem", { name: "Leave brief", exact: true }).click();
  const confirmation = page.getByRole("dialog", { name: "Leave this brief?", exact: true });
  await confirmation.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(attempts).toBe(0);
  await expect(modify).toBeVisible();
  await modify.click();
  await page.getByRole("menuitem", { name: "Leave brief", exact: true }).click();
  await confirmation.getByRole("button", { name: "Leave brief", exact: true }).click();
  await expect(confirmation.getByRole("alert")).toContainText("Could not leave");
  await expect(page.getByRole("link", { name: "Open Leaving client brief", exact: true })).toBeVisible();
  await confirmation.getByRole("button", { name: "Leave brief", exact: true }).click();
  await expect(confirmation).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Open Leaving client brief", exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Briefs", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open Leaving client brief", exact: true })).toHaveCount(0);
});

for (const kind of ["link", "code"] as const) {
  test(`join modal accepts a pasted ${kind} and preserves input after failure`, async ({ page }) => {
    expect((await page.request.post("/api/auth/verify-email", { data: { email: `join-${randomUUID()}@gmail.com`, token: "654321" } })).ok()).toBe(true);
    let calls = 0;
    const secret = kind === "link" ? "another-unique-random-test-token-value" : "K7MX-P9TR-W4QN-Z8BC";
    const input = kind === "link" ? `https://briefready.example/invitations#token=${secret}` : secret;
    await page.route("**/api/auth/sharing/invitations/accept", (route) => {
      calls++;
      expect(route.request().postDataJSON()).toEqual({ secret, method: kind });
      return route.fulfill({ status: 400, json: { message: "Invitation has expired." } });
    });
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Recent briefs" })).toBeVisible({ timeout: 60_000 });
    const originalUrl = page.url();
    await page.getByRole("button", { name: "Workspace menu", exact: true }).click();
    await page.getByRole("menuitem", { name: "Join with link or code", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Join with link or code", exact: true });
    await expect(dialog).toBeVisible();
    expect(page.url()).toBe(originalUrl);
    await dialog.getByLabel("Invitation link or code").fill(input);
    await dialog.getByRole("button", { name: "Accept invitation", exact: true }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Invitation has expired.");
    await expect(dialog.getByLabel("Invitation link or code")).toHaveValue(input);
    expect(calls).toBe(1);
    expect(page.url()).toBe(originalUrl);
    await dialog.getByRole("button", { name: "Close dialog", exact: true }).click();
    await expect(dialog).toHaveCount(0);
  });
}
