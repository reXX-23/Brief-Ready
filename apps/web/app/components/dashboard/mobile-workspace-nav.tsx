"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import styles from "./dashboard.module.css";

export default function MobileWorkspaceNav({ children, onClose, returnFocusRef }: { children: ReactNode; onClose: () => void; returnFocusRef: RefObject<HTMLButtonElement | null> }) {
  const drawer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousFocus = returnFocusRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    drawer.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const desktop = window.matchMedia("(min-width: 761px)");
    function closeOnDesktop() { if (desktop.matches) onClose(); }
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      document.body.style.overflow = previousOverflow;
      desktop.removeEventListener("change", closeOnDesktop);
      queueMicrotask(() => { if (previousFocus?.isConnected) previousFocus.focus(); });
    };
  }, [onClose, returnFocusRef]);

  return <>
    <button className={styles.mobileBackdrop} tabIndex={-1} aria-label="Close navigation backdrop" onClick={onClose} />
    <div ref={drawer} id="mobile-workspace-navigation" className={styles.mobileDrawer} role="dialog" aria-modal="true" aria-label="Workspace navigation" onKeyDown={(event) => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); }
      if (event.key !== "Tab") return;
      const items = Array.from(drawer.current?.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),input:not(:disabled),[tabindex="0"]') ?? []).filter(item => item.checkVisibility());
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }}>{children}</div>
  </>;
}
