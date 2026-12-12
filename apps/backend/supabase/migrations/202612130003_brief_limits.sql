-- Account-wide retained brief limits. Welcome guides are excluded.
begin;

alter table public.briefs add column is_welcome boolean not null default false;
create index briefs_account_limit_idx on public.briefs(created_by) where not is_welcome;

-- Identify the original seeded guide from its first saved version, even after edits.
update public.briefs b set is_welcome=true
where exists(select 1 from public.brief_versions v where v.brief_id=b.id and v.version=1
  and v.document->>'title'='Welcome to BriefReady'
  and v.document->>'request'='Your hands-on guide to turning an idea into a clear brief. Open any detail to read its instructions, try an edit, and make this workspace your own.'
  and v.document->'questions' @> '[{"id":"welcome-request"},{"id":"welcome-delete"}]');

create function public.account_brief_limit(p_plan text) returns integer
language sql immutable set search_path='' as $$
  select case p_plan when 'free' then 5 when 'premium' then 20 else null end;
$$;
revoke all on function public.account_brief_limit(text) from public,anon,authenticated;

create or replace function public.account_plan() returns jsonb
language plpgsql security definer set search_path='' as $$
declare account public.account_plans; actor uuid:=auth.uid(); used integer; cap integer;
begin
  if actor is null then raise insufficient_privilege; end if;
  insert into public.account_plans(user_id) values(actor) on conflict do nothing;
  select * into account from public.account_plans where user_id=actor;
  select count(*) into used from public.briefs where created_by=actor and not is_welcome;
  cap:=public.account_brief_limit(account.plan);
  return jsonb_build_object(
    'plan',account.plan,'promptLimit',account.prompt_allowance,
    'promptsUsed',account.prompts_used,
    'promptsRemaining',greatest(0,account.prompt_allowance-account.prompts_used),
    'bonusAvailable',account.plan='free' and account.bonus_claimed_at is null
      and account.prompts_used>=account.prompt_allowance,
    'bonusClaimed',account.bonus_claimed_at is not null,
    'introSeen',account.intro_seen_at is not null,
    'files',account.plan<>'free','preview',account.plan<>'free','export',account.plan<>'free',
    'freeTemplate','Fashion shopping app',
    'briefLimit',cap,'briefsUsed',used,
    'briefsRemaining',case when cap is null then null else greatest(0,cap-used) end
  );
end; $$;

create function public.check_account_brief_limit() returns trigger
language plpgsql security definer set search_path='' as $$
declare account public.account_plans; used integer; cap integer;
begin
  if tg_op='UPDATE' then
    new.created_by:=old.created_by;
    new.is_welcome:=old.is_welcome;
    return new;
  end if;
  -- Only the private workspace insert trigger can seed an exempt welcome guide.
  new.is_welcome:=pg_trigger_depth()>1
    and new.document->>'title'='Welcome to BriefReady'
    and coalesce(new.document->'questions' @> '[{"id":"welcome-request"},{"id":"welcome-delete"}]',false);
  if new.is_welcome then return new; end if;
  insert into public.account_plans(user_id) values(new.created_by) on conflict do nothing;
  -- Serialize creates across workspaces, including manual, AI, and MCP writes.
  select * into account from public.account_plans where user_id=new.created_by for update;
  cap:=public.account_brief_limit(account.plan);
  if cap is null then return new; end if;
  select count(*) into used from public.briefs
    where created_by=new.created_by and not is_welcome;
  if used>=cap then
    raise sqlstate 'PT402' using message=jsonb_build_object(
      'code','plan_required','feature','briefs',
      'message',format('Your %s plan includes %s briefs across your account. Delete a brief to free a slot.',initcap(account.plan),cap)
    )::text;
  end if;
  return new;
end; $$;
revoke all on function public.check_account_brief_limit() from public,anon,authenticated;
create trigger check_account_brief_limit before insert or update on public.briefs
  for each row execute function public.check_account_brief_limit();

-- Refresh instructions in future welcome copies; leave existing edited guides alone.
do $guide$
declare definition text;
begin
  definition:=pg_get_functiondef('public.seed_workspace_welcome_brief(uuid)'::regprocedure);
  definition:=replace(definition,
    'Manual brief creation and MCP brief editing remain unlimited.',
    'Free supports up to 5 briefs across your account, created manually, from templates, or through MCP. Editing saved briefs does not use AI prompts.');
  definition:=replace(definition,'unlimited manual and MCP briefs','5 briefs with manual and MCP editing');
  execute definition;
end;
$guide$;

commit;
