"use client";

import { useMemo, useSyncExternalStore } from "react";

export type Brief = { id: string; title: string; request: string; category: string; createdAt: string; updatedAt?: string };
export type Source = { id: string; name: string; text: string };
type Workspace = { name: string; briefs: Brief[]; sources: Source[] };
const key = "briefready-workspace-v1";
const changed = "briefready-workspace-changed";
const empty: Workspace = { name: "My workspace", briefs: [], sources: [] };

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(changed, callback);
  return () => { window.removeEventListener("storage", callback); window.removeEventListener(changed, callback); };
}

function snapshot() {
  try { return window.localStorage.getItem(key) ?? ""; } catch { return ""; }
}

function parse(raw: string): Workspace {
  try {
    const value = JSON.parse(raw);
    return {
      name: typeof value.name === "string" && value.name.trim() ? value.name : empty.name,
      briefs: Array.isArray(value.briefs) ? value.briefs.filter((brief: Brief) => brief && [brief.id, brief.title, brief.request, brief.category, brief.createdAt].every((field) => typeof field === "string")) : [],
      sources: Array.isArray(value.sources) ? value.sources.filter((source: Source) => source && [source.id, source.name, source.text].every((field) => typeof field === "string")) : [],
    };
  } catch { return empty; }
}

export function useWorkspace() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "");
  const workspace = useMemo(() => parse(raw), [raw]);

  function save(update: Partial<Workspace>) {
    try {
      window.localStorage.setItem(key, JSON.stringify({ ...parse(snapshot()), ...update }));
      window.dispatchEvent(new Event(changed));
      return true;
    } catch { return false; }
  }

  return { workspace, save };
}
