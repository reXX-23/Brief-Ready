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
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const exports = {};
  vm.runInNewContext(
    source,
    {
      exports,
      console,
      Date,
      setTimeout,
      clearTimeout,
      AbortController,
      URL,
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
    '@react-native-async-storage/async-storage': storage,
    react: {
      useEffect: () => {},
      useMemo: (compute) => compute(),
      useSyncExternalStore: (_, snapshot) => snapshot(),
    },
    '@repo/core': { normalizePlanningSession: (value) => value },
  });
  await workspace.bindWorkspaceUser('user-a');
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
