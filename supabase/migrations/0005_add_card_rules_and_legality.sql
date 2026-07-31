-- Card detail data-parity pass (vs. TCGPlayer/Scryfall/MTGStocks): adds
-- rules text and format legality (card-name-level, PRD Section 5.1) plus
-- artist (printing-level, varies by printing).

alter table cards_cache
  add column mana_cost text,
  add column type_line text,
  add column oracle_text text,
  add column legalities jsonb not null default '{}'::jsonb;

alter table printings_cache
  add column artist text;
