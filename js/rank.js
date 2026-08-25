/* rank.js — the scoring engine.
 *
 * Deliberately pure functions over (state, destinations, climate) so the
 * ranking can be reasoned about and spot-checked in isolation from any DOM.
 * This is where the product's judgment actually lives: if the top 8 for a given
 * query isn't defensible, the numbers below are what to argue with.
 */
(function (root) {
  'use strict';

  /* ---- Climate preference presets -------------------------------------
   *
   * Design note: a chip is the WHOLE climate preference. It owns the target
   * temperature band AND the non-temperature judgment (how much rain ruins this
   * kind of trip, whether snow is the point). An earlier version paired each chip
   * with a free temperature slider, which meant two controls could disagree about
   * the same query and the chip's label stopped describing what the ranking was
   * doing. One input, one meaning — "warm & sunny" is a claim about rain as much
   * as about degrees, and those are not separable knobs.
   *
   * `range` is [lowTarget, highTarget] on the daily HIGH, in °F. Zero penalty
   * inside the band, linear outside it.
   */
  const PRESETS = {
    'warm-sunny': {
      label: 'Warm & sunny',
      range: [75, 90],
      // Rain is the whole failure mode for this trip type — weight it hard.
      rainWeight: 0.75
    },
    'hot-humid': {
      label: 'Hot & humid',
      range: [82, 100],
      // If you asked for humid, afternoon downpours are expected, not a defect.
      rainWeight: 0.20
    },
    'mild': {
      label: 'Mild',
      range: [62, 78],
      rainWeight: 0.50,
      // "Mild" implies steady, not just moderate-on-average — punish big daily swing.
      swingWeight: 0.45
    },
    'cool': {
      label: 'Cool',
      range: [45, 62],
      rainWeight: 0.40
    },
    'snowy': {
      label: 'Snowy',
      range: [20, 40],
      // Precipitation is the point here, so it carries almost no penalty...
      rainWeight: 0.05,
      // ...and instead we require actual snow-making conditions: cold nights
      // AND enough moisture. Cold-and-bone-dry is not a snowy destination.
      requiresSnow: true
    }
  };

  /* ---- Setting -------------------------------------------------------
   *
   * The second categorical axis: what KIND of place, independent of weather.
   * Unlike climate and season this is a hard filter on the candidate pool, not a
   * score — a beach town is not a near-miss for someone who asked for mountains,
   * it is simply the wrong answer, and burying it at rank 40 with a point
   * deduction would be pretending otherwise.
   *
   * Most destinations carry several. Cape Town is genuinely all three of coast,
   * mountains and city, and forcing a single primary tag would make the filter
   * lie about the place.
   */
  const SETTINGS = {
    coast:       { label: 'Beach & coast' },
    mountains:   { label: 'Mountains & alpine' },
    city:        { label: 'City & culture' },
    desert:      { label: 'Desert' },
    wilderness:  { label: 'Wilderness & wildlife' },
    countryside: { label: 'Countryside & villages' }
  };

  /* Empty selection means "no opinion", not "match nothing" — the filter can only
   * ever narrow the pool deliberately, never silently empty it. Multiple settings
   * are OR'd: "coast or mountains", not "coastal mountains". */
  function matchesSetting(dest, settings) {
    if (!settings || !settings.length) return true;
    return settings.some(s => dest.settings.includes(s));
  }

  /* ---- Crowds & price weighting ---------------------------------------
   *
   * Season is a SECOND opinion, not a competing ranking. It is applied as a
   * delta on top of a finished climate score rather than folded into the
   * penalty sum, so the two stay separable and the UI can show "88 climate ·
   * off-season" instead of one opaque number. At 'ignore' the delta is exactly
   * zero and the ordering is bit-for-bit the pure-climate ranking.
   *
   * Peak is penalised at full weight; off-season is rewarded at half. The
   * asymmetry is deliberate — peak season reliably means crowds and higher
   * prices, whereas off-season is only sometimes a bargain and is sometimes
   * off for a reason (things shut, boats stop running).
   */
  const SEASON_WEIGHTS = { ignore: 0, some: 8, alot: 18 };

  const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  const MONTH_ABBR = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

  // Being too hot is a slightly worse miss than being too cold — you can add a
  // layer, you can't remove your skin.
  const OVER_TEMP_WEIGHT = 2.6;
  const UNDER_TEMP_WEIGHT = 2.0;

  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const mean = arr => arr.reduce((a, b) => a + b, 0) / arr.length;

  /* Which calendar months (1-12) does the current date window touch? */
  function monthsForState(state) {
    if (state.mode === 'exact' && state.startDate && state.endDate) {
      const start = new Date(state.startDate + 'T00:00:00');
      const end = new Date(state.endDate + 'T00:00:00');
      if (isNaN(start) || isNaN(end) || end < start) return [];
      const months = [];
      const cur = new Date(start.getFullYear(), start.getMonth(), 1);
      while (cur <= end) {
        months.push(cur.getMonth() + 1);
        cur.setMonth(cur.getMonth() + 1);
      }
      return [...new Set(months)];
    }
    return [...(state.months || [])].sort((a, b) => a - b);
  }

  /* Average a destination's monthly normals across the months in play. */
  function normalsFor(destId, months, climate) {
    const rows = months.map(m => climate[destId] && climate[destId][m - 1]).filter(Boolean);
    if (!rows.length) return null;
    return {
      high: Math.round(mean(rows.map(r => r.high))),
      low: Math.round(mean(rows.map(r => r.low))),
      rainPct: Math.round(mean(rows.map(r => r.rainPct))),
      precipMm: Math.round(mean(rows.map(r => r.precipMm)))
    };
  }

  /* Thresholds are deliberately strict. An earlier, looser set labelled 7 of the
   * top 8 "excellent" on a typical query, which makes the word carry no
   * information — if everything is excellent the ranking is doing the work
   * alone and the label is decoration. These give a visible spread instead. */
  function bucketFor(score) {
    if (score >= 88) return 'excellent';
    if (score >= 74) return 'strong';
    if (score >= 60) return 'good';
    if (score >= 42) return 'moderate';
    return 'weak';
  }

  /* One-line "why this ranked here", in the wireframe's established voice.
   * At most one qualifier so the row stays scannable. */
  function rationaleFor(bucket, n, preset) {
    const [tLo, tHi] = preset.range;
    // Below freezing that precipitation is falling as snow, so calling it "rain
    // chance" in a snow-seeking query is actively misleading.
    const wetLabel = preset.requiresSnow ? 'precip days' : 'rain chance';
    const base = `${bucket} match: avg ${n.high}°F, ~${n.rainPct}% ${wetLabel}`;
    let qualifier = '';

    if (preset.requiresSnow && n.low > 34) qualifier = 'likely too mild for snow';
    else if (preset.requiresSnow && (n.precipMm < 30 || n.rainPct < 22)) qualifier = 'cold but dry — little snowfall';
    else if (n.high > tHi + 3) qualifier = 'warmer than target';
    else if (n.high < tLo - 3) qualifier = 'cooler than target';
    else if (!preset.requiresSnow && n.rainPct >= 55) qualifier = 'frequent rain';
    else if (!preset.requiresSnow && n.rainPct <= 8) qualifier = 'very dry';
    else if (preset.swingWeight && n.high - n.low > 30) qualifier = 'big day/night swing';

    return qualifier ? `${base} — ${qualifier}` : base;
  }

  function scoreDestination(dest, state, climate, months) {
    const preset = PRESETS[state.chip] || PRESETS['warm-sunny'];
    const [tLo, tHi] = preset.range;
    const n = normalsFor(dest.id, months, climate);
    if (!n) return null;

    let penalty = 0;

    // 1. Temperature — zero inside the chip's target band, linear outside it.
    if (n.high > tHi) penalty += (n.high - tHi) * OVER_TEMP_WEIGHT;
    else if (n.high < tLo) penalty += (tLo - n.high) * UNDER_TEMP_WEIGHT;

    // 2. Rain, weighted by how much this trip type cares.
    penalty += n.rainPct * preset.rainWeight;

    // 3. "Mild" also wants stability, not just a moderate average.
    if (preset.swingWeight) {
      penalty += Math.max(0, (n.high - n.low) - 20) * preset.swingWeight;
    }

    // 4. "Snowy" needs cold nights AND moisture; missing either is disqualifying-ish.
    if (preset.requiresSnow) {
      penalty += Math.max(0, n.low - 30) * 2.2;
      penalty += Math.max(0, 30 - n.precipMm) * 0.5;
      // Cold alone isn't snowy. Without this, a dry continental winter (Seoul in
      // January: right in the temperature band, but only ~10% of days see any
      // precipitation) outranks places that actually get buried, like Sapporo.
      penalty += Math.max(0, 35 - n.rainPct) * 0.5;
    }

    /* The bucket describes CLIMATE match quality, so it is read off the climate
     * score alone — a peak-season demotion must not turn an "excellent" climate
     * into a "good" one. The season adjustment rides on top. */
    const climateScore = clamp(Math.round(100 - penalty), 0, 100);
    const bucket = bucketFor(climateScore);

    const season = seasonFor(dest, months);
    const w = SEASON_WEIGHTS[state.seasonWeight] || 0;
    const seasonDelta = season === 'peak' ? -w : season === 'off' ? Math.round(w / 2) : 0;

    return {
      dest,
      normals: n,
      climateScore,
      season,
      seasonDelta,
      score: clamp(climateScore + seasonDelta, 0, 100),
      bucket,
      rationale: rationaleFor(bucket, n, preset),
      seasonNote: seasonNoteFor(season, seasonDelta)
    };
  }

  /* Second rationale line, shown only when season actually moved the row. At
   * 'ignore' this is always null and the list looks exactly as it did before
   * the control existed. */
  function seasonNoteFor(season, seasonDelta) {
    if (!seasonDelta) return null;
    return season === 'peak'
      ? 'ranked down: peak season — crowds and higher prices'
      : 'ranked up: off-season — fewer crowds, lower prices';
  }

  /* Full ranking, best first. Ties broken by name so ordering is stable across
   * renders rather than depending on array order. */
  function rank(state, destinations, climate) {
    const months = monthsForState(state);
    if (!months.length) return [];
    return destinations
      .map(d => scoreDestination(d, state, climate, months))
      .filter(Boolean)
      .sort((a, b) => b.score - a.score || a.dest.name.localeCompare(b.dest.name));
  }

  /* Which season bucket does the current window fall in for a destination?
   * A window spanning several months takes the most-crowded month it touches —
   * if any part of the trip lands in peak season, prices and crowds follow. */
  function seasonFor(dest, months) {
    if (months.some(m => dest.peak.includes(m))) return 'peak';
    if (months.some(m => dest.shoulder.includes(m))) return 'shoulder';
    return 'off';
  }

  function describeWindow(state) {
    const months = monthsForState(state);
    if (!months.length) return 'no dates set';
    if (state.mode === 'exact') return `${state.startDate} → ${state.endDate}`;
    if (months.length === 1) return `${MONTH_NAMES[months[0] - 1]} ${state.year}`;
    return months.map(m => MONTH_NAMES[m - 1].slice(0, 3)).join(', ') + ` ${state.year}`;
  }

  root.RANK = {
    PRESETS, SETTINGS, SEASON_WEIGHTS, MONTH_NAMES, MONTH_ABBR,
    rank, scoreDestination, monthsForState, normalsFor, seasonFor, describeWindow,
    matchesSetting
  };
})(typeof window !== 'undefined' ? window : globalThis);
