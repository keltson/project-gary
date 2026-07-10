-- Phase 1: on-demand Scryfall cache. PRD Section 7 cost-control principle —
-- only cards actually added to a list get fetched/cached here, never the
-- full catalog. Populated client-side by src/lib/scryfall.ts on lookup.
--
-- Two tables, matching PRD Section 5.1's card-vs-printing split: demand-side
-- factors (Commander/constructed play rate, rarity-as-signal) attach to the
-- card name; price and printing-specific attributes attach to the printing.

create table cards_cache (
  id text primary key, -- Scryfall oracle_id
  name text not null,
  reserved_list boolean not null default false,
  last_fetched_at timestamptz not null default now()
);

create table printings_cache (
  id text primary key, -- Scryfall card id (printing-specific)
  card_id text not null references cards_cache (id) on delete cascade,
  set_code text not null,
  set_name text not null,
  collector_number text not null,
  rarity text not null,
  released_at date not null,
  foil_available boolean not null default false,
  nonfoil_available boolean not null default true,
  specialty_treatment text, -- e.g. 'borderless', 'showcase', 'secret lair'; null for base printing
  image_url text,
  price_usd numeric(10, 2),
  price_usd_foil numeric(10, 2),
  scryfall_uri text not null,
  last_fetched_at timestamptz not null default now()
);

create index printings_cache_card_id_idx on printings_cache (card_id);

alter table cards_cache enable row level security;
alter table printings_cache enable row level security;

-- Shared reference/market data, not user-owned: any authenticated user can
-- read and upsert it (the frontend caches on lookup; PRD Section 7 notes
-- this stays single-user in practice for now). Deletes are reserved for
-- service-role ingestion jobs (Phase 2+) to avoid a user's client
-- accidentally evicting shared cache data.
create policy "authenticated users can read card cache"
  on cards_cache for select
  using (auth.role() = 'authenticated');

create policy "authenticated users can upsert card cache"
  on cards_cache for insert
  with check (auth.role() = 'authenticated');

create policy "authenticated users can refresh card cache"
  on cards_cache for update
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "authenticated users can read printing cache"
  on printings_cache for select
  using (auth.role() = 'authenticated');

create policy "authenticated users can upsert printing cache"
  on printings_cache for insert
  with check (auth.role() = 'authenticated');

create policy "authenticated users can refresh printing cache"
  on printings_cache for update
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');
