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
2. User sets a climate preference (categorical chips + target temp range) — second primary input.
3. These two generate a **ranked list** of ~8 candidate destinations with a one-line match rationale each.
4. User selects **up to 3** from that ranked list (not free-text add/remove — this changed from an earlier version).
5. Comparison tiles below render side-by-side data for the selected 3: climate & weather (avg temp, rain chance), seasonality & pricing (peak/shoulder/off-season + relative price), and flights (placeholder, not yet functional). A map tile shows pins for all ranked candidates, selected ones visually distinguished.

## Tech decisions so far

- V1 is a simple static site (no heavy backend) — but must use **real historical climate data**, not mocked, since the point is helping Matt make a real decision (he has a real, wide-open trip in Jan 2027, only constraint "warm weather"). Climate API not yet chosen.
- Seasonality/pricing and flights can stay rougher/mocked longer than climate.
- No monetization, accounts, or booking integration in v1.

## Files that exist

- `travel-platform-brainstorm.md`, `travel-platform-division-of-labor.md` — earlier concept/strategy docs (broader-scope brainstorming; v1 above supersedes their feature scope, not their reasoning).
- `ux-wireframe-designer/SKILL.md` — a skill defining a low-fidelity wireframe design process: grayscale/monospace only, no branding/icons/imagery, labels every tile's purpose, explicitly annotates reactivity, resists scope creep. (Earlier notes mentioned a zipped `.skill` alongside it; that file does not exist on disk.)
- `wireframe/v3.html` — the wireframe the build was ported from. Kept as reference; no longer the live artifact.

## The build (started 2026-08-11)

Working static site at `index.html` — no build step, no dependencies, no framework. Opening the file directly (`file://`) must keep working; that's why climate data is a `.js` file assigning a global rather than a `.json` fetched at runtime (`fetch()` is CORS-blocked on `file://`).

- `js/destinations.js` — 54 curated destinations: lat/lon, hand-researched peak/shoulder/off season months, flight base price. Self-validates its seasonality months at load.
- `js/rank.js` — pure scoring functions. **This is where the product's judgment lives.** Climate chips own the non-temperature weighting (rain sensitivity, snow requirement) and only *seed* the temperature slider; the slider is sole authority on temperature from then on, so the two inputs don't double-count.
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

## Open decisions for next session

- Finish the climate fetch: re-run `node scripts/fetch-climate.mjs` until all 54 land, then `node scripts/estimate-climate.mjs`. Currently **30 observed / 24 estimated**.
- Whether the scoring weights in `rank.js` match Matt's judgment — Jan 2027 / warm & sunny is the live test case.
- `Trip length` is captured in state but doesn't affect scoring (normals are monthly). Decide whether it should do anything in v1.
- Visual design pass — the build deliberately preserved v3's low-fi grayscale language.
