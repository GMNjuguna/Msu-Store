-- Msu Store — withdraw listings when verification documents are rejected.
-- Run after 0018_verification_hardening.sql. Safe to re-run.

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
    -- Withdraw all active listings until the user submits compliant documents.
    update public.products
      set is_hidden = true,
          removed_at = now(),
          removed_reason = 'Verification documents did not comply with Msu Store rules'
      where seller_id = v_row.user_id
        and removed_at is null
        and status = 'available';
    insert into public.notifications (user_id, type, title, body)
    values (v_row.user_id, 'moderation', 'Your listings were withdrawn',
            'Your verification documents did not comply with Msu Store rules. ' ||
            'Your active listings have been hidden until your documents are approved. ' ||
            coalesce(p_note, ''));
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
