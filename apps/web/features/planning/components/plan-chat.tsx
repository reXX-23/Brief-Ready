"use client";

import { useEffect, useRef } from "react";
import localFont from "next/font/local";
import Icon from "../../../app/components/shared/icons";
import { PlanChatComposer } from "./plan-chat-composer";
import type { PlanMessage } from "../types";
import type { BriefAttachment } from "../../../app/components/dashboard/workspace-types";
import styles from "../planning.module.css";

const chatFont = localFont({
  src: [
    { path: "../../../app/fonts/dazzed-medium.woff2", weight: "500", style: "normal" },
    { path: "../../../app/fonts/dazzed-semibold.woff2", weight: "600", style: "normal" },
  ],
  display: "swap",
});

type ChatProps = { messages: PlanMessage[]; ready: boolean; busy: boolean; error: string; onSend: (text: string) => void; onRetry: () => void; onUpload: (files: BriefAttachment[]) => Promise<boolean> };
export function PlanChat({ messages, ready, busy, error, onSend, onRetry, onUpload }: ChatProps) {
  const thread = useRef<HTMLDivElement>(null);
  useEffect(() => { const element = thread.current; if (element) element.scrollTo({ top: element.scrollHeight }); }, [messages, busy, error]);
  return <aside className={`${styles.chat} ${chatFont.className}`} aria-label="Plan customization"><header className={styles.chatHeader}><span className={styles.chatIcon}><Icon name="compose" size={18} /></span><div><h2>Make it your own</h2><p>Edit names, notes, files and pills through chat.</p></div><span className={styles.demoBadge}>AI</span></header><div ref={thread} className={styles.thread} role="log" aria-label="Plan conversation" aria-live="polite"><div className={styles.chatWelcome}><span className={styles.assistantAvatar}><Icon name="brief" size={18} /></span><p>Start with your idea. We&apos;ll turn it into an editable plan, then refine it together.</p></div>{messages.map((message) => <div key={message.id} className={message.role === "user" ? styles.userMessage : styles.assistantMessage}><span className={styles.messageLabel}>{message.role === "user" ? "You" : "BriefReady"}</span><p>{message.text}</p></div>)}{!ready && <p className={styles.chatHint}>Your original request is saved. When the plan is ready, you can refine it here.</p>}{busy && <div className={styles.thinking} role="status"><i /><i /><i /><span>Updating your plan...</span></div>}{error && <div className={styles.chatError} role="alert"><p>{error}</p><button type="button" onClick={onRetry}>Try this change again</button></div>}</div>
    <div className={styles.chatBottom}><div className={styles.suggestions} aria-label="Suggested changes">{["Add an empty Requirements table", "Find missing requirements", "Summarize this brief"].map((suggestion) => <button key={suggestion} type="button" disabled={!ready || busy} onClick={() => onSend(suggestion)}>{suggestion}<Icon name="plus" size={12} /></button>)}</div><PlanChatComposer ready={ready} busy={busy} onSend={onSend} onUpload={onUpload} /><p className={styles.demoFootnote}>Review proposed edits before applying. Files you ask to read are processed by AI.</p></div>
  </aside>;
}
