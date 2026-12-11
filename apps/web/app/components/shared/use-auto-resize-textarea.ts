"use client";

import { useLayoutEffect } from "react";
import type { RefObject } from "react";

export function useAutoResizeTextarea(ref: RefObject<HTMLTextAreaElement | null>, value: string, enabled = true) {
  useLayoutEffect(() => {
    const textarea = ref.current;
    if (!textarea || !enabled) return;
    function resize() {
      if (!textarea) return;
      const style = window.getComputedStyle(textarea);
      const minimum = Number.parseFloat(style.minHeight) || 0;
      const maximum = Number.parseFloat(style.maxHeight) || Number.POSITIVE_INFINITY;
      const borders = (Number.parseFloat(style.borderTopWidth) || 0) + (Number.parseFloat(style.borderBottomWidth) || 0);
      textarea.style.height = "auto";
      const desired = textarea.scrollHeight + borders;
      textarea.style.height = `${Math.max(minimum, Math.min(desired, maximum))}px`;
      textarea.style.overflowY = desired > maximum ? "auto" : "hidden";
    }
    resize();
    let width = textarea.clientWidth;
    const observer = new ResizeObserver(() => {
      if (textarea.clientWidth !== width) { width = textarea.clientWidth; resize(); }
    });
    observer.observe(textarea);
    return () => observer.disconnect();
  }, [ref, value, enabled]);
}
