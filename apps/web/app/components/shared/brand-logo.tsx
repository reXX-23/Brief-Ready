import Image from "next/image";
import styles from "./brand-logo.module.css";

export default function BrandLogo() {
  return <div className={styles.brand}>
    <span className={styles.mark} aria-hidden="true"><Image src="/brief-ready-logo.png" alt="" width={1920} height={383} sizes="188px" priority /></span>
    <span>BriefReady</span>
  </div>;
}
