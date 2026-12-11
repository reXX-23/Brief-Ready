"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import Icon from "./icons";
import type { IconName } from "./icons";
import styles from "./action-dropdown.module.css";

function menuPosition(bounds: DOMRect, count: number, workspace = false) {
  const height = count * 40 + (workspace ? 116 : 12);
  const width = Math.min(workspace ? 300 : 190, window.innerWidth - 16);
  const placement = window.innerHeight - bounds.bottom >= height + 8
    ? { top: bounds.bottom + 6 }
    : { bottom: window.innerHeight - bounds.top + 6 };
  return { ...placement, left: Math.max(8, Math.min(workspace ? bounds.left : bounds.right - width, window.innerWidth - width - 8)) };
}

type Action = { label: string; icon: IconName; onSelect: () => void };
export function ActionDropdown({ label = "Modify", menuLabel, options, className, variant = "default", menuHeader }: { label?: ReactNode; menuLabel: string; options: Action[]; className?: string; variant?: "default" | "workspace"; menuHeader?: ReactNode }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const [position, setPosition] = useState<{ top?: number; bottom?: number; left: number } | null>(null);
  const open = position !== null;
  function show() {
    const bounds = trigger.current?.getBoundingClientRect();
    if (!bounds) return;
    setPosition(menuPosition(bounds, options.length, variant === "workspace"));
  }
  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
    function outside(event: PointerEvent) { if (!menu.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) setPosition(null); }
    function reposition() {
      const bounds = trigger.current?.getBoundingClientRect();
      if (!bounds || bounds.bottom < 0 || bounds.top > window.innerHeight || bounds.right < 0 || bounds.left > window.innerWidth) { setPosition(null); return; }
      setPosition(menuPosition(bounds, options.length, variant === "workspace"));
    }
    function scroll(event: Event) { if (!menu.current?.contains(event.target as Node)) reposition(); }
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", scroll, true);
    return () => { document.removeEventListener("pointerdown", outside); window.removeEventListener("resize", reposition); window.removeEventListener("scroll", scroll, true); };
  }, [open, options.length, variant]);
  return <div className={[styles.root, variant === "workspace" && styles.workspace, className].filter(Boolean).join(" ")}>
    <button ref={trigger} type="button" className={styles.trigger} aria-label={menuLabel} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined} onClick={() => { if (open) setPosition(null); else show(); }} onKeyDown={(event) => { if (["ArrowDown", "ArrowUp"].includes(event.key)) { event.preventDefault(); show(); } }}>{label}<Icon name="chevron" size={13} /></button>
    {position && createPortal(<div ref={menu} id={menuId} role="menu" aria-label={menuLabel} className={`${styles.menu} ${variant === "workspace" ? styles.workspaceMenu : ""}`} style={position} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget) && event.relatedTarget !== trigger.current) setPosition(null); }} onKeyDown={(event) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setPosition(null); trigger.current?.focus(); return; }
      if (event.key === "Tab") { setPosition(null); trigger.current?.focus(); return; }
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const items = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    }}>{menuHeader && <div className={styles.menuHeader}>{menuHeader}</div>}{options.map((option) => <button key={option.label} type="button" role="menuitem" tabIndex={-1} onClick={() => { setPosition(null); option.onSelect(); }}><Icon name={option.icon} size={15} />{option.label}</button>)}</div>, document.body)}
  </div>;
}
