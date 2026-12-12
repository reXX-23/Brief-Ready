# BriefReady interactive review

`prepare_brief` opens an **unsaved** draft in an MCP Apps panel. The user can edit
tables, rows, notes, priorities, milestones, links and pill display names, then
press **Save to BriefReady**. `open_brief_editor` opens an existing saved brief;
its edits are staged until **Save changes** is pressed.

Click detail names and notes to edit them inline. Enter applies a name;
Ctrl/Cmd+Enter applies notes, and Escape cancels. Clicking away also applies text.
Click a pill to rename it or change its value/color in a small popover. **Add pill**
creates a custom tag (up to 20 per detail); **Remove pill** removes a custom tag
or hides a built-in pill. The small **+ category/priority/status** control restores
a hidden built-in pill without losing its value. All changes wait for Save.

The client must support MCP Apps (`text/html;profile=mcp-app`). Unsupported
clients receive the text draft and can use the normal tools after user approval.
Claude's surrounding chat typography is unchanged; local Dazzed regular, medium
and semibold fonts from `app/fonts/` are bundled into the
BriefReady panel, without external font requests.

## Implementation

- `brief-review-tools.ts` registers the two review tools and the `ui://` resource.
- `brief-contracts.ts` shares validation and targeted change generation.
- `editor/brief-review-editor.tsx` is the reusable editor, also used by the website
  at `/dashboard/briefs/[id]/review?workspace=<workspace-id>`.
- `editor/inline-text.tsx` edits names and notes directly in tables and cards.
- `editor/inline-pills.tsx` edits display labels, colors, custom tags and hidden
  built-in pills. Canonical statuses and priorities retain their supported values.
- `editor/detail-dialog.tsx` provides additional row properties and row removal.
- `editor/mcp-editor-entry.tsx` connects the panel to the host with the official
  MCP Apps SDK. It never receives OAuth tokens or makes direct API requests.
- `scripts/build-mcp-editor.mjs` bundles the HTML, React, CSS, SDK and Dazzed into
  `public/mcp/brief-editor.html`. Dev, build and browser test scripts generate it.
- `next.config.js` includes the generated HTML in the MCP serverless function;
  `turbo.json` includes it in cached outputs so cache hits restore it too.

All new component filenames use kebab-case. The website's normal editor and
preview continue to use the same persisted brief document.

## Save behavior

Preparing and editing a draft do not persist anything. Save uses `create_brief`
with the approved payload and its creation key. If a create response is lost,
the panel locks editing and retries that exact payload/key to avoid duplicates.

Existing edits use a targeted `update_brief` request with the current version.
Row additions/removals are explicit operations. Attachments on unaffected rows
are preserved; removing a row requires a confirmation and removes its attachment
references from the brief. The panel does not upload files or change permissions.

Viewers cannot edit or save. A stale save leaves the local draft intact and offers
an explicit reload confirmation; it never silently overwrites a newer version.
Unsaved drafts live only in the open panel: closing/replacing it before saving
can lose those local changes.

## Deployment and use

1. Deploy the backend changes and web changes together. The first-release
   `202612120005_mcp_brief_writes.sql` migration must already be applied; this UI
   release adds no further migration.
2. Use a frozen workspace install and the normal build command. The MCP SDK's
   optional Bun setup script is explicitly disabled in the pnpm workspace policy.
3. Reconnect/refresh the Claude connector at `https://<your-domain>/api/mcp`.
4. Confirm its tool list contains `prepare_brief` and `open_brief_editor`.
5. Try: “Prepare a handmade clothing shopping-app brief. Show the editable panel
   and let me save it after reviewing it.”

For local UI changes, run `pnpm run build:mcp` and reopen/reload the panel after
editing; normal website review pages use Next's development updates.

## Checks

```powershell
pnpm exec playwright test tests/auth/brief-editor.spec.ts tests/auth/mcp.spec.ts tests/auth/oauth.spec.ts
pnpm run build
```

The browser test host uses the actual Apps SDK and JSON-RPC iframe handshake. It
checks staged edits, pill labels, website rendering, targeted row operations,
lost-reply retries, conflicts, and a dark narrow view-only panel. This does not
replace a live Claude connection test after deployment.
