/* global __dirname */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');

// Exercise the production TypeScript modules with controlled native/network adapters.
function load(relativePath, dependencies, globals = {}) {
  const filename = path.resolve(__dirname, '..', relativePath);
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const exports = {};
  vm.runInNewContext(
    source,
    {
      exports,
      console,
      Date,
      Error,
      setTimeout,
      clearTimeout,
      AbortController,
      URL,
      URLSearchParams,
      require(name) {
        if (!(name in dependencies)) throw new Error(`Unexpected dependency: ${name}`);
        return dependencies[name];
      },
      ...globals,
    },
    { filename }
  );
  return exports;
}

const client = load(
  'lib/api/client.ts',
  { 'expo-constants': { expoConfig: { hostUri: '192.168.1.112:8081' } } },
  { __DEV__: true, process: { env: {} }, fetch: global.fetch }
);
const { ApiError } = client;

const roles = load('../../packages/core/src/setup/role-options.ts', {}).ROLES;

function session(userId = 'user-a', token = 'access-a') {
  return {
    access_token: token,
    refresh_token: `refresh-${token}`,
    token_type: 'bearer',
    expires_in: 3600,
    expiresAt: Date.now() + 3_600_000,
    user: { id: userId, email: `${userId}@example.com` },
  };
}

function harness({ stored = null, refresh, logout, save } = {}) {
  let token = stored;
  let refreshCount = 0;
  const { useAuthStore } = load('store/auth-store.ts', { zustand: require('zustand') });
  const authApi = {
    refresh: async (value) => {
      refreshCount++;
      return refresh ? refresh(value) : session();
    },
    logout: logout || (async () => {}),
  };
  const service = load('lib/auth/session.ts', {
    '@/lib/api/auth': { authApi },
    '@/lib/api/client': { ApiError },
    '@/store/auth-store': { useAuthStore },
    './refresh-token-storage': {
      refreshTokenStorage: {
        get: async () => token,
        set: async (value) => {
          if (save) await save();
          token = value;
        },
        remove: async () => {
          token = null;
        },
      },
    },
  });
  return { ...service, store: useAuthStore, token: () => token, refreshCount: () => refreshCount };
}

test('development API URL uses the Metro LAN host', () => {
  assert.equal(client.API_BASE_URL, 'http://192.168.1.112:8000/api/v1');
});

test('restores only from a backend-refreshed session and persists rotated refresh token', async () => {
  const auth = harness({ stored: 'old-refresh' });
  await Promise.all([auth.restoreSession(), auth.restoreSession()]);
  assert.equal(auth.refreshCount(), 1);
  assert.equal(auth.store.getState().session.user.id, 'user-a');
  assert.equal(auth.token(), 'refresh-access-a');
});

test('no saved credential stays signed out', async () => {
  const auth = harness();
  await auth.restoreSession();
  assert.equal(auth.refreshCount(), 0);
  assert.equal(auth.store.getState().restored, true);
  assert.equal(auth.store.getState().session, null);
});

test('revoked refresh token is removed; a network failure can be retried', async () => {
  const invalid = harness({
    stored: 'revoked',
    refresh: async () => {
      throw new ApiError(401, 'Expired');
    },
  });
  await invalid.restoreSession();
  assert.equal(invalid.token(), null);
  assert.equal(invalid.store.getState().restored, true);
  const offline = harness({
    stored: 'valid',
    refresh: async () => {
      throw new ApiError(0, 'Offline');
    },
  });
  await assert.rejects(offline.restoreSession());
  assert.equal(offline.token(), 'valid');
  assert.equal(offline.store.getState().restored, false);
});

test('concurrent expired requests refresh once', async () => {
  const auth = harness();
  await auth.establishSession({ ...session(), expiresAt: 0 });
  const results = await Promise.all([
    auth.freshSession(),
    auth.freshSession(),
    auth.freshSession(),
  ]);
  assert.equal(auth.refreshCount(), 1);
  assert(results.every((result) => result.access_token === 'access-a'));
});

test('logout cannot be undone by an in-flight refresh', async () => {
  let release;
  const response = new Promise((resolve) => {
    release = resolve;
  });
  const auth = harness({ refresh: () => response });
  await auth.establishSession({ ...session(), expiresAt: 0 });
  const pending = auth.freshSession();
  await auth.clearSession();
  release(session());
  await assert.rejects(pending);
  assert.equal(auth.store.getState().session, null);
  assert.equal(auth.token(), null);
});

test('backend 401 refreshes and retries once; a second rejection clears credentials', async () => {
  const auth = harness({ refresh: async () => session('user-a', 'fresh-access') });
  await auth.establishSession(session());
  let calls = 0;
  const result = await auth.authorizedRequest(async (token) => {
    calls++;
    if (calls === 1) throw new ApiError(401, 'Expired');
    return token;
  });
  assert.equal(result, 'fresh-access');
  assert.equal(calls, 2);
  await assert.rejects(
    auth.authorizedRequest(async () => {
      throw new ApiError(401, 'Revoked');
    })
  );
  assert.equal(auth.store.getState().session, null);
});

test('a request is never retried under a different account', async () => {
  const auth = harness();
  await auth.establishSession(session());
  let calls = 0;
  await assert.rejects(
    auth.authorizedRequest(async () => {
      calls++;
      await auth.establishSession(session('user-b', 'access-b'));
      throw new ApiError(401, 'Old account request');
    })
  );
  assert.equal(calls, 1);
  assert.equal(auth.store.getState().session.user.id, 'user-b');
});

test('remote logout failure still removes local credentials', async () => {
  const auth = harness({
    logout: async () => {
      throw new ApiError(0, 'Offline');
    },
  });
  await auth.establishSession(session());
  await assert.rejects(auth.signOut());
  assert.equal(auth.token(), null);
  assert.equal(auth.store.getState().session, null);
});

test('failed secure persistence does not authenticate the app', async () => {
  const auth = harness({
    save: async () => {
      throw new Error('Storage unavailable');
    },
  });
  await assert.rejects(auth.establishSession(session()));
  assert.equal(auth.store.getState().session, null);
});

test('server rate-limit messages expose retry time without replaying the request', async () => {
  let calls = 0;
  const api = load(
    'lib/api/client.ts',
    { 'expo-constants': {} },
    {
      __DEV__: true,
      process: { env: { EXPO_PUBLIC_API_URL: 'http://api.test/api/v1/' } },
      fetch: async () => {
        calls++;
        return new Response(
          JSON.stringify({ detail: { message: 'Please wait.', retry_after: 90 } }),
          { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '90' } }
        );
      },
    }
  );
  await assert.rejects(
    api.apiRequest('/auth/request-code', { method: 'POST', body: { email: 'test@example.com' } }),
    (error) => error.status === 429 && error.retryAfter === 90 && error.message === 'Please wait.'
  );
  assert.equal(calls, 1);
});

test('local workspace and profile data remain isolated when accounts change', async () => {
  const data = new Map();
  const storage = {
    getItem: async (key) => data.get(key) ?? null,
    setItem: async (key, value) => {
      data.set(key, value);
    },
  };
  const workspace = load('store/workspace-store.ts', {
    '@/lib/api/workspaces': {
      workspaceApi: {
        current: async () => ({ id: 'workspace-a', name: 'My workspace', briefs: [], sources: [] }),
        list: async () => [],
      },
    },
    '@react-native-async-storage/async-storage': storage,
    react: {
      useEffect: () => {},
      useMemo: (compute) => compute(),
      useSyncExternalStore: (_, snapshot) => snapshot(),
    },
    '@repo/core': { normalizePlanningSession: (value) => value },
  });
  await workspace.bindWorkspaceUser('user-a');
  await workspace.refreshWorkspace();
  workspace.useWorkspace().save({
    briefs: [
      {
        id: 'private-a',
        title: 'Private brief',
        request: '',
        category: 'App',
        createdAt: '2026-12-13',
      },
    ],
  });
  workspace.syncWorkspaceProfile(
    { name: 'User A', dob: '2000-01-01', role: 'Designer', workspace: 'Studio A' },
    true
  );
  await workspace.bindWorkspaceUser('user-b');
  assert.equal(workspace.useWorkspace().workspace.briefs.length, 0);
  assert.equal(workspace.useWorkspace().profile.name, '');
  await workspace.bindWorkspaceUser('user-a');
  assert.equal(workspace.useWorkspace().workspace.briefs[0].id, 'private-a');
  assert.equal(workspace.useWorkspace().profile.name, 'User A');
});

function workspaceHarness(overrides = {}, data = new Map()) {
  const remote = {
    id: 'workspace-a',
    name: 'Studio',
    briefs: [],
    sources: [],
    members: [{ userId: 'user-a', role: 'owner' }],
  };
  const calls = [];
  const api = {
    current: async () => remote,
    get: async () => remote,
    list: async () => [{ id: remote.id, name: remote.name }],
    createBrief: async (_, document) => {
      calls.push(['create', document]);
      return { ...document, version: 1 };
    },
    saveBrief: async (_, document, version) => {
      calls.push(['save', version, document]);
      return { ...document, version: version + 1 };
    },
    deleteBrief: async (_, document) => {
      calls.push(['delete', document.version]);
    },
    ...overrides,
  };
  const workspace = load(
    'store/workspace-store.ts',
    {
      '@/lib/api/workspaces': { workspaceApi: api },
      '@react-native-async-storage/async-storage': {
        getItem: async (key) => data.get(key) ?? null,
        setItem: async (key, value) => {
          data.set(key, value);
        },
      },
      react: {
        useEffect: () => {},
        useMemo: (compute) => compute(),
        useSyncExternalStore: (_, snapshot) => snapshot(),
      },
      '@repo/core': { normalizePlanningSession: (value) => value },
    },
    { setTimeout: () => 0, clearTimeout: () => {} }
  );
  return { workspace, api, calls, remote, data };
}

const exampleBrief = (extra = {}) => ({
  id: 'brief-a',
  title: 'Cloud brief',
  request: 'Build an app',
  category: 'App',
  createdAt: '2026-12-13T00:00:00Z',
  ...extra,
});

// Run the real screen handlers with native controls represented as inspectable nodes.
function briefScreenHarness(relativePath, workspace, selectedId = 'brief-a', overrides = {}) {
  const slots = [];
  let cursor = 0;
  let nextId = 0;
  const navigation = [];
  const alerts = [];
  const imagePicker = {
    requestMediaLibraryPermissionsAsync: async () => ({ granted: true }),
    launchImageLibraryAsync: async () => ({ canceled: true }),
  };
  const node = (type, props) => ({ type, props });
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial;
      return [
        slots[index],
        (value) => {
          slots[index] = typeof value === 'function' ? value(slots[index]) : value;
        },
      ];
    },
    useRef(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { current: initial };
      return slots[index];
    },
  };
  const core = {
    ...load('../../packages/core/src/brief/brief-fields.ts', {}),
    ...load('../../packages/core/src/brief/brief-detail-options.ts', {}),
    generateId: () => `00000000-0000-4000-8000-${String(++nextId).padStart(12, '0')}`,
  };
  const colors = {
    tones: Object.fromEntries(
      ['neutral', 'green', 'blue', 'amber', 'purple'].map((tone) => [
        tone,
        { text: '#000', bg: '#fff' },
      ])
    ),
  };
  const dependencies = {
    '@repo/core': core,
    react,
    'react/jsx-runtime': { jsx: node, jsxs: node, Fragment: 'Fragment' },
    'expo-router': {
      Redirect: 'Redirect',
      useRouter: () => ({
        push: (path) => navigation.push(path),
        replace: (path) => navigation.push(path),
        back: () => {},
      }),
      useLocalSearchParams: () => ({ id: selectedId }),
    },
    'react-native': {
      Pressable: 'Pressable',
      Text: 'Text',
      View: 'View',
      Image: 'Image',
      ActivityIndicator: 'ActivityIndicator',
      Keyboard: { dismiss: () => {} },
      Alert: { alert: (...args) => alerts.push(args) },
      StyleSheet: { create: (styles) => styles },
    },
    'expo-image-picker': imagePicker,
    '@/store/workspace-store': workspace,
    '@/lib/brief-status': { detailStatus: core.detailStatus },
    '@/lib/welcome-brief': { createWelcomeBrief: () => exampleBrief() },
    './brief-actions': { BriefActions: 'BriefActions' },
    './new-brief-dialog': { NewBriefDialog: 'NewBriefDialog' },
    './join-brief-sheet': { JoinBriefSheet: 'JoinBriefSheet' },
    './shared-briefs': { SharedBriefs: 'SharedBriefs' },
    '@/hooks/use-brief-planner': {},
    '@/lib/planning/plan-brief': load('lib/planning/plan-brief.ts', {
      './brief-edits': load('lib/planning/brief-edits.ts', {}),
      './current-plan': load('lib/planning/current-plan.ts', {}),
    }),
    '@/theme/ThemeProvider': {
      useTheme: () => ({ colors, isDark: false }),
      useThemedStyles: () => ({}),
    },
    '@/theme/tokens': { fonts: {}, radii: {} },
    '@/components/shared/app-bottom-sheet': {
      AppBottomSheet: 'Sheet',
      SheetInput: 'Input',
      SheetAction: 'SheetAction',
    },
    '@/components/ui': { Button: 'Button', Pill: 'Pill' },
    '@/components/brief-details/brief-skeleton': {
      BriefDetailSkeleton: 'BriefDetailSkeleton',
      BriefRowsSkeleton: 'BriefRowsSkeleton',
    },
  };
  for (const [path, name] of [
    ['icons/Icon', 'Icon'],
    ['brief-details/detail-section', 'DetailSection'],
    ['brief-details/brief-preview-sheet', 'BriefPreviewSheet'],
    ['brief-details/inline-brief-text', 'InlineBriefText'],
    ['brief-details/detail-actions-sheet', 'DetailActionsSheet'],
    ['brief-details/detail-status-row', 'DetailStatusRow'],
    ['brief-details/brief-members-sheet', 'BriefMembersSheet'],
    ['layout/KeyboardController', 'AppKeyboardAwareScrollView'],
    ['layout/SafeScreen', 'SafeScreen'],
    ['shared/action-pill', 'ActionPill'],
    ['shared/expandable-search', 'ExpandableSearch'],
    ['shared/page-heading', 'PageHeading'],
    ['planning/PlanChat', 'PlanChat'],
    ['planning/BriefAssistant', 'BriefAssistant'],
    ['planning/BriefChatDock', 'BriefChatDock'],
    ['planning/BriefSaveButton', 'BriefSaveButton'],
    ['planning/PlanLoading', 'PlanLoading'],
    ['planning/PlanOutline', 'PlanOutline'],
  ])
    dependencies[`@/components/${path}`] = { [name]: name };
  const module = load(relativePath, { ...dependencies, ...overrides });
  function render(component) {
    cursor = 0;
    return component();
  }
  function find(tree, type, props = {}) {
    const nodes = [];
    function walk(value) {
      if (Array.isArray(value)) {
        value.forEach(walk);
        return;
      }
      if (!value || typeof value !== 'object') return;
      if (
        value.type === type &&
        Object.entries(props).every(([key, expected]) => value.props[key] === expected)
      )
        nodes.push(value);
      walk(value.props?.children);
    }
    walk(tree);
    assert.equal(
      nodes.length,
      1,
      `Expected one ${type} matching ${JSON.stringify(props)}, got ${nodes.length}`
    );
    return nodes[0].props;
  }
  return { module, render, find, navigation, alerts, imagePicker };
}

test('new brief dialog creates once, trims input, and navigates after dismissal', async () => {
  const h = workspaceHarness();
  await h.workspace.bindWorkspaceUser('user-a');
  await h.workspace.refreshWorkspace();
  const ui = briefScreenHarness('components/dashboard/new-brief-dialog.tsx', h.workspace);
  let closed = 0;
  const render = () => ui.render(() => ui.module.NewBriefDialog({ onClose: () => closed++ }));
  ui.find(render(), 'Input', { label: 'Name' }).onChangeText('  New client brief  ');
  ui.find(render(), 'Input', { label: 'Project context' }).onChangeText('  Build a website  ');
  const create = ui.find(render(), 'Sheet').onAction;
  create();
  create();
  await h.workspace.flushWorkspace();
  assert.equal(h.workspace.useWorkspace().workspace.briefs.length, 1);
  assert.equal(h.calls[0][1].title, 'New client brief');
  assert.equal(h.calls[0][1].request, 'Build a website');
  const sheet = ui.find(render(), 'Sheet');
  assert.equal(sheet.visible, false);
  sheet.onClose();
  sheet.onDismiss();
  assert.equal(closed, 1);
  assert.equal(ui.navigation.length, 1);
});

test('brief actions rename, duplicate and confirm deletion without changing the original', async () => {
  const h = workspaceHarness();
  h.remote.briefs.push(
    exampleBrief({
      version: 4,
      questions: [],
      answers: { q1: 'Keep notes' },
      planning: { status: 'ready', plan: { name: 'Cloud brief' } },
    })
  );
  await h.workspace.bindWorkspaceUser('user-a');
  await h.workspace.refreshWorkspace();
  const ui = briefScreenHarness('components/dashboard/brief-actions.tsx', h.workspace);
  const render = () =>
    ui.render(() =>
      ui.module.BriefActions({
        brief: h.workspace.useWorkspace().workspace.briefs.find((b) => b.id === 'brief-a'),
      })
    );
  const open = () =>
    ui
      .find(render(), 'Pressable', {
        accessibilityLabel: `Modify ${h.workspace.useWorkspace().workspace.briefs.find((b) => b.id === 'brief-a').title}`,
      })
      .onPress();
  open();
  ui.find(render(), 'Button', { label: 'Rename' }).onPress();
  ui.find(render(), 'Input', { label: 'Brief name' }).onChangeText('  Renamed brief  ');
  ui.find(render(), 'Sheet').onAction();
  await h.workspace.flushWorkspace();
  const renamed = h.workspace.useWorkspace().workspace.briefs[0];
  assert.equal(renamed.title, 'Renamed brief');
  assert.equal(renamed.planning.plan.name, 'Renamed brief');
  assert.equal(renamed.version, 5);
  open();
  ui.find(render(), 'Button', { label: 'Duplicate' }).onPress();
  await h.workspace.flushWorkspace();
  const duplicate = h.workspace.useWorkspace().workspace.briefs.find((b) => b.id !== 'brief-a');
  assert.equal(duplicate.title, 'Renamed brief (Copy)');
  assert.equal(duplicate.answers.q1, 'Keep notes');
  assert.equal(duplicate.version, 1);
  open();
  ui.find(render(), 'Button', { label: 'Delete brief' }).onPress();
  ui.find(render(), 'Button', { label: 'Cancel' }).onPress();
  assert.equal(h.workspace.useWorkspace().workspace.briefs.length, 2);
  open();
  ui.find(render(), 'Button', { label: 'Delete brief' }).onPress();
  ui.find(render(), 'Button', { label: 'Delete brief' }).onPress();
  await h.workspace.flushWorkspace();
  assert.equal(h.workspace.useWorkspace().workspace.briefs.length, 1);
  assert.equal(h.workspace.useWorkspace().workspace.briefs[0].id, duplicate.id);
  assert.equal(h.calls.at(-1)[1], 5);
});

test('editor adds, edits, duplicates, changes status and removes details', async () => {
  const h = workspaceHarness();
  h.remote.briefs.push(
    exampleBrief({
      version: 1,
      questions: [{ id: 'q1', section: 'Scope', label: 'Original', hint: '' }],
      answers: { q1: 'Original notes' },
    })
  );
  await h.workspace.bindWorkspaceUser('user-a');
  await h.workspace.refreshWorkspace();
  const ui = briefScreenHarness('app/(dashboard)/briefs/[id]/index.tsx', h.workspace);
  const render = () =>
    ui.render(() => {
      const screen = ui.module.default();
      return screen.type(screen.props);
    });
  ui.find(render(), 'DetailSection', { title: 'Scope' }).onAdd();
  ui.find(render(), 'Input', { label: 'Label' }).onChangeText('New detail');
  ui.find(render(), 'Sheet', { title: 'Add detail' }).onAction();
  await h.workspace.flushWorkspace();
  let brief = h.workspace.useWorkspace().workspace.briefs[0];
  assert.equal(brief.questions.length, 2);
  const added = brief.questions.find((q) => q.label === 'New detail');
  ui.find(render(), 'DetailSection', { title: 'Scope' }).onEdit(added);
  ui.find(render(), 'Input', { label: 'Label' }).onChangeText('Edited detail');
  ui.find(render(), 'Sheet', { title: 'Edit detail' }).onAction();
  await h.workspace.flushWorkspace();
  brief = h.workspace.useWorkspace().workspace.briefs[0];
  assert.equal(brief.questions.find((q) => q.id === added.id).label, 'Edited detail');
  ui.find(render(), 'DetailSection', { title: 'Scope' }).onManage(
    brief.questions.find((q) => q.id === added.id)
  );
  assert.equal(ui.find(render(), 'DetailActionsSheet').onDuplicate(), true);
  await h.workspace.flushWorkspace();
  assert.equal(h.workspace.useWorkspace().workspace.briefs[0].questions.length, 3);
  ui.find(render(), 'DetailActionsSheet').onStatus('ready');
  await h.workspace.flushWorkspace();
  assert.equal(
    h.workspace.useWorkspace().workspace.briefs[0].questions.find((q) => q.id === added.id).status,
    'ready'
  );
  ui.find(render(), 'DetailActionsSheet').onDelete();
  await h.workspace.flushWorkspace();
  brief = h.workspace.useWorkspace().workspace.briefs[0];
  assert.equal(brief.questions.length, 2);
  assert.equal(added.id in brief.answers, false);
  assert.equal(brief.answers.q1, 'Original notes');
});

test('inline rename updates the planning title as well as the brief title', async () => {
  const h = workspaceHarness();
  h.remote.briefs.push(
    exampleBrief({
      version: 1,
      questions: [],
      planning: {
        status: 'ready',
        plan: { name: 'Cloud brief', summary: '', pages: [], features: [], questions: [] },
        messages: [],
      },
    })
  );
  await h.workspace.bindWorkspaceUser('user-a');
  await h.workspace.refreshWorkspace();
  const ui = briefScreenHarness('app/(dashboard)/briefs/[id]/index.tsx', h.workspace);
  const render = () =>
    ui.render(() => {
      const screen = ui.module.default();
      return screen.type(screen.props);
    });
  ui.find(render(), 'InlineBriefText', { label: 'Brief title' }).onSave('Inline renamed');
  await h.workspace.flushWorkspace();
  const saved = h.workspace.useWorkspace().workspace.briefs[0];
  assert.equal(saved.title, 'Inline renamed');
  assert.equal(saved.planning.plan.name, 'Inline renamed');
});

test('section creation and rename keep saved section ordering consistent with details', async () => {
  const h = workspaceHarness();
  h.remote.briefs.push(
    exampleBrief({
      version: 1,
      sections: ['Scope'],
      questions: [{ id: 'q1', section: 'Scope', label: 'Original', hint: '' }],
      answers: {},
    })
  );
  await h.workspace.bindWorkspaceUser('user-a');
  await h.workspace.refreshWorkspace();
  const ui = briefScreenHarness('app/(dashboard)/briefs/[id]/index.tsx', h.workspace);
  const render = () =>
    ui.render(() => {
      const screen = ui.module.default();
      return screen.type(screen.props);
    });
  ui.find(render(), 'DetailSection', { title: 'Scope' }).onRename();
  ui.find(render(), 'Input', { label: 'Table name' }).onChangeText('Requirements');
  ui.find(render(), 'Sheet', { title: 'Rename table' }).onAction();
  await h.workspace.flushWorkspace();
  let saved = h.workspace.useWorkspace().workspace.briefs[0];
  assert.equal(saved.questions[0].section, 'Requirements');
  assert.equal(JSON.stringify(saved.sections), JSON.stringify(['Requirements']));
  ui.find(render(), 'Input', { label: 'Section name' }).onChangeText('Delivery');
  ui.find(render(), 'Input', { label: 'First detail' }).onChangeText('Launch date');
  ui.find(render(), 'Sheet', { title: 'Add section' }).onAction();
  await h.workspace.flushWorkspace();
  saved = h.workspace.useWorkspace().workspace.briefs[0];
  assert.equal(saved.questions[1].section, 'Delivery');
  assert.equal(JSON.stringify(saved.sections), JSON.stringify(['Requirements', 'Delivery']));
});

test('saved briefs open their details directly from the library, cards and edit action', async () => {
  const h = workspaceHarness();
  const brief = exampleBrief({
    version: 1,
    planning: {
      status: 'ready',
      plan: { name: 'Cloud brief', summary: '', pages: [], features: [], questions: [] },
      messages: [],
    },
  });
  h.remote.briefs.push(brief);
  await h.workspace.bindWorkspaceUser('user-a');
  await h.workspace.refreshWorkspace();
  const pages = briefScreenHarness('components/dashboard/brief-pages.tsx', h.workspace);
  const pageTree = pages.render(() => pages.module.BriefPages());
  pages.find(pageTree, 'Pressable', { accessibilityLabel: 'Open Cloud brief' }).onPress();
  assert.equal(pages.navigation[0], '/(dashboard)/briefs/brief-a');
  const card = briefScreenHarness('components/dashboard/BriefCard.tsx', h.workspace);
  card.render(() => card.module.BriefCard({ brief })).props.onPress();
  assert.equal(card.navigation[0], '/(dashboard)/briefs/brief-a');
  const actions = briefScreenHarness('components/dashboard/brief-actions.tsx', h.workspace);
  const renderActions = () => actions.render(() => actions.module.BriefActions({ brief }));
  actions
    .find(renderActions(), 'Pressable', { accessibilityLabel: 'Modify Cloud brief' })
    .onPress();
  actions.find(renderActions(), 'Button', { label: 'Edit brief' }).onPress();
  actions.find(renderActions(), 'Sheet').onDismiss();
  assert.equal(actions.navigation[0], '/(dashboard)/briefs/brief-a');
});

test('brief image picker saves and removes images, prevents duplicate picks and reports picker failures', async () => {
  const h = workspaceHarness();
  h.remote.briefs.push(
    exampleBrief({
      version: 1,
      questions: [{ id: 'q1', section: 'Scope', label: 'Reference', hint: '' }],
      answers: { q1: 'Keep these notes' },
    })
  );
  await h.workspace.bindWorkspaceUser('user-a');
  await h.workspace.refreshWorkspace();
  const ui = briefScreenHarness('app/(dashboard)/briefs/[id]/index.tsx', h.workspace);
  const render = () =>
    ui.render(() => {
      const screen = ui.module.default();
      return screen.type(screen.props);
    });
  const open = () =>
    ui
      .find(render(), 'DetailSection', { title: 'Scope' })
      .onEdit(h.workspace.useWorkspace().workspace.briefs[0].questions[0]);
  let picks = 0;
  ui.imagePicker.launchImageLibraryAsync = async () => {
    picks++;
    return {
      canceled: false,
      assets: [{ fileName: 'reference.png', mimeType: 'image/png', base64: 'aW1hZ2U=' }],
    };
  };
  open();
  const attach = ui.find(render(), 'ActionPill', { label: 'Attach image' }).onPress;
  attach();
  attach();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(picks, 1);
  assert.equal(
    ui.find(render(), 'Image', { accessibilityLabel: 'reference.png' }).source.uri,
    'data:image/png;base64,aW1hZ2U='
  );
  ui.find(render(), 'Sheet', { title: 'Edit detail' }).onAction();
  await h.workspace.flushWorkspace();
  assert.equal(h.workspace.useWorkspace().workspace.briefs[0].questions[0].attachments.length, 1);
  open();
  ui.find(render(), 'Pressable', {
    accessibilityLabel: 'Remove attachment reference.png',
  }).onPress();
  ui.find(render(), 'Sheet', { title: 'Edit detail' }).onAction();
  await h.workspace.flushWorkspace();
  assert.equal(h.workspace.useWorkspace().workspace.briefs[0].questions[0].attachments.length, 0);
  assert.equal(h.workspace.useWorkspace().workspace.briefs[0].answers.q1, 'Keep these notes');
  open();
  ui.imagePicker.launchImageLibraryAsync = async () => {
    throw new Error('Picker unavailable');
  };
  ui.find(render(), 'ActionPill', { label: 'Attach image' }).onPress();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(ui.alerts.at(-1)[0], 'Could not open photos');
});

test('brief options expose separate Members and Invite member sheets and the library opens Join', async () => {
  const h = workspaceHarness();
  h.remote.briefs.push(exampleBrief({ version: 1, questions: [] }));
  await h.workspace.bindWorkspaceUser('user-a');
  await h.workspace.refreshWorkspace();
  const ui = briefScreenHarness('app/(dashboard)/briefs/[id]/index.tsx', h.workspace);
  const render = () =>
    ui.render(() => {
      const screen = ui.module.default();
      return screen.type(screen.props);
    });
  ui.find(render(), 'Pressable', { accessibilityLabel: 'Brief options' }).onPress();
  ui.find(render(), 'SheetAction', { label: 'Members' }).onPress();
  ui.find(render(), 'Sheet', { title: 'Brief options' }).onDismiss();
  assert.equal(ui.find(render(), 'BriefMembersSheet').mode, 'members');
  ui.find(render(), 'BriefMembersSheet').onClose();
  ui.find(render(), 'Pressable', { accessibilityLabel: 'Brief options' }).onPress();
  ui.find(render(), 'SheetAction', { label: 'Invite member' }).onPress();
  ui.find(render(), 'Sheet', { title: 'Brief options' }).onDismiss();
  assert.equal(ui.find(render(), 'BriefMembersSheet').mode, 'invite');
  const pages = briefScreenHarness('components/dashboard/brief-pages.tsx', h.workspace);
  const renderPages = () => pages.render(() => pages.module.BriefPages());
  pages.find(renderPages(), 'Pressable', { accessibilityLabel: 'Join a brief' }).onPress();
  assert.equal(typeof pages.find(renderPages(), 'JoinBriefSheet').onClose, 'function');
});

test('mobile invitations generate codes or links and accept both without sending email', async () => {
  const calls = [];
  const sharing = load('lib/api/sharing.ts', {
    './client': {
      apiRequest: async (path, options) => {
        calls.push({ path, ...options });
        return {};
      },
    },
    '@/lib/auth/session': { authorizedRequest: (request) => request('access-token') },
  });
  await sharing.sharingApi.invite('workspace-a', 'brief-a', 'viewer');
  await sharing.sharingApi.invite('workspace-a', 'brief-a', 'editor', 'link');
  await sharing.sharingApi.accept('abcd-efgh-jklm-npqr');
  await sharing.sharingApi.accept('https://brief.test/invitations#token=private-invitation-token');
  assert.equal(calls[0].body.method, 'code');
  assert.equal(calls[1].body.method, 'link');
  assert.equal(calls[0].body.scope, 'brief');
  assert.equal(calls[0].body.email, undefined);
  assert.equal(calls[2].path, '/invitations/accept');
  assert.equal(calls[2].body.secret, 'ABCDEFGHJKLMNPQR');
  assert.equal(calls[2].body.method, 'code');
  assert.equal(calls[3].body.secret, 'private-invitation-token');
  assert.equal(calls[3].body.method, 'link');
  assert.throws(() => sharing.invitationInput('short-code'), /16-character/);
  assert.throws(
    () => sharing.invitationInput('https://brief.test/other#token=private-invitation-token'),
    /valid BriefReady/
  );
});

test('view-only workspace members see the normal brief layout and can read details without writing', async () => {
  const h = workspaceHarness();
  h.remote.members[0].role = 'viewer';
  h.remote.briefs.push(
    exampleBrief({
      version: 1,
      questions: [{ id: 'q1', section: 'Scope', label: 'Reference', hint: '' }],
      answers: { q1: 'Saved note' },
    })
  );
  await h.workspace.bindWorkspaceUser('user-a');
  await h.workspace.refreshWorkspace();
  const ui = briefScreenHarness('app/(dashboard)/briefs/[id]/index.tsx', h.workspace);
  const render = () =>
    ui.render(() => {
      const screen = ui.module.default();
      return screen.type(screen.props);
    });
  assert.equal(ui.find(render(), 'InlineBriefText', { label: 'Brief title' }).readOnly, true);
  assert.equal(ui.find(render(), 'DetailSection', { title: 'Scope' }).readOnly, true);
  ui.find(render(), 'DetailSection', { title: 'Scope' }).onEdit(
    h.workspace.useWorkspace().workspace.briefs[0].questions[0]
  );
  assert.equal(ui.find(render(), 'Sheet', { title: 'Reference' }).visible, true);
  assert.equal(ui.find(render(), 'Text', { children: 'Saved note' }).selectable, true);
  assert.equal(ui.find(render(), 'BriefPreviewSheet').readOnly, true);
  assert.throws(() => ui.find(render(), 'SheetAction', { label: 'Invite member' }), /got 0/);
  assert.throws(() => ui.find(render(), 'SheetAction', { label: 'Add new details' }), /got 0/);
  assert.equal(
    ui.find(render(), 'InlineBriefText', { label: 'Brief title' }).onSave('Forbidden rename'),
    false
  );
  assert.equal(h.workspace.useWorkspace().workspace.briefs[0].title, 'Cloud brief');
  assert.equal(ui.alerts.at(-1)[0], 'View-only access');
  assert.equal(h.calls.length, 0);
});

test('standard brief links fall back to the shared permission endpoint when not in the workspace', async () => {
  const h = workspaceHarness();
  await h.workspace.bindWorkspaceUser('user-a');
  await h.workspace.refreshWorkspace();
  const ui = briefScreenHarness('app/(dashboard)/briefs/[id]/index.tsx', h.workspace);
  const screen = ui.render(() => ui.module.default());
  assert.equal(screen.type, 'Redirect');
  assert.equal(screen.props.href, '/(dashboard)/shared-briefs/brief-a');
});

test('shared viewers use the same brief component; denied access hides cached brief content', () => {
  let writes = 0;
  const query = {
    data: { document: exampleBrief({ version: 1 }), canEdit: false },
    error: null,
    isPending: false,
    refetch: async () => {},
  };
  const ui = briefScreenHarness('app/(dashboard)/shared-briefs/[id].tsx', {}, 'brief-a', {
    '@tanstack/react-query': {
      useQuery: () => query,
      useMutation: () => ({ mutate: () => writes++, isPending: false, error: null }),
      useQueryClient: () => ({ setQueryData: () => {}, invalidateQueries: async () => {} }),
    },
    '../briefs/[id]': { BriefEditor: 'BriefEditor' },
    '@/lib/api/client': { ApiError },
    '@/lib/api/sharing': { sharingApi: { save: async () => {} } },
    '@/store/auth-store': {
      useAuthStore: (select) => select({ session: { user: { id: 'user-a' } } }),
    },
  });
  const render = () => ui.render(() => ui.module.default());
  const viewer = ui.find(render(), 'BriefEditor');
  assert.equal(viewer.readOnly, true);
  assert.equal(viewer.onPersist(query.data.document), false);
  assert.equal(writes, 0);
  query.isPending = true;
  assert.equal(ui.find(render(), 'BriefEditor').readOnly, true);
  const cached = query.data;
  query.data = undefined;
  ui.find(render(), 'BriefDetailSkeleton');
  query.data = cached;
  query.isPending = false;
  query.data.canEdit = true;
  assert.equal(ui.find(render(), 'BriefEditor').readOnly, false);
  query.error = new ApiError(403, 'Workspace access is denied');
  assert.throws(() => ui.find(render(), 'BriefEditor'), /got 0/);
  assert.equal(
    ui.find(render(), 'Text', { accessibilityRole: 'alert' }).children,
    'You do not have access to this brief, or it has been removed.'
  );
});

test('Free unlocks exactly its starter template while AI attachments, export and exhausted quotas stay locked', () => {
  const plans = load('hooks/use-account-plan.ts', {
    '@tanstack/react-query': {},
    '@/lib/api/plans': {},
    '@/store/auth-store': {},
    '@/store/plan-store': {},
  });
  const free = {
    plan: 'free',
    freeTemplate: 'Fashion shopping app',
    files: false,
    briefImages: true,
    export: false,
    promptsRemaining: 0,
    briefLimit: 5,
    briefsRemaining: 0,
    introSeen: false,
  };
  assert.equal(plans.planAllows(free, 'templates', 'Fashion shopping app'), true);
  assert.equal(plans.planAllows(free, 'templates', 'Other template'), false);
  assert.equal(plans.planAllows(free, 'files'), false);
  assert.equal(plans.planAllows(free, 'briefImages'), true);
  assert.equal(plans.planAllows(free, 'export'), false);
  assert.equal(plans.planAllows(free, 'prompts'), false);
  assert.equal(plans.planAllows(free, 'briefs'), false);
  assert.equal(plans.planAllows(undefined, 'templates', 'Fashion shopping app'), false);
  assert.equal(
    plans.planAllows({ ...free, plan: 'premium', files: true }, 'templates', 'Other template'),
    true
  );
  assert.equal(plans.planAllows({ ...free, plan: 'premium', files: true }, 'files'), true);
});

test('plan introduction appears after completed setup and does not repeat after acknowledgement', () => {
  const plans = load('hooks/use-account-plan.ts', {
    '@tanstack/react-query': {},
    '@/lib/api/plans': {},
    '@/store/auth-store': {},
    '@/store/plan-store': {},
  });
  assert.equal(plans.shouldShowPlanIntro(null, { introSeen: false }, 'user-a'), false);
  assert.equal(plans.shouldShowPlanIntro('completed', undefined, 'user-a'), false);
  assert.equal(plans.shouldShowPlanIntro('completed', { introSeen: false }, 'user-a'), true);
  assert.equal(plans.shouldShowPlanIntro('completed', { introSeen: true }, 'user-a'), false);
  assert.equal(
    plans.shouldShowPlanIntro('completed', { introSeen: false }, 'user-a', 'user-a'),
    false
  );
  assert.equal(
    plans.shouldShowPlanIntro('completed', { introSeen: false }, 'user-b', 'user-a'),
    true
  );
});

test('briefs bootstrap from the cloud and preserve backend planning and document attachments', async () => {
  const h = workspaceHarness();
  h.remote.briefs.push(
    exampleBrief({
      version: 3,
      planning: { status: 'ready', approvedAt: 'today', manualEdits: ['keep'] },
      questions: [
        {
          id: 'q1',
          section: 'Files',
          label: 'Specification',
          hint: '',
          attachments: [
            {
              id: 'f1',
              name: 'spec.pdf',
              kind: 'document',
              mimeType: 'application/pdf',
              storagePath: 'private/spec.pdf',
              dataUrl: 'https://example.test/signed',
            },
          ],
        },
      ],
    })
  );
  await h.workspace.bindWorkspaceUser('user-a');
  assert.equal(h.workspace.useWorkspace().save({ briefs: [] }), false);
  await h.workspace.refreshWorkspace();
  const current = h.workspace.useWorkspace();
  assert.equal(current.workspace.briefs[0].title, 'Cloud brief');
  assert.equal(current.workspace.briefs[0].questions[0].attachments[0].kind, 'document');
  assert.equal(current.workspace.briefs[0].planning.approvedAt, 'today');
  assert.equal(current.cloudId, 'workspace-a');
  assert.equal(h.calls.length, 0, 'reading must not write normalized documents back to the server');
});

test('create, edit and delete use the latest server version', async () => {
  const h = workspaceHarness();
  await h.workspace.bindWorkspaceUser('user-a');
  await h.workspace.refreshWorkspace();
  h.workspace.useWorkspace().save({ briefs: [exampleBrief()] });
  await h.workspace.flushWorkspace();
  h.workspace.useWorkspace().updateBrief('brief-a', (b) => ({ ...b, title: 'Renamed' }));
  await h.workspace.flushWorkspace();
  h.workspace.useWorkspace().save({ briefs: [] });
  await h.workspace.flushWorkspace();
  assert.deepEqual(
    h.calls.map((c) => c.slice(0, c[0] === 'create' ? 1 : 2)),
    [['create'], ['save', 1], ['delete', 2]]
  );
});

test('an edit made during an in-flight save is retained and saved with the returned version', async () => {
  let release;
  const h = workspaceHarness({
    createBrief: (_, doc) =>
      new Promise((resolve) => {
        release = () => resolve({ ...doc, version: 1 });
      }),
  });
  await h.workspace.bindWorkspaceUser('user-a');
  await h.workspace.refreshWorkspace();
  h.workspace.useWorkspace().save({ briefs: [exampleBrief()] });
  const pending = h.workspace.flushWorkspace();
  h.workspace.useWorkspace().updateBrief('brief-a', (b) => ({ ...b, title: 'Latest edit' }));
  release();
  await pending;
  assert.equal(h.workspace.useWorkspace().workspace.briefs[0].title, 'Latest edit');
  assert.equal(h.workspace.useWorkspace().workspace.briefs[0].version, 2);
  assert.equal(h.calls[0][1], 1);
});

test('failed writes and version conflicts retain local changes through refresh and restart', async () => {
  const h = workspaceHarness({
    saveBrief: async () => {
      throw new Error('This brief changed. Reload before saving.');
    },
  });
  h.remote.briefs.push(exampleBrief({ version: 2 }));
  await h.workspace.bindWorkspaceUser('user-a');
  await h.workspace.refreshWorkspace();
  h.workspace.useWorkspace().updateBrief('brief-a', (b) => ({ ...b, title: 'My unsaved edit' }));
  await assert.rejects(h.workspace.flushWorkspace());
  await h.workspace.refreshWorkspace();
  assert.equal(h.workspace.useWorkspace().workspace.briefs[0].title, 'My unsaved edit');
  assert.match(h.workspace.useWorkspace().cloudError, /changed/);
  const restarted = workspaceHarness({}, h.data);
  await restarted.workspace.bindWorkspaceUser('user-a');
  assert.equal(restarted.workspace.useWorkspace().workspace.briefs[0].title, 'My unsaved edit');
});

test('a previous account fetch cannot populate the next account workspace', async () => {
  let release;
  const h = workspaceHarness({
    current: () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  });
  await h.workspace.bindWorkspaceUser('user-a');
  const pending = h.workspace.refreshWorkspace();
  await Promise.resolve();
  await h.workspace.bindWorkspaceUser('user-b');
  release({ ...h.remote, briefs: [exampleBrief()] });
  await pending;
  assert.equal(h.workspace.useWorkspace().workspace.briefs.length, 0);
  assert.equal(h.workspace.useWorkspace().ownerId, 'user-b');
});

test('workspace switching fetches the selected workspace', async () => {
  const h = workspaceHarness({
    get: async (id) => ({ id, name: 'Other workspace', briefs: [exampleBrief()], sources: [] }),
  });
  await h.workspace.bindWorkspaceUser('user-a');
  await h.workspace.refreshWorkspace();
  await h.workspace.refreshWorkspace('workspace-b');
  assert.equal(h.workspace.useWorkspace().cloudId, 'workspace-b');
  assert.equal(h.workspace.useWorkspace().workspace.name, 'Other workspace');
});

test('free-plan creation failure cannot block deleting a saved brief after reopening', async () => {
  const initial = workspaceHarness();
  initial.remote.briefs.push(exampleBrief({ version: 1 }));
  await initial.workspace.bindWorkspaceUser('user-a');
  await initial.workspace.refreshWorkspace();
  initial.workspace.useWorkspace().save({
    briefs: [
      exampleBrief({ id: 'pending-brief', title: 'Pending brief' }),
      ...initial.workspace.useWorkspace().workspace.briefs,
    ],
  });
  const operations = [];
  const reopened = workspaceHarness(
    {
      createBrief: async () => {
        operations.push('create');
        throw new ApiError(402, 'Free supports up to 5 briefs. Delete a brief to make room.');
      },
      deleteBrief: async () => {
        operations.push('delete');
      },
    },
    initial.data
  );
  reopened.remote.briefs.push(exampleBrief({ version: 1 }));
  await reopened.workspace.bindWorkspaceUser('user-a');
  await reopened.workspace.refreshWorkspace();
  assert.match(reopened.workspace.useWorkspace().cloudError, /5 briefs/);
  operations.length = 0;
  const current = reopened.workspace.useWorkspace();
  assert.equal(
    current.save({ briefs: current.workspace.briefs.filter((b) => b.id !== 'brief-a') }),
    true,
    'cached workspace must remain editable after a plan-limit error'
  );
  await assert.rejects(reopened.workspace.flushWorkspace());
  assert.equal(
    operations[0],
    'delete',
    'deletions must free capacity before attempting pending creates'
  );
  const afterDelete = reopened.workspace.useWorkspace();
  afterDelete.save({
    briefs: afterDelete.workspace.briefs.filter((b) => b.id !== 'pending-brief'),
  });
  await reopened.workspace.flushWorkspace();
  assert.equal(reopened.workspace.useWorkspace().cloudError, '');
});

test('a pending paid action does not block editing an existing free brief', async () => {
  const h = workspaceHarness({
    createBrief: async () => {
      throw new ApiError(402, 'This template requires Premium.');
    },
  });
  h.remote.briefs.push(exampleBrief({ version: 1 }));
  await h.workspace.bindWorkspaceUser('user-a');
  await h.workspace.refreshWorkspace();
  h.workspace.useWorkspace().save({
    briefs: [
      exampleBrief({ id: 'paid-template' }),
      { ...h.workspace.useWorkspace().workspace.briefs[0], title: 'My updated brief' },
    ],
  });
  await assert.rejects(h.workspace.flushWorkspace());
  assert.equal(h.calls[0][0], 'save');
  assert.equal(h.calls[0][2].title, 'My updated brief');
});

test('a rejected welcome upload cannot hide saved plans when the app reopens', async () => {
  const savedPlan = exampleBrief({
    version: 3,
    planning: {
      status: 'ready',
      plan: { name: 'Saved plan', summary: '', pages: [], features: [], questions: [] },
      messages: [],
    },
  });
  const initial = workspaceHarness();
  initial.remote.briefs.push(savedPlan);
  await initial.workspace.bindWorkspaceUser('user-a');
  await initial.workspace.refreshWorkspace();
  initial.workspace.useWorkspace().save({
    briefs: [
      exampleBrief({
        id: 'old-guide',
        title: 'Welcome to BriefReady',
        category: 'Guide',
        templateName: 'Welcome guide',
      }),
      ...initial.workspace.useWorkspace().workspace.briefs,
    ],
  });
  const reopened = workspaceHarness(
    {
      createBrief: async () => {
        throw new ApiError(402, 'The Free plan includes one starter template.');
      },
    },
    initial.data
  );
  reopened.remote.briefs.push(savedPlan, exampleBrief({ id: 'new-cloud-brief', version: 1 }));
  await reopened.workspace.bindWorkspaceUser('user-a');
  await reopened.workspace.refreshWorkspace();
  const loaded = reopened.workspace.useWorkspace();
  assert.equal(loaded.cloudReady, true);
  assert.ok(
    loaded.workspace.briefs.some((b) => b.id === 'old-guide'),
    'keep the unsaved guide'
  );
  assert.ok(
    loaded.workspace.briefs.some((b) => b.id === 'new-cloud-brief'),
    'fetch new saved documents despite the upload failure'
  );
  const ui = briefScreenHarness('app/(dashboard)/briefs/[id]/plan.tsx', reopened.workspace);
  const screen = ui.render(() => ui.module.default());
  assert.equal(screen.type, 'Redirect');
  assert.equal(
    screen.props.href,
    '/(dashboard)/briefs/brief-a',
    'open saved brief details instead of rendering Plan not found'
  );
});

test('refresh after a failed save preserves unsaved edits and the original conflict version', async () => {
  const versions = [];
  const h = workspaceHarness({
    saveBrief: async (_, document, version) => {
      versions.push(version);
      throw new ApiError(409, 'This brief changed.');
    },
  });
  h.remote.briefs.push(exampleBrief({ version: 1 }));
  await h.workspace.bindWorkspaceUser('user-a');
  await h.workspace.refreshWorkspace();
  h.workspace.useWorkspace().updateBrief('brief-a', (b) => ({ ...b, title: 'My draft' }));
  h.remote.briefs[0] = exampleBrief({ version: 2, title: 'Someone else edited this' });
  await h.workspace.refreshWorkspace();
  assert.equal(h.workspace.useWorkspace().cloudReady, true);
  assert.equal(h.workspace.useWorkspace().cloudConflict, true);
  assert.equal(h.workspace.useWorkspace().workspace.briefs[0].title, 'My draft');
  await assert.rejects(h.workspace.flushWorkspace());
  assert.deepEqual(versions, [1, 1], 'never rebase an unsaved edit onto a newer server version');
});

test('the onboarding guide is sent as an ordinary brief while paid templates keep their marker', async () => {
  const bodies = [];
  const api = load('lib/api/workspaces.ts', {
    './client': {
      apiRequest: async (_, options) => {
        bodies.push(options.body);
        return options.body;
      },
    },
    '@/lib/auth/session': { authorizedRequest: (request) => request('access-token') },
  }).workspaceApi;
  await api.createBrief(
    'workspace-a',
    exampleBrief({
      title: 'Welcome to BriefReady',
      category: 'Guide',
      templateName: 'Welcome guide',
    })
  );
  await api.createBrief('workspace-a', exampleBrief({ templateName: 'Premium project template' }));
  assert.equal(bodies[0].templateName, undefined);
  assert.equal(bodies[1].templateName, 'Premium project template');
});

test('the mobile workspace API uses backend verbs and versioned write envelopes', async () => {
  const calls = [];
  const api = load('lib/api/workspaces.ts', {
    './client': {
      apiRequest: async (path, options) => {
        calls.push({ path, ...options });
        return {};
      },
    },
    '@/lib/auth/session': { authorizedRequest: (request) => request('access-token') },
  }).workspaceApi;
  await api.current();
  await api.saveBrief('workspace-a', exampleBrief(), 7);
  await api.deleteBrief('workspace-a', exampleBrief({ version: 8 }));
  assert.equal(calls[0].path, '/workspaces/current');
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[1].method, 'PUT');
  assert.equal(calls[1].body.expectedVersion, 7);
  assert.equal(calls[2].method, 'DELETE');
  assert.equal(calls[2].path, '/workspaces/workspace-a/briefs/brief-a?version=8');
  assert.equal(calls[2].token, 'access-token');
});

test('duplicated briefs copy signed attachments without reusing another brief storage path', async () => {
  let sent;
  const api = load(
    'lib/api/workspaces.ts',
    {
      './client': {
        apiRequest: async (_, options) => {
          sent = options.body;
          return sent;
        },
      },
      '@/lib/auth/session': { authorizedRequest: (request) => request('access-token') },
    },
    { fetch: async () => ({ ok: true, arrayBuffer: async () => Uint8Array.from([255, 0]).buffer }) }
  ).workspaceApi;
  await api.createBrief(
    'workspace-a',
    exampleBrief({
      questions: [
        {
          id: 'q1',
          section: 'Files',
          label: 'Photo',
          hint: '',
          attachments: [
            {
              id: 'f1',
              name: 'photo.png',
              kind: 'image',
              mimeType: 'image/png',
              storagePath: 'old-brief/photo.png',
              dataUrl: 'https://example.test/signed',
            },
          ],
        },
      ],
    })
  );
  assert.equal(sent.questions[0].attachments[0].storagePath, undefined);
  assert.equal(sent.questions[0].attachments[0].dataUrl, 'data:image/png;base64,/wA=');
});

test('planning fetches a saved version and submits a real backend job', async () => {
  const calls = [];
  let flushed = false;
  const planning = load('lib/api/planning.ts', {
    '../planning/current-plan': load('lib/planning/current-plan.ts', {}),
    './client': {
      apiRequest: async (path, options) => {
        calls.push({ path, ...options });
        return options.method === 'GET'
          ? null
          : {
              id: 'job-a',
              status: 'ready',
              result: { plan: { name: 'Real plan' }, reply: 'Ready', changed: true },
            };
      },
    },
    '@/lib/auth/session': { authorizedRequest: (request) => request('access-token') },
    '@/store/workspace-store': {
      flushWorkspace: async () => {
        flushed = true;
      },
    },
    './workspaces': {
      workspaceApi: { get: async () => ({ briefs: [exampleBrief({ version: 9 })] }) },
    },
  });
  const result = await planning.runPlanningJob(
    'workspace-a',
    'brief-a',
    new AbortController().signal
  );
  assert.equal(flushed, true);
  assert.equal(calls[1].path, '/workspaces/workspace-a/briefs/brief-a/planning/jobs');
  assert.equal(calls[1].body.expectedVersion, 9);
  assert.equal(calls[1].body.operation, 'analyze');
  assert.equal(result.plan.name, 'Real plan');
});

test('the request client accepts a null planning job but rejects malformed JSON', async () => {
  let malformed = false;
  const api = load(
    'lib/api/client.ts',
    { 'expo-constants': { expoConfig: {} } },
    {
      __DEV__: true,
      process: { env: {} },
      fetch: async () => ({
        status: 200,
        ok: true,
        json: async () => {
          if (malformed) throw new Error('Invalid JSON');
          return null;
        },
      }),
    }
  );
  assert.equal(await api.apiRequest('/planning/jobs'), null);
  malformed = true;
  await assert.rejects(api.apiRequest('/planning/jobs'), (error) => error.status === 502);
});

function profile(values = {}) {
  return {
    user_id: 'user-a',
    name: '',
    dob: null,
    role: null,
    workspace: null,
    completed_at: null,
    updated_at: '2026-12-13T10:00:00Z',
    ...values,
  };
}

function setupHarness() {
  const helpers = load('lib/setup.ts', { '@repo/core': { ROLES: roles } });
  const { useSetupStore } = load('store/setup-store.ts', {
    zustand: require('zustand'),
    '@/lib/setup': helpers,
  });
  return { ...helpers, store: useSetupStore };
}

test('deployed origin gains /api/v1 and an explicit API base is not duplicated', () => {
  for (const input of [
    'https://brief-ready-taxu.onrender.com',
    'https://brief-ready-taxu.onrender.com/',
    'https://brief-ready-taxu.onrender.com/api/v1/',
  ]) {
    const api = load(
      'lib/api/client.ts',
      { 'expo-constants': {} },
      { __DEV__: true, process: { env: { EXPO_PUBLIC_API_URL: input } }, fetch: global.fetch }
    );
    assert.equal(api.API_BASE_URL, 'https://brief-ready-taxu.onrender.com/api/v1');
  }
});

test('setup restores partial server progress at the first unfinished screen', () => {
  const setup = setupHarness();
  const account = profile({ name: 'Alice', dob: '2000-02-29' });
  setup.store.getState().receive(account);
  assert.equal(setup.nextSetupRoute(setup.store.getState().data), '/(setup)/role');
  setup.store.getState().receive(profile());
  assert.equal(setup.nextSetupRoute(setup.store.getState().data), '/(setup)/name');
  assert.equal(setup.isValidSetupDob('2001-02-29'), false);
  assert.equal(setup.isValidSetupDob('2000-02-29'), true);
  assert.equal(setup.isValidSetupDob('2999-01-01'), false);
});

test('background profile fetches preserve edited fields and update untouched ones', () => {
  const setup = setupHarness();
  setup.store.getState().receive(profile());
  setup.store.getState().update('name', 'Unsaved name');
  setup.store
    .getState()
    .receive(profile({ name: 'Old name', role: 'Designer', updated_at: '2026-12-13T11:00:00Z' }));
  assert.equal(setup.store.getState().data.name, 'Unsaved name');
  assert.equal(setup.store.getState().data.role, 'Designer');
});

test('save confirmation normalizes submitted text but preserves edits made during saving', () => {
  const setup = setupHarness();
  setup.store.getState().receive(profile());
  setup.store.getState().update('name', '  Alice  ');
  setup.store.getState().saved(profile({ name: 'Alice' }), { name: 'Alice' });
  assert.equal(setup.store.getState().data.name, 'Alice');
  assert.equal(setup.store.getState().dirty.name, undefined);
  setup.store.getState().update('name', 'A newer edit');
  setup.store.getState().saved(profile({ name: 'Alice' }), { name: 'Alice' });
  assert.equal(setup.store.getState().data.name, 'A newer edit');
  assert.equal(setup.store.getState().dirty.name, true);
});

test('older setup responses and old-account saves cannot overwrite the current draft', () => {
  const setup = setupHarness();
  setup.store.getState().receive(profile({ name: 'New', updated_at: '2026-12-13T12:00:00Z' }));
  setup.store.getState().receive(profile({ name: 'Old' }));
  setup.store.getState().saved(profile({ name: 'Old' }), { name: 'Old' });
  assert.equal(setup.store.getState().data.name, 'New');
  setup.store.getState().receive(profile({ user_id: 'user-b' }));
  setup.store.getState().saved(profile({ name: 'Alice' }), { name: 'Alice' });
  assert.equal(setup.store.getState().data.name, '');
  assert.equal(setup.store.getState().userId, 'user-b');
  setup.store.getState().reset();
  assert.equal(setup.store.getState().userId, null);
});

test('setup uses authenticated GET, per-field PATCH, and final completion POST', async () => {
  const calls = [];
  const api = load('lib/api/setup.ts', {
    './client': {
      ApiError,
      apiRequest: async (route, options) => {
        calls.push({ route, ...options });
        return profile();
      },
    },
    '@/lib/auth/session': { authorizedRequest: (request) => request('user-token') },
  }).setupApi;
  const controller = new AbortController();
  await api.get(controller.signal);
  await api.save({ name: 'Alice' });
  await api.complete({ name: 'Alice', dob: '2000-01-01', role: 'Designer', workspace: 'Studio' });
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].signal, controller.signal);
  assert.equal(calls[1].method, 'PATCH');
  assert.equal(Object.keys(calls[1].body).join(','), 'name');
  assert.equal(calls[2].route, '/setup/complete');
  assert.equal(calls[2].method, 'POST');
  assert(calls.every((call) => call.token === 'user-token'));
});

test('malformed setup responses are rejected instead of marking onboarding complete', async () => {
  const api = load('lib/api/setup.ts', {
    './client': {
      ApiError,
      apiRequest: async () => ({ user_id: 'user-a', completed_at: 'unexpected' }),
    },
    '@/lib/auth/session': { authorizedRequest: (request) => request('user-token') },
  }).setupApi;
  await assert.rejects(api.get(), (error) => error.status === 502);
});

test('TanStack setup save cancels a stale profile fetch and caches the save response', async (context) => {
  const query = require('@tanstack/react-query');
  const queryClient = new query.QueryClient({
    defaultOptions: {
      queries: { gcTime: 0, retry: false },
      mutations: { gcTime: 0, retry: false },
    },
  });
  context.after(() => queryClient.clear());
  const setup = setupHarness();
  setup.store.getState().receive(profile());
  setup.store.getState().update('name', 'Alice');
  const authState = { session: session() };
  const authStore = Object.assign((selector) => selector(authState), { getState: () => authState });
  const hooks = load('hooks/use-setup.ts', {
    '@tanstack/react-query': {
      ...query,
      useMutation: (options) => options,
      useQueryClient: () => queryClient,
    },
    react: {},
    '@/lib/api/client': { ApiError },
    '@/lib/api/setup': {
      setupApi: {
        save: async () => profile({ name: 'Alice', updated_at: '2026-12-13T11:00:00Z' }),
      },
    },
    '@/store/auth-store': { useAuthStore: authStore },
    '@/store/setup-store': { useSetupStore: setup.store },
  });
  const key = ['account', 'user-a', 'setup'];
  queryClient.setQueryData(key, profile());
  let cancelled = false;
  const pending = queryClient
    .fetchQuery({
      queryKey: key,
      staleTime: 0,
      queryFn: ({ signal }) =>
        new Promise((resolve, reject) =>
          signal.addEventListener('abort', () => {
            cancelled = true;
            reject(new Error('cancelled'));
          })
        ),
    })
    .catch(() => {});
  const mutation = new query.MutationObserver(queryClient, hooks.useSaveSetup());
  await mutation.mutate({ name: 'Alice' });
  await pending;
  assert.equal(cancelled, true);
  assert.equal(queryClient.getQueryData(key).name, 'Alice');
  assert.equal(setup.store.getState().dirty.name, undefined);
});
