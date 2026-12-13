"use client";

import { Children, cloneElement, isValidElement, useRef, useState, type CSSProperties, type ReactNode } from "react";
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
import { ResizeHandle } from "./detail-table";

const dateFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const columns = [
  { label: "Brief", width: 290, min: 180 },
  { label: "Type", width: 110, min: 90 },
  { label: "Details", width: 100, min: 80 },
  { label: "Status", width: 140, min: 115 },
  { label: "Members", width: 110, min: 90 },
  { label: "Last edited", width: 140, min: 110 },
  { label: "Actions", width: 110, min: 100 },
];
const defaultTotalWidth = columns.reduce((total, column) => total + column.width, 0);

export default function BriefTable({ briefs, onMembersChange, onRename, onDelete, onNew }: { briefs: Brief[]; onMembersChange: (id: string, members: string[]) => Promise<boolean> } & BriefActionHandlers) {
  const [widths, setWidths] = useState(() => columns.map((column) => column.width));
  const header = useRef<HTMLTableRowElement>(null);
  const totalWidth = widths.reduce((total, width) => total + width, 0);
  function renderedWidths() {
    return header.current ? Array.from(header.current.cells, (cell) => cell.getBoundingClientRect().width) : widths;
  }
  function resize(index: number, width: number) {
    const current = renderedWidths();
    const pairWidth = current[index]! + current[index + 1]!;
    const next = Math.max(columns[index]!.min, Math.min(pairWidth - columns[index + 1]!.min, width));
    setWidths(current.map((value, position) => position === index ? next : position === index + 1 ? pairWidth - next : value));
  }
  function columnHandle(index: number, pointerOnly = false) {
    const column = columns[index]!;
    if (index === columns.length - 1) return null;
    return <ResizeHandle axis="column" className={styles.columnHandle} pointerOnly={pointerOnly}
      label={`Resize ${column.label} column`} value={widths[index]!} min={column.min} max={1600}
      getValue={() => renderedWidths()[index]!} onChange={(width) => resize(index, width)}
      onReset={() => resize(index, renderedWidths().reduce((sum, width) => sum + width, 0) * column.width / defaultTotalWidth)} />;
  }
  return <><Table caption="Project briefs, detail completion, status, and last update" className={styles.table} containerClassName={styles.scroll}>
    <colgroup>{columns.map((column, index) => <col key={column.label} style={{ width: `${widths[index]! / totalWidth * 100}%` }} />)}</colgroup>
    <thead><tr ref={header}>{columns.map((column, index) => <th key={column.label} scope="col">{column.label}{columnHandle(index)}</th>)}</tr></thead>
    <tbody>{briefs.map((brief) => {
      const date = new Date(brief.updatedAt ?? brief.createdAt);
      const validDate = !Number.isNaN(date.getTime());
      const href = briefHref(brief);
      const count = brief.sharedDetails?.completed ?? answeredCount(brief);
      const total = brief.sharedAccess ? brief.sharedDetails?.total ?? null : getBriefQuestions(brief).length;
      const complete = total !== null && total > 0 && count === total;
      return <BriefTableRow key={brief.id} label={brief.title} columnHandle={columnHandle}>
        <th scope="row"><Link className={styles.name} href={href} aria-label={`Open ${brief.title}`}><span className={styles.icon}><Icon name="brief" size={19} /></span><span>{brief.title || "Untitled brief"}</span>{brief.sharedAccess && <Pill tone="blue">Shared</Pill>}</Link></th>
        <td data-label="Type"><Pill tone="blue">{brief.category}</Pill></td>
        <td data-label="Details">{total === null ? <span>View details</span> : <span className={styles.completion} title={`${count} of ${total} details completed`}><span>{count}/{total}</span><progress value={count} max={total || 1} aria-label={`${brief.title}: details completed`} /></span>}</td>
        <td data-label="Status"><Pill tone={complete ? "green" : count > 0 ? "blue" : "neutral"} dot>{complete ? "Ready" : count > 0 ? "In progress" : "Draft"}</Pill></td>
        <td data-label="Members"><BriefPeople compact brief={brief} onContributorsChange={brief.sharedAccess ? undefined : (members) => onMembersChange(brief.id, members)} /></td>
        <td data-label="Last edited" className={styles.dateCell}>{validDate ? <time dateTime={date.toISOString()}>{dateFormatter.format(date)}</time> : "Unknown"}</td>
        <td data-label="Actions"><BriefActions brief={brief} onRename={onRename} onDelete={onDelete} onNew={onNew} /></td>
      </BriefTableRow>;
    })}</tbody>
  </Table></>;
}

function BriefTableRow({ label, children, columnHandle }: { label: string; children: ReactNode; columnHandle: (index: number, pointerOnly: boolean) => ReactNode }) {
  const [height, setHeight] = useState(52);
  const row = useRef<HTMLTableRowElement>(null);
  return <tr ref={row} style={{ "--brief-row-height": `${height}px` } as CSSProperties}>{Children.map(children, (child, index) => isValidElement<{ children?: ReactNode }>(child)
    ? cloneElement(child, {}, child.props.children, columnHandle(index, true),
      <ResizeHandle axis="row" className={styles.rowHandle} pointerOnly={index > 0} label={`Resize row for ${label}`}
        value={height} min={52} max={400} getValue={() => row.current?.getBoundingClientRect().height ?? height}
        onChange={setHeight} onReset={() => setHeight(52)} />)
    : child)}</tr>;
}
