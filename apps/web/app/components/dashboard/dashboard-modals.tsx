import { useState } from "react";
import DashboardDialog from "./dashboard-dialog";
import Icon from "./icons";
import type { Brief, useWorkspace } from "./workspace-store";
import styles from "./dashboard.module.css";

type SaveWorkspace = ReturnType<typeof useWorkspace>["save"];

export function WorkspaceSettings({ name, save, onClose }: { name: string; save: SaveWorkspace; onClose: () => void }) {
  const [error, setError] = useState("");
  function submit(form: FormData) {
    const name = String(form.get("name") ?? "").trim();
    if (name && save({ name })) onClose();
    else setError("We could not save your workspace name. Please try again.");
  }
  return <DashboardDialog title="Your workspace" onClose={onClose}>
    <form className={styles.dialogForm} action={submit}>
      <label htmlFor="workspace-name">Workspace name</label><input id="workspace-name" name="name" defaultValue={name} maxLength={60} required />
      <p>Your briefs and sources are saved in this browser. Use Export in a brief to keep a copy.</p>
      <button className={styles.primaryButton} type="submit">Save changes</button>
      {error && <p role="alert">{error}</p>}
    </form>
  </DashboardDialog>;
}

export function ReferenceLink({ onAdd, onClose }: { onAdd: (url: string) => void; onClose: () => void }) {
  function submit(form: FormData) {
    onAdd(String(form.get("url") ?? ""));
    onClose();
  }
  return <DashboardDialog title="Add some context" onClose={onClose}>
    <form className={styles.dialogForm} action={submit}>
      <label htmlFor="reference-url">Project or reference link</label><input id="reference-url" type="url" name="url" placeholder="https://example.com" required />
      <p>The link will be included in your project request as a reference.</p>
      <button className={styles.primaryButton} type="submit">Add to request</button>
    </form>
  </DashboardDialog>;
}

export function Help({ onClose }: { onClose: () => void }) {
  return <DashboardDialog title="A clearer place to start" onClose={onClose}>
    <div className={styles.helpContent}>
      <p>A good brief starts with a little context. Share your client&apos;s request, then add the details that matter.</p>
      <ul><li>What are you making, and who is it for?</li><li>What should a successful project achieve?</li><li>What are the deliverables, budget, and timeline?</li></ul>
      <p>Use a template for a head start, or attach a text file with your notes. Your request is saved as a draft you can revisit and export.</p>
      <button className={styles.primaryButton} type="button" onClick={onClose}>Got it</button>
    </div>
  </DashboardDialog>;
}

export function BriefDetails({ brief, onSave, onClose }: { brief: Brief; onSave: (brief: Brief) => boolean; onClose: () => void }) {
  const [error, setError] = useState("");
  function submit(form: FormData) {
    const request = String(form.get("request") ?? "").trim();
    if (!request) { setError("Add a project request before saving."); return; }
    const updated = { ...brief, updatedAt: new Date().toISOString(), title: request.split("\n")[0]!.slice(0, 80), request };
    if (onSave(updated)) onClose();
    else setError("We could not save your changes. Please try again.");
  }

  function exportBrief(request: string) {
    const blob = new Blob([`# ${brief.title}\n\n${brief.category} brief\n\n${request}`], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = "project-brief.md"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <DashboardDialog title={brief.title} onClose={onClose}>
    <div className={styles.detailMeta}><span className={styles.draftBadge}>Draft</span><span>{brief.category} brief</span></div>
    <label className={styles.detailLabel} htmlFor="brief-details">Project request</label>
    <form className={styles.dialogForm} action={submit}>
      <textarea id="brief-details" name="request" defaultValue={brief.request} required maxLength={10000} rows={9} />
      <div className={styles.detailActions}>
        <button type="button" className={styles.secondaryButton} onClick={(event) => { const form = event.currentTarget.form; if (form) exportBrief(String(new FormData(form).get("request") ?? brief.request)); }}><Icon name="download" size={16} />Export</button>
        <button className={styles.primaryButton} type="submit">Save brief<Icon name="check" size={16} /></button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  </DashboardDialog>;
}
