import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

test.setTimeout(90_000);
const resourceUri = "ui://briefready/brief-editor-v1.html";

async function connection(page: Page) {
  const login = await page.request.post("/api/auth/verify-email", {
    data: { email: `brief-review-${randomUUID()}@gmail.com`, token: "654321" },
  });
  expect(login.ok()).toBe(true);
  const workspace = await (
    await page.request.post("/api/auth/workspaces/current")
  ).json();
  const authorizationId = randomUUID();
  expect(
    (
      await page.request.get(
        `/api/auth/oauth/authorizations/${authorizationId}`,
      )
    ).ok(),
  ).toBe(true);
  const consent = await (
    await page.request.post(
      `/api/auth/oauth/authorizations/${authorizationId}`,
      { data: { decision: "approve" } },
    )
  ).json();
  const code = new URL(consent.redirect_url).searchParams.get("code");
  const token = await (
    await page.request.post("http://127.0.0.1:18080/test/oauth/token", {
      data: { code },
    })
  ).json();
  const client = new Client({
    name: "brief-review-test-host",
    version: "1.0.0",
  });
  await client.connect(
    new StreamableHTTPClientTransport(
      new URL("http://127.0.0.1:3100/api/mcp"),
      {
        requestInit: {
          headers: { Authorization: `Bearer ${token.access_token}` },
        },
      },
    ),
  );
  return { client, workspace };
}

const draft = (workspaceId: string) => ({
  workspace_id: workspaceId,
  title: "Handmade clothing app",
  request: "A shopping app for independent makers",
  category: "App",
  sections: ["Features", "Questions"],
  details: [
    {
      id: "cart",
      label: "Shopping cart",
      section: "Features",
      notes: "Keep items across sessions",
      priority: "Should-have",
      status: "draft",
    },
    {
      id: "launch",
      label: "Launch date",
      section: "Questions",
      notes: "To be decided",
      status: "draft",
    },
  ],
});

/** A test host using the actual MCP Apps wire protocol and real bundled App SDK. */
async function mountPanel(
  page: Page,
  client: Client,
  initial: CallToolResult,
  options: { loseCreateReply?: boolean; theme?: string } = {},
) {
  const resource = await client.readResource({ uri: resourceUri });
  const content = resource.contents[0];
  const html = content && "text" in content ? content.text : undefined;
  expect(typeof html).toBe("string");
  const calls: { name: string; arguments: Record<string, unknown> }[] = [];
  const links: string[] = [];
  let loseReply = options.loseCreateReply;
  await page.exposeFunction(
    "briefHostCall",
    async (input: { name: string; arguments: Record<string, unknown> }) => {
      calls.push(input);
      const result = await client.callTool(input);
      if (input.name === "create_brief" && loseReply) {
        loseReply = false;
        throw new Error("Simulated lost save reply");
      }
      return result;
    },
  );
  await page.exposeFunction("briefHostOpen", (url: string) => {
    links.push(url);
  });
  await page.route("**/__brief-review-host", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><html><head><title>Brief review test host</title></head><body style="margin:0;background:#f8f7f5"></body></html>',
    }),
  );
  await page.goto("/__brief-review-host");
  await page.evaluate(
    ({ html, initial, theme }) => {
      const host = window as typeof window & {
        briefHostCall: (input: unknown) => Promise<unknown>;
        briefHostOpen: (url: string) => Promise<void>;
      };
      const frame = document.createElement("iframe");
      frame.id = "briefready-test-frame";
      frame.title = "BriefReady interactive editor";
      frame.style.cssText = "border:0;width:100%;height:1000px;display:block";
      frame.sandbox.add("allow-scripts");
      window.addEventListener("message", async (event) => {
        if (
          event.source !== frame.contentWindow ||
          event.data?.jsonrpc !== "2.0"
        )
          return;
        const message = event.data;
        const reply = (result: unknown) =>
          frame.contentWindow?.postMessage(
            { jsonrpc: "2.0", id: message.id, result },
            "*",
          );
        try {
          if (message.method === "ui/initialize")
            reply({
              protocolVersion: message.params.protocolVersion,
              hostInfo: { name: "BriefReady test host", version: "1.0.0" },
              hostCapabilities: { serverTools: {}, openLinks: {} },
              hostContext: { theme, displayMode: "inline" },
            });
          else if (message.method === "ui/notifications/initialized")
            frame.contentWindow?.postMessage(
              {
                jsonrpc: "2.0",
                method: "ui/notifications/tool-result",
                params: initial,
              },
              "*",
            );
          else if (message.method === "tools/call")
            reply(await host.briefHostCall(message.params));
          else if (message.method === "ui/open-link") {
            await host.briefHostOpen(message.params.url);
            reply({});
          } else if (message.method === "ui/notifications/size-changed")
            frame.style.height = `${Math.max(500, Math.min(message.params.height ?? 1000, 1500))}px`;
          else if (message.id !== undefined) reply({});
        } catch (cause) {
          frame.contentWindow?.postMessage(
            {
              jsonrpc: "2.0",
              id: message.id,
              error: {
                code: -32603,
                message: cause instanceof Error ? cause.message : "Host error",
              },
            },
            "*",
          );
        }
      });
      document.body.append(frame);
      frame.srcdoc = html as string;
    },
    { html, initial, theme: options.theme ?? "light" },
  );
  const frame = page.frameLocator("#briefready-test-frame");
  await expect(
    frame.getByRole("heading", { name: "Handmade clothing app", exact: true }),
  ).toBeVisible();
  return { frame, calls, links };
}

test("draft panel edits notes and pill labels before explicit save, then opens the same website editor", async ({
  page,
}) => {
  const { client, workspace } = await connection(page);
  try {
    const tools = (await client.listTools()).tools;
    expect(
      tools.find((tool) => tool.name === "prepare_brief")?._meta?.ui,
    ).toMatchObject({ resourceUri });
    const initial = (await client.callTool({
      name: "prepare_brief",
      arguments: draft(workspace.id),
    })) as CallToolResult;
    expect(initial.isError).not.toBe(true);
    expect(
      (
        await (
          await page.request.get(`/api/auth/workspaces/${workspace.id}`)
        ).json()
      ).briefs,
    ).toHaveLength(0);
    const { frame, calls, links } = await mountPanel(page, client, initial);
    expect(
      await frame
        .locator("main")
        .evaluate((element) => getComputedStyle(element).fontFamily),
    ).toContain("Dazzed");
    await frame
      .getByRole("button", { name: "Edit notes for Shopping cart" })
      .click();
    await frame
      .getByRole("textbox", { name: "Edit notes for Shopping cart" })
      .fill("Keep cart items after closing the app.");
    await frame
      .getByRole("textbox", { name: "Edit notes for Shopping cart" })
      .press("Control+Enter");
    await frame
      .getByRole("button", { name: "Edit status for Shopping cart" })
      .click();
    await frame
      .locator(":popover-open")
      .getByLabel("Pill name", { exact: true })
      .fill("To do");
    await frame
      .locator(":popover-open")
      .getByLabel("Status value", { exact: true })
      .selectOption("in-progress");
    await frame
      .getByRole("button", { name: "Apply pill", exact: true })
      .click();
    await frame
      .getByRole("button", { name: "Edit category pill for Shopping cart" })
      .click();
    await frame
      .locator(":popover-open")
      .getByLabel("Pill name", { exact: true })
      .fill("Core feature");
    await frame
      .locator(":popover-open")
      .getByLabel("Pill color", { exact: true })
      .selectOption("purple");
    await frame
      .getByRole("button", { name: "Apply pill", exact: true })
      .click();
    await frame
      .getByRole("button", { name: "Edit Shopping cart", exact: true })
      .click();
    await frame
      .getByLabel("Priority", { exact: true })
      .selectOption("Must-have");
    await frame.getByLabel("Milestone", { exact: true }).fill("Phase 1");
    await frame
      .getByRole("button", { name: "Apply changes", exact: true })
      .click();
    await expect(
      frame.getByRole("button", { name: "Edit status for Shopping cart" }),
    ).toContainText("To do");
    await frame
      .getByRole("button", { name: "Add custom pill for Shopping cart" })
      .click();
    await frame
      .locator(":popover-open")
      .getByLabel("Pill name", { exact: true })
      .fill("Frontend");
    await frame
      .locator(":popover-open")
      .getByLabel("Pill color", { exact: true })
      .selectOption("green");
    await frame.getByRole("button", { name: "Add pill", exact: true }).click();
    expect(calls).toHaveLength(0);
    await frame
      .getByRole("button", { name: "Save to BriefReady", exact: false })
      .click();
    await expect(frame.getByRole("status")).toContainText(
      "Saved to BriefReady",
    );
    expect(calls.map((call) => call.name)).toEqual(["create_brief"]);
    const snapshot = await (
      await page.request.get(`/api/auth/workspaces/${workspace.id}`)
    ).json();
    const saved = snapshot.briefs[0];
    expect(snapshot.briefs).toHaveLength(1);
    expect(saved.answers.cart).toBe("Keep cart items after closing the app.");
    expect(saved.questions[0]).toMatchObject({
      statusLabel: "To do",
      pillLabel: "Core feature",
      priority: "Must-have",
      milestone: "Phase 1",
      pills: [{ label: "Frontend", tone: "green" }],
    });
    await page.screenshot({
      path: "test-results/brief-review-editor.png",
      fullPage: true,
    });
    await frame
      .getByRole("button", { name: "Open editor", exact: false })
      .click();
    await expect.poll(() => links.length).toBe(1);
    expect(links[0]).toContain(`/dashboard/briefs/${saved.id}`);
    await page.goto(
      `/dashboard/briefs/${saved.id}/review?workspace=${workspace.id}`,
    );
    await expect(
      page.getByRole("heading", { name: "Handmade clothing app", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Edit status for Shopping cart" }),
    ).toContainText("To do");
    await expect(
      page.getByRole("button", {
        name: "Edit pill Frontend for Shopping cart",
      }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Edit pill Frontend for Shopping cart" })
      .click();
    await page
      .locator(":popover-open")
      .getByLabel("Pill name", { exact: true })
      .fill("Backend");
    await page
      .locator(":popover-open")
      .getByLabel("Pill color", { exact: true })
      .selectOption("amber");
    await page.getByRole("button", { name: "Apply pill", exact: true }).click();
    await page
      .getByRole("button", { name: "Edit priority for Shopping cart" })
      .click();
    await page
      .locator(":popover-open")
      .getByLabel("Pill name", { exact: true })
      .fill("Essential");
    await page.getByRole("button", { name: "Apply pill", exact: true }).click();
    await page
      .getByRole("button", { name: "Save changes", exact: false })
      .click();
    await expect(page.getByRole("status")).toContainText("Saved to BriefReady");
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Edit pill Backend for Shopping cart" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Edit priority for Shopping cart" }),
    ).toContainText("Essential");
    await page
      .getByRole("button", { name: "Edit pill Backend for Shopping cart" })
      .click();
    await page
      .getByRole("button", { name: "Remove pill", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Edit status for Shopping cart" })
      .click();
    await page
      .getByRole("button", { name: "Remove pill", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Save changes", exact: false })
      .click();
    await expect(page.getByRole("status")).toContainText("Saved to BriefReady");
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Edit pill Backend for Shopping cart" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Add status pill for Shopping cart" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Add status pill for Shopping cart" })
      .click();
    await expect(
      page.getByRole("button", { name: "Edit status for Shopping cart" }),
    ).toContainText("To do");
  } finally {
    await client.close();
  }
});

test("saved panel supports targeted row additions and removals and a renamed table", async ({
  page,
}) => {
  const { client, workspace } = await connection(page);
  try {
    const created = await client.callTool({
      name: "create_brief",
      arguments: { ...draft(workspace.id), idempotency_key: randomUUID() },
    });
    const identifier = (created.structuredContent as { brief_id: string })
      .brief_id;
    const opened = (await client.callTool({
      name: "open_brief_editor",
      arguments: { brief_id: identifier },
    })) as CallToolResult;
    const { frame, calls } = await mountPanel(page, client, opened);
    await frame.getByRole("button", { name: "Rename Features table" }).click();
    await frame.getByLabel("Table name", { exact: true }).fill("Core features");
    await frame
      .getByRole("button", { name: "Rename table", exact: true })
      .click();
    await frame
      .getByRole("region", { name: "Core features table" })
      .getByRole("button", { name: "Add detail", exact: false })
      .click();
    await frame.getByLabel("Detail name", { exact: true }).fill("Returns");
    await frame
      .getByLabel("Notes", { exact: true })
      .fill("Allow returns for 30 days.");
    await frame
      .getByRole("dialog")
      .getByRole("button", { name: "Add detail", exact: true })
      .click();
    await frame
      .getByRole("button", { name: "Edit Launch date", exact: true })
      .click();
    await frame
      .getByRole("button", { name: "Remove detail", exact: true })
      .click();
    await frame
      .getByRole("button", { name: "Remove detail", exact: true })
      .click();
    expect(calls).toHaveLength(0);
    await frame
      .getByRole("button", { name: "Save changes", exact: false })
      .click();
    await expect(frame.getByRole("status")).toContainText(
      "Saved to BriefReady",
    );
    expect(calls.map((call) => call.name)).toEqual(["update_brief"]);
    const update = calls[0]!.arguments;
    expect(update.expected_version).toBe(1);
    expect(update.remove_detail_ids).toEqual(["launch"]);
    expect(update.add_details).toMatchObject([
      { label: "Returns", notes: "Allow returns for 30 days." },
    ]);
    const saved = (
      await client.callTool({
        name: "read_brief",
        arguments: { brief_id: identifier },
      })
    ).structuredContent as {
      version: number;
      document: {
        questions: { id: string; label: string; section: string }[];
        answers: Record<string, string>;
      };
    };
    expect(saved.version).toBe(2);
    expect(saved.document.questions.map((detail) => detail.label)).toEqual([
      "Shopping cart",
      "Returns",
    ]);
    expect(
      saved.document.questions.every(
        (detail) => detail.section === "Core features",
      ),
    ).toBe(true);
    expect(saved.document.answers.cart).toBe("Keep items across sessions");
  } finally {
    await client.close();
  }
});

test("lost creation replies lock edits and retry the same approved draft without duplicates", async ({
  page,
}) => {
  const { client, workspace } = await connection(page);
  try {
    const prepared = (await client.callTool({
      name: "prepare_brief",
      arguments: draft(workspace.id),
    })) as CallToolResult;
    const { frame, calls } = await mountPanel(page, client, prepared, {
      loseCreateReply: true,
    });
    await frame
      .getByRole("button", { name: "Save to BriefReady", exact: false })
      .click();
    await expect(frame.getByRole("alert")).toContainText(
      "reviewed draft is locked",
    );
    await expect(
      frame.getByRole("button", { name: "Edit project details" }),
    ).toBeDisabled();
    await frame
      .getByRole("button", { name: "Retry save", exact: false })
      .click();
    await expect(frame.getByRole("status")).toContainText(
      "Saved to BriefReady",
    );
    expect(calls).toHaveLength(2);
    expect(calls[1]!.arguments).toEqual(calls[0]!.arguments);
    const snapshot = await (
      await page.request.get(`/api/auth/workspaces/${workspace.id}`)
    ).json();
    expect(snapshot.briefs).toHaveLength(1);
    expect(snapshot.briefs[0].version).toBe(1);
  } finally {
    await client.close();
  }
});

test("conflicting saves preserve the draft until the user confirms loading the latest brief", async ({
  page,
}) => {
  const { client, workspace } = await connection(page);
  try {
    const created = await client.callTool({
      name: "create_brief",
      arguments: { ...draft(workspace.id), idempotency_key: randomUUID() },
    });
    const saved = created.structuredContent as { brief_id: string };
    const initial = (await client.callTool({
      name: "open_brief_editor",
      arguments: { brief_id: saved.brief_id },
    })) as CallToolResult;
    const { frame } = await mountPanel(page, client, initial);
    await frame
      .getByRole("button", { name: "Edit Shopping cart", exact: true })
      .click();
    await frame.getByLabel("Notes", { exact: true }).fill("My unsaved notes");
    await frame
      .getByRole("button", { name: "Apply changes", exact: true })
      .click();
    await client.callTool({
      name: "update_brief",
      arguments: {
        brief_id: saved.brief_id,
        expected_version: 1,
        details: [
          { detail_id: "cart", changes: { notes: "A newer website edit" } },
        ],
      },
    });
    await frame
      .getByRole("button", { name: "Save changes", exact: false })
      .click();
    await expect(frame.getByRole("alert")).toContainText("changed");
    await expect(
      frame.getByText("My unsaved notes", { exact: true }),
    ).toBeVisible();
    await frame
      .getByRole("button", { name: "Reload latest saved brief" })
      .click();
    await frame.getByRole("button", { name: "Keep my edits" }).click();
    await expect(
      frame.getByText("My unsaved notes", { exact: true }),
    ).toBeVisible();
    await frame
      .getByRole("button", { name: "Reload latest saved brief" })
      .click();
    await frame
      .getByRole("button", { name: "Reload saved brief", exact: true })
      .click();
    await expect(
      frame.getByText("A newer website edit", { exact: true }),
    ).toBeVisible();
  } finally {
    await client.close();
  }
});

test("view-only panel stays readable in dark mode on a narrow screen and cannot save", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { client, workspace } = await connection(page);
  try {
    const created = await client.callTool({
      name: "create_brief",
      arguments: { ...draft(workspace.id), idempotency_key: randomUUID() },
    });
    const initial = (await client.callTool({
      name: "open_brief_editor",
      arguments: {
        brief_id: (created.structuredContent as { brief_id: string }).brief_id,
      },
    })) as CallToolResult;
    (initial.structuredContent as { can_edit: boolean }).can_edit = false;
    const { frame, calls } = await mountPanel(page, client, initial, {
      theme: "dark",
    });
    await expect(
      frame.getByRole("button", { name: "Save changes", exact: false }),
    ).toBeDisabled();
    await expect(
      frame.getByRole("button", { name: "Edit Shopping cart", exact: true }),
    ).toBeDisabled();
    await frame.getByRole("button", { name: "Cards", exact: true }).click();
    await expect(
      frame.getByRole("article").filter({ hasText: "Shopping cart" }),
    ).toBeVisible();
    await expect(frame.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(calls).toHaveLength(0);
  } finally {
    await client.close();
  }
});
