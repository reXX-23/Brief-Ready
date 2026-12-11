"use client";

import { useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import ProfileSetupLoader from "./profile-setup-loader";
import { useSetup } from "./setup-state";

export default function CompleteScreen() {
  const { data } = useSetup();
  const router = useRouter();
  const complete = !!(data.name && data.dob && data.role && data.workspace);
  const openDashboard = useCallback(() => router.replace("/dashboard?welcome=1"), [router]);

  useEffect(() => {
    if (!complete) {
      router.replace("/setup/name");
    }
  }, [complete, router]);

  return complete ? <ProfileSetupLoader onComplete={openDashboard} /> : null;
}
