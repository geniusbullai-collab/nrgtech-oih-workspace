#!/bin/zsh
# Recording-day helpers (macOS, no ffmpeg needed). Compiles the two Swift tools once (Swift 5 mode;
# the Swift 6 script runner crashes on them) and runs them.
#   ./prep.sh take <in.mov> <out.mp4> [startSec] [endSec] [kbps=8000] [maxLongEdge=1920]
#   ./prep.sh voice <in.m4a> <outDir> <prefix> [chunkMinutes=10]
set -e
HERE="${0:A:h}"; BIN="$HERE/_bin"; mkdir -p "$BIN"
build() { local src="$HERE/$1.swift" out="$BIN/$1"; if [[ ! -x "$out" || "$src" -nt "$out" ]]; then echo "compiling $1…"; swiftc -swift-version 5 -O "$src" -o "$out" 2>&1 | grep -E "error:" && exit 1 || true; fi; }
case "$1" in
  take)  build transcode_take; shift; exec "$BIN/transcode_take" "$@" ;;
  voice) build voice_chunks;   shift; exec "$BIN/voice_chunks" "$@" ;;
  *) echo "usage: prep.sh take|voice …"; exit 2 ;;
esac
