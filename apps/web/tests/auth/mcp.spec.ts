import { test, expect } from "@playwright/test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

test("MCP discovers Supabase and challenges missing or rejected tokens", async ({
  request,
}) => {
  for (const path of [
    "/.well-known/oauth-protected-resource",
    "/.well-known/oauth-protected-resource/api/mcp",
  ]) {
    const discovery = await request.get(path);
    expect(discovery.status()).toBe(200);
    expect((await discovery.json()).authorization_servers).toEqual([
      "https://test.supabase.co/auth/v1",
    ]);
  }
  const missing = await request.post("/api/mcp", { data: {} });
  expect(missing.status()).toBe(401);
  expect(missing.headers()["www-authenticate"]).toContain(
    "/.well-known/oauth-protected-resource/api/mcp",
  );
  const invalid = await request.post("/api/mcp", {
    data: {},
    headers: { Authorization: "Bearer rejected" },
  });
  expect(invalid.status()).toBe(401);
  expect(invalid.headers()["www-authenticate"]).toContain(
    'error="invalid_token"',
  );
  const cookie = await request.post("/api/mcp", {
    data: {},
    headers: { Cookie: "briefready-access=test-oauth-1" },
  });
  expect(cookie.status()).toBe(401);
});

test("MCP rejects untrusted browser origins and handles Inspector preflight", async ({
  request,
}) => {
  const untrusted = await request.post("/api/mcp", {
    data: {},
    headers: { Origin: "https://attacker.example" },
  });
  expect(untrusted.status()).toBe(403);
  const preflight = await request.fetch("/api/mcp", {
    method: "OPTIONS",
    headers: { Origin: "http://localhost:6274" },
  });
  expect(preflight.status()).toBe(204);
  expect(preflight.headers()["access-control-allow-headers"]).toContain(
    "Authorization",
  );
});

test("official MCP client initializes, lists tools, and isolates user identities", async () => {
  for (const index of [1, 2]) {
    const client = new Client({ name: "briefready-test", version: "1.0.0" });
    const transport = new StreamableHTTPClientTransport(
      new URL("http://127.0.0.1:3100/api/mcp"),
      {
        requestInit: {
          headers: { Authorization: `Bearer test-oauth-${index}` },
        },
      },
    );
    try {
      await client.connect(transport);
      const tools = (await client.listTools()).tools;
      expect(tools.map((tool) => tool.name).sort()).toEqual([
        "create_brief",
        "get_brief_rules",
        "list_briefs",
        "list_workspaces",
        "open_brief_editor",
        "prepare_brief",
        "read_brief",
        "update_brief",
        "whoami",
      ]);
      expect(
        tools.find((tool) => tool.name === "create_brief")?.annotations
          ?.readOnlyHint,
      ).toBe(false);
      expect(
        tools.find((tool) => tool.name === "update_brief")?.annotations
          ?.readOnlyHint,
      ).toBe(false);
      const result = await client.callTool({ name: "whoami", arguments: {} });
      expect(result.isError).not.toBe(true);
      expect(result.structuredContent).toEqual({
        user_id:
          index === 1
            ? "c962a416-a226-4ee8-8b7f-f6659b889770"
            : "d962a416-a226-4ee8-8b7f-f6659b889771",
      });
    } finally {
      await client.close();
    }
  }
});

test("brief tools paginate, read shared briefs, and reject another user's private ID", async () => {
  for (const index of [1, 2]) {
    const client = new Client({
      name: "brief-permissions-test",
      version: "1.0.0",
    });
    try {
      await client.connect(
        new StreamableHTTPClientTransport(
          new URL("http://127.0.0.1:3100/api/mcp"),
          {
            requestInit: {
              headers: { Authorization: `Bearer test-oauth-${index}` },
            },
          },
        ),
      );
      const result = await client.callTool({
        name: "list_briefs",
        arguments: { limit: 1 },
      });
      expect(result.isError).not.toBe(true);
      const page = result.structuredContent as {
        briefs: { brief_id: string; title: string }[];
        next_offset: number | null;
      };
      expect(page.briefs).toHaveLength(1);
      expect(page.briefs[0]!.title).toBe(
        index === 1 ? "User one private brief" : "User two private brief",
      );
      expect(page.next_offset).toBe(1);
      const own = await client.callTool({
        name: "read_brief",
        arguments: { brief_id: page.briefs[0]!.brief_id },
      });
      expect(own.isError).not.toBe(true);
      expect(
        (own.structuredContent as { document: { title: string } }).document
          .title,
      ).toBe(page.briefs[0]!.title);
      const otherId =
        index === 1
          ? "22222222-2222-4222-8222-222222222222"
          : "11111111-1111-4111-8111-111111111111";
      const denied = await client.callTool({
        name: "read_brief",
        arguments: { brief_id: otherId },
      });
      expect(denied.isError).toBe(true);
      expect(JSON.stringify(denied)).not.toContain(
        index === 1 ? "User two private brief" : "User one private brief",
      );
      expect(denied.structuredContent).toBeUndefined();
      const next = await client.callTool({
        name: "list_briefs",
        arguments: { limit: 1, offset: page.next_offset },
      });
      const nextPage = next.structuredContent as {
        briefs: { brief_id: string; title: string }[];
        next_offset: number | null;
      };
      expect(nextPage.next_offset).toBeNull();
      expect(nextPage.briefs[0]!.title).toBe("Shared workspace brief");
      const shared = await client.callTool({
        name: "read_brief",
        arguments: { brief_id: nextPage.briefs[0]!.brief_id },
      });
      expect(shared.isError).not.toBe(true);
      expect(
        (shared.structuredContent as { document: { request: string } }).document
          .request,
      ).toBe("Contents of Shared workspace brief");
    } finally {
      await client.close();
    }
  }
});
