import { WorkspaceLink as Link } from "../../../features/workspaces/navigation";
import { Pill } from "../shared/pill";
import { BriefAttachmentPreview } from "./brief-attachments";
import { getBriefQuestions } from "./brief-fields";
import { detailStatus, detailTone } from "./brief-detail-options";
import Icon from "./icons";
import type { Brief } from "./workspace-store";
import styles from "./brief-preview.module.css";

const dateFormatter = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export default function BriefPreview({ brief }: { brief: Brief }) {
  const questions = getBriefQuestions(brief);
  const answers = brief.answers ?? {};
  const hasContent = (id: string) => !!answers[id]?.trim() || !!questions.find((question) => question.id === id)?.attachments?.length;
  const summary = questions.filter((question) => ["goal", "audience"].includes(question.id) && hasContent(question.id));
  const overview = questions.find((question) => question.id === "overview");
  const introduced = new Set([...(overview && hasContent(overview.id) ? [overview.id] : []), ...summary.map((question) => question.id)]);
  const details = questions.filter((question) => hasContent(question.id) && !introduced.has(question.id));
  const sections = [...new Set(details.map((question) => question.section))];
  const date = new Date(brief.updatedAt ?? brief.createdAt);
  const editHref = `/dashboard/briefs/${encodeURIComponent(brief.id)}`;
  return <div className={styles.layout}>
    <aside className={styles.contents}><span className={styles.contentsLabel}>IN THIS BRIEF</span><nav aria-label="Brief sections"><a href="#brief-overview"><Icon name="brief" size={16} />Overview</a>{sections.map((section, index) => <a key={section} href={`#brief-section-${index}`}><Icon name="table" size={16} />{section}</a>)}</nav><Link href={editHref} className={styles.editLink}><Icon name="compose" size={15} />Edit this brief</Link></aside>
    <article className={styles.document} aria-label="Brief preview">
      <header id="brief-overview" className={styles.hero}><div className={styles.documentLabel}><span>PROJECT BRIEF</span><Pill tone="blue">{brief.category}</Pill></div><h2>Project overview</h2><p>{answers.overview?.trim() || brief.request || brief.title}</p>{!Number.isNaN(date.getTime()) && <span className={styles.updated}>Updated {dateFormatter.format(date)}</span>}<BriefAttachmentPreview files={overview?.attachments ?? []} /></header>
      {summary.length > 0 && <div className={styles.summary}>{summary.map((question) => <section key={question.id}><Pill tone={question.id === "goal" ? "green" : "blue"}>{question.label}</Pill>{answers[question.id]?.trim() && <p>{answers[question.id]}</p>}<BriefAttachmentPreview files={question.attachments ?? []} /></section>)}</div>}
      {brief.request.trim() && answers.overview?.trim() && brief.request.trim() !== answers.overview.trim() && <section className={styles.background}><h3>Project background</h3><p>{brief.request}</p></section>}
      {sections.map((section, index) => <section key={section} id={`#brief-section-${index}`.slice(1)} className={styles.section}><div className={styles.sectionHeading}><span className={styles.sectionNumber}>{String(index + 1).padStart(2, "0")}</span><h2>{section}</h2></div>{details.filter((question) => question.section === section).map((question) => <div className={styles.detail} key={question.id}><div className={styles.detailHeading}><h3>{question.label}</h3><Pill tone={detailStatus(question, answers[question.id] ?? "").tone} dot>{detailStatus(question, answers[question.id] ?? "").label}</Pill></div><Pill tone={detailTone(question)}>{question.pillLabel || question.section}</Pill>{answers[question.id]?.trim() && <p>{answers[question.id]}</p>}<BriefAttachmentPreview files={question.attachments ?? []} /></div>)}</section>)}
      <footer className={styles.footer}><span>BriefReady · Project brief</span><Link href={editHref}>Edit details<Icon name="arrow" size={15} /></Link></footer>
    </article>
  </div>;
}
