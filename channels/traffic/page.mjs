// How the traffic channel's page is put together. Read by scripts/make-page.mjs.
export default {
  title: 'UK Traffic Now',
  themeColor: '#05080C',
  // The design file the map generator writes (channels/traffic/map/build.sh).
  source: 'map/build/Main.dc.html',
  // Served from public/traffic/.
  scripts: ['live.js', 'music.js'],
  boot: "LiveData.start(); Soundtrack.start({ music: TrafficMusic, storageKey: 'ukt-muted' });",
  // Portrait phones: a narrow 744px-wide frame, stacked and scrolling (see core/runtime.js).
  portraitCss: `
body.portrait #stage > div:has(> header) { width: 744px !important; height: auto !important; padding: 20px 24px 22px !important; gap: 20px !important; }
body.portrait #stage > div:has(> header) > header { height: auto !important; flex-wrap: wrap; row-gap: 14px !important; justify-content: flex-start !important; }
body.portrait #stage > div:has(> header) > header > div:first-child { display: contents !important; }
body.portrait #stage > div:has(> header) > header > div:first-child > :not(:first-child) { order: 2; }
body.portrait #stage > div:has(> header) > header > div:last-child { order: 1; margin-left: auto; }
body.portrait #stage > div:has(> header) > header > div:last-child > span:last-child { display: none; }
body.portrait #stage > div:has(> header) > header + div { flex-direction: column !important; gap: 22px !important; flex-grow: 0 !important; }
body.portrait section[aria-label="Map"] { width: auto !important; height: 860px; flex: none !important; }
body.portrait section[aria-label="Map"] > div[style*="width: 330px"] { display: none !important; }
body.portrait section[aria-label="Map"] > div[style*="top: 22px; right: 22px"] { top: auto !important; right: 22px !important; left: 22px !important; bottom: 84px !important; }
body.portrait section[aria-label="Map"] > div[style*="top: 22px; right: 22px"] > div:first-child { display: none; }
body.portrait section[aria-label="Map"] > div[style*="top: 22px; right: 22px"] > div:nth-of-type(2) { display: grid !important; grid-template-columns: repeat(4, auto); gap: 8px 14px !important; padding: 10px 14px !important; font-size: 12.5px !important; }
body.portrait section[aria-label="Map"] > div[style*="top: 22px; right: 22px"] > div:nth-of-type(2) > span { gap: 8px !important; white-space: nowrap; }
body.portrait section[aria-label="Map"] > div[style*="bottom: 22px"] > span { font-size: 12.5px !important; padding-left: 2px !important; padding-right: 2px !important; letter-spacing: 0 !important; }
body.portrait aside[aria-label="Metrics"] { flex: none !important; height: 920px; }
body.portrait #stage > div:has(> header) > footer { flex-wrap: wrap; white-space: normal !important; row-gap: 6px; }
`
};
