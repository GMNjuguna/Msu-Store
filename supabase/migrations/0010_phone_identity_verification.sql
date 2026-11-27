-- Msu Store — phone OTP and identity-document verification.
-- Run after 0009_terms_and_ai.sql. Safe to re-run.

-- 1. Profile fields ----------------------------------------------------------
alter table public.profiles
  add column if not exists phone_verified_at timestamptz,
  add column if not exists id_verified_at timestamptz,
  add column if not exists kyc_status text not null default 'unverified';

-- 2. Phone OTP storage (hash only, never the plain code) ----------------------
create table if not exists public.phone_otps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  phone text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.phone_otps enable row level security;
revoke all on public.phone_otps from anon, authenticated;
create index if not exists phone_otps_user_idx on public.phone_otps (user_id, phone, created_at desc);

create or replace function public.save_phone_otp(p_phone text, p_hash text, p_expires timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  update public.phone_otps
    set consumed_at = now()
  where user_id = auth.uid() and phone = p_phone and consumed_at is null;
  insert into public.phone_otps (user_id, phone, code_hash, expires_at)
  values (auth.uid(), p_phone, p_hash, p_expires);
end;
$$;
revoke all on function public.save_phone_otp(text, text, timestamptz) from public, anon;
grant execute on function public.save_phone_otp(text, text, timestamptz) to authenticated;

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
  perform public.write_audit('phone_verified', auth.uid(), null::text, '{}'::jsonb);
  return 'verified';
end;
$$;
revoke all on function public.check_phone_otp(text, text) from public, anon;
grant execute on function public.check_phone_otp(text, text) to authenticated;

-- 3. Identity documents ------------------------------------------------------
create table if not exists public.identity_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  legal_name text not null,
  id_type text not null,
  id_last4 text not null,
  id_hash text not null,
  document_path text not null,
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  reviewer_id uuid references public.profiles(id) on delete set null,
  review_note text not null default '',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
alter table public.identity_documents enable row level security;
drop policy if exists "Own identity documents" on public.identity_documents;
create policy "Own identity documents" on public.identity_documents
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "Submit own identity documents" on public.identity_documents;
create policy "Submit own identity documents" on public.identity_documents
  for insert to authenticated with check (user_id = auth.uid());
create index if not exists identity_documents_user_idx on public.identity_documents (user_id, created_at desc);
create index if not exists identity_documents_status_idx on public.identity_documents (status, created_at desc);

insert into storage.buckets (id, name, public)
values ('kyc-documents', 'kyc-documents', false)
on conflict (id) do update set public = false;

update storage.buckets
  set file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'kyc-documents';

drop policy if exists "Upload own ID document" on storage.objects;
create policy "Upload own ID document" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'kyc-documents' and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "Read own ID document" on storage.objects;
create policy "Read own ID document" on storage.objects
  for select to authenticated using (
    bucket_id = 'kyc-documents' and (
      (storage.foldername(name))[1] = auth.uid()::text or public.is_admin()
    )
  );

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
  perform public.write_audit('identity_document_submitted', auth.uid(), v_id::text, '{}'::jsonb);
  return v_id;
end;
$$;
revoke all on function public.submit_identity_document(text, text, text, text, text) from public, anon;
grant execute on function public.submit_identity_document(text, text, text, text, text) to authenticated;

create or replace function public.get_my_verification()
returns jsonb language sql security definer stable set search_path = '' as $$
  select jsonb_build_object(
    'phone', p.phone,
    'phoneVerifiedAt', p.phone_verified_at,
    'kycStatus', p.kyc_status,
    'document', (
      select jsonb_build_object('status', d.status, 'idType', d.id_type,
        'idLast4', d.id_last4, 'note', d.review_note, 'createdAt', d.created_at)
      from public.identity_documents d where d.user_id = p.id order by d.created_at desc limit 1
    )
  ) from public.profiles p where p.id = auth.uid();
$$;
revoke all on function public.get_my_verification() from public, anon;
grant execute on function public.get_my_verification() to authenticated;

create or replace function public.list_identity_documents()
returns setof jsonb language plpgsql security definer stable set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return query
  select jsonb_build_object(
    'id', d.id, 'userId', d.user_id, 'legalName', d.legal_name,
    'idType', d.id_type, 'idLast4', d.id_last4, 'documentPath', d.document_path,
    'documentHash', d.id_hash, 'status', d.status, 'reviewNote', d.review_note,
    'createdAt', d.created_at,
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

create or replace function public.review_identity_document(
  p_id uuid, p_status text, p_note text default '', p_confirmed_hash text default ''
) returns void language plpgsql security definer set search_path = '' as $$
declare v_row public.identity_documents%rowtype;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_status not in ('verified','rejected','pending') then raise exception 'Invalid status'; end if;
  select * into v_row from public.identity_documents where id = p_id;
  if not found then raise exception 'Document not found'; end if;
  if p_status = 'verified' then
    if p_confirmed_hash is null or p_confirmed_hash <> v_row.id_hash then
      raise exception 'ID number does not match the credentials the user entered.';
    end if;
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
  perform public.write_audit('identity_document_reviewed', auth.uid(), p_id::text,
    jsonb_build_object('status', p_status));
end;
$$;
revoke all on function public.review_identity_document(uuid, text, text, text) from public, anon;
grant execute on function public.review_identity_document(uuid, text, text, text) to authenticated;

notify pgrst, 'reload schema';
