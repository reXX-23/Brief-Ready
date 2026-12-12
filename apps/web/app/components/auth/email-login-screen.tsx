import EmailAuthForm from "./email-auth-form";

export default function EmailLoginScreen({ authorizationId }: { authorizationId?: string }) {
  return <EmailAuthForm authorizationId={authorizationId} />;
}
