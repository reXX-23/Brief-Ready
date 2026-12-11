import type { Metadata } from "next";
import BriefDetailPage from "../../../../../components/dashboard/brief-detail-page";

export const metadata: Metadata = { title: "Brief preview | BriefReady" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BriefDetailPage briefId={id} mode="preview" />;
}
