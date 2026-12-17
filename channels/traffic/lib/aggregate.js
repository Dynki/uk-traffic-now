// Pulls every configured feed, tolerating failures, and returns one JSON payload for the page.
import { openMeteo } from './feeds/openmeteo.js';
import { tfl } from './feeds/tfl.js';
import { regionOf } from './regions.js';

const COLORS = { high: '#FF3D55', med: '#FF7A2F', low: '#FFB547' };

// Feeds not wired up yet: listed so the page and /api/live say plainly what is still sample data.
const PENDING = [
  { id: 'nh', name: 'National Highways', needs: 'NH_API_KEY (register at the National Highways developer portal)' },
  { id: 'tscot', name: 'Traffic Scotland', needs: 'DATEX II feed registration' },
  { id: 'twales', name: 'Traffic Wales', needs: 'feed access' },
  { id: 'tni', name: 'TrafficwatchNI', needs: 'feed access' },
  { id: 'bods', name: 'Bus Open Data', needs: 'BODS_API_KEY' }
];

const FEEDS = [
  { id: 'weather', name: 'Open-Meteo weather', run: openMeteo },
  { id: 'tfl', name: 'TfL road disruptions', run: tfl }
];

let cache = null;
const TTL_MS = 55_000;

export async function aggregate() {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.data;

  const results = await Promise.allSettled(FEEDS.map((f) => f.run()));
  const sources = [];
  const regions = {};
  const incidents = [];

  results.forEach((r, i) => {
    const f = FEEDS[i];
    if (r.status === 'rejected') {
      sources.push({ id: f.id, name: f.name, ok: false, error: String(r.reason?.message || r.reason) });
      return;
    }
    sources.push({ id: f.id, name: f.name, ok: true, count: r.value.count });
    for (const [id, patch] of Object.entries(r.value.regions || {})) regions[id] = { ...regions[id], ...patch };
    for (const e of r.value.incidents || []) incidents.push({ ...e, region: regionOf(e.lon, e.lat), color: COLORS[e.sev] });
  });

  const data = {
    generatedAt: new Date().toISOString(),
    sources,
    pending: PENDING,
    // Which areas the live incidents cover; the page keeps sample incidents only outside these.
    incidentCoverage: sources.some((s) => s.id === 'tfl' && s.ok) ? [{ name: 'Greater London', bbox: [-0.52, 51.28, 0.34, 51.7] }] : [],
    regions,
    incidents: incidents.slice(0, 40)
  };
  cache = { at: Date.now(), data };
  return data;
}
