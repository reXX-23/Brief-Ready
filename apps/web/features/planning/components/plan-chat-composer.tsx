"use client";

import { useId, useRef, useState, type ChangeEvent } from "react";
import Icon from "../../../app/components/shared/icons";
import { useAutoResizeTextarea } from "../../../app/components/shared/use-auto-resize-textarea";
import styles from "../planning.module.css";

type TextAttachment = { id: string; name: string; text: string };
const attachmentPrompt = (files: TextAttachment[]) => files.map((file) => `\n\nAttached text file: ${file.name}\n${file.text}`).join("");

export function PlanChatComposer({ ready, busy, onSend }: { ready: boolean; busy: boolean; onSend: (text: string) => void }) {
  const [input, setInput] = useState("");
  const [files, setFiles] = useState<TextAttachment[]>([]);
  const [fileError, setFileError] = useState("");
  const [reading, setReading] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const errorId = useId();
  useAutoResizeTextarea(textarea, input);
  const disabled = !ready || busy || reading;
  const message = (input.trim() || (files.length ? "Use the attached files to refine this plan." : "")) + attachmentPrompt(files);
  const tooLong = message.length > 4000;

  async function attach(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!selected.length) return;
    setFileError("");
    if (selected.length + files.length > 3) { setFileError("Attach up to 3 text files."); return; }
    if (selected.some((file) => !/\.(txt|md|csv|json)$/i.test(file.name))) { setFileError("Choose TXT, Markdown, CSV, or JSON files."); return; }
    if (selected.some((file) => file.size > 16_000)) { setFileError("Choose a smaller text file (up to 16 KB)."); return; }
    setReading(true);
    try {
      const incoming = await Promise.all(selected.map(async (file) => ({ id: crypto.randomUUID(), name: file.name, text: await file.text() })));
      if (incoming.some((file) => !file.text.trim() || file.text.includes("\0"))) { setFileError("Choose a non-empty UTF-8 text file."); return; }
      if (attachmentPrompt([...files, ...incoming]).length > 3900) { setFileError("These files contain too much text. Attach a shorter excerpt."); return; }
      setFiles((current) => [...current, ...incoming]);
    } catch { setFileError("Could not read this file. Please try again."); }
    finally { setReading(false); }
  }

  return <form className={styles.chatComposer} onSubmit={(event) => {
    event.preventDefault();
    if (disabled || !message || tooLong) return;
    onSend(message);
    setInput(""); setFiles([]); setFileError("");
  }}>
    {files.length > 0 && <ul className={styles.chatAttachments} aria-label="Attached files">{files.map((file) => <li key={file.id}><Icon name="brief" size={16} /><span title={file.name}>{file.name}</span><button type="button" disabled={disabled} aria-label={`Remove attachment ${file.name}`} onClick={() => { setFiles((current) => current.filter((entry) => entry.id !== file.id)); setFileError(""); }}><Icon name="close" size={14} /></button></li>)}</ul>}
    <label className={styles.srOnly} htmlFor={inputId}>Customize your plan</label>
    <textarea ref={textarea} id={inputId} value={input} onChange={(event) => setInput(event.target.value)} disabled={disabled} placeholder={ready ? "Ask for a change..." : "Your plan will be ready shortly..."} maxLength={2000} rows={1} aria-describedby={fileError || tooLong ? errorId : undefined} onKeyDown={(event) => {
      if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); }
    }} />
    <div className={styles.chatComposerFooter}>
      <input ref={fileInput} type="file" hidden multiple accept=".txt,.md,.csv,.json,text/plain,text/markdown,text/csv,application/json" aria-label="Attach text files" disabled={disabled} onChange={(event) => void attach(event)} />
      <button className={styles.chatAttachButton} type="button" disabled={disabled || files.length >= 3} aria-label="Attach file" title="Attach TXT, Markdown, CSV, or JSON" onClick={() => fileInput.current?.click()}><Icon name="attachment" size={18} /></button>
      <span className={styles.chatInputHint}>{reading ? "Reading files..." : "Shift + Enter for a new line"}</span>
      <button className={styles.chatSendButton} type="submit" disabled={disabled || !message || tooLong} aria-label="Send plan change"><Icon name="arrow" size={18} /></button>
    </div>
    {(fileError || tooLong) && <p id={errorId} className={styles.chatAttachmentError} role="alert">{tooLong ? "Shorten your message or remove a file (4,000 characters total)." : fileError}</p>}
  </form>;
}
