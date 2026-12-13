"use client";

import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AuthError } from "../auth/api";
import { authUserKey, useAuthUser } from "../auth/hooks";
import type { Brief, Source } from "../../app/components/dashboard/workspace-types";
import { workspaceApi, type CloudWorkspace } from "./api";
import { useWorkspaceUi } from "./ui-store";
import { accountPlanKey } from "../plans/hooks";
import { PlanRequiredError } from "../plans/errors";

const empty: CloudWorkspace = { id: "", name: "Workspace", briefs: [], sources: [], accessMembers: [] };
const bootstrapKey = (user: string) => ["workspaces", user, "list"] as const;
export const workspaceKey = (user: string, id: string) => ["workspaces", user, "detail", id] as const;
type Write = { kind: "createBrief"; document: Brief } | { kind: "saveBrief"; document: Brief }
  | { kind: "updateBrief"; id: string; update: (current: Brief) => Brief }
  | { kind: "deleteBrief"; id: string } | { kind: "source"; source: Source }
  | { kind: "createWorkspace" | "renameWorkspace"; name: string };

export function useCloudWorkspace() {
  const { data: user } = useAuthUser();
  const userId = user?.id ?? "";
  const client = useQueryClient();
  const activeId = useWorkspaceUi((state) => state.activeId);
  const ready = useWorkspaceUi((state) => state.ready);
  const select = useWorkspaceUi((state) => state.select);
  const setError = useWorkspaceUi((state) => state.setError);
  function handleError(error: unknown) {
    if (error instanceof AuthError && error.status === 401) client.setQueryData(authUserKey, null);
  }
  const bootstrap = useQuery({
    queryKey: bootstrapKey(userId), enabled: !!userId && ready,
    queryFn: async ({ signal }) => {
      try { return await workspaceApi.bootstrap(signal); }
      catch (error) { handleError(error); throw error; }
    },
    staleTime: 60_000, refetchOnWindowFocus: false, retry: false,
  });
  const id = activeId ?? bootstrap.data?.current.id ?? "";
  const key = workspaceKey(userId, id);
  const query = useQuery({
    queryKey: key, enabled: !!userId && !!id && ready,
    queryFn: async ({ signal }) => {
      try { return await workspaceApi.get(id, signal); }
      catch (error) { handleError(error); throw error; }
    },
    initialData: () => bootstrap.data?.current.id === id ? bootstrap.data.current : undefined,
    initialDataUpdatedAt: bootstrap.dataUpdatedAt,
    staleTime: 30_000, refetchOnWindowFocus: false, retry: false,
  });
  const mutation = useMutation({
    mutationKey: ["workspace-write", userId, id], scope: { id: `workspace:${userId}:${id}` },
    retry: false, gcTime: 0,
    onMutate: () => { setError(""); },
    mutationFn: async (input: Write) => {
      if (!userId || client.getQueryData<{ id: string }>(authUserKey)?.id !== userId) throw new Error("Sign in to save your changes.");
      await client.cancelQueries({ queryKey: key });
      const snapshot = client.getQueryData<CloudWorkspace>(key);
      const currentBrief = (briefId: string) => {
        const document = snapshot?.briefs.find((brief) => brief.id === briefId);
        if (!document?.version) throw new Error("Reload the saved brief before trying again.");
        return document;
      };
      switch (input.kind) {
        case "createBrief": return { kind: "brief" as const, document: await workspaceApi.createBrief(id, input.document) };
        case "saveBrief":
          if (!input.document.version) throw new Error("Reload the saved brief before trying again.");
          return { kind: "brief" as const, document: await workspaceApi.saveBrief(id, input.document) };
        case "updateBrief": {
          const current = currentBrief(input.id);
          const document = { ...input.update(current), id: current.id, version: current.version };
          return { kind: "brief" as const, document: await workspaceApi.saveBrief(id, document) };
        }
        case "deleteBrief": await workspaceApi.deleteBrief(id, currentBrief(input.id)); return { kind: "delete" as const, id: input.id };
        case "source": return { kind: "source" as const, source: await workspaceApi.createSource(id, input.source) };
        case "renameWorkspace": return { kind: "rename" as const, summary: await workspaceApi.renameWorkspace(id, input.name) };
        case "createWorkspace": return { kind: "workspace" as const, summary: await workspaceApi.createWorkspace(input.name) };
      }
    },
    onSuccess: (result) => {
      if (client.getQueryData<{ id: string }>(authUserKey)?.id !== userId) return;
      void client.invalidateQueries({ queryKey: accountPlanKey(userId) });
      setError("");
      if (result.kind === "workspace") {
        client.setQueryData<CloudWorkspace>(workspaceKey(userId, result.summary.id), {
          ...result.summary, briefs: [], sources: [], accessMembers: [{ userId, role: "owner" }],
        });
        select(result.summary.id);
        void client.invalidateQueries({ queryKey: bootstrapKey(userId) });
        return;
      }
      client.setQueryData<CloudWorkspace>(key, (current) => {
        if (!current) return current;
        switch (result.kind) {
          case "brief": return { ...current, briefs: [result.document, ...current.briefs.filter((brief) => brief.id !== result.document.id)] };
          case "delete": return { ...current, briefs: current.briefs.filter((brief) => brief.id !== result.id) };
          case "source": return { ...current, sources: [result.source, ...current.sources.filter((source) => source.id !== result.source.id)] };
          case "rename": return { ...current, name: result.summary.name };
        }
      });
      if (result.kind === "rename") void client.invalidateQueries({ queryKey: bootstrapKey(userId) });
    },
    onError: (error) => { handleError(error); setError(error instanceof PlanRequiredError ? "" : error.message); },
  });
  async function write(input: Write) {
    try { await mutation.mutateAsync(input); return true; }
    catch { return false; }
  }
  return {
    workspace: query.data ?? empty,
    workspaces: bootstrap.data?.list ?? [],
    hydrated: !!query.data, error: query.error ?? bootstrap.error,
    isLoading: !query.data && !query.isError && !bootstrap.isError,
    isSaving: useIsMutating({ mutationKey: ["workspace-write", userId] }) > 0,
    retry: async () => { await bootstrap.refetch(); await query.refetch(); },
    selectWorkspace: select,
    createBrief: (document: Brief) => write({ kind: "createBrief", document }),
    saveBrief: async (document: Brief) => {
      try {
        const result = await mutation.mutateAsync({ kind: "saveBrief", document });
        return result.kind === "brief" ? result.document : null;
      } catch { return null; }
    },
    updateBrief: (briefId: string, update: (current: Brief) => Brief) => write({ kind: "updateBrief", id: briefId, update }),
    deleteBrief: (briefId: string) => write({ kind: "deleteBrief", id: briefId }),
    createSource: (source: Source) => write({ kind: "source", source }),
    createWorkspace: async (name: string) => {
      try {
        const result = await mutation.mutateAsync({ kind: "createWorkspace", name });
        return result.kind === "workspace" ? result.summary.id : null;
      } catch { return null; }
    },
    renameWorkspace: (name: string) => write({ kind: "renameWorkspace", name }),
  };
}
