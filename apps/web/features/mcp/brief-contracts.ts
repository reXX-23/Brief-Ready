import { z } from "zod";
import { briefQuestions } from "../../app/components/dashboard/brief-fields";

export const briefCategory = z.enum(["Website", "App", "Design", "Campaign"]);
export const pillTone = z.enum(["neutral", "green", "blue", "amber", "purple"]);
export const customPill = z.strictObject({
  id: z
    .string()
    .min(1)
    .max(160)
    .regex(/^[a-zA-Z0-9_-]+$/),
  label: z.string().trim().min(1).max(40),
  tone: pillTone,
});
export const detailProperties = {
  label: z.string().trim().min(1).max(300).optional(),
  section: z.string().trim().min(1).max(80).optional(),
  notes: z.string().max(100_000).optional(),
  hint: z.string().max(20_000).optional(),
  status: z.enum(["confirmed", "unclear", "missing", "draft", "in-progress", "ready"]).nullable().optional(),
  priority: z.enum(["Must-have", "Should-have", "Later"]).nullable().optional(),
  milestone: z.string().max(80).nullable().optional(),
  tone: z
    .enum(["neutral", "green", "blue", "amber", "purple"])
    .nullable()
    .optional(),
  pillLabel: z.string().max(40).nullable().optional(),
  statusLabel: z.string().max(40).nullable().optional(),
  priorityLabel: z.string().max(40).nullable().optional(),
  pills: z
    .array(customPill)
    .max(20)
    .refine(
      (pills) => new Set(pills.map((pill) => pill.id)).size === pills.length,
      "Pill IDs must be unique inside a detail",
    )
    .optional(),
  hiddenPills: z
    .array(z.enum(["category", "priority", "status"]))
    .max(3)
    .optional(),
  links: z
    .array(
      z
        .string()
        .max(2000)
        .regex(/^https?:\/\//),
    )
    .max(20)
    .optional(),
};
export const newDetail = z.strictObject({
  ...detailProperties,
  id: z
    .string()
    .min(1)
    .max(160)
    .regex(/^[a-zA-Z0-9_-]+$/),
  label: z.string().trim().min(1).max(300),
  section: z.string().trim().min(1).max(80),
});
export const sectionNames = z.array(z.string().trim().min(1).max(80)).max(200);
export const createBriefInput = z.strictObject({
  workspace_id: z.string().uuid(),
  idempotency_key: z
    .string()
    .min(1)
    .max(128)
    .regex(/^[a-zA-Z0-9_-]+$/),
  title: z.string().trim().min(1).max(160),
  request: z.string().max(50_000),
  category: briefCategory,
  sections: sectionNames.optional(),
  details: z.array(newDetail).max(200),
});
export const prepareBriefInput = createBriefInput
  .omit({ idempotency_key: true })
  .extend({
    workspace_id: z.string().uuid().optional(),
  });
export const updateBriefInput = z.strictObject({
  brief_id: z.string().uuid(),
  expected_version: z.number().int().min(1),
  title: z.string().trim().min(1).max(160).optional(),
  request: z.string().max(50_000).optional(),
  category: briefCategory.optional(),
  sections: sectionNames.optional(),
  details: z
    .array(
      z.strictObject({
        detail_id: z.string().min(1).max(160),
        changes: z
          .strictObject(detailProperties)
          .refine(
            (value) => Object.keys(value).length > 0,
            "Supply at least one changed property",
          ),
      }),
    )
    .max(200)
    .optional(),
  add_details: z.array(newDetail).max(200).optional(),
  remove_detail_ids: z.array(z.string().min(1).max(160)).max(200).optional(),
});
export const readBriefOutput = z.object({
  brief_id: z.string().uuid(),
  workspace_id: z.string().uuid(),
  version: z.number().int(),
  can_edit: z.boolean().optional(),
  document: z.record(z.string(), z.unknown()),
});
export const savedBriefOutput = readBriefOutput.extend({
  editor_url: z.string().url(),
  preview_url: z.string().url(),
});
export const workspaceListOutput = z.object({
  workspaces: z.array(
    z.object({
      workspace_id: z.string().uuid(),
      name: z.string(),
      can_create: z.boolean(),
    }),
  ),
});

export type BriefDraft = z.infer<typeof createBriefInput>;
export type DraftDetail = z.infer<typeof newDetail>;
export type SavedBrief = z.infer<typeof savedBriefOutput>;
export type BriefUpdate = z.infer<typeof updateBriefInput>;
export type ReviewWorkspace = z.infer<
  typeof workspaceListOutput
>["workspaces"][number];
export type ReviewSession = {
  kind: "draft" | "saved";
  draft: BriefDraft;
  workspaces: ReviewWorkspace[];
  saved?: SavedBrief;
  can_edit: boolean;
  attachment_names: Record<string, string[]>;
};

export function draftFromSaved(saved: SavedBrief): BriefDraft {
  const document = saved.document;
  const answers = (document.answers ?? {}) as Record<string, string>;
  const questions = (document.questions ?? briefQuestions) as Record<
    string,
    unknown
  >[];
  return createBriefInput.parse({
    workspace_id: saved.workspace_id,
    idempotency_key: crypto.randomUUID(),
    title: document.title,
    request: document.request,
    category: document.category,
    sections: document.sections ?? [],
    details: questions.map((question) => ({
      ...Object.fromEntries(
        Object.entries(question).filter(
          ([key]) => key in detailProperties || key === "id",
        ),
      ),
      notes: answers[String(question.id)] ?? "",
    })),
  });
}

export function changedFields(
  before: DraftDetail,
  after: DraftDetail,
): Record<string, unknown> {
  const changes: Record<string, unknown> = {};
  for (const key of Object.keys(
    detailProperties,
  ) as (keyof typeof detailProperties)[]) {
    if (
      JSON.stringify(before[key] ?? null) !== JSON.stringify(after[key] ?? null)
    )
      changes[key] = after[key] ?? null;
  }
  return changes;
}

export function draftUpdate(
  before: BriefDraft,
  after: BriefDraft,
  saved: SavedBrief,
): BriefUpdate | null {
  const update: BriefUpdate = {
    brief_id: saved.brief_id,
    expected_version: saved.version,
  };
  if (before.title !== after.title) update.title = after.title;
  if (before.request !== after.request) update.request = after.request;
  if (before.category !== after.category) update.category = after.category;
  if (JSON.stringify(before.sections) !== JSON.stringify(after.sections))
    update.sections = after.sections;
  const oldRows = new Map(before.details.map((detail) => [detail.id, detail]));
  const newIds = new Set(after.details.map((detail) => detail.id));
  update.details = after.details.flatMap((detail) => {
    const previous = oldRows.get(detail.id);
    const changes = previous ? changedFields(previous, detail) : {};
    return Object.keys(changes).length
      ? [{ detail_id: detail.id, changes }]
      : [];
  });
  update.add_details = after.details.filter(
    (detail) => !oldRows.has(detail.id),
  );
  update.remove_detail_ids = before.details
    .filter((detail) => !newIds.has(detail.id))
    .map((detail) => detail.id);
  const hasProjectChanges =
    update.title !== undefined ||
    update.request !== undefined ||
    update.category !== undefined ||
    update.sections !== undefined;
  return !hasProjectChanges &&
    !update.details.length &&
    !update.add_details.length &&
    !update.remove_detail_ids.length
    ? null
    : updateBriefInput.parse(update);
}

export function sessionFromSaved(saved: SavedBrief): ReviewSession {
  const attachmentNames = Object.fromEntries(
    (
      (saved.document.questions ?? []) as {
        id: string;
        attachments?: { name: string }[];
      }[]
    ).map((detail) => [
      detail.id,
      (detail.attachments ?? []).map((file) => file.name),
    ]),
  );
  return {
    kind: "saved",
    draft: draftFromSaved(saved),
    saved,
    workspaces: [],
    can_edit: saved.can_edit === true,
    attachment_names: attachmentNames,
  };
}
