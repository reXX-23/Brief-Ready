import type { Brief, BriefQuestion, PlanningSession, BriefSnapshot } from './types';
import { applyBriefEdits } from './brief-edits';
import { documentKey } from './current-plan';

export function applyPlanningSession(brief: Brief, session: PlanningSession): Brief {
  if (session.proposalDocument && session.proposalDocument !== documentKey(brief))
    throw new Error(
      'The brief changed while AI was working. Your edits are safe. Ask again using the latest brief.'
    );
  if (session.proposalVersion !== undefined && session.proposalVersion !== brief.version)
    throw new Error('This brief changed. Discard this preview and request a new change.');
  const snapshot = (): BriefSnapshot => ({
    title: brief.title,
    request: brief.request,
    category: brief.category,
    sections: brief.sections,
    answers: brief.answers,
    questions: brief.questions?.map((q) => ({
      ...q,
      attachments: q.attachments?.map((file) => ({
        ...file,
        dataUrl: file.storagePath ? '' : file.dataUrl,
      })),
    })),
    plan: brief.planning?.plan,
    hiddenDetailIds: brief.planning?.hiddenDetailIds,
    manualEdits: brief.planning?.manualEdits,
  });
  if (session.restoreSnapshot) {
    const { restoreSnapshot, ...rest } = session;
    return {
      ...brief,
      ...restoreSnapshot,
      planning: {
        ...rest,
        proposalVersion: undefined,
        proposalDocument: undefined,
        plan: restoreSnapshot.plan,
        hiddenDetailIds: restoreSnapshot.hiddenDetailIds,
        manualEdits: restoreSnapshot.manualEdits,
        undoSnapshot: snapshot(),
        documentEdits: [],
        editBatchId: undefined,
        appliedEditBatchId: undefined,
      },
      updatedAt: new Date().toISOString(),
    };
  }
  const freshEdits =
    !!session.editBatchId && session.editBatchId !== brief.planning?.appliedEditBatchId;
  const edits = freshEdits ? (session.documentEdits ?? []) : [];
  const hidden = new Set(brief.planning?.hiddenDetailIds ?? []);
  if (freshEdits) {
    for (const page of session.plan?.pages ?? []) {
      if (!brief.planning?.plan?.pages.some((previous) => previous.id === page.id))
        hidden.delete(`plan-page-${page.id}`);
    }
  }
  for (const edit of edits) {
    if (edit.action === 'remove_all_pages') {
      for (const question of brief.questions ?? []) {
        if (question.id.startsWith('plan-page-') || question.section.toLowerCase() === 'pages')
          hidden.add(question.id);
      }
    }
    if (edit.action === 'remove_detail' && edit.targetId) hidden.add(edit.targetId);
    if (edit.action === 'add_detail' && edit.targetId) hidden.delete(edit.targetId);
  }
  const changed =
    freshEdits &&
    (edits.length > 0 || JSON.stringify(session.plan) !== JSON.stringify(brief.planning?.plan));
  const planning = {
    ...session,
    proposalVersion: undefined,
    proposalDocument: undefined,
    undoSnapshot: changed ? snapshot() : brief.planning?.undoSnapshot,
    hiddenDetailIds: [...hidden],
    appliedEditBatchId: session.editBatchId ?? brief.planning?.appliedEditBatchId,
  };
  const updated = { ...brief, planning, updatedAt: new Date().toISOString() };
  if (!session.plan) return updated;
  if (!freshEdits && !brief.planning?.plan) return updated;
  if (!freshEdits && JSON.stringify(session.plan) === JSON.stringify(brief.planning?.plan))
    return updated;
  const plan = session.plan;
  const existing = brief.questions ?? [];
  const questions: BriefQuestion[] = existing.filter(
    (question) => !/^plan-(page|feature|question)-/.test(question.id) && question.id !== 'overview'
  );
  const answers = Object.fromEntries(
    Object.entries(brief.answers ?? {}).filter(
      ([id]) => !/^plan-(page|feature|question)-/.test(id) && id !== 'overview'
    )
  );
  const add = (
    id: string,
    section: string,
    label: string,
    answer: string,
    generatedSection?: string | null
  ) => {
    if (hidden.has(id)) return;
    const previous = existing.find((question) => question.id === id);
    questions.push({
      ...previous,
      id,
      section: generatedSection ?? previous?.section ?? section,
      label: id === 'overview' ? (previous?.label ?? label) : label,
      hint: previous?.hint ?? '',
    });
    answers[id] = answer;
  };
  add('overview', 'Project', 'Application summary', plan.summary);
  plan.pages
    .filter((entry) => entry.selected)
    .forEach((entry) =>
      add(`plan-page-${entry.id}`, 'Pages', entry.name, entry.purpose, entry.section)
    );
  plan.features
    .filter((entry) => entry.selected)
    .forEach((entry) =>
      add(`plan-feature-${entry.id}`, 'Features', entry.name, entry.purpose, entry.section)
    );
  plan.questions.forEach((entry) =>
    add(`plan-question-${entry.id}`, 'Questions', entry.question, entry.answer)
  );
  // Reconciliation preserves the document's row order, including generated rows.
  const ranks = new Map(existing.map((question, index) => [question.id, index]));
  questions.sort((a, b) => (ranks.get(a.id) ?? Infinity) - (ranks.get(b.id) ?? Infinity));
  const result = applyBriefEdits(
    { ...updated, title: plan.name || brief.title, questions, answers },
    edits
  );
  const remaining = new Set(result.questions?.map((q) => q.id));
  for (const q of questions) if (!remaining.has(q.id)) hidden.add(q.id);
  result.planning = { ...planning, hiddenDetailIds: [...hidden] };
  return result;
}
