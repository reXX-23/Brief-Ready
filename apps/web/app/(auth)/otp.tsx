import OtpScreen from "../components/auth/otp-screen";
import { validAuthorizationId } from "../../features/auth/oauth-return";

export default async function Otp({ searchParams }: { searchParams: Promise<{ email?: string | string[]; authorization_id?: string | string[] }> }) {
  const { email, authorization_id } = await searchParams;
  return <OtpScreen email={typeof email === "string" ? email : undefined} authorizationId={validAuthorizationId(authorization_id)} />;
}
