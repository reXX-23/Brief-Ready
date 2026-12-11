-- Run after workspace storage/management and 202612120001_workspace_file_policies.sql.
begin;

create table public.brief_members (
  brief_id uuid not null references public.briefs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('editor','viewer')),
  primary key (brief_id,user_id)
);
create index brief_members_user_idx on public.brief_members(user_id);
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  brief_id uuid references public.briefs(id) on delete cascade,
  scope text not null check (scope in ('workspace','brief')),
  role text not null check (role in ('admin','editor','viewer')),
  email text,
  method text not null check (method in ('email','link','code')),
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  code_hash text unique check (code_hash ~ '^[a-f0-9]{64}$'),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz,
  check ((scope='workspace' and brief_id is null) or
         (scope='brief' and brief_id is not null and role in ('editor','viewer'))),
  check (method <> 'email' or email is not null)
);
create index invitations_workspace_idx on public.invitations(workspace_id,created_at);
create table public.invitation_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_start timestamptz not null default now(),
  attempts integer not null default 0
);
alter table public.brief_members enable row level security;
alter table public.invitations enable row level security;
alter table public.invitation_attempts enable row level security;
revoke all on public.brief_members,public.invitations,public.invitation_attempts from anon,authenticated;
grant select on public.brief_members to authenticated;
grant select(id,workspace_id,brief_id,scope,role,email,method,created_by,created_at,
  expires_at,accepted_at,accepted_by,revoked_at) on public.invitations to authenticated;

create function public.workspace_can_invite(p_workspace uuid,p_role text default 'viewer')
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.workspace_members m where m.workspace_id=p_workspace
    and m.user_id=auth.uid() and (m.role='owner' or (m.role='admin' and p_role <> 'admin')));
$$;
create function public.brief_access(p_brief uuid,p_write boolean default false)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.briefs b where b.id=p_brief and
    (public.workspace_access(b.workspace_id,p_write) or exists(
      select 1 from public.brief_members m where m.brief_id=b.id and m.user_id=auth.uid()
        and (not p_write or m.role='editor'))));
$$;
revoke all on function public.workspace_can_invite(uuid,text),public.brief_access(uuid,boolean) from public,anon;
grant execute on function public.workspace_can_invite(uuid,text),public.brief_access(uuid,boolean) to authenticated;
create policy brief_members_read on public.brief_members for select to authenticated
  using (user_id=auth.uid() or exists(select 1 from public.briefs b
    where b.id=brief_id and public.workspace_can_invite(b.workspace_id)));
create policy invitations_read on public.invitations for select to authenticated
  using (public.workspace_can_invite(workspace_id));
alter policy briefs_read on public.briefs using (public.brief_access(id));
alter policy versions_read on public.brief_versions using (public.brief_access(brief_id));
alter policy workspace_file_read on storage.objects using (
  bucket_id='workspace-files' and exists(select 1 from public.briefs b
    where b.workspace_id::text=(storage.foldername(storage.objects.name))[1]
      and b.id::text=(storage.foldername(storage.objects.name))[2] and public.brief_access(b.id)));
alter policy workspace_file_insert on storage.objects with check (
  bucket_id='workspace-files' and (
    exists(select 1 from public.workspaces w where w.id::text=(storage.foldername(storage.objects.name))[1]
      and public.workspace_access(w.id,true)) or
    exists(select 1 from public.briefs b where b.workspace_id::text=(storage.foldername(storage.objects.name))[1]
      and b.id::text=(storage.foldername(storage.objects.name))[2] and public.brief_access(b.id,true))));
alter policy workspace_file_delete on storage.objects using (
  bucket_id='workspace-files' and (
    exists(select 1 from public.workspaces w where w.id::text=(storage.foldername(storage.objects.name))[1]
      and public.workspace_access(w.id,true)) or
    exists(select 1 from public.briefs b where b.workspace_id::text=(storage.foldername(storage.objects.name))[1]
      and b.id::text=(storage.foldername(storage.objects.name))[2] and public.brief_access(b.id,true))));

create function public.create_invitation(p_workspace uuid,p_brief uuid,p_scope text,p_role text,
  p_email text,p_method text,p_token_hash text,p_code_hash text,p_expires timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item public.invitations;
begin
  if not public.workspace_can_invite(p_workspace,p_role) then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
  if (select count(*) from public.invitations where created_by=auth.uid()
      and created_at > now()-interval '1 hour') >= 30 then
    return jsonb_build_object('error','rate_limit');
  end if;
  if p_expires <= now() or p_expires > now()+interval '7 days' or
    (p_brief is not null and not exists(select 1 from public.briefs
      where id=p_brief and workspace_id=p_workspace)) then raise check_violation; end if;
  insert into public.invitations(workspace_id,brief_id,scope,role,email,method,
    token_hash,code_hash,created_by,expires_at)
  values(p_workspace,p_brief,p_scope,p_role,nullif(lower(btrim(p_email)),''),p_method,
    p_token_hash,p_code_hash,auth.uid(),p_expires) returning * into item;
  return to_jsonb(item)-'token_hash'-'code_hash';
end; $$;

create function public.revoke_invitation(p_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare item public.invitations;
begin
  select * into item from public.invitations where id=p_id for update;
  if not found or not public.workspace_can_invite(item.workspace_id,item.role) then
    raise insufficient_privilege;
  end if;
  update public.invitations set revoked_at=now() where id=p_id and accepted_at is null;
end; $$;

create function public.accept_invitation(p_hash text,p_code boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item public.invitations; tries integer; actor uuid:=auth.uid(); verified_email text;
begin
  if actor is null then raise insufficient_privilege; end if;
  insert into public.invitation_attempts(user_id,attempts) values(actor,1)
  on conflict(user_id) do update set
    attempts=case when invitation_attempts.window_start < now()-interval '15 minutes'
      then 1 else invitation_attempts.attempts+1 end,
    window_start=case when invitation_attempts.window_start < now()-interval '15 minutes'
      then now() else invitation_attempts.window_start end
  returning attempts into tries;
  if tries > 5 then return jsonb_build_object('error','rate_limit'); end if;
  -- Return failures instead of raising: attempt counters must commit on failed guesses.
  select * into item from public.invitations
    where (not p_code and token_hash=p_hash) or (p_code and code_hash=p_hash) for update;
  if not found then return jsonb_build_object('error','invalid'); end if;
  if item.expires_at <= now() or item.revoked_at is not null or item.accepted_at is not null then
    return jsonb_build_object('error','invalid');
  end if;
  select lower(email) into verified_email from auth.users
    where id=actor and email_confirmed_at is not null;
  if verified_email is null or (item.email is not null and item.email <> verified_email) then
    return jsonb_build_object('error','invalid');
  end if;
  -- Revoked/demoted inviters cannot leave behind working invitations.
  if not exists(select 1 from public.workspace_members m where m.workspace_id=item.workspace_id
      and m.user_id=item.created_by and (m.role='owner' or (m.role='admin' and item.role <> 'admin'))) then
    return jsonb_build_object('error','invalid');
  end if;
  if item.scope='workspace' then
    insert into public.workspace_members(workspace_id,user_id,role)
      values(item.workspace_id,actor,item.role) on conflict do nothing;
  else
    insert into public.brief_members(brief_id,user_id,role)
      values(item.brief_id,actor,item.role) on conflict do nothing;
  end if;
  update public.invitations set accepted_at=now(),accepted_by=actor where id=item.id;
  return jsonb_build_object('workspaceId',item.workspace_id,'briefId',item.brief_id,'scope',item.scope);
end; $$;

create or replace function public.save_workspace_brief(
  p_workspace uuid,p_brief uuid,p_document jsonb,p_expected_version integer default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare previous public.briefs; saved public.briefs; body jsonb; actor uuid:=auth.uid();
begin
  if not public.workspace_access(p_workspace,true) and not exists(
    select 1 from public.briefs b where b.id=p_brief and b.workspace_id=p_workspace
      and public.brief_access(b.id,true)) then raise insufficient_privilege; end if;
  if jsonb_typeof(p_document) <> 'object'
    or char_length(btrim(coalesce(p_document->>'title',''))) not between 1 and 160
    or octet_length(p_document::text)>20000000 then raise check_violation; end if;
  select * into previous from public.briefs where id=p_brief and workspace_id=p_workspace for update;
  if found then
    if p_expected_version is null or p_expected_version <> previous.version then
      raise sqlstate '40001' using message='Brief version conflict'; end if;
    body:=(p_document-'version')||jsonb_build_object('id',p_brief,
      'createdAt',previous.document->>'createdAt','updatedAt',now());
    update public.briefs set document=body,version=version+1,updated_at=now()
      where id=p_brief returning * into saved;
  else
    if not public.workspace_access(p_workspace,true) then raise insufficient_privilege; end if;
    if p_expected_version is not null then raise no_data_found; end if;
    body:=(p_document-'version')||jsonb_build_object('id',p_brief,
      'createdAt',coalesce(p_document->>'createdAt',now()::text),'updatedAt',now());
    insert into public.briefs(id,workspace_id,document,created_by)
      values(p_brief,p_workspace,body,actor) returning * into saved;
  end if;
  insert into public.brief_versions(brief_id,version,document,saved_by)
    values(saved.id,saved.version,saved.document,actor);
  return to_jsonb(saved);
end; $$;

revoke all on function public.create_invitation(uuid,uuid,text,text,text,text,text,text,timestamptz),
  public.revoke_invitation(uuid),public.accept_invitation(text,boolean) from public,anon;
grant execute on function public.create_invitation(uuid,uuid,text,text,text,text,text,text,timestamptz),
  public.revoke_invitation(uuid),public.accept_invitation(text,boolean) to authenticated;
commit;
