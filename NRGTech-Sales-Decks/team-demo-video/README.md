# NRG Agent · Team demo video (mock-up, sample data)

Built 2026-12-09 for Roozbeh, voice-over added 2026-12-10: a 4 min 00 s captioned and narrated walk-through of NRG Agent's **Team plan** with an invented team
(Riverside Realty Group, Ottawa: Maya Thompson team lead; Daniel Okafor, Priya Raman, Luc Bergeron) and invented
clients. A voice-over (Kokoro af_heart, the voice of the NRGTech ads; no music) and a caption bar explain each step. Every name, address, price and number is sample data
and the video says so at the start, in the top-right tag and at the end.

## Files
- `index.html` — the whole video as one self-playing page (1920×1080). Everything on screen is a function of time, so
  `window.__seek(ms)` renders any frame exactly. Open it in a browser to watch (space = pause, ←/→ = 5 s, Home = restart,
  `?t=120` starts at 120 s). Launch entry `team-demo-video` serves it on http://127.0.0.1:8799.
- `record.mjs` + `build_video.sh` — render every frame with the Mac's own Chrome (puppeteer-core, no download),
  encode `NRG-Agent-Team-Demo-silent.mp4` with the imageio-ffmpeg binary (H.264, 30 fps, crf 19), then add the voice.
- `narration.json` + `make_voice.py` — the voice-over script (28 lines, one per caption) and its builder: speaks each line
  with Kokoro through `NRGTech-Google-Ads/video/kokoro_tts.py` and its venv (lines cached in `_voice/`), checks every
  line fits its slot (scene durations are read from `index.html`), writes `narration.wav`, and with `--mux` writes
  `NRG-Agent-Team-Demo.mp4` (video copied, AAC 160k, loudness -16 LUFS). Change a line in `narration.json`, run
  `python3 make_voice.py --mux`, and the new MP4 is ready in a minute without re-rendering the video.
- `nrgtech-lockup.png` — the real NRGTech lockup (same file as the team diagrams deck); the mark is the real 3-node SVG.
- `NRG-Agent-Team-Demo.mp4` — the output (with voice); `-silent.mp4` is the step before. **Not in git** (`*.mp4`, `*.wav`
  are ignored); rebuild in about six minutes with:

```bash
zsh "NRGTech-Sales-Decks/team-demo-video/build_video.sh"
```

Options for the render step: `--fps 30`, `--from 70 --to 105` (seconds), `--resume` (keep frames already in `_frames/`), `--scale 1`.
If a narration line no longer fits (the check prints `OVER`), shorten the line or lengthen that scene's duration in `index.html`.

## Scenes (times in the video)
| # | Time | What is shown | Live in the product? |
|---|---|---|---|
| ▶ | 0:00 | Title: NRG Agent · Team, one morning at Riverside Realty Group | — |
| 1 | 0:12 | Buyer (Sarah Mitchell) fills in the team website's form → push on Daniel's phone: client saved, to-do, first reply drafted | yes (website lead key, first-reply draft) |
| 2 | 0:32 | Team lead's Lead routing page: rules (website → round robin, portals → round robin, French → Luc, 15-min hand-off), routing log | yes (P3, 2026-12-03) |
| 3 | 0:52 | Daniel opens the Needs-you sheet, edits one line, taps Send; Sarah's inbox shows the email with his signature | yes (Today sheets 2026-12-07, Outlook send + signature) |
| 4 | 1:16 | Realtor.ca inquiry in French lands in Outlook, triaged as a portal lead, routed to Luc; draft shown in French | routing + triage yes; **the first reply following the lead's language was not verified in code** (see below) |
| 5 | 1:35 | Priya asks for a CMA in chat; sold comps from the feed; branded 9-page PDF; "Email it to them"; Send with attachment | yes (cma_report, Documents, Outlook attachments) |
| 6 | 2:07 | To-dos from leads, chat and a lawyer's email; to-do sheet (Done/Snooze/Edit/Delete); "Draft a text"; SMS sent; to-do done | yes (triage to-dos, task sheet, SMS send with consent) |
| 7 | 2:33 | Maya's Team Today on a laptop: Me→Team, tiles, Needs the team lead, agents ranked by GCI vs goals, everyone's schedule; reassigns Tom Reyes to Luc; Luc's phone updates | yes (P2 + P4, owner reassign) |
| 8 | 3:07 | Shared team facts + brand kit; Daniel asks for the financing condition in chat; note + to-do added | yes (shared team facts in the prompt, brand kit) |
| 9 | 3:24 | 7:30 morning brief on Priya's phone; Monday team brief in Maya's inbox | yes (brief; Monday team brief) |
| ▶ | 3:42 | Closing: nine checks, Team plan $258/mo, 14-day trial, nrgtech.ca/nrg-agent | — |

Checked against `_team/reports/2026-11-24-nrg-agent-feature-facts.md` and its 2026-12-03/04 updates. Not shown on purpose
(not built): email open tracking, WhatsApp, auto-drafted nudges, learning from edits, e-signature send.

**One unverified detail:** scene 4's draft to Jean-Marc Côté is in French. Routing by language is live
(`b0_today.js` reads Farsi/Arabic/Chinese/French/Spanish from the message), but whether `agDraftFirstReply` writes
the draft in the lead's language was not checked. If it does not, change the draft text in scene 4 to English
(search `Bonjour Jean-Marc` in `index.html`) and rebuild.

## Changing it
Each scene is a `scene(id, durationMs, captions, render)` block in `index.html`. Captions are `{at, n, text}`; the
render function gets the local time in ms and builds the DOM for that instant (helpers: `typed`, `fade`, `tapAt`,
`pushCard`, `toast`, `sheet`, `phone`, `laptop`, `todayView`). Keep the honesty rule: nothing that is not live or
plainly marked as planned.

## On the website (2026-12-10)
The video plays at https://nrgtech.ca/nrg-agent/team-demo (with chapters, the team diagrams deck and the Team plan); the deck alone is at https://nrgtech.ca/nrg-agent/team-demo/deck. The MP4 is streamed from the FILES bucket. After re-rendering, upload the new file with `zsh nrg-ai/scripts/upload_demo_assets.sh NRGTech-Sales-Decks/team-demo-video/NRG-Agent-Team-Demo.mp4 demo/nrg-agent-team-demo.mp4 video/mp4`; if the scene times change, update the `team` chapters in `nrg-ai/src/a2_demo.js` (one config per plan: team, solo, brokerage) and redeploy. The Solo and Brokerage videos (`../solo-demo-video/`, `../brokerage-demo-video/`) reuse this folder's page as their kit through `../demo-video-kit/`.
