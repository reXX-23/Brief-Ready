"use client";

import { WorkspaceLink as Link } from "../../../features/workspaces/navigation";
import BriefPeople from "../../../features/invitations/brief-people";
import BriefActions from "./brief-actions";
import type { BriefActionHandlers } from "./brief-actions";
import Icon from "./icons";
import { Pill } from "../shared/pill";
import { Table } from "../shared/table";
import { answeredCount, getBriefQuestions, briefHref } from "./brief-fields";
import type { Brief } from "./workspace-store";
import styles from "./brief-table.module.css";

const dateFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export default function BriefTable({ briefs, onMembersChange, onRename, onDelete, onNew }: { briefs: Brief[]; onMembersChange: (id: string, members: string[]) => Promise<boolean> } & BriefActionHandlers) {
  return <><Table caption="Project briefs, detail completion, status, and last update" className={styles.table} containerClassName={styles.scroll}>
    <thead><tr><th scope="col">Brief</th><th scope="col">Type</th><th scope="col">Details</th><th scope="col">Status</th><th scope="col">Members</th><th scope="col">Last edited</th><th scope="col">Actions</th></tr></thead>
    <tbody>{briefs.map((brief) => {
      const date = new Date(brief.updatedAt ?? brief.createdAt);
      const validDate = !Number.isNaN(date.getTime());
      const href = briefHref(brief);
      const count = brief.sharedDetails?.completed ?? answeredCount(brief);
      const total = brief.sharedAccess ? brief.sharedDetails?.total ?? null : getBriefQuestions(brief).length;
      const complete = total !== null && total > 0 && count === total;
      return <tr key={brief.id}><th scope="row"><Link className={styles.name} href={href} aria-label={`Open ${brief.title}`}><span className={styles.icon}><Icon name="brief" size={19} /></span><span>{brief.title || "Untitled brief"}</span>{brief.sharedAccess && <Pill tone="blue">Shared</Pill>}</Link></th><td><Pill tone="blue">{brief.category}</Pill></td><td>{total === null ? <span>View details</span> : <span className={styles.completion} title={`${count} of ${total} details completed`}><span>{count}/{total}</span><progress value={count} max={total || 1} aria-label={`${brief.title}: details completed`} /></span>}</td><td><Pill tone={complete ? "green" : count > 0 ? "blue" : "neutral"} dot>{complete ? "Ready" : count > 0 ? "In progress" : "Draft"}</Pill></td><td><BriefPeople compact brief={brief} onContributorsChange={brief.sharedAccess ? undefined : (members) => onMembersChange(brief.id, members)} />{brief.sharedAccess && <Pill>{brief.sharedAccess === "viewer" ? "Viewer" : "Editor"}</Pill>}</td><td className={styles.dateCell}>{validDate ? <time dateTime={date.toISOString()}>{dateFormatter.format(date)}</time> : "Unknown"}</td><td>{brief.sharedAccess ? <Link href={href}>View brief</Link> : <BriefActions brief={brief} onRename={onRename} onDelete={onDelete} onNew={onNew} />}</td></tr>;
    })}</tbody>
  </Table></>;
}
