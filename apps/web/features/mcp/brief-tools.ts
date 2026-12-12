import "server-only";

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { backendApiUrl } from "../auth/server";
import { registerBriefWriteTools } from "./brief-write-tools";
import { registerBriefReviewTools } from "./brief-review-tools";
import { readBriefOutput } from "./brief-contracts";

const annotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
const summary = z.object({
  brief_id: z.string().uuid(),
  workspace_id: z.string().uuid(),
  title: z.string(),
  category: z.string(),
  version: z.number().int(),
  created_at: z.string(),
  updated_at: z.string(),
});
const listOutput = z.object({
  briefs: z.array(summary),
  next_offset: z.number().int().nullable(),
});
const readOutput = readBriefOutput;

export async function briefRequest<T extends Record<string, unknown>>(
  path: string,
  token: string,
  schema: z.ZodType<T>,
  body?: unknown,
  method = "GET",
) {
  try {
    const response = await fetch(backendApiUrl(`mcp${path}`), {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      cache: "no-store",
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      const messages: Record<number, string> = {
        401: "Your session has expired. Reconnect and authenticate again.",
        403: "Access to this brief is denied.",
        404: "Brief not found or access is denied.",
        409: "The brief changed or this creation key was used for other content. Read the brief again; for creation, retry the exact approved content with the same key or use a new key for a new brief.",
        410: "The original brief was deleted. Use a new idempotency key for a new creation.",
        422: "Invalid brief content, ID, version or parameters. Check get_brief_rules and the tool schema.",
      };
      const data = await response.json().catch(() => null);
      let message =
        messages[response.status] ||
        "Brief storage is unavailable. Please try again.";
      if (response.status === 422 && Array.isArray(data?.detail)) {
        message +=
          " " +
          data.detail
            .slice(0, 5)
            .map(
              (error: { loc?: unknown[]; msg?: string }) =>
                `${error.loc?.join(".")}: ${error.msg}`,
            )
            .join("; ");
      }
      if (
        response.status === 503 &&
        data?.detail?.code === "workspace_schema_missing"
      )
        message =
          "Apply the BriefReady workspace and MCP write migrations before retrying.";
      return {
        isError: true,
        content: [{ type: "text" as const, text: message }],
      };
    }
    const output = schema.parse(await response.json());
    return {
      content: [{ type: "text" as const, text: JSON.stringify(output) }],
      structuredContent: output,
    };
  } catch {
    return {
      isError: true,
      content: [
        {
          type: "text" as const,
          text: "BriefReady could not complete the request. For a creation retry, reuse the exact content and idempotency key. For an update, read the saved version before retrying.",
        },
      ],
    };
  }
}

export function registerBriefTools(
  server: McpServer,
  token: string,
  origin: string,
) {
  server.registerTool(
    "list_briefs",
    {
      description:
        "List saved briefs you can access through workspace membership or explicit sharing. Returns summaries and IDs; use read_brief for contents. Follow next_offset for more results.",
      inputSchema: {
        workspace_id: z
          .string()
          .uuid()
          .optional()
          .describe("Optionally filter to a workspace you can access."),
        limit: z.number().int().min(1).max(100).default(20),
        offset: z.number().int().min(0).max(1_000_000).default(0),
      },
      outputSchema: listOutput,
      annotations,
    },
    async ({ workspace_id, limit, offset }) => {
      const params = new URLSearchParams({
        limit: String(limit),
        offset: String(offset),
      });
      if (workspace_id) params.set("workspace_id", workspace_id);
      return briefRequest(`/briefs?${params}`, token, listOutput);
    },
  );
  server.registerTool(
    "read_brief",
    {
      description:
        "Read a saved brief by its brief_id from list_briefs. Access requires workspace membership or an explicit brief share. Returns text, questions, answers and attachment metadata; attachment files are not downloaded.",
      inputSchema: {
        brief_id: z
          .string()
          .uuid()
          .describe("The brief_id returned by list_briefs."),
      },
      outputSchema: readOutput,
      annotations,
    },
    async ({ brief_id }) =>
      briefRequest(
        `/briefs/${encodeURIComponent(brief_id)}`,
        token,
        readOutput,
      ),
  );
  registerBriefWriteTools(server, token, briefRequest);
  registerBriefReviewTools(server, token, briefRequest, origin);
}
