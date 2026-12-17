// Sky positions for the UK Sky Now channel, calculated in the browser (no API needed).
// Sun, Moon and planets use Paul Schlyter's low-precision method ("How to compute planetary positions"),
// good to a few arcminutes: far finer than a pixel on the chart. All angles are degrees.
(function () {
  'use strict';
  const RAD = Math.PI / 180;
  const sin = (d) => Math.sin(d * RAD), cos = (d) => Math.cos(d * RAD), tan = (d) => Math.tan(d * RAD);
  const asin = (x) => Math.asin(Math.max(-1, Math.min(1, x))) / RAD;
  const atan2 = (y, x) => Math.atan2(y, x) / RAD;
  const norm = (d) => ((d % 360) + 360) % 360;

  const jd = (t) => t / 86400000 + 2440587.5;          // t: ms since 1970
  const dayNum = (t) => jd(t) - 2451543.5;              // Schlyter's day number
  const gmst = (t) => norm(280.46061837 + 360.98564736629 * (jd(t) - 2451545));
  const obliquity = (d) => 23.4393 - 3.563e-7 * d;

  function kepler(M, e) {
    let E = M + (e / RAD) * sin(M) * (1 + e * cos(M));
    for (let k = 0; k < 6; k++) E = E - (E - (e / RAD) * sin(E) - M) / (1 - e * cos(E));
    return E;
  }

  // Ecliptic (of date) → equatorial (of date).
  function eclToEq(lon, lat, d) {
    const x = cos(lon) * cos(lat), y = sin(lon) * cos(lat), z = sin(lat), o = obliquity(d);
    const ye = y * cos(o) - z * sin(o), ze = y * sin(o) + z * cos(o);
    return { ra: norm(atan2(ye, x)), dec: asin(ze) };
  }

  function sunEcl(d) {
    const w = 282.9404 + 4.70935e-5 * d, e = 0.016709 - 1.151e-9 * d, M = norm(356.047 + 0.9856002585 * d);
    const E = kepler(M, e);
    const xv = cos(E) - e, yv = Math.sqrt(1 - e * e) * sin(E);
    const v = atan2(yv, xv), r = Math.hypot(xv, yv);
    const lon = norm(v + w);
    return { lon, r, M, w, x: r * cos(lon), y: r * sin(lon) };
  }

  const ELEMENTS = {
    mercury: (d) => [48.3313 + 3.24587e-5 * d, 7.0047 + 5e-8 * d, 29.1241 + 1.01444e-5 * d, 0.387098, 0.205635 + 5.59e-10 * d, 168.6562 + 4.0923344368 * d],
    venus: (d) => [76.6799 + 2.4659e-5 * d, 3.3946 + 2.75e-8 * d, 54.891 + 1.38374e-5 * d, 0.72333, 0.006773 - 1.302e-9 * d, 48.0052 + 1.6021302244 * d],
    mars: (d) => [49.5574 + 2.11081e-5 * d, 1.8497 - 1.78e-8 * d, 286.5016 + 2.92961e-5 * d, 1.523688, 0.093405 + 2.516e-9 * d, 18.6021 + 0.5240207766 * d],
    jupiter: (d) => [100.4542 + 2.76854e-5 * d, 1.303 - 1.557e-7 * d, 273.8777 + 1.64505e-5 * d, 5.20256, 0.048498 + 4.469e-9 * d, 19.895 + 0.0830853001 * d],
    saturn: (d) => [113.6634 + 2.3898e-5 * d, 2.4886 - 1.081e-7 * d, 339.3939 + 2.97661e-5 * d, 9.55475, 0.055546 - 9.499e-9 * d, 316.967 + 0.0334442282 * d]
  };
  const MAG = {
    mercury: (rR, fv) => -0.36 + 5 * Math.log10(rR) + 0.027 * fv + 2.2e-13 * fv ** 6,
    venus: (rR, fv) => -4.34 + 5 * Math.log10(rR) + 0.013 * fv + 4.2e-7 * fv ** 3,
    mars: (rR, fv) => -1.51 + 5 * Math.log10(rR) + 0.016 * fv,
    jupiter: (rR, fv) => -9.25 + 5 * Math.log10(rR) + 0.014 * fv,
    saturn: (rR, fv) => -9.0 + 5 * Math.log10(rR) + 0.044 * fv
  };

  function helio(name, d) {
    const [N, i, w, a, e, M0] = ELEMENTS[name](d);
    const M = norm(M0);
    const E = kepler(M, e);
    const xv = a * (cos(E) - e), yv = a * Math.sqrt(1 - e * e) * sin(E);
    const v = atan2(yv, xv), r = Math.hypot(xv, yv);
    const xh = r * (cos(N) * cos(v + w) - sin(N) * sin(v + w) * cos(i));
    const yh = r * (sin(N) * cos(v + w) + cos(N) * sin(v + w) * cos(i));
    const zh = r * sin(v + w) * sin(i);
    let lon = atan2(yh, xh), lat = asin(zh / r);
    if (name === 'jupiter' || name === 'saturn') {
      const Mj = norm(ELEMENTS.jupiter(d)[5]), Ms = norm(ELEMENTS.saturn(d)[5]);
      if (name === 'jupiter') {
        lon += -0.332 * sin(2 * Mj - 5 * Ms - 67.6) - 0.056 * sin(2 * Mj - 2 * Ms + 21) + 0.042 * sin(3 * Mj - 5 * Ms + 21) -
          0.036 * sin(Mj - 2 * Ms) + 0.022 * cos(Mj - Ms) + 0.023 * sin(2 * Mj - 3 * Ms + 52) - 0.016 * sin(Mj - 5 * Ms - 69);
      } else {
        lon += 0.812 * sin(2 * Mj - 5 * Ms - 67.6) - 0.229 * cos(2 * Mj - 4 * Ms - 2) + 0.119 * sin(Mj - 2 * Ms - 3) +
          0.046 * sin(2 * Mj - 6 * Ms - 69) + 0.014 * sin(Mj - 3 * Ms + 32);
        lat += -0.02 * cos(2 * Mj - 4 * Ms - 2) + 0.018 * sin(2 * Mj - 6 * Ms - 49);
      }
    }
    return { x: r * cos(lon) * cos(lat), y: r * sin(lon) * cos(lat), z: r * sin(lat), r };
  }

  function planet(name, t) {
    const d = dayNum(t), s = sunEcl(d), h = helio(name, d);
    const xg = h.x + s.x, yg = h.y + s.y, zg = h.z;
    const R = Math.hypot(xg, yg, zg);
    const lon = norm(atan2(yg, xg)), lat = asin(zg / R);
    const fv = Math.acos(Math.max(-1, Math.min(1, (h.r * h.r + R * R - s.r * s.r) / (2 * h.r * R)))) / RAD;
    const elong = Math.acos(Math.max(-1, Math.min(1, (s.r * s.r + R * R - h.r * h.r) / (2 * s.r * R)))) / RAD;
    return Object.assign(eclToEq(lon, lat, d), { dist: R, mag: MAG[name](h.r * R, fv), elong });
  }

  function sun(t) {
    const d = dayNum(t), s = sunEcl(d);
    return Object.assign(eclToEq(s.lon, 0, d), { lon: s.lon, dist: s.r });
  }

  function moon(t) {
    const d = dayNum(t);
    const N = 125.1228 - 0.0529538083 * d, i = 5.1454, w = 318.0634 + 0.1643573223 * d, a = 60.2666, e = 0.0549;
    const M = norm(115.3654 + 13.0649929509 * d);
    const E = kepler(M, e);
    const xv = a * (cos(E) - e), yv = a * Math.sqrt(1 - e * e) * sin(E);
    const v = atan2(yv, xv);
    let r = Math.hypot(xv, yv);
    const xh = r * (cos(N) * cos(v + w) - sin(N) * sin(v + w) * cos(i));
    const yh = r * (sin(N) * cos(v + w) + cos(N) * sin(v + w) * cos(i));
    const zh = r * sin(v + w) * sin(i);
    let lon = atan2(yh, xh), lat = asin(zh / r);
    const s = sunEcl(d);
    const Ms = s.M, Mm = M, Ls = norm(s.M + s.w), Lm = norm(M + w + N);
    const D = Lm - Ls, F = Lm - N;
    lon += -1.274 * sin(Mm - 2 * D) + 0.658 * sin(2 * D) - 0.186 * sin(Ms) - 0.059 * sin(2 * Mm - 2 * D) - 0.057 * sin(Mm - 2 * D + Ms) +
      0.053 * sin(Mm + 2 * D) + 0.046 * sin(2 * D - Ms) + 0.041 * sin(Mm - Ms) - 0.035 * sin(D) - 0.031 * sin(Mm + Ms) -
      0.015 * sin(2 * F - 2 * D) + 0.011 * sin(Mm - 4 * D);
    lat += -0.173 * sin(F - 2 * D) - 0.055 * sin(Mm - F - 2 * D) - 0.046 * sin(Mm + F - 2 * D) + 0.033 * sin(F + 2 * D) + 0.017 * sin(2 * Mm + F);
    r += -0.58 * cos(Mm - 2 * D) - 0.46 * cos(2 * D);
    lon = norm(lon);
    // Phase: angle Sun–Earth–Moon in longitude decides waxing/waning; illumination from the elongation.
    const elong = Math.acos(cos(lon - s.lon) * cos(lat)) / RAD;
    const age = norm(lon - s.lon); // 0 new, 90 first quarter, 180 full, 270 last quarter
    return Object.assign(eclToEq(lon, lat, d), { lon, dist: r, illum: (1 - cos(elong)) / 2, age, parallax: asin(1 / r) });
  }

  // Equatorial (of date) → horizontal, for an observer at lat/lon (east positive).
  function altAz(ra, dec, t, lat, lon) {
    const H = gmst(t) + lon - ra;
    const alt = asin(sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(H));
    const az = norm(atan2(-sin(H) * cos(dec), cos(lat) * sin(dec) - sin(lat) * cos(dec) * cos(H)));
    return { alt, az };
  }
  // Atmospheric refraction, added to the true altitude (Sæmundsson), degrees.
  const refract = (alt) => alt < -1.5 ? 0 : 1.02 / tan(alt + 10.3 / (alt + 5.11)) / 60;

  // Precession J2000 → date (IAU 1976), for catalogue stars.
  function precessor(t) {
    const T = (jd(t) - 2451545) / 36525;
    const zeta = 0.6406161 * T + 0.0000839 * T * T, z = 0.6406161 * T + 0.0003041 * T * T, th = 0.556753 * T - 0.0001185 * T * T;
    return (ra, dec) => {
      const A = cos(dec) * sin(ra + zeta);
      const B = cos(th) * cos(dec) * cos(ra + zeta) - sin(th) * sin(dec);
      const C = sin(th) * cos(dec) * cos(ra + zeta) + cos(th) * sin(dec);
      return { ra: norm(atan2(A, B) + z), dec: asin(C) };
    };
  }

  // Apparent altitude of a body, with refraction (and parallax for the Moon).
  function bodyAlt(name, t, lat, lon) {
    const p = name === 'sun' ? sun(t) : name === 'moon' ? moon(t) : planet(name, t);
    const h = altAz(p.ra, p.dec, t, lat, lon);
    let alt = h.alt;
    if (name === 'moon') alt -= p.parallax * cos(alt);
    return { alt: alt + refract(alt), az: h.az, body: p };
  }

  // Times when fn(t) crosses `level` between t0 and t0 + hours: [{ t, rising }]. Steps 10 min, then bisects.
  function crossings(fn, level, t0, hours) {
    const step = 600000, end = t0 + hours * 3600000, out = [];
    let ta = t0, fa = fn(ta) - level;
    for (let tb = t0 + step; tb <= end; tb += step) {
      const fb = fn(tb) - level;
      if ((fa < 0) !== (fb < 0)) {
        let lo = ta, hi = tb, flo = fa;
        for (let k = 0; k < 12; k++) {
          const mid = (lo + hi) / 2, fm = fn(mid) - level;
          if ((fm < 0) === (flo < 0)) { lo = mid; flo = fm; } else hi = mid;
        }
        out.push({ t: (lo + hi) / 2, rising: fa < 0 });
      }
      ta = tb; fa = fb;
    }
    return out;
  }
  // Standard rise/set altitudes for the centre of the body (refraction already in bodyAlt).
  const HORIZON = { sun: -0.27, moon: 0.13, mercury: 0, venus: 0, mars: 0, jupiter: 0, saturn: 0 };
  function riseSet(name, t0, hours, lat, lon) {
    return crossings((t) => bodyAlt(name, t, lat, lon).alt, HORIZON[name], t0, hours);
  }

  // Next moments the Moon's age (elongation in longitude) reaches 0 / 90 / 180 / 270 degrees.
  function nextPhases(t0, days) {
    const out = [];
    const names = ['New Moon', 'First quarter', 'Full Moon', 'Last quarter'];
    for (let k = 0; k < 4; k++) {
      const target = k * 90;
      const f = (t) => { let a = moon(t).age - target; a = ((a + 540) % 360) - 180; return a; };
      for (let t = t0; t < t0 + days * 86400000; t += 21600000) {
        const a = f(t), b = f(t + 21600000);
        if (a < 0 && b >= 0 && b - a < 90) {
          let lo = t, hi = t + 21600000;
          for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; }
          out.push({ name: names[k], t: (lo + hi) / 2 });
          break;
        }
      }
    }
    return out.sort((a, b) => a.t - b.t);
  }

  // Next solstice or equinox: the Sun's ecliptic longitude reaching a multiple of 90°.
  function nextSeason(t0) {
    const names = { 0: 'March equinox', 90: 'June solstice', 180: 'September equinox', 270: 'December solstice' };
    const target = (Math.floor(sun(t0).lon / 90) + 1) * 90 % 360;
    const f = (t) => (((sun(t).lon - target) + 540) % 360) - 180;
    let lo = t0, hi = t0;
    while (f(hi) < 0) { lo = hi; hi += 86400000; }
    for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; }
    return { name: names[target], t: (lo + hi) / 2 };
  }

  function phaseName(age) {
    if (age < 6 || age > 354) return 'New Moon';
    if (age < 84) return 'Waxing crescent';
    if (age < 96) return 'First quarter';
    if (age < 174) return 'Waxing gibbous';
    if (age < 186) return 'Full Moon';
    if (age < 264) return 'Waning gibbous';
    if (age < 276) return 'Last quarter';
    return 'Waning crescent';
  }

  const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const compass = (az) => COMPASS[Math.round(norm(az) / 22.5) % 16];

  window.Astro = { RAD, norm, jd, gmst, sun, moon, planet, altAz, refract, precessor, bodyAlt, crossings, riseSet, nextPhases, nextSeason, phaseName, compass, eclToEq, dayNum };
})();
