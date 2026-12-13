import BrandMark from "./brand-mark";
import styles from "./brand-logo.module.css";

export default function BrandLogo() {
  return (
    <div className={styles.brand}>
      <span className={styles.mark} aria-hidden="true">
        <BrandMark />
      </span>
      <span>BriefReady</span>
    </div>
  );
}
