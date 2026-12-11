"use client";

import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useSaveSetupStep } from "../../../features/setup/hooks";
import { profileDraft } from "../../../features/setup/types";
import { LoginButton } from "../shared";
import SetupStep from "./setup-step";
import { useSetup } from "./setup-state";
import styles from "./setup.module.css";
import { ROLES } from "./role-options";
import RolePills from "./role-pills";

export default function RoleScreen() {
  const { data, update } = useSetup();
  const save = useSaveSetupStep();
  const router = useRouter();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending || !ROLES.some((option) => option.label === data.role)) return;
    save.mutate({ role: data.role }, {
      onSuccess: (profile) => { update(profileDraft(profile)); router.push("/setup/workspace"); },
    });
  }

  return <SetupStep title="What’s your role?" backHref="/setup/dob" busy={save.isPending}>
    <form className={styles.form} onSubmit={submit} aria-busy={save.isPending}>
      <RolePills value={data.role} disabled={save.isPending}
        onChange={(role) => { update({ role }); save.reset(); }} />
      {save.isError && <p className={styles.error} role="alert">{save.error.message}</p>}
      <LoginButton type="submit" disabled={!data.role || save.isPending}>{save.isPending ? "Saving…" : "Continue"}</LoginButton>
    </form>
  </SetupStep>;
}
