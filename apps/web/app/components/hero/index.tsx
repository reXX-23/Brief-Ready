"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import RequestComposer from "./request-composer";
import { Button } from "../shared";
import styles from "./hero.module.css";

const CATEGORIES = ["Website", "App", "Design", "Campaign"] as const;

function BriefIcon({ category }: { category: (typeof CATEGORIES)[number] }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {category === "Website" && <><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M3 9h18m-12 4-2 2 2 2m6-4 2 2-2 2M6.5 6.5h.01m3 0h.01" /></>}
      {category === "App" && <><rect x="6" y="2.5" width="12" height="19" rx="3" /><path d="M10 6h4m-3 12h2" /></>}
      {category === "Design" && <><path d="m15 4 5 5M4 20l4.5-1 12-12a2.1 2.1 0 0 0-5-3l-12 12Z" /><path d="m4 16 4 4M5 5v4M3 7h4" /></>}
      {category === "Campaign" && <><path d="M4 10v6h5l10 4V5L9 10Zm5 6 2 5H7l-2-5M22 10v5" /></>}
    </svg>
  );
}

export default function Hero() {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("Website");
  const [request, setRequest] = useState("");
  const requestInputRef = useRef<HTMLTextAreaElement>(null);

  function useTemplate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const template = new FormData(event.currentTarget).get("template");
    if (typeof template === "string" && template.trim()) {
      setRequest(template.trim());
      requestInputRef.current?.focus();
    }
  }

  return (
    <div className={styles.hero}>
      <header className={styles.intro}>
        <h1>Every project needs a clear brief</h1>
        <p className={styles.description}>
          Turn unclear project requests into clear, actionable briefs before work begins.
          Get everyone aligned — and make sure it stays that way.
        </p>
      </header>

      <RequestComposer request={request} onRequestChange={setRequest} category={category} inputRef={requestInputRef} />

      <nav id="brief-types" className={styles.categories} aria-label="Project type">
        {CATEGORIES.map((c) => (
            <button
              type="button"
              key={c}
              id={`brief-${c.toLowerCase()}`}
              className={styles.category}
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
            >
              <BriefIcon category={c} />
              {c} brief
            </button>
        ))}
      </nav>
      <details id="custom-templates" className={styles.templates}>
        <summary className={styles.category}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="3" /><path d="M8 8h8m-8 4h8m-8 4h4" /></svg>
          Custom templates
          <span className={styles.templatePlus} aria-hidden="true">+</span>
        </summary>
        <form className={styles.templateForm} onSubmit={useTemplate}>
          <label htmlFor="custom-template">Start with your own brief template</label>
          <p>Add the sections and questions you use for your projects.</p>
          <textarea id="custom-template" name="template" required maxLength={10000} placeholder={"Project overview:\nGoals and audience:\nDeliverables:\nBudget and timeline:"} />
          <Button type="submit" variant="secondary">Use template</Button>
        </form>
      </details>
    </div>
  );
}
