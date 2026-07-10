# MTG Card Financial Analysis Tool

Phase 1 scaffold — see [`mtg-financial-analysis-prd.md`](./mtg-financial-analysis-prd.md) for
the full product spec and phased roadmap (Section 10). This phase covers infrastructure,
the PWA shell, Scryfall-backed card lookup, and list management only — no scoring engine,
recommendations, or trend charts yet.

## Stack

- React + Vite + TypeScript + Tailwind, PWA via `vite-plugin-pwa`
- Supabase (Postgres + Auth + RLS)
- Scryfall API (client-side, on-demand lookups only — no bulk ingestion)
- GitHub Actions (daily cron)
- Deploys to Vercel

## Local setup

1. `npm install`
2. Create a free [Supabase](https://supabase.com) project.
3. Run the SQL files in `supabase/migrations/` against your project, in order
   (via the Supabase SQL Editor, or the Supabase CLI if you have it installed).
4. Copy `.env.example` to `.env.local` and fill in your project's URL and anon key
   (Supabase dashboard → Project Settings → API).
5. `npm run dev`

Sign-in uses Supabase's email magic-link auth — no password flow to build. You'll need
to open the email and click the link to complete sign-in.

## Project structure

- `src/lib/scryfall.ts` — Scryfall lookups + Supabase caching (on-demand only, per the
  PRD's cost-control principle in Section 7)
- `src/lib/lists.ts` — collection/watchlist CRUD
- `src/lib/supabase.ts` — Supabase client
- `src/scoring/` — placeholder for the Phase 3 scoring engine; empty by design
- `src/pages/` — route-level views
- `src/components/` — shared UI
- `supabase/migrations/` — schema, in order. `0003_future_phases_stub.sql` is a rough
  sketch for Phase 2/3 tables (price history, scores, prediction log) — not used by any
  Phase 1 code yet, and its column shapes should be expected to change.
- `.github/workflows/daily-cron.yml` — currently just pings Supabase to prevent the
  free-tier 7-day inactivity pause; structured so Phase 2 ingestion can be added as a
  second job without restructuring.

## Deployment (Vercel)

Not deployed yet. When ready:

1. Push this repo to GitHub (decide public vs. private first — see the note below).
2. Import the repo in Vercel, framework preset "Vite".
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as Environment Variables in the
   Vercel project settings.
4. Add the same two values (plus `SUPABASE_ANON_KEY`/`SUPABASE_URL` without the `VITE_`
   prefix) as GitHub Actions repo secrets so the daily cron can run.

`vercel.json` already includes the SPA rewrite needed for client-side routing
(`react-router`) to work on page refresh/direct links.

### Repo visibility (decided: public)

Per PRD Section 7: public repos get unlimited free GitHub Actions minutes; private repos
have a limited free allowance a daily cron could exceed over a year. Going public keeps
this at $0/month. **Hard rule:** no personal data, exported lists/CSVs, or `.env*` files
are ever committed — collection data lives in Supabase, not the repo.
