"use client";

import { useEffect, useRef, useState } from "react";
import localFont from "next/font/local";
import Icon from "../../../app/components/shared/icons";
import { useAutoResizeTextarea } from "../../../app/components/shared/use-auto-resize-textarea";
import type { PlanMessage } from "../types";
import styles from "../planning.module.css";

const chatFont = localFont({
  src: [
    { path: "../../../app/fonts/dazzed-medium.woff2", weight: "500", style: "normal" },
    { path: "../../../app/fonts/dazzed-semibold.woff2", weight: "600", style: "normal" },
  ],
  display: "swap",
});

type ChatProps = { messages: PlanMessage[]; ready: boolean; busy: boolean; error: string; onSend: (text: string) => void; onRetry: () => void };
export function PlanChat({ messages, ready, busy, error, onSend, onRetry }: ChatProps) {
  const [input, setInput] = useState("");
  const textarea = useRef<HTMLTextAreaElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  useAutoResizeTextarea(textarea, input);
  useEffect(() => { const element = thread.current; if (element) element.scrollTo({ top: element.scrollHeight }); }, [messages, busy, error]);
  return <aside className={`${styles.chat} ${chatFont.className}`} aria-label="Plan customization"><header className={styles.chatHeader}><span className={styles.chatIcon}><Icon name="compose" size={18} /></span><div><h2>Make it your own</h2><p>Edit names, notes, files and pills through chat.</p></div><span className={styles.demoBadge}>AI</span></header><div ref={thread} className={styles.thread} role="log" aria-label="Plan conversation" aria-live="polite"><div className={styles.chatWelcome}><span className={styles.assistantAvatar}><Icon name="brief" size={18} /></span><p>Start with your idea. We&apos;ll turn it into an editable plan, then refine it together.</p></div>{messages.map((message) => <div key={message.id} className={message.role === "user" ? styles.userMessage : styles.assistantMessage}><span className={styles.messageLabel}>{message.role === "user" ? "You" : "BriefReady"}</span><p>{message.text}</p></div>)}{!ready && <p className={styles.chatHint}>Your original request is saved. When the plan is ready, you can refine it here.</p>}{busy && <div className={styles.thinking} role="status"><i /><i /><i /><span>Updating your plan...</span></div>}{error && <div className={styles.chatError} role="alert"><p>{error}</p><button type="button" onClick={onRetry}>Try this change again</button></div>}</div>
    <div className={styles.chatBottom}><div className={styles.suggestions} aria-label="Suggested changes">{["Rename a detail", "Add a custom status pill", "Add a requirements section"].map((suggestion) => <button key={suggestion} type="button" disabled={!ready || busy} onClick={() => onSend(suggestion)}>{suggestion}<Icon name="plus" size={12} /></button>)}</div><form className={styles.chatComposer} onSubmit={(event) => { event.preventDefault(); if (!input.trim() || !ready || busy) return; onSend(input.trim()); setInput(""); }}><label className={styles.srOnly} htmlFor="plan-chat-input">Customize your plan</label><textarea ref={textarea} id="plan-chat-input" value={input} onChange={(event) => setInput(event.target.value)} disabled={!ready || busy} placeholder={ready ? "Ask to rename a detail, edit notes, or add a custom pill..." : "Your plan will be ready shortly..."} maxLength={2000} rows={2} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} /><div className={styles.chatComposerFooter}><span><Icon name="compose" size={13} />Plan changes</span><button type="submit" disabled={!ready || busy || !input.trim()} aria-label="Send plan change"><Icon name="arrow" size={18} /></button></div></form><p className={styles.demoFootnote}>Review AI suggestions before approving your brief.</p></div>
  </aside>;
}
