-- Msu Store — let the super admin view the exact details a user submitted.
-- Run after 0012_verification_reminders.sql. Safe to re-run.

alter table public.identity_documents
  add column if not exists id_number text;

create or replace function public.submit_identity_document(
  p_legal_name text, p_id_type text, p_id_number text, p_id_last4 text, p_id_hash text, p_path text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if coalesce(btrim(p_legal_name), '') = '' then raise exception 'Legal name required'; end if;
  if coalesce(p_id_type, '') not in ('national_id', 'passport', 'student_id', 'driving_licence') then
    raise exception 'Invalid document type';
  end if;
  if coalesce(btrim(p_id_number), '') = '' then raise exception 'ID number required'; end if;

  insert into public.identity_documents
    (user_id, legal_name, id_type, id_number, id_last4, id_hash, document_path)
  values
    (auth.uid(), btrim(p_legal_name), p_id_type, btrim(p_id_number), p_id_last4, p_id_hash, p_path)
  returning id into v_id;

  update public.profiles set kyc_status = 'pending' where id = auth.uid();
  insert into public.notifications (user_id, type, title, body)
  values (auth.uid(), 'verification', 'Credentials awaiting verification',
          'Your ID document was received. A moderator will review it shortly.');
  perform public.write_audit('identity_document_submitted', auth.uid(), v_id::text, '{}'::jsonb);
  return v_id;
end;
$$;
revoke all on function public.submit_identity_document(text, text, text, text, text, text) from public, anon;
grant execute on function public.submit_identity_document(text, text, text, text, text, text) to authenticated;

create or replace function public.list_identity_documents()
returns setof jsonb language plpgsql security definer stable set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return query
  select jsonb_build_object(
    'id', d.id, 'userId', d.user_id, 'legalName', d.legal_name,
    'idType', d.id_type, 'idNumber', d.id_number, 'idLast4', d.id_last4,
    'documentPath', d.document_path, 'documentHash', d.id_hash,
    'status', d.status, 'reviewNote', d.review_note, 'createdAt', d.created_at,
    'username', p.username, 'name', p.name, 'phone', p.phone,
    'phoneVerifiedAt', p.phone_verified_at
  )
  from public.identity_documents d
  join public.profiles p on p.id = d.user_id
  order by d.created_at desc limit 200;
end;
$$;
revoke all on function public.list_identity_documents() from public, anon;
grant execute on function public.list_identity_documents() to authenticated;

notify pgrst, 'reload schema';
