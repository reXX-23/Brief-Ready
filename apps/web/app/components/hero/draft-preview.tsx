import styles from "./hero.module.css";

export default function DraftPreview({ draft, onChange }: { draft: string; onChange: (value: string) => void }) {
  return (
        <section className={styles.draft} aria-label="Your project brief draft" aria-live="polite">
          <p className={styles.eyebrow}>Your starting brief</p>
          <h2>Understand first. Build second.</h2>
          <label htmlFor="brief-draft">Project request · editable</label>
          <textarea id="brief-draft" value={draft} onChange={(event) => onChange(event.target.value)} />
          <h3>Decisions to confirm with your client</h3>
          <ul><li>What are the specific deliverables and success criteria?</li><li>What is the budget and expected delivery date?</li><li>Which references show the desired look and experience?</li><li>Who provides content, access and final approval?</li></ul>
          <p className={styles.draftNote}>Use these starting questions to confirm scope before work begins.</p>
        </section>
  );
}
