-- Msu Store — finance report accuracy, read-only deal access and audit dedupe.
-- Run after 0022_admin_categories_and_listing_expiry.sql. Safe to re-run.

-- 1. Exact date a listing was marked sold -------------------------------------
alter table public.products
  add column if not exists sold_at timestamptz;

update public.products p
  set sold_at = coalesce(
    (select d.completed_at from public.deals d
     where d.product_id = p.id and d.completed_at is not null
     order by d.completed_at desc limit 1),
    p.updated_at
  )
  where p.status = 'sold' and p.sold_at is null;

create or replace function public.set_product_sold_at()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.status = 'sold' and old.status is distinct from 'sold' and new.sold_at is null then
    new.sold_at := now();
  end if;
  if new.status <> 'sold' then
    new.sold_at := null;
  end if;
  return new;
end;
$$;
drop trigger if exists products_sold_at on public.products;
create trigger products_sold_at before insert or update on public.products
  for each row execute function public.set_product_sold_at();

-- 2. Finance Admin read-only access to deals (agreed prices) ------------------
drop policy if exists "Finance reads deals" on public.deals;
create policy "Finance reads deals" on public.deals
  for select to authenticated using (public.is_finance_admin());

-- Service role may write audit records for lawful super-admin exports.
grant execute on function public.write_audit(text, uuid, text, jsonb) to service_role;

-- 3. Deduplicate repeated identical audit entries within a short window -------
-- Caused by page re-renders (router.refresh) and repeated identical saves.
create or replace function public.set_app_config(p_key text, p_value jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_super_admin() then raise exception 'Not allowed'; end if;
  insert into public.app_config (key, value) values (p_key, p_value)
  on conflict (key) do update set value = excluded.value;
  if not exists (
    select 1 from public.audit_logs
    where actor = auth.uid() and action = 'setting_change'
      and metadata ->> 'key' = p_key
      and created_at > now() - interval '2 minutes'
  ) then
    perform public.write_audit('setting_change', null, null, jsonb_build_object('key', p_key));
  end if;
end;
$$;
revoke all on function public.set_app_config(text, jsonb) from public, anon;
grant execute on function public.set_app_config(text, jsonb) to authenticated;

create or replace function public.admin_get_user_detail(p_target uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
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

-- audit_logs has RLS; SECURITY DEFINER above can check it, and writes are
-- deduplicated inside write_audit itself for view-type actions.
-- Keep the original parameter defaults from 0003 so existing callers still work.
create or replace function public.write_audit(
  p_action text,
  p_target uuid default null,
  p_reason text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_action = 'admin_user_detail_view' and exists (
    select 1 from public.audit_logs
    where actor = auth.uid() and action = p_action
      and target is not distinct from p_target::text
      and created_at > now() - interval '2 minutes'
  ) then
    return;
  end if;
  insert into public.audit_logs (actor, target, action, reason, metadata)
  values (auth.uid(), p_target::text, p_action, p_reason, coalesce(p_metadata, '{}'::jsonb));
end;
$$;
revoke all on function public.write_audit(text, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.write_audit(text, uuid, text, jsonb) to service_role;

notify pgrst, 'reload schema';
