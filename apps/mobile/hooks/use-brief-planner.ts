import { generateId } from '@repo/core';
import type { Brief, PlanningSession, ApplicationPlan } from '@/lib/planning/types';
import { initialSession } from '@/lib/planning/current-plan';
import { flushWorkspace } from '@/store/workspace-store';
import { useEffect, useRef, useState } from 'react';
import { runPlanningJob } from '@/lib/api/planning';

export function useBriefPlanner(
  brief: Brief,
  workspaceId: string,
  onPersist: (session: PlanningSession) => boolean
) {
  const [session, setSession] = useState<PlanningSession>(() => initialSession(brief));
  const [chatPending, setChatPending] = useState(false);
  const [chatError, setChatError] = useState('');
  const [saveError, setSaveError] = useState('');
  const active = useRef<AbortController | null>(null);
  const busy = useRef(false);
  const latest = useRef(session);
  const persist = useRef(onPersist);
  const instruction = useRef('');
  useEffect(() => {
    persist.current = onPersist;
  }, [onPersist]);

  function commit(next: PlanningSession) {
    try {
      if (!persist.current(next)) throw new Error('Your changes could not be saved. Please retry.');
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Your changes could not be saved.');
      return false;
    }
    const saved = {
      ...next,
      proposalVersion: undefined,
      proposalDocument: undefined,
      appliedEditBatchId: next.editBatchId ?? next.appliedEditBatchId,
    };
    latest.current = saved;
    setSession(saved);
    setSaveError('');
    return true;
  }

  async function generate() {
    if (busy.current) return;
    busy.current = true;
    const controller = new AbortController();
    active.current?.abort();
    active.current = controller;
    if (latest.current.status !== 'generating' || latest.current.error)
      commit({ ...latest.current, status: 'generating', error: undefined });
    try {
      const result = await runPlanningJob(workspaceId, brief.id, controller.signal);
      if (!controller.signal.aborted)
        commit({
          ...latest.current,
          status: 'ready',
          plan: result.plan,
          documentEdits: result.edits,
          editBatchId: result.editBatchId,
          proposalVersion: result.baseVersion,
          proposalDocument: result.baseDocument,
          messages: [
            ...latest.current.messages,
            { id: generateId(), role: 'assistant' as const, text: result.reply },
          ].slice(-60),
        });
    } catch (error) {
      if (!controller.signal.aborted)
        commit({
          ...latest.current,
          status: 'error',
          error: error instanceof Error ? error.message : 'Could not prepare your plan.',
        });
    } finally {
      if (active.current === controller) busy.current = false;
    }
  }

  useEffect(() => {
    if (latest.current.status === 'generating') void generate();
    return () => {
      active.current?.abort();
      busy.current = false;
    };
    // A plan belongs to this mounted brief. Other updates are read through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brief.id, workspaceId]);

  async function send(text: string, retry = false) {
    if (busy.current) return;
    latest.current = brief.planning ?? latest.current;
    const plan = latest.current.plan;
    if (!plan || !text.trim() || busy.current) return;
    if (text.trim().length > 4000) {
      setChatError('Keep your message under 4,000 characters.');
      return;
    }
    busy.current = true;
    instruction.current = text.trim();
    const controller = new AbortController();
    active.current = controller;
    setChatPending(true);
    setChatError('');
    if (
      !retry &&
      !commit({
        ...latest.current,
        messages: [
          ...latest.current.messages,
          { id: generateId(), role: 'user' as const, text: text.trim() },
        ].slice(-60),
      })
    ) {
      busy.current = false;
      setChatPending(false);
      return;
    }
    try {
      const result = await runPlanningJob(
        workspaceId,
        brief.id,
        controller.signal,
        plan,
        text.trim()
      );
      if (!controller.signal.aborted) {
        const saved = commit({
          ...latest.current,
          plan: result.plan,
          documentEdits: result.edits,
          editBatchId: result.editBatchId,
          proposalVersion: result.baseVersion,
          proposalDocument: result.baseDocument,
          messages: [
            ...latest.current.messages,
            { id: generateId(), role: 'assistant' as const, text: result.reply },
          ].slice(-60),
        });
        if (saved) await flushWorkspace();
        else
          setChatError(
            'The AI response could not be applied. Retry using your latest saved brief.'
          );
      }
    } catch (error) {
      if (!controller.signal.aborted)
        setChatError(error instanceof Error ? error.message : 'Could not update your plan.');
    } finally {
      if (active.current === controller) busy.current = false;
      if (!controller.signal.aborted) setChatPending(false);
    }
  }

  return {
    session,
    chatPending,
    chatError,
    saveError,
    edit: (plan: ApplicationPlan) => {
      if (!chatPending) commit({ ...latest.current, plan });
    },
    send,
    stop: () => {
      active.current?.abort();
      busy.current = false;
      setChatPending(false);
      if (!latest.current.plan) {
        commit({
          ...latest.current,
          status: 'error',
          error: 'Planning was stopped. Your original idea is saved.',
        });
      }
    },
    retry: () => void generate(),
    retrySave: () => {
      if (commit(latest.current))
        void flushWorkspace().catch((error) =>
          setSaveError(error instanceof Error ? error.message : 'Could not save your brief.')
        );
    },
    retryChat: () => void send(instruction.current, true),
  };
}
