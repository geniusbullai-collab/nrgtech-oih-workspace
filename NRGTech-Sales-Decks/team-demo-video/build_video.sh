#!/bin/zsh
# Builds NRG-Agent-Team-Demo.mp4 (with the voice-over) from index.html + narration.json. Run from anywhere:
#   zsh "NRGTech-Sales-Decks/team-demo-video/build_video.sh"
# Needs Google Chrome in /Applications, node, and python3 with imageio-ffmpeg (pip3 install imageio-ffmpeg).
# puppeteer-core is installed into _tools/ on first run (small, no browser download).
set -e
cd "$(dirname "$0")"
if [ ! -d _tools/node_modules/puppeteer-core ]; then
  mkdir -p _tools && (cd _tools && npm init -y >/dev/null 2>&1 && npm i puppeteer-core >/dev/null 2>&1)
fi
PUPPETEER_DIR="$PWD/_tools" node record.mjs --out NRG-Agent-Team-Demo-silent.mp4 "$@"
python3 make_voice.py --mux
