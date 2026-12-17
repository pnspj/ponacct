#!/bin/sh
# Regenerates public/og.png (the #og screen) and public/apple-touch-icon.png with headless Chrome.
# Start the dev server first (npm run dev). A fresh profile means the default palette; the light scheme is forced.
set -eu
cd "$(dirname "$0")/.."
CHROME=${CHROME:-"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"}
URL=${URL:-http://localhost:5173/}
profile=$(mktemp -d)
trap 'rm -rf "$profile"' EXIT

shot() {
  "$CHROME" --headless=new --user-data-dir="$profile" --hide-scrollbars --force-device-scale-factor=1 \
    --blink-settings=preferredColorScheme=1 --window-size="$2" --virtual-time-budget=5000 \
    --screenshot="$3" "$1" >/dev/null 2>&1
  echo "wrote $3"
}

shot "${URL}#og" 1200,630 public/og.png
shot "file://$PWD/scripts/apple-touch-icon.html" 180,180 public/apple-touch-icon.png
