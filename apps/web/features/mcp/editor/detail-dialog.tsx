import { useState, type FormEvent } from "react";
import { newDetail, type DraftDetail } from "../brief-contracts";
import { ReviewButton, ReviewDialog, ReviewField } from "./review-controls";

export function DetailDialog({
  detail,
  sections,
  attachments,
  isNew,
  onClose,
  onSave,
  onRemove,
}: {
  detail: DraftDetail;
  sections: string[];
  attachments: string[];
  isNew: boolean;
  onClose: () => void;
  onSave: (detail: DraftDetail) => void;
  onRemove: () => void;
}) {
  const [value, setValue] = useState(detail);
  const [links, setLinks] = useState((detail.links ?? []).join("\n"));
  const [error, setError] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const set = (key: keyof DraftDetail, next: string) =>
    setValue((current) => ({
      ...current,
      [key]:
        next ||
        (key === "status" || key === "priority" || key === "tone" ? null : ""),
    }));

  function submit(event?: FormEvent) {
    event?.preventDefault();
    const parsed = newDetail.safeParse({
      ...value,
      links: links
        .split(/\r?\n/)
        .map((link) => link.trim())
        .filter(Boolean),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check this detail.");
      return;
    }
    onSave(parsed.data);
  }

  return (
    <ReviewDialog
      title={
        confirmRemove
          ? "Remove this detail?"
          : isNew
            ? "Add detail"
            : "Edit detail"
      }
      description={
        confirmRemove
          ? "This removes the row, its notes and attachment references when you save the brief."
          : "Make the requirement clear. You can change every property below."
      }
      onClose={onClose}
    >
      {confirmRemove ? (
        <>
          <p className="br-remove-name">{detail.label}</p>
          <div className="br-dialog-actions">
            <ReviewButton secondary onClick={() => setConfirmRemove(false)}>
              Keep detail
            </ReviewButton>
            <ReviewButton danger onClick={onRemove}>
              Remove detail
            </ReviewButton>
          </div>
        </>
      ) : (
        <form onSubmit={submit}>
          <div className="br-form-grid">
            <ReviewField label="Detail name">
              <input
                value={value.label}
                onChange={(event) => set("label", event.target.value)}
                required
                maxLength={300}
                autoFocus
                placeholder="e.g. Shopping cart"
              />
            </ReviewField>
            <ReviewField label="Table">
              <select
                value={value.section}
                onChange={(event) => set("section", event.target.value)}
              >
                {sections.map((section) => (
                  <option key={section}>{section}</option>
                ))}
              </select>
            </ReviewField>
          </div>
          <ReviewField label="Notes">
            <textarea
              value={value.notes ?? ""}
              onChange={(event) => set("notes", event.target.value)}
              rows={4}
              maxLength={100000}
              placeholder="What should this feature do?"
            />
          </ReviewField>
          <div className="br-form-grid">
            <ReviewField label="Priority">
              <select
                value={value.priority ?? ""}
                onChange={(event) => set("priority", event.target.value)}
              >
                <option value="">Not set</option>
                <option>Must-have</option>
                <option>Should-have</option>
                <option>Later</option>
              </select>
            </ReviewField>
            <ReviewField label="Status">
              <select
                value={value.status ?? "unclear"}
                onChange={(event) => setValue((current) => ({ ...current, status: event.target.value as DraftDetail["status"], statusLabel: null }))}
              >
                <option value="confirmed">Confirmed</option>
                <option value="unclear">Unclear</option>
                <option value="missing">Missing</option>
                <option value="draft">Draft</option>
                <option value="in-progress">In progress</option>
                <option value="ready">Ready</option>
              </select>
            </ReviewField>
            <ReviewField label="Milestone">
              <input
                value={value.milestone ?? ""}
                onChange={(event) => set("milestone", event.target.value)}
                maxLength={80}
                placeholder="e.g. Phase 1"
              />
            </ReviewField>
            <ReviewField label="Pill color">
              <select
                value={value.tone ?? "neutral"}
                onChange={(event) => set("tone", event.target.value)}
              >
                <option value="neutral">Silver</option>
                <option value="blue">Blue</option>
                <option value="green">Green</option>
                <option value="amber">Amber</option>
                <option value="purple">Purple</option>
              </select>
            </ReviewField>
            <ReviewField
              label="Category pill name"
              hint="Changes the visible label while keeping the table name."
            >
              <input
                value={value.pillLabel ?? ""}
                onChange={(event) => set("pillLabel", event.target.value)}
                maxLength={40}
                placeholder={value.section}
              />
            </ReviewField>
            <ReviewField
              label="Status pill name"
              hint="For example, show “To do” for Draft."
            >
              <input
                value={value.statusLabel ?? ""}
                onChange={(event) => set("statusLabel", event.target.value)}
                maxLength={40}
                placeholder="Use the default status name"
              />
            </ReviewField>
          </div>
          <ReviewField
            label="Reference links"
            hint="One HTTP or HTTPS link per line, up to 20."
          >
            <textarea
              value={links}
              onChange={(event) => setLinks(event.target.value)}
              rows={2}
              placeholder="https://example.com"
            />
          </ReviewField>
          {!!attachments.length && (
            <p className="br-attachment-note">
              Attachments kept: {attachments.join(", ")}
            </p>
          )}
          {!!error && (
            <p role="alert" className="br-error">
              {error}
            </p>
          )}
          <div className="br-dialog-actions">
            {!isNew && (
              <ReviewButton
                secondary
                danger
                className="br-push-left"
                onClick={() => setConfirmRemove(true)}
              >
                Remove detail
              </ReviewButton>
            )}
            <ReviewButton secondary onClick={onClose}>
              Cancel
            </ReviewButton>
            <ReviewButton
              onClick={(event) => {
                if (event.currentTarget.form?.reportValidity()) submit();
              }}
            >
              {isNew ? "Add detail" : "Apply changes"}
            </ReviewButton>
          </div>
        </form>
      )}
    </ReviewDialog>
  );
}
