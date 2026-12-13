"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "../../app/components/shared/button";
import styles from "./invitations.module.css";
import Icon from "../../app/components/shared/icons";

export default function BriefPreviewLink({ briefId }: { briefId: string }) {
  const [status, setStatus] = useState("");
  const path = `/dashboard/briefs/${encodeURIComponent(briefId)}/preview`;
  return <div className={styles.previewLink}>
    <div className={styles.previewLinkHeading}><span className={styles.previewLinkIcon}><Icon name="share" size={16} /></span><strong>Preview link for people with access</strong></div>
    <p>Only signed-in people who already have access can open this link. Their viewer or editor role still applies.</p>
    <div className={styles.previewLinkActions}>
      <Link href={path} className={styles.previewLinkAction}>Open shared preview<Icon name="arrow" size={14} /></Link>
      <Button variant="secondary" className={styles.previewLinkAction} onClick={async () => {
        try {
          await navigator.clipboard.writeText(new URL(path, window.location.origin).href);
          setStatus("Preview link copied.");
        } catch { setStatus("Could not copy. Open the preview and copy its address."); }
      }}><Icon name="copy" size={14} />Copy preview link</Button>
    </div>
    {status && <p role="status">{status}</p>}
  </div>;
}
