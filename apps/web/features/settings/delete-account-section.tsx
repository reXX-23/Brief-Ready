"use client";

import { useState } from "react";
import DashboardDialog from "../../app/components/dashboard/dashboard-dialog";
import { Button } from "../../app/components/shared/button";
import { useDeleteAccount } from "../auth/hooks";
import styles from "./settings.module.css";

export default function DeleteAccountSection() {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const deletion = useDeleteAccount();
  function close() {
    if (deletion.isPending) return;
    setOpen(false);
    setConfirmation("");
    deletion.reset();
  }
  return (
    <section className={styles.deleteAccount}>
      <div>
        <h2>Delete account</h2>
        <p>Permanently remove your account, owned workspaces, briefs, and uploaded files.</p>
      </div>
      <Button variant="secondary" className={styles.deleteButton} onClick={() => setOpen(true)}>
        Delete account
      </Button>
      {open && (
        <DashboardDialog title="Delete your account?" onClose={close} showStorageError={false}>
          <form className={styles.deleteForm} onSubmit={(event) => {
            event.preventDefault();
            if (confirmation === "DELETE" && !deletion.isPending) deletion.mutate();
          }}>
            <p>This permanently deletes your account and every workspace you own, including its briefs and files for all members. Your uploaded files are also removed.</p>
            <p>You will leave shared workspaces owned by other people. Contributions in those workspaces remain. This cannot be undone.</p>
            <label className={styles.field} htmlFor="delete-account-confirmation">
              Type DELETE to confirm
              <input id="delete-account-confirmation" value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                autoComplete="off" spellCheck={false} disabled={deletion.isPending} />
            </label>
            {deletion.error && <p role="alert" className={styles.error}>{deletion.error.message}</p>}
            <div className={styles.deleteActions}>
              <Button variant="secondary" onClick={close} disabled={deletion.isPending}>Cancel</Button>
              <Button type="submit" className={styles.deleteButton} aria-busy={deletion.isPending}
                disabled={confirmation !== "DELETE" || deletion.isPending}>
                {deletion.isPending ? "Deleting account…" : "Permanently delete account"}
              </Button>
            </div>
          </form>
        </DashboardDialog>
      )}
    </section>
  );
}
