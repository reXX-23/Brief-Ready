-- Run once after 202612110002_profile_setup.sql in Supabase SQL Editor.
begin;

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  personal_owner uuid unique references auth.users(id) on delete cascade,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','editor','viewer')),
  primary key (workspace_id,user_id)
);
create index workspace_members_user_idx on public.workspace_members(user_id);
create table public.briefs (
  id uuid primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  document jsonb not null check (jsonb_typeof(document) = 'object' and octet_length(document::text) <= 20000000),
  version integer not null default 1 check (version > 0),
  created_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now()
);
create index briefs_workspace_idx on public.briefs(workspace_id,updated_at desc);
create table public.brief_versions (
  brief_id uuid not null references public.briefs(id) on delete cascade,
  version integer not null,
  document jsonb not null,
  saved_by uuid not null references auth.users(id),
  saved_at timestamptz not null default now(),
  primary key (brief_id,version)
);
create table public.workspace_sources (
  id uuid primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 255),
  text text not null check (octet_length(text) <= 500000),
  created_at timestamptz not null default now()
);
create index workspace_sources_workspace_idx on public.workspace_sources(workspace_id);

create function public.workspace_access(p_workspace uuid, p_write boolean default false)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspace_members m
    where m.workspace_id = p_workspace and m.user_id = (select auth.uid())
      and (not p_write or m.role in ('owner','admin','editor')));
$$;
revoke all on function public.workspace_access(uuid,boolean) from public,anon;
grant execute on function public.workspace_access(uuid,boolean) to authenticated;

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.briefs enable row level security;
alter table public.brief_versions enable row level security;
alter table public.workspace_sources enable row level security;
revoke all on public.workspaces,public.workspace_members,public.briefs,
  public.brief_versions,public.workspace_sources from anon,authenticated;
grant select on public.workspaces,public.workspace_members,public.briefs,
  public.brief_versions,public.workspace_sources to authenticated;
create policy workspace_read on public.workspaces for select to authenticated
  using (public.workspace_access(id));
create policy members_read on public.workspace_members for select to authenticated
  using (public.workspace_access(workspace_id));
create policy briefs_read on public.briefs for select to authenticated
  using (public.workspace_access(workspace_id));
create policy sources_read on public.workspace_sources for select to authenticated
  using (public.workspace_access(workspace_id));
create policy versions_read on public.brief_versions for select to authenticated
  using (exists(select 1 from public.briefs b where b.id = brief_id
    and public.workspace_access(b.workspace_id)));

create function public.ensure_personal_workspace()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); result public.workspaces; label text;
begin
  if actor is null then raise insufficient_privilege; end if;
  select coalesce(nullif(btrim(workspace_name),''),'My workspace') into label
    from public.profiles where id = actor;
  insert into public.workspaces(name,personal_owner,created_by)
    values (coalesce(label,'My workspace'),actor,actor)
    on conflict(personal_owner) do update set personal_owner = excluded.personal_owner
    returning * into result;
  insert into public.workspace_members(workspace_id,user_id,role)
    values(result.id,actor,'owner') on conflict do nothing;
  return to_jsonb(result);
end; $$;

create function public.save_workspace_brief(
  p_workspace uuid,p_brief uuid,p_document jsonb,p_expected_version integer default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare previous public.briefs; saved public.briefs; body jsonb; actor uuid := auth.uid();
begin
  if not public.workspace_access(p_workspace,true) then raise insufficient_privilege; end if;
  if jsonb_typeof(p_document) <> 'object'
    or char_length(btrim(coalesce(p_document->>'title',''))) not between 1 and 160
    or octet_length(p_document::text) > 20000000 then
    raise check_violation using message = 'Invalid brief document';
  end if;
  select * into previous from public.briefs where id=p_brief and workspace_id=p_workspace for update;
  if found then
    if p_expected_version is null or p_expected_version <> previous.version then
      raise sqlstate '40001' using message = 'Brief version conflict';
    end if;
    body := (p_document - 'version') || jsonb_build_object('id',p_brief,
      'createdAt',previous.document->>'createdAt','updatedAt',now());
    update public.briefs set document=body, version=version+1, updated_at=now()
      where id=p_brief returning * into saved;
  else
    if p_expected_version is not null then raise no_data_found; end if;
    body := (p_document - 'version') || jsonb_build_object('id',p_brief,
      'createdAt',coalesce(p_document->>'createdAt',now()::text),'updatedAt',now());
    insert into public.briefs(id,workspace_id,document,created_by)
      values(p_brief,p_workspace,body,actor) returning * into saved;
  end if;
  insert into public.brief_versions(brief_id,version,document,saved_by)
    values(saved.id,saved.version,saved.document,actor);
  return to_jsonb(saved);
end; $$;

create function public.delete_workspace_brief(p_workspace uuid,p_brief uuid,p_expected_version integer)
returns void language plpgsql security definer set search_path = '' as $$
declare item public.briefs;
begin
  if not public.workspace_access(p_workspace,true) then raise insufficient_privilege; end if;
  select * into item from public.briefs where id=p_brief and workspace_id=p_workspace for update;
  if not found then raise no_data_found; end if;
  if p_expected_version is null or p_expected_version <> item.version then
    raise sqlstate '40001';
  end if;
  delete from public.briefs where id=p_brief;
end; $$;

create function public.add_workspace_source(p_workspace uuid,p_id uuid,p_name text,p_text text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare item public.workspace_sources;
begin
  if not public.workspace_access(p_workspace,true) then raise insufficient_privilege; end if;
  insert into public.workspace_sources(id,workspace_id,name,text)
    values(p_id,p_workspace,p_name,p_text) returning * into item;
  return to_jsonb(item);
end; $$;

revoke all on function public.ensure_personal_workspace() from public,anon;
revoke all on function public.save_workspace_brief(uuid,uuid,jsonb,integer) from public,anon;
revoke all on function public.delete_workspace_brief(uuid,uuid,integer) from public,anon;
revoke all on function public.add_workspace_source(uuid,uuid,text,text) from public,anon;
grant execute on function public.ensure_personal_workspace() to authenticated;
grant execute on function public.save_workspace_brief(uuid,uuid,jsonb,integer) to authenticated;
grant execute on function public.delete_workspace_brief(uuid,uuid,integer) to authenticated;
grant execute on function public.add_workspace_source(uuid,uuid,text,text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('workspace-files','workspace-files',false,1048576,
    array['image/png','image/jpeg','image/webp','image/gif',
      'audio/webm','audio/ogg','audio/wav','audio/x-wav','audio/mpeg','audio/mp4']);
create policy workspace_file_read on storage.objects for select to authenticated using (
  bucket_id='workspace-files' and exists(select 1 from public.briefs b
    where b.workspace_id::text=(storage.foldername(name))[1]
      and b.id::text=(storage.foldername(name))[2] and public.workspace_access(b.workspace_id))
);
create policy workspace_file_insert on storage.objects for insert to authenticated with check (
  bucket_id='workspace-files' and exists(select 1 from public.workspaces w
    where w.id::text=(storage.foldername(storage.objects.name))[1] and public.workspace_access(w.id,true))
);
create policy workspace_file_delete on storage.objects for delete to authenticated using (
  bucket_id='workspace-files' and exists(select 1 from public.workspaces w
    where w.id::text=(storage.foldername(storage.objects.name))[1] and public.workspace_access(w.id,true))
);

commit;
