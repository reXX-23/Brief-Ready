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


export default function MobileNav({ accountHref, accountLabel }: { accountHref?: string; accountLabel: string }) {
  return (
    <details className={styles.mobileMenu}>
      <summary aria-label="Navigation menu">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="12" cy="5" r="1.7" />
          <circle cx="12" cy="12" r="1.7" />
          <circle cx="12" cy="19" r="1.7" />
        </svg>
      </summary>
      <nav aria-label="Mobile navigation">
        <MobileLinks />
        {accountHref && <Link href={accountHref} className={styles.mobileAccountLink}>{accountLabel}</Link>}
      </nav>
    </details>
  );
}
