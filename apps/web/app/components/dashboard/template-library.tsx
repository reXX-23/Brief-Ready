import Icon from "./icons";
import { Pill } from "../shared/pill";
import type { Template } from "./templates";
import styles from "./dashboard.module.css";

export default function TemplateLibrary({ templates: visible, onSelect, list = false }: { templates: Template[]; onSelect: (template: Template) => void; list?: boolean }) {
  const classes = `${styles.cards} ${list ? styles.listView : ""}`;
  return <div className={classes}>{visible.map((template) => <button type="button" key={template.name} className={`${styles.briefCard} ${styles.projectCard}`} onClick={() => onSelect(template)}>
    <span className={styles.cardHeader}>
      <span className={styles.cardIdentity}><span className={styles.cardIcon}><Icon name="templates" size={20} /></span></span>
      <Pill tone="blue">{template.category}</Pill>
    </span>
    <span className={styles.cardBody}><strong>{template.name}</strong></span>
    <span className={`${styles.cardMeta} ${styles.cardAction}`}>Customize template<Icon name="arrow" size={16} /></span>
  </button>)}</div>;
}
