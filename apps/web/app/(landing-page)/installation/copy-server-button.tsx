"use client";

import { useState } from "react";
import { mcpServerUrl } from "../../../lib/installation";
import styles from "./page.module.css";

export default function CopyServerButton() {
  const [message, setMessage] = useState("");

  async function copyServerUrl() {
    try {
      await navigator.clipboard.writeText(mcpServerUrl);
      setMessage("Server URL copied. Paste it into your MCP client.");
    } catch {
      setMessage("Copy the server URL shown above and paste it into your MCP client.");
    }
  }

  return (
    <>
      <div className={styles.serverUrl}>
        <span>{mcpServerUrl}</span>
        <button type="button" onClick={copyServerUrl} className={styles.copyButton} aria-label="Copy server URL">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M15 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3" /></svg>
        </button>
      </div>
      {message && <p className={styles.actionNote} role="status">{message}</p>}
    </>
  );
}
