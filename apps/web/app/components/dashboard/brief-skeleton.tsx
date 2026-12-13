import { Table } from "../shared/table";
import tableStyles from "./brief-table.module.css";
import dashboardStyles from "./dashboard.module.css";
import styles from "./brief-skeleton.module.css";

const columns = ["Brief", "Type", "Details", "Status", "Members", "Last edited", "Actions"];
const rows = ["project", "design", "campaign", "release"];

function Placeholder({ className = "" }: { className?: string }) {
  return <span className={`${styles.shimmer} ${className}`} />;
}

export function BriefCountSkeleton() {
  return <><span className={styles.srOnly}>Loading brief count</span><span aria-hidden="true"><Placeholder className={styles.countLabel} /></span></>;
}

export default function BriefSkeleton({ view = "table" }: { view?: "table" | "grid" | "list" }) {
  return <section className={styles.skeleton} aria-label="Loading briefs">
    <span className={styles.srOnly} role="status" aria-live="polite">Loading briefs</span>
    <div aria-hidden="true">
      {view === "table" ? <Table caption="Loading project briefs" className={tableStyles.table} containerClassName={tableStyles.scroll}>
        <thead><tr>{columns.map((column) => <th key={column} scope="col"><span className={styles.header}><Placeholder className={styles.headerLine} /></span></th>)}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row}>
          <th scope="row"><div className={tableStyles.name}><Placeholder className={styles.icon} /><Placeholder className={styles.name} /></div></th>
          <td><Placeholder className={styles.type} /></td>
          <td><div className={styles.completion}><Placeholder className={styles.count} /><Placeholder className={styles.progress} /></div></td>
          <td><Placeholder className={styles.status} /></td>
          <td><div className={styles.completion}><Placeholder className={styles.avatar} /><Placeholder className={styles.count} /></div></td>
          <td><Placeholder className={styles.date} /></td>
          <td><Placeholder className={styles.action} /></td>
        </tr>)}</tbody>
      </Table> : <div className={`${dashboardStyles.cards} ${view === "list" ? dashboardStyles.listView : ""}`}>
        {rows.slice(0, 3).map((row) => <article key={row} className={dashboardStyles.projectCardFrame}>
          <div className={`${dashboardStyles.briefCard} ${dashboardStyles.projectCard}`}>
            <div className={styles.cardHeader}><Placeholder className={styles.paper} /><Placeholder className={styles.status} /></div>
            <div className={styles.cardBody}><Placeholder className={styles.cardTitle} /><Placeholder className={styles.line} /><Placeholder className={styles.short} /></div>
          </div>
          <div className={dashboardStyles.cardFooter}><Placeholder className={styles.date} /><Placeholder className={styles.avatar} /></div>
        </article>)}
      </div>}
    </div>
  </section>;
}
