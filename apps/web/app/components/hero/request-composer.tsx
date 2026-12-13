"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { FormEvent, RefObject } from "react";
import { CircleArrowButton } from "../shared";
import styles from "./hero.module.css";
import AttachmentIcon from "./attachment-icon";
import TypingRequestInput from "./typing-request-input";
import type { BriefCategory } from "./brief-types";
import { savePendingRequest } from "../../../features/planning/lib/pending-request";

export default function RequestComposer({ request, onRequestChange, category, inputRef }: {
  request: string;
  onRequestChange: (value: string) => void;
  category: BriefCategory;
  inputRef: RefObject<HTMLTextAreaElement | null>;
}) {
  const [error, setError] = useState("");
  const router = useRouter();

  function createDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!request.trim()) return;
    try {
      savePendingRequest(request, category);
      router.push("/login");
    } catch {
      setError("Your browser could not save this request. Allow site storage and try again. Your text is still here.");
    }
  }

  return (
    <div className={styles.composerArea}>
      <form className={styles.composer} onSubmit={createDraft}>
        <label className={styles.srOnly} htmlFor="client-request">Your client’s project request</label>
        <TypingRequestInput ref={inputRef} id="client-request" category={category} value={request} onChange={(event) => { onRequestChange(event.target.value); setError(""); }} required maxLength={10000} />
        <div className={styles.composerTools}>
          <AttachmentIcon />
          <span className={styles.mode}>{category} brief</span>
          <CircleArrowButton type="submit" direction="up" aria-label="Create a project brief" disabled={!request.trim()} />
        </div>
      </form>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
