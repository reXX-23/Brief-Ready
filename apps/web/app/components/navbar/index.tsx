"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "./navbar.module.css";

const menus = [
  {
    label: "Briefs",
    items: [
      { title: "Project briefs", description: "Give unclear requests a clear starting point." },
      { title: "Scope questions", description: "Confirm deliverables, budget and timing." },
    ],
  },
  {
    label: "Who it's for",
    items: [
      { title: "Freelancers", description: "Start your next client project with clarity." },
      { title: "Designers", description: "Align on direction before the first design." },
      { title: "Development teams", description: "Understand the requirements before building." },
    ],
  },
  {
    label: "Workflow",
    items: [
      { title: "Capture the request", description: "Start with your client's message, in their own words." },
      { title: "Clarify the scope", description: "Create a starting brief and confirm the open questions." },
    ],
  },
  {
    label: "Guides",
    items: [
      { title: "Getting started", description: "Paste a client request and create a starting brief." },
      { title: "Briefing checklist", description: "Confirm scope, deadlines, budget and approvals." },
    ],
  },
];

function Chevron() {
  return (
    <svg className={styles.chevron} width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
      <path d="m2.5 4.5 3.5 3 3.5-3" />
    </svg>
  );
}

function ArrowCircle() {
  return (
    <svg className={styles.arrow} width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="17" cy="17" r="12.5" />
      <path d="M12.5 17h9M18 12.8l4.2 4.2-4.2 4.2" />
    </svg>
  );
}

/* Desktop: opens on hover / keyboard focus, full-width panel */
function DesktopNav({ active, setActive }: { active: number | null; setActive: (i: number | null) => void }) {
  const activeMenu = active === null ? undefined : menus[active];

  return (
    <>
      <nav className={styles.desktopNav} aria-label="Main navigation">
        {menus.map((menu, i) => (
          <button
            key={menu.label}
            type="button"
            className={`${styles.trigger} ${active === i ? styles.triggerActive : ""}`}
            aria-expanded={active === i}
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onClick={() => setActive(active === i ? null : i)}
          >
            <span className={styles.triggerLabel}>{menu.label}</span>
            <Chevron />
          </button>
        ))}
      </nav>

      {activeMenu && (
        <div className={styles.megaPanel}>
          <div className={styles.megaGrid}>
            {activeMenu.items.map((item) => (
              <a key={item.title} href="#client-request" className={styles.megaLink} onClick={() => setActive(null)}>
                <div className={styles.megaText}>
                  <span className={styles.megaTitle}>{item.title}</span>
                  <small className={styles.megaDesc}>{item.description}</small>
                </div>
                <ArrowCircle />
              </a>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

/* Mobile: simple click accordion */
function MobileLinks() {
  return (
    <>
      {menus.map((menu) => (
        <details className={styles.dropdown} key={menu.label} name="navbar-menu">
          <summary>
            {menu.label}
            <Chevron />
          </summary>
          <div className={styles.panel}>
            {menu.items.map((item) => (
              <a key={item.title} href="#client-request" className={styles.menuLink}>
                <span>{item.title}</span>
                <small>{item.description}</small>
              </a>
            ))}
          </div>
        </details>
      ))}
    </>
  );
}

export default function Navbar() {
  const [active, setActive] = useState<number | null>(null);
  const open = active !== null;

  return (
    <>
      {open && <div className={styles.backdrop} aria-hidden="true" />}
      <header
        className={`${styles.header} ${open ? styles.headerOpen : ""}`}
        onMouseLeave={() => setActive(null)}
        onKeyDown={(e) => e.key === "Escape" && setActive(null)}
      >
        <div className={styles.inner}>
          <Link href="/" className={styles.brand} aria-label="BriefReady home">
            <span className={styles.logoFrame}>
              <Image className={styles.logo} src="/brief-ready-logo.png" alt="" width={1920} height={383} sizes="234px" priority />
            </span>
            BriefReady
          </Link>

          <DesktopNav active={active} setActive={setActive} />

          <div className={styles.actions}>
            <button type="button" className={styles.language} aria-label="Change language">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                <circle cx="12" cy="12" r="9.5" />
                <path d="M2.5 12h19M12 2.5c2.6 2.6 4 5.8 4 9.5s-1.4 6.9-4 9.5c-2.6-2.6-4-5.8-4-9.5s1.4-6.9 4-9.5Z" />
              </svg>
            </button>
            <a href="#client-request" className={styles.cta}>Create a brief</a>
            <details className={styles.mobileMenu}>
              <summary aria-label="Navigation menu">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              </summary>
              <nav aria-label="Mobile navigation">
                <MobileLinks />
              </nav>
            </details>
          </div>
        </div>
      </header>
    </>
  );
}
