import { WorkspaceLink as Link } from "../../../features/workspaces/navigation";
import WorkspaceMenu from "./workspace-menu";
import Image from "next/image";
import Icon from "./icons";
import type { IconName } from "./icons";
import type { Brief } from "./workspace-store";
import styles from "./dashboard.module.css";

const navigation: { label: string; icon: IconName }[] = [{ label: "Briefs", icon: "brief" }, { label: "Sources", icon: "attachment" }, { label: "Templates", icon: "templates" }, { label: "Workflows", icon: "workflow" }];

type SidebarProps = {
  pathname: string;
  collapsed: boolean;
  briefCount?: number;
  workspace: { name: string; briefs: Brief[] };
  onToggle: () => void;
  onNewBrief: () => void;
  onNavigate: () => void;
  onHelp: () => void;
  mobile?: boolean;
};

export default function DashboardSidebar({ pathname, collapsed, workspace, briefCount = workspace.briefs.length, onToggle, onNewBrief, onNavigate, onHelp, mobile = false }: SidebarProps) {
  const isSettingsArea = pathname === "/settings" || pathname.startsWith("/settings/");
  const isSearch = pathname === "/dashboard/search";
  const isHome = pathname === "/dashboard" || isSearch;
  const active = pathname === "/dashboard/workflows" ? "Workflows" : pathname === "/dashboard/sources" ? "Sources" : pathname === "/dashboard/templates" ? "Templates" : "Briefs";
  return (
      <aside className={styles.sidebar} aria-label="Workspace navigation">
        <div className={styles.sidebarHeader}>
          <Link href="/" onClick={onNavigate} className={styles.brand} aria-label="BriefReady home"><span className={styles.logoFrame}><Image className={styles.logo} src="/brief-ready-logo.png" alt="" width={1920} height={383} sizes="180px" priority /></span>BriefReady</Link>
          <button className={styles.iconButton} type="button" aria-label={mobile ? "Close navigation" : collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={mobile ? undefined : !collapsed} onClick={onToggle}><Icon name={mobile ? "close" : "sidebar"} size={18} /></button>
        </div>
        <button className={`${styles.navItem} ${isHome && !isSearch ? styles.newAction : ""}`} type="button" title="Home" onClick={onNewBrief}><Icon name="home" size={20} /><span>{isSettingsArea ? "Back to workspace" : "Home"}</span></button>
        <Link className={`${styles.sidebarSearch} ${isSearch ? styles.navActive : ""}`} href="/dashboard/search" onClick={onNavigate} aria-current={isSearch ? "page" : undefined} title="Search"><Icon name="search" size={19} /><span>Search</span></Link>
        {isSettingsArea ? <><p className={styles.navLabel}>Workspace settings</p><nav className={styles.navigation} aria-label="Workspace settings">{[
          { label: "General", href: "/settings", icon: "settings" as const },
          { label: "Members", href: "/settings/members", icon: "person" as const },
          { label: "Workspace data", href: "/settings/data", icon: "download" as const },
        ].map((item) => <Link key={item.href} href={item.href} className={`${styles.navItem} ${pathname === item.href ? styles.navActive : ""}`} aria-current={pathname === item.href ? "page" : undefined} title={item.label} onClick={onNavigate}><Icon name={item.icon} size={19} /><span>{item.label}</span></Link>)}</nav></> : <>
        <nav className={styles.navigation} aria-label="Your workspace"><Link className={`${styles.navItem} ${!isHome && active === "Briefs" ? styles.navActive : ""}`} href="/dashboard/briefs" aria-current={!isHome && active === "Briefs" ? "page" : undefined} onClick={onNavigate} title="Briefs"><Icon name="grid" size={19} /><span>Briefs</span><small>{briefCount}</small></Link></nav>
        <p className={styles.navLabel}>Explore<Icon name="chevron" size={15} /></p>
        <nav className={styles.navigation} aria-label="Explore">{navigation.filter((item) => item.label !== "Briefs").map((item) => item.label === "Workflows" ? <button key={item.label} type="button" disabled className={`${styles.navItem} ${styles.navLocked}`} title="Workflows - Coming soon" aria-label="Workflows - Coming soon"><Icon name="lock" size={19} /><span>Workflows</span><small>Coming soon</small></button> : <Link key={item.label} href={`/dashboard/${item.label.toLowerCase()}`} className={`${styles.navItem} ${!isHome && active === item.label ? styles.navActive : ""}`} aria-current={!isHome && active === item.label ? "page" : undefined} onClick={onNavigate} title={item.label}><Icon name={item.icon} size={19} /><span>{item.label}</span></Link>)}</nav>
        </>}
        <div className={styles.sidebarUtilities}>
          <button className={styles.navItem} type="button" title="Help & tips" onClick={onHelp}><Icon name="help" size={19} /><span>Help & tips</span></button>
        </div>
        <div className={styles.sidebarBottom}>
          <WorkspaceMenu collapsed={collapsed} onNavigate={onNavigate} />
        </div>
      </aside>
  );
}
