import styles from "./hero.module.css";

export default function HeroIntro() {
  return (
      <header className={styles.intro}>
        <h1>Every project needs a clear brief</h1>
        <p className={styles.description}>
          Turn unclear project requests into clear, actionable briefs before work begins.
          Get everyone aligned — and make sure it stays that way.
        </p>
      </header>
  );
}
