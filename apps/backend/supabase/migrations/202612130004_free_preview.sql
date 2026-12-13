-- Preview is included on every plan. Export and file access remain paid features.
begin;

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
    'files',account.plan<>'free','preview',true,'export',account.plan<>'free',
    'freeTemplate','Fashion shopping app',
    'briefLimit',cap,'briefsUsed',used,
    'briefsRemaining',case when cap is null then null else greatest(0,cap-used) end
  );
end; $$;

create or replace function public.plan_allows(p_feature text) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and (
    p_feature='preview' or (
      p_feature in ('files','export','templates')
      and coalesce((select plan<>'free' from public.account_plans where user_id=auth.uid()),false)
    )
  );
$$;

-- Remove the old restriction from the error message for callers of the feature RPC.
create or replace function public.require_plan_feature(p_feature text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  if not public.plan_allows(p_feature) then
    raise sqlstate 'PT402' using message=jsonb_build_object(
      'code','plan_required','feature',p_feature,
      'message',case p_feature
        when 'files' then 'File access is not available on the Free plan.'
        when 'export' then 'Export is not available on the Free plan.'
        when 'templates' then 'The Free plan includes one starter template.'
        else 'This feature is not available.' end
    )::text;
  end if;
end; $$;

-- Update future welcome guides without overwriting existing user edits.
do $guide$
declare definition text;
begin
  definition:=pg_get_functiondef('public.seed_workspace_welcome_brief(uuid)'::regprocedure);
  definition:=replace(definition,
    'Preview and export are unavailable on Free. Selecting Preview, visiting a preview URL, or choosing Export opens the plan modal instead. Your brief stays saved, editable, and shareable in the workspace. These features are planned for paid plans. There is no paid checkout yet; the plan comparison explains what is included and what is coming next.',
    'Preview is included on Free. Open Preview to review your saved brief. Copy a preview link from Share brief or People with access for signed-in people who already have access; new guests must first accept an invitation. Viewer and editor roles still apply. Export requires a paid plan and opens the plan modal. Free includes 5 briefs across your account.');
  definition:=replace(definition,'File-based Sources, preview, and export are locked.',
    'Preview is included. File-based Sources and export are locked.');
  execute definition;
end;
$guide$;

commit;
