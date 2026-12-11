import type { Workspace } from "./workspace-types";

export function getWorkspaceMembers(workspace: Workspace): string[] {
  const names = [...(workspace.members ?? []), ...workspace.briefs.flatMap((brief) => brief.members ?? [])];
  return [...new Map(names.map((name) => [name.toLowerCase(), name])).values()];
}
