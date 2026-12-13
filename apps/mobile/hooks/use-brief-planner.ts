import { generateId, type Brief, type PlanningSession, type ApplicationPlan } from '@repo/core';
import { useEffect, useRef, useState } from 'react';
import { runPlanningJob } from '@/lib/api/planning';

export function useBriefPlanner(
  brief: Brief,
  workspaceId: string,
  onPersist: (session: PlanningSession) => boolean
) {
  const [session, setSession] = useState<PlanningSession>(
    brief.planning ?? { status: 'generating', messages: [] }
  );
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
    latest.current = next;
    setSession(next);
    setSaveError(persist.current(next) ? '' : 'Your changes could not be saved. Please retry.');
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
    const plan = latest.current.plan;
    if (!plan || !text.trim() || busy.current) return;
    busy.current = true;
    instruction.current = text.trim();
    const controller = new AbortController();
    active.current = controller;
    setChatPending(true);
    setChatError('');
    if (!retry)
      commit({
        ...latest.current,
        messages: [
          ...latest.current.messages,
          { id: generateId(), role: 'user' as const, text: text.trim() },
        ].slice(-60),
      });
    try {
      const result = await runPlanningJob(
        workspaceId,
        brief.id,
        controller.signal,
        plan,
        text.trim()
      );
      if (!controller.signal.aborted)
        commit({
          ...latest.current,
          plan: result.plan,
          messages: [
            ...latest.current.messages,
            { id: generateId(), role: 'assistant' as const, text: result.reply },
          ].slice(-60),
        });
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
      commit({
        ...latest.current,
        status: 'error',
        error: 'Planning was stopped. Your original idea is saved.',
      });
    },
    retry: () => void generate(),
    retrySave: () => commit(latest.current),
    retryChat: () => void send(instruction.current, true),
  };
}
