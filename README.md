# UK Traffic Now

A live UK road-traffic dashboard designed as a 1920×1080 frame for a 24/7 YouTube livestream.

![UK Traffic Now: map of UK motorways coloured by traffic speed, with regional congestion, incident and delay panels](docs/screenshot.jpg)

*The 1920×1080 stream frame. Weather and London incidents are live; the other figures are sample data for now.* Live at https://uk-traffic-now.vercel.app

- **Page** (`public/`): the map tour, rotating metric sets and incident log. Static files, no framework.
- **Data API** (`api/live.js` → `lib/`): one endpoint, `/api/live`, that pulls the open feeds, tolerates failures and is cached at the edge for 60 s.
- **Soundtrack** (`public/audio.js`): generative ambient music made live in the browser with Web Audio. It's all original, so there's nothing to license, and it reacts to congestion and to new incidents.
- **Map generator** (`map/`): builds the coastline, OpenStreetMap roads and labels into the page.

## Run it locally

```bash
npm run dev
```

Open http://localhost:3000. Useful URL options:

| Option | Effect |
| --- | --- |
| `?tour=180` | Seconds on each region (default 180) |
| `?set=15` | Seconds on each metric set (default 15) |
| `?intro=8` | Seconds the "Now showing" card stays large (default 8) |
| `?mute=1` | No soundtrack. The **M** key or the speaker button (bottom right, shown when you move the mouse or tap) toggles it, and the browser remembers the choice |
| `?still=1` | No animation |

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

## Deploy to Vercel

```bash
vercel        # preview deployment
vercel --prod # production
```

No build step runs on Vercel: `public/` is served as it is, and `api/live.js` becomes a function. Set any keys under Project → Settings → Environment Variables.

## Stream it to YouTube

Vercel hosts the page, but something has to keep it open and send it to YouTube:

- **OBS (simplest).** Add a *Browser* source with the deployed URL at **1920×1080**, tick **Control audio via OBS** so the soundtrack is captured, then stream to YouTube with your stream key. OBS plays audio without a click.
- **A small cloud server.** Run a headless browser and ffmpeg, pushing RTMP to YouTube.

## Rebuild the map

Only needed after changing `map/template.html`, `map/regions.js.txt` or the roads:

```bash
npm run build:map
```

This downloads Natural Earth 1:50m countries into `map/.cache/` on first run, writes `map/build/Main.dc.html`, then regenerates `public/index.html`. `map/osm_roads.py` turns an Overpass export of UK motorway and trunk roads (saved as `map/.cache/osm_roads.json`) into `map/roads_groups.json`.

## Credits

Roads © OpenStreetMap contributors (ODbL). Coastline: Natural Earth (public domain). Weather: Open-Meteo (CC BY 4.0). Powered by TfL Open Data; contains OS data © Crown copyright and database rights. Contains public sector information licensed under the Open Government Licence v3.0.
