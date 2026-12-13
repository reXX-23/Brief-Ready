"use client";

import { useState, useSyncExternalStore } from "react";
import DesktopNav from "./desktop-nav";
import NavbarBrand from "./navbar-brand";
import NavbarActions from "./navbar-actions";
import ReleaseAnnouncement from "./release-announcement";
import styles from "./navbar.module.css";

function subscribeToScroll(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  return () => window.removeEventListener("scroll", onChange);
}

function isScrolled() {
  return window.scrollY > 8;
}

function serverScrollSnapshot() {
  return false;
}

export default function Navbar() {
  const [active, setActive] = useState<number | null>(null);
  const scrolled = useSyncExternalStore(subscribeToScroll, isScrolled, serverScrollSnapshot);
  const open = active !== null;

  return (
    <div className={styles.navbarShell}>
      <ReleaseAnnouncement />
      {open && <div className={styles.backdrop} aria-hidden="true" />}
      <header
        className={`${styles.header} ${open ? styles.headerOpen : ""} ${scrolled ? styles.headerScrolled : ""}`}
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
