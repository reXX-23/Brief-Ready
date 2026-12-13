import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

async function login(page: Page) {
  const response = await page.request.post("/api/auth/verify-email", {
    data: { email: `plans-free-plan-${randomUUID()}@gmail.com`, token: "654321" },
  });
  expect(response.ok()).toBe(true);
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Recent briefs", exact: true })).toBeVisible();
}

for (const width of [1280, 900, 375]) {
  test(`plan comparison explains all four offers at width ${width}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await login(page);
    await page.getByRole("button", { name: "Workspace menu", exact: true }).focus();
    await page.keyboard.press("Enter");
    await page.getByRole("menuitem", { name: "Plans", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Pick a plan. Keep your ideas moving.", exact: true });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("article")).toHaveCount(4);
    const free = dialog.getByRole("article", { name: "Free plan", exact: true });
    const premium = dialog.getByRole("article", { name: "Premium plan", exact: true });
    await expect(free).toContainText("Very limited AI usage (approx. 2–3 prompts)");
    await expect(free).toContainText("1 template");
    await expect(free).toContainText("Manual and MCP editing");
    await expect(free).toContainText("5 briefs");
    await expect(free).toContainText("Brief preview");
    await expect(free).toContainText("Export unavailable");
    await expect(premium).toContainText("20 briefs");
    await expect(free).toContainText("No file access");
    await expect(free).toContainText("₹0");
    await expect(free.getByRole("heading", { name: "Free", exact: true })).toHaveCSS("font-weight", "600");
    expect(await free.getByRole("heading", { name: "Free", exact: true }).evaluate((element) => {
      const style = getComputedStyle(element);
      return Array.from(document.fonts).some((font) => style.fontFamily.includes(font.family.replaceAll('"', "")) && font.weight === "600" && font.status === "loaded");
    })).toBe(true);
    await expect(free.getByRole("button", { name: "You’re on Free", exact: true })).toBeDisabled();
    await expect(premium).toContainText("Coming soon");
    await expect(premium).toContainText("Pricing will be announced at launch");
    await expect(premium.getByRole("button", { name: "Premium is coming soon", exact: true })).toBeDisabled();
    for (const [name, price] of [["Pro", "₹599"], ["Team", "₹1,999"]]) {
      const plan = dialog.getByRole("article", { name: `${name} plan`, exact: true });
      await expect(plan).toContainText("Planned highlights:");
      await expect(plan).toContainText(price!);
      await expect(plan.getByRole("button", { name: `${name} is coming soon`, exact: true })).toBeDisabled();
    }
    const bounds = (await dialog.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
    expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    if (width === 1280) {
      await dialog.screenshot({ path: testInfo.outputPath("plan-comparison.png") });
      await page.keyboard.press("Escape");
    } else {
      const lastPlan = dialog.getByRole("article", { name: "Team plan", exact: true });
      await lastPlan.getByRole("button").scrollIntoViewIfNeeded();
      await expect(lastPlan.getByRole("button")).toBeVisible();
      await dialog.getByRole("button", { name: "Close dialog", exact: true }).click();
    }
    await expect(dialog).toHaveCount(0);
  });
}

test("workspace settings opens the same plan comparison", async ({ page }) => {
  await login(page);
  await page.goto("/settings");
  await page.getByRole("button", { name: "View plans", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("article", { name: "Free plan", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close dialog", exact: true }).click();
  await expect(page.getByLabel("Workspace name", { exact: true })).toBeVisible();
});
