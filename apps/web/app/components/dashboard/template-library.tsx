import Icon from "./icons";
import { Pill } from "../shared/pill";
import type { Template } from "./templates";
import styles from "./dashboard.module.css";
import { useAccountPlan } from "../../../features/plans/hooks";

export default function TemplateLibrary({ templates: visible, onSelect, list = false }: { templates: Template[]; onSelect: (template: Template) => void; list?: boolean }) {
  const account = useAccountPlan();
  const classes = `${styles.cards} ${list ? styles.listView : ""}`;
  return <div className={classes}>{visible.map((template) => <button type="button" key={template.name} disabled={account.isPending} className={`${styles.briefCard} ${styles.projectCard}`} onClick={() => { if (account.allow("templates", template.name)) onSelect(template); }}>
    <span className={styles.cardHeader}>
      <span className={styles.cardIdentity}><span className={styles.cardIcon}><Icon name="templates" size={20} /></span></span>
      <Pill tone="blue">{template.category}</Pill>{account.data?.plan === "free" && template.name !== account.data.freeTemplate && <Icon name="lock" size={16} />}
    </span>
    <span className={styles.cardBody}><strong>{template.name}</strong></span>
    <span className={`${styles.cardMeta} ${styles.cardAction}`}>Customize template<Icon name="arrow" size={16} /></span>
  </button>)}</div>;
}
