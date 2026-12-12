# Workspace data

- `api.ts`: browser API client; tokens stay in HttpOnly auth cookies.
- `hooks.ts`: TanStack Query snapshots and scoped, serialized mutations. Keys contain
  the signed-in account and workspace. Responses update only the changed record.
- `ui-store.tsx`: provider-owned Zustand store for selected workspace, sidebar state
  and error display. No persistence middleware and no workspace content in Zustand.
- `workspace-gate.tsx`: loading/retry boundary and workspace-switch draft isolation.
- `app/api/auth/workspaces/[[...path]]/route.ts`: allowed-route proxy with origin checks,
  bounded request bodies, refresh-cookie handling and safe upstream errors.

The workspace URL parameter preserves selection across reloads. Old local storage is
ignored. Brief dialogs use `AsyncForm` and awaited callbacks. Preserve `storagePath`
for existing files, and use returned server versions to save edited documents.

Database setup and limitations are documented in `backend/WORKSPACE_STORAGE.md`.
