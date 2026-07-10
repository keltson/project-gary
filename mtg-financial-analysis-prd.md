# Product Requirements Document: MTG Card Financial Analysis Tool

**Status:** Draft v1.1 (revised after critical review)
**Owner:** [You]
**Last updated:** July 10, 2026

---

## 1. Overview

A web application that helps Magic: The Gathering players and investors understand the historical and projected financial value of individual cards, manage lists of owned and watched cards, and receive explainable buy/sell recommendations based on a transparent set of value-driving factors.

## 2. Goals

- Give a clear, explainable view of *why* a card is valuable, trending up/down, or worth buying/selling — not just a price number.
- Let users manage multiple lists of cards (owned collection, watchlists) and surface a system-generated "smart recommendations" list.
- Surface historical trend data (1mo / 3mo / 1yr / lifetime) and forward-looking projections with reasoning.
- Help users time purchases well, particularly around reprint risk and post-release price decay.
- Continuously check the model's own predictions against what actually happens, so the scoring weights can be improved with evidence over time rather than staying static guesses.
- Work well on both desktop and mobile from a single codebase.
- Stay free or near-free to run for realistic single-user usage.

### Non-goals (v1)
- Not a marketplace or transaction platform — no buying/selling actually happens in-app.
- Not a grading/authentication tool (assumes NM/raw card prices, not graded slabs).
- Not multi-user/social (no sharing, comparing lists between users) in v1.
- Not a push/alerting product in v1 — no native push notifications (see Section 7's future native app option). A lightweight digest email is a candidate low-cost addition (Section 10) but is not required for v1; until then, the tool is pull-only (user opens the app to see recommendations).

## 2.1 Success Criteria

Goals without a bar to clear tend to make "revisit later" decisions vibes-based, so this section pins down what "good" looks like — recognizing some of these targets are themselves initial guesses until real data comes in, and should be revisited once Section 5.6's dashboard has a few months of outcomes.

- **Recommendation quality:** Buy calls should outperform Sell/Hold calls on realized price movement over the 1mo/3mo check-in windows (Section 5.6). No specific hit-rate target is set pre-launch — the first job of the accuracy dashboard is to establish a baseline, after which a target (e.g., "Buy calls beat Hold calls by X% on average") can be set.
- **Confidence calibration:** high-confidence recommendations should show a measurably higher hit rate than low-confidence ones (Section 5.6). If they don't, that's a bug in the confidence logic (Section 5.3), not just a footnote.
- **Factor weight maturity:** a factor's weight is only revisited upward (e.g., Reprint Potential Score) once it has a statistically meaningful sample of outcomes behind it — a rough floor of ~20-30 logged predictions where that factor was a top contributor, not just "a month has passed."
- **Backfill sufficiency:** lifetime trend is "launch worthy" for a given card once backfilled history covers at least 1 year; below that, the UI visibly labels the trend as short-window rather than lifetime (see Section 5.2).
- **Model maturity signal:** the app should visibly distinguish a track record that's still building from one that's established (see Section 5.6) rather than presenting all recommendations with equal implied authority regardless of how long the model has been live.

## 3. Users

- Primary: the individual user (you) tracking a personal collection and evaluating potential purchases.
- v1 has a single active user, but the person building this can see potentially opening it up to others later — so auth and per-user data isolation are built in from day one (Section 7) rather than retrofitted.

## 4. Data Source

**Primary source: Scryfall.**
- Free, no auth required for reasonable use; bulk data API updated daily.
- Provides: printings/reprint history, rarity, reserved list status, format legality, set release dates, and market price data aggregated from TCGplayer (USD), Cardmarket (EUR), and Card Kingdom. **Scope note:** v1 tracks USD pricing only (see Section 9); EUR data is available in Scryfall's feed if EUR tracking is added later.
- Note: TCGplayer's own developer API is closed to new applicants as of 2026, so Scryfall is the practical path to TCGplayer-sourced pricing rather than going direct.

**Secondary official source: MTGJSON.**
- Free, documented, actively maintained bulk-download project (not scraped/reverse-engineered).
- Aggregates price data from TCGplayer, Cardmarket, Card Kingdom, and Cardhoarder into downloadable JSON files — independent of Scryfall's own pipeline.
- Useful as a cross-check against Scryfall pricing and as a partial mitigation for the historical-backfill gap (Section 9, Q1), since it's a second legitimate source rather than an unofficial scrape.
- Note: MTGJSON's GraphQL API is Patreon-only and still in beta; the bulk JSON downloads (which are what we'd use) are free and public.

**Supplementary sources (confirmed feasible, but unofficial):**

| Source | Purpose | API status |
|---|---|---|
| MTGStocks | Historical price data (user's preferred source) | No official public API. Only unofficial, reverse-engineered community wrappers exist (PHP/Java libraries, small REST proxies). No documentation guarantee, no rate-limit contract, can break without notice. |
| EDHREC | Commander play-rate / inclusion-rate trend data | No official public API, but has semi-public static JSON endpoints (`json.edhrec.com`) that community libraries (`pyedhrec`, `mightstone`) have mapped. More stable than raw HTML scraping since it's structured JSON, but still unofficial/undocumented. |
| MTG Top 8 | Competitive constructed format metagame/play-rate data | No official API. Only unofficial scrapers/wrappers exist for tournament and decklist data by format. |
| MTGGoldfish | Price data / price history | No public API at all. Price-history export is a manual CSV download, available only to $6/mo Premium subscribers — not something to build automated ingestion around without scraping (same unofficial-risk category as MTGStocks). Deprioritized in favor of Scryfall + MTGJSON for pricing. **Note:** MTGGoldfish also publishes constructed-format metagame/inclusion data (deck archetype prevalence by format), which is a candidate alternative or supplement to MTGTop8 for the competitive-play factor — same unofficial-access caveat applies, but worth evaluating alongside MTGTop8 during the data-source spike. |

**Architectural implication:** With two official, documented sources now available (Scryfall as primary, MTGJSON as cross-check/backfill support), the system should treat those two as **load-bearing**, and wrap MTGStocks/EDHREC/MTGTop8 integrations behind an abstraction layer so that if one breaks or changes, it degrades gracefully (e.g., recommendation engine falls back to Scryfall/MTGJSON-only pricing/factors) rather than taking down the whole system. Budget ongoing maintenance time for the unofficial integrations, since they can shift without notice.

**Scryfall as a single point of failure:** unlike the supplementary sources, there's no fallback if Scryfall itself has an extended outage or breaking API change, since MTGJSON is a cross-check/backfill aid rather than a full substitute for daily current-price ingestion. Given Scryfall's track record this is low-probability, but the mitigation should be the same pattern already defined for other sources rather than an unhandled gap: serve last-known cached data with a visible timestamp and an automatically lowered confidence score (Section 5.3) until ingestion resumes, rather than the app breaking outright.

Other metagame/price sources exist in the same "unofficial scraper" category and could be added later using the same abstraction pattern if MTGTop8 or EDHREC prove unreliable.

## 5. Core Features

### 5.1 List Management
- **Collection lists**: cards the user owns. Support quantity, condition/printing (set, foil/non-foil, special treatment), and purchase price/date (for gain/loss tracking).
- **Watchlists**: cards the user is considering, with no ownership implied.
- Users can create multiple named lists of each type (e.g., "Commander deck X," "Modern staples watchlist").
- **Smart Recommendations list**: system-generated, not user-edited. Surfaces cards currently scored as good buy opportunities based on the scoring model (Section 6), refreshed on a regular cadence (e.g., daily/weekly). Compiles both the **cheapest available printing** of each recommended card and any **specialty treatments** (foil, borderless, Secret Lair, etc.) worth calling out separately, since those often move on different trend lines than the base printing.

**Scoring granularity (card vs. printing).** This needed to be pinned down explicitly since it shapes the data model: the demand-side factors (Commander play rate, constructed play rate, rarity) are properties of the **card name** — they're the same regardless of which printing you're looking at — while price trend, Reprint Potential Score, and specialty printing status are properties of a **specific printing**. v1 resolves this as: the recommendation/score is computed **per printing**, using shared card-name-level factors as common inputs across all of that card's printings. This means the same card can carry a Buy call on one printing (e.g., a cheap recent reprint) and a Hold or Sell call on another (e.g., an older printing with high reprint potential) at the same time. The Smart Recommendations list and card detail view should make clear which printing a given recommendation applies to, rather than implying one verdict for "the card" as a whole.

### 5.2 Card Detail / Analysis View
For any card, show:
- Current price (and price by printing/treatment, if multiple exist)
- 1-month, 3-month, 1-year, and **lifetime** historical trend (chart + % change). Lifetime trend is naturally bounded by how far back our own tracked data goes (see Section 9, Q1) plus whatever backfill Scryfall/MTGJSON/MTGStocks can provide — it should visibly indicate its starting point rather than implying it covers the card's full print history if it doesn't.
- Buy/Sell/Hold recommendation with a plain-language explanation of contributing factors
- Future price projection with stated reasoning
- Key metadata: age (first printing date), number of printings, rarity, reserved list status, specialty printing types available (borderless, promo, Secret Lair, etc.)
- **Cheapest-printing indicator:** if the printing being shown is not the cheapest currently available for that card, show a note flagging this with a link to the cheapest available version. If a user views/adds a card without specifying a printing, the tool defaults to showing the cheapest version.
- Format play data broken out by format: Commander, Standard, Modern, Pioneer, Legacy (extensible list)
- Reprint risk indicator (see 5.4)

### 5.3 Buy/Sell Recommendation Engine
- Rules-based, weighted scoring model (see Section 6) — chosen specifically because it can show its work, unlike a black-box ML model.
- Output: a recommendation (Buy / Sell / Hold) plus the top 2-3 factors driving that recommendation, in plain language.
- **Confidence score:** every recommendation carries a confidence score alongside it, not just a Buy/Sell/Hold call. Confidence is reduced by things like: a contributing data source being stale/unavailable (see fallback behavior below), a factor relying on thin data (e.g., a very recently printed card with limited price history), or conflicting signals between factors (e.g., high Commander demand but also high reprint potential pulling in opposite directions). This makes low-confidence recommendations visibly different from high-confidence ones rather than presenting every call with the same authority.
  - **Methodology (v1, needs a design spike before Phase 3):** Section 6's Buy/Sell score has explicit numeric weights; confidence should hold itself to the same explainability bar rather than staying a qualitative description. Proposed starting approach — a 0-100 score starting at 100 and reduced by defined deductions per condition present (e.g., a fixed penalty per stale/fallback data source in play, a penalty scaled to how thin the price history is, a penalty when top contributing factors disagree in direction). Exact deduction values are a tuning question for the spike, not fixed here — but the mechanism should be additive and inspectable (so a recommendation's confidence breakdown can be shown in plain language, matching the reasoning shown for the score itself), not a black-box output.
  - Confidence calibration itself is tracked over time (Section 5.6) — if high-confidence calls don't outperform low-confidence ones in practice, that's treated as evidence the confidence methodology needs revision (see Section 2.1).
- **Data-source fallback behavior:** when an unofficial source (MTGStocks/EDHREC/MTGTop8) breaks or rate-limits, the tool shows the last known cached value (with a visible "last updated" timestamp) rather than hiding the factor — but this automatically lowers the confidence score for any recommendation that depends on that factor. Cached data becoming stale is a graceful degradation, not a hard failure.
- Includes suggested purchase timeline where relevant — e.g., flagging that a recently-printed card is likely to keep dropping for N more months before stabilizing, or that a card with a high Reprint Potential Score (Section 5.4) is worth waiting on since a price correction is more likely than not.

### 5.4 Reprint & Age Decay Modeling

- Track price behavior relative to *time since first printing* and *time since most recent printing*, to model the general curve of "cards drop in value for a period after release/reprint, then stabilize."
- Use this curve to power the "suggested timeline" feature — telling users roughly when a first printing is likely to bottom out.

**Reprint Potential Model.** "Reprint risk" in Section 6 was previously a loosely defined factor — this section defines it as a measurable score, since it's central to purchase timing.

Reprints aren't random: Wizards tends to reprint cards that are in high demand and priced well above what their rarity/power level would otherwise suggest, because reprinting a chased card drives product sales. That gives us observable proxies:

| Signal | What it measures | Direction |
|---|---|---|
| Time since last printing | Cards that haven't been reprinted in a long time, especially if still in demand, are "due" | Longer time → higher reprint potential |
| Commander inclusion rate & trend | High/rising EDHREC inclusion is exactly the kind of demand WotC targets with reprints (Commander precons, Masters sets) | Higher/rising → higher reprint potential |
| Constructed play rate & trend | Same logic for tournament staples, though WotC reprints competitive staples somewhat less predictably than EDH staples | Higher/rising → higher reprint potential |
| Price-to-rarity anomaly | A card priced well above what's typical for its rarity/power level is a "chase price" outlier — the strongest signal of reprint incentive | Larger anomaly → higher reprint potential |
| Reserved List status | Legally cannot be reprinted | Overrides everything else — reprint potential = 0 |
| Recent reprint | Cards reprinted very recently are less likely to be reprinted again immediately | Recent reprint → lower near-term reprint potential |

These combine into a **Reprint Potential Score (0–100)**, which then drives explicit guidance rather than just feeding the general score silently:
- **High reprint potential + not yet reprinted:** suggests buyers **wait** — the card is likely to see a price correction downward once reprinted, so timeline guidance should flag "elevated reprint risk, consider waiting."
- **High reprint potential (inverse use case):** suggests sellers who own the card consider **selling before** a likely reprint materializes, since the value is more likely to drop than climb from here.
- **Low reprint potential (e.g., Reserved List, or already recently reprinted with demand still rising):** more supportive of buy-and-hold framing.

This score is genuinely harder to validate than the other factors, since "will WotC reprint this" is inherently uncertain — which is exactly why Section 5.6's calibration tracking matters here specifically. This is a good candidate factor to watch closely in the accuracy dashboard once outcome data accumulates.

- Track reprint risk (now: Reprint Potential Score) as its own factor within Section 6's weighting, replacing the previously vague "reprint risk" line item with this defined model.

### 5.5 Buy/Sell Candidate Lists
- A generated list (separate from user watchlists) of cards the model currently flags as good buy or sell candidates, ranked by score/confidence, each with its reasoning summary.

### 5.6 Model Feedback & Calibration
Every recommendation and projection the model makes should be logged and later checked against what actually happened, so weights can be adjusted based on evidence rather than guesswork.

- **Prediction logging:** Whenever the engine issues a Buy/Sell/Hold recommendation or a price projection, snapshot it — the score, the recommendation, the contributing factor breakdown, and the price at that moment — with a timestamp.
- **Outcome tracking (automatic, with anomaly review):** At defined check-in intervals (e.g., 1 month, 3 months, 1 year after a prediction), the system automatically compares actual price movement against the projected direction/magnitude and records the result — no manual step required for the normal case.
  - **Anomaly detection:** Before an outcome is auto-counted toward accuracy stats, it's checked against a small set of known "unfair to the model" triggers — a price move of **±40% and at least $3 in absolute terms** within the check-in window, or any of: a ban/restriction, becoming newly legal in a format, a reprint announced/released, or a Reserved List status change. Any of these flags the outcome as **anomalous** instead of silently scoring it.
  - **Manual review queue:** Anomalous outcomes land in a review queue rather than being auto-counted. The user can confirm "yes, count it as-is," override the reason, or exclude it from accuracy stats — but nothing sits ungraded waiting on the user by default; only flagged edge cases require attention.
  - This keeps the day-to-day workflow hands-off while protecting the accuracy numbers from being skewed by events the model was never designed to predict (like a banning).
- **Accuracy dashboard:** A view showing, over time:
  - Overall hit rate (did "Buy" calls outperform "Sell"/"Hold" calls?)
  - Accuracy broken down *per factor* — e.g., "when reprint risk was the dominant factor, was the model right more or less often than when Commander demand was dominant?" This is what actually tells you which weights to adjust.
  - Magnitude accuracy, not just direction (was a projected +15% actually closer to +5% or +25%?)
  - **Confidence calibration:** do high-confidence recommendations actually land correct more often than low-confidence ones? If not, the confidence-scoring logic itself (Section 5.3) needs adjustment, not just the factor weights.
- **Weight adjustment workflow:** Since weights are configurable (Section 6), the accuracy dashboard should make it easy to see "this factor has been over/under-weighted based on N months of outcomes" and support manually adjusting weights in response. Automated weight-tuning (e.g., regression against outcomes) is a reasonable future enhancement but not required for v1 — start with human-in-the-loop adjustment informed by the dashboard.
- **Per-card override tracking:** If the user manually buys/sells against the model's recommendation, capture that too — useful signal for whether the model is missing something the user's own judgment catches.
- **Cold-start mitigation via historical backtesting:** live outcome data can't exist until predictions have had time to play out (see Phase 3/5 gating in Section 10), which means the v1 model would otherwise go live for a month or more with literally zero evidence behind its weights. Before Phase 3 launch, run the scoring model's logic **retrospectively** against MTGJSON's historical price and reprint data — e.g., "for cards that were reprinted in the last 3 years, did their pre-reprint Reprint Potential Score meaningfully predict the reprint?" This won't be as clean as live forward-testing (survivorship bias, hindsight availability of factors), but it's strictly better than shipping recommendations with no validation at all, and can inform whether the *starting* weights in Section 6 are even in a reasonable range before real money-timing decisions get made against them.
- **Model maturity indicator:** distinct from per-recommendation confidence (Section 5.3), the app should surface how much of a track record the model itself has (e.g., "Live 12 days, 3 predictions checked" vs. "Live 4 months, 85 predictions checked, backtested against 3yr history"). This protects against a new model's Buy/Sell calls being read with the same trust as a model with months of validated outcomes, even when a specific call happens to show high confidence.

## 6. Scoring Model (v1 factors)

A weighted, explainable score combining the factors below. Historical price trend (1mo/3mo/1yr) feeds trend/momentum reporting directly rather than being a weighted input to the buy/sell score itself, since it's more of an output/confirmation signal than a predictive factor.

**Proposed default weights (v1):**

| Factor | Weight | Rationale | Evidence basis |
|---|---|---|---|
| Commander play rate & trend | 23% | Largest demand driver for nonrotating paper Magic prices today; EDHREC inclusion trends are a strong leading indicator. Increased from initial 20% to absorb weight shifted away from the harder-to-verify reprint factor. | Assumption — directionally well-supported by community consensus, but the specific weight is a starting guess. |
| Competitive constructed play rate & trend (by format) | 17% | Real but narrower demand pool than Commander; format-specific. Increased slightly for the same reason. | Assumption — same caveat as above. |
| Reprint Potential Score (see 5.4) | 12% | Started deliberately lower than the initial 20% proposal — this factor is inherently speculative (predicting a future company decision) and harder to verify than the others. Revisit upward only once the Section 5.6 accuracy dashboard shows it's earning that weight (see Section 2.1 for the sample-size bar). | Assumption, and the most speculative one in the table — flagged as highest-priority for both backtesting (Section 5.6) and live recalibration. |
| Age / time since first printing (decay curve position) | 12% | Informs *timing* more than direction — where the card sits on the post-release decay curve. Increased slightly, both directly observable. | Solid — directly observable from print data, not inferred. |
| Number of printings | 10% | Proxy for long-run supply ceiling. | Assumption — reasonable proxy, but print run *size* (not observable) matters more than printing *count*; worth validating this proxy holds before trusting the weight. |
| Reserved List status | 10% | Large impact when applicable (permanent scarcity), but only relevant to a small card subset, so capped rather than dominant. | Solid — binary, directly observable, legally defined. |
| Rarity | 9% | Weaker standalone signal since modern print-run size matters more than rarity slot. | Solid — directly observable. |
| Specialty printing status | 7% | Matters most for niche submarkets (foils, borderless, Secret Lair); smaller weight on the overall card recommendation. | Solid — directly observable. |

The **evidence basis** column exists so Section 5.6 review time isn't spent evenly across all eight factors: weights marked "Assumption" are the ones most likely to move once outcome data (or the Section 5.6 historical backtest) comes in, and should get first attention in the monthly weight-tuning review. Weights are configurable/tunable, not hardcoded — expect to adjust these once you see how recommendations perform against real market moves.

## 7. Technical Approach (proposed)

**Guiding constraints:** must work well on both desktop and mobile, and should stay free/low-cost for realistic single-user usage.

- **Cross-platform strategy:** build as a responsive **Progressive Web App (PWA)** rather than separate native apps. One React codebase serves both desktop and mobile browsers, and can be "added to home screen" on mobile for an app-like experience — avoiding native app store costs entirely (Apple's $99/yr developer fee, Google Play's $25 listing fee).
- **Frontend:** React (Vite) + Tailwind, deployed on **Vercel (Hobby/free plan)**. Free for personal, non-commercial use; includes 100GB bandwidth and 1M function invocations/month, well beyond single-user needs. Automatic HTTPS and CI/CD from git pushes.
- **Backend/data:** **Supabase (free plan)** — hosted Postgres for lists, cached card data, price history snapshots, computed scores, and prediction/outcome logs (Section 5.6). Free tier includes 500MB database storage, which is comfortable *as long as ingestion stays scoped to tracked cards only* (see cost-control note below). **Auth built in from day one** via Supabase Auth (free, included) with row-level security scoping data per user — even though v1 has a single user, this avoids a costly retrofit if the tool opens up to others later (Section 3).
- **Data ingestion & scoring engine:** a **GitHub Actions scheduled workflow** (daily cron) — free for this use case — runs the Scryfall/MTGJSON pulls, supplementary source fetches, the scoring engine, and prediction logging. No separate always-on server needed.
  - **Repo visibility tradeoff (needs a decision):** GitHub Actions' unlimited free minutes apply to **public** repositories; private repos get a limited free minute allowance per month, which the daily cron plus any manual runs could plausibly exceed over a year. Going public keeps costs at $0 but publicly exposes the ingestion/scraping logic for the unofficial sources (Section 4) and, if not carefully isolated, could expose repo secrets misconfiguration risk. Collection/list data itself lives in Supabase, not the repo, so a public repo does **not** expose personal holdings — but this separation should be treated as a hard rule (no personal data or exported CSVs ever committed to the repo), not an assumption.

**Cost-control design principle:** do **not** ingest Scryfall's or MTGJSON's full card catalog (tens of thousands of cards). Only fetch and store price/data history for cards actually in the user's lists, watchlists, or flagged recommendation candidates. This keeps database size and bandwidth comfortably within free-tier limits, since a personal tracked list is realistically dozens to low hundreds of cards rather than the full Magic catalog.

**Supabase free-tier watch-items (design around these from the start):**
- **7-day inactivity pause:** free projects go offline after a week with no requests. The daily GitHub Actions ingestion job naturally prevents this by pinging the database every day.
- **No automatic backups on the free tier.** Since the prediction/outcome logs (Section 5.6) accumulate value over months, add a periodic (e.g., monthly) automated export/backup step to free storage, so a mistake or corruption doesn't erase accumulated calibration data.

**Important caveat:** Since we're building historical price tracking from scratch (Scryfall/MTGJSON give current/recent snapshots, not deep historical series), the 1yr/lifetime trend and reprint-decay curve features will be limited by how far back we can source backfilled data for the specific cards being tracked (see Section 9's remaining open question).

**Future native app option:** the PWA approach covers desktop + mobile now at zero cost. If push notifications (e.g., price alerts) or a more polished mobile experience become priorities later, the PWA could be wrapped (e.g., via Capacitor) and shipped to the App Store using an existing Apple Developer account, without rewriting the core app. Not needed for v1.

**Estimated cost:** $0/month for realistic single-user usage across Vercel, Supabase, and GitHub Actions free tiers. The two watch-items above are the only realistic paths to a forced paid upgrade.

## 8. Non-Functional Requirements

- Data refresh cadence: daily (pricing), aligned to Scryfall's bulk data update schedule.
- Explainability: every recommendation must show its reasoning — no unexplained scores.
- Confidence transparency: every recommendation shows a confidence score, not just a Buy/Sell/Hold call, so degraded data or thin history is visible rather than hidden.
- Currency: USD only in v1.
- Cross-platform: usable on both desktop and mobile via a responsive PWA, no native app store dependency.
- Cost: designed to run at $0/month on free tiers (Vercel, Supabase, GitHub Actions) for realistic single-user usage; see Section 7 for the specific design choices that keep it there.
- Single-user in v1; architecture shouldn't block future multi-user support.

## 9. Open Questions (remaining)

1. Historical price backfill — how far back can MTGStocks/MTGJSON realistically give us, and is that sufficient for 1yr/lifetime trend claims at launch, or does trend data effectively "start" from when we begin tracking?

### Deferred (revisit once v1 is running)
- **MTGStocks manual/interactive browser fallback:** whether to build a manual "fetch via browser" tool for specific cards, supplementing gaps outside the automated Scryfall/MTGJSON pipeline. **Legal status is genuinely unresolved, not resolved-enough-to-defer** — their terms license "personal, non-commercial" use, and an interactive, user-initiated session plausibly fits that better than a scheduled bot would, but "plausibly fits" is a judgment call, not a confirmed reading, and hasn't been checked against the current terms of service. Re-reading the actual ToS language (not just this PRD's paraphrase of it) should be the first step if this is ever picked up, before any building starts — and this applies more broadly to MTGTop8 and EDHREC's semi-public endpoints too, which carry the same unresolved-legal-status caveat rather than just a reliability one.

### Resolved
- **Fallback behavior:** show last known cached data with a visible timestamp (not hidden), while automatically lowering the confidence score for affected recommendations (Section 5.3).
- **Currency:** USD only for v1.
- **Weight tuning cadence:** monthly review against the accuracy dashboard (Section 5.6).
- **Reprint Potential Score weight:** started at 12% (below the initial 20% proposal) given its inherently speculative nature, with the difference redistributed to more directly observable factors (Section 6). Revisit upward once the accuracy dashboard has enough outcome data.
- **Anomaly review triggers (Section 5.6):** a price outcome is routed to manual review if it moves **±40% AND at least $3 in absolute terms** within the check-in window (combined threshold avoids false triggers on cheap bulk cards while still catching meaningful moves), **or** if any of the following occurred during the check-in window regardless of price magnitude: the card was banned/restricted in a format, became newly legal in a format (unbanned or rotated in), had a reprint announced/released, or had a Reserved List status change (safeguard case — shouldn't occur in practice).

## 10. Suggested Phased Roadmap

Rough sizing below is effort-only (build time), separate from the calendar-time gating noted for Phase 5 — the two shouldn't be confused when planning, since Phase 5 is gated by elapsed time regardless of how fast the build goes.

- **Phase 1** *(~1-2 weeks)*: Infrastructure setup (Vercel project, Supabase project, GitHub Actions cron scaffold) + PWA shell. Card lookup + detail view (Scryfall data only), list management (collection + watchlist), basic price display, no scoring yet.
- **Phase 2** *(~1-2 weeks)*: Historical price snapshot storage begins; 1mo/3mo trend charts (1yr will lag until enough data accumulates). Resolve Section 9's backfill open question here — this phase shouldn't be considered done until there's a concrete answer on how much history MTGStocks/MTGJSON can realistically backfill.
- **Phase 2.5 — Historical backtest** *(~1 week, can run in parallel with Phase 3 build)*: Before scoring goes live, backtest the Section 6 weights and the Reprint Potential Model against MTGJSON's historical reprint/price data (see Section 5.6's cold-start mitigation). This is a prerequisite for trusting Phase 3's launch weights, not an optional nice-to-have — it's the only validation the model will have before real live outcomes start accumulating.
- **Phase 3** *(~2-3 weeks)*: Scoring engine v1 (rules-based), Buy/Sell/Hold recommendations, Smart Recommendations list, confidence scoring (Section 5.3). Prediction logging (5.6) should start here, even before outcomes can be checked, so the data exists once enough time has passed. Recommendations should surface the model-maturity indicator (Section 5.6) from day one, since there's no live track record yet.
- **Phase 4** *(~2-4 weeks)*: Commander + constructed format play-rate integration, reprint decay modeling, purchase timeline suggestions.
- **Phase 5** *(~1 week build, gated by ~1+ month elapsed time)*: Accuracy dashboard and weight-adjustment workflow (5.6) — realistically can't produce meaningful output until Phase 3's predictions have had a month+ to be checked against actual outcomes and hit the sample-size bar in Section 2.1, so this phase is naturally gated by time, not just build effort.

**Not scheduled, candidate for Phase 6+:** a digest email (e.g., weekly, listing new Smart Recommendations and any confidence/status changes on owned cards) is a low-cost way to close part of the notification gap noted in Section 2's non-goals, without waiting on the native-app path in Section 7. It reuses the existing GitHub Actions cron, so it's mostly a templating/send-provider task rather than new infrastructure — worth a look once Phase 3-5 are stable.
