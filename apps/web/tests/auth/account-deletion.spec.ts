import { test, expect, type BrowserContext } from "@playwright/test";
import { randomUUID } from "node:crypto";

async function signIn(context: BrowserContext, prefix = "delete-account") {
  const email = `${prefix}-${randomUUID()}@gmail.com`;
  const result = await context.request.post("/api/auth/verify-email", {
    data: { email, token: "654321" },
  });
  expect(result.status()).toBe(200);
  const user = (await result.json()).user;
  expect((await context.request.post("/api/auth/complete-setup", {
    data: { name: "Deletion tester", dob: "1997-03-01", role: "Developer", workspace: "Delete test" },
  })).status()).toBe(200);
  return { email, user };
}

test("settings requires typed confirmation, cancellation keeps the account, deletion signs out", async ({ page, context }) => {
  test.setTimeout(90_000);
  const { email, user } = await signIn(context);
  await page.goto("/settings");
  await page.getByRole("button", { name: "Delete account", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Delete your account?" });
  const submit = dialog.getByRole("button", { name: "Permanently delete account", exact: true });
  await expect(submit).toBeDisabled();
  await dialog.getByLabel("Type DELETE to confirm").fill("delete");
  await expect(submit).toBeDisabled();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  expect((await context.request.get("/api/auth/me")).status()).toBe(200);
  await page.getByRole("button", { name: "Delete account", exact: true }).click();
  await dialog.getByLabel("Type DELETE to confirm").fill("DELETE");
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page).toHaveURL(/\/welcome$/);
  expect((await context.request.get("/api/auth/me")).status()).toBe(401);
  expect((await context.cookies()).filter((cookie) =>
    ["briefready-access", "briefready-refresh"].includes(cookie.name))).toHaveLength(0);
  // Signing up with the same email creates a fresh account, not the deleted one.
  const fresh = await context.request.post("/api/auth/verify-email", {
    data: { email, token: "654321" },
  });
  expect((await fresh.json()).user.id).not.toBe(user.id);
});

test("failed deletion leaves the session available and shows the error", async ({ page, context }) => {
  await signIn(context, "delete-outage");
  await page.goto("/settings");
  await page.getByRole("button", { name: "Delete account", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Delete your account?" });
  await dialog.getByLabel("Type DELETE to confirm").fill("DELETE");
  await dialog.getByRole("button", { name: "Permanently delete account", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Account deletion could not finish");
  expect((await context.request.get("/api/auth/me")).status()).toBe(200);
});

test("deletion rejects missing auth, cross-origin requests, and supplied target IDs", async ({ context }) => {
  const url = "/api/auth/account";
  const data = { confirmation: "DELETE" };
  expect((await context.request.delete(url, { data })).status()).toBe(401);
  await signIn(context);
  expect((await context.request.delete(url, { data, headers: { Origin: "https://untrusted.test" } })).status()).toBe(403);
  expect((await context.request.delete(url, { data: { ...data, user_id: randomUUID() } })).status()).toBe(422);
  expect((await context.request.delete(url, { data: { confirmation: "delete" } })).status()).toBe(422);
  expect((await context.request.get("/api/auth/me")).status()).toBe(200);
});

test("expired access is refreshed before deletion and both cookies are cleared", async ({ context }) => {
  await signIn(context);
  await context.addCookies([{ name: "briefready-access", value: "expired", domain: "127.0.0.1",
    path: "/api/auth", httpOnly: true, sameSite: "Lax" }]);
  expect((await context.request.delete("/api/auth/account", {
    data: { confirmation: "DELETE" },
  })).status()).toBe(204);
  expect((await context.request.get("/api/auth/me")).status()).toBe(401);
});
