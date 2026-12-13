import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { normalizePlanningSession } from '@repo/core';
import type { Brief, BriefQuestion, SetupData, Source, Workspace } from '@repo/core';

export type { BriefAttachment, BriefQuestion, Brief, Source, Workspace } from '@repo/core';

let WORKSPACE_KEY = 'briefready-workspace-v1';
let ONBOARDING_KEY = 'briefready-onboarding-v1';
let ownerId: string | null = null;
let hydrationVersion = 0;

const EMPTY_WORKSPACE: Workspace = { name: 'My workspace', briefs: [], sources: [] };

type StoreState = {
  raw: string;
  hydrated: boolean;
  onboarded: boolean;
  welcomePending: boolean;
  profile: SetupData;
};

const DEFAULT_PROFILE: SetupData = { name: '', dob: '', role: '', workspace: '' };

let state: StoreState = {
  raw: '',
  hydrated: false,
  onboarded: false,
  welcomePending: false,
  profile: DEFAULT_PROFILE,
};

let hydrationPromise: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return state;
}

function normalizeQuestion(question: BriefQuestion): BriefQuestion {
  return {
    ...question,
    pillLabel: typeof question.pillLabel === 'string' ? question.pillLabel.slice(0, 40) : undefined,
    statusLabel:
      typeof question.statusLabel === 'string' ? question.statusLabel.slice(0, 40) : undefined,
    attachments: Array.isArray(question.attachments)
      ? question.attachments
          .filter(
            (file) =>
              file &&
              typeof file.id === 'string' &&
              typeof file.name === 'string' &&
              typeof file.mimeType === 'string' &&
              typeof file.dataUrl === 'string' &&
              file.dataUrl.length <= 2_500_000 &&
              (file.kind === 'image' || file.kind === 'audio')
          )
          .slice(0, 4)
      : [],
  };
}

function parseWorkspace(raw: string): Workspace {
  if (!raw) return EMPTY_WORKSPACE;
  try {
    const value = JSON.parse(raw);
    return {
      name: typeof value.name === 'string' && value.name.trim() ? value.name : EMPTY_WORKSPACE.name,
      briefs: Array.isArray(value.briefs)
        ? value.briefs
            .filter(
              (brief: Brief) =>
                brief &&
                [brief.id, brief.title, brief.request, brief.category, brief.createdAt].every(
                  (field) => typeof field === 'string'
                )
            )
            .map((brief: Brief) => ({
              ...brief,
              planning: normalizePlanningSession(brief.planning),
              members: Array.isArray(brief.members)
                ? [
                    ...new Set(
                      brief.members
                        .filter(
                          (member): member is string =>
                            typeof member === 'string' && !!member.trim()
                        )
                        .map((member) => member.trim().slice(0, 80))
                    ),
                  ].slice(0, 20)
                : [],
              templateName: typeof brief.templateName === 'string' ? brief.templateName : undefined,
              questions: Array.isArray(brief.questions)
                ? brief.questions
                    .filter(
                      (question: BriefQuestion) =>
                        question &&
                        [question.id, question.section, question.label, question.hint].every(
                          (field) => typeof field === 'string'
                        )
                    )
                    .map(normalizeQuestion)
                : undefined,
              answers:
                brief.answers && typeof brief.answers === 'object'
                  ? Object.fromEntries(
                      Object.entries(brief.answers).filter((entry) => typeof entry[1] === 'string')
                    )
                  : {},
            }))
        : [],
      sources: Array.isArray(value.sources)
        ? value.sources.filter(
            (source: Source) =>
              source &&
              [source.id, source.name, source.text].every((field) => typeof field === 'string')
          )
        : [],
    };
  } catch {
    return EMPTY_WORKSPACE;
  }
}

export function hydrateWorkspaceStore(): Promise<void> {
  if (state.hydrated) return Promise.resolve();
  if (hydrationPromise) return hydrationPromise;
  const version = hydrationVersion;
  hydrationPromise = Promise.all([
    AsyncStorage.getItem(WORKSPACE_KEY),
    AsyncStorage.getItem(ONBOARDING_KEY),
  ])
    .then(([workspaceRaw, onboardingRaw]) => {
      if (version !== hydrationVersion) return;
      let onboarded = false;
      let welcomePending = false;
      let profile = DEFAULT_PROFILE;
      if (onboardingRaw) {
        try {
          const parsed = JSON.parse(onboardingRaw);
          onboarded = parsed?.onboarded === true;
          welcomePending =
            parsed?.welcomePending === true ||
            (parsed?.welcomePending === undefined &&
              onboarded &&
              parseWorkspace(workspaceRaw ?? '').briefs.length === 0);
          if (parsed?.profile && typeof parsed.profile === 'object') {
            profile = {
              name: typeof parsed.profile.name === 'string' ? parsed.profile.name : '',
              dob: typeof parsed.profile.dob === 'string' ? parsed.profile.dob : '',
              role: typeof parsed.profile.role === 'string' ? parsed.profile.role : '',
              workspace:
                typeof parsed.profile.workspace === 'string' ? parsed.profile.workspace : '',
            };
          }
        } catch {
          onboarded = false;
        }
      }
      state = {
        raw: workspaceRaw ?? '',
        hydrated: true,
        onboarded,
        welcomePending,
        profile,
      };
      emit();
    })
    .catch(() => {
      if (version !== hydrationVersion) return;
      state = { ...state, hydrated: true };
      emit();
    });
  return hydrationPromise;
}

export function bindWorkspaceUser(userId: string | null): Promise<void> {
  if (ownerId === userId) return hydrateWorkspaceStore();
  ownerId = userId;
  hydrationVersion++;
  WORKSPACE_KEY = `briefready-workspace-v1${userId ? `-${userId}` : ''}`;
  ONBOARDING_KEY = `briefready-onboarding-v1${userId ? `-${userId}` : ''}`;
  hydrationPromise = null;
  state = {
    raw: '',
    hydrated: false,
    onboarded: false,
    welcomePending: false,
    profile: DEFAULT_PROFILE,
  };
  emit();
  return hydrateWorkspaceStore();
}

export function syncWorkspaceProfile(profile: SetupData, onboarded: boolean): void {
  if (JSON.stringify(state.profile) === JSON.stringify(profile) && state.onboarded === onboarded)
    return;
  const welcomePending =
    state.welcomePending ||
    (onboarded && !state.onboarded && parseWorkspace(state.raw).briefs.length === 0);
  state = { ...state, profile, onboarded, welcomePending };
  void AsyncStorage.setItem(
    ONBOARDING_KEY,
    JSON.stringify({ profile, onboarded, welcomePending })
  ).catch(() => {});
  const workspace = parseWorkspace(state.raw);
  if (profile.workspace.trim() && workspace.name === EMPTY_WORKSPACE.name) {
    state = { ...state, raw: JSON.stringify({ ...workspace, name: profile.workspace.trim() }) };
    void AsyncStorage.setItem(WORKSPACE_KEY, state.raw).catch(() => {});
  }
  emit();
}

export function useWorkspace() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    void hydrateWorkspaceStore();
  }, []);

  const workspace = useMemo(() => parseWorkspace(snapshot.raw), [snapshot.raw]);

  function save(update: Partial<Workspace>): boolean {
    try {
      const next = { ...parseWorkspace(state.raw), ...update };
      const serialized = JSON.stringify(next);
      state = { ...state, raw: serialized };
      emit();
      void AsyncStorage.setItem(WORKSPACE_KEY, serialized).catch(() => {
        // Storage write failed asynchronously; in-memory state remains intact.
      });
      return true;
    } catch {
      return false;
    }
  }

  function updateBrief(id: string, update: (brief: Brief) => Brief): boolean {
    const latest = parseWorkspace(state.raw);
    if (!latest.briefs.some((brief) => brief.id === id)) return false;
    return save({
      briefs: latest.briefs.map((brief) => (brief.id === id ? update(brief) : brief)),
    });
  }

  function completeOnboarding(profile: SetupData): void {
    const workspaceName =
      profile.workspace.trim() || state.profile.workspace || EMPTY_WORKSPACE.name;
    const welcomePending =
      state.welcomePending || (!state.onboarded && parseWorkspace(state.raw).briefs.length === 0);
    state = { ...state, onboarded: true, welcomePending, profile };
    save({ name: workspaceName });
    void AsyncStorage.setItem(
      ONBOARDING_KEY,
      JSON.stringify({ onboarded: true, welcomePending, profile })
    ).catch(() => {});
    emit();
  }

  function dismissWelcome(): void {
    state = { ...state, welcomePending: false };
    void AsyncStorage.setItem(
      ONBOARDING_KEY,
      JSON.stringify({ onboarded: state.onboarded, welcomePending: false, profile: state.profile })
    ).catch(() => {});
    emit();
  }

  function resetOnboarding(): void {
    state = { ...state, onboarded: false, welcomePending: false };
    void AsyncStorage.setItem(
      ONBOARDING_KEY,
      JSON.stringify({ onboarded: false, profile: state.profile })
    ).catch(() => {});
    emit();
  }

  return {
    workspace,
    save,
    updateBrief,
    hydrated: snapshot.hydrated,
    ownerId,
    onboarded: snapshot.onboarded,
    welcomePending: snapshot.welcomePending,
    profile: snapshot.profile,
    completeOnboarding,
    dismissWelcome,
    resetOnboarding,
  };
}
