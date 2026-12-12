import { useSetup } from "@repo/core";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { PROFILE_SETUP_DURATION, ProfileSetupLoader } from "@/components/setup/ProfileSetupLoader";
import { useWorkspace } from "@/store/workspace-store";

export default function CompleteScreen() {
  const { data } = useSetup();
  const { completeOnboarding } = useWorkspace();
  const router = useRouter();
  const complete = !!(data.name && data.dob && data.role && data.workspace);

  useEffect(() => {
    if (!complete) {
      router.replace("/(setup)/name");
      return;
    }

    const timeout = setTimeout(() => {
      completeOnboarding(data);
      router.replace("/(dashboard)");
    }, PROFILE_SETUP_DURATION);

    return () => clearTimeout(timeout);
  }, [complete, completeOnboarding, data, router]);

  return complete ? <ProfileSetupLoader /> : null;
}
