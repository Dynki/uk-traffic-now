#!/usr/bin/env bash
# Rebuilds the map frame from the template, region data and the processed OSM road file.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$HERE/.cache"
NE="$HERE/.cache/ne50.geojson"
if [ ! -f "$NE" ]; then
  echo "Downloading Natural Earth 1:50m countries (public domain)…"
  curl -sSfL -o "$NE" https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson
fi
python3 -I "$HERE/build.py"
