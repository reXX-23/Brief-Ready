import Hero from "../components/hero";
import Navbar from "../components/navbar";
import Footer from "../components/footer";
import styles from "./page.module.css";
import { GuestGate } from "../../features/auth/guest-gate";

export default function LandingPage() {
  return (
    <GuestGate><div className={styles.page}>
      <a className={styles.skipLink} href="#main-content">Skip to content</a>
      <Navbar />
      <main id="main-content" className={styles.content} tabIndex={-1}>
        <Hero />
      </main>
      <Footer />
    </div></GuestGate>
  );
}
