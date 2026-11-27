-- Msu Store — manual RLS / role test script.
-- Run in Supabase SQL editor. Replace the placeholder UUIDs below.
-- Each SELECT below should return what the comment says.

-- Replace 00000000-... below with a normal user's id from:
--   select id, username from public.profiles;

begin;

-- 1. Anonymous visitor: public columns of active profiles only.
set local role anon;
select id, name, username, avatar_url, campus_area, created_at, verified_at
  from public.public_profiles limit 5;  -- should return rows
-- select phone from public.profiles limit 1;  -- uncomment: should FAIL (permission denied)
-- select role from public.profiles limit 1;   -- uncomment: should FAIL
-- select * from public.otp_codes limit 1;      -- uncomment: should FAIL
-- select * from public.audit_logs limit 1;     -- uncomment: should FAIL

-- 2. Normal user cannot read another user's private fields.
set local role authenticated;
set local request.jwt.claim.sub to '00000000-0000-0000-0000-000000000000';
select public.get_my_profile();  -- should return your own profile with private fields
-- select phone from public.profiles where id = '11111111-1111-1111-1111-111111111111';  -- uncomment: should FAIL

-- 3. Normal user cannot change own role/status.
-- update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000000000';  -- should FAIL
-- update public.profiles set status = 'banned' where id = '00000000-0000-0000-0000-000000000000'; -- should FAIL

-- 4. Admin private access must go through the audited function.
-- select public.admin_get_user_private('11111111-1111-1111-1111-111111111111');  -- works only as admin; writes audit row

-- 5. Support tickets: user sees only their own; guest can insert.
select * from public.support_tickets;  -- only rows where user_id = test_user
insert into public.support_tickets (name, email, topic, message)
values ('Guest Tester', 'guest@example.com', 'bug', 'Test ticket from RLS script')
returning reference;  -- should succeed as anon/authenticated

rollback;
