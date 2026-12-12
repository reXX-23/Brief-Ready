"use client";

import { useRef, useState, type ComponentProps, type FormEvent, type ReactNode } from "react";

/** Await remote saves and prevent duplicate submissions without changing form layout. */
export function AsyncForm({ onSubmit, children, showPendingStatus = false, ...props }: Omit<ComponentProps<"form">, "onSubmit" | "children"> & { onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>; children?: ReactNode | ((pending: boolean) => ReactNode); showPendingStatus?: boolean }) {
  const lock = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return <form {...props} aria-busy={pending} inert={pending || undefined} onSubmit={async (event) => {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true; setPending(true); setError("");
    try { await onSubmit(event); }
    catch { setError("Your changes could not be saved. Please try again."); }
    finally { lock.current = false; setPending(false); }
  }}>{typeof children === "function" ? children(pending) : children}{pending && showPendingStatus && <p role="status">Saving…</p>}{error && <p role="alert">{error}</p>}</form>;
}
