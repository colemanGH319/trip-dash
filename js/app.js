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
  const ANY_SETTING = '__any__';

  /* The rain weight is a tuning constant, not a number worth showing — describe
   * what it means for the trip instead. */
  const RAIN_SENSITIVITY = w =>
    w >= 0.7 ? 'heavily — a wet forecast sinks a destination'
      : w >= 0.45 ? 'moderately'
        : 'lightly — showers are expected, not a defect';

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
    settings: [],             // empty = no opinion, every destination in play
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

  /* Settings are multi-select, so unlike the climate chips there is no state in
   * which exactly one is pressed — which leaves no obvious way back to the full
   * pool once two or three are on. Hence an explicit "Any setting" chip that
   * clears the array; it reads as the default rather than as a sixth filter. */
  function buildSettingChips() {
    const any = `<button type="button" class="pref-chip" data-setting="${ANY_SETTING}"
               aria-pressed="${!state.settings.length}">Any setting</button>`;
    $('setting-row').innerHTML = any + Object.entries(RANK.SETTINGS).map(([key, sMeta]) =>
      `<button type="button" class="pref-chip" data-setting="${key}"
               aria-pressed="${state.settings.includes(key)}">${sMeta.label}</button>`).join('');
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
    document.querySelectorAll('[data-setting]').forEach(btn => {
      const k = btn.dataset.setting;
      btn.setAttribute('aria-pressed', String(
        k === ANY_SETTING ? !state.settings.length : state.settings.includes(k)));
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

    /* Retiring the slider removed the one place the target temperature was
     * visible as a number. The chip still has a band and it still drives the
     * score, so state it outright rather than leaving "Mild" to be guessed at. */
    const preset = RANK.PRESETS[state.chip];
    $('chip-explainer').textContent =
      `Targets a daily high of ${preset.range[0]}–${preset.range[1]}°F` +
      (preset.requiresSnow
        ? ', and requires cold nights with enough moisture for actual snow.'
        : `, and weights rain ${RAIN_SENSITIVITY(preset.rainWeight)}.`);

    $('exact-summary').textContent = state.mode === 'exact'
      ? `Covers: ${RANK.monthsForState(state).map(m => RANK.MONTH_NAMES[m - 1]).join(', ') || '—'}`
      : '';
  }

  /* ================= render ================= */

  function render() {
    syncControls();

    const months = RANK.monthsForState(state);

    /* Setting is a hard filter, so it narrows the POOL before anything is
     * scored — as opposed to Crowds & Price, which adjusts finished scores. */
    const pool = DESTINATIONS.filter(d => RANK.matchesSetting(d, state.settings));
    const ranked = RANK.rank(state, pool, CLIMATE);

    /* A filter change can strand an already-selected destination outside the
     * pool, where it would vanish from the list but stay in state.selected —
     * invisible and impossible to remove. Drop those, and say so, rather than
     * leaving a comparison silently short a column. */
    const dropped = state.selected.filter(id => !pool.some(d => d.id === id));
    if (dropped.length) state.selected = state.selected.filter(id => !dropped.includes(id));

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

    RENDER.renderRankedList($('ranked-list'), display, state.selected, MAX_SELECTED,
      pool.length ? null : `No destination matches ${settingLabels() || 'that setting'}. Remove a setting to widen the pool.`);

    /* Climate normals are year-independent, so the year selector cannot change
     * the ranking — its honest job is to label the query. describeWindow is the
     * only thing that reads state.year. */
    $('ranked-caption').textContent =
      `Ordered by fit for ${RANK.describeWindow(state)}. Select up to ${MAX_SELECTED} to compare below.`
      + (dropped.length
        ? `  ${dropped.length} selection${dropped.length > 1 ? 's' : ''} dropped — outside your setting filter.`
        : '');

    /* The pool count is the whole feedback loop for the filter — without it a
     * setting that removes 35 candidates looks identical to one that removes 2. */
    $('setting-explainer').textContent = state.settings.length
      ? `${pool.length} of ${DESTINATIONS.length} destinations match ${settingLabels()}.`
      : `All ${DESTINATIONS.length} destinations in play.`;

    $('selection-counter').textContent = `${state.selected.length}/${MAX_SELECTED} selected`;
    $('pool-size').textContent = String(pool.length);

    // Tiles follow rank order, not click order, so the columns don't reshuffle
    // as you add and remove destinations.
    const selectedResults = ranked.filter(r => state.selected.includes(r.dest.id));

    RENDER.renderMap($('map-container'), ranked, state.selected);
    RENDER.renderClimateTiles($('climate-grid'), selectedResults, state, months, CLIMATE);
    RENDER.renderSeasonalityTiles($('seasonality-grid'), selectedResults, months);
    RENDER.renderFlightTiles($('flights-grid'), selectedResults, months, state);
  }

  /* Reads as prose in a sentence: "coast or mountains". Unknown keys are skipped
   * rather than thrown on — state is reachable from the console via window.__app. */
  function settingLabels() {
    return state.settings
      .filter(k => RANK.SETTINGS[k])
      .map(k => RANK.SETTINGS[k].label.toLowerCase())
      .join(' or ');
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
      return render();
    }

    if (btn.dataset.setting) {
      const k = btn.dataset.setting;
      if (k === ANY_SETTING) state.settings = [];
      else {
        const i = state.settings.indexOf(k);
        if (i >= 0) state.settings.splice(i, 1);
        else state.settings.push(k);
      }
      return render();
    }
  });

  $('year-select').addEventListener('change', e => { state.year = Number(e.target.value); render(); });
  $('trip-length').addEventListener('change', e => { state.tripLength = e.target.value; render(); });
  $('origin-select').addEventListener('change', e => { state.origin = e.target.value; render(); });
  $('start-date').addEventListener('change', e => { state.startDate = e.target.value; render(); });
  $('end-date').addEventListener('change', e => { state.endDate = e.target.value; render(); });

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

  /* Setting tags are hand-entered on 54 destinations, same as seasonality, so
   * validate them the same way. Lives here rather than in destinations.js
   * because RANK.SETTINGS is the single source of truth for the key list and
   * destinations.js loads first. */
  (function validateSettings() {
    const keys = Object.keys(RANK.SETTINGS);
    const problems = [];
    DESTINATIONS.forEach(d => {
      if (!Array.isArray(d.settings) || !d.settings.length) {
        problems.push(`${d.id}: no settings`);
        return;
      }
      d.settings.filter(t => !keys.includes(t))
        .forEach(t => problems.push(`${d.id}: unknown setting "${t}"`));
    });
    // An empty category is a chip that can only ever produce a dead end.
    keys.filter(k => !DESTINATIONS.some(d => d.settings && d.settings.includes(k)))
      .forEach(k => problems.push(`setting "${k}" matches no destination`));
    if (problems.length) {
      console.error('[destinations] setting validation failed:\n' + problems.join('\n'));
    }
  })();

  buildMonthGrid();
  buildYearSelect();
  buildOriginSelect();
  buildChips();
  buildSettingChips();
  render();

  // Exposed for headless verification and console poking.
  window.__app = { state, render };
})();
