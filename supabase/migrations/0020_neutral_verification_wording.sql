-- Msu Store — neutral, system-based verification wording.
-- Run after 0019_document_noncompliance_withdrawal.sql. Safe to re-run.

create or replace function public.submit_identity_document(
  p_legal_name text,
  p_id_type text,
  p_id_number text,
  p_phone text,
  p_student_id text,
  p_kenya_id text,
  p_id_last4 text,
  p_id_hash text,
  p_path text,
  p_consent boolean default false
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if coalesce(btrim(p_legal_name), '') = '' then raise exception 'Legal name required'; end if;
  if coalesce(p_id_type, '') not in ('national_id', 'passport', 'student_id', 'driving_licence') then
    raise exception 'Invalid document type';
  end if;
  if coalesce(btrim(p_id_number), '') = '' then raise exception 'ID number required'; end if;
  if not coalesce(p_consent, false) then
    raise exception 'Consent is required to process verification details.';
  end if;

  insert into public.identity_documents
    (user_id, legal_name, id_type, id_number, phone, student_id, kenya_id,
     id_last4, id_hash, document_path, consent_at)
  values
    (auth.uid(), btrim(p_legal_name), p_id_type, btrim(p_id_number),
     nullif(btrim(coalesce(p_phone, '')), ''),
     nullif(btrim(coalesce(p_student_id, '')), ''),
     nullif(btrim(coalesce(p_kenya_id, '')), ''),
     p_id_last4, p_id_hash, p_path, now())
  returning id into v_id;

  update public.profiles set kyc_status = 'pending' where id = auth.uid();
  insert into public.notifications (user_id, type, title, body)
  values (auth.uid(), 'verification', 'Credentials awaiting verification',
          'Your details were submitted. You can track the status in your profile and will be notified here and by email when verification is complete.');
  perform public.write_audit('identity_document_submitted', auth.uid(), v_id::text, '{}'::jsonb);
  return v_id;
end;
$$;
revoke all on function public.submit_identity_document(text, text, text, text, text, text, text, text, text, boolean) from public, anon;
grant execute on function public.submit_identity_document(text, text, text, text, text, text, text, text, text, boolean) to authenticated;

update public.notifications
  set body = 'Your details were submitted. You can track the status in your profile and will be notified here and by email when verification is complete.'
  where title = 'Credentials awaiting verification'
    and body ilike '%moderator%';

notify pgrst, 'reload schema';
