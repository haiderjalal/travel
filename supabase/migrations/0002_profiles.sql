-- Profiles: one row per auth user, created automatically on sign-up.
-- Roles are deliberately NOT stored here (T012). Clients can never change
-- their own role because no role column exists and column-level grants below
-- allow updating only the safe fields.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) between 1 and 80),
  username text unique check (username ~ '^[a-z0-9_]{3,30}$'),
  preferred_locale text not null default 'en' check (preferred_locale in ('en', 'ur')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'Public-facing account details. One row per auth.users row. Roles live in a separate table (T012).';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create the profile when a user signs up. Runs as the owner so it can write
-- despite RLS; it takes no input from the client.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id)
  values (new.id);
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row-level security: deny by default, then allow only the owner.
alter table public.profiles enable row level security;

-- Remove the broad default grants, then add back only what is needed.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, username, preferred_locale) on public.profiles to authenticated;

create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
