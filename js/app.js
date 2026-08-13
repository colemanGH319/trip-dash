/* app.js — state, event wiring, render orchestration.
 *
 * One `state` object is the single source of truth. Every control mutates it
 * and calls render(); nothing renders incrementally. At this data size a full
 * re-render is instantaneous and it removes a whole class of stale-view bugs.
 */
(function () {
  'use strict';

  const { RANK, RENDER, DESTINATIONS } = window;
  const TOP_N = 8;
  const MAX_SELECTED = 3;

  const $ = id => document.getElementById(id);

  /* Says out loud what each setting does to the ranking, so the trade-off is
   * visible rather than something you have to infer from rows shuffling. */
  const SEASON_EXPLAINER = {
    ignore: 'Ranking is pure climate fit. Season is still shown on the tiles below.',
    some: 'Peak season costs a destination 8 points, off-season gains 4 — enough to break ties between climate-comparable places.',
    alot: 'Peak season costs 18 points, off-season gains 9 — enough to promote a merely-good climate that is cheap and quiet over a perfect one that is packed.'
  };

  const state = {
    mode: 'flexible',
    months: [1],
    year: 2027,          // Matt's real, wide-open trip
    tripLength: '7-10',
    startDate: '2027-01-10',
    endDate: '2027-01-20',
    chip: 'warm-sunny',
    tempMin: 75,
    tempMax: 90,
    seasonWeight: 'ignore',   // ranking starts as pure climate fit
    origin: 'jfk',
    selected: []
  };

  let firstRender = true;

  /* ---- climate data is generated; fail loudly if it's missing ---- */
  if (!window.CLIMATE || !Object.keys(window.CLIMATE).length) {
    $('ranked-list').innerHTML =
      `<div class="empty-state">
        <strong>No climate data.</strong><br><br>
        js/climate-data.js is generated. Run:<br>
        <code>node scripts/fetch-climate.mjs</code>
      </div>`;
    return;
  }
  const CLIMATE = window.CLIMATE;

  /* ================= control construction ================= */

  function buildMonthGrid() {
    $('month-grid').innerHTML = RANK.MONTH_NAMES.map((name, i) =>
      `<button type="button" class="month-btn" data-month="${i + 1}"
               aria-pressed="false" title="${name}">${name.slice(0, 3)}</button>`).join('');
  }

  function buildYearSelect() {
    const thisYear = new Date().getFullYear();
    $('year-select').innerHTML = [0, 1, 2, 3]
      .map(o => thisYear + o)
      .map(y => `<option value="${y}">${y}</option>`).join('');
    $('year-select').value = String(state.year);
  }

  function buildOriginSelect() {
    $('origin-select').innerHTML = RENDER.ORIGINS
      .map(o => `<option value="${o.id}">${o.name}</option>`).join('');
  }

  function buildChips() {
    $('chip-row').innerHTML = Object.entries(RANK.PRESETS).map(([key, p]) =>
      `<button type="button" class="pref-chip" data-chip="${key}"
               aria-pressed="${key === state.chip}">${p.label}</button>`).join('');
  }

  /* ================= control <-> state sync ================= */

  function syncControls() {
    $('mode-flexible').setAttribute('aria-pressed', String(state.mode === 'flexible'));
    $('mode-exact').setAttribute('aria-pressed', String(state.mode === 'exact'));
    $('flexible-fields').hidden = state.mode !== 'flexible';
    $('exact-fields').hidden = state.mode !== 'exact';

    document.querySelectorAll('[data-month]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(state.months.includes(Number(btn.dataset.month))));
    });
    document.querySelectorAll('[data-chip]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.chip === state.chip));
    });

    document.querySelectorAll('[data-season]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.season === state.seasonWeight));
    });
    $('season-explainer').textContent = SEASON_EXPLAINER[state.seasonWeight] || '';

    $('year-select').value = String(state.year);
    $('trip-length').value = state.tripLength;
    $('origin-select').value = state.origin;
    $('start-date').value = state.startDate;
    $('end-date').value = state.endDate;

    $('temp-min').value = String(state.tempMin);
    $('temp-max').value = String(state.tempMax);
    $('temp-range-readout').textContent = `${state.tempMin}°F – ${state.tempMax}°F`;

    const lo = Number($('temp-min').min), hi = Number($('temp-min').max);
    const pct = v => ((v - lo) / (hi - lo)) * 100;
    const fill = $('temp-range-fill');
    fill.style.left = pct(state.tempMin) + '%';
    fill.style.right = (100 - pct(state.tempMax)) + '%';

    $('exact-summary').textContent = state.mode === 'exact'
      ? `Covers: ${RANK.monthsForState(state).map(m => RANK.MONTH_NAMES[m - 1]).join(', ') || '—'}`
      : '';
  }

  /* ================= render ================= */

  function render() {
    syncControls();

    const months = RANK.monthsForState(state);
    const ranked = RANK.rank(state, DESTINATIONS, CLIMATE);

    // Auto-seed the comparison on very first paint so the page arrives with
    // something to look at rather than three empty slots.
    if (firstRender && ranked.length) {
      state.selected = ranked.slice(0, MAX_SELECTED).map(r => r.dest.id);
      firstRender = false;
    }

    /* Selections persist across re-ranks — that's the entire point of the tool.
     * But a destination can drop out of the top 8 when you change the dates, and
     * if it vanished from the list there'd be no way to deselect it. So the list
     * shows the top 8 UNION anything currently selected, each labelled with its
     * true rank. */
    const display = ranked
      .map((r, i) => ({ ...r, rank: i + 1 }))
      .filter(r => r.rank <= TOP_N || state.selected.includes(r.dest.id));

    RENDER.renderRankedList($('ranked-list'), display, state.selected, MAX_SELECTED);

    /* Climate normals are year-independent, so the year selector cannot change
     * the ranking — its honest job is to label the query. describeWindow is the
     * only thing that reads state.year. */
    $('ranked-caption').textContent =
      `Ordered by fit for ${RANK.describeWindow(state)}. Select up to ${MAX_SELECTED} to compare below.`;

    $('selection-counter').textContent = `${state.selected.length}/${MAX_SELECTED} selected`;
    $('pool-size').textContent = String(DESTINATIONS.length);

    // Tiles follow rank order, not click order, so the columns don't reshuffle
    // as you add and remove destinations.
    const selectedResults = ranked.filter(r => state.selected.includes(r.dest.id));

    RENDER.renderMap($('map-container'), ranked, state.selected);
    RENDER.renderClimateTiles($('climate-grid'), selectedResults, state, months, CLIMATE);
    RENDER.renderSeasonalityTiles($('seasonality-grid'), selectedResults, months);
    RENDER.renderFlightTiles($('flights-grid'), selectedResults, months, state);
  }

  /* ================= events ================= */

  function toggleSelection(id) {
    const i = state.selected.indexOf(id);
    if (i >= 0) state.selected.splice(i, 1);
    else if (state.selected.length < MAX_SELECTED) state.selected.push(id);
    render();
  }

  // Delegated so re-rendering the ranked list never orphans a listener.
  document.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn || btn.disabled) return;

    if (btn.dataset.select) return toggleSelection(btn.dataset.select);

    if (btn.dataset.mode) {
      state.mode = btn.dataset.mode;
      return render();
    }

    if (btn.dataset.month) {
      const m = Number(btn.dataset.month);
      const i = state.months.indexOf(m);
      if (i >= 0) state.months.splice(i, 1);
      else state.months.push(m);
      state.months.sort((a, b) => a - b);
      return render();
    }

    if (btn.dataset.season) {
      state.seasonWeight = btn.dataset.season;
      return render();
    }

    if (btn.dataset.chip) {
      state.chip = btn.dataset.chip;
      // Chips re-seed the slider (see the design note in rank.js) — the chip
      // owns "what kind of trip", the slider owns temperature from here on.
      const [lo, hi] = RANK.PRESETS[state.chip].range;
      state.tempMin = lo;
      state.tempMax = hi;
      return render();
    }
  });

  $('year-select').addEventListener('change', e => { state.year = Number(e.target.value); render(); });
  $('trip-length').addEventListener('change', e => { state.tripLength = e.target.value; render(); });
  $('origin-select').addEventListener('change', e => { state.origin = e.target.value; render(); });
  $('start-date').addEventListener('change', e => { state.startDate = e.target.value; render(); });
  $('end-date').addEventListener('change', e => { state.endDate = e.target.value; render(); });

  // Keep the two thumbs from crossing; 2°F is the narrowest useful band.
  $('temp-min').addEventListener('input', e => {
    state.tempMin = Math.min(Number(e.target.value), state.tempMax - 2);
    render();
  });
  $('temp-max').addEventListener('input', e => {
    state.tempMax = Math.max(Number(e.target.value), state.tempMin + 2);
    render();
  });

  /* ================= boot ================= */

  // Report the observed/estimated split honestly rather than hardcoding it —
  // the numbers shift every time another fetch pass lands.
  (function reportProvenance() {
    const src = window.CLIMATE_SOURCE || {};
    const total = DESTINATIONS.length;
    const observed = DESTINATIONS.filter(d => src[d.id] === 'era5').length;
    const est = total - observed;
    document.getElementById('provenance-counts').textContent =
      est === 0
        ? `real observed data for all ${total} destinations`
        : `real observed data for ${observed} of ${total} destinations, and estimated for the other ${est}`;

    // Once every destination is observed, the paragraph explaining estimates is
    // describing a state that no longer exists — hide it rather than leave the
    // reader looking for badges that aren't there.
    document.getElementById('provenance-estimates').hidden = est === 0;
  })();

  buildMonthGrid();
  buildYearSelect();
  buildOriginSelect();
  buildChips();
  render();

  // Exposed for headless verification and console poking.
  window.__app = { state, render };
})();
