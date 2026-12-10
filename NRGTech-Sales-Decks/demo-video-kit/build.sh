#!/bin/zsh
# Builds <out>.mp4 (with the voice-over) for one plan folder: assemble the page, record the frames, speak and mux.
#   zsh "NRGTech-Sales-Decks/demo-video-kit/build.sh" "NRGTech-Sales-Decks/solo-demo-video" [--from 0 --to 30]
# Needs Google Chrome in /Applications, node, python3 with imageio-ffmpeg, and team-demo-video/_tools (puppeteer-core,
# installed by team-demo-video/build_video.sh on its first run; the plan folders link to it).
set -e
KIT="$(cd "$(dirname "$0")" && pwd)"
TARGET="$(cd "$1" && pwd)"; shift
OUT=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["out"])' "$TARGET/config.json")
python3 "$KIT/assemble.py" "$TARGET"
cd "$TARGET"
if [ ! -d _tools/node_modules/puppeteer-core ]; then echo "run team-demo-video/build_video.sh once first (installs puppeteer-core into _tools)"; exit 1; fi
PUPPETEER_DIR="$(cd _tools && pwd -P)" node record.mjs --out "$OUT-silent.mp4" "$@"
python3 "$KIT/make_voice.py" "$TARGET" --mux
