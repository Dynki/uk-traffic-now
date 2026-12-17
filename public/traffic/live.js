// Polls /api/traffic/live and merges live figures into the page's REGIONS and INCIDENTS.
// Anything without a live source keeps its sample value, and the header tag says so.
/* global REGIONS, INCIDENTS */
(function () {
  'use strict';
  const POLL_MS = 60_000;
  const SHORT = { weather: 'Weather', tfl: 'London incidents' };
  const MAP_LIMIT = 10;
  const SAMPLE_INCIDENTS = INCIDENTS.slice();
  const seen = new Set();
  let first = true;

  window.LIVE_META = { live: false, tag: 'Sample data · connecting…' };

  const inside = (e, [w, s, east, n]) => e.lon >= w && e.lon <= east && e.lat >= s && e.lat <= n;

  function apply(d) {
    for (const [id, patch] of Object.entries(d.regions || {})) {
      const r = REGIONS.find((x) => x.id === id);
      if (r) Object.assign(r, patch);
    }

    const cover = (d.incidentCoverage || []).map((c) => c.bbox);
    const live = (d.incidents || [])
      .filter((e) => e.unplanned || e.sev !== 'low')
      .slice(0, MAP_LIMIT)
      .map((e) => ({ t: e.t, road: e.road, text: e.text, sev: e.sev, lon: e.lon, lat: e.lat, color: e.color, id: e.id, live: true }));
    const sample = SAMPLE_INCIDENTS.filter((e) => !cover.some((b) => inside(e, b)));
    const rank = { high: 0, med: 1, low: 2 };
    const merged = live.concat(sample).sort((a, b) => (rank[a.sev] - rank[b.sev]) || String(b.t).localeCompare(String(a.t)));
    INCIDENTS.splice(0, INCIDENTS.length, ...merged);

    // New live incidents after the first load get a soft chime.
    for (const e of live) {
      if (!seen.has(e.id)) {
        seen.add(e.id);
        if (!first && window.Soundtrack) window.Soundtrack.chime(e.sev);
      }
    }
    first = false;

    const ok = (d.sources || []).filter((s) => s.ok).map((s) => SHORT[s.id] || s.name);
    window.LIVE_META = ok.length
      ? { live: true, tag: 'Live: ' + ok.join(' · ') }
      : { live: false, tag: 'Sample data · live feeds offline' };
    window.DC.render();
  }

  async function pull() {
    try {
      const res = await fetch('/api/traffic/live', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      apply(await res.json());
    } catch (err) {
      console.warn('[live] feed unavailable, keeping last data:', err);
      if (first) { window.LIVE_META = { live: false, tag: 'Sample data · live feeds offline' }; window.DC.render(); }
    }
  }

  window.LiveData = { start() { pull(); setInterval(pull, POLL_MS); } };
})();
