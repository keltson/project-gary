-- Phase 1: collection lists, watchlists, and their line items.
-- PRD Section 5.1: quantity, condition/printing, purchase price/date.
-- PRD Section 7: RLS scoped per user from day one, even with a single user.

create type list_type as enum ('collection', 'watchlist');
create type card_condition as enum ('NM', 'LP', 'MP', 'HP', 'DMG');

create table lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  type list_type not null,
  created_at timestamptz not null default now()
);

create index lists_user_id_idx on lists (user_id);

-- list_items references printings_cache (0002), not just a bare card name,
-- since quantity/condition/purchase price are properties of a specific
-- printing a user owns or is watching (PRD Section 5.1).
create table list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references lists (id) on delete cascade,
  card_id text not null, -- Scryfall oracle_id, denormalized for card-level queries
  printing_id text not null, -- Scryfall card id (printing-specific)
  quantity integer not null default 1 check (quantity > 0),
  condition card_condition not null default 'NM',
  purchase_price_usd numeric(10, 2),
  purchase_date date,
  created_at timestamptz not null default now()
);

create index list_items_list_id_idx on list_items (list_id);
create index list_items_card_id_idx on list_items (card_id);
create index list_items_printing_id_idx on list_items (printing_id);

alter table lists enable row level security;
alter table list_items enable row level security;

create policy "lists are owned by their user"
  on lists for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- list_items has no user_id column of its own; scope through the parent list.
create policy "list_items are scoped through their parent list"
  on list_items for all
  using (exists (
    select 1 from lists
    where lists.id = list_items.list_id
    and lists.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from lists
    where lists.id = list_items.list_id
    and lists.user_id = auth.uid()
  ));
