# CLAUDE.md — "Where/When" Travel Research Console

Context for a fresh Claude picking up this project. Read this before doing anything else.

## What this is

A personal travel-research web app for Matt (solo builder, spare time, mainly for his own use — not currently a business). The long-term vision is an "all-in-one travel research and booking platform," but that's the destination, not the current task. Everything below describes **v1**, which is intentionally narrow.

## The persona (design every v1 decision against this)

"The Independent Planner": plans trips solo, genuinely *enjoys* the research process, and wants the most relevant data points consolidated in one place — not automated away. Do not build features that shortcut research the persona wants to do themselves (e.g., no "just tell me where to go" auto-decisions). The product's job is to consolidate and keep data in sync, not replace judgment.

## The actual problem being solved

Matt's current process: pick dates → check Weatherspark for climate → Google tourism peaks/shoulder seasons → Google Flights/airline sites/credit-card portals for prices → Reddit/TripAdvisor/blogs for activities. The pain: **changing one parameter (date or destination) forces manually re-deriving everything downstream.** V1's core value is making that reactive instead of manual — not chat-based trip planning.

## V1 scope

Answers **"where and when should I go"** only. Explicitly out of scope for v1: itinerary building, booking/checkout, activities/events research, AI chat interface. Those are later phases.

**Locked v1 user flow** (as of 2026-08-12, after 3 wireframe iterations):
1. User sets a date window (flexible or exact) — primary input.
2. User sets a climate preference — **categorical chips only**, one chip = one complete preference (see 2026-08-25 below; the temperature slider that used to accompany them is gone).
3. These two generate a **ranked list** of ~8 candidate destinations with a one-line match rationale each.
4. User selects **up to 3** from that ranked list (not free-text add/remove — this changed from an earlier version).
5. Comparison tiles below render side-by-side data for the selected 3: climate & weather (avg temp, rain chance), seasonality & pricing (peak/shoulder/off-season + relative price), and flights (functional, but modelled — see below). A map tile shows pins for all ranked candidates, selected ones visually distinguished.

**Added 2026-08-13**, between steps 2 and 3: an optional **Crowds & Price** control (`ignore` / `some` / `a lot`). Deliberately subordinate to the two primary inputs — at `ignore` the ranking is bit-for-bit pure climate. It exists because the persona wants to *see* the trade-off, not have it made for him.

**Added 2026-08-25**, also between steps 2 and 3: a **Setting** control (beach & coast / mountains & alpine / city & culture / desert / wilderness & wildlife / countryside & villages). Multi-select, OR'd, and unlike Crowds & Price it is a **hard filter on the pool, not a weighting** — a beach town is not a near-miss for someone who asked for mountains. Nothing selected = all 54 in play. The page sections are now numbered 1–9.

## Tech decisions so far

- V1 is a simple static site (no heavy backend) — but must use **real historical climate data**, not mocked, since the point is helping Matt make a real decision (he has a real, wide-open trip in Jan 2027, only constraint "warm weather"). Climate API is **Open-Meteo's ERA5 archive** (no key required); all 54 destinations now carry observed normals.
- Seasonality/pricing and flights can stay rougher/mocked longer than climate.
- No monetization, accounts, or booking integration in v1.

## Files that exist

- `travel-platform-brainstorm.md`, `travel-platform-division-of-labor.md` — earlier concept/strategy docs (broader-scope brainstorming; v1 above supersedes their feature scope, not their reasoning).
- `ux-wireframe-designer/SKILL.md` — a skill defining a low-fidelity wireframe design process: grayscale/monospace only, no branding/icons/imagery, labels every tile's purpose, explicitly annotates reactivity, resists scope creep. (Earlier notes mentioned a zipped `.skill` alongside it; that file does not exist on disk.)
- `wireframe/v3.html` — the wireframe the build was ported from. Kept as reference; no longer the live artifact.

## The build (started 2026-08-11)

Working static site at `index.html` — no build step, no dependencies, no framework. Opening the file directly (`file://`) must keep working; that's why climate data is a `.js` file assigning a global rather than a `.json` fetched at runtime (`fetch()` is CORS-blocked on `file://`).

- `js/destinations.js` — 54 curated destinations: lat/lon, hand-researched peak/shoulder/off season months, flight base price, and a hand-authored `settings` tag list. Self-validates its seasonality months at load; the `settings` tags are validated at boot from `app.js` (which is where `RANK.SETTINGS` is in scope).
- `js/rank.js` — pure scoring functions. **This is where the product's judgment lives.** A climate chip is the *whole* climate preference: it owns both the target temperature band (`PRESETS[k].range`) and the non-temperature weighting (rain sensitivity, snow requirement). `SETTINGS` + `matchesSetting()` define the setting filter, which narrows the pool *before* scoring rather than adjusting scores.
- `js/climate-data.js` — GENERATED, do not hand-edit. Also exports `CLIMATE_SOURCE` marking each destination `era5` or `estimated`.
- `scripts/fetch-climate.mjs` — real ERA5 normals from Open-Meteo. **Open-Meteo rate-limits 10-year daily pulls hard** (~10/min, then an hourly ceiling), so a full 54-city run takes several passes; successful fetches cache to `.climate-cache.json` and re-runs resume from it. Refuses to write a partial file.
- `scripts/estimate-climate.mjs` — fills the gaps with modelled normals so the app stays usable between passes. Estimated destinations are badged `est.` in the ranked list and banded on their tile. **Keep that distinction** — the whole justification for real data is that Matt is making a real decision.
- Flights are mock and carry a permanent `MOCK DATA — NOT REAL PRICING` band (Matt asked for plausible numbers rather than a blank tile; the band is the mitigation).

## Working conventions with Matt

- He wants **conversational, iterative strategy work** — ask questions, don't dump finished docs unprompted for open-ended planning.
- For design/build work, he's fine delegating to a subagent following a skill, with Claude reviewing the output (render HTML via headless Chromium + Playwright, screenshot it, actually look at it) before it goes back to him — not just trusting the subagent's self-report.
  - On this Mac: Playwright browsers are at `~/Library/Caches/ms-playwright/chromium-1228`; the `playwright` module itself is not installed in trip-dash (which has zero dependencies by design) — import it by absolute path from `~/Documents/projects/Claude-of-Duty/node_modules/playwright/index.mjs`. The older `/opt/pw-browsers/...` path in earlier notes was Linux-only and does not exist here.
- Loose time-box on iterative review loops (~10 minutes); check in with Matt if a round runs long rather than open-ended iterating.
- He reacts well to being told the honest trade-off/judgment calls a subagent made, not just the final result.

## Done 2026-08-13

The repo is now a **git repository** (it wasn't before — the baseline commit is `ff2e602`).

- **Climate fetch is complete: 54/54 observed, 0 estimated.** Two bugs were fixed first, both of which only fire on a *successful* full fetch:
  - `fetch-climate.mjs` never emitted `CLIMATE_SOURCE`, so completing the fetch would have made the footer claim "0 of 54 observed" — the exact inverse of the truth.
  - It also deleted `.climate-cache.json` on success, which made the documented `fetch` → `estimate` sequence impossible (the observed cities have no `ANCHORS` rows). **The cache is now retained and should stay that way** — it is the accumulated observation record.
  - Retiring the estimates mattered: the old cosine model under-estimated January monsoon rain by up to 23pp, which had flattered Chiang Mai (#3 → #8) and Luang Prabang (#5 → #9) in the live Jan/warm-sunny query. Temperature modelling had been fine (~1.5°F MAE); rain was the weak link.
- **Crowds & Price weighting** added to `rank.js` as a delta on a finished climate score, so climate and season stay separable in both the model and the UI. Regression-checked: `ignore` reproduces the pure-climate ordering exactly.
- **`Trip length` decided**: it cannot honestly affect climate ranking (normals are monthly), so it now amortises airfare into a per-day figure in the flights tile instead.
- **`state.year` was inert** — it now labels the query via `describeWindow`, which had been exported but never called.
- **Flights stay mocked** (per Matt's call) but are configurable: 12-airport origin picker, price scaled off the JFK-authored `basePrice` by a damped distance ratio. `MOCK DATA` band retained.
- **Visual design pass** done — real type scale and semantic colour, same density. Ochre is now reserved *exclusively* for "modelled, not measured"; red + hatch exclusively for "invented". Previously ochre also coloured reactivity notes and chart furniture, which let an estimate warning read as decoration. **Keep those two treatments distinct — the app's credibility rests on it.**

## Done 2026-08-25

- **Retired the temperature slider; the categorical chip now owns temperature too.** The chip used to only *seed* the slider, after which `state.tempMin`/`state.tempMax` were sole authority — two controls that could disagree about one query, and a chip label that stopped describing what the ranking was doing. `PRESETS[k].range` is now read directly by `scoreDestination`, `rationaleFor`, and the climate-tile target band. Verified **bit-for-bit inert**: the slider's defaults were identical to the `warm-sunny` range, so all five chips reproduce their pre-change top 8 exactly.
  - The one number the slider usefully displayed (the target band) is now stated in prose under the chip row — `#chip-explainer`, e.g. "Targets a daily high of 75–90°F, and weights rain heavily".
  - `render.js`'s `tempChartSvg` was the non-obvious slider consumer (it draws the shaded target band); it now reads `PRESETS`.
- **Added the Setting filter** — new `settings: [...]` on all 54 destinations. Tag rule, written into `destinations.js`: *a tag must be a reason someone would actually pick this destination, not merely something within driving distance.* Banff is not `city`; Reykjavík/Nairobi/Kathmandu/Sapporo/Innsbruck/Zanzibar/Kochi/Hobart/La Paz are not either — they are basecamps for their surroundings. Without that rule `city` matched 43 of 54 and the chip was a near no-op; it now matches 34. Spread: city 34, coast 21, mountains 20, wilderness 12, countryside 8, desert 8.
  - Selections that fall outside a newly-applied filter are **pruned and announced** in the ranked caption, rather than lingering invisibly in `state.selected` where they could not be deselected.
  - `#pool-size` now reports the filtered pool, and `#setting-explainer` says how much the filter cut ("21 of 54 destinations match beach & coast") — without that, a filter removing 35 candidates looks the same as one removing 2.
- Filter is **not** inert on the live Jan-2027 / warm & sunny query: `coast` drops Oaxaca, Santiago, Antigua, Chiang Mai and pulls in Kochi, Montevideo, Hobart, Colombo.

## Open decisions for next session

- Whether the scoring weights in `rank.js` match Matt's judgment — Jan 2027 / warm & sunny is still the live test case, now on real data.
- The `some` setting on Crowds & Price cannot reorder the January top 8, because every good warm-January destination is peak season. That's a true fact about January rather than a calibration bug, but if it feels inert, the weights (`SEASON_WEIGHTS` in `rank.js`) are the dial.
- Red now carries two meanings — "peak season" (flat clay chip) and "invented pricing" (saturated + hatched). They never co-occur in a tile and read differently, but it's the one colour call worth re-examining.
- Not built, and not yet asked for: state persistence / shareable URLs (a reload returns to defaults), and any deployment beyond `file://`.
