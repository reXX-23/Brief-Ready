import { detailStatus as legacyDetailStatus, type BriefQuestion } from '@repo/core';

const reviewStatuses = {
  confirmed: { label: 'Confirmed', tone: 'green' },
  unclear: { label: 'Needs clarification', tone: 'amber' },
  missing: { label: 'Missing', tone: 'neutral' },
} as const;

/** Keep review statuses from backend briefs visible in the mobile editor. */
export function detailStatus(question: BriefQuestion, answer: string) {
  const fallback = legacyDetailStatus(question, answer);
  const status = question.status as string | undefined;
  const review =
    status && Object.hasOwn(reviewStatuses, status)
      ? reviewStatuses[status as keyof typeof reviewStatuses]
      : undefined;
  return review
    ? {
        ...fallback,
        ...review,
        value: question.status!,
        label: question.statusLabel?.trim() || review.label,
      }
    : fallback;
}
