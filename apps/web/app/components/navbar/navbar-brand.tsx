import Image from "next/image";
import Link from "next/link";
import styles from "./navbar.module.css";

export default function NavbarBrand() {
  return (
          <Link href="/" className={styles.brand} aria-label="BriefReady home">
            <span className={styles.logoFrame}>
              <Image className={styles.logo} src="/brief-ready-logo.png" alt="" width={1920} height={383} sizes="234px" priority />
            </span>
            BriefReady
          </Link>
  );
}
