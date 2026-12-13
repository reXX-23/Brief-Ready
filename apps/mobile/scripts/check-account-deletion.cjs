/* global __dirname */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');

function load(relativePath, dependencies) {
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
      setTimeout,
      clearTimeout,
      require(name) {
        assert(name in dependencies, `Unexpected dependency: ${name}`);
        return dependencies[name];
      },
    },
    { filename }
  );
  return exports;
}

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function harness({ rejectServer = false, rejectCache = false } = {}) {
  const calls = [];
  let signedIn = true;
  const hooks = load('hooks/use-auth.ts', {
    '@tanstack/react-query': { useMutation: (options) => options },
    'react-native': { Alert: { alert: () => calls.push('notice') } },
    '@/lib/api/auth': {
      authApi: {
        deleteAccount: async () => {
          calls.push('server');
          if (rejectServer) throw new ApiError(503, 'Try again');
        },
      },
    },
    '@/lib/api/client': { ApiError },
    '@/lib/auth/session': {
      authorizedRequest: (request) => request('access-token'),
      clearSession: async () => {
        calls.push('session');
        signedIn = false;
      },
    },
    '@/store/auth-store': {
      useAuthStore: {
        getState: () => ({
          session: signedIn ? { user: { id: 'account-a' } } : null,
        }),
      },
    },
    '@/lib/query-client': {
      queryClient: {
        cancelQueries: async () => calls.push('cancel'),
        removeQueries: () => calls.push('queries'),
      },
    },
    '@/store/workspace-store': {
      deleteWorkspaceCache: async (id) => {
        assert.equal(id, 'account-a');
        calls.push('cache');
        if (rejectCache) throw new Error('Device storage unavailable');
      },
    },
    '@/store/setup-store': {
      useSetupStore: {
        getState: () => ({
          reset: () => calls.push('setup'),
        }),
      },
    },
    '@/store/plan-store': {
      usePlanModal: {
        getState: () => ({
          close: () => calls.push('plans'),
        }),
      },
    },
    './use-setup': {},
  });
  return { mutation: hooks.useDeleteAccount(), calls, signedIn: () => signedIn };
}

test('successful deletion clears device/account state only after the server succeeds', async () => {
  const { mutation, calls, signedIn } = harness();
  const result = await mutation.mutationFn();
  mutation.onSuccess(result);
  assert.equal(result.localCleanupFailed, false);
  assert.equal(signedIn(), false);
  assert.equal(calls[0], 'server');
  for (const action of ['cache', 'session', 'setup', 'plans', 'queries'])
    assert(calls.includes(action));
  assert(!calls.includes('notice'));
  assert.equal(mutation.retry, false);
});

test('a backend failure preserves the session and device data', async () => {
  const { mutation, calls, signedIn } = harness({ rejectServer: true });
  await assert.rejects(mutation.mutationFn(), /Try again/);
  assert.equal(signedIn(), true);
  assert.deepEqual(calls, ['server']);
});

test('a local storage failure after deletion still clears credentials and shows a notice', async () => {
  const { mutation, calls, signedIn } = harness({ rejectCache: true });
  const result = await mutation.mutationFn();
  mutation.onSuccess(result);
  assert.equal(result.localCleanupFailed, true);
  assert.equal(signedIn(), false);
  assert(calls.includes('queries'));
  assert(calls.includes('notice'));
});

test('workspace cache deletion removes only the deleted account and resets in-memory ownership', async () => {
  const storage = new Map([
    ['briefready-workspace-v1-account-a', '{}'],
    ['briefready-onboarding-v1-account-a', '{}'],
    ['briefready-workspace-v1-account-b', '{"name":"Keep this"}'],
  ]);
  const { bindWorkspaceUser, deleteWorkspaceCache, useWorkspace } = load(
    'store/workspace-store.ts',
    {
      '@react-native-async-storage/async-storage': {
        getItem: async (key) => storage.get(key) ?? null,
        multiRemove: async (keys) => keys.forEach((key) => storage.delete(key)),
      },
      react: {
        useEffect: () => {},
        useMemo: (compute) => compute(),
        useSyncExternalStore: (_, snapshot) => snapshot(),
      },
      '@repo/core': {},
      '@/lib/api/workspaces': {},
    }
  );
  await bindWorkspaceUser('account-a');
  await deleteWorkspaceCache('account-a');
  assert.equal(useWorkspace().ownerId, null);
  assert(!storage.has('briefready-workspace-v1-account-a'));
  assert(!storage.has('briefready-onboarding-v1-account-a'));
  assert.equal(storage.get('briefready-workspace-v1-account-b'), '{"name":"Keep this"}');
});
