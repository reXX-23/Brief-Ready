"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import DashboardSearch from "./dashboard-search";
import DashboardSidebar from "./dashboard-sidebar";
import Icon from "./icons";
import { CircleArrowButton } from "../shared/circle-arrow-button";
import DashboardLibrary from "./dashboard-library";
import type { Template } from "./templates";
import { BriefDetails, Help, ReferenceLink, WorkspaceSettings } from "./dashboard-modals";
import { useWorkspace } from "./workspace-store";
import type { Brief } from "./workspace-store";
import styles from "./dashboard.module.css";

const categories = ["Website", "App", "Design", "Campaign"];

export default function Dashboard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isSearch = pathname === "/dashboard/search";
  const isWorkflows = pathname === "/dashboard/workflows";
  const isHome = pathname === "/dashboard" || isSearch;
  const active = pathname === "/dashboard/sources" ? "Sources" : pathname === "/dashboard/templates" ? "Templates" : "Briefs";
  const LibraryHeading = isHome ? "h2" : "h1";
  const { workspace, save } = useWorkspace();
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
  const focusPending = useRef(false);
  const previousPage = useRef("/dashboard");

  useEffect(() => {
    if (!isSearch) previousPage.current = pathname;
    if (pathname === "/dashboard" && focusPending.current) {
      focusPending.current = false;
      composerRef.current?.focus();
    }
  }, [pathname, isSearch]);

  function focusComposer() {
    if (pathname === "/dashboard") composerRef.current?.focus();
    else { focusPending.current = true; router.push("/dashboard"); }
  }

  function newBrief() {
    setRequest(""); setSearch(""); setError(""); focusComposer();
  }

  useEffect(() => {
    function openSearch(event: KeyboardEvent) {
      const target = event.target;
      const shortcut = event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey;
      const command = event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey);
      if ((!shortcut && !command) || modal || selected || isSearch) return;
      if (shortcut && target instanceof HTMLElement && (target.closest("input, textarea, select") || target.isContentEditable)) return;
      event.preventDefault();
      router.push("/dashboard/search");
    }
    window.addEventListener("keydown", openSearch);
    return () => window.removeEventListener("keydown", openSearch);
  }, [modal, selected, isSearch, router]);

  function createBrief(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = request.trim();
    if (!text) return;
    const brief: Brief = { id: crypto.randomUUID(), title: text.split("\n")[0]!.slice(0, 80), request: text, category, createdAt: new Date().toISOString() };
    if (!save({ briefs: [brief, ...workspace.briefs] })) { setError("Your brief could not be saved. Free up browser storage and try again."); return; }
    setRequest(""); setError(""); setSearch(""); router.push("/dashboard/briefs"); setSelected(brief);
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
      setError(""); focusComposer();
    } catch { setError("We could not read that file. Please try another text file."); }
  }

  function applyTemplate(template: Template) {
    setRequest(template.request); setCategory(template.category); focusComposer();
  }


  return (
    <div className={`${styles.shell} ${collapsed ? styles.collapsed : ""}`}>
      <a href="#dashboard-main" className={styles.skipLink}>Skip to dashboard</a>
      <DashboardSidebar pathname={pathname} collapsed={collapsed} workspace={workspace} onToggle={() => setCollapsed(!collapsed)} onNewBrief={newBrief} onNavigate={() => setSearch("")} onSettings={() => setModal("workspace")} onHelp={() => setModal("help")} />

      <div className={styles.workspace}>
        <main id="dashboard-main" className={styles.main}>

          {isHome && <section className={styles.hero} aria-labelledby="dashboard-heading">
            <h1 id="dashboard-heading"><span>Hi there<span className={styles.greetingDot}>.</span></span>What will you brief today?</h1>
            <form className={styles.composer} onSubmit={createBrief}>
              <label className={styles.srOnly} htmlFor="dashboard-request">Describe your project</label>
              <textarea id="dashboard-request" ref={composerRef} placeholder="Describe the project you want to brief&#8230;" value={request} onChange={(event) => setRequest(event.target.value)} maxLength={10000} required />
              <div className={styles.composerToolbar}>
                <div className={styles.composerLeft}><button className={styles.attachButton} type="button" aria-label="Attach a text source" onClick={() => fileRef.current?.click()}><Icon name="plus" size={20} /></button></div>
                <div className={styles.composerRight}><button className={styles.referenceButton} type="button" onClick={() => setModal("link")}><Icon name="globe" size={17} /><span>Add a link</span></button><span className={styles.briefMode}><Icon name="brief" size={17} />Brief<Icon name="chevron" size={14} /></span><CircleArrowButton direction="right" className={styles.submitButton} type="submit" disabled={!request.trim()} aria-label="Create brief" /></div>
              </div>
            </form>
            <div className={styles.categoryTabs} role="group" aria-label="Project type">{categories.map((item) => <button key={item} type="button" aria-pressed={category === item} onClick={() => setCategory(item)}><Icon name={item === "Website" ? "globe" : item === "App" ? "grid" : item === "Design" ? "templates" : "brief"} size={19} />{item}</button>)}</div>

            {error && <p className={styles.error} role="alert">{error}</p>}

          </section>}
            <input className={styles.srOnly} type="file" accept=".txt,.md,.csv,text/plain,text/markdown,text/csv" ref={fileRef} onChange={uploadSource} aria-label="Upload a text source" tabIndex={-1} />
          {!isHome && error && <p className={styles.error} role="alert">{error}</p>}

          {!isWorkflows && <section id="brief-library" className={`${styles.library} ${!isHome ? styles.libraryPage : ""}`} aria-label={`Your ${active.toLowerCase()}`}>
            <div className={styles.libraryTitle}><LibraryHeading>{active === "Briefs" ? (isHome ? "Recent briefs" : "Briefs") : active === "Sources" ? "Sources" : "Templates"}</LibraryHeading><span>{active === "Briefs" ? `${workspace.briefs.length} ${workspace.briefs.length === 1 ? "brief" : "briefs"}` : active === "Sources" ? `${workspace.sources.length} sources` : "Made for your next project"}</span></div>
            {!isHome && <p className={styles.libraryDescription}>{active === "Briefs" ? "Create, organize, and revisit your project briefs." : active === "Sources" ? "Keep your client requests, notes, and project context in one place." : "Start with a little direction. Make a template your own."}</p>}
            <div className={styles.libraryToolbar}><div className={styles.filters}><div className={styles.searchField}><Icon name="search" size={17} /><input ref={searchRef} type="search" aria-label={`Search ${active.toLowerCase()}`} placeholder={`Search ${active.toLowerCase()}…`} value={search} onChange={(event) => setSearch(event.target.value)} /></div>{active === "Briefs" && <select className={styles.sort} aria-label="Sort briefs" value={sort} onChange={(event) => setSort(event.target.value)}><option value="recent">Last edited</option><option value="oldest">Oldest first</option><option value="name">Name A–Z</option></select>}</div><div className={styles.viewControls}><button className={styles.newBrief} type="button" aria-label={active === "Sources" ? "Add source" : "New brief"} onClick={active === "Sources" ? () => fileRef.current?.click() : newBrief}><Icon name="plus" size={17} /><span>{active === "Sources" ? "Add source" : "New brief"}</span></button><div className={styles.viewSwitch}><button type="button" aria-label="Grid view" aria-pressed={view === "grid"} className={view === "grid" ? styles.viewActive : ""} onClick={() => setView("grid")}><Icon name="grid" size={17} /></button><button type="button" aria-label="List view" aria-pressed={view === "list"} className={view === "list" ? styles.viewActive : ""} onClick={() => setView("list")}><Icon name="list" size={19} /></button></div></div></div>

            <DashboardLibrary active={active} briefs={workspace.briefs} sources={workspace.sources} search={search} sort={sort} view={view} onSelect={setSelected} onTemplate={applyTemplate} onSource={(source) => { setRequest(source.text.slice(0, 10000)); focusComposer(); }} onFocusComposer={focusComposer} onBrowseTemplates={() => { setSearch(""); router.push("/dashboard/templates"); }} onUpload={() => fileRef.current?.click()} />
          </section>}
          {children}
        </main>
      </div>

      {isSearch && <DashboardSearch workspace={workspace} onClose={() => router.replace(previousPage.current)} onSelectBrief={(brief) => { router.push("/dashboard/briefs"); setSelected(brief); }} onSelectSource={(source) => { setRequest(source.text.slice(0, 10000)); focusComposer(); }} onTemplate={applyTemplate} onSettings={() => { router.push(previousPage.current); setModal("workspace"); }} />}
      {modal === "workspace" && <WorkspaceSettings name={workspace.name} save={save} onClose={() => setModal(null)} />}
      {modal === "link" && <ReferenceLink onAdd={(url) => { setRequest((current) => `${current}${current ? "\n\n" : ""}Reference: ${url}`.slice(0, 10000)); }} onClose={() => { setModal(null); composerRef.current?.focus(); }} />}
      {modal === "help" && <Help onClose={() => setModal(null)} />}
      {selected && <BriefDetails brief={selected} onSave={(updated) => save({ briefs: workspace.briefs.map((brief) => brief.id === updated.id ? updated : brief) })} onClose={() => setSelected(null)} />}
    </div>
  );
}
