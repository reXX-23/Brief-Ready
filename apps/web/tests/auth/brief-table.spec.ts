import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("Briefs columns and rows resize from their borders without opening briefs", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  expect((await page.request.post("/api/auth/verify-email", { data: {
    email: `workspace-resize-${randomUUID()}@gmail.com`, token: "654321",
  } })).ok()).toBe(true);
  const workspace = await (await page.request.post("/api/auth/workspaces/current", { data: {} })).json();
  for (const title of ["Resizable library brief", "Another library brief"]) {
    expect((await page.request.post(`/api/auth/workspaces/${workspace.id}/briefs`, { data: {
      id: randomUUID(), title, category: "Website", request: "", questions: [], answers: {}, createdAt: new Date().toISOString(),
    } })).status()).toBe(201);
  }
  await page.goto("/dashboard/briefs");
  const table = page.getByRole("table");
  const header = table.locator("thead th").first();
  const row = table.getByRole("row").filter({ has: page.getByRole("link", { name: "Open Resizable library brief", exact: true }) });
  await expect(row).toBeVisible();
  const tableWidth = (await table.boundingBox())!.width;
  const initialWidth = (await header.boundingBox())!.width;
  const column = table.getByRole("separator", { name: "Resize Brief column", exact: true });
  const columnBounds = (await column.boundingBox())!;
  await page.mouse.move(columnBounds.x + columnBounds.width / 2, columnBounds.y + columnBounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(columnBounds.x + columnBounds.width / 2 + 24, columnBounds.y + columnBounds.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await header.boundingBox())!.width).toBeCloseTo(initialWidth + 24, 0);
  expect((await table.boundingBox())!.width).toBeCloseTo(tableWidth, 0);
  await column.focus();
  await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => (await header.boundingBox())!.width).toBeCloseTo(initialWidth + 16, 0);
  await page.keyboard.press("Home");
  await expect.poll(async () => (await header.boundingBox())!.width).toBeCloseTo(initialWidth, 0);

  const bodyColumn = row.locator('[data-resize-axis="column"]').first();
  const bodyBounds = (await bodyColumn.boundingBox())!;
  await page.mouse.move(bodyBounds.x + bodyBounds.width / 2, bodyBounds.y + bodyBounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bodyBounds.x + bodyBounds.width / 2 - 24, bodyBounds.y + bodyBounds.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await header.boundingBox())!.width).toBeCloseTo(initialWidth - 24, 0);
  await column.dblclick();
  await expect.poll(async () => (await header.boundingBox())!.width).toBeCloseTo(initialWidth, 0);

  const rowHandle = row.getByRole("separator", { name: "Resize row for Resizable library brief", exact: true });
  const initialHeight = (await row.boundingBox())!.height;
  const otherRow = table.getByRole("row").filter({ has: page.getByRole("link", { name: "Open Another library brief", exact: true }) });
  const otherHeight = (await otherRow.boundingBox())!.height;
  const edge = row.locator('[data-resize-axis="row"]').last();
  const edgeBounds = (await edge.boundingBox())!;
  await page.mouse.move(edgeBounds.x + edgeBounds.width / 2, edgeBounds.y + edgeBounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(edgeBounds.x + edgeBounds.width / 2, edgeBounds.y + edgeBounds.height / 2 + 48, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await row.boundingBox())!.height).toBeCloseTo(initialHeight + 48, 0);
  expect((await otherRow.boundingBox())!.height).toBeCloseTo(otherHeight, 0);
  await rowHandle.focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(async () => (await row.boundingBox())!.height).toBeCloseTo(initialHeight + 56, 0);
  await page.keyboard.press("Home");
  await expect.poll(async () => (await row.boundingBox())!.height).toBeCloseTo(initialHeight, 0);
  await expect(page).toHaveURL(/\/dashboard\/briefs$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await row.getByRole("button", { name: "Modify Resizable library brief", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "Rename", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 375, height: 812 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
