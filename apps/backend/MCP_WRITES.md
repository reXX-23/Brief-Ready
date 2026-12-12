# Editable briefs through MCP

The `/api/mcp` server exposes `list_workspaces`, `get_brief_rules`, `create_brief`
and targeted `update_brief`, alongside `list_briefs`, `read_brief` and `whoami`.
Claude/Gemini supplies the conversation; BriefReady validates and saves the document.
No provider key is needed for these tools. The client must support and connect to
the existing authenticated MCP endpoint.

## Deployment

Apply `supabase/migrations/202612120005_mcp_brief_writes.sql` after the existing
workspace and invitation migrations. Deploy the backend and web server together.
Set `BRIEFREADY_APP_URL` to your web origin so returned editor/preview links point
to the correct deployment. Refresh the tool list or reconnect your MCP client.
The migration has not been applied automatically.

## Conversation flow

1. Read `get_brief_rules`, then `list_workspaces` and choose `can_create=true`.
2. Clarify essential missing requirements; draft grouped details in conversation.
3. Show the draft and obtain approval before calling `create_brief`.
4. Keep one unique `idempotency_key` for that approved creation and all exact retries.
5. Return the saved version and editor/preview links.
6. For later edits, read the current brief, review the proposed change, then call
   `update_brief` with `expected_version` and the target row IDs.

Review is a conversation rule advertised by server instructions and tool descriptions.
The API enforces authentication, permissions, schemas, retry safety and versions;
it does not independently prove that a human reviewed the assistant's draft.

Example `create_brief` arguments:

```json
{
  "workspace_id": "<UUID from list_workspaces>",
  "idempotency_key": "shopping-app-approved-1",
  "title": "Handmade shopping app",
  "request": "A shopping application for handmade clothes",
  "category": "App",
  "sections": ["Features", "Questions"],
  "details": [
    {
      "id": "shopping-cart",
      "section": "Features",
      "label": "Shopping cart",
      "notes": "Keep cart items across sessions.",
      "priority": "Must-have",
      "milestone": "Phase 1"
    }
  ]
}
```

Notes map to `answers[detail.id]`; detail rows map to `questions`. This uses the
existing web Table/Cards editor and preview rather than a second brief format.

Example targeted update:

```json
{
  "brief_id": "<saved UUID>",
  "expected_version": 1,
  "details": [
    {
      "detail_id": "shopping-cart",
      "changes": { "priority": "Must-have", "milestone": "Phase 1" }
    }
  ]
}
```

Omitted properties, notes, links, rows, and stored attachment references are preserved.
Use `null` to clear optional row properties, and `[]` to clear links. File capabilities
are excluded from MCP responses. Writes use the requesting user's token, never an
admin key. Workspace editors can create; authorized brief guest editors can update.

Creation retries are scoped to user, workspace and key. The database serializes
concurrent retries and returns the same brief at its current version. Different
content with an already used key returns 409; a deleted original returns 410.
Updates use the existing atomic versioned save RPC, so conflicting writes return
409. Reread and review before retrying; never blindly change the version number.

Updates also accept explicit `add_details`, `remove_detail_ids` and `sections`.
Each row can be targeted only once per request; all operations save atomically
against `expected_version`. Removing generated plan rows also updates their plan
entries and hidden-row IDs so a later plan reconciliation does not restore them.
Reads now include `can_edit` so the interactive editor can disable viewer writes.

The interactive review panel is documented in
[the web MCP guide](../web/features/mcp/README.md). It opens unsaved drafts with
`prepare_brief` and saved documents with `open_brief_editor`; writes happen only
when the user presses the panel's Save button.

This release excludes attachment writes, permission changes, arbitrary property
types and column customization.
The mobile app's existing local workspace store is not connected to cloud MCP data.

## Verification

```powershell
uv run --locked pytest tests/test_mcp.py tests/test_mcp_writes.py tests/test_workspaces.py
```

`web/tests/auth/oauth.spec.ts` checks the official SDK's create → retry → targeted
edit → editor → preview path against the synthetic test backend. Backend mock tests
cover validation, permissions, revocation, attachment preservation and stale saves.

For real SQL/RLS and concurrent retries, use a development Supabase with all
migrations applied and the existing live-test settings, then explicitly opt in:

```powershell
$env:BRIEFREADY_RUN_WORKSPACE_LIVE_TESTS = '1'
uv run --locked pytest tests/test_mcp_live.py -q
```

The live test creates random test users/workspaces and cleans up those resources.
