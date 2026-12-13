import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { normalizePlanningSession } from '@repo/core';
import type { BriefQuestion, SetupData, Source } from '@repo/core';
import {
  workspaceApi,
  type WorkspaceSummary,
  type VersionedBrief as Brief,
  type SyncedWorkspace as Workspace,
} from '@/lib/api/workspaces';

export type { BriefAttachment, BriefQuestion, Brief, Source, Workspace } from '@repo/core';

let WORKSPACE_KEY = 'briefready-workspace-v1';
let ONBOARDING_KEY = 'briefready-onboarding-v1';
let ownerId: string | null = null;
let hydrationVersion = 0;
let cloudId: string | null = null;
let baseline: Workspace | null = null;
let cloudReady = false;
let canEditWorkspace = false;
let cloudLoading = false;
let cloudSaving = false;
let cloudError = '';
let cloudConflict = false;
let workspaceList: WorkspaceSummary[] = [];
let cloudTask: Promise<void> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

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

function notifyCloud() {
  state = { ...state };
  emit();
}

function writeWorkspace(workspace: Workspace) {
  const generation = hydrationVersion;
  state = {
    ...state,
    raw: JSON.stringify({
      ...workspace,
      _cloud: { id: cloudId, baseline, canEdit: canEditWorkspace },
    }),
  };
  emit();
  // Capture the account-specific key before starting the asynchronous write.
  void AsyncStorage.setItem(WORKSPACE_KEY, state.raw).catch(() => {
    if (generation !== hydrationVersion) return;
    cloudError = 'Could not cache your changes on this device. Keep the app open and retry saving.';
    notifyCloud();
  });
}

const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function mergeSavedBrief(local: Brief, submitted: Brief, saved: Brief): Brief {
  if (equal(local, submitted)) return saved;
  return {
    ...local,
    version: saved.version,
    questions: local.questions?.map((question) => ({
      ...question,
      attachments: question.attachments?.map((file) => {
        const original = submitted.questions
          ?.find((q) => q.id === question.id)
          ?.attachments?.find((f) => f.id === file.id);
        const uploaded = saved.questions
          ?.find((q) => q.id === question.id)
          ?.attachments?.find((f) => f.id === file.id);
        return uploaded && equal(file, original) ? uploaded : file;
      }),
    })),
  };
}

/** Serialize writes and use the server version so fast edits never race each other. */
export async function flushWorkspace(): Promise<void> {
  if (cloudTask) return cloudTask;
  if (!ownerId || !cloudId || !baseline) return;
  const generation = hydrationVersion;
  const id = cloudId;
  let failedAction = '';
  const currentAccount = () => generation === hydrationVersion;
  cloudSaving = true;
  cloudError = '';
  cloudConflict = false;
  notifyCloud();
  cloudTask = (async () => {
    while (currentAccount() && baseline) {
      const local = parseWorkspace(state.raw);
      const previous: Workspace = baseline;
      // Saved edits and deletions must not wait behind a rejected new brief.
      const edited = local.briefs.find(
        (brief) =>
          previous.briefs.some((b) => b.id === brief.id) &&
          !equal(
            brief,
            previous.briefs.find((b) => b.id === brief.id)
          )
      );
      const changed =
        edited ?? local.briefs.find((brief) => !previous.briefs.some((b) => b.id === brief.id));
      const removed = previous.briefs.find((brief) => !local.briefs.some((b) => b.id === brief.id));
      if (removed) {
        failedAction = `Could not delete "${removed.title}".`;
        await workspaceApi.deleteBrief(id, removed);
        if (!currentAccount()) return;
        baseline = { ...previous, briefs: previous.briefs.filter((b) => b.id !== removed.id) };
        writeWorkspace(parseWorkspace(state.raw));
      } else if (changed) {
        const before = previous.briefs.find((b) => b.id === changed.id);
        failedAction = `Could not ${before ? 'save' : 'create'} "${changed.title}".`;
        const response = before
          ? await workspaceApi.saveBrief(id, changed, before.version!)
          : await workspaceApi.createBrief(id, changed);
        const saved = parseWorkspace(JSON.stringify({ ...EMPTY_WORKSPACE, briefs: [response] }))
          .briefs[0];
        if (!currentAccount()) return;
        baseline = {
          ...previous,
          briefs: [saved, ...previous.briefs.filter((b) => b.id !== saved.id)],
        };
        const latest = parseWorkspace(state.raw);
        writeWorkspace({
          ...latest,
          briefs: latest.briefs.map((b) =>
            b.id !== saved.id ? b : mergeSavedBrief(b, changed, saved)
          ),
        });
      } else if (local.name !== previous.name) {
        failedAction = 'Could not rename this workspace.';
        await workspaceApi.rename(id, local.name);
        if (!currentAccount()) return;
        baseline = { ...previous, name: local.name };
        writeWorkspace(parseWorkspace(state.raw));
      } else {
        const source = local.sources.find((s) => !previous.sources.some((b) => b.id === s.id));
        if (!source) break;
        failedAction = `Could not add "${source.name}".`;
        const saved = await workspaceApi.createSource(id, source);
        if (!currentAccount()) return;
        baseline = { ...previous, sources: [...previous.sources, saved] };
        writeWorkspace(parseWorkspace(state.raw));
      }
    }
  })()
    .catch((error: unknown) => {
      if (currentAccount()) {
        cloudError =
          `${failedAction} ${error instanceof Error ? error.message : 'Please try again.'}`.trim();
        cloudConflict = error instanceof Error && 'status' in error && error.status === 409;
        notifyCloud();
      }
      throw error;
    })
    .finally(() => {
      if (currentAccount()) {
        cloudTask = null;
        cloudSaving = false;
        notifyCloud();
      }
    });
  return cloudTask;
}

export async function refreshWorkspace(
  workspaceId?: string,
  discardChanges = false
): Promise<void> {
  if (!ownerId || cloudLoading) return;
  const generation = hydrationVersion;
  cloudLoading = true;
  cloudError = '';
  notifyCloud();
  try {
    let syncFailed = false;
    if (!discardChanges) {
      try {
        await flushWorkspace();
      } catch {
        if (generation !== hydrationVersion) return;
        // Keep this workspace's drafts until they are saved or explicitly discarded.
        if (workspaceId && workspaceId !== cloudId) return;
        syncFailed = true;
      }
    }
    const [remote, list] = await Promise.all([
      workspaceId || cloudId ? workspaceApi.get(workspaceId || cloudId!) : workspaceApi.current(),
      workspaceApi.list(),
    ]);
    if (generation !== hydrationVersion) return;
    // Local edits are paused while a workspace is being refreshed.
    const previous = parseWorkspace(state.raw);
    const firstConnection = !cloudId;
    const previousBaseline = baseline;
    cloudId = remote.id;
    baseline = parseWorkspace(JSON.stringify(remote));
    cloudReady = true;
    const role = remote.members?.find((member) => member.userId === ownerId)?.role;
    canEditWorkspace = role === 'owner' || role === 'admin' || role === 'editor';
    if (!syncFailed) cloudConflict = false;
    workspaceList = list;
    if (syncFailed && previousBaseline) {
      const dirtyIds = new Set(
        [...previous.briefs, ...previousBaseline.briefs]
          .filter(
            (brief) =>
              !equal(
                previous.briefs.find((b) => b.id === brief.id),
                previousBaseline.briefs.find((b) => b.id === brief.id)
              )
          )
          .map((brief) => brief.id)
      );
      const refreshed = baseline;
      // Preserve the original versions of unsaved edits so conflicts cannot be silently rebased.
      baseline = {
        ...refreshed,
        name: previous.name === previousBaseline.name ? refreshed.name : previousBaseline.name,
        briefs: [
          ...refreshed.briefs.filter((b) => !dirtyIds.has(b.id)),
          ...previousBaseline.briefs.filter((b) => dirtyIds.has(b.id)),
        ],
      };
      writeWorkspace({
        ...refreshed,
        name: previous.name === previousBaseline.name ? refreshed.name : previous.name,
        briefs: [
          ...refreshed.briefs.filter((b) => !dirtyIds.has(b.id)),
          ...previous.briefs.filter((b) => dirtyIds.has(b.id)),
        ],
        sources: [
          ...refreshed.sources,
          ...previous.sources.filter((s) => !refreshed.sources.some((r) => r.id === s.id)),
        ],
      });
      return;
    }
    writeWorkspace({
      ...baseline,
      briefs: firstConnection
        ? [
            ...baseline.briefs,
            ...previous.briefs.filter(
              (b) =>
                !b.version &&
                !remote.briefs.some(
                  (r) =>
                    r.id === b.id ||
                    (b.templateName === 'Welcome guide' && r.title === 'Welcome to BriefReady')
                )
            ),
          ]
        : baseline.briefs,
      sources: firstConnection
        ? [
            ...remote.sources,
            ...previous.sources.filter((s) => !remote.sources.some((r) => r.id === s.id)),
          ]
        : remote.sources,
    });
  } catch (error) {
    if (generation === hydrationVersion)
      cloudError ||= error instanceof Error ? error.message : 'Could not load your briefs.';
  } finally {
    if (generation === hydrationVersion) {
      cloudLoading = false;
      notifyCloud();
      if (!cloudError) void flushWorkspace().catch(() => {});
    }
  }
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
              (typeof file.dataUrl === 'string' ||
                ('storagePath' in file && typeof file.storagePath === 'string')) &&
              (file.dataUrl?.length ?? 0) <= 2_500_000 &&
              ['image', 'audio', 'document'].includes(file.kind)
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
              planning: brief.version ? brief.planning : normalizePlanningSession(brief.planning),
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
      try {
        const cached = JSON.parse(workspaceRaw || '{}')._cloud;
        cloudId = cached?.id || null;
        baseline = cached?.baseline || null;
        canEditWorkspace = cached?.canEdit === true;
      } catch {
        /* Old device-only caches do not contain cloud metadata. */
      }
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
  if (saveTimer) clearTimeout(saveTimer);
  cloudId = null;
  baseline = null;
  cloudReady = false;
  canEditWorkspace = false;
  cloudLoading = false;
  cloudSaving = false;
  cloudError = '';
  cloudConflict = false;
  cloudTask = null;
  workspaceList = [];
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
  if (!cloudId && profile.workspace.trim() && workspace.name === EMPTY_WORKSPACE.name) {
    state = { ...state, raw: JSON.stringify({ ...workspace, name: profile.workspace.trim() }) };
    void AsyncStorage.setItem(WORKSPACE_KEY, state.raw).catch(() => {});
  }
  emit();
}

export async function deleteWorkspaceCache(userId: string): Promise<void> {
  // Invalidate in-flight syncs and pending saves before removing this account's cache.
  if (ownerId === userId) await bindWorkspaceUser(null);
  await AsyncStorage.multiRemove([
    `briefready-workspace-v1-${userId}`,
    `briefready-onboarding-v1-${userId}`,
  ]);
}

export function useWorkspace() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    void hydrateWorkspaceStore();
  }, []);

  const workspace = useMemo(() => parseWorkspace(snapshot.raw), [snapshot.raw]);

  function save(update: Partial<Workspace>): boolean {
    try {
      if (ownerId && ((!cloudReady && !(cloudId && baseline)) || cloudLoading)) return false;
      const next = { ...parseWorkspace(state.raw), ...update };
      writeWorkspace(next);
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        void flushWorkspace().catch(() => {});
      }, 400);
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
    cloudId,
    cloudReady,
    canEdit: canEditWorkspace,
    cloudLoading,
    cloudSaving,
    cloudError,
    cloudConflict,
    workspaceList,
    refresh: refreshWorkspace,
    reloadSavedCopy: () => {
      void refreshWorkspace(undefined, true);
    },
    retrySave: () => {
      void flushWorkspace().catch(() => {});
    },
    ownerId,
    onboarded: snapshot.onboarded,
    welcomePending: snapshot.welcomePending,
    profile: snapshot.profile,
    completeOnboarding,
    dismissWelcome,
    resetOnboarding,
  };
}
