-- ONE-TIME SUPER ADMIN SEED — run manually in the Supabase SQL editor.
-- Replace the placeholder email with the email you signed up with, then run.
-- Do NOT add this to the app. Do NOT commit your real email.

do $$
declare
  v_email text := 'your@email.com'; -- <-- REPLACE THIS BEFORE RUNNING
  v_user uuid;
  v_meta jsonb;
  v_name text;
  v_username text;
begin
  select id, coalesce(raw_user_meta_data, '{}'::jsonb)
  into v_user, v_meta
  from auth.users
  where lower(email) = lower(v_email);

  if v_user is null then
    raise exception 'No auth user found for %. Sign up in the app first, then run this script.', v_email;
  end if;

  -- The profile may not exist if the account was created before the migration.
  v_name := coalesce(nullif(v_meta ->> 'name', ''), split_part(v_email, '@', 1));
  v_username := coalesce(
    nullif(v_meta ->> 'username', ''),
    'user_' || replace(substr(v_user::text, 1, 8), '-', '')
  );
  insert into public.profiles (id, name, username)
  values (v_user, v_name, v_username)
  on conflict (id) do nothing;

  update public.profiles
  set role = 'super_admin',
      status = 'active',
      status_reason = null,
      status_set_by = null
  where id = v_user;

  insert into public.audit_logs (actor, target, action, reason, metadata)
  values (v_user, v_user, 'super_admin_seed', 'One-time manual promotion', jsonb_build_object('email', v_email));
end $$;

-- Verify:
-- select p.username, p.role, p.status
-- from public.profiles p
-- where p.id = (select id from auth.users where email = 'your@email.com');
