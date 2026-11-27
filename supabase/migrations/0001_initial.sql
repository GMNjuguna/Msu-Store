-- Msu Store — initial Supabase backend.
-- Run this once in the Supabase SQL editor.

create extension if not exists pgcrypto;

-- Profiles mirror auth.users. ------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  username text not null unique,
  avatar_url text,
  phone text,
  campus_area text,
  created_at timestamptz not null default now(),
  constraint username_format check (username ~ '^[a-zA-Z0-9_]{3,20}$')
);

-- Products -------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 4 and 120),
  description text not null check (char_length(description) between 10 and 3000),
  price numeric(12, 2) not null check (price > 0),
  category text not null,
  condition text not null check (condition in ('new', 'used')),
  location text not null check (char_length(location) >= 2),
  status text not null default 'available' check (status in ('available', 'sold')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  image_url text not null,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

-- Chat -----------------------------------------------------------------------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  seller_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint buyer_not_seller check (buyer_id <> seller_id),
  constraint one_chat_per_product_buyer unique (product_id, buyer_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '',
  image_url text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- Trust and safety -----------------------------------------------------------
create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint no_self_block check (blocker_id <> blocked_id)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid references public.products(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  reason text not null,
  details text not null default '',
  created_at timestamptz not null default now(),
  constraint report_target check (product_id is not null or user_id is not null)
);

-- Server-only OTP metadata (the real code lives in Supabase Auth). ------------
create table if not exists public.otp_codes (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code_hash text not null,
  purpose text not null check (purpose in ('signup', 'reset')),
  expires_at timestamptz not null,
  attempts integer not null default 0,
  used boolean not null default false,
  created_at timestamptz not null default now()
);

-- Indexes --------------------------------------------------------------------
create index if not exists products_created_at_idx on public.products (created_at desc);
create index if not exists products_category_idx on public.products (category);
create index if not exists products_status_idx on public.products (status);
create index if not exists products_seller_idx on public.products (seller_id);
create index if not exists product_images_product_idx on public.product_images (product_id, position);
create index if not exists messages_conversation_idx on public.messages (conversation_id, created_at);
create index if not exists conversations_buyer_idx on public.conversations (buyer_id, created_at desc);
create index if not exists conversations_seller_idx on public.conversations (seller_id, created_at desc);

-- Create a profile whenever an auth user signs up. ---------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, username, campus_area)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(new.email, '@', 1)),
    coalesce(
      nullif(new.raw_user_meta_data ->> 'username', ''),
      'user_' || replace(substr(new.id::text, 1, 8), '-', '')
    ),
    nullif(new.raw_user_meta_data ->> 'campus_area', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row Level Security ---------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.otp_codes enable row level security;

drop policy if exists "Own profile" on public.profiles;
create policy "Own profile" on public.profiles
  for select to authenticated using (auth.uid() = id);
drop policy if exists "Update own profile" on public.profiles;
create policy "Update own profile" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- Public projection: hides phone (and any auth-only fields) from other members.
drop view if exists public.public_profiles;
create view public.public_profiles with (security_barrier = true) as
  select id, name, username, avatar_url, campus_area, created_at from public.profiles;
grant select on public.public_profiles to anon, authenticated;

drop policy if exists "Anyone can read products" on public.products;
create policy "Anyone can read products" on public.products for select using (true);
drop policy if exists "Seller inserts own products" on public.products;
create policy "Seller inserts own products" on public.products
  for insert to authenticated with check (auth.uid() = seller_id);
drop policy if exists "Seller updates own products" on public.products;
create policy "Seller updates own products" on public.products
  for update to authenticated using (auth.uid() = seller_id) with check (auth.uid() = seller_id);
drop policy if exists "Seller deletes own products" on public.products;
create policy "Seller deletes own products" on public.products
  for delete to authenticated using (auth.uid() = seller_id);

drop policy if exists "Anyone can read product images" on public.product_images;
create policy "Anyone can read product images" on public.product_images for select using (true);
drop policy if exists "Seller inserts own images" on public.product_images;
create policy "Seller inserts own images" on public.product_images
  for insert to authenticated with check (
    exists (select 1 from public.products p where p.id = product_id and p.seller_id = auth.uid())
  );
drop policy if exists "Seller updates own images" on public.product_images;
create policy "Seller updates own images" on public.product_images
  for update to authenticated using (
    exists (select 1 from public.products p where p.id = product_id and p.seller_id = auth.uid())
  );
drop policy if exists "Seller deletes own images" on public.product_images;
create policy "Seller deletes own images" on public.product_images
  for delete to authenticated using (
    exists (select 1 from public.products p where p.id = product_id and p.seller_id = auth.uid())
  );

drop policy if exists "Participants read conversations" on public.conversations;
create policy "Participants read conversations" on public.conversations
  for select to authenticated using (auth.uid() in (buyer_id, seller_id));
drop policy if exists "Buyers create conversations" on public.conversations;
create policy "Buyers create conversations" on public.conversations
  for insert to authenticated with check (
    auth.uid() = buyer_id
    and buyer_id <> seller_id
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = buyer_id and b.blocked_id = seller_id)
         or (b.blocker_id = seller_id and b.blocked_id = buyer_id)
    )
  );

drop policy if exists "Participants read messages" on public.messages;
create policy "Participants read messages" on public.messages
  for select to authenticated using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id and auth.uid() in (c.buyer_id, c.seller_id)
    )
  );
drop policy if exists "Participants send messages" on public.messages;
create policy "Participants send messages" on public.messages
  for insert to authenticated with check (
    auth.uid() = sender_id
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id and auth.uid() in (c.buyer_id, c.seller_id)
        and not exists (
          select 1 from public.blocks b
          where (b.blocker_id = c.buyer_id and b.blocked_id = c.seller_id)
             or (b.blocker_id = c.seller_id and b.blocked_id = c.buyer_id)
        )
    )
  );
drop policy if exists "Sender marks own messages read" on public.messages;
create policy "Sender marks own messages read" on public.messages
  for update to authenticated using (auth.uid() = sender_id) with check (auth.uid() = sender_id);

drop policy if exists "Own blocks" on public.blocks;
create policy "Own blocks" on public.blocks
  for select to authenticated using (auth.uid() = blocker_id);
drop policy if exists "Create own blocks" on public.blocks;
create policy "Create own blocks" on public.blocks
  for insert to authenticated with check (auth.uid() = blocker_id);
drop policy if exists "Delete own blocks" on public.blocks;
create policy "Delete own blocks" on public.blocks
  for delete to authenticated using (auth.uid() = blocker_id);

drop policy if exists "Own reports" on public.reports;
create policy "Own reports" on public.reports
  for select to authenticated using (auth.uid() = reporter_id);
drop policy if exists "Create own reports" on public.reports;
create policy "Create own reports" on public.reports
  for insert to authenticated with check (auth.uid() = reporter_id);

-- otp_codes intentionally has no policies: only server code with the service
-- role could read it; the browser (anon key) gets no access at all.
revoke all on public.otp_codes from anon, authenticated;

-- Storage --------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true), ('avatars', 'avatars', true)
on conflict (id) do nothing;

update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id in ('product-images', 'avatars');

drop policy if exists "Public product images" on storage.objects;
create policy "Public product images" on storage.objects
  for select using (bucket_id = 'product-images');
drop policy if exists "Upload own product images" on storage.objects;
create policy "Upload own product images" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'product-images' and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "Manage own product images" on storage.objects;
create policy "Manage own product images" on storage.objects
  for update to authenticated using (
    bucket_id = 'product-images' and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "Delete own product images" on storage.objects;
create policy "Delete own product images" on storage.objects
  for delete to authenticated using (
    bucket_id = 'product-images' and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Public avatars" on storage.objects;
create policy "Public avatars" on storage.objects
  for select using (bucket_id = 'avatars');
drop policy if exists "Upload own avatar" on storage.objects;
create policy "Upload own avatar" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "Manage own avatar" on storage.objects;
create policy "Manage own avatar" on storage.objects
  for update to authenticated using (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "Delete own avatar" on storage.objects;
create policy "Delete own avatar" on storage.objects
  for delete to authenticated using (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Realtime for live chat -----------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null;
end $$;

notify pgrst, 'reload schema';
