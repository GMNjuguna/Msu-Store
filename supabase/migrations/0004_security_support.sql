-- Msu Store — security advisor fixes, support tickets and public-market rules.
-- Run after 0003_rbac_admin.sql.

-- 1. Public profile view respects the caller's RLS and column privileges. ----
drop view if exists public.public_profiles;
create view public.public_profiles with (security_invoker = true) as
  select id, name, username, avatar_url, campus_area, created_at, verified_at
  from public.profiles;
grant select on public.public_profiles to anon, authenticated;

-- Column-level protection: only public columns are readable through the API.
revoke select on public.profiles from anon, authenticated;
grant select (id, name, username, avatar_url, campus_area, created_at, verified_at)
  on public.profiles to anon, authenticated;

drop policy if exists "Public profiles" on public.profiles;
create policy "Public profiles" on public.profiles
  for select to anon, authenticated using (status = 'active');

-- Owner private profile access (audited-free, owner only). ------------------
create or replace function public.get_my_profile()
returns jsonb
language sql
security definer
stable
set search_path = ''
as $$
  select to_jsonb(p) from public.profiles p where p.id = auth.uid();
$$;
revoke all on function public.get_my_profile() from public, anon;
grant execute on function public.get_my_profile() to authenticated;

-- Admin private profile access, logged in the audit log. --------------------
create or replace function public.admin_get_user_private(p_target uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  select jsonb_build_object(
    'id', p.id, 'phone', p.phone, 'campus_email', p.campus_email,
    'role', p.role, 'status', p.status, 'status_reason', p.status_reason,
    'suspended_until', p.suspended_until, 'last_seen_at', p.last_seen_at
  ) into v_result from public.profiles p where p.id = p_target;
  if v_result is null then raise exception 'User not found'; end if;
  perform public.write_audit('admin_private_profile_view', p_target, null, '{}'::jsonb);
  return v_result;
end;
$$;
revoke all on function public.admin_get_user_private(uuid) from public, anon;
grant execute on function public.admin_get_user_private(uuid) to authenticated;

-- Admin user list (only fields admins are allowed to see). ------------------
create or replace function public.admin_list_users()
returns setof jsonb
language plpgsql
security definer
stable
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return query
  select jsonb_build_object(
    'id', p.id, 'name', p.name, 'username', p.username,
    'avatar_url', p.avatar_url, 'campus_area', p.campus_area,
    'created_at', p.created_at, 'role', p.role, 'status', p.status,
    'verified_at', p.verified_at
  ) from public.profiles p order by p.created_at desc limit 200;
end;
$$;
revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

-- 2. Tighten helper functions. ----------------------------------------------
alter function public.is_admin() set search_path = '';
alter function public.is_super_admin() set search_path = '';
revoke all on function public.is_admin() from public, anon;
revoke all on function public.is_super_admin() from public, anon;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_super_admin() to anon, authenticated;

-- 3. Public marketplace hides sold/hidden/removed listings. -----------------
drop policy if exists "Anyone can read products" on public.products;
create policy "Anyone can read products" on public.products
  for select using (
    public.is_admin() or (
      coalesce(is_hidden, false) = false
      and removed_at is null
      and status = 'available'
    )
  );

-- 4. Support tickets --------------------------------------------------------
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default (
    'MSU-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(gen_random_uuid()::text, 1, 6))
  ),
  user_id uuid references public.profiles(id) on delete set null,
  name text not null,
  email text not null,
  topic text not null check (topic in ('account', 'listing', 'safety', 'bug', 'other')),
  message text not null check (char_length(message) between 5 and 3000),
  attachment text,
  status text not null default 'new' check (status in ('new', 'in_progress', 'resolved')),
  internal_note text not null default '',
  reply text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.support_tickets enable row level security;

drop policy if exists "Anyone can create support tickets" on public.support_tickets;
create policy "Anyone can create support tickets" on public.support_tickets
  for insert to anon, authenticated with check (true);
drop policy if exists "Users read own support tickets" on public.support_tickets;
create policy "Users read own support tickets" on public.support_tickets
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Admins manage support tickets" on public.support_tickets;
create policy "Admins manage support tickets" on public.support_tickets
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.reply_support_ticket(
  p_id uuid, p_status text, p_reply text, p_note text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_status not in ('new', 'in_progress', 'resolved') then raise exception 'Invalid status'; end if;
  update public.support_tickets
  set status = p_status, reply = coalesce(p_reply, reply),
      internal_note = coalesce(p_note, internal_note), updated_at = now()
  where id = p_id;
  perform public.write_audit('support_ticket_update', p_id, null,
    jsonb_build_object('status', p_status));
end;
$$;
revoke all on function public.reply_support_ticket(uuid, text, text, text) from public, anon;
grant execute on function public.reply_support_ticket(uuid, text, text, text) to authenticated;

-- 5. Indexes used by RLS and common queries. --------------------------------
create index if not exists reports_product_idx on public.reports (product_id);
create index if not exists reports_user_idx on public.reports (user_id);
create index if not exists reports_assigned_idx on public.reports (assigned_to);
create index if not exists notifications_conversation_idx on public.notifications (conversation_id);
create index if not exists offers_product_idx on public.offers (product_id);
create index if not exists offers_made_by_idx on public.offers (made_by);
create index if not exists meetups_spot_idx on public.meetups (spot_id);
create index if not exists reviews_deal_idx on public.reviews (deal_id);
create index if not exists support_tickets_user_idx on public.support_tickets (user_id, created_at desc);
create index if not exists support_tickets_status_idx on public.support_tickets (status, created_at desc);

-- Direct links to sold/hidden items show a friendly page, not a 404.
create or replace function public.get_product_status(p_id uuid)
returns text
language sql
security definer
stable
set search_path = ''
as $$
  select status from public.products where id = p_id;
$$;
revoke all on function public.get_product_status(uuid) from public, anon;
grant execute on function public.get_product_status(uuid) to anon, authenticated;

-- Admin user detail (public + private fields) through an audited function.
create or replace function public.admin_get_user_detail(p_target uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  select jsonb_build_object(
    'id', p.id, 'name', p.name, 'username', p.username,
    'avatar_url', p.avatar_url, 'campus_area', p.campus_area,
    'created_at', p.created_at, 'verified_at', p.verified_at,
    'role', p.role, 'status', p.status,
    'suspended_until', p.suspended_until, 'status_reason', p.status_reason
  ) into v_result from public.profiles p where p.id = p_target;
  if v_result is null then raise exception 'User not found'; end if;
  perform public.write_audit('admin_user_detail_view', p_target, null, '{}'::jsonb);
  return v_result;
end;
$$;
revoke all on function public.admin_get_user_detail(uuid) from public, anon;
grant execute on function public.admin_get_user_detail(uuid) to authenticated;

notify pgrst, 'reload schema';
