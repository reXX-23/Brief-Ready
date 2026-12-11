import { useState } from "react";
import DashboardDialog from "./dashboard-dialog";
import Icon from "./icons";
import type { useWorkspace } from "./workspace-store";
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

