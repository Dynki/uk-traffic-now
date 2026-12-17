// ISS position and pass predictions from its orbital elements (TLE), using SGP4 from satellite.js.
// Loaded as a module after astro.js; exposes window.ISS and fires an 'iss-ready' event once it has a TLE.
import { twoline2satrec, propagate, gstime, eciToGeodetic, eciToEcf, ecfToLookAngles } from './vendor/satellite/lite.js';

const RAD = Math.PI / 180;
const EARTH_R = 6371;
let sat = null;

// Is the satellite in sunlight? Earth's shadow treated as a cylinder, which is plenty for visibility.
function sunlit(pos, t) {
  const s = window.Astro.sun(t);
  const u = [Math.cos(s.dec * RAD) * Math.cos(s.ra * RAD), Math.cos(s.dec * RAD) * Math.sin(s.ra * RAD), Math.sin(s.dec * RAD)];
  const along = pos.x * u[0] + pos.y * u[1] + pos.z * u[2];
  if (along > 0) return true;
  const px = pos.x - along * u[0], py = pos.y - along * u[1], pz = pos.z - along * u[2];
  return Math.hypot(px, py, pz) > EARTH_R;
}

function at(t, lat, lon) {
  const date = new Date(t);
  const pv = propagate(sat, date);
  if (!pv || !pv.position) return null;
  const g = gstime(date);
  const geo = eciToGeodetic(pv.position, g);
  const out = { t, lat: geo.latitude / RAD, lon: geo.longitude / RAD, height: geo.height, pos: pv.position };
  if (lat != null) {
    const look = ecfToLookAngles({ latitude: lat * RAD, longitude: lon * RAD, height: 0.05 }, eciToEcf(pv.position, g));
    out.el = look.elevation / RAD;
    out.az = ((look.azimuth / RAD) % 360 + 360) % 360;
    out.range = look.rangeSat;
  }
  return out;
}

// Passes above 10° in the next `days`, each with start, peak and end; `visible` when the ISS is sunlit
// while the observer's sky is dark (Sun below -6°), i.e. you could see it with the naked eye.
function passes(lat, lon, t0, days) {
  const out = [];
  const STEP = 30000, MIN_EL = 10;
  let cur = null;
  for (let t = t0; t < t0 + days * 86400000; t += STEP) {
    const p = at(t, lat, lon);
    if (!p) break;
    if (p.el >= MIN_EL) {
      const dark = window.Astro.bodyAlt('sun', t, lat, lon).alt < -6;
      const lit = sunlit(p.pos, t);
      if (!cur) cur = { start: p, peak: p, end: p, visible: false, visStart: null, visEnd: null };
      if (p.el > cur.peak.el) cur.peak = p;
      cur.end = p;
      if (dark && lit) { cur.visible = true; if (!cur.visStart) cur.visStart = p; cur.visEnd = p; }
    } else if (cur) {
      out.push(cur);
      cur = null;
    }
  }
  return out;
}

function track(t0, minutesBack, minutesAhead) {
  const pts = [];
  for (let m = -minutesBack; m <= minutesAhead; m += 1) {
    const p = at(t0 + m * 60000);
    if (p) pts.push([p.lon, p.lat]);
  }
  return pts;
}

window.ISS = {
  load(l1, l2) { sat = twoline2satrec(l1.trim(), l2.trim()); dispatchEvent(new Event('iss-ready')); },
  get ready() { return !!sat; },
  at: (t, lat, lon) => sat && at(t, lat, lon),
  passes: (lat, lon, t0, days) => sat ? passes(lat, lon, t0, days) : [],
  track: (t0, back, ahead) => sat ? track(t0, back, ahead) : [],
  sunlit
};
dispatchEvent(new Event('iss-module'));
