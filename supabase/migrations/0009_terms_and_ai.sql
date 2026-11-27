-- Msu Store — terms acceptance at signup and role-scoped AI support data.
-- Run after 0008_media_notifications_seasons.sql.

-- 1. Terms acceptance --------------------------------------------------------
alter table public.profiles
  add column if not exists terms_accepted_at timestamptz;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name, username, campus_area, terms_accepted_at)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(new.email, '@', 1)),
    coalesce(
      nullif(new.raw_user_meta_data ->> 'username', ''),
      'user_' || replace(substr(new.id::text, 1, 8), '-', '')
    ),
    nullif(new.raw_user_meta_data ->> 'campus_area', ''),
    case when (new.raw_user_meta_data ->> 'terms_accepted') = 'true' then now() else null end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Role-scoped AI context --------------------------------------------------
-- The assistant reads only aggregates and fields appropriate to the caller's
-- role. The AI API key is never sent to the browser.
create or replace function public.my_profile_status()
returns text
language sql
security definer
stable
set search_path = ''
as $$
  select coalesce(status, 'active') from public.profiles where id = auth.uid();
$$;
revoke all on function public.my_profile_status() from public, anon;
grant execute on function public.my_profile_status() to authenticated;

create or replace function public.ai_support_context()
returns jsonb
language plpgsql
security definer
stable
set search_path = ''
as $$
declare
  v_role text;
  v_uid uuid := auth.uid();
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;
  if public.my_profile_status() = 'banned' then
    raise exception 'Account restricted';
  end if;

  select coalesce(p.role, 'user') into v_role from public.profiles p where p.id = v_uid;

  if v_role = 'super_admin' then
    select jsonb_build_object(
      'role', 'super_admin',
      'users', (select count(*) from public.profiles),
      'listings', (select count(*) from public.products),
      'openReports', (select count(*) from public.reports where status = 'open'),
      'openTickets', (select count(*) from public.support_tickets where status <> 'resolved'),
      'recentTickets', coalesce((
        select jsonb_agg(jsonb_build_object('reference', t.reference, 'topic', t.topic, 'status', t.status))
        from (select reference, topic, status from public.support_tickets order by created_at desc limit 5) t
      ), '[]'::jsonb)
    ) into v_result;
  elsif v_role = 'admin' then
    select jsonb_build_object(
      'role', 'admin',
      'openReports', (select count(*) from public.reports where status = 'open'),
      'openTickets', (select count(*) from public.support_tickets where status <> 'resolved'),
      'myAssignedReports', (select count(*) from public.reports where assigned_to = v_uid)
    ) into v_result;
  else
    select jsonb_build_object(
      'role', 'user',
      'myListings', (select count(*) from public.products where seller_id = v_uid),
      'myConversations', (select count(*) from public.conversations where buyer_id = v_uid or seller_id = v_uid),
      'myUnreadMessages', (
        select count(*) from public.messages m
        join public.conversations c on c.id = m.conversation_id
        where (c.buyer_id = v_uid or c.seller_id = v_uid)
          and m.sender_id <> v_uid and m.read_at is null
      )
    ) into v_result;
  end if;

  return v_result;
end;
$$;

revoke all on function public.ai_support_context() from public, anon;
grant execute on function public.ai_support_context() to authenticated;

notify pgrst, 'reload schema';
