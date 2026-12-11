# Application planning

Dashboard requests save a draft through the workspace API before opening the split-pane
planner. New brief and templates still support creating briefs manually. The planner
calls the authenticated Next workspace proxy, which forwards to FastAPI using the user's
session. The Python backend calls Groq; the browser never receives its API key.

The first call analyzes the saved request and asks up to three clarification questions.
Users answer in chat or choose Generate plan to proceed with explicit assumptions.
Subsequent calls return pages, features, requirements and clarification answers. Every
response uses Groq structured output and is validated again against Pydantic schemas.
Users can edit the brief, revise it in chat and explicitly approve the saved draft.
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

Set `GROQ_API_KEY` in `apps/backend/.env` and restart FastAPI. Configure the model with
`BRIEFREADY_GROQ_MODEL` (default `openai/gpt-oss-120b`). Do not use `NEXT_PUBLIC_` keys.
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

Saved text requests and detail answers supply the context. Uploaded text sources and
reference URLs added to the dashboard prompt are preserved there. This implementation
does not fetch reference websites, perform tool-based research, transcribe audio or read
image/PDF contents. No research is mixed into the final structured generation call.
