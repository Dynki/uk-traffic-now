// The ISS's latest orbital elements (TLE). CelesTrak first, wheretheiss.at as a fallback.
// CelesTrak asks clients not to fetch the same data more than once every two hours, so the
// endpoint is cached at the edge for six hours and in memory here.
let cache = null;
const TTL_MS = 6 * 3600_000;

async function celestrak() {
  const res = await fetch('https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=tle', { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const lines = (await res.text()).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const l1 = lines.find((l) => l.startsWith('1 ')), l2 = lines.find((l) => l.startsWith('2 '));
  if (!l1 || !l2) throw new Error('no TLE in response');
  return { source: 'CelesTrak', l1, l2 };
}

async function whereTheIss() {
  const res = await fetch('https://api.wheretheiss.at/v1/satellites/25544/tles', { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const d = await res.json();
  if (!d.line1 || !d.line2) throw new Error('no TLE in response');
  return { source: 'wheretheiss.at', l1: d.line1, l2: d.line2 };
}

export async function issTle() {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.data;
  let data;
  try { data = await celestrak(); } catch (e) { data = await whereTheIss(); }
  data.fetchedAt = new Date().toISOString();
  cache = { at: Date.now(), data };
  return data;
}
