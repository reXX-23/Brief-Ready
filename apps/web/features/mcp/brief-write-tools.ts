import "server-only";

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { briefRequest } from "./brief-tools";

const readAnnotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const writeAnnotations = { ...readAnnotations, readOnlyHint: false };
const category = z.enum(["Website", "App", "Design", "Campaign"]);
const properties = {
  label: z.string().trim().min(1).max(300).optional(),
  section: z.string().trim().min(1).max(80).optional(),
  notes: z.string().max(100_000).optional().describe("Detail notes, stored as the answer for this row. Omit to preserve."),
  hint: z.string().max(20_000).optional(),
  status: z.enum(["draft", "in-progress", "ready"]).nullable().optional(),
  priority: z.enum(["Must-have", "Should-have", "Later"]).nullable().optional(),
  milestone: z.string().max(80).nullable().optional(),
  tone: z.enum(["neutral", "green", "blue", "amber", "purple"]).nullable().optional(),
  pillLabel: z.string().max(40).nullable().optional(),
  statusLabel: z.string().max(40).nullable().optional(),
  links: z.array(z.string().max(2000).regex(/^https?:\/\//)).max(20).optional(),
};
const detail = z.strictObject({
  ...properties,
  id: z.string().min(1).max(160).regex(/^[a-zA-Z0-9_-]+$/).describe("Stable detail ID, unique inside this brief."),
  label: z.string().trim().min(1).max(300),
  section: z.string().trim().min(1).max(80),
});
const saved = z.object({
  brief_id: z.string().uuid(), workspace_id: z.string().uuid(), version: z.number().int(),
  document: z.record(z.string(), z.unknown()), editor_url: z.string().url(), preview_url: z.string().url(),
});
const workspaceList = z.object({
  workspaces: z.array(z.object({ workspace_id: z.string().uuid(), name: z.string(), can_create: z.boolean() })),
});
const rules = z.object({
  schema_version: z.number(), categories: z.array(z.string()), statuses: z.array(z.string()),
  priorities: z.array(z.string()), detail_fields: z.array(z.string()),
  limits: z.record(z.string(), z.number()), storage: z.record(z.string(), z.string()),
  workflow: z.array(z.string()), unsupported: z.array(z.string()), clearing_properties: z.string(),
});

export function registerBriefWriteTools(server: McpServer, token: string, request: typeof briefRequest) {
  server.registerTool("list_workspaces", {
    description: "List your accessible workspaces and whether you may create briefs there. Use a workspace with can_create=true; ask the user when the destination is ambiguous.",
    inputSchema: {},
    outputSchema: workspaceList,
    annotations: readAnnotations,
  }, async () => request("/workspaces", token, workspaceList));

  server.registerTool("get_brief_rules", {
    description: "Read BriefReady's supported fields, statuses, priorities, limits and draft → review → save workflow before drafting or writing. The editor owns data and validation. Do not invent unsupported fields or commitments.",
    inputSchema: {}, outputSchema: rules,
    annotations: readAnnotations,
  }, async () => request("/brief-rules", token, rules));

  server.registerTool("create_brief", {
    description: "Save a user-reviewed draft as an editable BriefReady brief. First read get_brief_rules and list_workspaces. Ask essential questions, present the draft and obtain approval before calling. Reuse the SAME idempotency_key and exact content for retries; choose a new key for a separate brief. Returns saved content, version, editor and preview links. Does not build an application or upload files.",
    inputSchema: {
      workspace_id: z.string().uuid(),
      idempotency_key: z.string().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/).describe("A unique key for this approved creation; retain for every exact retry."),
      title: z.string().trim().min(1).max(160), request: z.string().max(50_000), category,
      sections: z.array(z.string().trim().min(1).max(80)).max(200).optional(),
      details: z.array(detail).max(200),
    }, outputSchema: saved, annotations: writeAnnotations,
  }, async (input) => request("/briefs", token, saved, input, "POST"));

  server.registerTool("update_brief", {
    description: "Apply user-reviewed changes to an existing brief by stable detail ID. Read the latest brief first and supply expected_version. Send only changed properties; all other notes, links, attachments, rows and permissions are preserved. Optional properties may be cleared with null; use [] to clear links. A stale version is rejected: reread and review before retrying. This tool cannot add/delete rows, upload attachments, change permissions or customize columns.",
    inputSchema: {
      brief_id: z.string().uuid(), expected_version: z.number().int().min(1),
      title: z.string().trim().min(1).max(160).optional(), request: z.string().max(50_000).optional(), category: category.optional(),
      details: z.array(z.strictObject({ detail_id: z.string().min(1).max(160), changes: z.strictObject(properties).refine(value => Object.keys(value).length > 0, "Supply at least one changed property") })).max(200).optional(),
    }, outputSchema: saved, annotations: writeAnnotations,
  }, async ({ brief_id, ...input }) => request(`/briefs/${encodeURIComponent(brief_id)}`, token, saved, input, "PATCH"));
}
