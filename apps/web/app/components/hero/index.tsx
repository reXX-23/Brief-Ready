import RequestComposer from "./request-composer";
import styles from "./hero.module.css";

export default function Hero() {
  return (
    <div className={styles.hero}>
      <header className={styles.intro}>
        <h1>Less guessing. More clarity.</h1>
        <p className={styles.description}>Turn unclear project requests into clear, actionable briefs before work begins.</p>
      </header>
      <RequestComposer />
    </div>
  );
}
