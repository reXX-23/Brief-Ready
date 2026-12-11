"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "../../app/components/shared/button";
import { Pill } from "../../app/components/shared/pill";
import DashboardDialog from "../../app/components/dashboard/dashboard-dialog";
import { ActionDropdown } from "../../app/components/shared/action-dropdown";
import { getWorkspaceMembers } from "../../app/components/dashboard/workspace-members";
import { briefHref } from "../../app/components/dashboard/brief-fields";
import { Table } from "../../app/components/shared/table";
import Icon from "../../app/components/shared/icons";
import { useWorkspace } from "../../app/components/dashboard/workspace-store";
import type { Workspace } from "../../app/components/dashboard/workspace-types";
import styles from "./settings.module.css";

type Section = "general" | "members" | "data";
const headings = {
  general: { title: "Workspace settings", description: "Make this space your own. Keep the details up to date." },
  members: { title: "Members", description: "Keep the people involved in your workspace in one place." },
  data: { title: "Workspace data", description: "Keep a copy of your briefs, sources, and project context." },
};

export default function SettingsPage({ section }: { section: Section }) {
  const { workspace, save, hydrated } = useWorkspace();
  if (!hydrated) return <p className={styles.loading} role="status">Opening workspace...</p>;
  return <section className={styles.page} aria-labelledby="settings-heading">
    <header className={styles.heading}><div className={styles.title}><h1 id="settings-heading">{headings[section].title}</h1><Pill>Personal workspace</Pill></div><p>{headings[section].description}</p></header>
    {section === "general" ? <GeneralSettings workspace={workspace} save={save} /> : section === "members" ? <MembersSettings workspace={workspace} save={save} /> : <DataSettings workspace={workspace} />}
  </section>;
}

type SettingsProps = { workspace: Workspace; save: ReturnType<typeof useWorkspace>["save"] };
function GeneralSettings({ workspace, save }: SettingsProps) {
  const [name, setName] = useState(workspace.name);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || name.trim().length > 60) { setError("Enter a workspace name between 1 and 60 characters."); return; }
    if (!save({ name: name.trim() })) { setError("Your changes could not be saved. Please try again."); return; }
    setName(name.trim()); setError(""); setMessage("Workspace updated.");
  }
  return <div className={styles.layout}><section className={styles.card} aria-labelledby="workspace-details"><div className={styles.cardHeading}><span className={styles.icon}><Icon name="settings" size={21} /></span><div><h2 id="workspace-details">Workspace details</h2><p>A familiar home for your next project.</p></div></div><form onSubmit={submit}><div className={styles.identity}><span className={styles.avatar}>{(name.trim() || workspace.name).charAt(0).toUpperCase()}</span><div><strong>{name.trim() || "Your workspace"}</strong><p>Personal workspace</p></div></div><label className={styles.field} htmlFor="settings-name">Workspace name<input id="settings-name" value={name} maxLength={60} required onChange={(event) => { setName(event.target.value); setError(""); setMessage(""); }} aria-describedby="name-help" /></label><div className={styles.fieldHelp}><span id="name-help">This name appears in your sidebar and workspace menu.</span><span>{name.length}/60</span></div><footer className={styles.formFooter}><span>{name.trim() === workspace.name ? "All changes saved" : "You have unsaved changes"}</span><Button type="submit" shape="pill" disabled={!name.trim() || name.trim() === workspace.name}>Save changes</Button></footer>{error && <p className={styles.error} role="alert">{error}</p>}<p className={styles.message} role="status">{message}</p></form></section><aside className={styles.aside}><h2>Workspace overview</h2><div className={styles.stats}><span>Briefs<Pill>{workspace.briefs.length}</Pill></span><span>Sources<Pill>{workspace.sources.length}</Pill></span><span>Members<Pill>{getWorkspaceMembers(workspace).length}</Pill></span></div><Button href="/settings/members" variant="secondary" shape="pill">Manage members<Icon name="person" size={16} /></Button></aside></div>;
}

function MembersSettings({ workspace, save }: SettingsProps) {
  const [editor, setEditor] = useState<{ name: string; isNew: boolean } | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const members = getWorkspaceMembers(workspace);
  function remove(member: string) {
    const matches = (name: string) => name.toLowerCase() === member.toLowerCase();
    if (!save({ members: members.filter((name) => !matches(name)), briefs: workspace.briefs.map((brief) => ({ ...brief, members: (brief.members ?? []).filter((name) => !matches(name)) })) })) {
      setError("This member could not be removed. Please try again."); return;
    }
    setError(""); setMessage(`${member} removed from the workspace and assigned briefs.`);
  }
  return <>
    <section className={styles.card} aria-labelledby="members-heading">
      <div className={styles.cardHeading}><span className={styles.icon}><Icon name="person" size={21} /></span><div><h2 id="members-heading">Workspace members</h2><p>See who is involved and which briefs they belong to.</p></div><Pill>{members.length} members</Pill><Button shape="pill" onClick={() => setEditor({ name: "", isNew: true })}><Icon name="plus" size={16} />Add member</Button></div>
      {error && <p className={styles.error} role="alert">{error}</p>}<p className={styles.message} role="status">{message}</p>
      {members.length ? <Table caption="Workspace members and their assigned briefs"><thead><tr><th scope="col">Member</th><th scope="col">Assigned briefs</th><th scope="col">Actions</th></tr></thead><tbody>{members.map((member) => {
        const briefs = workspace.briefs.filter((brief) => brief.members?.some((name) => name.toLowerCase() === member.toLowerCase()));
        return <tr key={member}><th scope="row"><span className={styles.memberName}><span className={styles.memberAvatar}>{member.charAt(0).toUpperCase()}</span>{member}</span></th><td><div className={styles.assignedBriefs}>{briefs.length ? briefs.map((brief) => <Link key={brief.id} href={briefHref(brief)}><Pill><Icon name="brief" size={13} />{brief.title}</Pill></Link>) : <span className={styles.unassigned}>No briefs assigned</span>}</div></td><td><ActionDropdown menuLabel={`Manage ${member}`} options={[{ label: "Assign briefs", icon: "brief", onSelect: () => setEditor({ name: member, isNew: false }) }, { label: "Remove member", icon: "trash", onSelect: () => remove(member) }]} /></td></tr>;
      })}</tbody></Table> : <div className={styles.empty}><Icon name="person" size={28} /><h3>Your team starts here.</h3><p>Add a member and choose the briefs they will work on.</p><Button shape="pill" onClick={() => setEditor({ name: "", isNew: true })}>Add your first member</Button></div>}
      <p className={styles.note}><Icon name="lock" size={16} />Members and brief assignments are saved in this browser. Adding a name does not send an invitation or grant account access.</p>
    </section>
    <section className={`${styles.card} ${styles.briefMembersSection}`} aria-labelledby="brief-members-heading"><div className={styles.cardHeading}><span className={styles.icon}><Icon name="brief" size={21} /></span><div><h2 id="brief-members-heading">Briefs & members</h2><p>Your existing briefs and the people assigned to each one.</p></div><Pill>{workspace.briefs.length} briefs</Pill></div>{workspace.briefs.length ? <Table caption="Existing briefs and assigned members" containerClassName={styles.briefMembersTable}><thead><tr><th scope="col">Brief</th><th scope="col">Type</th><th scope="col">Members</th></tr></thead><tbody>{workspace.briefs.map((brief) => <tr key={brief.id}><th scope="row"><Link className={styles.briefLink} href={briefHref(brief)}><Icon name="brief" size={17} />{brief.title}</Link></th><td><Pill>{brief.category}</Pill></td><td><div className={styles.assignedBriefs}>{brief.members?.length ? brief.members.map((member) => <Pill key={member}>{member}</Pill>) : <span className={styles.unassigned}>No members assigned</span>}</div></td></tr>)}</tbody></Table> : <div className={styles.empty}><h3>No briefs yet</h3><p>Create a brief before assigning your members to it.</p><Button href="/dashboard/briefs" variant="secondary" shape="pill">Go to briefs</Button></div>}</section>
    {editor && <MemberAssignments key={`${editor.isNew}-${editor.name}`} workspace={workspace} member={editor.name} isNew={editor.isNew} save={save} onClose={() => setEditor(null)} onSaved={(name) => { setEditor(null); setError(""); setMessage(`${name} and their brief assignments have been saved.`); }} />}
  </>;
}

function MemberAssignments({ workspace, member, isNew, save, onClose, onSaved }: SettingsProps & { member: string; isNew: boolean; onClose: () => void; onSaved: (name: string) => void }) {
  const [name, setName] = useState(member);
  const [selected, setSelected] = useState(() => workspace.briefs.filter((brief) => brief.members?.some((name) => name.toLowerCase() === member.toLowerCase())).map((brief) => brief.id));
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const visible = workspace.briefs.filter((brief) => `${brief.title} ${brief.category}`.toLowerCase().includes(search.trim().toLowerCase()));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = name.trim();
    const people = getWorkspaceMembers(workspace);
    if (!value || value.length > 80) { setError("Enter a name between 1 and 80 characters."); return; }
    if (isNew && people.some((name) => name.toLowerCase() === value.toLowerCase())) { setError("This member already exists. Use Assign briefs in their row to update their briefs."); return; }
    if (isNew && people.length >= 20) { setError("You can add up to 20 workspace members."); return; }
    const briefs = workspace.briefs.map((brief) => {
      const assigned = (brief.members ?? []).filter((name) => name.toLowerCase() !== value.toLowerCase());
      const members = selected.includes(brief.id) ? [...assigned, value] : assigned;
      const changed = JSON.stringify(members) !== JSON.stringify(brief.members ?? []);
      return changed ? { ...brief, members, updatedAt: new Date().toISOString() } : brief;
    });
    if (briefs.some((brief) => (brief.members?.length ?? 0) > 20)) { setError("One of the selected briefs already has 20 members. Choose another brief."); return; }
    if (!save({ members: isNew ? [...people, value] : people, briefs })) { setError("Your member and brief assignments could not be saved. Please try again."); return; }
    onSaved(value);
  }
  return <DashboardDialog title={isNew ? "Add member" : `Assign briefs to ${member}`} onClose={onClose} className={styles.assignmentDialog}><form className={styles.assignmentForm} onSubmit={submit}>
    {isNew && <label className={styles.field} htmlFor="assignment-member-name">Member name<input id="assignment-member-name" value={name} onChange={(event) => { setName(event.target.value); setError(""); }} maxLength={80} required /></label>}
    <div className={styles.assignmentHeading}><h3>Which briefs should they join?</h3><Pill>{selected.length} selected</Pill></div><p className={styles.assignmentHint}>Choose existing briefs, or leave them unassigned for now.</p>
    {workspace.briefs.length ? <><label className={styles.assignmentSearch}><Icon name="search" size={16} /><input aria-label="Search briefs to assign" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search briefs..." /></label><div className={styles.assignmentList}>{visible.map((brief) => <label key={brief.id} className={styles.assignmentOption}><input type="checkbox" checked={selected.includes(brief.id)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, brief.id] : current.filter((id) => id !== brief.id))} /><span><strong>{brief.title}</strong><small>{brief.members?.length ?? 0} members</small></span><Pill>{brief.category}</Pill></label>)}{!visible.length && <p className={styles.assignmentHint}>No briefs match your search.</p>}</div></> : <p className={styles.assignmentHint}>No briefs yet. You can add the member now and assign briefs later.</p>}
    {error && <p className={styles.error} role="alert">{error}</p>}<div className={styles.assignmentActions}><Button variant="secondary" shape="pill" onClick={onClose}>Cancel</Button><Button type="submit" shape="pill" disabled={!name.trim()}>{isNew ? "Add member" : "Save assignments"}</Button></div>
  </form></DashboardDialog>;
}

function DataSettings({ workspace }: { workspace: Workspace }) {
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  function download() {
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), workspace }, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url; link.download = `briefready-workspace-${new Date().toISOString().slice(0, 10)}.json`; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setError(""); setMessage("Your workspace backup has been downloaded.");
    } catch { setError("The backup could not be downloaded. Please try again."); }
  }
  return <section className={styles.card} aria-labelledby="backup-heading"><div className={styles.cardHeading}><span className={styles.icon}><Icon name="download" size={21} /></span><div><h2 id="backup-heading">Workspace backup</h2><p>A separate copy of the work you have collected.</p></div></div><div className={styles.backup}><div><h3>Download your workspace</h3><p>Export your workspace name, members, briefs, attachments, and sources together in a JSON file.</p></div><Button shape="pill" onClick={download}><Icon name="download" size={17} />Download backup</Button></div><p className={styles.note}><Icon name="lock" size={16} />Your workspace is saved in this browser. Keep a backup somewhere you can find it.</p>{error && <p className={styles.error} role="alert">{error}</p>}<p className={styles.message} role="status">{message}</p></section>;
}
