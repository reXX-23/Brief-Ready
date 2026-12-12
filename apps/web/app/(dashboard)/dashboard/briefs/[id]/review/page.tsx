import type { Metadata } from "next";
import WebReviewClient from "../../../../../../features/mcp/editor/web-review-client";

export const metadata: Metadata = { title: "Review brief | BriefReady" };
export default async function ReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <WebReviewClient briefId={(await params).id} />;
}
