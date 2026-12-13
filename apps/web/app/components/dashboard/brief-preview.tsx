"use client";

import { useId } from "react";
import { PreviewAccess } from "../../../features/plans/plan-gate";
import { BriefAttachmentPreview } from "./brief-attachments";
import { getBriefQuestions } from "./brief-fields";
import { detailStatus } from "./brief-detail-options";
import { Pill } from "../shared/pill";
import type { Brief } from "./workspace-store";
import styles from "./brief-preview.module.css";

const dateFormatter = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export default function BriefPreview({ brief }: { brief: Brief }) {
  return <PreviewAccess><PreviewDocument brief={brief} /></PreviewAccess>;
}

function PreviewDocument({ brief }: { brief: Brief }) {
  const prefix = useId();
  const answers = brief.answers ?? {};
  const questions = getBriefQuestions(brief).filter((question) => answers[question.id]?.trim() || question.attachments?.length || question.links?.length);
  const sections = [...new Set(questions.map((question) => question.section))];
  const date = new Date(brief.updatedAt ?? brief.createdAt);
  const sectionId = (index: number) => `${prefix}-section-${index}`;

  return <div className={styles.layout}>
    <aside className={styles.contents}>
      <span className={styles.contentsLabel}>On this page</span>
      <nav aria-label="Brief sections">
        <a href={`#${prefix}-overview`}><span>00</span>Overview</a>
        {sections.map((section, index) => <a key={section} href={`#${sectionId(index)}`}><span>{String(index + 1).padStart(2, "0")}</span>{section}</a>)}
      </nav>
      <p className={styles.contentsNote}>A shared foundation<br />for what comes next.</p>
    </aside>
    <article className={styles.document} aria-label="Brief preview">
      <header id={`${prefix}-overview`} className={styles.hero}>
        <div className={styles.documentLabel}><span>BriefReady / Project brief</span><span>{brief.category}</span></div>
        <h2>{brief.title || "Untitled brief"}</h2>
        <div className={styles.documentInfo}>
          <span>{sections.length} {sections.length === 1 ? "section" : "sections"} <span aria-hidden="true">/</span> {questions.length} {questions.length === 1 ? "detail" : "details"}</span>
          {!Number.isNaN(date.getTime()) && <span>Updated <time dateTime={date.toISOString()}>{dateFormatter.format(date)}</time></span>}
        </div>
        {!brief.planning && brief.request.trim() && <div className={styles.introduction}><h3>At a glance</h3><p>{brief.request}</p></div>}
      </header>
      {sections.map((section, index) => <section key={section} id={sectionId(index)} className={styles.section}>
        <div className={styles.sectionHeading}><span className={styles.sectionNumber}>{String(index + 1).padStart(2, "0")}</span><h2>{section}</h2></div>
        <div>{questions.filter((question) => question.section === section).map((question, entryIndex) => <section className={styles.detail} key={question.id}>
          <span className={styles.entryNumber} aria-hidden="true">{String(entryIndex + 1).padStart(2, "0")}</span>
          <div className={styles.entryBody}>
            <h3>{question.label}</h3>
            <Pill tone={detailStatus(question, answers[question.id] ?? "").tone} dot>{detailStatus(question, answers[question.id] ?? "").label}</Pill>
            {answers[question.id]?.trim() && <p>{answers[question.id]}</p>}
            {(question.priority || question.milestone) && <dl className={styles.properties}>{question.priority && <div><dt>Priority</dt><dd>{question.priority}</dd></div>}{question.milestone && <div><dt>Milestone</dt><dd>{question.milestone}</dd></div>}</dl>}
            {!!question.links?.length && <div className={styles.references}><h4>References</h4>{question.links.map((link, linkIndex) => <a key={`${link}-${linkIndex}`} href={link} target="_blank" rel="noreferrer">{link}<span aria-hidden="true"> &#8599;</span></a>)}</div>}
            <BriefAttachmentPreview files={question.attachments ?? []} />
          </div>
        </section>)}</div>
      </section>)}
      {!questions.length && <p className={styles.empty}>Your brief starts here. Add details in the editor to build out this document.</p>}
      <footer className={styles.footer}><span>BriefReady</span><span>Clarity before creation.</span></footer>
    </article>
  </div>;
}
