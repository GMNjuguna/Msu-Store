-- Msu Store — in-app + browser notifications for verification events.
-- Run after 0010_phone_identity_verification.sql. Safe to re-run.

-- Phone verified -------------------------------------------------------------
create or replace function public.check_phone_otp(p_phone text, p_hash text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_row public.phone_otps%rowtype;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  select * into v_row from public.phone_otps
  where user_id = auth.uid() and phone = p_phone and consumed_at is null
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
  where id = auth.uid();
  insert into public.notifications (user_id, type, title, body)
  values (auth.uid(), 'verification', 'Phone number verified',
          'Your phone number is now verified. You can post items on the marketplace.');
  perform public.write_audit('phone_verified', auth.uid(), null::text, '{}'::jsonb);
  return 'verified';
end;
$$;
revoke all on function public.check_phone_otp(text, text) from public, anon;
grant execute on function public.check_phone_otp(text, text) to authenticated;

-- Credentials submitted ------------------------------------------------------
create or replace function public.submit_identity_document(
  p_legal_name text, p_id_type text, p_id_last4 text, p_id_hash text, p_path text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if coalesce(btrim(p_legal_name), '') = '' then raise exception 'Legal name required'; end if;
  if coalesce(p_id_type, '') not in ('national_id', 'passport', 'student_id', 'driving_licence') then
    raise exception 'Invalid document type';
  end if;
  insert into public.identity_documents (user_id, legal_name, id_type, id_last4, id_hash, document_path)
  values (auth.uid(), btrim(p_legal_name), p_id_type, p_id_last4, p_id_hash, p_path)
  returning id into v_id;
  update public.profiles set kyc_status = 'pending' where id = auth.uid();
  insert into public.notifications (user_id, type, title, body)
  values (auth.uid(), 'verification', 'Credentials awaiting verification',
          'Your ID document was received. A moderator will review it shortly.');
  perform public.write_audit('identity_document_submitted', auth.uid(), v_id::text, '{}'::jsonb);
  return v_id;
end;
$$;
revoke all on function public.submit_identity_document(text, text, text, text, text) from public, anon;
grant execute on function public.submit_identity_document(text, text, text, text, text) to authenticated;

-- Credentials reviewed -------------------------------------------------------
create or replace function public.review_identity_document(
  p_id uuid, p_status text, p_note text default '', p_confirmed_hash text default ''
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_row public.identity_documents%rowtype;
  v_title text;
  v_body text;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_status not in ('verified','rejected','pending') then raise exception 'Invalid status'; end if;
  select * into v_row from public.identity_documents where id = p_id;
  if not found then raise exception 'Document not found'; end if;
  if p_status = 'verified' then
    if p_confirmed_hash is null or p_confirmed_hash <> v_row.id_hash then
      raise exception 'ID number does not match the credentials the user entered.';
    end if;
    v_title := 'Credentials Validated';
    v_body := 'Your identity has been verified. Thank you for completing verification.';
  elsif p_status = 'rejected' then
    v_title := 'Please validate your credentials';
    v_body := 'Your document could not be verified' ||
              case when coalesce(p_note, '') <> '' then ': ' || p_note else '.' end;
  else
    v_title := 'Credentials awaiting verification';
    v_body := 'Your document is back in the review queue.';
  end if;

  update public.identity_documents
    set status = p_status, review_note = coalesce(p_note, ''),
        reviewer_id = auth.uid(), reviewed_at = now()
  where id = p_id;
  if p_status = 'verified' then
    update public.profiles set kyc_status = 'verified', id_verified_at = now() where id = v_row.user_id;
  elsif p_status = 'rejected' then
    update public.profiles set kyc_status = 'rejected' where id = v_row.user_id;
  else
    update public.profiles set kyc_status = 'pending' where id = v_row.user_id;
  end if;

  insert into public.notifications (user_id, type, title, body)
  values (v_row.user_id, 'verification', v_title, v_body);
  perform public.write_audit('identity_document_reviewed', auth.uid(), p_id::text,
    jsonb_build_object('status', p_status));
end;
$$;
revoke all on function public.review_identity_document(uuid, text, text, text) from public, anon;
grant execute on function public.review_identity_document(uuid, text, text, text) to authenticated;

notify pgrst, 'reload schema';
