-- Run after 202612120003_brief_people.sql. Activity and self-service leaving.
begin;
create table public.brief_activity_events (
  id uuid primary key default gen_random_uuid(),
  brief_id uuid not null references public.briefs(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  actor_name text not null,
  action text not null check(action in ('left_brief','left_workspace')),
  created_at timestamptz not null default now()
);
create index brief_activity_events_brief_idx on public.brief_activity_events(brief_id,created_at desc);
alter table public.brief_activity_events enable row level security;
revoke all on public.brief_activity_events from anon,authenticated;
grant select on public.brief_activity_events to authenticated;
create policy brief_activity_read on public.brief_activity_events for select to authenticated
  using(public.brief_access(brief_id));

create function public.brief_activity(p_brief uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  if not public.brief_access(p_brief) then raise insufficient_privilege; end if;
  with events as (
    select 'version-'||v.version::text as id,v.saved_by as actor_id,null::text as actor_name,
      case when v.version=1 then 'created' else 'updated' end as action,v.saved_at as happened_at
      from public.brief_versions v where v.brief_id=p_brief
    union all
    select 'invited-'||i.id::text,i.created_by,null,'invited',i.created_at from public.invitations i where i.brief_id=p_brief
    union all
    select 'joined-'||i.id::text,i.accepted_by,null,'joined',i.accepted_at from public.invitations i
      where i.brief_id=p_brief and i.accepted_at is not null
    union all
    select 'revoked-'||i.id::text,null,null,'revoked_invitation',i.revoked_at from public.invitations i
      where i.brief_id=p_brief and i.revoked_at is not null
    union all
    select e.id::text,e.actor_id,e.actor_name,e.action,e.created_at from public.brief_activity_events e where e.brief_id=p_brief
  ), recent as (select * from events order by happened_at desc,id limit 100)
  select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'action',e.action,
    'actor',case when e.action='revoked_invitation' then null
      else coalesce(e.actor_name,nullif(btrim(p.display_name),''),'Member '||left(e.actor_id::text,8),'Former member') end,
    'createdAt',e.happened_at) order by e.happened_at desc,e.id),'[]'::jsonb)
    into result from recent e left join public.profiles p on p.id=e.actor_id;
  return result;
end; $$;

create function public.leave_brief_access(p_brief uuid,p_workspace boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare target uuid; member_role text; actor uuid:=auth.uid(); actor_label text; affected integer;
begin
  if actor is null or not public.brief_access(p_brief) then raise insufficient_privilege; end if;
  select workspace_id into target from public.briefs where id=p_brief;
  perform 1 from public.workspaces where id=target for update;
  select role into member_role from public.workspace_members
    where workspace_id=target and user_id=actor for update;
  select coalesce(nullif(btrim(display_name),''),'Member '||left(actor::text,8)) into actor_label
    from public.profiles where id=actor;
  actor_label:=coalesce(actor_label,'Member '||left(actor::text,8));
  if p_workspace then
    if member_role is null then return jsonb_build_object('error','not_workspace_member'); end if;
    if member_role='owner' then return jsonb_build_object('error','owner_cannot_leave'); end if;
    insert into public.brief_activity_events(brief_id,actor_id,actor_name,action)
      select id,actor,actor_label,'left_workspace' from public.briefs where workspace_id=target;
    delete from public.brief_members m using public.briefs b where m.brief_id=b.id
      and b.workspace_id=target and m.user_id=actor;
    delete from public.workspace_members where workspace_id=target and user_id=actor;
  else
    if member_role is not null then return jsonb_build_object('error','workspace_access'); end if;
    delete from public.brief_members where brief_id=p_brief and user_id=actor;
    get diagnostics affected=row_count;
    if affected=0 then raise insufficient_privilege; end if;
    insert into public.brief_activity_events(brief_id,actor_id,actor_name,action)
      values(p_brief,actor,actor_label,'left_brief');
  end if;
  return jsonb_build_object('scope',case when p_workspace then 'workspace' else 'brief' end,'workspaceId',target);
end; $$;
revoke all on function public.brief_activity(uuid),public.leave_brief_access(uuid,boolean) from public,anon;
grant execute on function public.brief_activity(uuid),public.leave_brief_access(uuid,boolean) to authenticated;
commit;
