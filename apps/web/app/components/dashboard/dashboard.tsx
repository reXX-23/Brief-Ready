"use client";

import { AsyncForm } from "../shared/async-form";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useWorkspaceRouter as useRouter } from "../../../features/workspaces/navigation";
import DashboardSearch from "./dashboard-search";
import DashboardSidebar from "./dashboard-sidebar";
import MobileWorkspaceNav from "./mobile-workspace-nav";
import WorkspaceMenu from "./workspace-menu";
import BrandLogo from "../shared/brand-logo";
import Icon from "./icons";
import NewBriefButton from "./new-brief-button";
import { JoinInvitationButton } from "../../../features/invitations/join-page";
import { createPlanDraft } from "../../../features/planning/lib/create-plan-draft";
import { attachmentAccept, readAttachmentFile } from "../../../features/planning/lib/attachment-files";
import { Button } from "../shared/button";
import { Pill } from "../shared/pill";
import { useAutoResizeTextarea } from "../shared/use-auto-resize-textarea";
import NewBriefDialog from "./new-brief-dialog";
import { usePlanDialog } from "../../../features/plans/store";
import { SegmentedControl, SegmentedControlItem } from "./segmented-control";
import DashboardLibrary from "./dashboard-library";
import type { Template } from "./templates";
import { useWorkspaceUi } from "../../../features/workspaces/ui-store";
import { briefHref } from "./brief-fields";
import { createTemplateBrief } from "./templates";
import { Help } from "./dashboard-modals";
import { useWorkspace } from "./workspace-store";
import type { Brief, BriefAttachment } from "./workspace-store";
import styles from "./dashboard.module.css";
import { SharedBriefsError, useGuestBriefs, sharedCatalogBrief } from "../../../features/invitations/shared-briefs-section";
import { PlanGate } from "../../../features/plans/plan-gate";
import { useAccountPlan } from "../../../features/plans/hooks";
import BriefSkeleton, { BriefCountSkeleton } from "./brief-skeleton";
import { clearPendingRequest, readPendingRequest } from "../../../features/planning/lib/pending-request";

const categories = ["Website", "App", "Design", "Campaign"];

export default function Dashboard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isSearch = pathname === "/dashboard/search";
  const isSettingsArea = pathname === "/settings" || pathname.startsWith("/settings/");
  const isWorkflows = pathname === "/dashboard/workflows";
  const isBriefDetail = pathname.startsWith("/dashboard/briefs/");
  const isPlanning = isBriefDetail && pathname.endsWith("/plan");
  const isHome = pathname === "/dashboard" || isSearch;
  const active = pathname === "/dashboard/sources" ? "Sources" : pathname === "/dashboard/templates" ? "Templates" : "Briefs";
  const LibraryHeading = isHome ? "h2" : "h1";
  const { workspace, createBrief, updateBrief, deleteBrief, createSource, isSaving, hydrated } = useWorkspace();
  const account = useAccountPlan();
  const showBriefLibrary = !isWorkflows && !isBriefDetail && !isSettingsArea && active === "Briefs";
  const guestQuery = useGuestBriefs(showBriefLibrary);
  const briefLibraryLoading = showBriefLibrary && (!hydrated || guestQuery.isPending);
  const guestBriefs = (guestQuery.data ?? []).filter((brief) => !workspace.briefs.some((own) => own.id === brief.id));
  const libraryBriefs = [...workspace.briefs, ...guestBriefs.map(sharedCatalogBrief)];
  const briefCount = libraryBriefs.length;
  const collapsed = useWorkspaceUi((state) => state.collapsed);
  const setCollapsed = useWorkspaceUi((state) => state.setCollapsed);
  const storageError = useWorkspaceUi((state) => state.error);
  const [expandedPlanningPath, setExpandedPlanningPath] = useState<string | null>(null);
  const sidebarCollapsed = isPlanning ? expandedPlanningPath !== pathname : collapsed;
  const [landingRequest] = useState(readPendingRequest);
  const [request, setRequest] = useState(landingRequest?.request ?? "");
  const [category, setCategory] = useState<string>(landingRequest?.category ?? "Website");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("recent");
  const [view, setView] = useState<"table" | "grid" | "list" | null>(null);
  const currentView = view === "table" && active !== "Briefs" ? "grid" : (view ?? (active === "Briefs" ? "table" : "grid"));
  const [modal, setModal] = useState<"help" | "new-brief" | null>(null);
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const closeMobileNavigation = useCallback(() => setMobileNavigationOpen(false), []);
  const mobileNavigationButton = useRef<HTMLButtonElement>(null);
  const [attachments, setAttachments] = useState<BriefAttachment[]>([]);
  const [readingAttachments, setReadingAttachments] = useState(false);
  const [error, setError] = useState("");
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const attachmentRef = useRef<HTMLInputElement>(null);
  const focusPending = useRef(false);
  const previousPage = useRef("/dashboard");
  useAutoResizeTextarea(composerRef, request, isHome);

  useEffect(() => {
    if (!isHome || !hydrated || !landingRequest) return;
    clearPendingRequest();
    composerRef.current?.focus();
  }, [isHome, hydrated, landingRequest]);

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
    setError(""); setModal("new-brief");
  }

  useEffect(() => {
    function openSearch(event: KeyboardEvent) {
      const target = event.target;
      const shortcut = event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey;
      const command = event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey);
      if ((!shortcut && !command) || modal || isSearch || document.querySelector("dialog[open]")) return;
      if (shortcut && target instanceof HTMLElement && (target.closest("input, textarea, select") || target.isContentEditable)) return;
      event.preventDefault();
      router.push("/dashboard/search");
    }
    window.addEventListener("keydown", openSearch);
    return () => window.removeEventListener("keydown", openSearch);
  }, [modal, isSearch, router]);

  async function createPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readingAttachments || isSaving || account.isPending || !hydrated) return;
    if (!account.allow("prompts")) return;
    const text = request.trim() || (attachments.length ? "Help me plan a project using the attached files." : "");
    if (!text) return;
    const brief = createPlanDraft(text, category);
    if (attachments.length) brief.questions = [{ id: `reference-files-${crypto.randomUUID()}`, section: "References", label: "Project reference files", hint: "", attachments }];
    if (!await createBrief(brief)) { setError(usePlanDialog.getState().open ? "" : "Your brief could not be saved. Please try again."); return; }
    setRequest(""); setAttachments([]); setError(""); setSearch(""); router.push(briefHref(brief));
  }

  async function attachFiles(event: ChangeEvent<HTMLInputElement>) {
    if (!account.allow("files")) { event.target.value = ""; return; }
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!selected.length || readingAttachments || isSaving) return;
    if (selected.length + attachments.length > 4) { setError("Attach up to 4 files to your project request."); return; }
    setReadingAttachments(true); setError("");
    try {
      const incoming = await Promise.all(selected.map(readAttachmentFile));
      if ([...attachments, ...incoming].reduce((sum, file) => sum + file.dataUrl.length, 0) > 2_800_000) { setError("These files are too large together. Use smaller files."); return; }
      setAttachments((current) => [...current, ...incoming]);
    } catch (error) { setError(error instanceof Error ? error.message : "Could not read this file. Please try again."); }
    finally { setReadingAttachments(false); }
  }

  async function uploadSource(event: ChangeEvent<HTMLInputElement>) {
    if (!account.allow("files")) { event.target.value = ""; return; }
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 500_000) { setError("Choose a text file smaller than 500 KB."); return; }
    try {
      const text = await file.text();
      if (!await createSource({ id: crypto.randomUUID(), name: file.name, text })) { setError("This source could not be saved. Please try again."); return; }
      setRequest((current) => `${current}${current ? "\n\n" : ""}${text}`.slice(0, 10000));
      setError(""); focusComposer();
    } catch { setError("We could not read that file. Please try another text file."); }
  }

  async function applyTemplate(template: Template) {
    if (!account.allow("templates", template.name)) return;
    const brief = createTemplateBrief(template, crypto.randomUUID(), new Date().toISOString());
    if (!await createBrief(brief)) { setError(usePlanDialog.getState().open ? "" : "Your template could not be saved. Please try again."); return; }
    setError("");
    router.push(`/dashboard/briefs/${encodeURIComponent(brief.id)}`);
  }


  return (
    <div className={`${styles.shell} ${sidebarCollapsed ? styles.collapsed : ""} ${isPlanning && !sidebarCollapsed ? styles.planningExpanded : ""}`}>
      <a href="#dashboard-main" className={styles.skipLink}>Skip to dashboard</a>
      <DashboardSidebar briefCount={briefCount} pathname={pathname} collapsed={sidebarCollapsed} workspace={workspace} onToggle={() => { if (isPlanning) setExpandedPlanningPath(sidebarCollapsed ? pathname : null); else setCollapsed(!collapsed); }} onNewBrief={focusComposer} onNavigate={() => setSearch("")} onHelp={() => setModal("help")} />

      <div className={styles.workspace} inert={mobileNavigationOpen}>
        <header className={styles.mobileHeader}>
          <button ref={mobileNavigationButton} type="button" className={styles.iconButton} aria-label="Open navigation" aria-expanded={mobileNavigationOpen} aria-controls="mobile-workspace-navigation" onClick={() => setMobileNavigationOpen(true)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <div className={styles.mobileBrand}><BrandLogo /></div>
          <div className={styles.mobileAccount}><WorkspaceMenu collapsed /></div>
        </header>
        <main id="dashboard-main" className={styles.main}>
          {storageError && <div role="alert" className={styles.error}><p>{storageError}</p></div>}

          {isHome && <section className={styles.hero} aria-labelledby="dashboard-heading">
            <h1 id="dashboard-heading"><span>Hi there<span className={styles.greetingDot}>.</span></span>What do you want to build?</h1>
            <AsyncForm className={styles.composer} onSubmit={createPlan}>
              {(pending) => <>
              <label className={styles.srOnly} htmlFor="dashboard-request">Describe your project</label>
              <textarea id="dashboard-request" ref={composerRef} placeholder="I want a shopping website for handmade clothes..." value={request} onChange={(event) => setRequest(event.target.value)} maxLength={10000} required={!attachments.length} />
              {!!attachments.length && <ul className={styles.composerAttachments} aria-label="Project attachments">{attachments.map((file) => <li key={file.id}><Icon name="attachment" size={16} /><span title={file.name}>{file.name}</span><button type="button" aria-label={`Remove attachment ${file.name}`} disabled={readingAttachments || isSaving} onClick={() => setAttachments((current) => current.filter((entry) => entry.id !== file.id))}><Icon name="close" size={14} /></button></li>)}</ul>}
              <input ref={attachmentRef} type="file" hidden multiple accept={attachmentAccept} aria-label="Attach project files" disabled={readingAttachments || isSaving} onChange={(event) => void attachFiles(event)} />
              <div className={styles.composerToolbar}>
                <div className={styles.composerLeft}><button className={styles.attachButton} type="button" aria-label="Attach files" title="Attach PDF, DOCX, text, image or audio files (1 MB each)" disabled={readingAttachments || isSaving || attachments.length >= 4} onClick={() => { if (account.allow("files")) attachmentRef.current?.click(); }}><Icon name="attachment" size={18} /></button>{readingAttachments && <span role="status">Reading files...</span>}</div>
                <div className={styles.composerRight}><span className={styles.briefMode}><Icon name="brief" size={17} />Brief<Icon name="chevron" size={14} /></span><Button shape="pill" className={styles.createPlanButton} type="submit" aria-busy={pending || account.isPending} disabled={pending || account.isPending || !hydrated || (!request.trim() && !attachments.length) || readingAttachments || isSaving}>{account.isPending ? "Loading…" : pending ? "Creating…" : "Create brief"}<Icon name="arrow" size={17} /></Button></div>
              </div>
              </>}
            </AsyncForm>
            <div className={styles.categoryTabs} role="group" aria-label="Project type">{categories.map((item) => <button key={item} type="button" aria-pressed={category === item} onClick={() => setCategory(item)}><Icon name={item === "Website" ? "globe" : item === "App" ? "grid" : item === "Design" ? "templates" : "brief"} size={19} />{item}</button>)}</div>

            {error && <p className={styles.error} role="alert">{error}</p>}

          </section>}
            <input className={styles.srOnly} type="file" accept=".txt,.md,.csv,text/plain,text/markdown,text/csv" ref={fileRef} onChange={uploadSource} aria-label="Upload a text source" tabIndex={-1} />
          {!isHome && error && <p className={styles.error} role="alert">{error}</p>}

          {!isWorkflows && !isBriefDetail && !isSettingsArea && <section id="brief-library" className={`${styles.library} ${!isHome ? styles.libraryPage : ""} ${!isHome && active === "Briefs" ? styles.briefsPage : ""}`} aria-label={`Your ${active.toLowerCase()}`}>
            <div className={styles.libraryTitle}><LibraryHeading>{active === "Briefs" ? (isHome ? "Recent briefs" : "Briefs") : active === "Sources" ? "Sources" : "Templates"}</LibraryHeading><Pill>{active === "Briefs" ? (briefLibraryLoading ? <BriefCountSkeleton /> : `${briefCount} ${briefCount === 1 ? "brief" : "briefs"}`) : active === "Sources" ? `${workspace.sources.length} sources` : "Made for your next project"}</Pill></div>
            {!isHome && <p className={styles.libraryDescription}>{active === "Briefs" ? "Create, organize, and revisit your project briefs." : active === "Sources" ? "Keep your client requests, notes, and project context in one place." : "Start with a little direction. Make a template your own."}</p>}
            <div className={styles.libraryToolbar}><div className={styles.filters}><div className={styles.searchField}><Icon name="search" size={17} /><input ref={searchRef} type="search" aria-label={`Search ${active.toLowerCase()}`} placeholder={`Search ${active.toLowerCase()}…`} value={search} onChange={(event) => setSearch(event.target.value)} /></div>{active === "Briefs" && <select className={styles.sort} aria-label="Sort briefs" value={sort} onChange={(event) => setSort(event.target.value)}><option value="recent">Last edited</option><option value="oldest">Oldest first</option><option value="name">Name A–Z</option></select>}</div><div className={styles.viewControls}>{active === "Sources" ? <Button className={styles.sourceAction} onClick={() => { if (account.allow("files")) fileRef.current?.click(); }}><Icon name="plus" size={17} />Add source</Button> : <div className={styles.libraryActions}>{active === "Briefs" && <JoinInvitationButton />}<NewBriefButton className={styles.libraryCreateButton} disabled={!hydrated} onClick={newBrief} /></div>}<SegmentedControl label="Library view">{active === "Briefs" && <SegmentedControlItem iconOnly label="Table view" icon="table" active={currentView === "table"} onClick={() => setView("table")} />}<SegmentedControlItem iconOnly label="Grid view" icon="grid" active={currentView === "grid"} onClick={() => setView("grid")} /><SegmentedControlItem iconOnly label="List view" icon="list" active={currentView === "list"} onClick={() => setView("list")} /></SegmentedControl></div></div>

            {briefLibraryLoading ? <BriefSkeleton view={currentView} /> : <DashboardLibrary hasSharedBriefs={showBriefLibrary && guestQuery.isPending} onRename={(id, title) => updateBrief(id, (brief) => ({ ...brief, title, ...(brief.planning?.plan ? { planning: { ...brief.planning, plan: { ...brief.planning.plan, name: title } } } : {}), updatedAt: new Date().toISOString() }))} onDelete={deleteBrief} onNew={newBrief} onMembersChange={(id, members) => updateBrief(id, (brief) => ({ ...brief, members, updatedAt: new Date().toISOString() }))} active={active} briefs={libraryBriefs} sources={workspace.sources} search={search} sort={sort} view={currentView} onSelect={(brief) => router.push(briefHref(brief))} onTemplate={applyTemplate} onSource={(source) => { setRequest(source.text.slice(0, 10000)); focusComposer(); }} onFocusComposer={newBrief} onBrowseTemplates={() => { setSearch(""); router.push("/dashboard/templates"); }} onUpload={() => { if (account.allow("files")) fileRef.current?.click(); }} />}

            {showBriefLibrary && guestQuery.isError && <SharedBriefsError onRetry={() => { void guestQuery.refetch(); }} />}
          </section>}
          {children}
        </main>
      </div>

      {mobileNavigationOpen && <MobileWorkspaceNav onClose={closeMobileNavigation} returnFocusRef={mobileNavigationButton}>
        <DashboardSidebar mobile briefCount={briefCount} pathname={pathname} collapsed={false} workspace={workspace}
          onToggle={closeMobileNavigation}
          onNewBrief={() => { closeMobileNavigation(); focusComposer(); }}
          onNavigate={() => { closeMobileNavigation(); setSearch(""); }}
          onHelp={() => { closeMobileNavigation(); setModal("help"); }} />
      </MobileWorkspaceNav>}

      {isSearch && <DashboardSearch workspace={workspace} onClose={() => router.replace(previousPage.current)} onSelectBrief={(brief) => { router.push(briefHref(brief)); }} onSelectSource={(source) => { setRequest(source.text.slice(0, 10000)); focusComposer(); }} onTemplate={applyTemplate} />}
      {modal === "new-brief" && <NewBriefDialog onClose={() => setModal(null)} onPlan={() => { setModal(null); setRequest(""); setSearch(""); focusComposer(); }} onManual={async (title, category) => {
        const brief: Brief = { id: crypto.randomUUID(), title, category, request: "", questions: [], answers: {}, createdAt: new Date().toISOString() };
        if (!await createBrief(brief)) return false;
        setModal(null); setSearch(""); setError("");
        router.push(`/dashboard/briefs/${encodeURIComponent(brief.id)}`);
        return true;
      }} />}
      {modal === "help" && <Help onClose={() => setModal(null)} />}
      <Suspense fallback={null}><PlanGate /></Suspense>
    </div>
  );
}
