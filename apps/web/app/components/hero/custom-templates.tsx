import type { FormEvent } from "react";
import { Button } from "../shared";
import styles from "./hero.module.css";

export default function CustomTemplates({ onApply }: { onApply: (template: string) => void }) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const template = new FormData(event.currentTarget).get("template");
    if (typeof template === "string" && template.trim()) onApply(template.trim());
  }

  return (
      <details id="custom-templates" className={styles.templates}>
        <summary className={styles.category}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="3" /><path d="M8 8h8m-8 4h8m-8 4h4" /></svg>
          Custom templates
          <span className={styles.templatePlus} aria-hidden="true">+</span>
        </summary>
        <form className={styles.templateForm} onSubmit={handleSubmit}>
          <label htmlFor="custom-template">Start with your own brief template</label>
          <p>Add the sections and questions you use for your projects.</p>
          <textarea id="custom-template" name="template" required maxLength={10000} placeholder={"Project overview:\nGoals and audience:\nDeliverables:\nBudget and timeline:"} />
          <Button type="submit" variant="secondary">Use template</Button>
        </form>
      </details>
  );
}
