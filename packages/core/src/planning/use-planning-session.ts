import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import type { ApplicationPlan, PlanMessage, PlanProvider, PlanningSession } from "../types/planning";
import type { Brief } from "../types/workspace";
import { generateId } from "../utils/id";
import { demoPlanProvider } from "./demo-plan-provider";

type State = {
  session: PlanningSession;
  chatPending: boolean;
  chatError: string;
  lastInstruction: string;
  saveError: string;
};

type Action =
  | { type: "start" }
  | { type: "ready"; plan: ApplicationPlan; message: PlanMessage }
  | { type: "failed"; error: string }
  | { type: "edit"; plan: ApplicationPlan }
  | { type: "chat-start"; instruction: string; message?: PlanMessage }
  | { type: "chat-ready"; plan: ApplicationPlan; message: PlanMessage }
  | { type: "chat-failed"; error: string }
  | { type: "save-error"; error: string };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "start":
      return { ...state, session: { ...state.session, status: "generating", error: undefined } };
    case "ready":
      return {
        ...state,
        session: {
          ...state.session,
          status: "ready",
          plan: action.plan,
          error: undefined,
          messages: [...state.session.messages, action.message].slice(-60),
        },
      };
    case "failed":
      return { ...state, session: { ...state.session, status: "error", error: action.error } };
    case "edit":
      return { ...state, session: { ...state.session, plan: action.plan } };
    case "chat-start":
      return {
        ...state,
        chatPending: true,
        chatError: "",
        lastInstruction: action.instruction,
        session: {
          ...state.session,
          messages: action.message ? [...state.session.messages, action.message].slice(-60) : state.session.messages,
        },
      };
    case "chat-ready":
      return {
        ...state,
        chatPending: false,
        chatError: "",
        session: {
          ...state.session,
          plan: action.plan,
          messages: [...state.session.messages, action.message].slice(-60),
        },
      };
    case "chat-failed":
      return { ...state, chatPending: false, chatError: action.error };
    case "save-error":
      return { ...state, saveError: action.error };
  }
}

const createMessage = (role: PlanMessage["role"], text: string): PlanMessage => ({ id: generateId(), role, text });

export function usePlanningSession(
  brief: Brief,
  onPersist: (session: PlanningSession) => boolean,
  provider: PlanProvider = demoPlanProvider
) {
  const initialSession = useRef(brief.planning);
  const [state, dispatch] = useReducer(
    reducer,
    brief,
    (initial): State => ({
      session: initial.planning ?? { status: "generating", messages: [createMessage("user", initial.request)] },
      chatPending: false,
      chatError: "",
      lastInstruction: "",
      saveError: "",
    })
  );
  const stateRef = useRef(state);
  const persistRef = useRef(onPersist);
  const generation = useRef<AbortController | null>(null);
  const chat = useRef<AbortController | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    persistRef.current = onPersist;
  }, [onPersist]);

  const push = useCallback((action: Action, persist = false) => {
    const next = reducer(stateRef.current, action);
    stateRef.current = next;
    dispatch(action);
    if (persist) {
      const error = persistRef.current(next.session)
        ? ""
        : "Your changes are still here, but could not be saved. Free some device storage, then retry saving.";
      const saveAction: Action = { type: "save-error", error };
      stateRef.current = reducer(stateRef.current, saveAction);
      dispatch(saveAction);
    }
  }, []);

  const { id, request, category } = brief;

  useEffect(() => {
    if (attempt === 0 && (initialSession.current?.plan || initialSession.current?.status === "error")) return;
    const controller = new AbortController();
    generation.current = controller;
    void provider
      .generate({ prompt: request, category }, controller.signal)
      .then((plan) => {
        if (!controller.signal.aborted)
          push(
            {
              type: "ready",
              plan,
              message: createMessage(
                "assistant",
                "Your demo application plan is ready. Review the selected pages and features, then use this chat for focused changes. The questions below help clarify what belongs in your first release."
              ),
            },
            true
          );
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          push(
            {
              type: "failed",
              error: error instanceof Error ? error.message : "Your plan could not be prepared. Your original request is preserved.",
            },
            true
          );
      });
    return () => controller.abort();
  }, [id, request, category, attempt, provider, push]);

  useEffect(() => () => chat.current?.abort(), []);

  function edit(plan: ApplicationPlan) {
    if (!stateRef.current.chatPending) push({ type: "edit", plan }, true);
  }

  async function send(instruction: string, retry = false) {
    const current = stateRef.current;
    if (!current.session.plan || current.chatPending || !instruction.trim()) return;
    const controller = new AbortController();
    chat.current = controller;
    push(
      {
        type: "chat-start",
        instruction: instruction.trim(),
        message: retry ? undefined : createMessage("user", instruction.trim()),
      },
      true
    );
    try {
      const revision = await provider.revise(current.session.plan, instruction, controller.signal);
      if (!controller.signal.aborted)
        push({ type: "chat-ready", plan: revision.plan, message: createMessage("assistant", revision.reply) }, true);
    } catch (error: unknown) {
      if (!controller.signal.aborted)
        push({
          type: "chat-failed",
          error: error instanceof Error ? error.message : "This change could not be applied. Try again.",
        });
    }
  }

  function stop() {
    generation.current?.abort();
    push(
      {
        type: "failed",
        error: "Plan preparation was stopped. Your original idea is saved, and you can try again whenever you are ready.",
      },
      true
    );
  }

  function retrySave() {
    const error = persistRef.current(stateRef.current.session)
      ? ""
      : "Your changes still could not be saved. Free some device storage and try again.";
    push({ type: "save-error", error });
  }

  return {
    ...state,
    edit,
    send,
    stop,
    retry: () => {
      push({ type: "start" }, true);
      setAttempt((value) => value + 1);
    },
    retrySave,
    retryChat: () => void send(stateRef.current.lastInstruction, true),
  };
}
