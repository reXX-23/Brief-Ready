import { CATEGORIES } from "./brief-types";
import type { BriefCategory } from "./brief-types";
import BriefIcon from "./brief-icon";
import styles from "./hero.module.css";

export default function BriefTypePills({ category, onChange }: { category: BriefCategory; onChange: (category: BriefCategory) => void }) {
  return (
      <nav id="brief-types" className={styles.categories} aria-label="Project type">
        {CATEGORIES.map((c) => (
            <button
              type="button"
              key={c}
              id={`brief-${c.toLowerCase()}`}
              className={styles.category}
              aria-pressed={category === c}
              onClick={() => onChange(c)}
            >
              <BriefIcon category={c} />
              {c} brief
            </button>
        ))}
      </nav>
  );
}
