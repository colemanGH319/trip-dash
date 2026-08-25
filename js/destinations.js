/* destinations.js — the candidate pool.
 *
 * Hand-curated for SPREAD, not popularity: every continent, both hemispheres,
 * and genuinely different climate types. The goal is that any (date window +
 * climate preference) combination surfaces an interesting top 8 rather than
 * eight variations on the same beach town.
 *
 * Fields:
 *   id        stable key, also the join key into window.CLIMATE
 *   lat/lon   used for (a) the ERA5 climate fetch and (b) map pin placement
 *   peak/shoulder/off
 *             tourist seasonality by month (1-12). Hand-researched, NOT derived
 *             from the climate data — crowd/price season and nice-weather season
 *             are related but not the same thing (see Sapporo: February is peak
 *             *because* it's freezing, for the snow festival).
 *             Every month 1-12 appears exactly once per destination; validated
 *             at load time below.
 *   basePrice rough round-trip USD from FLIGHT_ORIGIN, used only for the
 *             explicitly-mocked flights tile. Not real pricing.
 *   settings  what KIND of place this is, from RANK.SETTINGS. Most places are
 *             genuinely several at once (Cape Town is coast AND mountains AND
 *             city), so this is a list and forcing one primary tag would make
 *             the filter lie. The rule for adding a tag: it must be a reason
 *             someone would actually pick this destination, not merely
 *             something within driving distance of it. Banff is not tagged
 *             `city` because nobody flies to Banff for the town.
 *             Validated at boot in app.js against RANK.SETTINGS.
 */

window.DESTINATIONS = [
  // ---------- Latin America ----------
  { id: 'oaxaca', name: 'Oaxaca', country: 'Mexico', lat: 17.06, lon: -96.72,
    peak: [12, 1, 4, 7], shoulder: [2, 3, 11], off: [5, 6, 8, 9, 10], basePrice: 480,
    settings: ['city', 'countryside'] },
  { id: 'puerto-vallarta', name: 'Puerto Vallarta', country: 'Mexico', lat: 20.65, lon: -105.22,
    peak: [12, 1, 2, 3], shoulder: [4, 11], off: [5, 6, 7, 8, 9, 10], basePrice: 420,
    settings: ['coast'] },
  { id: 'merida', name: 'Mérida', country: 'Mexico', lat: 20.97, lon: -89.62,
    peak: [12, 1, 2, 3], shoulder: [4, 11], off: [5, 6, 7, 8, 9, 10], basePrice: 450,
    settings: ['city', 'countryside'] },
  { id: 'cartagena', name: 'Cartagena', country: 'Colombia', lat: 10.39, lon: -75.51,
    peak: [12, 1, 2, 3, 4], shoulder: [7, 8], off: [5, 6, 9, 10, 11], basePrice: 520,
    settings: ['coast', 'city'] },
  { id: 'medellin', name: 'Medellín', country: 'Colombia', lat: 6.24, lon: -75.57,
    peak: [12, 1, 7, 8], shoulder: [2, 6, 11], off: [3, 4, 5, 9, 10], basePrice: 540,
    settings: ['city', 'mountains'] },
  { id: 'cusco', name: 'Cusco', country: 'Peru', lat: -13.53, lon: -71.97,
    peak: [6, 7, 8], shoulder: [4, 5, 9, 10], off: [11, 12, 1, 2, 3], basePrice: 720,
    settings: ['mountains', 'city'] },
  { id: 'buenos-aires', name: 'Buenos Aires', country: 'Argentina', lat: -34.60, lon: -58.38,
    peak: [11, 12, 2, 3], shoulder: [4, 9, 10], off: [1, 5, 6, 7, 8], basePrice: 880,
    settings: ['city'] },
  { id: 'bariloche', name: 'Bariloche', country: 'Argentina', lat: -41.13, lon: -71.31,
    peak: [1, 2, 7, 8], shoulder: [3, 12], off: [4, 5, 6, 9, 10, 11], basePrice: 980,
    settings: ['mountains', 'wilderness'] },
  { id: 'santiago', name: 'Santiago', country: 'Chile', lat: -33.45, lon: -70.67,
    peak: [12, 1, 2], shoulder: [3, 4, 10, 11], off: [5, 6, 7, 8, 9], basePrice: 850,
    settings: ['city', 'mountains'] },
  { id: 'rio', name: 'Rio de Janeiro', country: 'Brazil', lat: -22.91, lon: -43.17,
    peak: [12, 1, 2, 3], shoulder: [4, 5, 10, 11], off: [6, 7, 8, 9], basePrice: 800,
    settings: ['coast', 'city', 'mountains'] },
  { id: 'antigua-gt', name: 'Antigua', country: 'Guatemala', lat: 14.56, lon: -90.73,
    peak: [12, 1, 3, 4], shoulder: [2, 11], off: [5, 6, 7, 8, 9, 10], basePrice: 500,
    settings: ['city', 'mountains', 'countryside'] },
  { id: 'san-jose-cr', name: 'San José', country: 'Costa Rica', lat: 9.93, lon: -84.08,
    peak: [12, 1, 2, 3], shoulder: [4, 11], off: [5, 6, 7, 8, 9, 10], basePrice: 490,
    settings: ['wilderness', 'mountains'] },
  { id: 'la-paz-bo', name: 'La Paz', country: 'Bolivia', lat: -16.50, lon: -68.15,
    peak: [6, 7, 8], shoulder: [5, 9, 10], off: [11, 12, 1, 2, 3, 4], basePrice: 900,
    settings: ['mountains'] },
  { id: 'montevideo', name: 'Montevideo', country: 'Uruguay', lat: -34.90, lon: -56.16,
    peak: [12, 1, 2], shoulder: [3, 11], off: [4, 5, 6, 7, 8, 9, 10], basePrice: 920,
    settings: ['coast', 'city'] },
  { id: 'san-juan-pr', name: 'San Juan', country: 'Puerto Rico', lat: 18.47, lon: -66.11,
    peak: [12, 1, 2, 3], shoulder: [4, 11], off: [5, 6, 7, 8, 9, 10], basePrice: 380,
    settings: ['coast', 'city'] },

  // ---------- Europe ----------
  { id: 'lisbon', name: 'Lisbon', country: 'Portugal', lat: 38.72, lon: -9.14,
    peak: [6, 7, 8, 9], shoulder: [4, 5, 10], off: [11, 12, 1, 2, 3], basePrice: 620,
    settings: ['coast', 'city'] },
  { id: 'porto', name: 'Porto', country: 'Portugal', lat: 41.15, lon: -8.61,
    peak: [6, 7, 8, 9], shoulder: [4, 5, 10], off: [11, 12, 1, 2, 3], basePrice: 640,
    settings: ['coast', 'city'] },
  { id: 'seville', name: 'Seville', country: 'Spain', lat: 37.39, lon: -5.98,
    peak: [4, 5, 9, 10], shoulder: [3, 6, 11], off: [7, 8, 12, 1, 2], basePrice: 680,
    settings: ['city'] },
  { id: 'split', name: 'Split', country: 'Croatia', lat: 43.51, lon: 16.44,
    peak: [6, 7, 8], shoulder: [5, 9, 10], off: [11, 12, 1, 2, 3, 4], basePrice: 750,
    settings: ['coast', 'city'] },
  { id: 'palermo', name: 'Palermo', country: 'Italy', lat: 38.12, lon: 13.36,
    peak: [6, 7, 8, 9], shoulder: [4, 5, 10], off: [11, 12, 1, 2, 3], basePrice: 720,
    settings: ['coast', 'city'] },
  { id: 'athens', name: 'Athens', country: 'Greece', lat: 37.98, lon: 23.73,
    peak: [6, 7, 8, 9], shoulder: [4, 5, 10], off: [11, 12, 1, 2, 3], basePrice: 760,
    settings: ['city', 'coast'] },
  { id: 'krakow', name: 'Kraków', country: 'Poland', lat: 50.06, lon: 19.94,
    peak: [6, 7, 8], shoulder: [5, 9, 12], off: [1, 2, 3, 4, 10, 11], basePrice: 700,
    settings: ['city'] },
  { id: 'edinburgh', name: 'Edinburgh', country: 'Scotland', lat: 55.95, lon: -3.19,
    peak: [7, 8], shoulder: [5, 6, 9, 12], off: [1, 2, 3, 4, 10, 11], basePrice: 650,
    settings: ['city'] },
  { id: 'reykjavik', name: 'Reykjavík', country: 'Iceland', lat: 64.15, lon: -21.94,
    peak: [6, 7, 8], shoulder: [5, 9, 2, 3], off: [10, 11, 12, 1, 4], basePrice: 560,
    settings: ['wilderness', 'coast'] },
  { id: 'tromso', name: 'Tromsø', country: 'Norway', lat: 69.65, lon: 18.96,
    peak: [1, 2, 6, 7], shoulder: [3, 8, 11, 12], off: [4, 5, 9, 10], basePrice: 880,
    settings: ['wilderness', 'mountains', 'coast'] },
  { id: 'innsbruck', name: 'Innsbruck', country: 'Austria', lat: 47.27, lon: 11.39,
    peak: [1, 2, 7, 8], shoulder: [3, 6, 9, 12], off: [4, 5, 10, 11], basePrice: 780,
    settings: ['mountains'] },
  { id: 'tbilisi', name: 'Tbilisi', country: 'Georgia', lat: 41.72, lon: 44.78,
    peak: [5, 6, 9, 10], shoulder: [4, 7, 8], off: [11, 12, 1, 2, 3], basePrice: 820,
    settings: ['city', 'mountains'] },

  // ---------- Africa & Middle East ----------
  { id: 'marrakech', name: 'Marrakech', country: 'Morocco', lat: 31.63, lon: -7.99,
    peak: [3, 4, 5, 10, 11], shoulder: [2, 9, 12], off: [1, 6, 7, 8], basePrice: 700,
    settings: ['desert', 'city', 'mountains'] },
  { id: 'cape-town', name: 'Cape Town', country: 'South Africa', lat: -33.92, lon: 18.42,
    peak: [12, 1, 2], shoulder: [3, 4, 10, 11], off: [5, 6, 7, 8, 9], basePrice: 1050,
    settings: ['coast', 'mountains', 'city'] },
  { id: 'zanzibar', name: 'Zanzibar', country: 'Tanzania', lat: -6.16, lon: 39.19,
    peak: [6, 7, 8, 9, 12, 1, 2], shoulder: [3, 10], off: [4, 5, 11], basePrice: 1100,
    settings: ['coast'] },
  { id: 'cairo', name: 'Cairo', country: 'Egypt', lat: 30.04, lon: 31.24,
    peak: [10, 11, 12, 1, 2, 3], shoulder: [4, 9], off: [5, 6, 7, 8], basePrice: 800,
    settings: ['desert', 'city'] },
  { id: 'windhoek', name: 'Windhoek', country: 'Namibia', lat: -22.56, lon: 17.08,
    peak: [7, 8, 9], shoulder: [5, 6, 10], off: [11, 12, 1, 2, 3, 4], basePrice: 1150,
    settings: ['desert', 'wilderness'] },
  { id: 'nairobi', name: 'Nairobi', country: 'Kenya', lat: -1.29, lon: 36.82,
    peak: [7, 8, 9, 1, 2], shoulder: [6, 10, 12], off: [3, 4, 5, 11], basePrice: 1000,
    settings: ['wilderness'] },
  { id: 'amman', name: 'Amman', country: 'Jordan', lat: 31.95, lon: 35.93,
    peak: [3, 4, 5, 9, 10, 11], shoulder: [2, 6], off: [7, 8, 12, 1], basePrice: 850,
    settings: ['desert', 'city'] },
  { id: 'dubai', name: 'Dubai', country: 'UAE', lat: 25.20, lon: 55.27,
    peak: [11, 12, 1, 2, 3], shoulder: [4, 10], off: [5, 6, 7, 8, 9], basePrice: 780,
    settings: ['desert', 'city', 'coast'] },
  { id: 'victoria-falls', name: 'Victoria Falls', country: 'Zimbabwe', lat: -17.93, lon: 25.83,
    peak: [7, 8, 9], shoulder: [4, 5, 6, 10], off: [11, 12, 1, 2, 3], basePrice: 1200,
    settings: ['wilderness'] },

  // ---------- Asia ----------
  { id: 'chiang-mai', name: 'Chiang Mai', country: 'Thailand', lat: 18.79, lon: 98.98,
    peak: [11, 12, 1, 2], shoulder: [3, 10], off: [4, 5, 6, 7, 8, 9], basePrice: 900,
    settings: ['city', 'mountains', 'countryside'] },
  { id: 'hoi-an', name: 'Hoi An', country: 'Vietnam', lat: 15.88, lon: 108.33,
    peak: [2, 3, 4], shoulder: [1, 5, 6, 7, 8], off: [9, 10, 11, 12], basePrice: 950,
    settings: ['coast', 'city', 'countryside'] },
  { id: 'luang-prabang', name: 'Luang Prabang', country: 'Laos', lat: 19.89, lon: 102.14,
    peak: [11, 12, 1, 2], shoulder: [3, 10], off: [4, 5, 6, 7, 8, 9], basePrice: 1000,
    settings: ['countryside', 'city', 'mountains'] },
  { id: 'kyoto', name: 'Kyoto', country: 'Japan', lat: 35.01, lon: 135.77,
    peak: [3, 4, 10, 11], shoulder: [5, 9, 12], off: [1, 2, 6, 7, 8], basePrice: 950,
    settings: ['city'] },
  { id: 'sapporo', name: 'Sapporo', country: 'Japan', lat: 43.06, lon: 141.35,
    peak: [2, 7, 8], shoulder: [1, 9, 12], off: [3, 4, 5, 6, 10, 11], basePrice: 1000,
    settings: ['mountains'] },
  { id: 'seoul', name: 'Seoul', country: 'South Korea', lat: 37.57, lon: 126.98,
    peak: [4, 5, 9, 10], shoulder: [3, 6, 11], off: [7, 8, 12, 1, 2], basePrice: 920,
    settings: ['city'] },
  { id: 'ubud', name: 'Ubud (Bali)', country: 'Indonesia', lat: -8.51, lon: 115.26,
    peak: [7, 8, 12], shoulder: [4, 5, 6, 9], off: [1, 2, 3, 10, 11], basePrice: 1080,
    settings: ['countryside', 'wilderness'] },
  { id: 'kathmandu', name: 'Kathmandu', country: 'Nepal', lat: 27.72, lon: 85.32,
    peak: [10, 11, 3, 4], shoulder: [2, 5, 9, 12], off: [1, 6, 7, 8], basePrice: 1050,
    settings: ['mountains'] },
  { id: 'jaipur', name: 'Jaipur', country: 'India', lat: 26.91, lon: 75.79,
    peak: [11, 12, 1, 2], shoulder: [3, 10], off: [4, 5, 6, 7, 8, 9], basePrice: 980,
    settings: ['desert', 'city'] },
  { id: 'kochi', name: 'Kochi (Kerala)', country: 'India', lat: 9.93, lon: 76.27,
    peak: [12, 1, 2, 3], shoulder: [4, 11], off: [5, 6, 7, 8, 9, 10], basePrice: 1020,
    settings: ['coast', 'countryside'] },
  { id: 'colombo', name: 'Colombo', country: 'Sri Lanka', lat: 6.93, lon: 79.86,
    peak: [12, 1, 2, 3], shoulder: [4, 7, 8, 11], off: [5, 6, 9, 10], basePrice: 1040,
    settings: ['coast', 'city'] },
  { id: 'tashkent', name: 'Tashkent', country: 'Uzbekistan', lat: 41.30, lon: 69.24,
    peak: [4, 5, 9, 10], shoulder: [3, 6, 11], off: [7, 8, 12, 1, 2], basePrice: 950,
    settings: ['city', 'desert'] },

  // ---------- Oceania ----------
  { id: 'queenstown', name: 'Queenstown', country: 'New Zealand', lat: -45.03, lon: 168.66,
    peak: [12, 1, 2, 7, 8], shoulder: [3, 9, 10, 11], off: [4, 5, 6], basePrice: 1400,
    settings: ['mountains', 'wilderness'] },
  { id: 'hobart', name: 'Hobart', country: 'Australia', lat: -42.88, lon: 147.33,
    peak: [12, 1, 2], shoulder: [3, 10, 11], off: [4, 5, 6, 7, 8, 9], basePrice: 1450,
    settings: ['coast', 'wilderness'] },
  { id: 'cairns', name: 'Cairns', country: 'Australia', lat: -16.92, lon: 145.77,
    peak: [6, 7, 8, 9], shoulder: [5, 10], off: [11, 12, 1, 2, 3, 4], basePrice: 1500,
    settings: ['coast', 'wilderness'] },
  { id: 'nadi', name: 'Nadi', country: 'Fiji', lat: -17.80, lon: 177.42,
    peak: [6, 7, 8, 9], shoulder: [5, 10], off: [11, 12, 1, 2, 3, 4], basePrice: 1350,
    settings: ['coast'] },

  // ---------- North America ----------
  { id: 'santa-fe', name: 'Santa Fe', country: 'USA', lat: 35.69, lon: -105.94,
    peak: [6, 7, 8, 9], shoulder: [4, 5, 10], off: [11, 12, 1, 2, 3], basePrice: 340,
    settings: ['desert', 'city', 'mountains'] },
  { id: 'banff', name: 'Banff', country: 'Canada', lat: 51.18, lon: -115.57,
    peak: [6, 7, 8], shoulder: [1, 2, 3, 9, 12], off: [4, 5, 10, 11], basePrice: 520,
    settings: ['mountains', 'wilderness'] }
];

/* Seasonality data is hand-entered, so it is easy to typo a month or drop one.
 * Validate at load rather than letting a malformed entry silently render a
 * gappy season bar. */
(function validateSeasonality() {
  const problems = [];
  window.DESTINATIONS.forEach(d => {
    const all = [...d.peak, ...d.shoulder, ...d.off].sort((a, b) => a - b);
    const expected = Array.from({ length: 12 }, (_, i) => i + 1);
    if (all.length !== 12 || all.some((m, i) => m !== expected[i])) {
      problems.push(`${d.id}: months are [${all.join(',')}], expected each of 1-12 exactly once`);
    }
  });
  if (problems.length) {
    console.error('[destinations] seasonality validation failed:\n' + problems.join('\n'));
  }
})();
