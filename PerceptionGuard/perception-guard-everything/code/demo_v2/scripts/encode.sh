#!/usr/bin/env bash
# Encode film frames -> H.264 MP4 (yuv420p, faststart) + contact sheet.
# Usage: scripts/encode.sh [frames_dir] [out.mp4] [sheet.png]
set -euo pipefail
cd "$(dirname "$0")/.."
FR=${1:-/workspace/tmp/frames}; OUT=${2:-/workspace/share/lookdev/kitchen_v2.mp4}; SHEET=${3:-/workspace/share/lookdev/kitchen_v2_contact.png}
ffmpeg -y -loglevel error -framerate 30 -i "$FR/%05d.png" -c:v libx264 -preset slow -crf ${CRF:-20} -profile:v high -pix_fmt yuv420p -movflags +faststart "$OUT"
N=$(ls "$FR"/*.png | wc -l); DUR=$(python3 -c "print($N/30)")
python3 scripts/contact_sheet.py "$FR" "$SHEET" 2.0 "$DUR"
ls -la "$OUT" "$SHEET"
