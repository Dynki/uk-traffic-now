// London road disruptions from the TfL Unified API (works without a key; set TFL_APP_KEY for higher limits).
import { fetchJson, hhmm } from '../regions.js';

const SEV = { Serious: 'high', Moderate: 'med', Minimal: 'low' };

export async function tfl() {
  const key = process.env.TFL_APP_KEY ? `&app_key=${encodeURIComponent(process.env.TFL_APP_KEY)}` : '';
  const list = await fetchJson(`https://api.tfl.gov.uk/Road/all/Disruption?stripContent=true${key}`, { timeoutMs: 12000 });
  const rank = { high: 0, med: 1, low: 2 };
  const incidents = list
    .filter((d) => SEV[d.severity] && d.point)
    .map((d) => {
      const [lon, lat] = JSON.parse(d.point);
      const text = String(d.comments || d.location || '').trim();
      const ref = /^\[([^\]]+)\]\s*/.exec(text);
      const unplanned = d.category !== 'Works' && d.category !== 'Planned events';
      return {
        id: 'tfl-' + d.id,
        t: hhmm(d.lastModifiedTime || d.startDateTime),
        road: ref ? ref[1] : 'London',
        text: (ref ? text.slice(ref[0].length) : text).replace(/\s+/g, ' '),
        sev: SEV[d.severity],
        lon, lat,
        unplanned,
        modified: d.lastModifiedTime || d.startDateTime || ''
      };
    })
    // Unplanned problems first, then by severity, then most recently updated.
    .sort((a, b) => (b.unplanned - a.unplanned) || (rank[a.sev] - rank[b.sev]) || b.modified.localeCompare(a.modified));
  return { incidents, count: incidents.length };
}
