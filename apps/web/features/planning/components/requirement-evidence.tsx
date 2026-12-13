import type { BriefQuestion } from "../../../app/components/dashboard/workspace-types";
import styles from "./brief-review.module.css";

export function RequirementEvidence({ question }: { question: BriefQuestion }) {
  if (!question.sourceQuote && !question.confirmedByUser && !["missing", "unclear"].includes(question.status ?? "")) return null;
  return <div className={styles.evidence}>
    {question.status === "confirmed" && question.confirmedByUser && <strong>Confirmed by user</strong>}
    {question.sourceQuote ? <><span>{question.evidenceSource === "client_answer" ? "Client answer" : "Original request"}</span><blockquote>{question.sourceQuote}</blockquote></> : <span>{question.status === "missing" ? "Not stated in the request." : question.confirmedByUser ? "Added during review." : "No verified source quote. Needs review."}</span>}
  </div>;
}
