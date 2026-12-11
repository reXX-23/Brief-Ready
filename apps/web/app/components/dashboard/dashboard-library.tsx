import Icon from "./icons";
import TemplateLibrary from "./template-library";
import { answeredCount, getBriefQuestions } from "./brief-fields";
import { Pill } from "../shared/pill";
import BriefTable from "./brief-table";
import BriefActions from "./brief-actions";
import BriefPeople from "../../../features/invitations/brief-people";
import type { BriefActionHandlers } from "./brief-actions";
import NewBriefButton from "./new-brief-button";
import type { Brief, Source } from "./workspace-store";
import styles from "./dashboard.module.css";

import { templates } from "./templates";
import type { Template } from "./templates";
const dateFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function EmptyState({ title, description, action, onAction }: { title: string; description: string; action?: string; onAction?: () => void }) {
  return <div className={styles.emptyState}>
    <div className={styles.emptyIllustration} aria-hidden="true"><span /><Icon name="brief" size={27} /><span /></div>
    <h3>{title}</h3><p>{description}</p>
    {action && <button type="button" onClick={onAction}>{action}<Icon name="plus" size={14} /></button>}
  </div>;
}

type LibraryProps = BriefActionHandlers & {
  hasSharedBriefs?: boolean;
  active: string;
  briefs: Brief[];
  sources: Source[];
  search: string;
  sort: string;
  view: string;
  onSelect: (brief: Brief) => void;
  onMembersChange: (id: string, members: string[]) => Promise<boolean>;
  onTemplate: (template: Template) => void;
  onSource: (source: Source) => void;
  onFocusComposer: () => void;
  onBrowseTemplates: () => void;
  onUpload: () => void;
};

export default function DashboardLibrary(props: LibraryProps) {
  const classes = `${styles.cards} ${props.view === "list" ? styles.listView : ""}`;
  const query = props.search.trim().toLowerCase();

  if (props.active === "Templates") {
    const visible = templates.filter((template) => `${template.name} ${template.category}`.toLowerCase().includes(query));
    if (!visible.length) return <EmptyState title="No templates found" description="Try a different name or brief type." />;
    return <TemplateLibrary templates={visible} onSelect={props.onTemplate} list={props.view === "list"} />;
  }

  if (props.active === "Sources") {
    if (!props.sources.length) return <EmptyState title="A little context goes a long way" description="Add a text file with client notes or project details." action="Add your first source" onAction={props.onUpload} />;
    const visible = props.sources.filter((source) => source.name.toLowerCase().includes(query));
    if (!visible.length) return <EmptyState title="No sources found" description="Try a different file name." />;
    return <div className={classes}>{visible.map((source) => <button key={source.id} type="button" className={`${styles.briefCard} ${styles.projectCard}`} onClick={() => props.onSource(source)}>
      <span className={styles.cardHeader}><span className={styles.cardIdentity}><span className={styles.cardIcon}><Icon name="attachment" size={20} /></span></span></span>
      <span className={styles.cardBody}><strong>{source.name}</strong></span>
      <span className={`${styles.cardMeta} ${styles.cardAction}`}>Use in a brief<Icon name="arrow" size={16} /></span>
    </button>)}</div>;
  }

  return <BriefLibrary {...props} classes={classes} query={query} />;
}

function BriefLibrary({ briefs, hasSharedBriefs, sort, query, classes, view, onSelect, onMembersChange, onRename, onDelete, onNew, onFocusComposer, onBrowseTemplates }: LibraryProps & { classes: string; query: string }) {
  const visible = briefs.filter((brief) => `${brief.title} ${brief.request} ${brief.category}`.toLowerCase().includes(query)).sort((a, b) => {
    if (sort === "name") return a.title.localeCompare(b.title);
    if (sort === "oldest") return a.createdAt.localeCompare(b.createdAt);
    return (b.updatedAt ?? b.createdAt).localeCompare(a.updatedAt ?? a.createdAt);
  });
  if (!visible.length && hasSharedBriefs) return null;
  if (!visible.length && query) return <EmptyState title="No briefs found" description="Try another search, or start a new brief above." />;
  if (!visible.length) return <div className={styles.briefsEmpty}>
    <span className={styles.briefsEmptyIcon} aria-hidden="true"><Icon name="brief" size={32} /></span>
    <h3>Create your first brief</h3>
    <p>Give your next project a clear beginning.<br />Start with an idea or choose a template.</p>
    <div className={styles.emptyActions}><NewBriefButton label="Create brief" onClick={onFocusComposer} /><button type="button" className={styles.browseTemplates} onClick={onBrowseTemplates}>Browse templates<Icon name="arrow" size={16} /></button></div>
  </div>;

  if (view === "table") return <BriefTable onRename={onRename} onDelete={onDelete} onNew={onNew} briefs={visible} onMembersChange={onMembersChange} />;

  return <div className={classes}>{visible.map((brief) => {
    const count = brief.sharedDetails?.completed ?? answeredCount(brief);
    const total = brief.sharedAccess ? brief.sharedDetails?.total ?? 0 : getBriefQuestions(brief).length;
    const complete = total > 0 && count === total;
    const date = new Date(brief.updatedAt ?? brief.createdAt);
    return <div key={brief.id} className={styles.projectCardFrame}><button type="button" className={`${styles.briefCard} ${styles.projectCard}`} aria-label={`Open ${brief.title}`} onClick={() => onSelect(brief)}>
    <span className={styles.cardHeader}>
      <span className={styles.cardIdentity}><span className={styles.cardIcon}><Icon name="brief" size={20} /></span></span>
      <Pill tone={complete ? "green" : count > 0 ? "blue" : "neutral"} dot>{complete ? "Ready" : count > 0 ? "In progress" : "Draft"}</Pill>
    </span>
    <span className={styles.cardBody}><strong>{brief.title}</strong>{brief.sharedAccess && <span>Shared · {brief.sharedAccess === "viewer" ? "Viewer" : "Editor"}</span>}{view !== "list" && brief.request.trim() !== brief.title.trim() && <span className={styles.cardExcerpt}>{brief.request}</span>}</span>
    <span className={styles.cardMeta}><time dateTime={brief.updatedAt ?? brief.createdAt}>{Number.isNaN(date.getTime()) ? "Unknown date" : dateFormatter.format(date)}</time></span>
  </button><div className={styles.cardMembers}><BriefPeople compact brief={brief} onContributorsChange={brief.sharedAccess ? undefined : (members) => onMembersChange(brief.id, members)} /></div>{!brief.sharedAccess && <BriefActions className={styles.cardActions} brief={brief} onRename={onRename} onDelete={onDelete} onNew={onNew} />}</div>; })}</div>;
}
