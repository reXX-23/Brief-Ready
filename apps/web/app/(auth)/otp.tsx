import OtpScreen from "../components/auth/otp-screen";
import { validAuthorizationId } from "../../features/auth/oauth-return";
import { GuestGate } from "../../features/auth/guest-gate";

export default async function Otp({
  searchParams,
}: {
  searchParams: Promise<{
    email?: string | string[];
    authorization_id?: string | string[];
  }>;
}) {
  const { email, authorization_id } = await searchParams;
  const authorizationId = validAuthorizationId(authorization_id);
  return (
    <GuestGate authorizationId={authorizationId}>
      <OtpScreen
        email={typeof email === "string" ? email : undefined}
        authorizationId={authorizationId}
      />
    </GuestGate>
  );
}
