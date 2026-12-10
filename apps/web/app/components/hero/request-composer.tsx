"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import styles from "./hero.module.css";

export default function RequestComposer() {
  const [request, setRequest] = useState("");
  const [draft, setDraft] = useState<string | null>(null);

  function createDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (request.trim()) setDraft(request.trim());
  }

  return (
    <div className={styles.composerArea}>
      <form className={styles.composer} onSubmit={createDraft}>
        <label className={styles.srOnly} htmlFor="client-request">Your client’s project request</label>
        <textarea id="client-request" value={request} onChange={(event) => setRequest(event.target.value)} placeholder="Paste your client’s request. Let’s make it clear." required maxLength={10000} />
        <div className={styles.composerTools}>
          <span className={styles.composerHint}>A clearer starting point.</span>
          <span className={styles.mode}>Project brief</span>
          <button className={styles.submit} type="submit" aria-label="Create a project brief" disabled={!request.trim()}>
            <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 18 18 6M6 6h12v12" /></svg>
          </button>
        </div>
      </form>
      {draft !== null && (
        <section className={styles.draft} aria-label="Your project brief draft" aria-live="polite">
          <p className={styles.eyebrow}>Your starting brief</p>
          <h2>Understand first. Build second.</h2>
          <label htmlFor="brief-draft">Project request · editable</label>
          <textarea id="brief-draft" value={draft} onChange={(event) => setDraft(event.target.value)} />
          <h3>Decisions to confirm with your client</h3>
          <ul><li>What are the specific deliverables and success criteria?</li><li>What is the budget and expected delivery date?</li><li>Which references show the desired look and experience?</li><li>Who provides content, access and final approval?</li></ul>
          <p className={styles.draftNote}>Use these starting questions to confirm scope before work begins.</p>
        </section>
      )}
    </div>
  );
}
