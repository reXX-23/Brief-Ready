"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, type ComponentProps } from "react";
import { useWorkspaceUi } from "./ui-store";

/** Keep workspace identity in normal Next navigation rather than mutating history. */
function workspaceHref(href: string, id: string | null) {
  if (!id || !/^\/(dashboard|settings)(?:[/?#]|$)/.test(href)) return href;
  const url = new URL(href, "http://workspace.local");
  if (!url.searchParams.has("workspace")) url.searchParams.set("workspace", id);
  return `${url.pathname}${url.search}${url.hash}`;
}

export function WorkspaceLink({ href, ...props }: ComponentProps<typeof Link>) {
  const id = useWorkspaceUi((state) => state.activeId);
  return <Link {...props} href={typeof href === "string" ? workspaceHref(href, id) : href} />;
}

export function useWorkspaceRouter() {
  const router = useRouter();
  const id = useWorkspaceUi((state) => state.activeId);
  return useMemo(() => ({
    ...router,
    push: (href: string, options?: Parameters<typeof router.push>[1]) => router.push(workspaceHref(href, id), options),
    replace: (href: string, options?: Parameters<typeof router.replace>[1]) => router.replace(workspaceHref(href, id), options),
  }), [id, router]);
}
