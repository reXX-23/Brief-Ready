import { useState, type FormEvent } from "react";
import { ReviewButton, ReviewDialog, ReviewField } from "./review-controls";
import { type BriefDraft } from "../brief-contracts";

export function ProjectDialog({
  draft,
  onClose,
  onSave,
}: {
  draft: BriefDraft;
  onClose: () => void;
  onSave: (patch: Pick<BriefDraft, "title" | "request" | "category">) => void;
}) {
  const [title, setTitle] = useState(draft.title);
  const [request, setRequest] = useState(draft.request);
  const [category, setCategory] = useState(draft.category);
  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (title.trim()) onSave({ title: title.trim(), request, category });
  }
  return (
    <ReviewDialog title="Project details" onClose={onClose}>
      <form onSubmit={submit}>
        <ReviewField label="Brief name">
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            maxLength={160}
            autoFocus
          />
        </ReviewField>
        <ReviewField label="Project type">
          <select
            value={category}
            onChange={(event) =>
              setCategory(event.target.value as BriefDraft["category"])
            }
          >
            {["Website", "App", "Design", "Campaign"].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </ReviewField>
        <ReviewField label="Original request">
          <textarea
            value={request}
            onChange={(event) => setRequest(event.target.value)}
            rows={4}
            maxLength={50000}
          />
        </ReviewField>
        <div className="br-dialog-actions">
          <ReviewButton secondary onClick={onClose}>
            Cancel
          </ReviewButton>
          <ReviewButton
            onClick={(event) => {
              if (event.currentTarget.form?.reportValidity()) submit();
            }}
          >
            Apply changes
          </ReviewButton>
        </div>
      </form>
    </ReviewDialog>
  );
}

export function SectionDialog({
  original,
  sections,
  onClose,
  onSave,
}: {
  original?: string;
  sections: string[];
  onClose: () => void;
  onSave: (name: string) => void;
}) {
  const [name, setName] = useState(original ?? "");
  const [error, setError] = useState("");
  function submit(event?: FormEvent) {
    event?.preventDefault();
    const value = name.trim();
    if (sections.some((section) => section === value && section !== original)) {
      setError("A table with that name already exists.");
      return;
    }
    if (value) onSave(value);
  }
  return (
    <ReviewDialog
      title={original ? "Rename table" : "New table"}
      onClose={onClose}
    >
      <form onSubmit={submit}>
        <ReviewField label="Table name">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={80}
            autoFocus
            placeholder="e.g. Features"
          />
        </ReviewField>
        {!!error && (
          <p className="br-error" role="alert">
            {error}
          </p>
        )}
        <div className="br-dialog-actions">
          <ReviewButton secondary onClick={onClose}>
            Cancel
          </ReviewButton>
          <ReviewButton
            onClick={(event) => {
              if (event.currentTarget.form?.reportValidity()) submit();
            }}
          >
            {original ? "Rename table" : "Create table"}
          </ReviewButton>
        </div>
      </form>
    </ReviewDialog>
  );
}
