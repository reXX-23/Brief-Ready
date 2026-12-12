import type { Metadata } from "next";
import ConsentScreen from "../../../features/oauth/consent-screen";
import { validAuthorizationId } from "../../../features/auth/oauth-return";

export const metadata: Metadata = {
  title: "Authorize an app — BriefReady",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function ConsentPage({ searchParams }: {
  searchParams: Promise<{ authorization_id?: string | string[] }>;
}) {
  return <ConsentScreen authorizationId={validAuthorizationId((await searchParams).authorization_id)} />;
}
