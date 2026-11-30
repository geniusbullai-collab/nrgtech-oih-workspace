# NAIGES _library — her existing videos, transcripts, catalogue

Tooling lives in `.venv` (Python 3.12 via uv, yt-dlp, faster-whisper; no system ffmpeg or Homebrew needed).

    .venv/bin/python harvest.py catalogue https://www.youtube.com/@ottawaidealhomes   # metadata only
    .venv/bin/python harvest.py download --audio-only https://www.youtube.com/@ottawaidealhomes
    .venv/bin/python transcribe.py                                               # everything not yet done
    .venv/bin/python transcribe.py ../_capture/2026-xx-xx/voice-fa-1.m4a         # any single file

Outputs: `catalogue.csv` (one row per video: date, title, duration, language, topic, setting,
file paths), `media/` (downloads, git-ignored by size), `transcripts/<id>.{txt,srt,json}`.

Instagram: public reels usually need a logged-in cookies file (`--cookies cookies.txt`).
Better: Narges requests her Instagram data export (Settings → Your information → Download)
and we drop the original MP4s into `media/instagram/`, then run `transcribe.py` on them.

First run of `transcribe.py` downloads the Whisper large-v3 weights (~3 GB) from Hugging Face.
CPU speed on this Mac is roughly real-time; use `--model medium` for a quick first pass.

Status 2026-10-15: catalogue of the older NRGdiaries channel done (the business channel is @ottawaidealhomes, added 2026-10-20) (6 videos, 37 min: 5 Farsi episodes Jan–Mar 2025,
1 English 48 s from 2026-10-14). yt-dlp uses the node runtime at ~/.local/node/bin/node (set in
harvest.py). Audio (m4a) downloads work; YouTube video needs an ffmpeg merge, which this Mac does not
have, so use `download --audio-only` here and get picture references from the Instagram export.
Transcription smoke test passed (faster-whisper decodes via PyAV, no ffmpeg).

## Moving to the new MacBook Pro (2026-10-15)

What this toolkit depends on outside the project folder (Migration Assistant copies all of it if the
username stays `roozbeh`; otherwise rebuild in ~5 min):
- `~/.local/share/uv/python/cpython-3.12.*` — the Python the `.venv` symlinks to
- `~/.cache/huggingface/hub/models--Systran--faster-whisper-large-v3*` — Whisper weights (~3 GB + ~1.6 GB)
- `~/.local/node/bin/node` — yt-dlp's JS runtime for YouTube (harvest.py finds it by path)

Rebuild from scratch on the new Mac (no Homebrew needed):
    cd OIH/NAIGES/_library && rm -rf .venv
    python3 -m pip install --user uv && ~/.local/bin/uv python install 3.12
    ~/.local/bin/uv venv -p 3.12 .venv && ~/.local/bin/uv pip install -p .venv/bin/python yt-dlp faster-whisper "av<15" pillow
    .venv/bin/python -c "import yt_dlp, faster_whisper, av; print('ok')"
If `node` is missing, install Node LTS from nodejs.org (yt-dlp needs it for YouTube; Instagram works without).

On a Mac with 16 GB+ RAM switch the default back to the full model for the best Farsi accuracy:
    .venv/bin/python transcribe.py --model large-v3      # or edit the default in transcribe.py
`av<15` stays pinned until faster-whisper supports PyAV 15+.
