# YouTube channel and livestream setup

Everything you need is in this folder:

| File | Where it goes | Size |
| --- | --- | --- |
| `profile.png` | Channel picture (shown as a circle) | 800×800 |
| `banner.png` | Channel banner (logo sits in the safe area for phones and TVs) | 2560×1440 |
| `thumbnail.png` | Livestream thumbnail | 1280×720 |
| `watermark.png` | Optional video watermark (bottom-right corner) | 150×150 |

YouTube's menus change from time to time; if a label below doesn't match exactly, look for the nearest equivalent.

---

## Part 1: Create the channel (about 10 minutes)

1. Sign in to YouTube with your usual Google account.
2. Go to **youtube.com/account** → **Add or manage your channel(s)** → **Create a channel**.
3. Name: **UK Traffic Now**. YouTube then offers a handle: try **@UKTrafficNow**, then **@UKTrafficNowLive** if it's taken.
4. Switch to the new channel (click your picture → **Switch account**), then open **YouTube Studio** (studio.youtube.com).

### Turn on live streaming now (it can take up to 24 hours)

5. In Studio, click **Create** → **Go live**.
6. YouTube asks you to verify the channel with a phone number. Do it. Live streaming then switches on, sometimes straight away, sometimes after up to 24 hours.

### Branding

7. Studio → **Customisation** → **Branding**:
   - **Picture** → upload `profile.png`
   - **Banner image** → upload `banner.png` (accept the default crop)
   - **Video watermark** (optional) → upload `watermark.png`, display **Entire video**
8. **Customisation** → **Basic info**: paste the channel description below, and add a link:
   **UK Traffic Now (live dashboard)** → `https://uk-traffic-now.vercel.app`
9. Click **Publish**.

#### Channel description (copy and paste)

```
A live map of Britain's roads, running 24/7.

UK Traffic Now tours the country every few minutes – the whole UK, London & the South East, the Midlands, the North, Scotland's Central Belt, South Wales and Northern Ireland – showing motorway and A-road conditions, incidents, weather and journey times, with a calm ambient soundtrack.

Weather and London incidents are live from public data. Other figures are sample data while more live feeds are connected. Not for navigation or emergencies – check National Highways, Traffic Scotland, Traffic Wales or TrafficwatchNI before you travel.

Live dashboard: https://uk-traffic-now.vercel.app
```

---

## Part 2: Set up the livestream (about 10 minutes)

1. Studio → **Create** → **Go live** → choose **Stream** (not Webcam or Mobile).
2. Under **Stream settings**:
   - **Stream key**: choose **Create new stream key**, name it `uk-traffic-streamer`, type **Default**. Using a named key means the same key keeps working every time the streamer restarts.
   - **Copy the stream key.** Treat it like a password: anyone with it can broadcast on your channel. You'll paste it on the server in Part 3.
   - The **Stream URL** should be `rtmps://a.rtmps.youtube.com/live2`. The streamer already uses this, so you don't need to copy it.
   - **Enable DVR**: on (viewers can rewind).
   - **Latency**: **Normal latency** (best picture quality; a few seconds' delay doesn't matter here).
   - **Auto-start**: on.
   - **Auto-stop**: **off**. This matters for a 24/7 stream: if the server restarts, the broadcast waits for it to come back instead of ending.
3. Click **Edit** (the stream details):
   - **Title**: `UK Traffic Now – Live UK Road Map 24/7 🔴`
   - **Description**: paste the stream description below
   - **Thumbnail**: upload `thumbnail.png`
   - **Category**: **Autos & Vehicles**
   - **Audience**: **No, it's not made for kids**
   - **Visibility**: **Unlisted** for the first test; change to **Public** once it looks right.
   - **Tags** (under Show more): `uk traffic, live traffic, uk roads, motorway, m25, traffic map, live map, 24/7, ambient, lofi`
4. Save. Leave this page open: after Part 3 it shows a preview and the stream health.

#### Stream description (copy and paste)

```
A live map of Britain's roads – 24/7.

Every few minutes the map tours a new region: the whole UK, London & the South East, the Midlands, the North, Scotland's Central Belt, South Wales and Northern Ireland. Roads are coloured by traffic speed, with incidents, weather and journey times alongside.

🟢 Live now: weather (Open-Meteo) and London road incidents (TfL).
⚪ Sample data for now: speeds, regional figures and journey times, while more live feeds are connected.

Not for navigation or emergencies. Check National Highways, Traffic Scotland, Traffic Wales or TrafficwatchNI before you travel.

Live dashboard: https://uk-traffic-now.vercel.app

Data: National Highways · Traffic Scotland · Traffic Wales · TrafficwatchNI · TfL · Bus Open Data · Street Manager · DfT · Open-Meteo. Map: © OpenStreetMap contributors, Natural Earth. Contains public sector information licensed under the Open Government Licence v3.0. Original soundtrack.
```

---

## Part 3: Connect the streamer (about 20 minutes)

The full server steps are in [`streamer/README.md`](../../../../streamer/README.md). In short:

1. Rent a Linux server with **4 vCPUs and 8 GB of memory** (for example Hetzner Cloud or DigitalOcean, Ubuntu 24.04).
2. Install Docker on it:
   ```bash
   curl -fsSL https://get.docker.com | sh
   ```
3. Get the streamer onto it. The repository is public, so the easiest way is:
   ```bash
   git clone https://github.com/Dynki/uk-traffic-now.git /opt/uk-traffic-now
   cd /opt/uk-traffic-now/streamer
   ```
4. Add your stream key:
   ```bash
   cp traffic.env.example traffic.env
   nano traffic.env   # paste the key after YOUTUBE_STREAM_KEY=
   chmod 600 traffic.env
   ```
5. Start it:
   ```bash
   docker compose up -d --build
   docker compose logs -f     # Ctrl+C stops watching; the stream keeps running
   ```

### Check it in YouTube Studio

- Within about 30 seconds the Go live page should show **Excellent** or **Good** stream health and a preview of the dashboard.
- Watch the unlisted stream on your phone for a few minutes: the map should move smoothly and the soundtrack should be at a comfortable level. If the music is too quiet or loud, change `AUDIO_GAIN_DB` in `traffic.env` (default `14`) and run `docker compose up -d`.
- When you're happy, set **Visibility** to **Public**.

### Good to know

- **Updates to the site** (deployed to Vercel) appear on the stream after `docker compose restart` on the server.
- **YouTube only keeps the last 12 hours** of a 24/7 stream for rewinding, and won't save a full recording. That's normal.
- **If the stream ends** (for example after a long server outage), start a new one from **Go live** with the same stream key: the server will connect to it automatically.
- **Never share the stream key**, and don't commit `traffic.env` to git: the repository's `.gitignore` already excludes it.
