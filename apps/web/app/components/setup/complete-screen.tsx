"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import ProfileSetupLoader from "./profile-setup-loader";
import { useSetupProfile } from "../../../features/setup/hooks";

export default function CompleteScreen() {
  const { data: profile } = useSetupProfile();
  const router = useRouter();
  const openDashboard = useCallback(() => router.replace("/dashboard?welcome=1"), [router]);
  return profile?.completed_at ? <ProfileSetupLoader onComplete={openDashboard} /> : null;
}
