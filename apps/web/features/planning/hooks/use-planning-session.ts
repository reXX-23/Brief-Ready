"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import type { Brief } from "../../../app/components/dashboard/workspace-types";
import type { ApplicationPlan, PlanMessage, PlanProvider, PlanningSession, BriefEdit, PlanRevision } from "../types";

type State = { session: PlanningSession; chatPending: boolean; chatError: string; lastInstruction: string; saveError: string };
type Action = { type: "replace"; session: PlanningSession } | { type: "start" } | { type: "ready"; plan: ApplicationPlan; message: PlanMessage; model?: string; edits?: BriefEdit[]; editBatchId?: string } | { type: "failed"; error: string } | { type: "edit"; plan: ApplicationPlan; manualEdits?: string[] } | { type: "chat-start"; instruction: string; message?: PlanMessage } | { type: "chat-ready"; plan: ApplicationPlan; message: PlanMessage; model?: string; edits?: BriefEdit[]; editBatchId?: string } | { type: "chat-failed"; error: string } | { type: "save-error"; error: string } | { type: "approved"; at: string };
function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "replace": return { ...state, session: action.session, chatPending: false, chatError: "", saveError: "" };
    case "start": return { ...state, session: { ...state.session, status: "generating", error: undefined } };
    case "ready": return { ...state, session: { ...state.session, status: "ready", plan: action.plan, model: action.model, documentEdits: action.edits, editBatchId: action.editBatchId, error: undefined, messages: [...state.session.messages, action.message].slice(-60) } };
    case "failed": return { ...state, session: { ...state.session, status: "error", error: action.error } };
    case "edit": return { ...state, session: { ...state.session, approvedAt: undefined, manualEdits: action.manualEdits ?? state.session.manualEdits, plan: action.plan } };
    case "chat-start": return { ...state, chatPending: true, chatError: "", lastInstruction: action.instruction, session: { ...state.session, messages: action.message ? [...state.session.messages, action.message].slice(-60) : state.session.messages } };
    case "chat-ready": return { ...state, chatPending: false, chatError: "", session: { ...state.session, approvedAt: undefined, model: action.model, documentEdits: action.edits, editBatchId: action.editBatchId, plan: action.plan, messages: [...state.session.messages, action.message].slice(-60) } };
    case "chat-failed": return { ...state, chatPending: false, chatError: action.error };
    case "save-error": return { ...state, saveError: action.error };
    case "approved": return { ...state, session: { ...state.session, approvedAt: action.at } };
  }
}
const message = (role: PlanMessage["role"], text: string): PlanMessage => ({ id: crypto.randomUUID(), role, text });
const planContent = (plan?: ApplicationPlan) => JSON.stringify(plan, (key, value) => key === "section" && value === null ? undefined : value);
export function usePlanningSession(brief: Brief, onPersist: (session: PlanningSession) => Promise<boolean>, provider: PlanProvider) {
  const initialSession = useRef(brief.planning);
  const [proposal, setProposal] = useState<PlanRevision | null>(null);
  const proposalRef = useRef<PlanRevision | null>(null);
  const applying = useRef(false);
  const approving = useRef(false);
  const briefRef = useRef(brief);
  useEffect(() => { briefRef.current = brief; }, [brief]);
  const [state, dispatch] = useReducer(reducer, brief, (initial): State => ({ session: initial.planning ?? { status: "generating", messages: [message("user", initial.request)] }, chatPending: false, chatError: "", lastInstruction: initial.planning?.messages.filter((entry) => entry.role === "user").at(-1)?.text ?? "", saveError: "" }));
  const stateRef = useRef(state);
  const persistRef = useRef(onPersist);
  const generation = useRef<AbortController | null>(null);
  const chat = useRef<AbortController | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => { persistRef.current = onPersist; }, [onPersist]);
  const push = useCallback((action: Action, persist = false) => {
    const next = reducer(stateRef.current, action);
    stateRef.current = next; dispatch(action);
    if (persist) {
      return Promise.resolve().then(() => persistRef.current(next.session)).catch(() => false).then((saved) => {
        const saveAction: Action = { type: "save-error", error: saved ? "" : "Your changes are still here, but could not be saved. Please try again." };
        stateRef.current = reducer(stateRef.current, saveAction); dispatch(saveAction);
        return saved;
      });
    }
    return Promise.resolve(true);
  }, []);
  const receiveRevision = useCallback((revision: PlanRevision) => {
    const current = stateRef.current.session;
    if ((revision.edits?.length ?? 0) > 0 || planContent(revision.plan) !== planContent(current.plan)) {
      proposalRef.current = revision; setProposal(revision);
      void push({ type: "chat-failed", error: "" });
      return revision;
    } else {
      void push({ type: "replace", session: { ...current, model: revision.model,
        messages: [...current.messages, { ...message("assistant", revision.reply), briefAction: "available" as const }].slice(-60) } }, true);
    }
  }, [push]);
  const { id, request, category } = brief;
  useEffect(() => {
    if (attempt === 0 && (stateRef.current.session.plan || stateRef.current.session.status === "error")) return;
    const controller = new AbortController(); generation.current = controller;
    void provider.generate({ prompt: request, category }, controller.signal).then((result) => {
      if (!controller.signal.aborted) push({ type: "ready", plan: result.plan, model: result.model, edits: result.edits, editBatchId: result.editBatchId, message: message("assistant", result.reply) }, true);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) push({ type: "failed", error: error instanceof Error ? error.message : "Your plan could not be prepared. Your original request is preserved." }, true);
    });
    return () => controller.abort();
  }, [id, request, category, attempt, provider, push]);
  useEffect(() => () => chat.current?.abort(), []);
  useEffect(() => {
    if (!initialSession.current?.plan || !provider.resume) return;
    const controller = new AbortController();
    chat.current = controller;
    void provider.resume(controller.signal, () => { if (!controller.signal.aborted) push({ type: "chat-start", instruction: stateRef.current.lastInstruction }); }).then((revision) => {
      if (revision && !controller.signal.aborted) receiveRevision(revision);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) push({ type: "chat-failed", error: error instanceof Error ? error.message : "Could not resume generation." });
    });
    return () => controller.abort();
  }, [provider, push, receiveRevision]);
  function edit(plan: ApplicationPlan, persist = true, manualEdits?: string[]) { if (!stateRef.current.chatPending) push({ type: "edit", plan, manualEdits }, persist); }
  async function send(instruction: string, retry = false, sourceMessageId?: string) {
    const plan = stateRef.current.session.plan;
    if (!plan || stateRef.current.chatPending || applying.current || !instruction.trim()) return;
    if (/^(undo|restore|restore deleted content|undo the last chat change)[.!]?$/i.test(instruction.trim())) { await undo(); return; }
    // Keep unapplied suggestions in the conversation instead of locking the composer.
    // A new message works from the saved brief; changes still require explicit Apply.
    const pending = proposalRef.current;
    if (pending) {
      proposalRef.current = null; setProposal(null);
      void push({ type: "replace", session: { ...stateRef.current.session,
        messages: [...stateRef.current.session.messages, { ...message("assistant", pending.reply), briefAction: "available" as const }].slice(-60) } });
    }
    chat.current?.abort();
    const controller = new AbortController(); chat.current = controller;
    const saved = await push({ type: "chat-start", instruction: instruction.trim(), message: retry ? undefined : { ...message("user", sourceMessageId ? "Add this suggestion to my brief." : instruction.trim()), sourceMessageId } }, true);
    if (!saved) { push({ type: "chat-failed", error: "Save your changes before asking AI to revise the plan." }); return; }
    try {
      const revision = await provider.revise(plan, instruction, controller.signal);
      if (!controller.signal.aborted) return receiveRevision(revision);
    } catch (error: unknown) { if (!controller.signal.aborted) push({ type: "chat-failed", error: error instanceof Error ? error.message : "This change could not be applied. Try again." }); }
  }
  async function addReplyToBrief(id: string) {
    const reply = stateRef.current.session.messages.find((entry) => entry.id === id);
    if (reply?.role !== "assistant" || reply.briefAction !== "available") return;
    // The full saved reply is in history. Refer to its ID instead of truncating it
    // to the instruction field's 4,000-character limit.
    return send(`Add the suggestions from assistant message ${id} in the saved conversation to this brief. Organize its idea, features and requirements into appropriate sections and detailed rows. Reuse existing rows where applicable; do not duplicate content. Preserve unrelated content. This is a request for document edits, to preview before applying.`, false, id);
  }
  async function applyProposal() {
    const revision = proposalRef.current;
    if (!revision || applying.current) return;
    applying.current = true;
    await push({ type: "chat-start", instruction: stateRef.current.lastInstruction });
    const sourceMessageId = stateRef.current.session.messages.filter((entry) => entry.role === "user").at(-1)?.sourceMessageId;
    const next: PlanningSession = { ...stateRef.current.session, approvedAt: undefined,
      plan: revision.plan, model: revision.model, documentEdits: revision.edits,
      editBatchId: revision.editBatchId, proposalVersion: revision.baseVersion,
      messages: [...stateRef.current.session.messages.map((entry) => entry.id === sourceMessageId ? { ...entry, briefAction: "added" as const } : entry), { ...message("assistant", revision.reply), briefAction: "added" as const }].slice(-60) };
    try {
      if (await persistRef.current(next)) {
        await push({ type: "replace", session: { ...next, proposalVersion: undefined } });
        proposalRef.current = null; setProposal(null);
      } else await push({ type: "chat-failed", error: "Could not apply this preview. If the brief changed, discard it and ask again." });
    } finally { applying.current = false; }
  }
  function discardProposal() {
    if (applying.current) return;
    proposalRef.current = null; setProposal(null);
    const current = stateRef.current.session;
    void push({ type: "replace", session: { ...current,
      messages: [...current.messages, message("assistant", "Proposed changes discarded.")].slice(-60) } }, true);
  }
  async function undo() {
    const snapshot = briefRef.current.planning?.undoSnapshot;
    if (!snapshot || applying.current || stateRef.current.chatPending || proposalRef.current) return;
    applying.current = true;
    await push({ type: "chat-start", instruction: "Undo last chat change" });
    const next: PlanningSession = { ...stateRef.current.session, approvedAt: undefined,
      restoreSnapshot: snapshot, proposalVersion: briefRef.current.version,
      messages: [...stateRef.current.session.messages, message("assistant", "Restored the previous saved content.")].slice(-60) };
    try {
      if (await persistRef.current(next)) await push({ type: "replace", session: { ...next,
        restoreSnapshot: undefined, proposalVersion: undefined, plan: snapshot.plan,
        documentEdits: [], editBatchId: undefined, appliedEditBatchId: undefined,
        hiddenDetailIds: snapshot.hiddenDetailIds, manualEdits: snapshot.manualEdits } });
      else await push({ type: "chat-failed", error: "Previous content could not be restored. Reload and retry." });
    } finally { applying.current = false; }
  }
  function stop() { generation.current?.abort(); chat.current?.abort(); void provider.cancel?.(); push({ type: "failed", error: "Plan preparation was stopped. Your original idea is saved, and you can try again whenever you are ready." }, true); }
  async function retrySave() { const error = await persistRef.current(stateRef.current.session) ? "" : "Your changes still could not be saved. Please try again."; push({ type: "save-error", error }); }
  async function approve() {
    const current = stateRef.current;
    if (!current.session.plan || current.session.status !== "ready" || current.session.plan.stage === "clarifying" || current.chatPending || proposalRef.current || applying.current || approving.current) return false;
    approving.current = true;
    const at = new Date().toISOString();
    try {
      if (await persistRef.current({ ...current.session, approvedAt: at })) {
        await push({ type: "approved", at });
        return true;
      }
    } catch {
      // Keep the planner open so a failed approval can be retried.
    } finally { approving.current = false; }
    await push({ type: "save-error", error: "Approval could not be saved. Retry saving your brief." });
    return false;
  }
  return { ...state, proposal, applyProposal, discardProposal, addReplyToBrief, undo, edit, send, stop, approve, retry: () => { push({ type: "start" }); setAttempt((value) => value + 1); }, retrySave, retryChat: () => void send(stateRef.current.lastInstruction, true) };
}
