"use client";

import { useMemo, useSyncExternalStore } from "react";

export type BriefAttachment = { id: string; kind: "image" | "audio"; name: string; mimeType: string; dataUrl: string };
export type BriefQuestion = { id: string; section: string; label: string; hint: string; tone?: "neutral" | "green" | "blue" | "amber" | "purple"; status?: "draft" | "in-progress" | "ready"; pillLabel?: string; statusLabel?: string; attachments?: BriefAttachment[] };
export type Brief = { id: string; title: string; request: string; category: string; createdAt: string; updatedAt?: string; answers?: Record<string, string>; questions?: BriefQuestion[]; templateName?: string; members?: string[] };
export type Source = { id: string; name: string; text: string };
type Workspace = { name: string; briefs: Brief[]; sources: Source[] };
const key = "briefready-workspace-v1";
const changed = "briefready-workspace-changed";
const empty: Workspace = { name: "My workspace", briefs: [], sources: [] };
const subscribeHydration = () => () => {};
const clientHydrated = () => true;
const serverHydrated = () => false;

function normalizeQuestion(question: BriefQuestion): BriefQuestion {
  return {
    ...question,
    pillLabel: typeof question.pillLabel === "string" ? question.pillLabel.slice(0, 40) : undefined,
    statusLabel: typeof question.statusLabel === "string" ? question.statusLabel.slice(0, 40) : undefined,
    attachments: Array.isArray(question.attachments) ? question.attachments.filter((file) => file && typeof file.id === "string" && typeof file.name === "string" && typeof file.mimeType === "string" && typeof file.dataUrl === "string" && file.dataUrl.length <= 1_500_000 && (file.kind === "image" ? /^data:image\/(png|jpeg|webp|gif);base64,/ : file.kind === "audio" ? /^data:audio\/(webm|ogg|wav|mpeg|mp4|x-wav)(;codecs=[^;,]+)?;base64,/ : /$a/).test(file.dataUrl)).slice(0, 4) : [],
  };
}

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
      briefs: Array.isArray(value.briefs) ? value.briefs.filter((brief: Brief) => brief && [brief.id, brief.title, brief.request, brief.category, brief.createdAt].every((field) => typeof field === "string")).map((brief: Brief) => ({ ...brief, members: Array.isArray(brief.members) ? [...new Set(brief.members.filter((member): member is string => typeof member === "string" && !!member.trim()).map((member) => member.trim().slice(0, 80)))].slice(0, 20) : [], templateName: typeof brief.templateName === "string" ? brief.templateName : undefined, questions: Array.isArray(brief.questions) ? brief.questions.filter((question: BriefQuestion) => question && [question.id, question.section, question.label, question.hint].every((field) => typeof field === "string")).map(normalizeQuestion) : undefined, answers: brief.answers && typeof brief.answers === "object" ? Object.fromEntries(Object.entries(brief.answers).filter((entry) => typeof entry[1] === "string")) : {} })) : [],
      sources: Array.isArray(value.sources) ? value.sources.filter((source: Source) => source && [source.id, source.name, source.text].every((field) => typeof field === "string")) : [],
    };
  } catch { return empty; }
}

export function useWorkspace() {
  const hydrated = useSyncExternalStore(subscribeHydration, clientHydrated, serverHydrated);
  const raw = useSyncExternalStore(subscribe, snapshot, () => "");
  const workspace = useMemo(() => parse(raw), [raw]);

  function save(update: Partial<Workspace>) {
    try {
      window.localStorage.setItem(key, JSON.stringify({ ...parse(snapshot()), ...update }));
      window.dispatchEvent(new Event(changed));
      return true;
    } catch { return false; }
  }

  return { workspace, save, hydrated };
}
