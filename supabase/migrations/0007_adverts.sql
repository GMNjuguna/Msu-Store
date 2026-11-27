-- Msu Store — admin-managed advert carousel shown on the marketplace.
-- Run after 0004_security_support.sql. Safe to re-run.

create table if not exists public.adverts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text not null default '',
  button_label text not null default 'View more',
  href text not null default '/',
  image_url text,
  gradient text not null default 'blue',
  active boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.adverts enable row level security;

drop policy if exists "Public reads active adverts" on public.adverts;
create policy "Public reads active adverts" on public.adverts
  for select using (active);

drop policy if exists "Admins manage adverts" on public.adverts;
create policy "Admins manage adverts" on public.adverts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.adverts to anon, authenticated;
grant insert, update, delete on public.adverts to authenticated;

create index if not exists adverts_active_position_idx
  on public.adverts (active, position, created_at desc);

notify pgrst, 'reload schema';
