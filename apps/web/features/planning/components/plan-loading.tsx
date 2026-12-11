"use client";

import { useEffect, useState } from "react";
import Icon from "../../../app/components/shared/icons";
import styles from "../planning.module.css";

export function PlanLoading({ onStop }: { onStop: () => void }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => { const started = Date.now(); const timer = setInterval(() => setSeconds(Math.min(30, Math.floor((Date.now() - started) / 1000))), 1000); return () => clearInterval(timer); }, []);
  return <div className={styles.loading} aria-busy="true"><div className={styles.loadingIntro}><span className={styles.loadingMark}><Icon name="workflow" size={23} /></span><h2 role="status">Preparing your application plan...</h2><p>A little structure for your big idea. This demo takes about 30 seconds.</p><div className={styles.loadingProgress}><progress value={seconds} max={30} aria-label="Demo plan preparation" /><span>{seconds}s / ~30s</span></div><button type="button" className={styles.textButton} onClick={onStop}>Stop preparing</button></div><div className={styles.skeletonContent} aria-hidden="true"><div className={styles.skeletonCard}><div className={`${styles.shimmer} ${styles.skeletonKicker}`} /><div className={`${styles.shimmer} ${styles.skeletonTitle}`} /><div className={styles.shimmer} /><div className={`${styles.shimmer} ${styles.skeletonShort}`} /></div>{["pages", "features"].map((section) => <div className={styles.skeletonCard} key={section}><div className={`${styles.shimmer} ${styles.skeletonHeading}`} />{[1, 2, 3].map((row) => <div className={styles.skeletonRow} key={row}><div className={`${styles.shimmer} ${styles.skeletonCheck}`} /><div className={styles.shimmer} /></div>)}</div>)}</div></div>;
}
