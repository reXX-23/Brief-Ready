"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import Icon from "./icons";
import type { IconName } from "./icons";
import DashboardLibrary from "./dashboard-library";
import type { Template } from "./dashboard-library";
import { BriefDetails, Help, ReferenceLink, WorkspaceSettings } from "./dashboard-modals";
import { useWorkspace } from "./workspace-store";
import type { Brief } from "./workspace-store";
import styles from "./dashboard.module.css";

const categories = ["Website", "App", "Design", "Campaign"];
const navigation: { label: string; icon: IconName }[] = [{ label: "Briefs", icon: "brief" }, { label: "Sources", icon: "attachment" }, { label: "Templates", icon: "templates" }];

export default function Dashboard() {
  const { workspace, save } = useWorkspace();
  const [active, setActive] = useState("Briefs");
  const [collapsed, setCollapsed] = useState(false);
  const [request, setRequest] = useState("");
  const [category, setCategory] = useState("Website");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("recent");
  const [view, setView] = useState("grid");
  const [modal, setModal] = useState<"workspace" | "help" | "link" | null>(null);
  const [selected, setSelected] = useState<Brief | null>(null);
  const [error, setError] = useState("");
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      const target = event.target;
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || modal || selected) return;
      if (target instanceof HTMLElement && (target.closest("input, textarea, select") || target.isContentEditable)) return;
      event.preventDefault();
      setActive("Briefs");
      searchRef.current?.focus();
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, [modal, selected]);

  function createBrief(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = request.trim();
    if (!text) return;
    const brief: Brief = { id: crypto.randomUUID(), title: text.split("\n")[0]!.slice(0, 80), request: text, category, createdAt: new Date().toISOString() };
    if (!save({ briefs: [brief, ...workspace.briefs] })) { setError("Your brief could not be saved. Free up browser storage and try again."); return; }
    setRequest(""); setError(""); setSearch(""); setActive("Briefs"); setSelected(brief);
  }

  async function uploadSource(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 500_000) { setError("Choose a text file smaller than 500 KB."); return; }
    try {
      const text = await file.text();
      if (!save({ sources: [{ id: crypto.randomUUID(), name: file.name, text }, ...workspace.sources] })) { setError("This source could not be saved. Free up browser storage and try again."); return; }
      setRequest((current) => `${current}${current ? "\n\n" : ""}${text}`.slice(0, 10000));
      setActive("Briefs"); setError(""); composerRef.current?.focus();
    } catch { setError("We could not read that file. Please try another text file."); }
  }

  function applyTemplate(template: Template) {
    setRequest(template.request); setCategory(template.category); setActive("Briefs"); composerRef.current?.focus();
  }


  return (
    <div className={`${styles.shell} ${collapsed ? styles.collapsed : ""}`}>
      <a href="#dashboard-main" className={styles.skipLink}>Skip to dashboard</a>
      <aside className={styles.sidebar} aria-label="Workspace navigation">
        <div className={styles.sidebarHeader}>
          <Link href="/" className={styles.brand} aria-label="BriefReady home"><span className={styles.logoFrame}><Image className={styles.logo} src="/brief-ready-logo.png" alt="" width={1920} height={383} sizes="210px" priority /></span>BriefReady</Link>
          <button className={styles.iconButton} type="button" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}><Icon name="sidebar" size={18} /></button>
        </div>
        <button className={`${styles.navItem} ${styles.newAction}`} type="button" title="New brief" onClick={() => { setActive("Briefs"); setRequest(""); composerRef.current?.focus(); }}><Icon name="plus" size={20} /><span>New brief</span></button>
        <button className={styles.sidebarSearch} type="button" title="Search briefs" onClick={() => { setActive("Briefs"); searchRef.current?.focus(); }}><Icon name="search" size={19} /><span>Search</span></button>
        <nav className={styles.navigation} aria-label="Your workspace">{navigation.filter((item) => item.label === "Briefs").map((item) => <button key={item.label} type="button" className={styles.navItem} aria-current={active === item.label ? "page" : undefined} onClick={() => { setActive(item.label); setSearch(""); }} title="Your briefs"><Icon name="grid" size={19} /><span>Your briefs</span><small>{workspace.briefs.length}</small></button>)}</nav>
        <p className={styles.navLabel}>Explore<Icon name="chevron" size={15} /></p>
        <nav className={styles.navigation} aria-label="Explore">{navigation.filter((item) => item.label !== "Briefs").map((item) => <button key={item.label} type="button" className={`${styles.navItem} ${active === item.label ? styles.navActive : ""}`} aria-current={active === item.label ? "page" : undefined} onClick={() => { setActive(item.label); setSearch(""); }} title={item.label}><Icon name={item.icon} size={19} /><span>{item.label}</span></button>)}</nav>
        <div className={styles.sidebarUtilities}>
          <button className={styles.navItem} type="button" title="Workspace settings" onClick={() => setModal("workspace")}><Icon name="settings" size={19} /><span>Workspace settings</span></button>
          <button className={styles.navItem} type="button" title="Help & tips" onClick={() => setModal("help")}><Icon name="help" size={19} /><span>Help & tips</span></button>
        </div>
        <div className={styles.sidebarBottom}>
          <button className={styles.workspaceButton} type="button" onClick={() => setModal("workspace")} title={workspace.name}><span className={styles.workspaceAvatar}>{workspace.name.charAt(0).toUpperCase()}</span><span className={styles.workspaceIdentity}><span className={styles.workspaceName}>{workspace.name}</span><small>Personal workspace</small></span><Icon name="chevron" size={16} /></button>
        </div>
      </aside>

      <div className={styles.workspace}>
        <main id="dashboard-main" className={styles.main}>

          <section className={styles.hero} aria-labelledby="dashboard-heading">
            <h1 id="dashboard-heading"><span>Hi there<span className={styles.greetingDot}>.</span></span>What will you brief today?</h1>
            <form className={styles.composer} onSubmit={createBrief}>
              <label className={styles.srOnly} htmlFor="dashboard-request">Describe your project</label>
              <textarea id="dashboard-request" ref={composerRef} placeholder="Describe the project you want to brief&#8230;" value={request} onChange={(event) => setRequest(event.target.value)} maxLength={10000} required />
              <div className={styles.composerToolbar}>
                <div className={styles.composerLeft}><button className={styles.attachButton} type="button" aria-label="Attach a text source" onClick={() => fileRef.current?.click()}><Icon name="plus" size={20} /></button></div>
                <div className={styles.composerRight}><button className={styles.referenceButton} type="button" onClick={() => setModal("link")}><Icon name="globe" size={17} /><span>Add a link</span></button><span className={styles.briefMode}><Icon name="brief" size={17} />Brief<Icon name="chevron" size={14} /></span><button className={styles.submitButton} type="submit" disabled={!request.trim()} aria-label="Create brief"><Icon name="arrow" size={20} /></button></div>
              </div>
            </form>
            <div className={styles.categoryTabs} role="group" aria-label="Project type">{categories.map((item) => <button key={item} type="button" aria-pressed={category === item} onClick={() => setCategory(item)}><Icon name={item === "Website" ? "globe" : item === "App" ? "grid" : item === "Design" ? "templates" : "brief"} size={19} />{item}</button>)}</div>
            <input className={styles.srOnly} type="file" accept=".txt,.md,.csv,text/plain,text/markdown,text/csv" ref={fileRef} onChange={uploadSource} aria-label="Upload a text source" tabIndex={-1} />
            {error && <p className={styles.error} role="alert">{error}</p>}

          </section>

          <section id="brief-library" className={styles.library} aria-label={`Your ${active.toLowerCase()}`}>
            <div className={styles.libraryTitle}><h2>{active === "Briefs" ? "Your briefs" : active === "Sources" ? "Your sources" : "Start with a little direction"}</h2><span>{active === "Briefs" ? `${workspace.briefs.length} ${workspace.briefs.length === 1 ? "brief" : "briefs"}` : active === "Sources" ? `${workspace.sources.length} sources` : "Made for your next project"}</span></div>
            <div className={styles.libraryToolbar}><div className={styles.filters}><div className={styles.searchField}><Icon name="search" size={17} /><input ref={searchRef} type="search" aria-label={`Search ${active.toLowerCase()}`} placeholder={`Search ${active.toLowerCase()}…`} value={search} onChange={(event) => setSearch(event.target.value)} /></div>{active === "Briefs" && <select className={styles.sort} aria-label="Sort briefs" value={sort} onChange={(event) => setSort(event.target.value)}><option value="recent">Last edited</option><option value="oldest">Oldest first</option><option value="name">Name A–Z</option></select>}</div><div className={styles.viewControls}><button className={styles.newBrief} type="button" aria-label="New brief" onClick={() => { setRequest(""); composerRef.current?.focus(); }}><Icon name="plus" size={18} /></button><div className={styles.viewSwitch}><button type="button" aria-label="Grid view" aria-pressed={view === "grid"} className={view === "grid" ? styles.viewActive : ""} onClick={() => setView("grid")}><Icon name="grid" size={17} /></button><button type="button" aria-label="List view" aria-pressed={view === "list"} className={view === "list" ? styles.viewActive : ""} onClick={() => setView("list")}><Icon name="list" size={19} /></button></div></div></div>

            <DashboardLibrary active={active} briefs={workspace.briefs} sources={workspace.sources} search={search} sort={sort} view={view} onSelect={setSelected} onTemplate={applyTemplate} onSource={(source) => { setRequest(source.text.slice(0, 10000)); setActive("Briefs"); composerRef.current?.focus(); }} onFocusComposer={() => composerRef.current?.focus()} onUpload={() => fileRef.current?.click()} />
          </section>
          <footer className={styles.footer}><button type="button" onClick={() => setModal("workspace")}><Icon name="settings" size={17} />Workspace settings</button><div><span className={styles.footerMotto}>Less guessing. More clarity.</span><button type="button" onClick={() => setModal("help")}><Icon name="help" size={17} />Help & tips</button></div></footer>
        </main>
      </div>

      {modal === "workspace" && <WorkspaceSettings name={workspace.name} save={save} onClose={() => setModal(null)} />}
      {modal === "link" && <ReferenceLink onAdd={(url) => { setRequest((current) => `${current}${current ? "\n\n" : ""}Reference: ${url}`.slice(0, 10000)); }} onClose={() => { setModal(null); composerRef.current?.focus(); }} />}
      {modal === "help" && <Help onClose={() => setModal(null)} />}
      {selected && <BriefDetails brief={selected} onSave={(updated) => save({ briefs: workspace.briefs.map((brief) => brief.id === updated.id ? updated : brief) })} onClose={() => setSelected(null)} />}
    </div>
  );
}
