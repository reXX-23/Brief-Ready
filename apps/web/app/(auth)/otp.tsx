import OtpScreen from "../components/auth/otp-screen";

export default async function Otp({ searchParams }: { searchParams: Promise<{ email?: string | string[] }> }) {
  const { email } = await searchParams;
  return <OtpScreen email={typeof email === "string" ? email : undefined} />;
}
