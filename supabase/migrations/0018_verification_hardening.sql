-- Msu Store — close verification bypasses found in review.
-- Run after 0017_web_push.sql. Safe to re-run.
--
-- Phone and campus OTP codes/hashes are now created and checked only by the
-- server with the service role. A client can no longer supply its own hash and
-- mark a phone number or campus email as verified.

-- 1. Phone OTP ---------------------------------------------------------------
-- Drop the old client-callable overloads (client supplied both the stored hash
-- and the value compared against it, so verification was meaningless).
drop function if exists public.save_phone_otp(text, text, timestamptz);
drop function if exists public.check_phone_otp(text, text);

create or replace function public.save_phone_otp(
  p_user_id uuid,
  p_phone text,
  p_hash text,
  p_expires timestamptz
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = p_user_id and status = 'active') then
    raise exception 'Account is not active';
  end if;
  if p_phone is null or p_phone !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'Invalid phone number';
  end if;
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid code hash';
  end if;
  if p_expires is null or p_expires <= now() then
    raise exception 'Invalid expiry';
  end if;
  if (select count(*) from public.phone_otps
      where user_id = p_user_id and created_at > now() - interval '1 hour') > 5 then
    raise exception 'Too many codes requested';
  end if;

  update public.phone_otps
    set consumed_at = now()
  where user_id = p_user_id and phone = p_phone and consumed_at is null;
  insert into public.phone_otps (user_id, phone, code_hash, expires_at)
  values (p_user_id, p_phone, p_hash, p_expires);
end;
$$;
revoke all on function public.save_phone_otp(uuid, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.save_phone_otp(uuid, text, text, timestamptz) to service_role;

create or replace function public.check_phone_otp(
  p_user_id uuid,
  p_phone text,
  p_hash text
) returns text
language plpgsql security definer set search_path = '' as $$
declare v_row public.phone_otps%rowtype;
begin
  if not exists (select 1 from public.profiles where id = p_user_id and status = 'active') then
    raise exception 'Account is not active';
  end if;
  select * into v_row from public.phone_otps
  where user_id = p_user_id and phone = p_phone and consumed_at is null
  order by created_at desc limit 1;
  if not found then return 'not_found'; end if;
  if v_row.expires_at < now() then return 'expired'; end if;
  if v_row.attempts >= 5 then return 'too_many'; end if;
  if v_row.code_hash <> p_hash then
    update public.phone_otps set attempts = attempts + 1 where id = v_row.id;
    return 'invalid';
  end if;

  update public.phone_otps set consumed_at = now() where id = v_row.id;
  update public.profiles
    set phone = p_phone, phone_verified_at = now()
  where id = p_user_id;
  insert into public.notifications (user_id, type, title, body)
  values (p_user_id, 'verification', 'Phone number verified',
          'Your phone number is now verified. You can post items on the marketplace.');
  perform public.write_audit('phone_verified', p_user_id, null::text, '{}'::jsonb);
  return 'verified';
end;
$$;
revoke all on function public.check_phone_otp(uuid, text, text) from public, anon, authenticated;
grant execute on function public.check_phone_otp(uuid, text, text) to service_role;

-- 2. Campus email verification ----------------------------------------------
-- Store the OTP hash server-side only; never expose it through PostgREST.
revoke select on public.campus_verifications from anon, authenticated;
revoke insert, update, delete on public.campus_verifications from anon, authenticated;
grant select (id, user_id, email, expires_at, attempts, used, created_at)
  on public.campus_verifications to authenticated;

create or replace function public.create_campus_verification(
  p_user_id uuid,
  p_email text,
  p_hash text,
  p_expires timestamptz
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = p_user_id and status = 'active') then
    raise exception 'Account is not active';
  end if;
  if p_email is null or p_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
     or length(p_email) > 200 then
    raise exception 'Invalid email';
  end if;
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid code hash';
  end if;
  if p_expires is null or p_expires <= now() then
    raise exception 'Invalid expiry';
  end if;

  delete from public.campus_verifications where user_id = p_user_id;
  insert into public.campus_verifications (user_id, email, code_hash, expires_at)
  values (p_user_id, p_email, p_hash, p_expires);
end;
$$;
revoke all on function public.create_campus_verification(uuid, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.create_campus_verification(uuid, text, text, timestamptz) to service_role;

create or replace function public.check_campus_verification(
  p_user_id uuid,
  p_hash text
) returns text
language plpgsql security definer set search_path = '' as $$
declare v_row public.campus_verifications%rowtype;
begin
  if not exists (select 1 from public.profiles where id = p_user_id and status = 'active') then
    raise exception 'Account is not active';
  end if;
  select * into v_row from public.campus_verifications
  where user_id = p_user_id and used = false
  order by created_at desc limit 1;
  if not found then return 'not_found'; end if;
  if v_row.expires_at < now() then return 'expired'; end if;
  if v_row.attempts >= 5 then return 'too_many'; end if;
  if v_row.code_hash <> p_hash then
    update public.campus_verifications set attempts = attempts + 1 where id = v_row.id;
    return 'invalid';
  end if;

  update public.campus_verifications set used = true where id = v_row.id;
  update public.profiles
    set verified_at = now(), campus_email = v_row.email
  where id = p_user_id;
  insert into public.notifications (user_id, type, title, body)
  values (p_user_id, 'verification', 'Campus email verified',
          'Your campus email is verified. Your profile now shows the student badge.');
  perform public.write_audit('campus_email_verified', p_user_id, v_row.email, '{}'::jsonb);
  return 'verified';
end;
$$;
revoke all on function public.check_campus_verification(uuid, text) from public, anon, authenticated;
grant execute on function public.check_campus_verification(uuid, text) to service_role;

-- 3. Profile columns: only the verifier RPC may write the badge/email.
revoke update (verified_at, campus_email, last_seen_at) on public.profiles from authenticated;

notify pgrst, 'reload schema';
