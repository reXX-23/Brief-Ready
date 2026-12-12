-- Apply once in Supabase SQL Editor, after 202612110001_auth_profiles.sql.
-- Adds durable account setup to the existing user-owned profile row.
begin;

alter table public.profiles
    add column date_of_birth date,
    add column professional_role text,
    add column workspace_name text,
    add column onboarding_completed_at timestamptz,
    add column updated_at timestamptz not null default now();

alter table public.profiles
    add constraint profiles_dob_not_future
        check (date_of_birth is null or date_of_birth <= current_date),
    add constraint profiles_professional_role_valid
        check (professional_role is null or professional_role in (
            'Freelancer', 'Designer', 'Developer', 'Founder', 'Agency', 'Marketer',
            'Product manager', 'Project manager', 'Consultant', 'Creator', 'Student', 'Other'
        )),
    add constraint profiles_workspace_name_valid
        check (workspace_name is null or (
            char_length(btrim(workspace_name)) between 1 and 80
        )),
    add constraint profiles_completed_setup_valid
        check (onboarding_completed_at is null or (
            char_length(btrim(display_name)) > 0
            and date_of_birth is not null
            and professional_role is not null
            and workspace_name is not null
        ));

create function public.briefready_touch_profile()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

revoke all on function public.briefready_touch_profile() from public, anon, authenticated;
create trigger briefready_profile_updated
    before update on public.profiles
    for each row execute function public.briefready_touch_profile();

-- The existing own-profile RLS policies remain in effect.
-- The role below describes a profession; it grants no application permissions.
revoke update on public.profiles from authenticated;
grant update (
    display_name, date_of_birth, professional_role, workspace_name, onboarding_completed_at
) on public.profiles to authenticated;

commit;
