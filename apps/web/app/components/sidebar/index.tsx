import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./sidebar.module.css";

const navigation = [
  { id: "home", label: "Home", icon: "home" },
  { id: "workspace", label: "Workspace", icon: "grid" },
  { id: "briefs", label: "Briefs", icon: "briefs" },
  { id: "notifications", label: "Notifications", icon: "bell" },
  { id: "profile", label: "Profile", icon: "user" },
  { id: "new", label: "Create a brief", icon: "plus" },
] as const;

export type SidebarView = (typeof navigation)[number]["id"] | "settings";

export function resolveSidebarView(value: string | string[] | undefined): SidebarView {
  return value === "settings" || navigation.some((item) => item.id === value)
    ? (value as SidebarView)
    : "home";
}

const iconShapes = {
  home: <><path d="m3.75 10 6.9-5.85a2.1 2.1 0 0 1 2.7 0l6.9 5.85v8.25a2 2 0 0 1-2 2h-3.5v-6.5h-5.5v6.5h-3.5a2 2 0 0 1-2-2Z" /></>,
  grid: <><rect x="3.75" y="3.75" width="6.25" height="6.25" rx="1.5" /><rect x="14" y="3.75" width="6.25" height="6.25" rx="1.5" /><rect x="3.75" y="14" width="6.25" height="6.25" rx="1.5" /><rect x="14" y="14" width="6.25" height="6.25" rx="1.5" /></>,
  briefs: <><path d="M13.5 3.75H7a2 2 0 0 0-2 2v12.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-9Z" /><path d="M13.5 3.75v5.5H19M8.75 13h6.5m-6.5 3.5h4.5" /></>,
  bell: <><path d="M18 9.5a6 6 0 0 0-12 0c0 5-2 5.5-2 7.25h16c0-1.75-2-2.25-2-7.25ZM10 20.25a2.5 2.5 0 0 0 4 0" /></>,
  user: <><circle cx="12" cy="7.75" r="3.75" /><path d="M4.75 20v-1.25A5.25 5.25 0 0 1 10 13.5h4a5.25 5.25 0 0 1 5.25 5.25V20" /></>,
  plus: <path d="M12 5.5v13M5.5 12h13" />,
  settings: <><path d="m9.5 3.75-.65 2.5-2 .95-2.4-.7-2 3.5L4.2 11.8v2.4l-1.75 1.8 2 3.5 2.4-.7 2 .95.65 2.5h4.1l.65-2.5 2-.95 2.4.7 2-3.5-1.75-1.8v-2.4l1.75-1.8-2-3.5-2.4.7-2-.95-.65-2.5Z" transform="translate(.45 -.75) scale(.96)" /><circle cx="12" cy="12" r="3.25" /></>,
} satisfies Record<string, ReactNode>;

function Icon({ name }: { name: keyof typeof iconShapes }) {
  return (
    <svg className={styles.icon} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {iconShapes[name]}
    </svg>
  );
}

export default function Sidebar({ activeView = "home" }: { activeView?: SidebarView }) {
  return (
    <aside className={styles.sidebar} aria-label="Sidebar">
      <Link href="/" className={styles.brand} aria-label="BriefReady home">
        <Image src="/Bold Orange Geometric B Logo.png" alt="BriefReady" width={144} height={144} priority className={styles.logo} />
      </Link>

      <nav className={styles.navigation} aria-label="Main navigation">
        {navigation.map((item) => (
          <Link key={item.id} href={item.id === "home" ? "/" : `/?view=${item.id}`} className={`${styles.item} ${item.id === activeView ? styles.active : ""}`} aria-label={item.label} aria-current={item.id === activeView ? "page" : undefined}>
            <Icon name={item.icon} />
            {item.id === "home" && <span className={styles.dot} aria-hidden="true" />}
            <span className={styles.tooltip}>{item.label}</span>
          </Link>
        ))}
      </nav>

      <Link href="/?view=settings" className={`${styles.item} ${styles.settings} ${activeView === "settings" ? styles.active : ""}`} aria-label="Settings" aria-current={activeView === "settings" ? "page" : undefined}>
        <Icon name="settings" />
        <span className={styles.tooltip}>Settings</span>
      </Link>
    </aside>
  );
}
