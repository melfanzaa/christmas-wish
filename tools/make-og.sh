#!/bin/sh
# Render the 1200x630 share images into assets/og/ with headless Chrome.
# Run from the project root: sh tools/make-og.sh
set -e
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$ROOT/assets/og"
for t in home elf reindeer santa grouch; do
  "$CHROME" --headless=new --disable-gpu --allow-file-access-from-files --hide-scrollbars \
    --window-size=1200,630 --virtual-time-budget=6000 \
    --screenshot="$ROOT/assets/og/$t.png" "file://$ROOT/dev/og.html?type=$t" >/dev/null 2>&1
  echo "wrote assets/og/$t.png"
done
