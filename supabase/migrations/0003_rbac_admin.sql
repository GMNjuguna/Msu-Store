-- Msu Store — role-based access control, moderation and audit log.
-- Run after 0001_initial.sql and 0002_conversation_upgrade.sql.

-- Profile role and status ----------------------------------------------------
alter table public.profiles
  add column if not exists role text not null default 'user'
    check (role in ('user', 'admin', 'super_admin')),
  add column if not exists status text not null default 'active'
    check (status in ('active', 'suspended', 'banned')),
  add column if not exists suspended_until timestamptz,
  add column if not exists status_reason text,
  add column if not exists status_set_by uuid references public.profiles(id) on delete set null;

-- Backfill profiles for auth users created before the trigger existed.
insert into public.profiles (id, name, username)
select
  u.id,
  coalesce(nullif(u.raw_user_meta_data ->> 'name', ''), split_part(u.email, '@', 1)),
  coalesce(
    nullif(u.raw_user_meta_data ->> 'username', ''),
    'user_' || replace(substr(u.id::text, 1, 8), '-', '')
  )
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

-- Listing moderation fields --------------------------------------------------
alter table public.products
  add column if not exists is_hidden boolean not null default false,
  add column if not exists removed_at timestamptz,
  add column if not exists removed_reason text;

-- Reports: richer workflow ---------------------------------------------------
alter table public.reports
  add column if not exists type text not null default 'user'
    check (type in ('listing', 'user', 'message', 'request')),
  add column if not exists status text not null default 'open'
    check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  add column if not exists assigned_to uuid references public.profiles(id) on delete set null,
  add column if not exists resolution_note text,
  add column if not exists conversation_id uuid references public.conversations(id) on delete cascade,
  add column if not exists message_id uuid references public.messages(id) on delete cascade,
  add column if not exists updated_at timestamptz not null default now();

-- Verification requests ------------------------------------------------------
create table if not exists public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('campus_email', 'vendor')),
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  review_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists verification_requests_status_idx on public.verification_requests (status, created_at desc);

-- Warnings -------------------------------------------------------------------
create table if not exists public.user_warnings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  warned_by uuid not null references public.profiles(id) on delete set null,
  reason text not null,
  created_at timestamptz not null default now()
);

-- Audit log (insert-only for everyone, including super admins) ---------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor uuid references public.profiles(id) on delete set null,
  target uuid,
  action text not null,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_actor_idx on public.audit_logs (actor, created_at desc);

-- Site settings use app_config from migration 0002.
-- Ensure commonly used keys exist.
insert into public.app_config (key, value) values
  ('categories', '["Books & Notes","Electronics","Clothing","Furniture","Home & Kitchen","Sports","Transport","Services","Other"]'::jsonb),
  ('announcement', '""'::jsonb),
  ('feature_toggles', '{"requests":false,"vendor_badges":false}'::jsonb)
on conflict (key) do nothing;

-- Helper functions -----------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('admin', 'super_admin')
      and status = 'active'
  );
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role = 'super_admin'
      and status = 'active'
  );
$$;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_super_admin() to anon, authenticated;

-- Internal audit writer (only callable from SECURITY DEFINER functions). -----
create or replace function public.write_audit(
  p_action text,
  p_target uuid default null,
  p_reason text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_logs (actor, target, action, reason, metadata)
  values (auth.uid(), p_target, p_action, p_reason, coalesce(p_metadata, '{}'::jsonb));
end;
$$;
revoke all on function public.write_audit(text, uuid, text, jsonb) from public, anon, authenticated;

-- Can the caller act on this target? -----------------------------------------
create or replace function public.can_act_on(p_target uuid)
returns boolean
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_target public.profiles;
begin
  if p_target is null or p_target = auth.uid() then return false; end if;
  select * into v_target from public.profiles where id = p_target;
  if not found then return false; end if;
  if public.is_super_admin() then return true; end if;
  if public.is_admin() and v_target.role = 'user' then return true; end if;
  return false;
end;
$$;
revoke all on function public.can_act_on(uuid) from public, anon, authenticated;

-- RLS ------------------------------------------------------------------------
alter table public.verification_requests enable row level security;
alter table public.user_warnings enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists "Admins read profiles" on public.profiles;
create policy "Admins read profiles" on public.profiles
  for select to authenticated using (public.is_admin());

drop policy if exists "Owner or admin reads verification requests" on public.verification_requests;
create policy "Owner or admin reads verification requests" on public.verification_requests
  for select to authenticated using (auth.uid() = user_id or public.is_admin());
drop policy if exists "Users create verification requests" on public.verification_requests;
create policy "Users create verification requests" on public.verification_requests
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Admins read warnings" on public.user_warnings;
create policy "Admins read warnings" on public.user_warnings
  for select to authenticated using (public.is_admin());
drop policy if exists "Users read own warnings" on public.user_warnings;
create policy "Users read own warnings" on public.user_warnings
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Admins read audit" on public.audit_logs;
create policy "Admins read audit" on public.audit_logs
  for select to authenticated using (public.is_admin());
-- No INSERT/UPDATE/DELETE policies: only SECURITY DEFINER RPCs write audit rows.

drop policy if exists "Anyone can read products" on public.products;
create policy "Anyone can read products" on public.products
  for select using (
    public.is_admin() or (coalesce(is_hidden, false) = false and removed_at is null)
  );

drop policy if exists "Admins read reports" on public.reports;
create policy "Admins read reports" on public.reports
  for select to authenticated using (public.is_admin());
drop policy if exists "Users read own reports" on public.reports;
create policy "Users read own reports" on public.reports
  for select to authenticated using (auth.uid() = reporter_id);

-- Column-level protection: users can never write role/status through the API.
revoke update on public.profiles from anon, authenticated;
grant update (name, avatar_url, phone, campus_area, last_seen_at, verified_at, campus_email)
  on public.profiles to authenticated;

-- Role management (super admin only, with hierarchy checks) ------------------
create or replace function public.set_user_role(
  p_target uuid,
  p_role text,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current text;
  v_supers integer;
begin
  if not public.is_super_admin() then raise exception 'Not allowed'; end if;
  if p_target = auth.uid() then raise exception 'You cannot change your own role'; end if;
  if p_role not in ('user', 'admin', 'super_admin') then raise exception 'Invalid role'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'A reason is required'; end if;

  select role into v_current from public.profiles where id = p_target;
  if not found then raise exception 'User not found'; end if;
  if v_current = 'super_admin' and p_role <> 'super_admin' then
    select count(*) into v_supers from public.profiles where role = 'super_admin' and status = 'active';
    if v_supers <= 1 then raise exception 'The last super admin cannot be demoted'; end if;
  end if;

  update public.profiles set role = p_role where id = p_target;
  perform public.write_audit('role_change', p_target, p_reason,
    jsonb_build_object('from', v_current, 'to', p_role));
end;
$$;
revoke all on function public.set_user_role(uuid, text, text) from public, anon, authenticated;
grant execute on function public.set_user_role(uuid, text, text) to authenticated;

-- Status management (admin acts only on regular users; super admin on anyone).
create or replace function public.set_user_status(
  p_target uuid,
  p_status text,
  p_until timestamptz default null,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current text;
  v_supers integer;
begin
  if not public.can_act_on(p_target) then raise exception 'Not allowed'; end if;
  if p_status not in ('active', 'suspended', 'banned') then raise exception 'Invalid status'; end if;
  if p_status <> 'active' and coalesce(trim(p_reason), '') = '' then
    raise exception 'A reason is required';
  end if;

  select role into v_current from public.profiles where id = p_target;
  if not found then raise exception 'User not found'; end if;
  if v_current = 'super_admin' and p_status <> 'active' then
    select count(*) into v_supers from public.profiles where role = 'super_admin' and status = 'active';
    if v_supers <= 1 then raise exception 'The last super admin cannot be suspended or banned'; end if;
  end if;

  update public.profiles
  set status = p_status,
      suspended_until = case when p_status = 'suspended' then p_until else null end,
      status_reason = p_reason,
      status_set_by = auth.uid()
  where id = p_target;

  perform public.write_audit('status_change', p_target, p_reason,
    jsonb_build_object('from_status', v_current, 'to_status', p_status));
end;
$$;
revoke all on function public.set_user_status(uuid, text, timestamptz, text) from public, anon, authenticated;
grant execute on function public.set_user_status(uuid, text, timestamptz, text) to authenticated;

-- Warn a user ----------------------------------------------------------------
create or replace function public.warn_user(p_target uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.can_act_on(p_target) then raise exception 'Not allowed'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'A reason is required'; end if;
  insert into public.user_warnings (user_id, warned_by, reason) values (p_target, auth.uid(), p_reason);
  insert into public.notifications (user_id, type, title, body)
  values (p_target, 'warning', 'You received a warning', p_reason);
  perform public.write_audit('user_warning', p_target, p_reason, '{}'::jsonb);
end;
$$;
revoke all on function public.warn_user(uuid, text) from public, anon, authenticated;
grant execute on function public.warn_user(uuid, text) to authenticated;

-- Moderation of listings -----------------------------------------------------
create or replace function public.moderate_product(p_product uuid, p_action text, p_reason text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_action not in ('hide', 'restore', 'remove') then raise exception 'Invalid action'; end if;
  if p_action in ('hide', 'remove') and coalesce(trim(p_reason), '') = '' then
    raise exception 'A reason is required';
  end if;
  select seller_id into v_owner from public.products where id = p_product;
  if not found then raise exception 'Listing not found'; end if;

  if p_action = 'hide' then
    update public.products set is_hidden = true, removed_at = null, removed_reason = p_reason where id = p_product;
  elsif p_action = 'restore' then
    update public.products set is_hidden = false, removed_at = null, removed_reason = null where id = p_product;
  else
    update public.products set is_hidden = true, removed_at = now(), removed_reason = p_reason where id = p_product;
  end if;

  if p_action in ('hide', 'remove') then
    insert into public.notifications (user_id, type, title, body)
    values (v_owner, 'moderation', 'Your listing was ' || p_action || 'd', p_reason);
  end if;
  perform public.write_audit('product_' || p_action, p_product, p_reason, '{}'::jsonb);
end;
$$;
revoke all on function public.moderate_product(uuid, text, text) from public, anon, authenticated;
grant execute on function public.moderate_product(uuid, text, text) to authenticated;

-- Reports workflow -----------------------------------------------------------
create or replace function public.update_report(
  p_report uuid,
  p_status text,
  p_note text,
  p_assign uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_status not in ('open', 'reviewing', 'resolved', 'dismissed') then raise exception 'Invalid status'; end if;
  if p_status in ('resolved', 'dismissed') and coalesce(trim(p_note), '') = '' then
    raise exception 'A resolution note is required';
  end if;
  update public.reports
  set status = p_status,
      resolution_note = coalesce(p_note, resolution_note),
      assigned_to = coalesce(p_assign, assigned_to),
      updated_at = now()
  where id = p_report;
  perform public.write_audit('report_' || p_status, p_report, p_note, '{}'::jsonb);
end;
$$;
revoke all on function public.update_report(uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.update_report(uuid, text, text, uuid) to authenticated;

-- Verification review --------------------------------------------------------
create or replace function public.review_verification(p_request uuid, p_approve boolean, p_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_type text;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  select user_id, type into v_user, v_type from public.verification_requests where id = p_request;
  if not found then raise exception 'Request not found'; end if;
  update public.verification_requests
  set status = case when p_approve then 'approved' else 'rejected' end,
      reviewed_by = auth.uid(), review_note = p_note, updated_at = now()
  where id = p_request;
  if p_approve and v_type = 'vendor' then
    -- vendor badge is stored in app_config-driven metadata; kept as a note here.
    perform public.write_audit('verification_approved', v_user, p_note, jsonb_build_object('type', v_type));
  end if;
  perform public.write_audit('verification_review', v_user, p_note,
    jsonb_build_object('type', v_type, 'approved', p_approve));
end;
$$;
revoke all on function public.review_verification(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.review_verification(uuid, boolean, text) to authenticated;

-- Site settings (super admin only) -------------------------------------------
create or replace function public.set_app_config(p_key text, p_value jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_super_admin() then raise exception 'Not allowed'; end if;
  insert into public.app_config (key, value) values (p_key, p_value)
  on conflict (key) do update set value = excluded.value;
  perform public.write_audit('setting_change', null, null, jsonb_build_object('key', p_key));
end;
$$;
revoke all on function public.set_app_config(text, jsonb) from public, anon, authenticated;
grant execute on function public.set_app_config(text, jsonb) to authenticated;

-- Meetup spots are admin-managed (super admin only). -------------------------
drop policy if exists "Super admins manage meetup spots" on public.meetup_spots;
create policy "Super admins manage meetup spots" on public.meetup_spots
  for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

-- Suspended/banned users are blocked from posting, messaging and offers ------
create or replace function public.assert_active_user()
returns void
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_profile public.profiles;
begin
  select * into v_profile from public.profiles where id = auth.uid();
  if not found or v_profile.status = 'banned' then
    raise exception 'This account is banned. Contact support.';
  end if;
  if v_profile.status = 'suspended' and (v_profile.suspended_until is null or v_profile.suspended_until > now()) then
    raise exception 'This account is suspended until %', v_profile.suspended_until;
  end if;
end;
$$;
revoke all on function public.assert_active_user() from public, anon, authenticated;
grant execute on function public.assert_active_user() to authenticated;

-- Guard writes on the core tables through triggers. --------------------------
create or replace function public.guard_active_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.assert_active_user();
  return new;
end;
$$;

drop trigger if exists guard_products_write on public.products;
create trigger guard_products_write before insert or update on public.products
  for each row execute function public.guard_active_write();
drop trigger if exists guard_messages_write on public.messages;
create trigger guard_messages_write before insert on public.messages
  for each row execute function public.guard_active_write();
drop trigger if exists guard_offers_write on public.offers;
create trigger guard_offers_write before insert on public.offers
  for each row execute function public.guard_active_write();

-- Super admin: delete a user's application data (auth user must be removed in dashboard).
create or replace function public.delete_user_data(p_target uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_supers integer;
begin
  if not public.is_super_admin() then raise exception 'Not allowed'; end if;
  if p_target = auth.uid() then raise exception 'You cannot delete your own data'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'A reason is required'; end if;
  select role into v_role from public.profiles where id = p_target;
  if not found then raise exception 'User not found'; end if;
  if v_role = 'super_admin' then
    select count(*) into v_supers from public.profiles where role = 'super_admin' and status = 'active';
    if v_supers <= 1 then raise exception 'The last super admin cannot be deleted'; end if;
  end if;

  delete from public.messages where sender_id = p_target;
  delete from public.offers where made_by = p_target;
  delete from public.meetups where proposed_by = p_target;
  delete from public.products where seller_id = p_target;
  delete from public.reports where reporter_id = p_target;
  delete from public.notifications where user_id = p_target;
  update public.profiles
  set status = 'banned', status_reason = p_reason, status_set_by = auth.uid()
  where id = p_target;
  perform public.write_audit('user_data_deleted', p_target, p_reason, '{}'::jsonb);
end;
$$;
revoke all on function public.delete_user_data(uuid, text) from public, anon, authenticated;
grant execute on function public.delete_user_data(uuid, text) to authenticated;

-- Log an admin's access to a reported conversation.
create or replace function public.log_report_view(p_report uuid, p_conversation uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if not exists (select 1 from public.reports where id = p_report and conversation_id = p_conversation) then
    raise exception 'Report is not linked to that conversation';
  end if;
  perform public.write_audit('reported_conversation_viewed', p_conversation, null,
    jsonb_build_object('report_id', p_report));
end;
$$;
revoke all on function public.log_report_view(uuid, uuid) from public, anon, authenticated;
grant execute on function public.log_report_view(uuid, uuid) to authenticated;

notify pgrst, 'reload schema';
