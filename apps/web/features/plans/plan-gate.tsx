"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useAuthUser } from "../auth/hooks";
import { plansApi } from "./api";
import { accountPlanKey, useAccountPlan } from "./hooks";
import PlanDialog from "./plan-dialog";
import { usePlanDialog } from "./store";
import { Button } from "../../app/components/shared/button";
import styles from "./plan-dialog.module.css";

export function PlanGate() {
  const { data: user } = useAuthUser();
  const account = useAccountPlan();
  const client = useQueryClient();
  const params = useSearchParams();
  const dialog = usePlanDialog();
  const [intro, setIntro] = useState(false);
  const previousUser = useRef(user?.id);
  const key = accountPlanKey(user?.id ?? "");
  const acknowledge = useMutation({ mutationFn: plansApi.intro, retry: false,
    onSuccess: (data) => { client.setQueryData(key, data); setIntro(false); dialog.close(); } });
  const bonus = useMutation({ mutationFn: plansApi.bonus, retry: false,
    onSuccess: (data) => { client.setQueryData(key, data); dialog.close(); } });
  useEffect(() => { void client.invalidateQueries({ queryKey: accountPlanKey(user?.id ?? "") }); }, [client, user?.id, dialog.revision]);
  useEffect(() => {
    if (previousUser.current !== user?.id) { dialog.close(); setIntro(false); previousUser.current = user?.id; }
  }, [user?.id, dialog.close]);
  useEffect(() => {
    if (account.data && !account.data.introSeen && params.get("welcome") !== "1") {
      setIntro(true); dialog.show();
    }
  }, [account.data?.introSeen, params, dialog.show]);
  if (!user || !dialog.open || params.get("welcome") === "1") return null;
  return <PlanDialog account={account.data} feature={dialog.feature} intro={intro}
    reason={account.error ? undefined : dialog.reason}
    error={acknowledge.error?.message || bonus.error?.message || account.error?.message}
    busy={acknowledge.isPending || bonus.isPending}
    onBonus={() => bonus.mutate()} onClose={() => {
      if (acknowledge.isPending || bonus.isPending) return;
      if (intro) acknowledge.mutate(); else { acknowledge.reset(); bonus.reset(); dialog.close(); }
    }} />;
}

export function PreviewAccess({ children }: { children: ReactNode }) {
  const account = useAccountPlan();
  const allowed = account.data?.preview === true;
  useEffect(() => {
    if (!account.isPending && !allowed) usePlanDialog.getState().show("preview", account.error?.message);
  }, [account.isPending, allowed, account.error?.message]);
  if (account.isPending) return <p role="status">Checking your plan…</p>;
  if (!allowed) return <section className={styles.lockedFeature}><h2>Preview is unavailable on Free</h2><p>You can keep creating and editing briefs for free.</p><Button shape="pill" onClick={() => usePlanDialog.getState().show("preview")}>View plans</Button></section>;
  return children;
}
