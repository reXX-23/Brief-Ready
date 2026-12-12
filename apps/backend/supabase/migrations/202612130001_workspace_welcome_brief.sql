-- Apply after the workspace storage and management migrations.
-- One editable welcome brief per workspace, including workspaces that already exist.
begin;

alter table public.workspaces
  add column if not exists welcome_brief_seeded_at timestamptz;

create or replace function public.seed_workspace_welcome_brief(p_workspace uuid)
returns void language plpgsql security definer set search_path = '' as $seed$
declare
  owner_id uuid;
  brief_id uuid := gen_random_uuid();
  seeded_at timestamptz := now();
  body jsonb;
begin
  -- This conditional update locks the workspace and claims its one-time seed.
  -- The marker survives deletion of the brief; retries never recreate it.
  update public.workspaces set welcome_brief_seeded_at = seeded_at
    where id = p_workspace and welcome_brief_seeded_at is null
    returning created_by into owner_id;
  if not found then return; end if;

  body := $welcome$
{
    "title":  "Welcome to BriefReady",
    "category":  "Custom",
    "request":  "Your hands-on guide to turning an idea into a clear brief. Open any detail to read its instructions, try an edit, and make this workspace your own.",
    "sections":  [
                     "Start here",
                     "Build your brief",
                     "Review and share",
                     "Your workspace"
                 ],
    "questions":  [
                      {
                          "id":  "goal",
                          "section":  "Start here",
                          "label":  "Welcome! Your workspace starts here",
                          "hint":  "",
                          "status":  "ready"
                      },
                      {
                          "id":  "deliverables",
                          "section":  "Start here",
                          "label":  "Try your first edit",
                          "hint":  "",
                          "status":  "in-progress"
                      },
                      {
                          "id":  "welcome-manual",
                          "section":  "Start here",
                          "label":  "Create a blank brief",
                          "hint":  "",
                          "status":  "ready"
                      },
                      {
                          "id":  "welcome-request",
                          "section":  "Start here",
                          "label":  "Start from an idea or template",
                          "hint":  "",
                          "status":  "ready"
                      },
                      {
                          "id":  "welcome-notes",
                          "section":  "Build your brief",
                          "label":  "Write titles and notes",
                          "hint":  "",
                          "status":  "ready"
                      },
                      {
                          "id":  "welcome-groups",
                          "section":  "Build your brief",
                          "label":  "Organize groups and categories",
                          "hint":  "",
                          "status":  "ready"
                      },
                      {
                          "id":  "welcome-status",
                          "section":  "Build your brief",
                          "label":  "Track progress with statuses",
                          "hint":  "",
                          "status":  "ready"
                      },
                      {
                          "id":  "welcome-views",
                          "section":  "Build your brief",
                          "label":  "Switch views and resize your table",
                          "hint":  "",
                          "status":  "ready"
                      },
                      {
                          "id":  "welcome-search",
                          "section":  "Build your brief",
                          "label":  "Find details with search",
                          "hint":  "",
                          "status":  "ready"
                      },
                      {
                          "id":  "welcome-files",
                          "section":  "Build your brief",
                          "label":  "Add attachments and references",
                          "hint":  "",
                          "status":  "ready"
                      },
                      {
                          "id":  "welcome-project",
                          "section":  "Review and share",
                          "label":  "Update the project title and background",
                          "hint":  "",
                          "status":  "ready"
                      },
                      {
                          "id":  "welcome-preview",
                          "section":  "Review and share",
                          "label":  "Preview and export your brief",
                          "hint":  "",
                          "status":  "ready"
                      },
                      {
                          "id":  "welcome-members",
                          "section":  "Review and share",
                          "label":  "Members and contributor names",
                          "hint":  "",
                          "status":  "ready"
                      },
                      {
                          "id":  "welcome-invite",
                          "section":  "Review and share",
                          "label":  "Invite someone or join a shared brief",
                          "hint":  "",
                          "status":  "ready"
                      },
                      {
                          "id":  "welcome-permissions",
                          "section":  "Review and share",
                          "label":  "Understand access and privacy",
                          "hint":  "",
                          "status":  "ready"
                      },
                      {
                          "id":  "welcome-workspace",
                          "section":  "Your workspace",
                          "label":  "Find your briefs, sources, and settings",
                          "hint":  "",
                          "status":  "ready"
                      },
                      {
                          "id":  "welcome-saving",
                          "section":  "Your workspace",
                          "label":  "Saving, errors, and retrying",
                          "hint":  "",
                          "status":  "ready"
                      },
                      {
                          "id":  "welcome-delete",
                          "section":  "Your workspace",
                          "label":  "Delete this welcome brief when you are ready",
                          "hint":  "",
                          "status":  "ready"
                      }
                  ],
    "answers":  {
                    "goal":  "Welcome to BriefReady! A brief puts your project goal, audience, scope, decisions, and references in one place. This guide is a real, editable brief in your workspace. Read the sections below in order, or search for a topic. You can change or delete this copy without affecting anyone else\u0027s workspace.",
                    "deliverables":  "Try changing this detail\u0027s title or notes. Click away to save an inline edit, then reload the page to see it again. Open the expand button for the full editor. Try changing this detail\u0027s status from In progress to Ready after your first edit. You can practice safely in this welcome brief.",
                    "welcome-manual":  "From your brief library, choose New brief, then Create manually. Enter a brief name and select Create brief. Manual briefs start with no details and use the Custom project type. Use Add in Brief details to add a table or card, then give your first detail a title and notes. Creating appears inside the button while your brief is being created.",
                    "welcome-request":  "Choose New brief, then Start from a request, or describe your idea from Home. Free includes 2 built-in AI prompts in total for creating or refining briefs. After using them, you can claim 2 more prompts once from the limit modal. Manual brief creation and MCP brief editing remain unlimited. Review proposed edits before applying them. The Fashion shopping app starter template is unlocked on Free; other templates show the plan modal.",
                    "welcome-notes":  "In Table view, type directly in a detail\u0027s title or Notes cell. Long text wraps onto more lines. Click away to save. Enter saves a title; Ctrl+Enter or Command+Enter saves notes. Use the expand button to open the full detail editor for longer notes, properties, and files. In that editor, choose Save changes before returning to the brief.",
                    "welcome-groups":  "Groups divide a brief into topics such as Audience, Scope, or Planning. Use a group\u0027s Modify menu to add a detail, rename the group, or delete it. The Category pill moves a detail to another group; Add new creates a group for it. Deleting a group also removes its details and notes, so check the confirmation before proceeding.",
                    "welcome-status":  "Select a Status pill to change a detail\u0027s progress. Draft, In progress, and Ready are the starting options. Choose Add new in the dropdown to create a status name and select its progress type. Use the option\u0027s actions to delete a custom status; details using it move to the remaining status shown in the confirmation. Status options belong to this brief.",
                    "welcome-views":  "Use Table for inline editing or Cards for a visual summary. Both show the same details. Drag a vertical column border from the header or any row to change its width. Drag a row\u0027s bottom edge to change its height; double-click a resize handle to reset it. You can type new column headings directly in the header. Your detail titles and pills stay at the top of taller rows.",
                    "welcome-search":  "Use the search bar beside Details and Preview to find titles, notes, groups, statuses, and attachment names in this brief. Search also filters Project scope cards and works in Table and Cards views. Multiple words narrow the results. Clear the search to show everything again. Searching only changes what you see; it does not delete or change your saved details.",
                    "welcome-files":  "File uploads, attachment access, and file-based sources are unavailable on Free. Trying a file action opens the plan modal. Existing file references are preserved when you edit a brief, but file contents are locked. File access is planned for paid plans, which are coming soon. You can still write reference directions and ordinary links in your notes.",
                    "welcome-project":  "Click the project title at the top of an editable brief to change its name or background. Choose Save project to save your changes. Open a detail separately to change that detail\u0027s title or notes. If you leave an editor with unsaved changes, use the confirmation to keep editing or discard those changes.",
                    "welcome-preview":  "Preview and export are unavailable on Free. Selecting Preview, visiting a preview URL, or choosing Export opens the plan modal instead. Your brief stays saved, editable, and shareable in the workspace. These features are planned for paid plans. There is no paid checkout yet; the plan comparison explains what is included and what is coming next.",
                    "welcome-members":  "The Members button shows people who can access the brief and its activity. Workspace members and brief-only guests are listed separately. Contributor names are display names saved in the brief: adding a name does not send an invitation or grant access. To give someone access, create an invitation using Share brief or Invite members.",
                    "welcome-invite":  "Use Share brief to invite someone to this brief, or Invite members in workspace settings for workspace access. Choose a viewer or editor role, an expiry, and a link or code. Create the invitation and copy it before closing. Invitations are single use. Recipients open the link or choose Join Brief, sign in if needed, and accept it. Revoke an unused invitation if it should no longer work.",
                    "welcome-permissions":  "Viewers can read briefs and attachments. Editors can change content. Workspace owners and permitted admins manage workspace invitations and settings. A brief-only invitation gives access to that brief, not every brief in the workspace. Check the invitation\u0027s scope and role before copying it. Members and activity help you see who has access and what has changed.",
                    "welcome-workspace":  "Use Briefs to search, sort, and switch between library views. Open the workspace menu and choose Plans to see your account limits, or Settings to manage your workspace when your role permits it. Free includes 2 built-in AI prompts total, a one-time bonus of 2 prompts after exhaustion, unlimited manual and MCP briefs, and one starter template. File-based Sources, preview, and export are locked. Each workspace keeps its own briefs, while your prompt allowance belongs to your account across all workspaces and devices.",
                    "welcome-saving":  "Action buttons show progress such as Creating, Saving, Deleting, Joining, or Revoking while a request runs. Wait for the action to finish before repeating it. Inline fields save when you leave them; full editors use their Save button. If a request fails, your draft stays available so you can retry. If a brief changed in another session, reload its latest version before reconciling your edits.",
                    "welcome-delete":  "When you no longer need this guide, return to the brief library, open this brief\u0027s Modify menu, choose Delete, and confirm. It is a normal workspace brief, so members with write access can edit or delete it. Deleting this copy removes it for this workspace and its members. It will not return after signing out, refreshing, or signing in again. Other workspaces keep their own copies. Deleting other briefs or groups also removes their content, so export anything you want to keep first."
                }
}
  $welcome$::jsonb || jsonb_build_object(
    'id', brief_id, 'createdAt', seeded_at, 'updatedAt', seeded_at
  );

  insert into public.briefs(id, workspace_id, document, created_by)
    values (brief_id, p_workspace, body, owner_id);
  insert into public.brief_versions(brief_id, version, document, saved_by)
    values (brief_id, 1, body, owner_id);
end;
$seed$;

-- These functions are migration/trigger internals, not authenticated RPCs.
revoke all on function public.seed_workspace_welcome_brief(uuid)
  from public, anon, authenticated;

create or replace function public.workspace_created_welcome_brief()
returns trigger language plpgsql security definer set search_path = '' as $trigger$
begin
  perform public.seed_workspace_welcome_brief(new.id);
  return new;
end;
$trigger$;
revoke all on function public.workspace_created_welcome_brief()
  from public, anon, authenticated;

drop trigger if exists workspace_created_welcome_brief on public.workspaces;
create trigger workspace_created_welcome_brief
  after insert on public.workspaces
  for each row execute function public.workspace_created_welcome_brief();

-- Backfill existing workspaces. Rerunning this migration preserves edits/deletions.
do $backfill$
declare workspace_id uuid;
begin
  for workspace_id in
    select id from public.workspaces where welcome_brief_seeded_at is null order by id
  loop
    perform public.seed_workspace_welcome_brief(workspace_id);
  end loop;
end;
$backfill$;

commit;
