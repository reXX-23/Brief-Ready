import type { Metadata } from "next";
import WelcomeDialog from "../../components/dashboard/welcome-dialog";

export const metadata: Metadata = { title: "Dashboard | BriefReady" };

export default async function Page({ searchParams }: {
  searchParams: Promise<{ welcome?: string | string[] }>;
}) {
  const { welcome } = await searchParams;
  return welcome === "1" ? <WelcomeDialog /> : null;
}
