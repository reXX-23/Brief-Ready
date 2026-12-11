"use client";

import { useId, useRef, useState, type ChangeEvent } from "react";
import Icon from "../../../app/components/shared/icons";
import { useAutoResizeTextarea } from "../../../app/components/shared/use-auto-resize-textarea";
import styles from "../planning.module.css";

import type { BriefAttachment } from "../../../app/components/dashboard/workspace-types";
import { attachmentAccept, readAttachmentFile } from "../lib/attachment-files";

export function PlanChatComposer({ ready, busy, onSend, onUpload }: { ready: boolean; busy: boolean; onSend: (text: string) => void; onUpload: (files: BriefAttachment[]) => Promise<boolean> }) {
  const [input, setInput] = useState("");
  const [files, setFiles] = useState<BriefAttachment[]>([]);
  const [fileError, setFileError] = useState("");
  const [reading, setReading] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const errorId = useId();
  useAutoResizeTextarea(textarea, input);
  const disabled = !ready || busy || reading;
  const message = (input.trim() || (files.length ? "Use the attached files to refine this plan." : "")) + (files.length ? `\nRead these attached files: ${files.map((file) => file.name).join(", ")}` : "");
  const tooLong = message.length > 4000;

  async function attach(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!selected.length) return;
    setFileError("");
    if (selected.length + files.length > 3) { setFileError("Attach up to 3 files."); return; }
    setReading(true);
    try {
      const incoming = await Promise.all(selected.map(readAttachmentFile));
      if ([...files, ...incoming].reduce((sum, file) => sum + file.dataUrl.length, 0) > 2_800_000) { setFileError("These files are too large together. Use smaller files."); return; }
      setFiles((current) => [...current, ...incoming]);
    } catch (error) { setFileError(error instanceof Error ? error.message : "Could not read this file."); }
    finally { setReading(false); }
  }

  return <form className={styles.chatComposer} onSubmit={async (event) => {
    event.preventDefault();
    if (disabled || !message || tooLong) return;
    if (files.length) {
      setReading(true);
      try {
        if (!await onUpload(files)) { setFileError("Files could not be saved. Try again."); return; }
      } catch { setFileError("Files could not be saved. Try again."); return; }
      finally { setReading(false); }
    }
    onSend(message);
    setInput(""); setFiles([]); setFileError("");
  }}>
    {files.length > 0 && <ul className={styles.chatAttachments} aria-label="Attached files">{files.map((file) => <li key={file.id}><Icon name="brief" size={16} /><span title={file.name}>{file.name}</span><button type="button" disabled={disabled} aria-label={`Remove attachment ${file.name}`} onClick={() => { setFiles((current) => current.filter((entry) => entry.id !== file.id)); setFileError(""); }}><Icon name="close" size={14} /></button></li>)}</ul>}
    <label className={styles.srOnly} htmlFor={inputId}>Customize your plan</label>
    <textarea ref={textarea} id={inputId} value={input} onChange={(event) => setInput(event.target.value)} disabled={disabled} placeholder={ready ? "Ask for a change..." : "Your plan will be ready shortly..."} maxLength={2000} rows={1} aria-describedby={fileError || tooLong ? errorId : undefined} onKeyDown={(event) => {
      if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); }
    }} />
    <div className={styles.chatComposerFooter}>
      <input ref={fileInput} type="file" hidden multiple accept={attachmentAccept} aria-label="Attach reference files" disabled={disabled} onChange={(event) => void attach(event)} />
      <button className={styles.chatAttachButton} type="button" disabled={disabled || files.length >= 3} aria-label="Attach file" title="Attach PDF, DOCX, text, image or audio (1 MB each)" onClick={() => fileInput.current?.click()}><Icon name="attachment" size={18} /></button>
      {reading && <span className={styles.chatInputHint} role="status">Reading files...</span>}
      <button className={styles.chatSendButton} type="submit" disabled={disabled || !message || tooLong} aria-label="Send plan change"><Icon name="arrow" size={18} /></button>
    </div>
    {(fileError || tooLong) && <p id={errorId} className={styles.chatAttachmentError} role="alert">{tooLong ? "Shorten your message or remove a file (4,000 characters total)." : fileError}</p>}
  </form>;
}
