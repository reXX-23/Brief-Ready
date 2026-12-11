-- Run ONCE in your Supabase project's SQL Editor before creating users.
-- Supabase Auth owns auth.users, password hashes, and sessions. Do not insert passwords here.
begin;

create table public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    display_name text not null default '' check (char_length(display_name) <= 100),
    created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

create policy profiles_select_own on public.profiles
    for select to authenticated using ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles
    for update to authenticated
    using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create function public.briefready_create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.profiles (id, display_name)
    values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 100));
    return new;
end;
$$;

revoke all on function public.briefready_create_profile() from public, anon, authenticated;

create trigger briefready_auth_user_created
    after insert on auth.users
    for each row execute function public.briefready_create_profile();

-- Include users created before this migration, without editing their auth records.
insert into public.profiles (id, display_name)
select id, left(coalesce(raw_user_meta_data ->> 'display_name', ''), 100)
from auth.users
on conflict (id) do nothing;

commit;
