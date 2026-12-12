import EmailLoginScreen from "../components/auth/email-login-screen";
import { validAuthorizationId } from "../../features/auth/oauth-return";
import { GuestGate } from "../../features/auth/guest-gate";

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ authorization_id?: string | string[] }>;
}) {
  const params = await searchParams;
  const authorizationId = validAuthorizationId(params.authorization_id);
  return (
    <GuestGate authorizationId={authorizationId}>
      <EmailLoginScreen authorizationId={authorizationId} />
    </GuestGate>
  );
}
