import DashboardDialog from "./dashboard-dialog";
import styles from "./dashboard.module.css";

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

