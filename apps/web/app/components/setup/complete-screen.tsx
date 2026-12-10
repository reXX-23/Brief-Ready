"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import ProfileSetupLoader from "./profile-setup-loader";
import { useSetup } from "./setup-state";

export default function CompleteScreen() {
  const { data } = useSetup();
  const router = useRouter();
  const complete = !!(data.name && data.dob && data.role && data.workspace);

  useEffect(() => {
    if (!complete) {
      router.replace("/setup/name");
      return;
    }

    // The current setup flow is local; transition to the existing home destination.
    const timeout = window.setTimeout(() => router.replace("/"), 3000);
    return () => window.clearTimeout(timeout);
  }, [complete, router]);

  return complete ? <ProfileSetupLoader /> : null;
}
