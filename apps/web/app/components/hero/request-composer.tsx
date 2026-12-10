"use client";

import { useState } from "react";
import type { FormEvent, RefObject } from "react";
import { CircleArrowButton } from "../shared";
import styles from "./hero.module.css";
import TypingRequestInput from "./typing-request-input";

export default function RequestComposer({ request, onRequestChange, category, inputRef }: {
  request: string;
  onRequestChange: (value: string) => void;
  category: string;
  inputRef: RefObject<HTMLTextAreaElement | null>;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  function createDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (request.trim()) setDraft(request.trim());
  }

  return (
    <div className={styles.composerArea}>
      <form className={styles.composer} onSubmit={createDraft}>
        <label className={styles.srOnly} htmlFor="client-request">Your client’s project request</label>
        <TypingRequestInput ref={inputRef} id="client-request" category={category} value={request} onChange={(event) => { onRequestChange(event.target.value); setDraft(null); }} required maxLength={10000} />
        <div className={styles.composerTools}>
          <span className={styles.fileIcon} role="img" aria-label="Attach file">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M18,15.75q0,2.6-1.82,4.43T11.75,22T7.33,20.18T5.5,15.75V6.5q0-1.88 1.31-3.19T10,2t3.19,1.31T14.5,6.5v8.75q0,1.15-0.8,1.95T11.75,18T9.8,17.2T9,15.25V6h2v9.25q0,0.32 0.21,0.54T11.75,16t0.54-0.21t0.21-0.54V6.5q-0.02-1.05-0.74-1.78T10,4T8.23,4.72T7.5,6.5v9.25q-0.02,1.77 1.22,3.01Q9.98,20 11.75,20q1.75,0 2.98-1.24T16,15.75V6h2v9.75Z" />
            </svg>
          </span>
          <span className={styles.mode}>{category} brief</span>
          <CircleArrowButton type="submit" aria-label="Create a project brief" disabled={!request.trim()} />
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
