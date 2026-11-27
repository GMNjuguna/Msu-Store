-- Msu Store — verification reminder in the notification bell.
-- Run after 0011_verification_notifications.sql. Safe to re-run.

create or replace function public.sync_verification_notifications()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_phone boolean;
  v_kyc text;
  v_title text;
  v_body text;
begin
  if auth.uid() is null then return; end if;

  select (phone_verified_at is not null), kyc_status
    into v_phone, v_kyc
  from public.profiles
  where id = auth.uid();

  if v_phone and v_kyc = 'verified' then return; end if;

  if not v_phone then
    v_title := 'Verify your phone number';
    v_body := 'Add and verify your phone number in Profile → Account verification so other students can trust you.';
  elsif v_kyc in ('unverified', 'rejected') then
    v_title := 'Please validate your credentials';
    v_body := 'Submit your ID document in Profile → Account verification so we can verify your identity.';
  else
    return;
  end if;

  if not exists (
    select 1 from public.notifications
    where user_id = auth.uid() and title = v_title and read_at is null
  ) then
    insert into public.notifications (user_id, type, title, body)
    values (auth.uid(), 'verification', v_title, v_body);
  end if;
end;
$$;

revoke all on function public.sync_verification_notifications() from public, anon;
grant execute on function public.sync_verification_notifications() to authenticated;

notify pgrst, 'reload schema';
