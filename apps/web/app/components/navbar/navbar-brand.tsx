import Image from "next/image";
import Link from "next/link";
import styles from "./navbar.module.css";

export default function NavbarBrand() {
  return (
    <Link href="/" className={styles.brand} aria-label="BriefReady home">
      <span className={styles.logoFrame}>
        <Image
          className={styles.logo}
          src="/Bold Orange Geometric B Logo.png"
          alt=""
          width={1254}
          height={1254}
          sizes="80px"
          priority
        />
      </span>
      BriefReady
    </Link>
  );
}
