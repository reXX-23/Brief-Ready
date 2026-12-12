-- Run after 202612120004_brief_activity_leave.sql.
-- A ledger retains creation identities even after the original brief is deleted.
begin;

create table public.mcp_brief_creations (
  user_id uuid not null references auth.users(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  request_key text not null check (char_length(request_key) between 1 and 128),
  fingerprint text not null check (fingerprint ~ '^[a-f0-9]{64}$'),
  brief_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id,workspace_id,request_key)
);
alter table public.mcp_brief_creations enable row level security;
revoke all on public.mcp_brief_creations from public,anon,authenticated;

create function public.create_mcp_brief(
  p_workspace uuid,p_key text,p_fingerprint text,p_document jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); previous public.mcp_brief_creations; saved jsonb;
begin
  -- Recheck permission for retries, including after workspace access was revoked.
  if actor is null or not public.workspace_access(p_workspace,true) then
    raise insufficient_privilege;
  end if;
  if p_key is null or p_key !~ '^[a-zA-Z0-9_-]{1,128}$'
    or p_fingerprint is null or p_fingerprint !~ '^[a-f0-9]{64}$' then
    raise check_violation;
  end if;
  -- Serialize concurrent retries before looking up their creation ledger entry.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    actor::text||':'||p_workspace::text||':'||p_key,0));
  select * into previous from public.mcp_brief_creations
    where user_id=actor and workspace_id=p_workspace and request_key=p_key;
  if found then
    if previous.fingerprint <> p_fingerprint then
      raise sqlstate 'PT409' using message='Idempotency key content mismatch';
    end if;
    select to_jsonb(b) into saved from public.briefs b
      where b.id=previous.brief_id and b.workspace_id=p_workspace;
    if saved is null then
      raise sqlstate 'PT410' using message='Original brief was deleted';
    end if;
    return saved;
  end if;
  -- IDs for new creations must never update an existing brief.
  if exists(select 1 from public.briefs where id=(p_document->>'id')::uuid) then
    raise unique_violation;
  end if;
  saved:=public.save_workspace_brief(p_workspace,(p_document->>'id')::uuid,p_document,null);
  insert into public.mcp_brief_creations(user_id,workspace_id,request_key,fingerprint,brief_id)
    values(actor,p_workspace,p_key,p_fingerprint,(saved->>'id')::uuid);
  return saved;
end; $$;

revoke all on function public.create_mcp_brief(uuid,text,text,jsonb) from public,anon;
grant execute on function public.create_mcp_brief(uuid,text,text,jsonb) to authenticated;
commit;
