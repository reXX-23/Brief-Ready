-- Run after 202612120002_invitations.sql. Read-only roster of people with brief access.
begin;

create or replace function public.brief_people(p_brief uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  if not public.brief_access(p_brief) then raise insufficient_privilege; end if;
  with candidates as (
    select m.user_id,m.role,'workspace'::text as scope
      from public.workspace_members m join public.briefs b on b.workspace_id=m.workspace_id
      where b.id=p_brief
    union all
    select m.user_id,m.role,'brief'::text as scope from public.brief_members m where m.brief_id=p_brief
  ), people as (
    select distinct on(user_id) user_id,role,scope from candidates
    order by user_id,case role when 'owner' then 0 when 'admin' then 1 when 'editor' then 2 else 3 end,
      case scope when 'workspace' then 0 else 1 end
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'userId',m.user_id,'name',coalesce(nullif(btrim(p.display_name),''),'Member '||left(m.user_id::text,8)),
    'role',m.role,'scope',m.scope
  ) order by case m.role when 'owner' then 0 when 'admin' then 1 when 'editor' then 2 else 3 end,
    lower(coalesce(p.display_name,'')),m.user_id),'[]'::jsonb)
  into result from people m left join public.profiles p on p.id=m.user_id;
  return result;
end; $$;

revoke all on function public.brief_people(uuid) from public,anon;
grant execute on function public.brief_people(uuid) to authenticated;
commit;
