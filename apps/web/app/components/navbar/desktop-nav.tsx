import Link from "next/link";
import { menus } from "./menu-data";
import { ArrowCircle, Chevron } from "./menu-icons";
import styles from "./navbar.module.css";

export default function DesktopNav({ active, setActive }: { active: number | null; setActive: (i: number | null) => void }) {
  const activeMenu = active === null ? undefined : menus[active];

  return (
    <>
      <nav className={styles.desktopNav} aria-label="Main navigation">
        {menus.map((menu, i) => menu.href !== undefined ? (
          <Link key={menu.label} href={menu.href} className={styles.trigger} onMouseEnter={() => setActive(null)} onFocus={() => setActive(null)}>
            <span className={styles.triggerLabel}>{menu.label}</span>
          </Link>
        ) : (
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

      {activeMenu?.items && (
        <div className={styles.megaPanel}>
          <div className={styles.megaGrid}>
            {activeMenu.items.map((item) => (
              <a key={item.title} href={item.href ?? "/#client-request"} className={styles.megaLink} onClick={() => setActive(null)}>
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
