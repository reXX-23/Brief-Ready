import { Pill } from "../shared/pill";
import Icon from "./icons";
import type { BriefQuestion } from "./workspace-store";
import styles from "./brief-detail.module.css";

const summaryFields = [
  { id: "goal", label: "Project goal", tone: "green" },
  { id: "audience", label: "Audience", tone: "blue" },
  { id: "deliverables", label: "In scope", tone: "purple" },
  { id: "constraints", label: "Boundaries", tone: "amber" },
] as const;

export default function BriefScopeOverview({ questions, answers, onOpen, readOnly = false }: { questions: BriefQuestion[]; answers: Record<string, string>; onOpen: (question: BriefQuestion) => void; readOnly?: boolean }) {
  const fields = summaryFields.flatMap((field) => {
    const question = questions.find((item) => item.id === field.id);
    return question ? [{ ...field, question }] : [];
  });
  if (!fields.length) return null;
  return <section className={styles.scopeOverview} aria-labelledby="scope-heading"><div className={styles.groupHeading}><Icon name="workflow" size={20} /><h2 id="scope-heading">Project scope</h2></div><p className={styles.scopeExplanation}>{answers.overview?.trim() || "Outline the project goal, the people it serves, and what the first release includes."}</p><p className={styles.scopeHelp}>Scope keeps the work focused: define the deliverables and the boundaries. Open a card to view its details.</p><div className={styles.scopeCards}>{fields.map((field) => <button type="button" key={field.id} className={styles.scopeCard} onClick={() => onOpen(field.question)} aria-label={`${readOnly ? "View" : "Edit"} ${field.label} summary`}><Pill tone={field.question.tone ?? field.tone}>{field.label}</Pill><h3>{field.question.label}</h3><p>{answers[field.id]?.trim() || (readOnly ? "No details yet" : "Add your project details")}</p><span className={styles.scopeCardAction}>{readOnly ? "View details" : "Edit details"}<Icon name="arrow" size={15} /></span></button>)}</div></section>;
}
