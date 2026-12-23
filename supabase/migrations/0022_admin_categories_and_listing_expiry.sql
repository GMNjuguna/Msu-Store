-- Msu Store — admin categories, 31-day listing expiry and system bills.
-- Run after 0020_neutral_verification_wording.sql. Safe to re-run.

-- Allow trusted server/SQL Editor writes (auth.uid() is null) while still
-- blocking banned or suspended authenticated users on products/messages/offers.
create or replace function public.assert_active_user()
returns void
language plpgsql
security definer
stable
set search_path = ''
as $$
declare
  v_status text;
begin
  if auth.uid() is null then return; end if;
  select status into v_status from public.profiles where id = auth.uid();
  if not found or v_status = 'banned' then
    raise exception 'This account is banned. Contact support.';
  end if;
  if v_status = 'suspended' and exists (
    select 1 from public.profiles
    where id = auth.uid() and (suspended_until is null or suspended_until > now())
  ) then
    raise exception 'This account is suspended.';
  end if;
end;
$$;
revoke all on function public.assert_active_user() from public, anon;
grant execute on function public.assert_active_user() to authenticated;

-- 1. Admin categories --------------------------------------------------------
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('user','admin','super_admin','finance_admin','support_admin','developer_admin'));

create or replace function public.is_admin()
returns boolean language sql security definer stable set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('admin','super_admin','support_admin','developer_admin')
      and status = 'active'
  );
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.is_finance_admin()
returns boolean language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.profiles
    where id = auth.uid() and role in ('finance_admin','super_admin') and status = 'active');
$$;
create or replace function public.is_support_admin()
returns boolean language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.profiles
    where id = auth.uid() and role in ('support_admin','admin','super_admin') and status = 'active');
$$;
create or replace function public.is_developer_admin()
returns boolean language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.profiles
    where id = auth.uid() and role in ('developer_admin','super_admin') and status = 'active');
$$;
revoke all on function public.is_finance_admin(), public.is_support_admin(), public.is_developer_admin() from public, anon;
grant execute on function public.is_finance_admin(), public.is_support_admin(), public.is_developer_admin() to authenticated;

-- Super admin only; self-change and last-super-admin demotion remain blocked.
create or replace function public.set_user_role(p_target uuid, p_role text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_current text;
  v_supers integer;
begin
  if not public.is_super_admin() then raise exception 'Not allowed'; end if;
  if p_target = auth.uid() then raise exception 'You cannot change your own role'; end if;
  if p_role not in ('user','admin','super_admin','finance_admin','support_admin','developer_admin') then
    raise exception 'Invalid role';
  end if;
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
revoke all on function public.set_user_role(uuid, text, text) from public, anon;
grant execute on function public.set_user_role(uuid, text, text) to authenticated;

-- 2. Listings expire 31 days after posting -----------------------------------
alter table public.products
  add column if not exists expires_at timestamptz not null default (now() + interval '31 days'),
  add column if not exists expired_notified_at timestamptz;

update public.products
  set expires_at = coalesce(created_at, now()) + interval '31 days'
  where expires_at is null or expires_at = now() + interval '31 days';

create index if not exists products_expires_idx on public.products (expires_at)
  where expired_notified_at is null;

drop policy if exists "Anyone can read products" on public.products;
create policy "Anyone can read products" on public.products
  for select using (
    public.is_admin() or (
      coalesce(is_hidden, false) = false
      and removed_at is null
      and status = 'available'
      and (expires_at is null or expires_at > now())
    )
  );

-- Server-only expiry job. Hides expired listings and notifies owners once.
create or replace function public.expire_old_listings()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_row record;
begin
  for v_row in
    select id, seller_id, title from public.products
    where expires_at < now()
      and expired_notified_at is null
      and removed_at is null
    limit 100
  loop
    update public.products
      set is_hidden = true,
          removed_at = now(),
          removed_reason = 'Listing expired after 31 days',
          expired_notified_at = now()
    where id = v_row.id;

    insert into public.notifications (user_id, type, title, body)
    values (v_row.seller_id, 'listing', 'Your listing expired',
            '“' || v_row.title || '” reached its 31-day limit and is no longer visible. Post it again if it is still available.');
  end loop;
end;
$$;
revoke all on function public.expire_old_listings() from public, anon, authenticated;
grant execute on function public.expire_old_listings() to service_role;

-- 3. Finance Admin: strictly read-only bookkeeping ---------------------------
-- Finance Admin is intentionally excluded from is_admin(), so it cannot use
-- moderation, user-management or verification RPCs. It can only read records
-- needed to build accounts/PDF reports.
drop policy if exists "Finance reads profiles" on public.profiles;
create policy "Finance reads profiles" on public.profiles
  for select to authenticated using (public.is_finance_admin());

drop policy if exists "Finance reads products" on public.products;
create policy "Finance reads products" on public.products
  for select to authenticated using (public.is_finance_admin());

drop policy if exists "Finance reads reports" on public.reports;
create policy "Finance reads reports" on public.reports
  for select to authenticated using (public.is_finance_admin());

drop policy if exists "Finance reads support tickets" on public.support_tickets;
create policy "Finance reads support tickets" on public.support_tickets
  for select to authenticated using (public.is_finance_admin());

drop policy if exists "Finance reads audit logs" on public.audit_logs;
create policy "Finance reads audit logs" on public.audit_logs
  for select to authenticated using (public.is_finance_admin());

notify pgrst, 'reload schema';
