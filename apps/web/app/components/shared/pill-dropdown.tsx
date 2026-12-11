"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";
import { Pill } from "./pill";
import styles from "./pill-dropdown.module.css";

type Option = { value: string; label: string; tone?: "neutral" | "green" | "blue" | "amber" | "purple"; dot?: boolean };

export function PillDropdown({ id, label, menuLabel, value, options, onValueChange, children }: { id: string; label: string; menuLabel: string; value: string; options: Option[]; onValueChange: (value: string) => Promise<boolean>; children: ReactNode }) {
  const menuId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number; width: number } | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const open = position !== null;

  function openMenu() {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(240, window.innerWidth - 24);
    const height = Math.min(options.length * 44 + 58, 320);
    const top = window.innerHeight - rect.bottom >= height + 8 ? rect.bottom + 6 : Math.max(12, rect.top - height - 6);
    setError("");
    setPosition({ top, left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)), width });
  }

  function restoreFocus() { requestAnimationFrame(() => document.getElementById(id)?.focus()); }

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
    function outside(event: PointerEvent) {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) setPosition(null);
    }
    function reposition() { setPosition(null); }
    function scrolled(event: Event) { if (event.target !== menuRef.current) setPosition(null); }
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", scrolled, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", scrolled, true);
    };
  }, [open]);

  return <span className={styles.root}>
    <button id={id} type="button" ref={triggerRef} className={styles.trigger} aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined} onClick={() => { if (open) setPosition(null); else openMenu(); }} onKeyDown={(event) => { if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); openMenu(); } }}>
      {children}<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    </button>
    {position && createPortal(<div id={menuId} role="menu" aria-label={menuLabel} ref={menuRef} className={styles.menu} style={{ top: position.top, left: position.left, width: position.width }} onKeyDown={(event) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setPosition(null); restoreFocus(); return; }
      if (event.key === "Tab") { setPosition(null); return; }
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? []);
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    }}><p className={styles.label}>{menuLabel}</p>{options.map((option) => <button key={option.value} type="button" disabled={pending} role="menuitemradio" aria-checked={value === option.value} tabIndex={-1} className={styles.option} onClick={async () => {
      setPending(true);
      let saved: boolean;
      try { saved = await onValueChange(option.value); }
      catch { setError("This change could not be saved. Try again."); return; }
      finally { setPending(false); }
      if (!saved) { setError("This change could not be saved. Try again."); return; }
      setPosition(null); restoreFocus();
    }}><Pill tone={option.tone} dot={option.dot}>{option.label}</Pill>{value === option.value && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>}</button>)}{error && <p className={styles.error} role="alert">{error}</p>}</div>, document.body)}
  </span>;
}
