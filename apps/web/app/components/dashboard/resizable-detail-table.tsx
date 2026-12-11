"use client";

import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Table } from "../shared/table";
import styles from "./brief-detail.module.css";

const columns = [
  { label: "Detail", width: 320, min: 180 },
  { label: "Notes", width: 240, min: 140 },
  { label: "Category", width: 140, min: 120 },
  { label: "Status", width: 140, min: 120 },
];
const maxWidth = 1600;

export function ResizableDetailTable({ caption, children }: { caption: string; children: ReactNode }) {
  const [widths, setWidths] = useState(() => columns.map((column) => column.width));
  const header = useRef<HTMLTableRowElement>(null);
  const drag = useRef<{ index: number; startX: number; widths: number[] } | null>(null);

  function renderedWidths() {
    return header.current ? Array.from(header.current.cells, (cell) => cell.getBoundingClientRect().width) : widths;
  }

  function resize(index: number, width: number, base = renderedWidths()) {
    // Transfer space to the neighboring column, keeping the table edge fixed.
    const pairWidth = base[index]! + base[index + 1]!;
    const nextWidth = Math.max(columns[index]!.min, Math.min(maxWidth, pairWidth - columns[index + 1]!.min, width));
    setWidths(base.map((current, position) => position === index ? nextWidth : position === index + 1 ? pairWidth - nextWidth : current));
  }

  function startResize(event: PointerEvent<HTMLSpanElement>, index: number) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { index, startX: event.clientX, widths: renderedWidths() };
  }

  const totalWidth = widths.reduce((total, width) => total + width, 0);

  return <Table caption={caption} className={styles.simpleTable} containerClassName={styles.detailTableContainer}>
    <colgroup>{widths.map((width, index) => <col key={columns[index]!.label} style={{ width: `${width / totalWidth * 100}%` }} />)}</colgroup>
    <thead><tr ref={header}>{columns.map((column, index) => <th key={column.label} scope="col">{column.label}{index < columns.length - 1 && <span
      className={styles.columnResizeHandle}
      role="separator"
      aria-label={`Resize ${column.label} column`}
      aria-orientation="vertical"
      aria-valuemin={column.min}
      aria-valuemax={maxWidth}
      aria-valuenow={widths[index]}
      tabIndex={0}
      title="Drag to resize. Use arrow keys to adjust or double-click to reset."
      onPointerDown={(event) => startResize(event, index)}
      onPointerMove={(event) => {
        const current = drag.current;
        if (current && event.currentTarget.hasPointerCapture(event.pointerId)) resize(current.index, current.widths[current.index]! + event.clientX - current.startX, current.widths);
      }}
      onPointerUp={(event) => {
        drag.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onPointerCancel={() => { drag.current = null; }}
      onLostPointerCapture={() => { drag.current = null; }}
      onDoubleClick={() => resize(index, column.width)}
      onKeyDown={(event) => {
        if (!["ArrowLeft", "ArrowRight", "Home"].includes(event.key)) return;
        event.preventDefault();
        const current = renderedWidths();
        const step = event.shiftKey ? 40 : 10;
        resize(index, event.key === "Home" ? column.width : current[index]! + (event.key === "ArrowRight" ? step : -step), current);
      }}
    />}</th>)}</tr></thead>
    {children}
  </Table>;
}
