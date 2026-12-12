-- Account-level Free entitlements. Apply after all previous workspace migrations.
begin;

create table if not exists public.account_plans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','premium','pro','team')),
  prompt_allowance integer not null default 2 check (prompt_allowance >= 0),
  prompts_used integer not null default 0 check (prompts_used >= 0),
  bonus_claimed_at timestamptz,
  intro_seen_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.account_plans enable row level security;
revoke all on public.account_plans from public, anon, authenticated;
grant select on public.account_plans to authenticated;
create policy account_plan_read on public.account_plans for select to authenticated
  using (user_id = (select auth.uid()));

create table public.ai_prompt_reservations (
  user_id uuid not null references auth.users(id) on delete cascade,
  request_key text not null check (char_length(request_key) between 1 and 160),
  secret_hash text not null,
  state text not null check (state in ('charged','refunded')),
  primary key (user_id,request_key)
);
alter table public.ai_prompt_reservations enable row level security;
revoke all on public.ai_prompt_reservations from public, anon, authenticated;

create function public.account_created_free_plan() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.account_plans(user_id) values(new.id) on conflict do nothing;
  return new;
end; $$;
revoke all on function public.account_created_free_plan() from public,anon,authenticated;
create trigger account_created_free_plan after insert on auth.users
  for each row execute function public.account_created_free_plan();
insert into public.account_plans(user_id) select id from auth.users on conflict do nothing;

create function public.account_plan() returns jsonb
language plpgsql security definer set search_path='' as $$
declare account public.account_plans; actor uuid:=auth.uid();
begin
  if actor is null then raise insufficient_privilege; end if;
  insert into public.account_plans(user_id) values(actor) on conflict do nothing;
  select * into account from public.account_plans where user_id=actor;
  return jsonb_build_object(
    'plan',account.plan,'promptLimit',account.prompt_allowance,
    'promptsUsed',account.prompts_used,
    'promptsRemaining',greatest(0,account.prompt_allowance-account.prompts_used),
    'bonusAvailable',account.plan='free' and account.bonus_claimed_at is null
      and account.prompts_used>=account.prompt_allowance,
    'bonusClaimed',account.bonus_claimed_at is not null,
    'introSeen',account.intro_seen_at is not null,
    'files',account.plan<>'free','preview',account.plan<>'free','export',account.plan<>'free',
    'freeTemplate','Fashion shopping app'
  );
end; $$;

create function public.plan_allows(p_feature text) returns boolean
language sql stable security definer set search_path='' as $$
  select coalesce((select plan<>'free' from public.account_plans where user_id=auth.uid()),false)
    and p_feature in ('files','preview','export','templates');
$$;

create function public.require_plan_feature(p_feature text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  if not public.plan_allows(p_feature) then
    raise sqlstate 'PT402' using message=jsonb_build_object(
      'code','plan_required','feature',p_feature,
      'message',case p_feature
        when 'files' then 'File access is not available on the Free plan.'
        when 'preview' then 'Preview is not available on the Free plan.'
        when 'export' then 'Export is not available on the Free plan.'
        else 'The Free plan includes one starter template.' end
    )::text;
  end if;
end; $$;

create function public.mark_plan_intro_seen() returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  perform public.account_plan();
  update public.account_plans set intro_seen_at=coalesce(intro_seen_at,now())
    where user_id=auth.uid();
  return public.account_plan();
end; $$;

create function public.claim_free_prompt_bonus() returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  perform public.account_plan();
  update public.account_plans set prompt_allowance=prompt_allowance+2,bonus_claimed_at=now()
    where user_id=auth.uid() and plan='free' and bonus_claimed_at is null
      and prompts_used>=prompt_allowance;
  return public.account_plan();
end; $$;

create function public.reserve_ai_prompt(p_key text,p_secret text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare account public.account_plans; reservation public.ai_prompt_reservations;
begin
  if char_length(p_secret) not between 32 and 128 or p_secret is null
    or char_length(p_key) not between 1 and 160 or p_key is null then
    raise check_violation; end if;
  perform public.account_plan();
  select * into account from public.account_plans where user_id=auth.uid() for update;
  select * into reservation from public.ai_prompt_reservations
    where user_id=auth.uid() and request_key=p_key;
  if found then
    if reservation.secret_hash<>encode(sha256(convert_to(p_secret,'UTF8')),'hex') then
      raise insufficient_privilege; end if;
    if reservation.state='charged' then return public.account_plan(); end if;
  end if;
  if account.plan='free' and account.prompts_used>=account.prompt_allowance then
    raise sqlstate 'PT402' using message=jsonb_build_object(
      'code','plan_required','feature','prompts',
      'message','You have used your Free AI prompts. Manual and MCP briefs remain unlimited.'
    )::text;
  end if;
  insert into public.ai_prompt_reservations(user_id,request_key,secret_hash,state)
    values(auth.uid(),p_key,encode(sha256(convert_to(p_secret,'UTF8')),'hex'),'charged')
    on conflict(user_id,request_key) do update set state='charged';
  update public.account_plans set prompts_used=prompts_used+1 where user_id=auth.uid();
  return public.account_plan();
end; $$;

-- A refund requires an unexposed random worker secret, not the public job ID.
create function public.refund_ai_prompt(p_key text,p_secret text) returns void
language plpgsql security definer set search_path='' as $$
declare refunded integer;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  perform 1 from public.account_plans where user_id=auth.uid() for update;
  update public.ai_prompt_reservations set state='refunded'
    where user_id=auth.uid() and request_key=p_key and state='charged'
      and secret_hash=encode(sha256(convert_to(p_secret,'UTF8')),'hex');
  get diagnostics refunded=row_count;
  if refunded=1 then
    update public.account_plans set prompts_used=greatest(0,prompts_used-1)
      where user_id=auth.uid();
  end if;
end; $$;

revoke all on function public.account_plan(),public.plan_allows(text),
  public.require_plan_feature(text),public.mark_plan_intro_seen(),
  public.claim_free_prompt_bonus(),public.reserve_ai_prompt(text,text),
  public.refund_ai_prompt(text,text) from public,anon;
grant execute on function public.account_plan(),public.plan_allows(text),
  public.require_plan_feature(text),public.mark_plan_intro_seen(),
  public.claim_free_prompt_bonus(),public.reserve_ai_prompt(text,text),
  public.refund_ai_prompt(text,text) to authenticated;

-- Restrictive policies supplement existing membership/guest checks.
create policy account_file_read on storage.objects as restrictive for select to authenticated
  using(bucket_id<>'workspace-files' or public.plan_allows('files'));
create policy account_file_insert on storage.objects as restrictive for insert to authenticated
  with check(bucket_id<>'workspace-files' or public.plan_allows('files'));
create policy account_file_update on storage.objects as restrictive for update to authenticated
  using(bucket_id<>'workspace-files' or public.plan_allows('files'))
  with check(bucket_id<>'workspace-files' or public.plan_allows('files'));
create policy account_sources_read on public.workspace_sources as restrictive
  for select to authenticated using(public.plan_allows('files'));

create function public.brief_file_references(p_document jsonb) returns jsonb
language sql immutable set search_path='' as $$
  select coalesce(jsonb_agg(file),'[]'::jsonb)
  from jsonb_array_elements(case when jsonb_typeof(p_document->'questions')='array'
    then p_document->'questions' else '[]'::jsonb end) question,
    jsonb_array_elements(coalesce(question->'attachments','[]'::jsonb)) file;
$$;
revoke all on function public.brief_file_references(jsonb) from public,anon,authenticated;

create function public.check_brief_plan() returns trigger
language plpgsql security definer set search_path='' as $$
declare previous_files jsonb:='[]'; previous_template text;
begin
  -- Migration/trigger seeds have no signed-in actor and run as the database owner.
  if auth.uid() is null then return new; end if;
  if tg_op='UPDATE' then
    previous_files:=public.brief_file_references(old.document);
    previous_template:=old.document->>'templateName';
  end if;
  if not (public.brief_file_references(new.document)<@previous_files) then
    perform public.require_plan_feature('files');
  end if;
  if coalesce(new.document->>'templateName','') not in ('','Fashion shopping app')
    and (new.document->>'templateName') is distinct from previous_template then
    perform public.require_plan_feature('templates');
  end if;
  return new;
end; $$;
revoke all on function public.check_brief_plan() from public,anon,authenticated;
create trigger check_brief_plan before insert or update of document on public.briefs
  for each row execute function public.check_brief_plan();

create function public.check_source_plan() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is not null then perform public.require_plan_feature('files'); end if;
  return new;
end; $$;
revoke all on function public.check_source_plan() from public,anon,authenticated;
create trigger check_source_plan before insert on public.workspace_sources
  for each row execute function public.check_source_plan();

commit;
