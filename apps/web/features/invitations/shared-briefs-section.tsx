"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuthUser } from "../auth/hooks";
import { invitationApi, type GuestBrief } from "./api";
import { Button } from "../../app/components/shared/button";
import type { Brief } from "../../app/components/dashboard/workspace-types";
import styles from "./invitations.module.css";

export function useGuestBriefs(enabled: boolean) {
  const { data: user } = useAuthUser();
  return useQuery({ queryKey: ["shared-briefs", user?.id, "guest-list"], enabled: enabled && !!user,
    queryFn: invitationApi.guestBriefs, retry: false, staleTime: 30_000 });
}

export function sharedCatalogBrief(brief: GuestBrief): Brief {
  return { id: brief.id, title: brief.title, category: brief.category, createdAt: brief.createdAt,
    updatedAt: brief.updatedAt, request: "", questions: [], answers: {}, sharedAccess: brief.role,
    sharedDetails: { total: brief.detailCount ?? null, completed: brief.answeredCount ?? 0 } };
}

export function SharedBriefsError({ onRetry }: { onRetry: () => void }) {
  return <div className={styles.result}><p role="alert">Shared briefs could not be loaded. Your workspace briefs are still available.</p><Button variant="secondary" onClick={onRetry}>Retry shared briefs</Button></div>;
}
