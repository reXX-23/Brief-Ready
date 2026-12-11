import localFont from "next/font/local";
import styles from "./hero.module.css";

const tiktokSans = localFont({
  src: "../../fonts/static/TikTokSans-Regular.ttf",
  weight: "400",
  style: "normal",
  variable: "--font-tiktok-sans",
  display: "swap",
});

export default function HeroIntro() {
  return (
    <header className={`${styles.intro} ${tiktokSans.variable}`}>
      <h1>Every project needs a clear brief</h1>
      <p className={styles.description}>
        Turn unclear project requests into clear, actionable briefs before work begins.
        Get everyone aligned — and make sure it stays that way.
      </p>
    </header>
  );
}
