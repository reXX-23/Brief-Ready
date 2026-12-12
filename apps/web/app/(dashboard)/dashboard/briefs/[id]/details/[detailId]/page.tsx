import type { Metadata } from "next";
import BriefDetailPage from "../../../../../../components/dashboard/brief-detail-page";

export const metadata: Metadata = { title: "Detail | BriefReady" };

export default async function Page({ params }: { params: Promise<{ id: string; detailId: string }> }) {
  const { id, detailId } = await params;
  return <BriefDetailPage briefId={id} detailId={detailId} mode="edit" />;
}
