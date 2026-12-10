import Icon from "./icons";
import type { Brief, Source } from "./workspace-store";
import styles from "./dashboard.module.css";

export const templates = [
  { name: "A website that works harder", category: "Website", description: "Give your next website a clear direction.", request: "We need a website for our business.\n\nOur audience is:\nOur main goal is:\nPages we need:\nOur timeline and budget:" },
  { name: "Your next app idea", category: "App", description: "Turn a big idea into a focused product.", request: "We want to build an app that helps people with:\n\nOur users are:\nThe core features are:\nPlatforms:\nOur timeline and budget:" },
  { name: "A brand with a point of view", category: "Design", description: "Align on the look, feel, and deliverables.", request: "We need a new visual identity for:\n\nOur audience is:\nWe want the brand to feel:\nDeliverables we need:\nOur timeline and budget:" },
  { name: "A campaign worth noticing", category: "Campaign", description: "Bring the message and the audience together.", request: "We are launching a campaign for:\n\nOur audience is:\nThe message is:\nChannels and deliverables:\nOur timeline and budget:" },
];

export type Template = typeof templates[number];
const dateFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function EmptyState({ title, description, action, onAction }: { title: string; description: string; action?: string; onAction?: () => void }) {
  return <div className={styles.emptyState}>
    <div className={styles.emptyIllustration} aria-hidden="true"><span /><Icon name="brief" size={27} /><span /></div>
    <h3>{title}</h3><p>{description}</p>
    {action && <button type="button" onClick={onAction}>{action}<Icon name="plus" size={14} /></button>}
  </div>;
}

type LibraryProps = {
  active: string;
  briefs: Brief[];
  sources: Source[];
  search: string;
  sort: string;
  view: string;
  onSelect: (brief: Brief) => void;
  onTemplate: (template: Template) => void;
  onSource: (source: Source) => void;
  onFocusComposer: () => void;
  onUpload: () => void;
};

export default function DashboardLibrary(props: LibraryProps) {
  const classes = `${styles.cards} ${props.view === "list" ? styles.listView : ""}`;
  const query = props.search.trim().toLowerCase();

  if (props.active === "Templates") {
    const visible = templates.filter((template) => `${template.name} ${template.category}`.toLowerCase().includes(query));
    if (!visible.length) return <EmptyState title="No templates found" description="Try a different name or brief type." />;
    return <div className={classes}>{visible.map((template) => <button type="button" key={template.name} className={styles.briefCard} onClick={() => props.onTemplate(template)}>
      <span className={styles.cardIcon}><Icon name="templates" size={23} /></span>
      <span className={styles.cardBody}><span className={styles.cardCategory}>{template.category}</span><strong>{template.name}</strong><span className={styles.cardExcerpt}>{template.description}</span></span>
      <span className={styles.templateAction}>Use template <Icon name="plus" size={14} /></span>
    </button>)}</div>;
  }

  if (props.active === "Sources") {
    if (!props.sources.length) return <EmptyState title="A little context goes a long way" description="Add a text file with client notes or project details." action="Add your first source" onAction={props.onUpload} />;
    const visible = props.sources.filter((source) => source.name.toLowerCase().includes(query));
    if (!visible.length) return <EmptyState title="No sources found" description="Try a different file name." />;
    return <div className={classes}>{visible.map((source) => <button key={source.id} type="button" className={styles.briefCard} onClick={() => props.onSource(source)}>
      <span className={styles.cardIcon}><Icon name="attachment" size={23} /></span>
      <span className={styles.cardBody}><span className={styles.cardCategory}>Project context</span><strong>{source.name}</strong><span className={styles.cardExcerpt}>{source.text}</span></span>
      <span className={styles.templateAction}>Use in a brief <Icon name="plus" size={14} /></span>
    </button>)}</div>;
  }

  return <BriefLibrary {...props} classes={classes} query={query} />;
}

function BriefLibrary({ briefs, sort, query, classes, onSelect, onFocusComposer }: LibraryProps & { classes: string; query: string }) {
  const visible = briefs.filter((brief) => `${brief.title} ${brief.request} ${brief.category}`.toLowerCase().includes(query)).sort((a, b) => {
    if (sort === "name") return a.title.localeCompare(b.title);
    if (sort === "oldest") return a.createdAt.localeCompare(b.createdAt);
    return (b.updatedAt ?? b.createdAt).localeCompare(a.updatedAt ?? a.createdAt);
  });
  if (!visible.length && query) return <EmptyState title="No briefs found" description="Try another search, or start a new brief above." />;
  if (!visible.length) return <EmptyState title="Your next good project starts here" description="Add a project request above to create your first brief." action="Let's make it clear" onAction={onFocusComposer} />;

  return <div className={classes}>{visible.map((brief) => <button type="button" className={`${styles.briefCard} ${styles.projectCard}`} key={brief.id} onClick={() => onSelect(brief)}>
    <span className={styles.cardHeader}>
      <span className={styles.cardIdentity}><span className={styles.cardIcon}><Icon name="brief" size={20} /></span><span className={styles.cardCategory}>{brief.category} brief</span></span>
      <span className={styles.draftBadge}>Draft</span>
    </span>
    <span className={styles.cardBody}><strong>{brief.title}</strong>{brief.request.trim() !== brief.title.trim() && <span className={styles.cardExcerpt}>{brief.request}</span>}</span>
    <span className={styles.cardMeta}><time dateTime={brief.updatedAt ?? brief.createdAt}>{dateFormatter.format(new Date(brief.updatedAt ?? brief.createdAt))}</time><span className={styles.openBrief}>Open brief<Icon name="arrow" size={16} /></span></span>
  </button>)}</div>;
}
