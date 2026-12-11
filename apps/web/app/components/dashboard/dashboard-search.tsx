"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Icon from "./icons";
import type { IconName } from "./icons";
import { templates } from "./templates";
import type { Template } from "./templates";
import type { Brief, Source } from "./workspace-store";
import styles from "./dashboard.module.css";

type SearchProps = {
  workspace: { briefs: Brief[]; sources: Source[] };
  onClose: () => void;
  onSelectBrief: (brief: Brief) => void;
  onSelectSource: (source: Source) => void;
  onTemplate: (template: Template) => void;
  onSettings: () => void;
};

const pages: { label: string; href: string; icon: IconName }[] = [
  { label: "Home", href: "/dashboard", icon: "home" },
  { label: "Briefs", href: "/dashboard/briefs", icon: "brief" },
  { label: "Sources", href: "/dashboard/sources", icon: "attachment" },
  { label: "Templates", href: "/dashboard/templates", icon: "templates" },
  { label: "Workflows", href: "/dashboard/workflows", icon: "lock" },
];

export default function DashboardSearch({ workspace, onClose, onSelectBrief, onSelectSource, onTemplate, onSettings }: SearchProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const matchingPages = pages.filter((page) => page.label.toLowerCase().includes(term));
  const briefs = term ? workspace.briefs.filter((brief) => `${brief.title} ${brief.request} ${brief.category}`.toLowerCase().includes(term)).slice(0, 8) : [];
  const sources = term ? workspace.sources.filter((source) => `${source.name} ${source.text}`.toLowerCase().includes(term)).slice(0, 8) : [];
  const matchingTemplates = term ? templates.filter((template) => `${template.name} ${template.category}`.toLowerCase().includes(term)) : [];
  const showSettings = "workspace settings".includes(term);
  const resultCount = matchingPages.length + briefs.length + sources.length + matchingTemplates.length + Number(showSettings);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    inputRef.current?.focus();
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={dialogRef} className={`${styles.dialog} ${styles.searchDialog}`} aria-label="Search your workspace" onCancel={(event) => { event.preventDefault(); onClose(); }} onKeyDown={(event) => {
      if (!["ArrowDown", "ArrowUp", "Enter"].includes(event.key)) return;
      const results = Array.from(resultsRef.current?.querySelectorAll<HTMLElement>("a, button") ?? []);
      if (!results.length) return;
      const fromInput = event.target instanceof HTMLInputElement;
      if (event.key === "Enter") {
        if (fromInput) { event.preventDefault(); results[0]?.click(); }
        return;
      }
      const current = results.indexOf(event.target as HTMLElement);
      if (!fromInput && current < 0) return;
      event.preventDefault();
      const next = fromInput ? (event.key === "ArrowDown" ? 0 : results.length - 1) : (current + (event.key === "ArrowDown" ? 1 : -1) + results.length) % results.length;
      results[next]?.focus();
    }}>
      <div className={styles.globalSearchField}>
        <Icon name="search" size={21} />
        <label htmlFor="workspace-search" className={styles.srOnly}>Search your workspace</label>
        <input ref={inputRef} id="workspace-search" type="search" placeholder="Search briefs, sources, templates, settings..." value={query} onChange={(event) => setQuery(event.target.value)} autoComplete="off" />
        {query && <button type="button" className={styles.searchClear} onClick={() => { setQuery(""); inputRef.current?.focus(); }} aria-label="Clear search">Clear</button>}
        <button type="button" className={styles.iconButton} aria-label="Close search" onClick={onClose}><Icon name="close" size={19} /></button>
      </div>
      <div className={styles.searchResults} ref={resultsRef}>
        <span className={styles.srOnly} role="status">{resultCount} results</span>
        {matchingPages.length > 0 && <section aria-label="Pages"><h2>Pages</h2>{matchingPages.map((page) => <Link key={page.href} href={page.href} className={styles.searchResult}><Icon name={page.icon} size={20} /><span><strong>{page.label}</strong>{page.href === "/dashboard/workflows" && <small>Coming soon</small>}</span><Icon name="arrow" size={16} /></Link>)}</section>}
        {briefs.length > 0 && <section aria-label="Briefs"><h2>Briefs</h2>{briefs.map((brief) => <button type="button" key={brief.id} className={styles.searchResult} onClick={() => onSelectBrief(brief)}><Icon name="brief" size={20} /><span><strong>{brief.title}</strong><small>{brief.category} brief</small></span><Icon name="arrow" size={16} /></button>)}</section>}
        {sources.length > 0 && <section aria-label="Sources"><h2>Sources</h2>{sources.map((source) => <button type="button" key={source.id} className={styles.searchResult} onClick={() => onSelectSource(source)}><Icon name="attachment" size={20} /><span><strong>{source.name}</strong><small>Use in a brief</small></span><Icon name="arrow" size={16} /></button>)}</section>}
        {matchingTemplates.length > 0 && <section aria-label="Templates"><h2>Templates</h2>{matchingTemplates.map((template) => <button type="button" key={template.name} className={styles.searchResult} onClick={() => onTemplate(template)}><Icon name="templates" size={20} /><span><strong>{template.name}</strong><small>{template.category} template</small></span><Icon name="arrow" size={16} /></button>)}</section>}
        {showSettings && <section aria-label="Workspace"><h2>Workspace</h2><button type="button" className={styles.searchResult} onClick={onSettings}><Icon name="settings" size={20} /><span><strong>Workspace settings</strong><small>Name and preferences</small></span><Icon name="arrow" size={16} /></button></section>}
        {resultCount === 0 && <div className={styles.noSearchResults}><Icon name="search" size={28} /><h2>No results found</h2><p>Try a different project name or search for a page.</p></div>}
      </div>
      <div className={styles.searchHint}><span>Search across your workspace</span><span><kbd>Esc</kbd> to close</span></div>
    </dialog>
  );
}
