/* fetch-climate.mjs — one-off data build. Run by hand:
 *
 *     node scripts/fetch-climate.mjs
 *
 * Pulls 10 years of daily observations for every destination from Open-Meteo's
 * ERA5 reanalysis archive and reduces them to per-month climate normals, then
 * writes js/climate-data.js.
 *
 * Why precomputed rather than fetched live: 54 cities x 10 years is far too much
 * to request on every parameter change, and re-ranking needs to feel instant.
 * The data is still real observed data — it just isn't fetched at page load.
 * Re-run this script if you add destinations or want to roll the window forward.
 *
 * No API key required. https://open-meteo.com/en/docs/historical-weather-api
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const START = '2015-01-01';
const END = '2024-12-31';
const RAIN_DAY_MM = 1.0;      // a "rain day" — enough to actually affect a plan
const MAX_ATTEMPTS = 4;

/* Open-Meteo rate-limits by request *weight*, not request count, and a 10-year
 * daily series is heavy — empirically only ~10 of these land per minute before
 * the minutely limit trips. Hence the ~6s spacing and, on a 429, a full-minute
 * wait for the window to roll. Whole run takes ~6 minutes; it's a one-off. */
const THROTTLE_MS = 6500;
const RATE_LIMIT_WAIT_MS = 65_000;

// Successful fetches are cached so a mid-run failure doesn't cost a full re-run.
const CACHE_PATH = resolve(ROOT, '.climate-cache.json');

// Load destinations.js, which is written for the browser (assigns to window).
const shim = { DESTINATIONS: null };
new Function('window', readFileSync(resolve(ROOT, 'js/destinations.js'), 'utf8'))(shim);
const DESTINATIONS = shim.DESTINATIONS;

const sleep = ms => new Promise(r => setTimeout(r, ms));

function url(dest) {
  const p = new URLSearchParams({
    latitude: dest.lat,
    longitude: dest.lon,
    start_date: START,
    end_date: END,
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum',
    temperature_unit: 'fahrenheit',
    timezone: 'UTC'
  });
  return `https://archive-api.open-meteo.com/v1/archive?${p}`;
}

async function fetchDest(dest) {
  let lastErr;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const res = await fetch(url(dest));
      if (res.status === 429) throw Object.assign(new Error('rate limited'), { rateLimited: true });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${await res.text().catch(() => '')}`.trim());
      const json = await res.json();
      if (!json.daily?.time?.length) throw new Error('empty daily series');
      return json;
    } catch (err) {
      lastErr = err;
      if (attempt < MAX_ATTEMPTS) {
        // A 429 needs the minute window to roll over; anything else is likely
        // transient network and clears much faster.
        const wait = err.rateLimited ? RATE_LIMIT_WAIT_MS : THROTTLE_MS * attempt;
        if (err.rateLimited) process.stdout.write(' [rate limited, waiting 65s]');
        await sleep(wait);
      }
    }
  }
  throw new Error(`${dest.id}: ${lastErr.message}`);
}

/* Reduce a daily series to 12 monthly normals. Missing values are skipped
 * rather than treated as zero — a null precipitation reading is "unknown",
 * and averaging it as 0mm would quietly make a place look drier than it is. */
function toNormals(json) {
  const { time, temperature_2m_max: tmax, temperature_2m_min: tmin, precipitation_sum: precip } = json.daily;
  const acc = Array.from({ length: 12 }, () => ({
    highSum: 0, highN: 0, lowSum: 0, lowN: 0, precipSum: 0, precipN: 0, rainDays: 0, years: new Set()
  }));

  for (let i = 0; i < time.length; i++) {
    const m = Number(time[i].slice(5, 7)) - 1;
    const a = acc[m];
    a.years.add(time[i].slice(0, 4));
    if (tmax[i] != null) { a.highSum += tmax[i]; a.highN++; }
    if (tmin[i] != null) { a.lowSum += tmin[i]; a.lowN++; }
    if (precip[i] != null) {
      a.precipSum += precip[i];
      a.precipN++;
      if (precip[i] >= RAIN_DAY_MM) a.rainDays++;
    }
  }

  return acc.map((a, m) => {
    if (!a.highN || !a.lowN || !a.precipN) throw new Error(`month ${m + 1} has no usable observations`);
    return {
      high: Math.round(a.highSum / a.highN),
      low: Math.round(a.lowSum / a.lowN),
      // % of days in this month that saw >= 1mm of rain
      rainPct: Math.round((a.rainDays / a.precipN) * 100),
      // mean total precipitation for the month, in mm
      precipMm: Math.round(a.precipSum / a.years.size)
    };
  });
}

// Resume from cache if a previous run got part-way before failing.
const results = existsSync(CACHE_PATH) ? JSON.parse(readFileSync(CACHE_PATH, 'utf8')) : {};
const failures = [];
const cached = Object.keys(results).length;

console.log(`Fetching ${START}..${END} normals for ${DESTINATIONS.length} destinations...`);
if (cached) console.log(`Resuming — ${cached} already cached, will re-use.`);
console.log('');

for (const [i, dest] of DESTINATIONS.entries()) {
  const label = `${String(i + 1).padStart(2)}/${DESTINATIONS.length}  ${dest.id.padEnd(16)}`;

  if (results[dest.id]) {
    console.log(`${label} cached`);
    continue;
  }

  process.stdout.write(label);
  try {
    const normals = toNormals(await fetchDest(dest));
    results[dest.id] = normals;
    writeFileSync(CACHE_PATH, JSON.stringify(results));
    const jan = normals[0], jul = normals[6];
    const fmt = n => `${String(n.high).padStart(3)}/${String(n.low).padStart(3)}°F ${String(n.rainPct).padStart(3)}% rain`;
    console.log(` ok   jan ${fmt(jan)}   |   jul ${fmt(jul)}`);
  } catch (err) {
    console.log(` FAIL ${err.message}`);
    failures.push(dest.id);
  }
  await sleep(THROTTLE_MS);
}

/* Refuse to write a partial file. A climate file missing a handful of cities
 * still produces a confident-looking ranking that is quietly wrong, which is
 * strictly worse than no file at all. */
if (failures.length) {
  console.error(`\n${failures.length} destination(s) failed: ${failures.join(', ')}`);
  console.error(`Nothing written. Successful fetches are cached in ${CACHE_PATH} —`);
  console.error('just re-run and only the failures will be retried.');
  process.exit(1);
}

const source = Object.fromEntries(Object.keys(results).map(id => [id, 'era5']));

const out = `/* climate-data.js — GENERATED FILE, DO NOT EDIT BY HAND.
 *
 * Source:  Open-Meteo ERA5 reanalysis archive (https://open-meteo.com)
 * Window:  ${START} .. ${END} (10 years of daily observations)
 * Regen:   node scripts/fetch-climate.mjs
 *
 * Shape:   CLIMATE[destId][monthIndex 0-11] = { high, low, rainPct, precipMm }
 *          high/low  mean daily max/min, °F
 *          rainPct   % of days with >= ${RAIN_DAY_MM}mm precipitation
 *          precipMm  mean monthly precipitation total, mm
 *
 * Every destination here is observed, so CLIMATE_SOURCE is uniformly 'era5'.
 * It is emitted even so: the UI reads it to report provenance, and a missing
 * export makes the footer claim ZERO observed destinations at the exact moment
 * they all became real. Same shape as scripts/estimate-climate.mjs writes.
 */

window.CLIMATE = ${JSON.stringify(results)};

window.CLIMATE_SOURCE = ${JSON.stringify(source)};
`;

mkdirSync(resolve(ROOT, 'js'), { recursive: true });
writeFileSync(resolve(ROOT, 'js/climate-data.js'), out);

/* The cache is deliberately NOT deleted on success. It is the accumulated record
 * of every observation ever fetched, and the only thing that makes a re-run
 * resumable — deleting it meant a later scripts/estimate-climate.mjs run found
 * no data and no ANCHORS row for the observed cities, and exited 1. */

const kb = (Buffer.byteLength(out) / 1024).toFixed(1);
console.log(`\nWrote js/climate-data.js — ${Object.keys(results).length} destinations, ${kb} KB`);
