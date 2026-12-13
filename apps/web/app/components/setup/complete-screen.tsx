"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import ProfileSetupLoader from "./profile-setup-loader";
import { useSetupProfile } from "../../../features/setup/hooks";

export default function CompleteScreen() {
  const { data: profile } = useSetupProfile();
  const router = useRouter();
  const openPlans = useCallback(() => router.replace("/setup/plans"), [router]);
  return profile ? <ProfileSetupLoader name={profile.name} onComplete={openPlans} /> : null;
}
