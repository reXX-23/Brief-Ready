import BrandMark from "../shared/brand-mark";
import Link from "next/link";
import styles from "./auth.module.css";

export default function AuthLogo() {
  return (
    <Link href="/" className={styles.logoFrame} aria-label="BriefReady home">
      <BrandMark />
    </Link>
  );
}
