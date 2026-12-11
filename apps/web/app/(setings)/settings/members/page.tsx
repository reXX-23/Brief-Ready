import type { Metadata } from "next";
import SettingsPage from "../../../../features/settings/settings-page";

export const metadata: Metadata = { title: "Members settings | BriefReady" };

export default function Page() {
  return <SettingsPage section="members" />;
}
