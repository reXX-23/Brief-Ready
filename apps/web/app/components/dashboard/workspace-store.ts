"use client";

// Compatibility entry point. Server data lives only in the account-scoped Query cache.
export { useCloudWorkspace as useWorkspace } from "../../../features/workspaces/hooks";
export type { BriefAttachment, BriefQuestion, Brief, Source, Workspace } from "./workspace-types";
