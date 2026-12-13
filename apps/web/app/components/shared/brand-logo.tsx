import Image from "next/image";
import styles from "./brand-logo.module.css";

export default function BrandLogo() {
  return (
    <div className={styles.brand}>
      <span className={styles.mark} aria-hidden="true">
        <Image
          src="/briefready-icon.png"
          alt=""
          width={1254}
          height={1254}
          sizes="34px"
          priority
        />
      </span>
      <span>BriefReady</span>
    </div>
  );
}
