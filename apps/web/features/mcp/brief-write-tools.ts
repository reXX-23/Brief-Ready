import "server-only";

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { briefRequest } from "./brief-tools";
import {
  createBriefInput,
  updateBriefInput,
  savedBriefOutput as saved,
  workspaceListOutput as workspaceList,
} from "./brief-contracts";

const readAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
const writeAnnotations = { ...readAnnotations, readOnlyHint: false };
const rules = z.object({
  schema_version: z.number(),
  categories: z.array(z.string()),
  statuses: z.array(z.string()),
  priorities: z.array(z.string()),
  detail_fields: z.array(z.string()),
  limits: z.record(z.string(), z.number()),
  storage: z.record(z.string(), z.string()),
  workflow: z.array(z.string()),
  unsupported: z.array(z.string()),
  clearing_properties: z.string(),
});

export function registerBriefWriteTools(
  server: McpServer,
  token: string,
  request: typeof briefRequest,
) {
  server.registerTool(
    "list_workspaces",
    {
      description:
        "List your accessible workspaces and whether you may create briefs there. Use a workspace with can_create=true; ask the user when the destination is ambiguous.",
      inputSchema: {},
      outputSchema: workspaceList,
      annotations: readAnnotations,
    },
    async () => request("/workspaces", token, workspaceList),
  );

  server.registerTool(
    "get_brief_rules",
    {
      description:
        "Read BriefReady's supported fields, statuses, priorities, limits and draft → review → save workflow before drafting or writing. The editor owns data and validation. Do not invent unsupported fields or commitments.",
      inputSchema: {},
      outputSchema: rules,
      annotations: readAnnotations,
    },
    async () => request("/brief-rules", token, rules),
  );

  server.registerTool(
    "create_brief",
    {
      description:
        "Save a user-reviewed draft as an editable BriefReady brief. First read get_brief_rules and list_workspaces. Ask essential questions, present the draft and obtain approval before calling. Reuse the SAME idempotency_key and exact content for retries; choose a new key for a separate brief. Returns saved content, version, editor and preview links. Does not build an application or upload files.",
      inputSchema: createBriefInput.shape,
      outputSchema: saved,
      annotations: writeAnnotations,
    },
    async (input) => request("/briefs", token, saved, input, "POST"),
  );

  server.registerTool(
    "update_brief",
    {
      description:
        "Apply user-reviewed changes to an existing brief by stable detail ID. Read the latest brief first and supply expected_version. Send only changed properties; all other notes, links, attachments, rows and permissions are preserved. Optional properties may be cleared with null; use [] to clear links. A stale version is rejected: reread and review before retrying. Use add_details and remove_detail_ids for explicit row additions/removals; removing a row also removes its notes and attachments from the brief. This tool cannot upload attachments, change permissions or customize columns.",
      inputSchema: updateBriefInput.shape,
      outputSchema: saved,
      annotations: writeAnnotations,
    },
    async ({ brief_id, ...input }) =>
      request(
        `/briefs/${encodeURIComponent(brief_id)}`,
        token,
        saved,
        input,
        "PATCH",
      ),
  );
}
