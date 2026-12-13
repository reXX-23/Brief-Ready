import type { ApplicationPlan, Brief, PlanningSession } from './types';

export function documentKey(brief: Brief): string {
  return JSON.stringify(
    {
      title: brief.title,
      request: brief.request,
      category: brief.category,
      sections: brief.sections ?? [],
      answers: brief.answers ?? {},
      questions:
        brief.questions?.map((row) => ({
          ...row,
          attachments: (row.attachments ?? []).map((file) => ({
            ...file,
            dataUrl: file.storagePath ? '' : file.dataUrl,
          })),
        })) ?? [],
    },
    (_key, value) =>
      value && typeof value === 'object' && !Array.isArray(value)
        ? Object.fromEntries(
            Object.entries(value)
              .filter(([, entry]) => entry !== undefined)
              .sort(([a], [b]) => a.localeCompare(b))
          )
        : value
  );
}

/** Use the document the user actually edited, rather than an older chat snapshot. */
export function currentPlan(brief: Brief, fallback?: ApplicationPlan): ApplicationPlan {
  const previous = brief.planning?.plan ?? fallback;
  const rows = brief.questions ?? [];
  const answers = brief.answers ?? {};
  const collection = (kind: 'pages' | 'features') => {
    const prefix = kind === 'pages' ? 'plan-page-' : 'plan-feature-';
    return (previous?.[kind] ?? []).flatMap((item) => {
      const row = rows.find((entry) => entry.id === `${prefix}${item.id}`);
      if (!row) return item.selected ? [] : [item];
      return [{ ...item, name: row.label, purpose: answers[row.id] ?? '', section: row.section }];
    });
  };
  return {
    ...previous,
    name: brief.title || 'Untitled brief',
    summary: answers.overview ?? previous?.summary ?? brief.request,
    pages: collection('pages'),
    features: collection('features'),
    questions: (previous?.questions ?? []).flatMap((item) => {
      const row = rows.find((entry) => entry.id === `plan-question-${item.id}`);
      return row ? [{ ...item, question: row.label, answer: answers[row.id] ?? '' }] : [];
    }),
    stage: previous?.stage ?? 'draft',
    assumptions: previous?.assumptions ?? [],
  };
}

export function initialSession(brief: Brief): PlanningSession {
  return brief.planning ?? { status: 'ready', plan: currentPlan(brief), messages: [] };
}
