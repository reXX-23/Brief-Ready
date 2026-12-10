import Image from "next/image";
import Link from "next/link";
import styles from "./auth.module.css";

export default function AuthLogo() {
  return (
    <Link href="/" className={styles.logoFrame} aria-label="BriefReady home">
      <Image className={styles.logo} src="/brief-ready-logo.png" alt="" width={1920} height={383} sizes="358px" priority />
    </Link>
  );
}
