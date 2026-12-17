// Region bounding boxes [west, south, east, north], matching channels/traffic/map/regions.js.txt.
export const REGIONS = {
  lse: [-1.6, 50.72, 1.45, 52.0],
  mid: [-2.9, 51.95, -0.6, 53.12],
  north: [-3.2, 53.15, -0.3, 54.1],
  scot: [-4.75, 55.5, -2.8, 56.45],
  wales: [-4.3, 51.25, -1.9, 52.1],
  ni: [-8.2, 54.0, -5.4, 55.35]
};

export function regionOf(lon, lat) {
  for (const [id, [w, s, e, n]] of Object.entries(REGIONS)) {
    if (lon >= w && lon <= e && lat >= s && lat <= n) return id;
  }
  return null;
}

export async function fetchJson(url, { timeoutMs = 8000, headers = {} } = {}) {
  const res = await fetch(url, { headers: { accept: 'application/json', ...headers }, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export function hhmm(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
}
