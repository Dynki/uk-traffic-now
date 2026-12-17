// Pulls the sky channel's live feeds, tolerating failures, into one JSON payload for the page.
//   AuroraWatch UK (Lancaster University): the UK aurora alert level.
//   NOAA SWPC: the planetary Kp index, observed and forecast.
//   Open-Meteo: hourly cloud cover for each city, for the next 36 hours.
import { CITIES } from './cities.js';

async function get(url, type = 'json') {
  const res = await fetch(url, { headers: { 'user-agent': 'uk-sky-now (livestream dashboard)' }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return type === 'json' ? res.json() : res.text();
}

async function aurora() {
  const xml = await get('https://aurorawatch-api.lancs.ac.uk/0.2/status/current-status.xml', 'text');
  const status = /status_id="(green|yellow|amber|red)"/.exec(xml)?.[1];
  const updated = /<datetime>([^<]+)<\/datetime>/.exec(xml)?.[1];
  if (!status) throw new Error('no status in response');
  return { status, updated };
}

async function kp() {
  const rows = await get('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json');
  // Either an array of objects or (older format) a header row followed by arrays.
  const list = Array.isArray(rows[0]) ? rows.slice(1).map((r) => ({ time_tag: r[0], kp: +r[1], observed: r[2] })) : rows;
  const pts = list.map((r) => ({ t: r.time_tag.replace(' ', 'T') + (r.time_tag.endsWith('Z') ? '' : 'Z'), kp: +r.kp, kind: r.observed }))
    .filter((r) => Number.isFinite(r.kp));
  const now = Date.now();
  const past = pts.filter((p) => Date.parse(p.t) <= now).slice(-8);
  const ahead = pts.filter((p) => Date.parse(p.t) > now).slice(0, 8);
  return { now: past.length ? past[past.length - 1].kp : null, past, ahead };
}

async function clouds() {
  const url = 'https://api.open-meteo.com/v1/forecast'
    + '?latitude=' + CITIES.map((c) => c.lat).join(',')
    + '&longitude=' + CITIES.map((c) => c.lon).join(',')
    + '&hourly=cloud_cover&forecast_hours=36&past_hours=2&timezone=GMT';
  const data = await get(url);
  const list = Array.isArray(data) ? data : [data];
  const out = {};
  list.forEach((d, i) => {
    out[CITIES[i].id] = { start: d.hourly.time[0] + ':00Z', cover: d.hourly.cloud_cover };
  });
  return out;
}

const FEEDS = [
  { id: 'aurora', name: 'AuroraWatch UK', run: aurora },
  { id: 'kp', name: 'NOAA Kp index', run: kp },
  { id: 'clouds', name: 'Open-Meteo cloud', run: clouds }
];

let cache = null;
const TTL_MS = 170_000;

export async function skyLive() {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.data;
  const results = await Promise.allSettled(FEEDS.map((f) => f.run()));
  const data = { generatedAt: new Date().toISOString(), sources: [] };
  results.forEach((r, i) => {
    const f = FEEDS[i];
    data.sources.push({ id: f.id, name: f.name, ok: r.status === 'fulfilled', error: r.status === 'rejected' ? String(r.reason?.message || r.reason) : undefined });
    if (r.status === 'fulfilled') data[f.id] = r.value;
  });
  cache = { at: Date.now(), data };
  return data;
}
