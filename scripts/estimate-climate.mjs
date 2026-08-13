/* estimate-climate.mjs — gap-filler for destinations the API hasn't returned yet.
 *
 *     node scripts/estimate-climate.mjs
 *
 * Open-Meteo rate-limits hard on 10-year daily pulls, so a full fetch of all 54
 * destinations takes several passes. This script writes js/climate-data.js from
 * whatever real data is cached, and MODELS the remainder so the app is fully
 * usable in the meantime.
 *
 * Every destination is tagged in window.CLIMATE_SOURCE as 'era5' or 'estimated',
 * and the UI badges the estimated ones. That distinction must never be dropped:
 * the entire justification for real climate data is that Matt is making a real
 * trip decision, so an estimate has to announce itself.
 *
 * Re-run `node scripts/fetch-climate.mjs` until it completes to replace every
 * estimate with observations.
 *
 * ---- the model ----
 * Temperature follows an annual cosine peaking in July (northern) — which the
 * same formula handles for southern-hemisphere cities automatically, since
 * their July anchor is colder than January, flipping the amplitude's sign.
 * Where ANCHORS below carry real January/July values recovered from an earlier
 * successful fetch, the curve is pinned to actual observations at both
 * solstices and only the shoulder months are interpolated.
 */

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE_PATH = resolve(ROOT, '.climate-cache.json');

/* jan/jul: [high, low, rainPct]. Entries marked `real` were observed via ERA5
 * in an earlier run and recovered from that run's log; only the intervening
 * months are modelled. Unmarked entries are estimated end-to-end from the
 * location's documented climate. annualMm distributes precipitation totals. */
const ANCHORS = {
  // --- anchored on real observed Jan/Jul values ---
  'cairo':          { real: 1, jan: [67, 47, 4],  jul: [101, 74, 0],  annualMm: 25 },
  'windhoek':       { real: 1, jan: [86, 64, 31], jul: [70, 44, 0],   annualMm: 360 },
  'nairobi':        { real: 1, jan: [79, 58, 29], jul: [73, 54, 16],  annualMm: 900 },
  'amman':          { real: 1, jan: [53, 41, 31], jul: [91, 69, 0],   annualMm: 270 },
  'sapporo':        { real: 1, jan: [28, 15, 45], jul: [77, 63, 41],  annualMm: 1150 },
  'seoul':          { real: 1, jan: [35, 20, 10], jul: [84, 72, 54],  annualMm: 1400 },
  'ubud':           { real: 1, jan: [83, 73, 89], jul: [80, 70, 75],  annualMm: 2200 },
  'kathmandu':      { real: 1, jan: [61, 41, 16], jul: [79, 68, 100], annualMm: 1450 },
  'jaipur':         { real: 1, jan: [70, 47, 6],  jul: [92, 79, 68],  annualMm: 650 },
  'kochi':          { real: 1, jan: [86, 74, 19], jul: [82, 76, 98],  annualMm: 3000 },
  'colombo':        { real: 1, jan: [87, 73, 37], jul: [84, 77, 92],  annualMm: 2400 },
  'tashkent':       { real: 1, jan: [44, 26, 28], jul: [99, 72, 2],   annualMm: 450 },
  'santa-fe':       { real: 1, jan: [36, 21, 16], jul: [83, 62, 26],  annualMm: 360 },
  'banff':          { real: 1, jan: [24, 8, 18],  jul: [73, 47, 40],  annualMm: 470 },

  // --- fully estimated (never returned by the API) ---
  'dubai':          { jan: [76, 58, 8],  jul: [106, 88, 1],  annualMm: 100 },
  'victoria-falls': { jan: [88, 68, 45], jul: [79, 44, 0],   annualMm: 700,  rainPeak: 1,  rainRange: [0, 48] },
  'chiang-mai':     { jan: [84, 58, 3],  jul: [90, 76, 55],  annualMm: 1150, rainPeak: 8,  rainRange: [2, 60] },
  'hoi-an':         { jan: [76, 66, 33], jul: [92, 78, 20],  annualMm: 2100, rainPeak: 10, rainRange: [15, 70] },
  'luang-prabang':  { jan: [82, 58, 4],  jul: [89, 76, 55],  annualMm: 1400, rainPeak: 8,  rainRange: [3, 58] },
  'kyoto':          { jan: [48, 34, 25], jul: [89, 74, 45],  annualMm: 1600 },
  'queenstown':     { jan: [72, 48, 25], jul: [46, 30, 30],  annualMm: 900 },
  'hobart':         { jan: [71, 54, 28], jul: [53, 40, 40],  annualMm: 570 },
  'cairns':         { jan: [89, 76, 60], jul: [78, 62, 15],  annualMm: 2000, rainPeak: 2,  rainRange: [12, 62] },
  'nadi':           { jan: [88, 75, 60], jul: [82, 68, 20],  annualMm: 1900, rainPeak: 1,  rainRange: [18, 62] }
};

// Annual cosine peaking at `peakMonth` (1-12), passing through lo..hi.
const cycle = (m, lo, hi, peakMonth) => {
  const mid = (lo + hi) / 2, amp = (hi - lo) / 2;
  return mid + amp * Math.cos((2 * Math.PI * (m - peakMonth)) / 12);
};

function modelNormals(a) {
  const [hJan, lJan, rJan] = a.jan;
  const [hJul, lJul, rJul] = a.jul;

  const months = Array.from({ length: 12 }, (_, i) => {
    const m = i + 1;
    const high = cycle(m, hJan, hJul, 7);
    const low = high - cycle(m, hJan - lJan, hJul - lJul, 7);

    // Monsoon climates peak well away from the solstices, so those cities
    // override the default January<->July rain curve with their own phase.
    const rainPct = a.rainPeak
      ? cycle(m, a.rainRange[0], a.rainRange[1], a.rainPeak)
      : cycle(m, rJan, rJul, 7);

    return { high: Math.round(high), low: Math.round(low), rainPct: Math.max(0, Math.round(rainPct)) };
  });

  // Spread the annual precipitation total across months in proportion to how
  // often it rains, so wet months carry proportionally more millimetres.
  const totalRain = months.reduce((s, x) => s + x.rainPct, 0) || 1;
  months.forEach(x => { x.precipMm = Math.round((a.annualMm * x.rainPct) / totalRain); });

  return months;
}

const shim = { DESTINATIONS: null };
new Function('window', readFileSync(resolve(ROOT, 'js/destinations.js'), 'utf8'))(shim);

const real = existsSync(CACHE_PATH) ? JSON.parse(readFileSync(CACHE_PATH, 'utf8')) : {};
const climate = {};
const source = {};
const missing = [];

for (const d of shim.DESTINATIONS) {
  if (real[d.id]) {
    climate[d.id] = real[d.id];
    source[d.id] = 'era5';
  } else if (ANCHORS[d.id]) {
    climate[d.id] = modelNormals(ANCHORS[d.id]);
    source[d.id] = 'estimated';
  } else {
    missing.push(d.id);
  }
}

if (missing.length) {
  console.error(`No data and no ANCHORS entry for: ${missing.join(', ')}`);
  console.error('Add them to ANCHORS or remove them from destinations.js. Nothing written.');
  process.exit(1);
}

const nReal = Object.values(source).filter(s => s === 'era5').length;
const nEst = Object.values(source).length - nReal;

const out = `/* climate-data.js — GENERATED FILE, DO NOT EDIT BY HAND.
 *
 * ${nReal} of ${nReal + nEst} destinations are real ERA5 reanalysis observations
 * (Open-Meteo, 2015-2024 daily, reduced to monthly normals).
 * ${nEst} are MODELLED estimates — see scripts/estimate-climate.mjs. They exist
 * because the archive API rate-limits long pulls; re-run scripts/fetch-climate.mjs
 * until it completes to replace every estimate with observations.
 *
 * CLIMATE_SOURCE tells the two apart, and the UI badges the estimated ones.
 *
 * Shape: CLIMATE[destId][monthIndex 0-11] = { high, low, rainPct, precipMm }
 */

window.CLIMATE = ${JSON.stringify(climate)};

window.CLIMATE_SOURCE = ${JSON.stringify(source)};
`;

writeFileSync(resolve(ROOT, 'js/climate-data.js'), out);
console.log(`Wrote js/climate-data.js — ${nReal} observed, ${nEst} estimated, ${(Buffer.byteLength(out) / 1024).toFixed(1)} KB`);
if (nEst) console.log('Estimated: ' + Object.entries(source).filter(([, s]) => s === 'estimated').map(([k]) => k).join(', '));
