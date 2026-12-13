-- Images saved in brief details are available on Free. AI file analysis stays paid.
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
    'files',account.plan<>'free','briefImages',true,'preview',true,'export',account.plan<>'free',
    'freeTemplate','Fashion shopping app',
    'briefLimit',cap,'briefsUsed',used,
    'briefsRemaining',case when cap is null then null else greatest(0,cap-used) end
  );
end; $$;

create or replace function public.plan_allows(p_feature text) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and (
    p_feature in ('preview','briefImages') or (
      p_feature in ('files','export','templates')
      and coalesce((select plan<>'free' from public.account_plans where user_id=auth.uid()),false)
    )
  );
$$;

-- Existing workspace/brief membership policies continue to restrict every object.
-- The image folder also works during Storage's permission check before metadata is written.
alter policy account_file_insert on storage.objects with check (
  bucket_id<>'workspace-files' or public.plan_allows('files') or (
    public.plan_allows('briefImages') and (storage.foldername(name))[3]='images'
    and (metadata->>'mimetype' is null or metadata->>'mimetype' in
      ('image/png','image/jpeg','image/webp','image/gif'))
  )
);
alter policy account_file_read on storage.objects using (
  bucket_id<>'workspace-files' or public.plan_allows('files') or (
    public.plan_allows('briefImages') and metadata->>'mimetype' in
      ('image/png','image/jpeg','image/webp','image/gif')
  )
);

create or replace function public.check_brief_plan() returns trigger
language plpgsql security definer set search_path='' as $$
declare previous_files jsonb:='[]'; current_files jsonb; previous_template text;
begin
  if auth.uid() is null then return new; end if;
  if tg_op='UPDATE' then
    select coalesce(jsonb_agg(file),'[]'::jsonb) into previous_files
      from jsonb_array_elements(public.brief_file_references(old.document)) file
      where file->>'kind' is distinct from 'image';
    previous_template:=old.document->>'templateName';
  end if;
  select coalesce(jsonb_agg(file),'[]'::jsonb) into current_files
    from jsonb_array_elements(public.brief_file_references(new.document)) file
    where file->>'kind' is distinct from 'image';
  if not (current_files<@previous_files) then
    perform public.require_plan_feature('files');
  end if;
  if coalesce(new.document->>'templateName','') not in ('','Fashion shopping app')
    and (new.document->>'templateName') is distinct from previous_template then
    perform public.require_plan_feature('templates');
  end if;
  return new;
end; $$;

commit;
