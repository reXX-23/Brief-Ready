"use client";

import { useState } from "react";
import styles from "./release-announcement.module.css";

export default function ReleaseAnnouncement() {
  const [expanded, setExpanded] = useState(false);


  return (
    <section className={styles.announcement} aria-label="Latest releases">
      <div className={styles.bar}>
        <div className={styles.message}>
          <p><strong>New from BriefReady.</strong> Our MCP server and Android APK are now available.</p>
          <button type="button" className={styles.learnMore} aria-expanded={expanded} aria-controls="release-details" onClick={() => setExpanded(!expanded)}>
            {expanded ? "Show less" : "Learn more"}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14m-5-5 5 5-5 5" /></svg>
          </button>
        </div>
      </div>
      <div id="release-details" className={styles.details} hidden={!expanded}>
        <article className={styles.release}>
          <span className={styles.icon} aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="3" width="16" height="7" rx="2" /><rect x="4" y="14" width="16" height="7" rx="2" /><path d="M8 6.5h.01M8 17.5h.01M12 10v4" /></svg></span>
          <div><p className={styles.status}>Now available</p><h2>BriefReady MCP server</h2><p>Bring clearer project briefs into your MCP workflow.</p></div>
        </article>
        <article className={styles.release}>
          <span className={styles.icon} aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="6" y="2" width="12" height="20" rx="3" /><path d="M10 5h4m-3 14h2" /></svg></span>
          <div><p className={styles.status}>Now available</p><h2>BriefReady for Android</h2><p>The Android APK is here. Take your project briefs with you.</p></div>
        </article>
      </div>
    </section>
  );
}
