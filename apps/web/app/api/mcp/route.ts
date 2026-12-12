import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { AuthProxyError } from "../../../features/auth/server";
import {
  mcpBackend,
  metadataUrl,
  type ResourceMetadata,
} from "../../../features/mcp/server";
import { registerBriefTools } from "../../../features/mcp/brief-tools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handle(request: Request) {
  try {
    const metadata = await mcpBackend<ResourceMetadata>("resource");
    const resource = new URL(metadata.resource);
    const origin = request.headers.get("origin");
    const allowedOrigins = new Set([resource.origin]);
    if (process.env.NODE_ENV !== "production") {
      allowedOrigins.add("http://localhost:6274");
      allowedOrigins.add("http://127.0.0.1:6274");
    }
    if (
      request.headers.get("host") !== resource.host ||
      (origin && !allowedOrigins.has(origin))
    ) {
      return Response.json(
        { error: "Untrusted MCP host or origin." },
        { status: 403 },
      );
    }
    const headers = new Headers({
      "Cache-Control": "no-store",
      Vary: "Origin",
    });
    if (origin) {
      headers.set("Access-Control-Allow-Origin", origin);
      headers.set(
        "Access-Control-Expose-Headers",
        "WWW-Authenticate, MCP-Protocol-Version",
      );
    }
    if (request.method === "OPTIONS") {
      headers.set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
      headers.set(
        "Access-Control-Allow-Headers",
        "Authorization, Content-Type, MCP-Protocol-Version, MCP-Session-Id, Last-Event-ID",
      );
      return new Response(null, { status: 204, headers });
    }
    const token = /^Bearer ([^\s]+)$/i.exec(
      request.headers.get("authorization") ?? "",
    )?.[1];
    const unauthorized = (invalid: boolean) => {
      headers.set(
        "WWW-Authenticate",
        `Bearer resource_metadata="${metadataUrl(metadata)}"${invalid ? ', error="invalid_token"' : ""}`,
      );
      return Response.json(
        { error: invalid ? "invalid_token" : "unauthorized" },
        { status: 401, headers },
      );
    };
    if (!token) return unauthorized(request.headers.has("authorization"));
    let identity: { user_id: string; client_id: string; expires_at: number };
    try {
      identity = await mcpBackend("identity", token);
    } catch (error) {
      if (error instanceof AuthProxyError && error.status === 401)
        return unauthorized(true);
      throw error;
    }
    if (request.method !== "POST") {
      headers.set("Allow", "POST, OPTIONS");
      return new Response(null, { status: 405, headers });
    }
    // A fresh server per request prevents one user's identity leaking into another call.
    const server = new McpServer(
      { name: "briefready", version: "0.3.0" },
      {
        instructions:
          "BriefReady owns the saved brief, permissions and editor. Before drafting or writing, call get_brief_rules. Prefer prepare_brief to show an UNSAVED interactive draft when the user describes a new application/project. The user edits rows and pills, then presses Save to BriefReady. Do not immediately call create_brief after preparing a draft. Use open_brief_editor when the user wants to click and edit an existing brief. For direct writes, obtain approval first. Never claim an application was built when only a brief was saved. Retain creation keys for exact retries. Read current versions before targeted updates; reread and review after conflicts.",
      },
    );
    registerBriefTools(server, token, resource.origin);
    server.registerTool(
      "whoami",
      {
        description: "Return the authenticated user's ID.",
        inputSchema: {},
        outputSchema: { user_id: z.string().uuid() },
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async () => ({
        content: [
          { type: "text", text: JSON.stringify({ user_id: identity.user_id }) },
        ],
        structuredContent: { user_id: identity.user_id },
      }),
    );
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
      maxRequestBodySize: 65536,
    });
    try {
      await server.connect(transport);
      const response = await transport.handleRequest(request, {
        authInfo: {
          token,
          clientId: identity.client_id,
          scopes: [],
          expiresAt: identity.expires_at,
        },
      });
      headers.forEach((value, key) => response.headers.set(key, value));
      return response;
    } finally {
      await server.close();
    }
  } catch {
    return Response.json(
      { error: "MCP service is unavailable." },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}

export { handle as POST, handle as GET, handle as DELETE, handle as OPTIONS };
