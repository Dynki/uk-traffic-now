# 24/7 streamer: opens the dashboard in Chrome on a virtual screen and pushes it to YouTube with ffmpeg.
FROM debian:bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      chromium xvfb pulseaudio ffmpeg ca-certificates dumb-init procps \
      fonts-dejavu-core fonts-noto-color-emoji \
 && rm -rf /var/lib/apt/lists/*

RUN useradd --create-home --uid 1000 streamer \
 && mkdir -p /tmp/.X11-unix && chmod 1777 /tmp/.X11-unix
COPY --chmod=755 start.sh /usr/local/bin/start.sh
USER streamer
WORKDIR /home/streamer

ENTRYPOINT ["dumb-init", "--"]
CMD ["/usr/local/bin/start.sh"]
