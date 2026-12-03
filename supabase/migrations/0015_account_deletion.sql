-- Msu Store — let users permanently delete their account and data.
-- Run after 0014_credential_fields.sql. Safe to re-run.

-- Deleting the auth user cascades to profiles, listings, messages, documents,
-- notifications and other rows that reference the profile with ON DELETE CASCADE.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  perform public.write_audit('account_deleted', auth.uid(), auth.uid()::text,
    jsonb_build_object('reason', 'user request'));
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

notify pgrst, 'reload schema';
