import Image from "next/image";
import styles from "./brand-logo.module.css";

export default function BrandLogo() {
  return (
    <div className={styles.brand}>
      <span className={styles.mark} aria-hidden="true">
        <Image
          src="/Bold%20Orange%20Geometric%20B%20Logo.png"
          alt=""
          width={1254}
          height={1254}
          sizes="80px"
          priority
        />
      </span>
      <span>BriefReady</span>
    </div>
  );
}
