"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";
import { Pill } from "./pill";
import styles from "./pill-dropdown.module.css";

type Option = { value: string; label: string; tone?: "neutral" | "green" | "blue" | "amber" | "purple"; dot?: boolean };

export function PillDropdown({ id, label, menuLabel, value, options, onValueChange, onAddNew, onDeleteOption, canDeleteOption, children }: { id: string; label: string; menuLabel: string; value: string; options: Option[]; onValueChange: (value: string) => Promise<boolean>; onAddNew?: () => void; onDeleteOption?: (value: string) => void; canDeleteOption?: (value: string) => boolean; children: ReactNode }) {
  const menuId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number; width: number } | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [optimisticOption, setOptimisticOption] = useState<Option | null>(null);
  const [retryOption, setRetryOption] = useState<Option | null>(null);
  const [optionAction, setOptionAction] = useState<string | null>(null);
  const open = position !== null;
  const hasAddNew = !!onAddNew;

  async function choose(option: Option) {
    setPosition(null);
    if (pending) return;
    setError("");
    setRetryOption(null);
    if (option.value === value) return;
    setOptimisticOption(option);
    setPending(true);
    restoreFocus();
    try {
      if (!await onValueChange(option.value)) throw new Error("Could not save this change.");
    } catch {
      setError("Could not save.");
      setRetryOption(option);
    } finally {
      setOptimisticOption(null);
      setPending(false);
    }
  }

  function openMenu() {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(240, window.innerWidth - 24);
    const height = Math.min((options.length + (onAddNew ? 1 : 0)) * 44 + 58, 320);
    const top = window.innerHeight - rect.bottom >= height + 8 ? rect.bottom + 6 : Math.max(12, rect.top - height - 6);
    setError("");
    setOptionAction(null);
    setPosition({ top, left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)), width });
  }

  function restoreFocus() { requestAnimationFrame(() => document.getElementById(id)?.focus()); }

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
    function outside(event: PointerEvent) {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) setPosition(null);
    }
    function reposition() {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect || rect.bottom < 0 || rect.top > window.innerHeight) { setPosition(null); return; }
      const width = Math.min(240, window.innerWidth - 24);
      const height = Math.min((options.length + (hasAddNew ? 1 : 0)) * 44 + 58, 320);
      const top = window.innerHeight - rect.bottom >= height + 8 ? rect.bottom + 6 : Math.max(12, rect.top - height - 6);
      setPosition({ top, left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)), width });
    }
    function scrolled(event: Event) { if (!menuRef.current?.contains(event.target as Node)) reposition(); }
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", scrolled, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", scrolled, true);
    };
  }, [open, options.length, hasAddNew]);

  return <span className={styles.root}>
    <button id={id} type="button" ref={triggerRef} className={styles.trigger} aria-label={label} aria-busy={pending} disabled={pending} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined} onClick={() => { if (open) setPosition(null); else openMenu(); }} onKeyDown={(event) => { if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); openMenu(); } }}>
      {optimisticOption ? <Pill tone={optimisticOption.tone} dot={optimisticOption.dot}>{optimisticOption.label}</Pill> : children}<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    </button>
    {position && createPortal(<div id={menuId} role="menu" aria-label={menuLabel} ref={menuRef} className={styles.menu} style={{ top: position.top, left: position.left, width: position.width }} onKeyDown={(event) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setPosition(null); restoreFocus(); return; }
      if (event.key === "Tab") { setPosition(null); return; }
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"], [role="menuitem"]') ?? []).filter((item) => !item.disabled && getComputedStyle(item).visibility !== "hidden");
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    }}><p className={styles.label}>{menuLabel}</p>{options.map((option) => <div key={option.value} className={styles.optionRow} data-actions={!!onDeleteOption || undefined} role="none"><button type="button" disabled={pending} role="menuitemradio" aria-checked={value === option.value} tabIndex={-1} className={styles.option} onClick={() => void choose(option)}><Pill tone={option.tone} dot={option.dot}>{option.label}</Pill>{value === option.value && <svg className={styles.optionCheck} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>}</button>{onDeleteOption && <><button type="button" role="menuitem" tabIndex={-1} disabled={pending} className={styles.optionMore} aria-label={`Actions for ${option.label}`} aria-expanded={optionAction === option.value} onClick={() => setOptionAction(optionAction === option.value ? null : option.value)}><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg></button>{optionAction === option.value && <button type="button" role="menuitem" tabIndex={-1} disabled={pending || canDeleteOption?.(option.value) === false} className={styles.optionDelete} onClick={() => { setPosition(null); onDeleteOption(option.value); }}>Delete {option.label}</button>}</>}</div>)}{onAddNew && <button type="button" role="menuitem" tabIndex={-1} disabled={pending} className={styles.addNew} onClick={() => { setPosition(null); onAddNew(); }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>Add new</button>}</div>, document.body)}
    {error && <span className={styles.saveFailure} role="alert"><span>{error}</span>{retryOption && <button type="button" onClick={() => void choose(retryOption)}>Retry</button>}</span>}
  </span>;
}
