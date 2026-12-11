import styles from "../planning.module.css";

export function PlanLoading() {
  return <div className={styles.loading} aria-busy="true"><span className={styles.srOnly} role="status">Creating your application plan...</span><div className={styles.skeletonContent} aria-hidden="true"><div className={styles.skeletonCard}><div className={`${styles.shimmer} ${styles.skeletonKicker}`} /><div className={`${styles.shimmer} ${styles.skeletonTitle}`} /><div className={styles.shimmer} /><div className={`${styles.shimmer} ${styles.skeletonShort}`} /></div>{["pages", "features"].map((section) => <div className={styles.skeletonCard} key={section}><div className={`${styles.shimmer} ${styles.skeletonHeading}`} />{[1, 2, 3].map((row) => <div className={styles.skeletonRow} key={row}><div className={`${styles.shimmer} ${styles.skeletonCheck}`} /><div className={styles.shimmer} /></div>)}</div>)}</div></div>;
}
