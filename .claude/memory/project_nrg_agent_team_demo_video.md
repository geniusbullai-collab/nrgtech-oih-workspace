---
name: project_nrg_agent_team_demo_video
description: 2026-12-09/10 NRG Agent Team demo video: captioned + narrated 4:00 mock-up (Riverside Realty Group sample team) built as a time-driven HTML page and recorded frame by frame to MP4; voice = Kokoro af_heart via narration.json + make_voice.py; mp4/wav gitignored, rebuild with build_video.sh
metadata:
  type: project
---

Roozbeh asked (2026-12-09) for a mock-up video showing the whole NRG Agent Team system in action with invented clients and data, no voice or music, captions explaining each step, "everything a real estate team would need to see before subscribing".

Built: `NRGTech-Sales-Decks/team-demo-video/` — `index.html` is the video as one self-playing 1920×1080 page where every frame is `window.__seek(ms)` (deterministic), so `record.mjs` (puppeteer-core driving the Mac's own Chrome, no browser download) renders 30 frames a second and the imageio-ffmpeg binary encodes `NRG-Agent-Team-Demo.mp4` (H.264). `build_video.sh` does it all (about ten minutes); `--from/--to` re-renders one scene. Launch entry `team-demo-video` (port 8799). The mp4 is not in git (`*.mp4` ignored); the source page is.

Content: sample team Riverside Realty Group, Ottawa (Maya Thompson team lead; Daniel Okafor, Priya Raman, Luc Bergeron) and sample clients (Sarah Mitchell website lead, Jean-Marc Côté French Realtor.ca lead, Linh & Tuan Nguyen sellers at 42 Maple Crescent for the CMA, Emma Walsh buyer for the to-do + text, Tom Reyes for the 15-minute hand-off and reassign). Ten scenes: website lead in → routing rules + log → Needs-you sheet, edit, Send via Outlook with signature → portal lead in French routed by language → CMA from the feed, PDF, emailed → to-dos from email/chat, text drafted and sent → Team Today on the team lead's laptop (tiles, needs the team lead, GCI leaderboard vs goals, schedule, reassign) → shared team facts + brand kit in chat → morning brief + Monday team brief → closing ($258/mo, 14-day trial). Every scene is checked against the 2026-11-24 fact sheet and its Dec 3/4 updates; the one unverified detail is whether the first reply to a French lead is drafted in French (routing by language is live; the draft language was not checked in code).

Voice-over (2026-12-10, Roozbeh: "add voice over ... a voice explaining what is happening in every step"): `narration.json` holds 28 lines, one per caption; `make_voice.py` speaks them with Kokoro af_heart (the NRGTech ad voice, via `NRGTech-Google-Ads/video/kokoro_tts.py` and its venv), checks each line fits its slot against the scene durations parsed from `index.html`, writes `narration.wav` and muxes `NRG-Agent-Team-Demo.mp4` (loudnorm -16 LUFS) from the silent render. Speech runs ~3 words/s, so scenes were lengthened from 3:19 to 4:00 and a few visual events shifted to make room; `build_video.sh` now does render + voice. A changed line only needs `python3 make_voice.py --mux` (one minute), not a re-render.

Drive (2026-12-10): the connector refuses uploads over ~7 MB, so a 720p copy (5 MB, crf 27, 64k mono) went to My Drive: https://drive.google.com/file/d/1lvU-e-BkeZi_RdiUeVTpGS8Oe1qd9-P4/view ; the full 1080p file (15 MB) stays local for Roozbeh to upload himself.

**Why:** a video of the real app would need real tenant data on screen; a scripted mock with sample data shows the full team flow safely and can be re-rendered after any UI change.

**How to apply:** for demo videos, build the page as a pure function of time and record frames with headless Chrome rather than screen-recording; keep the "sample data" tag on screen; use the real 3-node mark and lockup; show only live features (fact sheet) and mark anything else planned. Related: [[project_nrg_agent_team_diagrams]], [[project_nrg_agent_sales_decks]], [[project_nrg_agent_today_team_program]].
