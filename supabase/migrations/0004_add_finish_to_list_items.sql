-- Fixes a Phase 1 gap: PRD Section 5.1 lists foil/non-foil as part of what
-- a list item tracks, but list_items had no such column — price display
-- was always showing the non-foil price regardless of which finish the
-- user actually owns/watches.

create type card_finish as enum ('foil', 'nonfoil');

alter table list_items
  add column finish card_finish not null default 'nonfoil';
