-- Msu Store — full buyer/seller conversation experience.
-- Run after 0001_initial.sql.

-- Products can be reserved while a deal is being completed. -----------------
alter table public.products drop constraint if exists products_status_check;
alter table public.products add constraint products_status_check
  check (status in ('available', 'reserved', 'sold'));

-- Richer messages -----------------------------------------------------------
alter table public.messages
  add column if not exists type text not null default 'text'
    check (type in ('text', 'image', 'offer', 'meetup', 'system')),
  add column if not exists reply_to_id uuid references public.messages(id) on delete set null,
  add column if not exists edited_at timestamptz,
  add column if not exists deleted_at timestamptz,
  add column if not exists delivered_at timestamptz,
  add column if not exists image_urls jsonb not null default '[]'::jsonb;

alter table public.conversations add column if not exists last_message_at timestamptz;
create index if not exists messages_last_idx on public.messages (conversation_id, created_at desc);
create index if not exists conversations_last_idx on public.conversations (last_message_at desc);

-- Profile extras ------------------------------------------------------------
alter table public.profiles
  add column if not exists last_seen_at timestamptz,
  add column if not exists verified_at timestamptz,
  add column if not exists campus_email text;

-- App config (allowed campus email domains, admin-managed). -----------------
create table if not exists public.app_config (
  key text primary key,
  value jsonb not null
);
insert into public.app_config (key, value)
values ('campus_email_domains', '["ac.ke","edu","school.ke"]'::jsonb)
on conflict (key) do nothing;

-- Campus email OTPs (server-only). ------------------------------------------
create table if not exists public.campus_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  email text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  used boolean not null default false,
  created_at timestamptz not null default now()
);

-- Conversation settings -----------------------------------------------------
create table if not exists public.conversation_settings (
  user_id uuid not null references public.profiles(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  pinned boolean not null default false,
  archived boolean not null default false,
  muted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, conversation_id)
);
create index if not exists conversation_settings_inbox_idx
  on public.conversation_settings (user_id, archived, pinned);

-- Offers --------------------------------------------------------------------
create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  made_by uuid not null references public.profiles(id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  note text not null default '',
  status text not null default 'pending'
    check (status in ('pending', 'countered', 'accepted', 'declined', 'withdrawn', 'expired')),
  parent_offer_id uuid references public.offers(id) on delete set null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists offers_conversation_idx on public.offers (conversation_id, status, created_at desc);

-- Meetups -------------------------------------------------------------------
create table if not exists public.meetup_spots (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  created_at timestamptz not null default now()
);
insert into public.meetup_spots (name, description)
select name, description from (values
  ('Graduation Square'::text, 'Busy open area on campus'::text),
  ('Library entrance', 'Well-lit and public'),
  ('Student Centre', 'Cafeteria side, always busy'),
  ('Main Gate', 'Security desk nearby')
) as seeds(name, description)
where not exists (select 1 from public.meetup_spots s where s.name = seeds.name);

create table if not exists public.meetups (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  proposed_by uuid not null references public.profiles(id) on delete cascade,
  spot_id uuid references public.meetup_spots(id) on delete set null,
  custom_spot text,
  scheduled_at timestamptz not null,
  status text not null default 'proposed' check (status in ('proposed', 'confirmed', 'cancelled')),
  created_at timestamptz not null default now(),
  constraint spot_present check (spot_id is not null or custom_spot is not null)
);
create index if not exists meetups_conversation_idx on public.meetups (conversation_id, scheduled_at desc);

-- Deals and reviews ---------------------------------------------------------
create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  seller_id uuid not null references public.profiles(id) on delete cascade,
  agreed_price numeric(12, 2) not null check (agreed_price > 0),
  buyer_confirmed boolean not null default false,
  seller_confirmed boolean not null default false,
  reservation_released boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists deals_product_idx on public.deals (product_id);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  reviewee_id uuid not null references public.profiles(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text not null default '',
  created_at timestamptz not null default now(),
  unique (deal_id, reviewer_id)
);
create index if not exists reviews_reviewee_idx on public.reviews (reviewee_id, created_at desc);

-- Notifications -------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_inbox_idx on public.notifications (user_id, read_at, created_at desc);

-- RLS on every new table ----------------------------------------------------
alter table public.app_config enable row level security;
alter table public.campus_verifications enable row level security;
alter table public.conversation_settings enable row level security;
alter table public.offers enable row level security;
alter table public.meetup_spots enable row level security;
alter table public.meetups enable row level security;
alter table public.deals enable row level security;
alter table public.reviews enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "Public app config" on public.app_config;
create policy "Public app config" on public.app_config for select using (true);

drop policy if exists "Own campus verification" on public.campus_verifications;
create policy "Own campus verification" on public.campus_verifications
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Own conversation settings" on public.conversation_settings;
create policy "Own conversation settings" on public.conversation_settings
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Participants read offers" on public.offers;
create policy "Participants read offers" on public.offers
  for select to authenticated using (
    exists (select 1 from public.conversations c where c.id = conversation_id and auth.uid() in (c.buyer_id, c.seller_id))
  );
drop policy if exists "Participants create offers" on public.offers;
create policy "Participants create offers" on public.offers
  for insert to authenticated with check (
    auth.uid() = made_by and exists (
      select 1 from public.conversations c where c.id = conversation_id and auth.uid() in (c.buyer_id, c.seller_id)
    )
  );
drop policy if exists "Participants update offers" on public.offers;
create policy "Participants update offers" on public.offers
  for update to authenticated using (
    exists (select 1 from public.conversations c where c.id = conversation_id and auth.uid() in (c.buyer_id, c.seller_id))
  );

drop policy if exists "Public meetup spots" on public.meetup_spots;
create policy "Public meetup spots" on public.meetup_spots for select using (true);

drop policy if exists "Participants read meetups" on public.meetups;
create policy "Participants read meetups" on public.meetups
  for select to authenticated using (
    exists (select 1 from public.conversations c where c.id = conversation_id and auth.uid() in (c.buyer_id, c.seller_id))
  );
drop policy if exists "Participants create meetups" on public.meetups;
create policy "Participants create meetups" on public.meetups
  for insert to authenticated with check (
    auth.uid() = proposed_by and exists (
      select 1 from public.conversations c where c.id = conversation_id and auth.uid() in (c.buyer_id, c.seller_id)
    )
  );
drop policy if exists "Participants update meetups" on public.meetups;
create policy "Participants update meetups" on public.meetups
  for update to authenticated using (
    exists (select 1 from public.conversations c where c.id = conversation_id and auth.uid() in (c.buyer_id, c.seller_id))
  );

drop policy if exists "Participants read deals" on public.deals;
create policy "Participants read deals" on public.deals
  for select to authenticated using (auth.uid() in (buyer_id, seller_id));

drop policy if exists "Public reviews" on public.reviews;
create policy "Public reviews" on public.reviews for select using (true);
drop policy if exists "Completed deal participants review" on public.reviews;
create policy "Completed deal participants review" on public.reviews
  for insert to authenticated with check (
    auth.uid() = reviewer_id
    and exists (
      select 1 from public.deals d
      where d.id = deal_id and d.completed_at is not null
        and auth.uid() in (d.buyer_id, d.seller_id)
        and reviewee_id in (d.buyer_id, d.seller_id)
        and reviewee_id <> auth.uid()
    )
  );

drop policy if exists "Own notifications" on public.notifications;
create policy "Own notifications" on public.notifications
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Messages: participants may update delivery/read/edit/delete state. -------
drop policy if exists "Sender marks own messages read" on public.messages;
drop policy if exists "Participants update messages" on public.messages;
create policy "Participants update messages" on public.messages
  for update to authenticated using (
    exists (select 1 from public.conversations c where c.id = conversation_id and auth.uid() in (c.buyer_id, c.seller_id))
  );

-- Atomic RPC: accept an offer (seller only, one active offer). --------------
create or replace function public.accept_offer(p_offer_id uuid)
returns public.offers
language plpgsql
security definer
set search_path = public
as $$
declare
  v_offer public.offers;
  v_conversation public.conversations;
begin
  select * into v_offer from public.offers where id = p_offer_id for update;
  if not found then raise exception 'Offer not found'; end if;
  if v_offer.status <> 'pending' or v_offer.expires_at <= now() then
    raise exception 'Offer is no longer active';
  end if;
  select * into v_conversation from public.conversations where id = v_offer.conversation_id;
  if auth.uid() <> v_conversation.seller_id then raise exception 'Only the seller can accept'; end if;
  if exists (
    select 1 from public.offers
    where conversation_id = v_offer.conversation_id and id <> v_offer.id and status = 'pending' and expires_at > now()
  ) then raise exception 'Close the other active offer first'; end if;

  update public.offers set status = 'accepted' where id = v_offer.id;
  update public.offers set status = 'declined'
    where conversation_id = v_offer.conversation_id and id <> v_offer.id and status = 'pending';

  insert into public.deals (product_id, buyer_id, seller_id, agreed_price)
  values (v_offer.product_id, v_conversation.buyer_id, v_conversation.seller_id, v_offer.amount);
  update public.products set status = 'reserved' where id = v_offer.product_id;
  insert into public.messages (conversation_id, sender_id, body, type)
  values (v_offer.conversation_id, auth.uid(), 'Offer accepted. The item is reserved.', 'system');

  select * into v_offer from public.offers where id = p_offer_id;
  return v_offer;
end;
$$;

-- Atomic RPC: counter an offer (closes the old one, creates a new one). -----
create or replace function public.counter_offer(p_offer_id uuid, p_amount numeric, p_note text default '')
returns public.offers
language plpgsql
security definer
set search_path = public
as $$
declare
  v_offer public.offers;
  v_conversation public.conversations;
  v_new public.offers;
begin
  if p_amount <= 0 then raise exception 'Amount must be positive'; end if;
  select * into v_offer from public.offers where id = p_offer_id for update;
  if not found or v_offer.status <> 'pending' then raise exception 'Offer is no longer active'; end if;
  select * into v_conversation from public.conversations where id = v_offer.conversation_id;
  if auth.uid() not in (v_conversation.buyer_id, v_conversation.seller_id) then raise exception 'Not a participant'; end if;
  update public.offers set status = 'countered' where id = v_offer.id;
  insert into public.offers (conversation_id, product_id, made_by, amount, note, parent_offer_id, expires_at)
  values (v_offer.conversation_id, v_offer.product_id, auth.uid(), p_amount, p_note, v_offer.id, now() + interval '48 hours')
  returning * into v_new;
  return v_new;
end;
$$;

-- Atomic RPC: complete a deal after both confirmations. ---------------------
create or replace function public.complete_deal(p_deal_id uuid)
returns public.deals
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deal public.deals;
begin
  select * into v_deal from public.deals where id = p_deal_id for update;
  if not found then raise exception 'Deal not found'; end if;
  if auth.uid() = v_deal.buyer_id then v_deal.buyer_confirmed := true;
  elsif auth.uid() = v_deal.seller_id then v_deal.seller_confirmed := true;
  else raise exception 'Not a participant'; end if;

  if v_deal.buyer_confirmed and v_deal.seller_confirmed and v_deal.completed_at is null then
    v_deal.completed_at := now();
    update public.products set status = 'sold' where id = v_deal.product_id;
    insert into public.messages (conversation_id, sender_id, body, type)
    select c.id, auth.uid(), 'Deal completed. You can now leave a review.', 'system'
    from public.conversations c
    where c.product_id = v_deal.product_id and c.buyer_id = v_deal.buyer_id;
  end if;
  update public.deals set
    buyer_confirmed = v_deal.buyer_confirmed,
    seller_confirmed = v_deal.seller_confirmed,
    completed_at = v_deal.completed_at
  where id = p_deal_id;
  select * into v_deal from public.deals where id = p_deal_id;
  return v_deal;
end;
$$;

-- Release a reservation if the deal falls through (seller only). -----------
create or replace function public.release_reservation(p_deal_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deal public.deals;
begin
  select * into v_deal from public.deals where id = p_deal_id for update;
  if not found or auth.uid() <> v_deal.seller_id then raise exception 'Not allowed'; end if;
  update public.deals set reservation_released = true where id = p_deal_id;
  update public.products set status = 'available'
    where id = v_deal.product_id and status = 'reserved';
end;
$$;

-- Expire old pending offers (run from a scheduled job). --------------------
create or replace function public.expire_offers()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.offers set status = 'expired'
  where status = 'pending' and expires_at <= now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Realtime -----------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.offers;
exception when duplicate_object then null; end $$;
do $$
begin
  alter publication supabase_realtime add table public.meetups;
exception when duplicate_object then null; end $$;
do $$
begin
  alter publication supabase_realtime add table public.deals;
exception when duplicate_object then null; end $$;
do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null; end $$;

grant execute on function public.accept_offer(uuid) to authenticated;
grant execute on function public.counter_offer(uuid, numeric, text) to authenticated;
grant execute on function public.complete_deal(uuid) to authenticated;
grant execute on function public.release_reservation(uuid) to authenticated;

notify pgrst, 'reload schema';
