import WelcomeScreen from "../components/auth/welcome-screen";
import { GuestGate } from "../../features/auth/guest-gate";

export default function Welcome() {
  return (
    <GuestGate>
      <WelcomeScreen />
    </GuestGate>
  );
}
