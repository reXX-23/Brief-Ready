"use client";

import { useState } from "react";
import type { FormEvent, RefObject } from "react";
import { CircleArrowButton } from "../shared";
import styles from "./hero.module.css";
import AttachmentIcon from "./attachment-icon";
import DraftPreview from "./draft-preview";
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
          <AttachmentIcon />
          <span className={styles.mode}>{category} brief</span>
          <CircleArrowButton type="submit" aria-label="Create a project brief" disabled={!request.trim()} />
        </div>
      </form>
      {draft !== null && (
        <DraftPreview draft={draft} onChange={setDraft} />
      )}
    </div>
  );
}
