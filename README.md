# UK Traffic Now

Live dashboards designed as 1920×1080 frames for 24/7 YouTube livestreams. One project hosts several
channels: each has its own page, data and music, and shares the page shell, sound controls and streamer.
Two channels so far:

- **UK Traffic Now** (`/` and `/traffic/`): a live UK road-traffic dashboard.
- **UK Sky Now** (`/sky/`): the live sky over nine UK cities in turn, with tonight's dark hours and cloud,
  the Moon and planets, the ISS and the aurora alert level.

![UK Traffic Now: map of UK motorways coloured by traffic speed, with regional congestion, incident and delay panels](docs/screenshot.jpg)

*The 1920×1080 stream frame. Weather and London incidents are live; the other figures are sample data for now.* Live at https://uk-traffic-now.vercel.app

## Layout

```
public/                 everything the browser loads (served as is; no build step on Vercel)
  core/runtime.js       shared: the template runtime, 1920×1080 scaling and the portrait phone layout
  core/sound.js         shared: audio context, mute, the speaker button and the M key
  traffic/              the traffic channel's page (index.html is generated), scripts and favicons
  sky/                  the sky channel's page, sky maths (astro.js), ISS (iss.js), catalogue and music
api/traffic/live.js     the traffic channel's data endpoint, /api/traffic/live
api/sky/live.js, tle.js the sky channel's endpoints: aurora, Kp and cloud (3 min); ISS orbit (6 h)
channels/traffic/       the traffic channel's source
  page.mjs              title, colours, scripts and portrait CSS for its page
  lib/                  data feeds, used by its API endpoint
  map/                  the map generator (coastline, OpenStreetMap roads, labels)
  branding/youtube/     YouTube channel art and the setup guide
channels/sky/           the sky channel's source
  page.dc.html          its page design and logic
  build.mjs             builds public/sky/catalog.js, the vendored SGP4 code and the page
  lib/                  aurora, Kp, cloud and ISS orbit feeds
scripts/                make-page.mjs (builds any channel's page) and dev.mjs (local server)
streamer/               Docker streamer: one service per channel
```

`/` shows the traffic channel (a rewrite in `vercel.json`), and so does `/traffic/`. `/api/live` is kept as an
old name for `/api/traffic/live`.

Traffic channel:

- **Page**: the map tour, rotating metric sets and incident log. Static files, no framework.
- **Data API**: pulls the open feeds, tolerates failures and is cached at the edge for 60 s.
- **Soundtrack** (`public/traffic/music.js`): generative ambient music made live in the browser with Web Audio. It's all original, so there's nothing to license, and it chimes softly for new incidents.

Sky channel:

- **Sky chart**: drawn on a canvas, about 3,200 stars to magnitude 5.6, constellations, the Milky Way, the Sun, Moon (with its phase) and planets, and the ISS when it's overhead. Positions are calculated in the browser for each city (`public/sky/astro.js`, checked against the astronomy-engine library to within arcminutes).
- **ISS**: position, ground track and the next visible pass for each city, predicted with SGP4 from the latest orbital elements.
- **Soundtrack** (`public/sky/music.js`): slow pads and sparse bell tones; a short arpeggio when the ISS rises or the aurora alert goes up.

## Run it locally

```bash
npm run dev
```

Open http://localhost:3000 (or http://localhost:3000/traffic/). Useful URL options for the traffic page:

| Option | Effect |
| --- | --- |
| `?tour=180` | Seconds on each region (default 180) |
| `?set=15` | Seconds on each metric set (default 15) |
| `?intro=8` | Seconds the "Now showing" card stays large (default 8) |
| `?mute=1` | No soundtrack. The **M** key or the speaker button (bottom right, shown when you move the mouse or tap) toggles it, and the browser remembers the choice |
| `?still=1` | No animation |

For the sky page (http://localhost:3000/sky/): `?tour=120` (seconds per city), `?mute=1`, `?city=edi` (start at a city:
`lon`, `cdf`, `bham`, `man`, `bel`, `ncl`, `edi`, `inv`, `ler`) and `?at=2026-12-24T22:00Z` (show the sky at another
moment, handy for checking the night view in daytime).

## Data: what is live and what is still sample

The header tag always says which parts are live. Right now:

| Feed | Status | Used for |
| --- | --- | --- |
| Open-Meteo | **Live** (no key) | Strongest gust and rain per region |
| TfL road disruptions | **Live** (no key; `TFL_APP_KEY` optional) | London incidents on the map and in the log |
| National Highways (England motorways and A-roads) | To add: needs `NH_API_KEY` from their developer portal | Road speeds and colours, incidents, closures, delays |
| Traffic Scotland | To add: DATEX II registration | Scotland speeds and incidents |
| Traffic Wales / TrafficwatchNI | To add | Wales and Northern Ireland incidents |
| Bus Open Data | To add: `BODS_API_KEY` | Bus positions and punctuality (England) |

Road colours, flow figures, journey times and incidents outside London are **sample data** until those feeds are added. Don't take the stream public with the sample figures presented as real.

The sky channel has no sample data: positions are calculated, and every feed is live and keyless.

| Feed | Used for |
| --- | --- |
| AuroraWatch UK (Lancaster University) | UK aurora alert level |
| NOAA Space Weather Prediction Center | Kp index, observed and forecast |
| Open-Meteo | Hourly cloud cover for each city |
| CelesTrak (wheretheiss.at as a fallback) | ISS orbital elements |

## Deploy to Vercel

```bash
vercel        # preview deployment
vercel --prod # production
```

No build step runs on Vercel: `public/` is served as it is, and each file under `api/` becomes a function. Set any keys under Project → Settings → Environment Variables.

## Stream it to YouTube

Vercel hosts the page, but something has to keep it open and send it to YouTube:

- **OBS (simplest).** Add a *Browser* source with the deployed URL at **1920×1080**, tick **Control audio via OBS** so the soundtrack is captured, then stream to YouTube with your stream key. OBS plays audio without a click.
- **A small cloud server.** Run a headless browser and ffmpeg, pushing RTMP to YouTube.

## Rebuild the traffic map

Only needed after changing `channels/traffic/map/template.html`, `regions.js.txt` or the roads:

```bash
npm run build:traffic
```

This downloads Natural Earth 1:50m countries into `channels/traffic/map/.cache/` on first run, writes `channels/traffic/map/build/Main.dc.html`, then regenerates `public/traffic/index.html`. After changing only `channels/traffic/page.mjs`, `npm run build:page` is enough. `map/osm_roads.py` turns an Overpass export of UK motorway and trunk roads (saved as `map/.cache/osm_roads.json`) into `map/roads_groups.json`.

## Rebuild the sky channel

```bash
npm run build:sky
```

Downloads the star data and satellite.js into `channels/sky/.cache/` on first run, then writes `public/sky/catalog.js`, `public/sky/vendor/satellite/` and `public/sky/index.html`. After editing only `channels/sky/page.dc.html`, `node scripts/make-page.mjs sky` is enough.

## Add a channel

1. `channels/<name>/page.mjs`: title, theme colour, the design file to build from, its scripts and the boot line (copy the traffic one).
2. `public/<name>/`: its scripts, a music file that sets `window.<Name>Music = { level, setup, schedule, chime }` for `Soundtrack.start()`, and favicons.
3. `api/<name>/*.js` for any data it needs, with the code in `channels/<name>/lib/`.
4. `npm run build:page`, then add a `/<name>` rewrite to `vercel.json` and a service in `streamer/docker-compose.yml`.

## Credits

Traffic: Roads © OpenStreetMap contributors (ODbL). Coastline: Natural Earth (public domain). Weather: Open-Meteo (CC BY 4.0). Powered by TfL Open Data; contains OS data © Crown copyright and database rights. Contains public sector information licensed under the Open Government Licence v3.0.

Sky: star, constellation and Milky Way data from d3-celestial by Olaf Frohn (BSD-3-Clause). World outline: Natural Earth (public domain). SGP4 from satellite.js (MIT). Aurora alerts: AuroraWatch UK, Lancaster University. Kp index: NOAA SWPC. Cloud: Open-Meteo (CC BY 4.0). ISS orbital elements: CelesTrak.
