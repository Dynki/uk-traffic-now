// Weather on the road network from Open-Meteo (no key; free for non-commercial use, attribution required).
import { fetchJson } from '../regions.js';

// Exposed spots per region: [name shown on screen, lat, lon]
const POINTS = {
  lse: [['Dover', 51.13, 1.31], ['the Dartford Crossing', 51.46, 0.25], ['Gatwick', 51.15, -0.18], ['Heathrow', 51.47, -0.45]],
  mid: [['Cannock Chase', 52.75, -2.0], ['Birmingham', 52.48, -1.9], ['Leicester', 52.64, -1.13]],
  north: [['Saddleworth Moor', 53.6, -1.98], ['Manchester', 53.48, -2.24], ['Leeds', 53.8, -1.55]],
  scot: [['the Forth bridges', 56.0, -3.4], ['Harthill', 55.86, -3.75], ['Glasgow', 55.86, -4.25]],
  wales: [['the Prince of Wales Bridge', 51.57, -2.7], ['Swansea', 51.62, -3.94], ['the Heads of the Valleys', 51.78, -3.3]],
  ni: [['the Glenshane Pass', 54.87, -6.83], ['Belfast', 54.6, -5.93], ['Dungiven', 54.93, -6.93]]
};

// WMO weather code → [severity rank, words]
function describe(code) {
  if (code >= 95) return [9, 'Thunderstorms'];
  if (code >= 85) return [8, 'Snow showers'];
  if (code >= 71) return [8, 'Snow'];
  if (code === 66 || code === 67) return [8, 'Freezing rain'];
  if (code === 65 || code === 82) return [7, 'Heavy rain'];
  if (code === 63 || code === 81) return [6, 'Rain'];
  if (code === 61 || code === 80) return [5, 'Showers'];
  if (code >= 51) return [4, 'Drizzle'];
  if (code === 45 || code === 48) return [4, 'Fog'];
  if (code >= 2) return [1, 'Dry, cloudy'];
  return [0, 'Dry, clear'];
}

export async function openMeteo() {
  const flat = Object.entries(POINTS).flatMap(([id, pts]) => pts.map((p) => ({ id, name: p[0], lat: p[1], lon: p[2] })));
  const url = 'https://api.open-meteo.com/v1/forecast'
    + '?latitude=' + flat.map((p) => p.lat).join(',')
    + '&longitude=' + flat.map((p) => p.lon).join(',')
    + '&current=wind_gusts_10m,precipitation,weather_code&wind_speed_unit=mph&timezone=Europe%2FLondon';
  const data = await fetchJson(url);
  const rows = (Array.isArray(data) ? data : [data]).map((d, i) => ({ ...flat[i], gust: d.current?.wind_gusts_10m, code: d.current?.weather_code }));

  const regions = {};
  const summarise = (list) => {
    const g = list.reduce((a, b) => ((b.gust ?? -1) > (a.gust ?? -1) ? b : a));
    const w = list.reduce((a, b) => (describe(b.code)[0] > describe(a.code)[0] ? b : a));
    const [rank, words] = describe(w.code);
    return { gust: Math.round(g.gust), gustAt: g.name, rain: rank >= 4 ? `${words} near ${w.name}` : words };
  };
  for (const id of Object.keys(POINTS)) regions[id] = summarise(rows.filter((r) => r.id === id));
  regions.uk = summarise(rows);
  return { regions, count: rows.length };
}
