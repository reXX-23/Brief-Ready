import type { CSSProperties } from "react";
import detail from "./brief-detail.module.css";
import preview from "./brief-preview.module.css";
import styles from "./brief-page-skeleton.module.css";

function Block({ width = "100%", height = 14 }: { width?: CSSProperties["width"]; height?: number }) {
  return <span className={styles.block} style={{ width, height }} />;
}

function Lines() {
  return <div className={styles.lines}><Block /><Block width="92%" /><Block width="72%" /></div>;
}

export default function BriefPageSkeleton({ view = "details" }: { view?: "details" | "editor" | "preview" }) {
  const label = view === "editor" ? "Loading detail" : view === "preview" ? "Loading brief preview" : "Loading brief details";
  return <section aria-label={label} aria-busy="true">
    <span className={styles.srOnly} role="status">{label}</span>
    <div aria-hidden="true">
      {view === "editor" ? <div className={detail.detailDocument}>
        <div className={detail.documentBreadcrumb}><Block width={160} /><Block width={80} /><Block width={120} /></div>
        <div className={detail.editorForm}>
          <div className={detail.editorFooter}><div className={styles.toolbar}><Block width={120} /><div className={styles.row}><Block width={80} height={44} /><Block width={140} height={44} /></div></div></div>
          <div className={detail.editorBody}>
            <div className={detail.documentPills}><Block width={100} height={32} /><Block width={90} height={32} /></div>
            <Block width="65%" height={58} />
            <div className={detail.editorMetadata}>{["group", "status"].map((field) => <div className={styles.lines} key={field}><Block width={60} /><Block height={46} />{field === "group" && <Block width="75%" height={13} />}</div>)}</div>
            <div className={`${detail.documentNotes} ${styles.notes}`}><Block width={60} /><Lines /></div>
            <div className={styles.toolbar}><Block width={110} /><Block width={120} height={38} /></div>
            <Block width={180} height={20} />
          </div>
        </div>
      </div> : <div className={detail.page}>
        <div className={detail.topBar}><Block width={120} height={28} /><Block width={150} height={36} /></div>
        <header className={detail.header}><div className={styles.heading}><div className={styles.row}><Block width="65%" height={50} /><Block width={110} height={28} /></div><Block width="90%" height={22} /></div></header>
        <div className={detail.detailNavigation}><Block width={220} height={44} />{view === "details" && <Block width="min(440px, 100%)" height={44} />}</div>
        {view === "preview" ? <div className={preview.layout}>
          <aside className={preview.contents}><div className={styles.lines}><Block width={80} />{[1, 2, 3].map((row) => <Block key={row} width="80%" height={20} />)}</div></aside>
          <article className={preview.document}><header className={preview.hero}><Block width={180} height={12} /><div className={styles.previewTitle}><Block width="75%" height={56} /></div><Block width="60%" /></header>{[1, 2].map((section) => <section className={preview.section} key={section}><Block width="40%" height={24} /><div className={styles.previewText}><Lines /></div></section>)}</article>
        </div> : <>
          <div className={detail.documentMeta}><Block width={90} height={28} /><Block width={65} height={28} /></div>
          <div className={detail.saveMessage} />
          <div className={detail.scopeOverview}>
            <div className={detail.groupHeading}><Block width={150} height={24} /></div>
            <div className={styles.lines}><Block width="80%" height={20} /><Block width="70%" height={18} /></div>
            <div className={`${detail.scopeCards} ${styles.scopeCards}`}>{[1, 2, 3, 4].map((card) => <div className={detail.scopeCard} key={card}><Block width={100} height={28} /><Block width="60%" height={22} /><Lines /><Block width={85} height={14} /></div>)}</div>
          </div>
          <div className={styles.toolbar}><Block width={180} height={32} /><Block width={100} height={32} /></div>
          {[1, 2].map((group) => <div className={styles.group} key={group}>
            <Block width={140} height={28} />
            <div className={`${detail.detailTableContainer} ${styles.tableScroll}`}><table className={`${detail.simpleTable} ${styles.table}`}>
              <colgroup><col style={{ width: "38.1%" }} /><col style={{ width: "28.5%" }} /><col style={{ width: "16.7%" }} /><col style={{ width: "16.7%" }} /></colgroup>
              <thead><tr>{[1, 2, 3, 4].map((column) => <th key={column}><Block width={64} height={16} /></th>)}</tr></thead>
              <tbody>{[1, 2, 3, 4].map((row) => <tr key={row}>{[1, 2, 3, 4].map((column) => <td key={column}><div className={styles.cell}><Block width={column > 2 ? 80 : row % 2 ? "75%" : "55%"} height={column > 2 ? 28 : 14} /></div></td>)}</tr>)}</tbody>
            </table></div>
          </div>)}
        </>}
      </div>}
    </div>
  </section>;
}
