import EmailLoginScreen from "../components/auth/email-login-screen";
import { validAuthorizationId } from "../../features/auth/oauth-return";

export default async function Login({ searchParams }: {
  searchParams: Promise<{ authorization_id?: string | string[] }>;
}) {
  const params = await searchParams;
  return <EmailLoginScreen authorizationId={validAuthorizationId(params.authorization_id)} />;
}
