"use client";

import { Children, cloneElement, createContext, isValidElement, useContext, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Table } from "../shared/table";
import styles from "./brief-detail.module.css";
import type { BriefColumnLabels } from "./workspace-types";
import { useWorkspaceUi } from "../../../features/workspaces/ui-store";

const columns = [
  { id: "detail", label: "Detail", width: 320, min: 180 },
  { id: "notes", label: "Notes", width: 240, min: 140 },
  { id: "category", label: "Category", width: 140, min: 120 },
  { id: "status", label: "Status", width: 140, min: 120 },
] as const;
const defaultTotalWidth = columns.reduce((total, column) => total + column.width, 0);
const ColumnResizeContext = createContext<((index: number) => ReactNode) | null>(null);

export function DetailTable({ caption, children, columnLabels = {}, onRenameColumn }: { caption: string; children: ReactNode; columnLabels?: BriefColumnLabels; onRenameColumn?: (column: keyof BriefColumnLabels, label: string) => Promise<boolean> }) {
  const [widths, setWidths] = useState<number[]>(() => columns.map((column) => column.width));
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

  return <Table caption={caption} className={styles.simpleTable} containerClassName={styles.detailTableContainer}>
    <colgroup>{columns.map((column, index) => <col key={column.label} style={{ width: `${widths[index]! / totalWidth * 100}%` }} />)}</colgroup>
    <thead><tr ref={header}>{columns.map((column, index) => <th key={column.id} scope="col">{onRenameColumn ? <ColumnHeading key={columnLabels[column.id] ?? column.label} label={columnLabels[column.id] ?? column.label} name={column.label} onSave={(label) => onRenameColumn(column.id, label)} /> : columnLabels[column.id] ?? column.label}{index < columns.length - 1 && <ResizeHandle axis="column" label={`Resize ${column.label} column`} value={widths[index]!} min={column.min} max={1600} getValue={() => renderedWidths()[index]!} onChange={(width) => resize(index, width)} onReset={() => resize(index, renderedWidths().reduce((sum, width) => sum + width, 0) * column.width / defaultTotalWidth)} />}</th>)}</tr></thead>
    <ColumnResizeContext value={(index) => index < columns.length - 1 ? <ResizeHandle axis="column" pointerOnly label={`Resize ${columns[index]!.label} column`} value={widths[index]!} min={columns[index]!.min} max={1600} getValue={() => renderedWidths()[index]!} onChange={(width) => resize(index, width)} onReset={() => resize(index, renderedWidths().reduce((sum, width) => sum + width, 0) * columns[index]!.width / defaultTotalWidth)} /> : null}>{children}</ColumnResizeContext>
  </Table>;
}

function ColumnHeading({ label, name, onSave }: { label: string; name: string; onSave: (label: string) => Promise<boolean> }) {
  const storageError = useWorkspaceUi((state) => state.error);
  const [draft, setDraft] = useState(label);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function save() {
    const next = draft.trim();
    if (saving || next === label) return;
    if (!next) { setDraft(label); setError(""); return; }
    setSaving(true);
    try {
      if (!await onSave(next)) setError("Could not save column name. Try again.");
    } catch { setError("Could not save column name. Try again."); }
    finally { setSaving(false); }
  }
  return <><input className={styles.columnHeadingInput} aria-label={`Rename ${name} column`} aria-invalid={!!error} aria-busy={saving} value={draft} readOnly={saving} maxLength={80} onChange={(event) => { setDraft(event.target.value); setError(""); }} onBlur={() => void save()} onKeyDown={(event) => {
    if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); }
    if (event.key === "Escape") { event.preventDefault(); setDraft(label); setError(""); }
  }} />{error && <small className={styles.inlineDetailError} role="alert">{storageError || error}</small>}</>;
}

export function DetailTableRow({ label, children }: { label: string; children: ReactNode }) {
  const [height, setHeight] = useState(44);
  const row = useRef<HTMLTableRowElement>(null);
  const columnResizeHandle = useContext(ColumnResizeContext);
  return <tr ref={row} style={{ height, "--detail-row-height": `${height}px` } as CSSProperties}>{Children.map(children, (child, index) => isValidElement<{ children?: ReactNode }>(child) ? cloneElement(child, {}, child.props.children, columnResizeHandle?.(index), <ResizeHandle axis="row" pointerOnly={index > 0} label={`Resize row for ${label}`} value={height} min={44} max={400} getValue={() => row.current?.getBoundingClientRect().height ?? height} onChange={setHeight} onReset={() => setHeight(44)} />) : child)}</tr>;
}

export function ResizeHandle({ axis, label, value, min, max, getValue, onChange, onReset, pointerOnly = false, className }: { axis: "row" | "column"; label: string; value: number; min: number; max: number; getValue: () => number; onChange: (value: number) => void; onReset: () => void; pointerOnly?: boolean; className?: string }) {
  const drag = useRef<{ position: number; value: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const change = (next: number) => onChange(Math.max(min, Math.min(max, next)));
  return <span className={[axis === "row" ? styles.rowResizeHandle : styles.columnResizeHandle, className].filter(Boolean).join(" ")} data-dragging={dragging || undefined} data-resize-axis={axis} role={pointerOnly ? undefined : "separator"} aria-hidden={pointerOnly || undefined} aria-label={pointerOnly ? undefined : label} aria-orientation={pointerOnly ? undefined : axis === "row" ? "horizontal" : "vertical"} aria-valuemin={pointerOnly ? undefined : min} aria-valuemax={pointerOnly ? undefined : max} aria-valuenow={pointerOnly ? undefined : Math.round(value)} tabIndex={pointerOnly ? -1 : 0} title="Drag to resize. Double-click to reset."
    onPointerDown={(event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      drag.current = { position: axis === "row" ? event.clientY : event.clientX, value: getValue() };
      setDragging(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={(event) => {
      if (!drag.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
      change(drag.current.value + (axis === "row" ? event.clientY : event.clientX) - drag.current.position);
    }}
    onPointerUp={(event) => {
      drag.current = null;
      setDragging(false);
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    }}
    onLostPointerCapture={() => { drag.current = null; setDragging(false); }}
    onPointerCancel={() => { drag.current = null; setDragging(false); }}
    onDoubleClick={(event) => { event.preventDefault(); onReset(); }}
    onKeyDown={(event) => {
      if (event.key === "Home") { event.preventDefault(); onReset(); return; }
      const decrease = axis === "row" ? "ArrowUp" : "ArrowLeft";
      const increase = axis === "row" ? "ArrowDown" : "ArrowRight";
      if (event.key !== decrease && event.key !== increase) return;
      event.preventDefault();
      change(getValue() + (event.key === increase ? 1 : -1) * (event.shiftKey ? 32 : 8));
    }}
  />;
}
