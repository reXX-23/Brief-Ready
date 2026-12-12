"use client";

import type { Brief } from "../../../app/components/dashboard/workspace-types";
import { briefMarkdown } from "../../../app/components/dashboard/brief-fields";
import styles from "../planning.module.css";

export function ChangeComparison({ before, after }: { before: Brief; after: Brief }) {
  const beforeRows = new Map(before.questions?.map((q) => [q.id, q]));
  const afterRows = new Map(after.questions?.map((q) => [q.id, q]));
  const changes: { name: string; before: string; after: string }[] = [];
  for (const field of ["title", "request", "category", "sections"] as const) {
    if (JSON.stringify(before[field]) !== JSON.stringify(after[field])) changes.push({ name: field,
      before: typeof before[field] === "string" ? before[field] : (before[field] ?? []).join(", "),
      after: typeof after[field] === "string" ? after[field] : (after[field] ?? []).join(", ") });
  }
  const describe = (brief: Brief, id: string) => {
    const q = brief.questions?.find((q) => q.id === id);
    if (!q) return "Removed";
    return [q.label, `Table: ${q.section}`, brief.answers?.[id] ?? "", q.pillLabel, q.statusLabel ?? q.status,
      q.tone, q.priority, q.milestone, ...(q.links ?? []), ...(q.attachments ?? []).map((f) => `File: ${f.name}`)].filter(Boolean).join("\n");
  };
  for (const id of new Set([...beforeRows.keys(), ...afterRows.keys()])) {
    const old = describe(before, id), next = describe(after, id);
    if (old !== next) changes.push({ name: afterRows.get(id)?.label ?? beforeRows.get(id)!.label, before: old, after: next });
  }
  const order = (brief: Brief) => brief.questions?.map((q) => q.id).join(", ");
  if (order(before) !== order(after)) changes.push({ name: "Row order", before: before.questions?.map((q) => q.label).join(" → ") ?? "", after: after.questions?.map((q) => q.label).join(" → ") ?? "" });
  return <div className={styles.changeList}>{changes.length ? changes.map((change, index) => <details key={index} open={changes.length < 5}><summary>{change.name}</summary><div className={styles.changeColumns}><div><strong>Before</strong><pre>{change.before || "Empty"}</pre></div><div><strong>After</strong><pre>{change.after || "Empty"}</pre></div></div></details>) : <p>No document text changes.</p>}<details><summary>Full brief preview</summary><pre>{briefMarkdown(after)}</pre></details></div>;
}
