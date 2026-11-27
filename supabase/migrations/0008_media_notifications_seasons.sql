-- Msu Store — poster uploads, support images, notification preference.
-- Run after 0007_adverts.sql. Safe to re-run.

-- 1. Browser notification preference ----------------------------------------
alter table public.profiles
  add column if not exists notifications_enabled boolean not null default false;

create or replace function public.set_notifications_enabled(p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  update public.profiles set notifications_enabled = p_enabled where id = auth.uid();
end;
$$;
revoke all on function public.set_notifications_enabled(boolean) from public, anon;
grant execute on function public.set_notifications_enabled(boolean) to authenticated;

-- 2. Storage buckets ---------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('advert-posters', 'advert-posters', true),
       ('support-attachments', 'support-attachments', true)
on conflict (id) do update set public = true;

update storage.buckets
  set file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id in ('advert-posters', 'support-attachments');

drop policy if exists "Public advert posters" on storage.objects;
create policy "Public advert posters" on storage.objects
  for select using (bucket_id = 'advert-posters');

drop policy if exists "Admins upload advert posters" on storage.objects;
create policy "Admins upload advert posters" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'advert-posters'
    and (storage.foldername(name))[1] = 'adverts'
    and public.is_admin()
  );

drop policy if exists "Admins delete advert posters" on storage.objects;
create policy "Admins delete advert posters" on storage.objects
  for delete to authenticated using (
    bucket_id = 'advert-posters' and public.is_admin()
  );

drop policy if exists "Public support attachments" on storage.objects;
create policy "Public support attachments" on storage.objects
  for select using (bucket_id = 'support-attachments');

drop policy if exists "Anyone uploads support attachments" on storage.objects;
create policy "Anyone uploads support attachments" on storage.objects
  for insert to anon, authenticated with check (
    bucket_id = 'support-attachments' and (storage.foldername(name))[1] = 'support'
  );

notify pgrst, 'reload schema';
