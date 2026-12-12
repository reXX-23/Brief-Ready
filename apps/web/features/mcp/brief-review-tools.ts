import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE,
} from "@modelcontextprotocol/ext-apps/server";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { briefRequest } from "./brief-tools";
import {
  prepareBriefInput,
  readBriefOutput,
  workspaceListOutput,
  sessionFromSaved,
  type ReviewSession,
} from "./brief-contracts";

export const BRIEF_EDITOR_URI = "ui://briefready/brief-editor-v1.html";
const readOnly = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
const ui = { resourceUri: BRIEF_EDITOR_URI };
const error = (text: string) => ({
  isError: true,
  content: [{ type: "text" as const, text }],
});

function reviewResult(session: ReviewSession) {
  const sections = [
    ...new Set([
      ...(session.draft.sections ?? []),
      ...session.draft.details.map((detail) => detail.section),
    ]),
  ];
  const text = [
    session.kind === "draft"
      ? "Draft prepared for review. It has NOT been saved. The user can edit the panel and press Save to BriefReady."
      : "Saved brief opened for review. Changes remain local to the panel until Save changes is pressed.",
    `# ${session.draft.title}`,
    session.draft.request,
    ...sections.flatMap((section) => [
      `## ${section}`,
      ...session.draft.details
        .filter((detail) => detail.section === section)
        .map(
          (detail) =>
            `- ${detail.label}: ${detail.notes || "No notes yet"}${detail.priority ? ` (${detail.priority})` : ""}`,
        ),
    ]),
    "If this client cannot display MCP Apps, review the draft as text and use the normal write tools only after the user approves. Do not claim this draft is saved.",
  ].join("\n\n");
  return {
    content: [{ type: "text" as const, text }],
    structuredContent: { ...session },
  };
}

export function registerBriefReviewTools(
  server: McpServer,
  token: string,
  request: typeof briefRequest,
  origin: string,
) {
  registerAppResource(
    server,
    "BriefReady editable brief",
    BRIEF_EDITOR_URI,
    {
      mimeType: RESOURCE_MIME_TYPE,
      description:
        "An editable project brief with tables, pills, detail dialogs and an explicit Save button.",
      _meta: {
        ui: {
          prefersBorder: true,
          csp: { connectDomains: [], resourceDomains: [] },
        },
      },
    },
    async () => ({
      contents: [
        {
          uri: BRIEF_EDITOR_URI,
          mimeType: RESOURCE_MIME_TYPE,
          text: await readFile(
            path.join(process.cwd(), "public/mcp/brief-editor.html"),
            "utf8",
          ),
          _meta: {
            ui: {
              prefersBorder: true,
              csp: { connectDomains: [], resourceDomains: [] },
            },
          },
        },
      ],
    }),
  );

  registerAppTool(
    server,
    "prepare_brief",
    {
      title: "Review a brief draft",
      description:
        "Prepare an UNSAVED editable brief draft inside the chat. Use this when the user describes an application/project and wants to review tables, notes and status/priority pills before saving. Read get_brief_rules first. This tool does not write to the database. The user edits the panel and clicks Save to BriefReady to create it. Never call create_brief automatically after showing this panel unless the user explicitly asks to bypass the panel.",
      inputSchema: prepareBriefInput.shape,
      annotations: readOnly,
      _meta: { ui },
    },
    async (input) => {
      const listed = await request("/workspaces", token, workspaceListOutput);
      if ("isError" in listed) return listed;
      const workspaces = listed.structuredContent.workspaces.filter(
        (workspace) => workspace.can_create,
      );
      if (!workspaces.length)
        return error(
          "You do not have a workspace where you can create briefs. Ask a workspace owner for edit access.",
        );
      if (
        input.workspace_id &&
        !workspaces.some(
          (workspace) => workspace.workspace_id === input.workspace_id,
        )
      )
        return error(
          "That workspace is unavailable or you do not have creation permission.",
        );
      const workspaceId =
        input.workspace_id ??
        (workspaces.length === 1 ? workspaces[0]!.workspace_id : "");
      const ids = input.details.map((detail) => detail.id);
      if (new Set(ids).size !== ids.length)
        return error("Detail IDs must be unique inside a draft.");
      const draft = {
        ...input,
        workspace_id: workspaceId,
        idempotency_key: randomUUID(),
      };
      return reviewResult({
        kind: "draft",
        draft,
        workspaces,
        can_edit: true,
        attachment_names: {},
      });
    },
  );

  registerAppTool(
    server,
    "open_brief_editor",
    {
      title: "Edit a BriefReady brief",
      description:
        "Open an existing saved brief in an interactive editor inside the chat. The user can edit table rows, notes, properties and display labels, then explicitly Save changes. Viewers can review but cannot save. Use this instead of printing a static table when the user wants to click and edit a saved brief.",
      inputSchema: { brief_id: z.string().uuid() },
      annotations: readOnly,
      _meta: { ui },
    },
    async ({ brief_id }) => {
      const result = await request(
        `/briefs/${encodeURIComponent(brief_id)}`,
        token,
        readBriefOutput,
      );
      if ("isError" in result) return result;
      const base = result.structuredContent;
      const href = `${origin}/dashboard/briefs/${base.brief_id}`;
      const saved = {
        ...base,
        editor_url: `${href}?workspace=${base.workspace_id}`,
        preview_url: `${href}/preview?workspace=${base.workspace_id}`,
      };
      try {
        return reviewResult(sessionFromSaved(saved));
      } catch {
        return error(
          "This brief uses unsupported legacy fields. Open the website editor to update it first.",
        );
      }
    },
  );
}
