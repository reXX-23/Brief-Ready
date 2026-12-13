/* global __dirname */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const ts = require('typescript');

function load(file, dependencies = {}) {
  const filename = path.resolve(__dirname, '..', file);
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  vm.runInNewContext(
    code,
    {
      exports,
      require: (name) => {
        if (!(name in dependencies)) throw new Error(`Unexpected dependency ${name}`);
        return dependencies[name];
      },
      setTimeout,
      clearTimeout,
      AbortController,
      Date,
      Error,
      console,
      requestAnimationFrame: (callback) => callback(),
    },
    { filename }
  );
  return exports;
}
const current = load('lib/planning/current-plan.ts');
const edits = load('lib/planning/brief-edits.ts');
const { applyPlanningSession } = load('lib/planning/plan-brief.ts', {
  './brief-edits': edits,
  './current-plan': current,
});
const plan = () => ({
  name: 'Shop',
  summary: 'A shop',
  pages: [{ id: 'home', name: 'Home', purpose: 'Old copy', selected: true, section: 'Screens' }],
  features: [],
  questions: [],
  assumptions: ['Existing assumption'],
  stage: 'clarifying',
});
const brief = () => ({
  id: 'brief-a',
  version: 8,
  title: 'Shop',
  category: 'Website',
  request: 'Build a shop',
  createdAt: 'today',
  sections: ['Screens', 'Notes'],
  questions: [
    { id: 'overview', section: 'Project', label: 'Summary', hint: '' },
    {
      id: 'plan-page-home',
      section: 'Screens',
      label: 'Landing',
      hint: '',
      attachments: [
        {
          id: 'file',
          name: 'Design',
          kind: 'image',
          mimeType: 'image/png',
          dataUrl: '',
          storagePath: 'private/design',
        },
      ],
    },
    { id: 'custom', section: 'Notes', label: 'Budget', hint: '' },
    { id: 'plan-requirement-review', section: 'Notes', label: 'Reviewed row', hint: '' },
  ],
  answers: {
    overview: 'A shop',
    'plan-page-home': 'Manual copy',
    custom: 'Keep this',
    'plan-requirement-review': 'Evidence',
  },
  planning: { status: 'ready', plan: plan(), messages: [] },
});

test('AI receives current manual edits, sections, assumptions and clarifying stage', () => {
  const document = brief();
  const sent = current.currentPlan(document);
  assert.equal(sent.pages[0].name, 'Landing');
  assert.equal(sent.pages[0].purpose, 'Manual copy');
  assert.equal(sent.pages[0].section, 'Screens');
  assert.equal(sent.stage, 'clarifying');
  assert.equal(sent.assumptions[0], 'Existing assumption');
  document.questions = document.questions.filter((q) => q.id !== 'plan-page-home');
  assert.equal(current.currentPlan(document).pages.length, 0);
});

test('targeted backend edits update the same brief, preserving custom and reviewed rows', () => {
  const document = brief();
  const session = {
    ...document.planning,
    plan: current.currentPlan(document),
    editBatchId: 'job-1',
    proposalVersion: 8,
    proposalDocument: current.documentKey(document),
    documentEdits: [
      { action: 'set_detail_notes', targetId: 'custom', value: 'Updated budget' },
      { action: 'rename_section', targetId: 'Screens', value: 'Store screens' },
      { action: 'rename_file', targetId: 'file', value: 'New design.png' },
    ],
  };
  const updated = applyPlanningSession(document, session);
  assert.equal(updated.answers.custom, 'Updated budget');
  assert.equal(updated.answers['plan-requirement-review'], 'Evidence');
  const row = updated.questions.find((q) => q.id === 'plan-page-home');
  assert.equal(row.section, 'Store screens');
  assert.equal(row.attachments[0].name, 'New design.png');
  assert.equal(row.attachments[0].storagePath, 'private/design');
  assert.equal(updated.planning.proposalDocument, undefined);
  assert.equal(document.answers.custom, 'Keep this');
});

test('stale AI responses cannot overwrite either synced or unsynced edits', () => {
  const document = brief();
  const session = {
    ...document.planning,
    editBatchId: 'job-1',
    proposalVersion: 8,
    proposalDocument: current.documentKey(document),
  };
  assert.throws(() => applyPlanningSession({ ...document, version: 9 }, session), /changed/);
  assert.throws(
    () => applyPlanningSession({ ...document, title: 'Manual rename' }, session),
    /changed/
  );
});

test('chat activity does not rebuild template rows and edit batches apply once', () => {
  const template = { ...brief(), planning: undefined };
  const updated = applyPlanningSession(template, current.initialSession(template));
  assert.equal(updated.questions.length, template.questions.length);
  const session = {
    ...updated.planning,
    editBatchId: 'once',
    documentEdits: [{ action: 'duplicate_detail', targetId: 'custom', value: 'copy' }],
  };
  const applied = applyPlanningSession(updated, session);
  const repeated = applyPlanningSession(applied, applied.planning);
  assert.equal(repeated.questions.filter((q) => q.id === 'copy').length, 1);
});

test('removed generated details stay removed in later AI revisions', () => {
  const document = brief();
  const removed = applyPlanningSession(document, {
    ...document.planning,
    editBatchId: 'remove',
    documentEdits: [{ action: 'remove_detail', targetId: 'plan-page-home', value: '' }],
  });
  const revised = applyPlanningSession(removed, {
    ...removed.planning,
    editBatchId: 'later',
    documentEdits: [],
  });
  assert.equal(
    revised.questions.some((q) => q.id === 'plan-page-home'),
    false
  );
});

function apiHarness({ flushError, abortOnPost = false } = {}) {
  const calls = [];
  const controller = new AbortController();
  const api = load('lib/api/planning.ts', {
    '../planning/current-plan': current,
    './client': {
      apiRequest: async (url, options) => {
        calls.push({ url, ...options });
        if (options.method === 'GET') return null;
        if (abortOnPost && options.method === 'POST') {
          controller.abort();
          return { id: 'job', status: 'running' };
        }
        return {
          id: 'job',
          status: 'ready',
          result: {
            plan: plan(),
            reply: 'Updated',
            changed: true,
            edits: [{ action: 'set_brief_title', targetId: null, value: 'New title' }],
          },
        };
      },
    },
    '@/lib/auth/session': { authorizedRequest: (request) => request('token') },
    '@/store/workspace-store': {
      flushWorkspace: async () => {
        if (flushError) throw new Error('Save failed');
      },
    },
    './workspaces': { workspaceApi: { get: async () => ({ briefs: [brief()] }) } },
  });
  return { ...api, calls, controller };
}

test('revision posts to the authenticated backend using saved version and current document', async () => {
  const h = apiHarness();
  const result = await h.runPlanningJob(
    'workspace',
    'brief-a',
    h.controller.signal,
    plan(),
    'Rename my brief'
  );
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].method, 'POST');
  assert.equal(h.calls[0].token, 'token');
  assert.equal(h.calls[0].body.expectedVersion, 8);
  assert.equal(h.calls[0].body.operation, 'revise');
  assert.equal(h.calls[0].body.plan.pages[0].purpose, 'Manual copy');
  assert.equal(result.edits[0].action, 'set_brief_title');
  assert.equal(result.editBatchId, 'job');
  assert.equal(result.baseDocument, current.documentKey(brief()));
});

test('failed saves block AI and cancellation reaches backend with a fresh signal', async () => {
  const failed = apiHarness({ flushError: true });
  await assert.rejects(
    failed.runPlanningJob('workspace', 'brief-a', failed.controller.signal, plan(), 'Edit'),
    /Save failed/
  );
  assert.equal(failed.calls.length, 0);
  const cancelled = apiHarness({ abortOnPost: true });
  await assert.rejects(
    cancelled.runPlanningJob('workspace', 'brief-a', cancelled.controller.signal, plan(), 'Edit'),
    /stopped/
  );
  assert.equal(cancelled.calls[1].method, 'DELETE');
  assert.equal(cancelled.calls[1].signal.aborted, false);
});

test('document comparisons ignore object order, missing empty attachments and signed URL refreshes', () => {
  const original = brief();
  const changed = JSON.parse(JSON.stringify(original));
  changed.questions = changed.questions.map((row) =>
    Object.fromEntries(Object.entries({ ...row, attachments: row.attachments ?? [] }).reverse())
  );
  changed.questions[1].attachments[0].dataUrl = 'https://new-signed-url';
  assert.equal(current.documentKey(changed), current.documentKey(original));
});

function saveButtonHarness(flush) {
  const alerts = [];
  const { BriefSaveButton } = load('components/planning/BriefSaveButton.tsx', {
    react: { useState: () => [false, () => {}] },
    'react/jsx-runtime': {
      jsx: (type, props) => ({ type, props }),
      jsxs: (type, props) => ({ type, props }),
    },
    'react-native': {
      Alert: { alert: (...args) => alerts.push(args) },
      Keyboard: { dismiss: () => {} },
      Pressable: 'Pressable',
      Text: 'Text',
      StyleSheet: { create: (styles) => styles },
    },
    '@/store/workspace-store': {
      useWorkspace: () => ({
        cloudReady: true,
        cloudId: 'workspace',
        cloudSaving: false,
        canEdit: true,
        workspace: { briefs: [brief()] },
      }),
      flushWorkspace: flush,
    },
    '@/theme/ThemeProvider': { useTheme: () => ({ colors: {} }) },
    '@/theme/tokens': { fonts: {} },
  });
  return { button: BriefSaveButton({ briefId: 'brief-a' }), alerts };
}

test('Save brief confirms only after the backend write completes', async () => {
  let finish;
  const h = saveButtonHarness(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  const pending = h.button.props.onPress();
  await Promise.resolve();
  assert.equal(h.alerts.length, 0);
  finish();
  await pending;
  assert.equal(h.alerts[0][0], 'Brief saved');
});

test('Save brief shows write failures without a success confirmation', async () => {
  const h = saveButtonHarness(async () => {
    throw new Error('Backend unavailable');
  });
  await h.button.props.onPress();
  assert.equal(h.alerts.length, 1);
  assert.equal(h.alerts[0][0], 'Could not save brief');
  assert.equal(h.alerts[0][1], 'Backend unavailable');
});
