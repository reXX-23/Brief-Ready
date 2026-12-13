import type { Brief, BriefQuestion, BriefEdit } from './types';

export function applyBriefEdits(brief: Brief, edits: BriefEdit[]): Brief {
  let next = {
    ...brief,
    sections: [
      ...new Set([...(brief.sections ?? []), ...(brief.questions ?? []).map((q) => q.section)]),
    ],
    questions: [...(brief.questions ?? [])],
    answers: { ...brief.answers },
  };
  const removeRows = (section: string) => {
    for (const question of next.questions.filter((q) => q.section === section))
      delete next.answers[question.id];
    next.questions = next.questions.filter((q) => q.section !== section);
  };
  const update = (id: string | null, patch: Partial<BriefQuestion>) => {
    next.questions = next.questions.map((question) =>
      question.id === id ? { ...question, ...patch } : question
    );
  };
  for (const edit of edits) {
    const { action, targetId: id, value } = edit;
    switch (action) {
      case 'set_brief_title':
        next = { ...next, title: value };
        break;
      case 'set_brief_request':
        next = { ...next, request: value };
        break;
      case 'set_brief_category':
        next = { ...next, category: value };
        break;
      case 'add_detail':
        if (id && !next.questions.some((question) => question.id === id))
          next.questions.push({ id, label: value, section: 'Project', hint: '' });
        break;
      case 'add_section':
        if (!next.sections.includes(value)) next.sections.push(value);
        break;
      case 'clear_section':
        if (id) removeRows(id);
        break;
      case 'remove_section':
        if (id) {
          removeRows(id);
          next.sections = next.sections.filter((name) => name !== id);
        }
        break;
      case 'reorder_sections':
        next.sections = JSON.parse(value) as string[];
        break;
      case 'reorder_details': {
        const order = JSON.parse(value) as string[];
        const rows = new Map(next.questions.map((q) => [q.id, q]));
        let cursor = 0;
        next.questions = next.questions.map((q) =>
          q.section === id ? rows.get(order[cursor++]!)! : q
        );
        break;
      }
      case 'set_detail_priority':
        update(id, { priority: (value || undefined) as BriefQuestion['priority'] });
        break;
      case 'set_detail_milestone':
        update(id, { milestone: value || undefined });
        break;
      case 'set_detail_links':
        update(id, { links: JSON.parse(value) as string[] });
        break;
      case 'remove_file':
        next.questions = next.questions.map((q) => ({
          ...q,
          attachments: q.attachments?.filter((file) => file.id !== id),
        }));
        break;
      case 'move_file': {
        const owner = next.questions.find((q) => q.attachments?.some((file) => file.id === id));
        const file = owner?.attachments?.find((file) => file.id === id);
        if (file && owner?.id !== value) {
          next.questions = next.questions.map((q) =>
            q.id === value
              ? { ...q, attachments: [...(q.attachments ?? []), file] }
              : q.id === owner?.id
                ? { ...q, attachments: q.attachments?.filter((f) => f.id !== id) }
                : q
          );
        }
        break;
      }
      case 'set_detail_name':
        update(id, { label: value });
        break;
      case 'duplicate_detail': {
        const original = next.questions.find((q) => q.id === id);
        if (original && !next.questions.some((q) => q.id === value)) {
          next.questions.push({
            ...original,
            id: value,
            attachments: original.attachments?.map((file, index) => ({
              ...file,
              id: `${value}-file-${index}`,
            })),
          });
          next.answers[value] = next.answers[original.id] ?? '';
        }
        break;
      }
      case 'set_detail_section':
        update(id, { section: value });
        if (!next.sections.includes(value)) next.sections.push(value);
        break;
      case 'set_detail_notes':
        if (id) next.answers[id] = value;
        break;
      case 'set_category_label':
        update(id, { pillLabel: value });
        break;
      case 'set_status_label':
        update(id, { statusLabel: value });
        break;
      case 'set_detail_tone':
        update(id, { tone: value as BriefQuestion['tone'] });
        break;
      case 'set_detail_status':
        update(id, { status: value as BriefQuestion['status'] });
        break;
      case 'remove_detail':
        next.questions = next.questions.filter((question) => question.id !== id);
        if (id) delete next.answers[id];
        break;
      case 'remove_all_pages': {
        const removed = next.questions.filter(
          (question) =>
            question.id.startsWith('plan-page-') || question.section.toLowerCase() === 'pages'
        );
        const ids = new Set(removed.map((question) => question.id));
        next.questions = next.questions.filter((question) => !ids.has(question.id));
        for (const removedId of ids) delete next.answers[removedId];
        break;
      }
      case 'rename_section':
        next.sections = [...new Set(next.sections.map((name) => (name === id ? value : name)))];
        next.questions = next.questions.map((question) =>
          question.section === id
            ? {
                ...question,
                section: value,
                pillLabel:
                  !question.pillLabel || question.pillLabel === id
                    ? value.slice(0, 40)
                    : question.pillLabel,
              }
            : question
        );
        break;
      case 'rename_file':
        next.questions = next.questions.map((question) => ({
          ...question,
          attachments: question.attachments?.map((file) =>
            file.id === id ? { ...file, name: value } : file
          ),
        }));
        break;
    }
  }
  next.sections = [...new Set([...next.sections, ...next.questions.map((q) => q.section)])];
  return next;
}
