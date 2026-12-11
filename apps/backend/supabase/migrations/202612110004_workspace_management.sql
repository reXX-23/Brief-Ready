-- Run after 202612110003_workspace_storage.sql.
begin;

create function public.create_workspace(p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); item public.workspaces;
begin
  if actor is null then raise insufficient_privilege; end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 80 then
    raise check_violation using message = 'Invalid workspace name';
  end if;
  insert into public.workspaces(name,created_by) values(btrim(p_name),actor)
    returning * into item;
  insert into public.workspace_members(workspace_id,user_id,role)
    values(item.id,actor,'owner');
  return to_jsonb(item);
end; $$;

create function public.rename_workspace(p_workspace uuid,p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare item public.workspaces;
begin
  if not exists(select 1 from public.workspace_members where workspace_id=p_workspace
    and user_id=auth.uid() and role in ('owner','admin')) then
    raise insufficient_privilege;
  end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 80 then
    raise check_violation using message = 'Invalid workspace name';
  end if;
  update public.workspaces set name=btrim(p_name) where id=p_workspace returning * into item;
  return to_jsonb(item);
end; $$;

revoke all on function public.create_workspace(text) from public,anon;
revoke all on function public.rename_workspace(uuid,text) from public,anon;
grant execute on function public.create_workspace(text) to authenticated;
grant execute on function public.rename_workspace(uuid,text) to authenticated;
commit;
