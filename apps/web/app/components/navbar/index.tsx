"use client";

import { useState } from "react";
import DesktopNav from "./desktop-nav";
import NavbarBrand from "./navbar-brand";
import NavbarActions from "./navbar-actions";
import ReleaseAnnouncement from "./release-announcement";
import styles from "./navbar.module.css";

export default function Navbar() {
  const [active, setActive] = useState<number | null>(null);
  const open = active !== null;

  return (
    <div className={styles.navbarShell}>
      <ReleaseAnnouncement />
      {open && <div className={styles.backdrop} aria-hidden="true" />}
      <header
        className={`${styles.header} ${open ? styles.headerOpen : ""}`}
        onMouseLeave={() => setActive(null)}
        onKeyDown={(e) => e.key === "Escape" && setActive(null)}
      >
        <div className={styles.inner}>
          <NavbarBrand />

          <DesktopNav active={active} setActive={setActive} />

          <NavbarActions />
        </div>
      </header>
    </div>
  );
}
