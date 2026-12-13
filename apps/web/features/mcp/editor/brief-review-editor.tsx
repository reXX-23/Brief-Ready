import { useRef, useState } from "react";
import Icon from "../../../app/components/shared/icons";
import {
  createBriefInput,
  draftFromSaved,
  draftUpdate,
  type BriefDraft,
  type BriefUpdate,
  type DraftDetail,
  type ReviewSession,
  type SavedBrief,
} from "../brief-contracts";
import { DetailDialog } from "./detail-dialog";
import { InlineText } from "./inline-text";
import { DetailPills } from "./inline-pills";
import { ProjectDialog, SectionDialog } from "./project-dialog";
import { ReviewButton, ReviewDialog, ReviewPill } from "./review-controls";
import "./brief-review-editor.css";

type EditorProps = {
  session: ReviewSession;
  onCreate: (draft: BriefDraft) => Promise<SavedBrief>;
  onUpdate: (update: BriefUpdate) => Promise<SavedBrief>;
  onReload: (id: string) => Promise<ReviewSession>;
  onOpenLink: (url: string) => Promise<void>;
};
type DialogState =
  | { kind: "detail"; detail: DraftDetail; isNew: boolean }
  | { kind: "project" }
  | { kind: "section"; original?: string }
  | { kind: "reload" };

export function BriefReviewEditor({
  session,
  onCreate,
  onUpdate,
  onReload,
  onOpenLink,
}: EditorProps) {
  const [draft, setDraft] = useState(session.draft);
  const [baseline, setBaseline] = useState(session.draft);
  const [saved, setSaved] = useState(session.saved);
  const [attachmentNames, setAttachmentNames] = useState(
    session.attachment_names,
  );
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [view, setView] = useState<"table" | "cards">("table");
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [uncertainCreate, setUncertainCreate] = useState(false);
  const [notice, setNotice] = useState("");
  const [canEdit, setCanEdit] = useState(session.can_edit);
  const lock = useRef(false);
  // An unconfirmed create must be retried with exactly the same approved payload and key.
  const createAttempt = useRef<BriefDraft | null>(null);
  const dirty = !saved || JSON.stringify(draft) !== JSON.stringify(baseline);
  const disabled = pending || uncertainCreate || !canEdit;
  const sections = [
    ...new Set([
      ...(draft.sections ?? []),
      ...draft.details.map((detail) => detail.section),
    ]),
  ];
  const filtered = draft.details.filter((detail) =>
    `${detail.label} ${detail.notes ?? ""} ${detail.section}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );

  function change(next: BriefDraft) {
    setDraft(next);
    setNotice("");
    setError("");
  }
  function addDetail(section: string) {
    setDialog({
      kind: "detail",
      isNew: true,
      detail: {
        id: crypto.randomUUID(),
        section,
        label: "",
        notes: "",
        status: "draft",
      },
    });
  }
  function applyDetail(detail: DraftDetail) {
    change({
      ...draft,
      details:
        dialog?.kind === "detail" && dialog.isNew
          ? [...draft.details, detail]
          : draft.details.map((row) => (row.id === detail.id ? detail : row)),
    });
    setDialog(null);
  }
  function updateDetail(detail: DraftDetail) {
    if (disabled) return;
    change({
      ...draft,
      details: draft.details.map((row) =>
        row.id === detail.id ? detail : row,
      ),
    });
  }
  async function save() {
    if (lock.current || !canEdit) return;
    const parsed = createBriefInput.safeParse(draft);
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ??
          "Choose a workspace and check your brief.",
      );
      return;
    }
    lock.current = true;
    setPending(true);
    setError("");
    setNotice("");
    try {
      let result: SavedBrief;
      if (!saved) {
        createAttempt.current ??= parsed.data;
        result = await onCreate(createAttempt.current);
      } else {
        const update = draftUpdate(baseline, parsed.data, saved);
        if (!update) {
          setNotice("Everything is already saved.");
          return;
        }
        result = await onUpdate(update);
      }
      const next = draftFromSaved(result);
      setSaved(result);
      setDraft(next);
      setBaseline(next);
      setUncertainCreate(false);
      createAttempt.current = null;
      setNotice(
        "Saved to BriefReady. You can keep editing or open your brief below.",
      );
    } catch (cause) {
      const message =
        cause instanceof Error
          ? cause.message
          : "Your brief could not be saved.";
      setError(message);
      if (!saved && createAttempt.current) setUncertainCreate(true);
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  async function reload() {
    if (!saved || lock.current) return;
    lock.current = true;
    setPending(true);
    setError("");
    setDialog(null);
    try {
      const latest = await onReload(saved.brief_id);
      setDraft(latest.draft);
      setBaseline(latest.draft);
      setSaved(latest.saved);
      setAttachmentNames(latest.attachment_names);
      setCanEdit(latest.can_edit);
      setNotice("Latest saved brief loaded.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not reload this brief.",
      );
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  function openLink(url: string) {
    void onOpenLink(url).catch((cause) =>
      setError(
        cause instanceof Error ? cause.message : "Could not open this link.",
      ),
    );
  }
  function edit(detail: DraftDetail) {
    setDialog({ kind: "detail", detail, isNew: false });
  }

  return (
    <main className="br-editor">
      <header className="br-brand-row">
        <div className="br-brand">
          <span className="br-brand-mark" aria-hidden="true">
            b.
          </span>
          <span>BriefReady</span>
        </div>
        <ReviewPill tone={saved && !dirty ? "green" : "neutral"}>
          {!canEdit
            ? "View only"
            : saved && !dirty
              ? "Saved"
              : "Draft · not saved"}
        </ReviewPill>
      </header>
      <div className="br-project-heading">
        <div>
          <h1>{draft.title}</h1>
          <p className="br-project-request">
            {draft.request || "Give your next project a clear starting point."}
          </p>
        </div>
        <button
          className="br-edit-project"
          type="button"
          disabled={disabled}
          onClick={() => setDialog({ kind: "project" })}
          aria-label="Edit project details"
        >
          <Icon name="compose" size={15} /> Edit project
        </button>
      </div>
      <div className="br-project-meta">
        <ReviewPill tone="blue">{draft.category}</ReviewPill>
        <span>
          {draft.details.length}{" "}
          {draft.details.length === 1 ? "detail" : "details"}
        </span>
        <span className="br-meta-dot" aria-hidden="true">
          ·
        </span>
        <span>
          {sections.length} {sections.length === 1 ? "table" : "tables"}
        </span>
      </div>
      {!saved && (
        <label className="br-workspace-field">
          Save in
          <select
            aria-label="Workspace"
            value={draft.workspace_id}
            disabled={disabled}
            onChange={(event) =>
              change({ ...draft, workspace_id: event.target.value })
            }
          >
            <option value="" disabled>
              Choose a workspace
            </option>
            {session.workspaces
              .filter((workspace) => workspace.can_create)
              .map((workspace) => (
                <option
                  value={workspace.workspace_id}
                  key={workspace.workspace_id}
                >
                  {workspace.name}
                </option>
              ))}
          </select>
        </label>
      )}
      <div className="br-toolbar">
        <label className="br-search">
          <Icon name="search" size={17} />
          <input
            type="search"
            aria-label="Search details"
            placeholder="Search details..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="br-views" role="group" aria-label="Brief view">
          <button
            type="button"
            aria-pressed={view === "table"}
            onClick={() => setView("table")}
          >
            <Icon name="table" size={15} /> Table
          </button>
          <button
            type="button"
            aria-pressed={view === "cards"}
            onClick={() => setView("cards")}
          >
            <Icon name="grid" size={15} /> Cards
          </button>
        </div>
        <ReviewButton
          secondary
          disabled={disabled || sections.length >= 200}
          onClick={() => setDialog({ kind: "section" })}
        >
          <Icon name="plus" size={16} /> New table
        </ReviewButton>
      </div>
      <fieldset disabled={disabled} className="br-tables">
        <legend className="br-sr-only">Brief details</legend>
        {sections.map((section) => {
          const details = filtered.filter(
            (detail) => detail.section === section,
          );
          if (query && !details.length) return null;
          return (
            <section
              key={section}
              className="br-section"
              aria-label={`${section} table`}
            >
              <div className="br-section-header">
                <div className="br-section-title">
                  <h2>{section}</h2>
                  <span className="br-count">
                    {
                      draft.details.filter(
                        (detail) => detail.section === section,
                      ).length
                    }
                  </span>
                  <button
                    className="br-rename"
                    type="button"
                    onClick={() =>
                      setDialog({ kind: "section", original: section })
                    }
                    aria-label={`Rename ${section} table`}
                  >
                    Rename
                  </button>
                </div>
                <button
                  className="br-add-detail"
                  type="button"
                  disabled={draft.details.length >= 200}
                  onClick={() => addDetail(section)}
                >
                  <Icon name="plus" size={15} /> Add detail
                </button>
              </div>
              {!details.length ? (
                <div className="br-empty-table">
                  <p>No details yet.</p>
                  <button type="button" onClick={() => addDetail(section)}>
                    Add your first detail
                  </button>
                </div>
              ) : view === "table" ? (
                <div className="br-table-scroll">
                  <table className="br-table">
                    <caption className="br-sr-only">
                      {section}: detail notes and properties
                    </caption>
                    <thead>
                      <tr>
                        <th>Detail</th>
                        <th>Notes</th>
                        <th>Category</th>
                        <th>Priority</th>
                        <th>Status</th>
                        <th>
                          <span className="br-sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {details.map((detail) => (
                        <tr key={detail.id}>
                          <th scope="row">
                            <InlineText
                              className="br-detail-name"
                              value={detail.label}
                              label={`Rename ${detail.label}`}
                              placeholder="Detail name"
                              maxLength={300}
                              required
                              onChange={(label) =>
                                updateDetail({ ...detail, label })
                              }
                            />
                            {detail.milestone && (
                              <span className="br-milestone">
                                {detail.milestone}
                              </span>
                            )}
                            {!!attachmentNames[detail.id]?.length && (
                              <span className="br-milestone">
                                {attachmentNames[detail.id]!.length} attached
                              </span>
                            )}
                            <DetailPills
                              detail={detail}
                              onChange={updateDetail}
                            />
                          </th>
                          <td>
                            <InlineText
                              className="br-notes"
                              value={detail.notes ?? ""}
                              label={`Edit notes for ${detail.label}`}
                              placeholder="Add notes..."
                              maxLength={100000}
                              multiline
                              onChange={(notes) =>
                                updateDetail({ ...detail, notes })
                              }
                            />
                          </td>
                          <td>
                            <DetailPills
                              detail={detail}
                              kind="category"
                              onChange={updateDetail}
                            />
                          </td>
                          <td>
                            <DetailPills
                              detail={detail}
                              kind="priority"
                              onChange={updateDetail}
                            />
                          </td>
                          <td>
                            <DetailPills
                              detail={detail}
                              kind="status"
                              onChange={updateDetail}
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="br-icon-button"
                              aria-label={`Edit ${detail.label}`}
                              onClick={() => edit(detail)}
                            >
                              ···
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="br-cards">
                  {details.map((detail) => (
                    <article key={detail.id} className="br-card">
                      <InlineText
                        className="br-detail-name"
                        value={detail.label}
                        label={`Rename ${detail.label}`}
                        placeholder="Detail name"
                        maxLength={300}
                        required
                        onChange={(label) => updateDetail({ ...detail, label })}
                      />
                      <InlineText
                        value={detail.notes ?? ""}
                        label={`Edit notes for ${detail.label}`}
                        placeholder="Add notes..."
                        className="br-notes"
                        multiline
                        maxLength={100000}
                        onChange={(notes) => updateDetail({ ...detail, notes })}
                      />
                      <div>
                        <DetailPills
                          detail={detail}
                          kind="category"
                          onChange={updateDetail}
                        />
                        <DetailPills
                          detail={detail}
                          kind="priority"
                          onChange={updateDetail}
                        />
                        <DetailPills
                          detail={detail}
                          kind="status"
                          onChange={updateDetail}
                        />
                      </div>
                      <DetailPills detail={detail} onChange={updateDetail} />
                      {detail.milestone && <small>{detail.milestone}</small>}
                      <button
                        type="button"
                        className="br-add-detail"
                        onClick={() => edit(detail)}
                        aria-label={`Edit ${detail.label}`}
                      >
                        More details
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </fieldset>
      {!sections.length && (
        <div className="br-empty">
          <h2>A clear brief starts with one detail.</h2>
          <p>Create a table for your features, screens or open questions.</p>
          <ReviewButton
            disabled={disabled}
            onClick={() => setDialog({ kind: "section" })}
          >
            Create your first table
          </ReviewButton>
        </div>
      )}
      {!!query && !filtered.length && (
        <p className="br-no-results">
          No matching details. Try a different search.
        </p>
      )}
      {!!error && (
        <div className="br-error-box" role="alert">
          <strong>We couldn’t save your changes.</strong>
          <p>{error}</p>
          {uncertainCreate && (
            <p>
              Your reviewed draft is locked so retrying cannot create a
              duplicate. Press Retry save to confirm the same draft.
            </p>
          )}
          {saved && (
            <button
              type="button"
              onClick={() => setDialog({ kind: "reload" })}
              disabled={pending}
            >
              Reload latest saved brief
            </button>
          )}
        </div>
      )}
      {!!notice && (
        <p className="br-success" role="status">
          <Icon name="check" size={16} /> {notice}
        </p>
      )}
      <footer className="br-save-bar">
        <div>
          <strong>
            {!canEdit
              ? "You have view access"
              : saved && !dirty
                ? "Your brief is saved"
                : "Make it yours. Then make it real."}
          </strong>
          <p>
            {!canEdit
              ? "Ask a workspace owner for edit access."
              : saved
                ? "Edits stay here until you save changes."
                : "Nothing is saved until you press the button."}
          </p>
        </div>
        <ReviewButton
          onClick={() => void save()}
          disabled={
            pending || !canEdit || !draft.workspace_id || (!!saved && !dirty)
          }
        >
          {pending
            ? "Saving..."
            : uncertainCreate
              ? "Retry save"
              : saved
                ? "Save changes"
                : "Save to BriefReady"}
          <span className="br-arrow-right"><Icon name="arrow" size={18} /></span>
        </ReviewButton>
      </footer>
      {saved && (
        <div className="br-saved-links">
          <ReviewButton secondary onClick={() => openLink(saved.editor_url)}>
            <Icon name="compose" size={16} /> Open editor
            <span className="br-arrow-out"><Icon name="arrow" size={16} /></span>
          </ReviewButton>
          <ReviewButton secondary onClick={() => openLink(saved.preview_url)}>
            <Icon name="globe" size={16} /> View preview
            <span className="br-arrow-out"><Icon name="arrow" size={16} /></span>
          </ReviewButton>
        </div>
      )}
      {dialog?.kind === "detail" && (
        <DetailDialog
          key={dialog.detail.id}
          detail={dialog.detail}
          sections={sections}
          attachments={attachmentNames[dialog.detail.id] ?? []}
          isNew={dialog.isNew}
          onClose={() => setDialog(null)}
          onSave={applyDetail}
          onRemove={() => {
            change({
              ...draft,
              details: draft.details.filter(
                (detail) => detail.id !== dialog.detail.id,
              ),
            });
            setDialog(null);
          }}
        />
      )}
      {dialog?.kind === "project" && (
        <ProjectDialog
          draft={draft}
          onClose={() => setDialog(null)}
          onSave={(patch) => {
            change({ ...draft, ...patch });
            setDialog(null);
          }}
        />
      )}
      {dialog?.kind === "section" && (
        <SectionDialog
          original={dialog.original}
          sections={sections}
          onClose={() => setDialog(null)}
          onSave={(name) => {
            const original = dialog.original;
            change({
              ...draft,
              sections: original
                ? sections.map((section) =>
                    section === original ? name : section,
                  )
                : [...sections, name],
              details: original
                ? draft.details.map((detail) =>
                    detail.section === original
                      ? { ...detail, section: name }
                      : detail,
                  )
                : draft.details,
            });
            setDialog(null);
          }}
        />
      )}
      {dialog?.kind === "reload" && (
        <ReviewDialog
          title="Reload the saved brief?"
          description="This replaces your unsaved edits with the latest saved brief. Cancel to keep your work here."
          onClose={() => setDialog(null)}
        >
          <div className="br-dialog-actions">
            <ReviewButton secondary onClick={() => setDialog(null)}>
              Keep my edits
            </ReviewButton>
            <ReviewButton onClick={() => void reload()}>
              Reload saved brief
            </ReviewButton>
          </div>
        </ReviewDialog>
      )}
    </main>
  );
}
