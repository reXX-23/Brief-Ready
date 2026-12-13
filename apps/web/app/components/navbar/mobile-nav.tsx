import Link from "next/link";
import { menus } from "./menu-data";
import { Chevron } from "./menu-icons";
import styles from "./navbar.module.css";

function MobileLinks() {
  return (
    <>
      {menus.map((menu) => menu.href !== undefined ? (
        <Link key={menu.label} href={menu.href} className={styles.trigger}>{menu.label}</Link>
      ) : (
        <details className={styles.dropdown} key={menu.label} name="navbar-menu">
          <summary>
            {menu.label}
            <Chevron />
          </summary>
          <div className={styles.panel}>
            {menu.items.map((item) => (
              <a key={item.title} href={item.href ?? "/#client-request"} className={styles.menuLink}>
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


export default function MobileNav() {
  return (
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
  );
}
