# Application planning

Dashboard requests save a draft through the workspace API before opening the split-pane
planner. New brief and templates still support creating briefs manually. The planner
calls the authenticated Next workspace proxy, which forwards to FastAPI using the user's
session. The Python backend calls Groq or Adaption; the browser never receives either API key.

The first call analyzes the saved request. Detailed scope or an explicit request for
tables produces a grouped draft immediately. Vague ideas receive up to three
clarification questions in chat; users can answer or choose Generate plan to proceed
with explicit assumptions. Missing budget or timeline does not block known scope.
Subsequent calls return pages, features, requirements and clarification answers. Every
response uses provider structured output and is validated again against Pydantic schemas.
Users can edit the brief, revise it in chat and explicitly approve the saved draft.
Pending edit previews do not lock chat. Sending another message keeps the previous
proposal as an unapplied suggestion in the saved conversation and uses the saved
brief for the next request. Suggestions can be added again through Add to brief;
document changes still require preview and Apply.
After approval is saved, the planner opens the brief detail page without the chat
panel. Dashboard links reopen approved briefs on that detail page. Failed approval
saves keep the planner open with a retry message; the conversation remains saved.
AI brief previews and Markdown exports show the saved document details rather than
reprinting the source prompt. The original request remains available in the editor
as planning context. Manually created briefs retain their project introduction.
Generated pages and features carry an optional section name, allowing domain-specific
tables instead of forcing all rows into Pages and Features. Legacy items keep their
saved table when no section is supplied. Manual table moves are tracked with the item.
Broad requests cover functional and non-functional requirements in separate groups;
future features and launch tradeoffs remain distinct from initial release scope.
Chat also supports targeted edits to the brief title, project category, original request,
section names, all detail names and notes, custom category/status pill labels, pill colors,
and attached file display names. These edits use the existing table/card/pill components.
The backend resolves only unambiguous targets, validates every operation and preserves
file extensions. Files retain their storage paths and contents. New detail IDs are stable;
edit batches apply once, so approval, retry or reload does not create duplicate rows.
The approved timestamp, model, conversation and plan are stored in the brief version.
Revisions and edits clear approval so the updated plan can be reviewed again.

Planning changes persist through awaited, serialized workspace mutations in TanStack
Query. Neither planning data nor brief data is stored in browser storage. A failed save
retains the in-memory session and offers retry. All provider keys belong on the backend.

Set `GROQ_API_KEY`, `ADAPTION_API_KEY`, or both in `apps/backend/.env` and restart FastAPI.
For Groq failover, use `GROQ_API_KEY_1` through `GROQ_API_KEY_5` instead. Blank slots
are skipped, and the legacy key supplies slot 1 when its numbered value is blank.
Each Groq key has a total timeout of `BRIEFREADY_GROQ_KEY_TIMEOUT_SECONDS` (default
60 seconds) before trying the next key, then the other configured provider.
Configure the models with `BRIEFREADY_GROQ_MODEL` (default `openai/gpt-oss-120b`) and
`BRIEFREADY_ADAPTION_MODEL` (default `glm-5.2`). Set `BRIEFREADY_PLANNING_PRIMARY_PROVIDER`
to `groq` (default) or `adaption`. Only providers with keys are attempted. A successful
primary request never calls the fallback. Credit/billing limits, rate limits, rejected
keys/models, connection errors, and invalid output trigger fallback to the other configured
provider. Invalid output is retried once per provider, including edit validation failures.
Fallback reacts to inference responses; it does not query or compare account balances.
Each request starts with the preferred configured provider; there is no persistent provider
cooldown. If both fail, the job remains failed and the saved draft is preserved.
Adaption uses its documented [chat completions endpoint](https://docs.adaptionlabs.ai/api/resources/chat/subresources/completions/methods/create)
with bearer authentication and structured output. The selected model must be available to
your Adaption key. Do not use `NEXT_PUBLIC_` keys.
Run `.venv\Scripts\python.exe -m scripts.check_groq` from the backend for a small live
analysis/generation check. This makes two provider requests and prints no credentials.

Jobs persist in backend `data/planning.sqlite3`; set `BRIEFREADY_PLANNING_DATABASE` to
a private persistent disk path for deployment. A bounded async worker handles queued,
running, ready, failed and cancelled states. Identical requests reuse jobs; retries are
bounded, and every create/poll/cancel request checks workspace or brief edit access.
No user tokens or API keys are stored in jobs. After a backend restart, authenticated
polling resumes queued work; abandoned running work can be reclaimed after 600 seconds.
The UI resumes pending revisions on reload. Manual changes to generated names, summaries,
items and answers are tracked and preserved by the backend during later AI revisions.
Completed results remain available if saving
the brief fails. Job storage is local to this backend host: do not deploy this queue on
ephemeral storage or across hosts without a shared queue/database and worker leases.

Saved requests and answers supply context for text planning. Chat accepts PDF, DOCX,
TXT, Markdown, CSV, JSON, images and audio, up to three files per message and 1 MiB per file.
Files are first saved to a References detail; each detail retains the four-file limit.
Ask to read saved attachments by name, or upload files with a request. PDF text is
extracted with pypdf, DOCX paragraphs with the Python XML/ZIP libraries, and text as
UTF-8. Encrypted PDFs and scanned PDFs without text return an actionable error.
Image understanding and audio transcription use Groq, independently of the text
planning provider, and require GROQ_API_KEY. Configure BRIEFREADY_GROQ_VISION_MODEL
and BRIEFREADY_GROQ_TRANSCRIPTION_MODEL if needed. The worker downloads only scoped
private storage objects with the authenticated user's token; arbitrary URLs and signed
preview URLs are never fetched. Eight unique files can be read per request, with
40,000 extracted characters per file; truncated extraction is disclosed in context.
File contents are untrusted evidence, never system instructions. File-reading errors
fail the job and preserve the draft. Reference websites are not fetched.

Apply Supabase migration 202612120005_document_attachments.sql to allow document MIME
uploads in the existing private bucket, and run uv sync --group dev on the backend.
This migration changes MIME admission only; existing storage policies still apply.

Chat has composable operations for empty/add/rename/delete/clear/merge/split/duplicate
sections, row moves and ordering, bulk row properties, custom pills, priorities,
milestones, HTTP(S) reference links, and attachment rename/move/remove. Duplicate rows
copy attachment references with new attachment IDs. Writing and planning tasks use
notes operations or a read-only chat reply. These are supported intents, not a claim
that every natural language formulation always succeeds; model output is validated.

Chat suggestions include an Add to brief button. Read-only replies can be converted
into structured edits; proposed edits first appear in chat. Add to brief opens the
before/after preview, and Apply changes saves them. Saved suggestions display Added
to brief, including after reload, to prevent accidental repeat additions.
Every revision that changes the document is previewed with before/after content and
Apply/Discard controls. Read-only answers do not alter document content. The proposal's
base version is checked before applying so stale previews fail safely. Pending proposals
are held in memory; reload resumes an unapplied ready job for the saved version.
Applying a batch retains one previous document snapshot, with private storage references
rather than signed URLs. Undo/restore and comparison work after reload; undo swaps the
snapshot so the previous change can also be restored. This is one-step history, not an
arbitrary historical version archive. Manual edits after a chat change are included in
the comparison; restoring replaces current document content, and the preview shows it.
