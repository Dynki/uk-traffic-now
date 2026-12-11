# Streamer

Runs the dashboard 24/7 and sends it to YouTube: a virtual screen, Chrome on the live site, and ffmpeg
pushing 1080p30 over RTMPS. If Chrome or ffmpeg stops, the container exits and Docker restarts it.

Tested locally under a 4-CPU limit: Chrome about 1.5 CPUs, ffmpeg about 1 CPU, about 1 GB of memory.

## 1. Get a server

Any Linux VPS with **4 vCPUs and 8 GB of memory** (Ubuntu 24.04 is a good default), for example
Hetzner Cloud, DigitalOcean or Linode. Expect roughly £15–40 a month; check current prices.
Intel/AMD and ARM servers both work.

## 2. Install Docker on it

```bash
ssh root@YOUR_SERVER_IP
curl -fsSL https://get.docker.com | sh
```

## 3. Copy this folder up

From the project folder on your Mac:

```bash
scp -r streamer root@YOUR_SERVER_IP:/opt/uk-traffic-streamer
```

## 4. Add your stream key

In YouTube Studio → Create → Go live → Stream, copy the stream key. Then on the server:

```bash
cd /opt/uk-traffic-streamer
cp .env.example .env
nano .env   # paste the key after YOUTUBE_STREAM_KEY=
chmod 600 .env
```

Keep the key private: anyone with it can stream to your channel.

## 5. Start it

```bash
docker compose up -d --build
docker compose logs -f   # Ctrl+C stops watching; the stream keeps running
```

After about 30 seconds YouTube Studio should show the stream as live or receiving.

## Day to day

| Task | Command (in /opt/uk-traffic-streamer) |
| --- | --- |
| Stop | `docker compose down` |
| Start again | `docker compose up -d` |
| Pick up a new Vercel deploy | `docker compose restart` |
| Update after changing these files | copy them up again, then `docker compose up -d --build` |

Settings in `.env`: `PAGE_URL`, `VIDEO_BITRATE` (default `6000k`), `FPS` (default `30`),
`AUDIO_GAIN_DB` (default `14`), and `RESTART_HOURS` to restart cleanly every N hours (default `0`, never).

## Test without streaming

```bash
docker build -t uk-traffic-streamer .
docker run --rm --shm-size=1g -v "$PWD/out:/out" -e OUTPUT=/out/test.mp4 -e DURATION=30 uk-traffic-streamer
```
