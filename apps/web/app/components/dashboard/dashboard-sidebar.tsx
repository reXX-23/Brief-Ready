import Link from "next/link";
import Image from "next/image";
import Icon from "./icons";
import type { IconName } from "./icons";
import type { Brief } from "./workspace-store";
import styles from "./dashboard.module.css";

const navigation: { label: string; icon: IconName }[] = [{ label: "Briefs", icon: "brief" }, { label: "Sources", icon: "attachment" }, { label: "Templates", icon: "templates" }, { label: "Workflows", icon: "workflow" }];

type SidebarProps = {
  pathname: string;
  collapsed: boolean;
  workspace: { name: string; briefs: Brief[] };
  onToggle: () => void;
  onNewBrief: () => void;
  onNavigate: () => void;
  onSettings: () => void;
  onHelp: () => void;
};

export default function DashboardSidebar({ pathname, collapsed, workspace, onToggle, onNewBrief, onNavigate, onSettings, onHelp }: SidebarProps) {
  const isSearch = pathname === "/dashboard/search";
  const isHome = pathname === "/dashboard" || isSearch;
  const active = pathname === "/dashboard/workflows" ? "Workflows" : pathname === "/dashboard/sources" ? "Sources" : pathname === "/dashboard/templates" ? "Templates" : "Briefs";
  return (
      <aside className={styles.sidebar} aria-label="Workspace navigation">
        <div className={styles.sidebarHeader}>
          <Link href="/" className={styles.brand} aria-label="BriefReady home"><span className={styles.logoFrame}><Image className={styles.logo} src="/brief-ready-logo.png" alt="" width={1920} height={383} sizes="210px" priority /></span>BriefReady</Link>
          <button className={styles.iconButton} type="button" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed} onClick={onToggle}><Icon name="sidebar" size={18} /></button>
        </div>
        <button className={`${styles.navItem} ${isHome && !isSearch ? styles.newAction : ""}`} type="button" title="New brief" onClick={onNewBrief}><Icon name="compose" size={20} /><span>New brief</span></button>
        <Link className={`${styles.sidebarSearch} ${isSearch ? styles.navActive : ""}`} href="/dashboard/search" aria-current={isSearch ? "page" : undefined} title="Search"><Icon name="search" size={19} /><span>Search</span></Link>
        <nav className={styles.navigation} aria-label="Your workspace"><Link className={`${styles.navItem} ${!isHome && active === "Briefs" ? styles.navActive : ""}`} href="/dashboard/briefs" aria-current={!isHome && active === "Briefs" ? "page" : undefined} onClick={onNavigate} title="Briefs"><Icon name="grid" size={19} /><span>Briefs</span><small>{workspace.briefs.length}</small></Link></nav>
        <p className={styles.navLabel}>Explore<Icon name="chevron" size={15} /></p>
        <nav className={styles.navigation} aria-label="Explore">{navigation.filter((item) => item.label !== "Briefs").map((item) => <Link key={item.label} href={`/dashboard/${item.label.toLowerCase()}`} className={`${styles.navItem} ${!isHome && active === item.label ? styles.navActive : ""}`} aria-current={!isHome && active === item.label ? "page" : undefined} onClick={onNavigate} title={item.label}><Icon name={item.icon} size={19} /><span>{item.label}</span></Link>)}</nav>
        <div className={styles.sidebarUtilities}>
          <button className={styles.navItem} type="button" title="Workspace settings" onClick={onSettings}><Icon name="settings" size={19} /><span>Workspace settings</span></button>
          <button className={styles.navItem} type="button" title="Help & tips" onClick={onHelp}><Icon name="help" size={19} /><span>Help & tips</span></button>
        </div>
        <div className={styles.sidebarBottom}>
          <button className={styles.workspaceButton} type="button" onClick={onSettings} title={workspace.name}><span className={styles.workspaceAvatar}>{workspace.name.charAt(0).toUpperCase()}</span><span className={styles.workspaceIdentity}><span className={styles.workspaceName}>{workspace.name}</span><small>Personal workspace</small></span><Icon name="chevron" size={16} /></button>
        </div>
      </aside>
  );
}
