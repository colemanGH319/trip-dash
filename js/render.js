/* render.js — tile renderers.
 *
 * Every function here is (container, data) -> void and writes innerHTML.
 * Click handling is delegated from app.js rather than bound per-node, so a
 * re-render never has to worry about detaching listeners.
 */
(function (root) {
  'use strict';

  const { MONTH_ABBR, MONTH_NAMES, seasonFor, PRESETS } = root.RANK;

  /* ---- flights mock configuration -------------------------------------
   * ALL OF THIS IS INVENTED. There is no flight API in v1. Prices are a base
   * fare scaled by season and origin distance; duration is derived from
   * great-circle distance. Origin is user-selectable from ORIGINS below. */
  const ORIGINS = [
    { id: 'jfk', name: 'New York (JFK)',    lat: 40.64, lon: -73.78 },
    { id: 'ewr', name: 'Newark (EWR)',      lat: 40.69, lon: -74.17 },
    { id: 'bos', name: 'Boston (BOS)',      lat: 42.36, lon: -71.01 },
    { id: 'iad', name: 'Washington (IAD)',  lat: 38.95, lon: -77.46 },
    { id: 'mia', name: 'Miami (MIA)',       lat: 25.79, lon: -80.29 },
    { id: 'atl', name: 'Atlanta (ATL)',     lat: 33.64, lon: -84.43 },
    { id: 'ord', name: 'Chicago (ORD)',     lat: 41.98, lon: -87.90 },
    { id: 'dfw', name: 'Dallas (DFW)',      lat: 32.90, lon: -97.04 },
    { id: 'den', name: 'Denver (DEN)',      lat: 39.86, lon: -104.67 },
    { id: 'lax', name: 'Los Angeles (LAX)', lat: 33.94, lon: -118.41 },
    { id: 'sfo', name: 'San Francisco (SFO)', lat: 37.62, lon: -122.38 },
    { id: 'sea', name: 'Seattle (SEA)',     lat: 47.45, lon: -122.31 }
  ];
  // basePrice in destinations.js was authored as a round trip from JFK, so any
  // other origin is priced by how much further (or nearer) it is than JFK.
  const PRICE_REFERENCE = ORIGINS[0];
  const SEASON_PRICE_MULTIPLIER = { peak: 1.35, shoulder: 1.0, off: 0.82 };
  const CRUISE_MPH = 500;

  /* Representative day counts for the trip-length bands, used only to amortise
   * the airfare. Monthly climate normals can't resolve trip length, so this is
   * the one place the control can honestly change a number. */
  const TRIP_DAYS = { '3-5': 4, '7-10': 8, '11-14': 12, '15+': 16 };

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* Some destinations' climate is modelled rather than observed (the archive API
   * rate-limits long pulls; see scripts/estimate-climate.mjs). Since the whole
   * point of using real data is that Matt is making a real decision, an estimate
   * has to say so everywhere it could influence a choice — both in the ranked
   * list he picks from and on the tile he reads the numbers off. */
  const isEstimated = id => (root.CLIMATE_SOURCE || {})[id] === 'estimated';
  const EST_TITLE = 'Climate here is modelled, not measured — see the data provenance note at the foot of the page';

  /* ---- map ------------------------------------------------------------
   * Equirectangular. The viewport is cropped to +82..-50 latitude rather than
   * the full +90..-90: nothing in the destination pool sits outside that, and
   * the crop buys back a lot of vertical space that would otherwise be empty
   * ocean and Antarctica. */
  const MAP_W = 360, MAP_LAT_TOP = 82, MAP_LAT_BOTTOM = -50;
  const MAP_H = MAP_LAT_TOP - MAP_LAT_BOTTOM;

  const projectX = lon => lon + 180;
  const projectY = lat => MAP_LAT_TOP - lat;

  function ringToPath(ring) {
    return ring.map((p, i) => `${i ? 'L' : 'M'}${projectX(p[0]).toFixed(1)} ${projectY(p[1]).toFixed(1)}`).join('') + 'Z';
  }

  function renderMap(container, ranked, selectedIds) {
    const land = (root.WORLD_RINGS || []).map(r => `<path class="map-land" d="${ringToPath(r)}"/>`).join('');

    const graticule = [
      ...[-120, -60, 0, 60, 120].map(lon =>
        `<line class="map-graticule" x1="${projectX(lon)}" y1="0" x2="${projectX(lon)}" y2="${MAP_H}"/>`),
      ...[60, 30, 0, -30].map(lat =>
        `<line class="map-graticule" x1="0" y1="${projectY(lat)}" x2="${MAP_W}" y2="${projectY(lat)}"/>`)
    ].join('');

    // Selected pins are drawn last so they sit above the unselected ones.
    const ordered = [...ranked].sort((a, b) =>
      Number(selectedIds.includes(a.dest.id)) - Number(selectedIds.includes(b.dest.id)));

    /* Selected destinations are often geographically close (two Mexican towns,
     * say), so a fixed label offset overlaps into mush. Alternate above/below
     * in west-to-east order, which separates any adjacent pair. */
    const labelSide = {};
    ranked.filter(r => selectedIds.includes(r.dest.id))
      .sort((a, b) => a.dest.lon - b.dest.lon)
      .forEach((r, i) => { labelSide[r.dest.id] = i % 2 === 0 ? -6 : 11; });

    const pins = ordered.map(r => {
      const isSel = selectedIds.includes(r.dest.id);
      const x = projectX(r.dest.lon), y = projectY(r.dest.lat);
      return `<circle class="map-pin${isSel ? ' is-selected' : ''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${isSel ? 3.4 : 2.2}"><title>${esc(r.dest.name)}, ${esc(r.dest.country)}</title></circle>`;
    }).join('');

    /* Labels go in a separate pass after every pin, each on its own backing
     * plate. Without the plate an unselected pin sitting beside a label reads as
     * part of the word ("CChiang Mai"), which looks like a typo rather than a
     * map artefact. Monospace at 7px advances ~4.2px per character. */
    const labels = ranked.filter(r => selectedIds.includes(r.dest.id)).map(r => {
      const x = projectX(r.dest.lon), y = projectY(r.dest.lat) + labelSide[r.dest.id];
      const w = r.dest.name.length * 4.2 + 4;
      return `<rect class="map-label-plate" x="${(x - w / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" width="${w.toFixed(1)}" height="8"/>
              <text class="map-pin-label" x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle">${esc(r.dest.name)}</text>`;
    }).join('');

    container.innerHTML =
      `<svg viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="World map showing ${ranked.length} ranked destinations, ${selectedIds.length} selected">
         <rect x="0" y="0" width="${MAP_W}" height="${MAP_H}" fill="#f4f4f2"/>
         ${graticule}${land}${pins}${labels}
       </svg>`;
  }

  /* ---- ranked list ---- */
  function renderRankedList(container, top, selectedIds, maxSelected, emptyMessage) {
    if (!top.length) {
      container.innerHTML = `<div class="empty-state">${emptyMessage ||
        'No destinations to rank &mdash; pick at least one month in the date window above.'}</div>`;
      return;
    }
    const atCap = selectedIds.length >= maxSelected;

    container.innerHTML = top.map(r => {
      const isSel = selectedIds.includes(r.dest.id);
      const locked = atCap && !isSel;
      // r.rank is the destination's true position in the full ranking, which is
      // not the row index once out-of-top-8 selections are pinned into the list.
      /* The score is shown split rather than as one number: the climate figure is
       * what the rationale line actually describes, and the season chip is the
       * separate judgment layered on top. Collapsing them would make a
       * peak-season demotion look like a worse climate. */
      const seasonNote = r.seasonNote
        ? `<div class="season-note">&#8627; ${esc(r.seasonNote)}</div>` : '';

      return `<div class="ranked-item${isSel ? ' is-selected' : ''}">
        <div class="rank-badge">${r.rank}</div>
        <div class="ranked-item-body">
          <div class="name">${esc(r.dest.name)} <span class="country">${esc(r.dest.country)}</span>${
            isEstimated(r.dest.id) ? ` <span class="est-tag" title="${EST_TITLE}">est.</span>` : ''}</div>
          <div class="rationale">${esc(r.rationale)}</div>
          ${seasonNote}
        </div>
        <div class="score-cell">
          <div class="score-climate"><span class="n">${r.climateScore}</span> climate</div>
          <div class="season-chip season-${esc(r.season)}">${r.season === 'off' ? 'off-season' : esc(r.season) + ' season'}</div>
        </div>
        <button type="button"
                class="select-toggle${isSel ? ' selected' : ''}"
                data-select="${esc(r.dest.id)}"
                aria-pressed="${isSel}"
                ${locked ? 'disabled' : ''}
                title="${locked ? `Deselect one of your ${maxSelected} first` : (isSel ? 'Remove from comparison' : 'Add to comparison')}">
          ${isSel ? '&check; selected' : '+ compare'}
        </button>
      </div>`;
    }).join('');
  }

  /* ---- 12-month temperature chart --------------------------------------
   * Takes an explicit shared [domainMin, domainMax] so the three tiles use one
   * scale. Per-chart auto-scaling would make a 60°F city and a 95°F city draw
   * identical-looking bars, which is exactly backwards for a comparison view. */
  function tempChartSvg(normals12, activeMonths, state, domain) {
    const W = 260, H = 100;
    const X0 = 28, X1 = 254, Y0 = 6, Y1 = 80;
    const [dmin, dmax] = domain;
    const span = Math.max(1, dmax - dmin);
    const yFor = t => Y1 - ((t - dmin) / span) * (Y1 - Y0);
    const slot = (X1 - X0) / 12;
    const barW = Math.min(13, slot - 5);

    const clampY = y => Math.max(Y0, Math.min(Y1, y));

    // Target temperature band, drawn behind the bars. It comes from the selected
    // climate chip, which is the sole owner of the target — so the band answers
    // "which months of the year does this place actually hit what I asked for".
    const preset = PRESETS[state.chip] || PRESETS['warm-sunny'];
    const bandTop = clampY(yFor(preset.range[1]));
    const bandBottom = clampY(yFor(preset.range[0]));
    const band = bandBottom > bandTop
      ? `<rect class="target-band" x="${X0}" y="${bandTop}" width="${X1 - X0}" height="${bandBottom - bandTop}"/>
         <line class="target-line" x1="${X0}" y1="${bandTop}" x2="${X1}" y2="${bandTop}"/>
         <line class="target-line" x1="${X0}" y1="${bandBottom}" x2="${X1}" y2="${bandBottom}"/>`
      : '';

    const bars = normals12.map((n, m) => {
      const active = activeMonths.includes(m + 1);
      const x = X0 + slot * m + (slot - barW) / 2;
      const yHigh = clampY(yFor(n.high));
      const yLow = clampY(yFor(n.low));
      return `<rect class="band${active ? ' band-active' : ''}" x="${x.toFixed(1)}" y="${yHigh.toFixed(1)}"
                width="${barW.toFixed(1)}" height="${Math.max(1, yLow - yHigh).toFixed(1)}"
                ><title>${MONTH_NAMES[m]}: ${n.high}°F / ${n.low}°F, ~${n.rainPct}% rain days</title></rect>`;
    }).join('');

    const labels = normals12.map((_, m) => {
      const active = activeMonths.includes(m + 1);
      return `<text class="month-label${active ? ' active' : ''}" x="${(X0 + slot * m + slot / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle">${MONTH_ABBR[m]}</text>`;
    }).join('');

    const ticks = [dmax, Math.round((dmax + dmin) / 2), dmin].map(t =>
      `<text class="axis-label" x="${X0 - 4}" y="${(yFor(t) + 2).toFixed(1)}" text-anchor="end">${t}</text>`).join('');

    return `<svg class="temp-chart" viewBox="0 0 ${W} ${H}" role="img"
      aria-label="Monthly average high and low temperatures across the year; your selected months are highlighted">
      ${band}
      <line class="axis" x1="${X0}" y1="${Y1}" x2="${X1}" y2="${Y1}"/>
      <line class="axis" x1="${X0}" y1="${Y0}" x2="${X0}" y2="${Y1}"/>
      ${ticks}${bars}${labels}
    </svg>`;
  }

  function emptySlot(message) {
    return `<div class="box"><div class="empty-state">${message}</div></div>`;
  }

  const SLOT_HINT = 'empty slot &mdash;<br>select a destination above';

  /* Pads a grid out to `maxSelected` cells so the three-up layout stays stable
   * whether 0, 1, 2 or 3 destinations are chosen. */
  function padSlots(cells, maxSelected) {
    const out = cells.slice();
    while (out.length < maxSelected) out.push(emptySlot(SLOT_HINT));
    return out.join('');
  }

  /* ---- step 6: climate & weather ---- */
  function renderClimateTiles(container, selected, state, months, climate) {
    if (!selected.length) {
      container.innerHTML = padSlots([], 3);
      return;
    }

    // One shared vertical scale across all selected tiles.
    let dmin = Infinity, dmax = -Infinity;
    selected.forEach(r => (climate[r.dest.id] || []).forEach(n => {
      dmin = Math.min(dmin, n.low);
      dmax = Math.max(dmax, n.high);
    }));
    dmin = Math.floor((dmin - 3) / 5) * 5;
    dmax = Math.ceil((dmax + 3) / 5) * 5;

    const cells = selected.map(r => {
      const n = r.normals;
      const swing = n.high - n.low;
      const est = isEstimated(r.dest.id);
      return `<section class="box">
        <h2>${esc(r.dest.name)}<br><span class="city-country">${esc(r.dest.country)}</span></h2>
        ${est ? `<div class="est-band" title="${EST_TITLE}">ESTIMATED &mdash; MODELLED, NOT MEASURED</div>` : ''}
        <p class="caption">${est
          ? 'Modelled from this location&rsquo;s documented climate &mdash; not observed data.'
          : 'Observed monthly normals, 2015&ndash;2024.'} Highlighted bars are your selected months.</p>
        ${tempChartSvg(climate[r.dest.id], months, state, [dmin, dmax])}
        <div class="stat-line"><span class="k">avg daily high</span><span class="v">${n.high}&deg;F</span></div>
        <div class="stat-line"><span class="k">avg daily low</span><span class="v">${n.low}&deg;F</span></div>
        <div class="stat-line"><span class="k">day/night swing</span><span class="v">${swing}&deg;F</span></div>
        <div class="stat-line"><span class="k">rain chance</span><span class="v">~${n.rainPct}% of days</span></div>
        <div class="stat-line"><span class="k">monthly rainfall</span><span class="v">${n.precipMm} mm</span></div>
      </section>`;
    });

    container.innerHTML = padSlots(cells, 3);
  }

  /* ---- step 7: seasonality & pricing ---- */
  function renderSeasonalityTiles(container, selected, months) {
    if (!selected.length) {
      container.innerHTML = padSlots([], 3);
      return;
    }

    const cells = selected.map(r => {
      const d = r.dest;
      const season = seasonFor(d, months);
      const dots = { peak: 3, shoulder: 2, off: 1 }[season];
      const priceLabel = { peak: 'HIGH', shoulder: 'MEDIUM', off: 'LOW' }[season];

      const segs = Array.from({ length: 12 }, (_, i) => {
        const m = i + 1;
        const kind = d.peak.includes(m) ? 'peak' : d.shoulder.includes(m) ? 'shoulder' : 'off';
        const inWindow = months.includes(m);
        return `<div class="seg seg-${kind}${inWindow ? ' in-window' : ''}" title="${MONTH_NAMES[i]}: ${kind} season">${MONTH_ABBR[i]}</div>`;
      }).join('');

      const windowNames = months.map(m => MONTH_NAMES[m - 1].slice(0, 3)).join(', ');

      return `<section class="box">
        <h2>${esc(d.name)}<br><span class="city-country">${esc(d.country)}</span></h2>
        <p class="caption">Tourist season by month. Outlined months are your travel window.</p>
        <div class="season-bar-track">${segs}</div>
        <div class="marker-note">&#9650; ${windowNames} falls in: <strong>${season.toUpperCase()}-SEASON</strong></div>
        <div class="price-signal">
          ${[1, 2, 3].map(i => `<div class="price-dot${i <= dots ? ' filled' : ''}"></div>`).join('')}
          <span class="lbl">relative cost &amp; crowds: ${priceLabel}</span>
        </div>
      </section>`;
    });

    container.innerHTML = padSlots(cells, 3);
  }

  /* ---- step 8: flights (MOCK) ---- */
  function haversineMiles(a, b) {
    const R = 3958.8, toRad = d => d * Math.PI / 180;
    const dLat = toRad(b.lat - a.lat), dLon = toRad(b.lon - a.lon);
    const h = Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function renderFlightTiles(container, selected, months, state) {
    if (!selected.length) {
      container.innerHTML = padSlots([], 3);
      return;
    }

    const origin = ORIGINS.find(o => o.id === state.origin) || ORIGINS[0];
    const days = TRIP_DAYS[state.tripLength] || 8;

    const cells = selected.map(r => {
      const d = r.dest;
      const season = seasonFor(d, months);
      const miles = Math.round(haversineMiles(origin, d));
      const stops = miles > 7000 ? 2 : miles > 3500 ? 1 : 0;
      // Round to quarter-hours in minutes, THEN split — rounding the fractional
      // part on its own can round up to a full 60 and print "11h 60m".
      const totalMin = Math.round((miles / CRUISE_MPH + stops * 1.75) * 4) * 15;
      const h = Math.floor(totalMin / 60), min = totalMin % 60;
      /* Fares scale sublinearly with distance — a flight twice as far is not
       * twice the price — so the origin adjustment is damped rather than a raw
       * mileage ratio. Still invented; still behind the MOCK band. */
      const refMiles = Math.max(1, haversineMiles(PRICE_REFERENCE, d));
      const originFactor = Math.pow(miles / refMiles, 0.6);
      const price = Math.round((d.basePrice * SEASON_PRICE_MULTIPLIER[season] * originFactor) / 10) * 10;
      const perDay = Math.round(price / days);

      return `<section class="box flights-box">
        <h2>${esc(d.name)}<br><span class="city-country">${esc(d.country)}</span></h2>
        <div class="mock-band">MOCK DATA &mdash; NOT REAL PRICING</div>
        <div class="stat-line"><span class="k">from</span><span class="v">${esc(origin.name)}</span></div>
        <div class="stat-line"><span class="k">est. round trip</span><span class="v">~$${price.toLocaleString()}</span></div>
        <div class="stat-line"><span class="k">airfare per day</span><span class="v">~$${perDay.toLocaleString()} &times; ${days}d</span></div>
        <div class="stat-line"><span class="k">est. travel time</span><span class="v">~${h}h ${min}m</span></div>
        <div class="stat-line"><span class="k">stops</span><span class="v">${stops === 0 ? 'nonstop' : stops + ' stop' + (stops > 1 ? 's' : '')}</span></div>
        <div class="stat-line"><span class="k">great-circle distance</span><span class="v">${miles.toLocaleString()} mi</span></div>
        <p class="caption" style="margin: 8px 0 0;">Modelled from a base fare &times; ${season}-season multiplier. Not a quote.</p>
      </section>`;
    });

    container.innerHTML = padSlots(cells, 3);
  }

  root.RENDER = {
    renderMap, renderRankedList, renderClimateTiles, renderSeasonalityTiles, renderFlightTiles,
    ORIGINS
  };
})(window);
