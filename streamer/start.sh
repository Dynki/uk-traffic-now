#!/usr/bin/env bash
# Runs a virtual screen + Chrome + ffmpeg. If any of them stops, the script exits and Docker restarts it.
set -euo pipefail

PAGE_URL="${PAGE_URL:?PAGE_URL is not set (the channel page to stream)}"
RTMP_URL="${RTMP_URL:-rtmps://a.rtmps.youtube.com/live2}"
WIDTH="${WIDTH:-1920}"
HEIGHT="${HEIGHT:-1080}"
FPS="${FPS:-30}"
VIDEO_BITRATE="${VIDEO_BITRATE:-6000k}"
PRESET="${PRESET:-veryfast}"
OUTPUT="${OUTPUT:-}"           # set to a file path (e.g. /out/test.mp4) to record locally instead of streaming
DURATION="${DURATION:-}"       # seconds; only for test recordings
RESTART_HOURS="${RESTART_HOURS:-0}"  # restart everything every N hours (0 = never)
AUDIO_GAIN_DB="${AUDIO_GAIN_DB:-14}"  # the soundtrack is gentle; lift it to a normal stream level

if [ -z "$OUTPUT" ]; then
  if [ -z "${YOUTUBE_STREAM_KEY:-}" ]; then echo "YOUTUBE_STREAM_KEY is not set" >&2; exit 1; fi
  TARGET=(-f flv "${RTMP_URL}/${YOUTUBE_STREAM_KEY}")
  echo "Streaming ${PAGE_URL} to ${RTMP_URL}/<key>"
else
  TARGET=(-movflags +faststart "$OUTPUT")
  echo "Recording ${PAGE_URL} to ${OUTPUT}"
fi

export DISPLAY=:99
export XDG_RUNTIME_DIR=/tmp/runtime
mkdir -p "$XDG_RUNTIME_DIR" && chmod 700 "$XDG_RUNTIME_DIR"

# Virtual audio output that ffmpeg records from.
pulseaudio --start --exit-idle-time=-1 --log-target=stderr
pactl load-module module-null-sink sink_name=stream sink_properties=device.description=stream >/dev/null
pactl set-default-sink stream

# Virtual screen.
Xvfb :99 -screen 0 "${WIDTH}x${HEIGHT}x24" -nolisten tcp &
XVFB=$!
sleep 1

# The dashboard, full screen, sound allowed without a click.
chromium \
  --no-sandbox --disable-gpu --disable-dev-shm-usage \
  --kiosk --start-fullscreen --window-position=0,0 --window-size="${WIDTH},${HEIGHT}" \
  --force-device-scale-factor=1 --hide-scrollbars \
  --autoplay-policy=no-user-gesture-required \
  --no-first-run --noerrdialogs --disable-infobars --disable-session-crashed-bubble \
  --disable-features=Translate,MediaRouter --disable-background-timer-throttling \
  --disable-renderer-backgrounding --disable-backgrounding-occluded-windows \
  --user-data-dir=/tmp/chrome \
  "$PAGE_URL" >/tmp/chrome.log 2>&1 &
CHROME=$!

# Give the page time to load fonts, data and the soundtrack.
sleep 10

LIMIT=()
[ -n "$DURATION" ] && LIMIT=(-t "$DURATION")

ffmpeg -hide_banner -loglevel warning -nostats \
  -thread_queue_size 1024 -f x11grab -draw_mouse 0 -video_size "${WIDTH}x${HEIGHT}" -framerate "$FPS" -i :99.0 \
  -thread_queue_size 1024 -f pulse -i stream.monitor \
  -c:v libx264 -preset "$PRESET" -pix_fmt yuv420p \
  -b:v "$VIDEO_BITRATE" -maxrate "$VIDEO_BITRATE" -bufsize "$(( ${VIDEO_BITRATE%k} * 2 ))k" \
  -g "$(( FPS * 2 ))" -keyint_min "$(( FPS * 2 ))" -sc_threshold 0 \
  -af "volume=${AUDIO_GAIN_DB}dB,alimiter=limit=0.89" -c:a aac -b:a 160k -ar 44100 \
  "${LIMIT[@]}" "${TARGET[@]}" &
FFMPEG=$!

if [ "$RESTART_HOURS" != "0" ]; then
  ( sleep "$(( RESTART_HOURS * 3600 ))"; echo "Scheduled restart"; kill "$FFMPEG" ) &
fi

# Stop when any part stops; Docker's restart policy brings everything back.
set +e
wait -n "$XVFB" "$CHROME" "$FFMPEG"
code=$?
echo "A process exited (code $code); shutting down so the container restarts." >&2
kill "$XVFB" "$CHROME" "$FFMPEG" 2>/dev/null
exit "$code"
