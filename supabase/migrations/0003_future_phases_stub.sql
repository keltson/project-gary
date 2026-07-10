-- STUB / SKETCH ONLY — not used by any Phase 1 code path.
--
-- These tables exist so the data model from the PRD is reflected from the
-- start (card-vs-printing granularity, Section 5.1), but their real shape
-- will be finalized in the phases that actually populate them:
--   - price_history:    Phase 2 (Section 5.2 trend charts, Section 9 backfill)
--   - prediction_log:   Phase 3+ (Section 5.6 prediction logging/outcomes)
--   - scores:           Phase 3 (Section 6 scoring engine output cache)
--
-- Do not build application code against these tables yet. Expect columns
-- here to change once the phase that owns them is actually designed.

create table price_history (
  id uuid primary key default gen_random_uuid(),
  printing_id text not null references printings_cache (id) on delete cascade,
  price_usd numeric(10, 2),
  price_usd_foil numeric(10, 2),
  snapshotted_at timestamptz not null default now()
);

create index price_history_printing_id_idx on price_history (printing_id);
create index price_history_snapshotted_at_idx on price_history (snapshotted_at);

create table scores (
  id uuid primary key default gen_random_uuid(),
  printing_id text not null references printings_cache (id) on delete cascade,
  recommendation text, -- 'buy' | 'sell' | 'hold', enum TBD in Phase 3
  score numeric(5, 2),
  confidence numeric(5, 2),
  factor_breakdown jsonb, -- top 2-3 contributing factors, plain-language (Section 5.3)
  computed_at timestamptz not null default now()
);

create index scores_printing_id_idx on scores (printing_id);

create table prediction_log (
  id uuid primary key default gen_random_uuid(),
  printing_id text not null references printings_cache (id) on delete cascade,
  recommendation text,
  score numeric(5, 2),
  confidence numeric(5, 2),
  factor_breakdown jsonb,
  price_usd_at_prediction numeric(10, 2),
  projected_direction text, -- Section 5.6 outcome tracking
  projected_magnitude_pct numeric(6, 2),
  checkin_1mo_result jsonb,
  checkin_3mo_result jsonb,
  checkin_1yr_result jsonb,
  is_anomalous boolean not null default false,
  reviewed_by_user boolean not null default false,
  created_at timestamptz not null default now()
);

create index prediction_log_printing_id_idx on prediction_log (printing_id);

alter table price_history enable row level security;
alter table scores enable row level security;
alter table prediction_log enable row level security;

-- Shared/system data, same read pattern as the card cache. No insert/update
-- policies yet — these tables are only written by service-role jobs once
-- Phase 2/3 land, not by client code.
create policy "authenticated users can read price history"
  on price_history for select
  using (auth.role() = 'authenticated');

create policy "authenticated users can read scores"
  on scores for select
  using (auth.role() = 'authenticated');

create policy "authenticated users can read prediction log"
  on prediction_log for select
  using (auth.role() = 'authenticated');
