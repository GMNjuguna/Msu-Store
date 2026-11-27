-- Msu Store — account existence check for auth UX.
-- SECURITY DEFINER so the browser cannot query auth.users directly.

create or replace function public.account_exists(p_email text)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1 from auth.users where lower(email) = lower(trim(p_email))
  );
$$;

revoke all on function public.account_exists(text) from public, anon;
grant execute on function public.account_exists(text) to anon, authenticated;

-- Own-profile update through an audited-free security definer function.
-- Column privileges intentionally block direct client updates of role/status,
-- so everything the user is allowed to edit goes through this function.
create or replace function public.update_my_profile(
  p_name text,
  p_username text,
  p_phone text,
  p_campus_area text,
  p_avatar_url text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Name is required'; end if;
  if p_username !~ '^[a-z][a-z0-9_]{2,19}$' then raise exception 'Invalid username'; end if;
  if exists (
    select 1 from public.profiles
    where lower(username) = lower(p_username) and id <> auth.uid()
  ) then raise exception 'Username taken'; end if;

  update public.profiles
  set name = trim(p_name),
      username = lower(p_username),
      phone = nullif(trim(coalesce(p_phone, '')), ''),
      campus_area = nullif(trim(coalesce(p_campus_area, '')), ''),
      avatar_url = nullif(trim(coalesce(p_avatar_url, '')), '')
  where id = auth.uid();
end;
$$;
revoke all on function public.update_my_profile(text, text, text, text, text) from public, anon;
grant execute on function public.update_my_profile(text, text, text, text, text) to authenticated;

-- Also allow direct username updates for other approved client paths.
grant update (username) on public.profiles to authenticated;

notify pgrst, 'reload schema';
