# ElevenLabs vs HeyGen voice: do we still need ElevenLabs?

_Rome, chat 6 of Narges's feedback (item Q5), 2026-11-24. Built on AI Model's draft `2026-11-23-elevenlabs-vs-heygen-draft.md` (full tables, sources and read dates) and checked by Rome against worker.js. Nothing was rendered, no plan was changed, no admin login was used._

## Answer for Narges (plain)
ElevenLabs is the **voice** in every video Video Studio makes, in English and in Persian. HeyGen only makes **your face and lips** move to that voice. HeyGen did quietly make its own copy of your voice from the short clip of each look, but we have never used it, it was made from about 40 seconds instead of the 20 minutes ElevenLabs learned from, and HeyGen does not say its copies can speak Persian. So for now we keep ElevenLabs. If you would like to try dropping it, we can make one short test (about US$6) where you listen to four clips without knowing which is which and tell us which sound like you.

## What each service does (verified in worker.js, 2026-11-24)
| Step | Service | Where in the code |
|---|---|---|
| Script → her voice (EN, FA) | ElevenLabs text-to-speech, models v4 / v4 Turbo / v3; Persian sent with language code "fa" | `vsElevenTts`, `VS_TTS_MODELS`, `VS_TTS_DEFAULTS`, `vsVoiceIdFor` |
| Voice → talking video | HeyGen `/v3/videos`, one of 7 looks, **our ElevenLabs file passed as `audio_url`** | `vsStartRender` (Rome confirmed: every render body uses `audio_url`) |
| Photo-and-voice ("timeline") videos | ElevenLabs is called again for each segment at render time | `vsSynthesizeSegment` |
| HeyGen's own voice | **Not used anywhere.** No fallback switch, no choice in the UI (the design proposed one; it was never built) | grep: no `voice_id` / `default_voice` in the render code |

If the ElevenLabs key stopped working today, no new video could be voiced or rendered; only already-approved takes would still render.

Narges's live picks (2026-10-26): English = clip B (professional clone, ~20 min of audio, v4); Persian = clip F (instant clone, ~21 min, v4). Samples in `OIH/NAIGES/_twin/voicetest/v3/` (B-en.mp3, F-fa.mp3).

## Comparison
| | ElevenLabs (live) | HeyGen's own clone |
|---|---|---|
| Trained on | ~20 min EN, ~21 min FA of lapel-mic audio | ~40 s of each look clip (the EP clone came from a Persian take but HeyGen labels it "English") |
| Narges has heard it | Yes, and picked it | Never |
| Persian documented | Yes (v3, v4, v4 Turbo) | Stock voices yes; **cloned voices: no published list, unconfirmed** |
| Upgrade path for Persian | Professional clone now trains in Persian (FA is an instant clone today) | Professional clone only on HeyGen Pro (from US$49/mo) |
| Voice-only audio (Reel voice-over, voice note, future phone voice) | Native | Speech API exists; price unverified |
| Portability | Works with any avatar vendor | Locked inside HeyGen |
| Persian quality test found anywhere | None public | None public |

## Cost (vendor pages read 2026-11-23/24; confirm on each billing page)
| Item | Amount |
|---|---|
| ElevenLabs Creator (what we chose 2026-10-19) | US$22/mo (tier inferred from setup docs) |
| ElevenLabs Black Friday: annual Creator, first year | US$99 (≈ US$8.25/mo), offer ends 1 Dec 2026 |
| HeyGen Creator web plan | US$29/mo; 266 plan credits left (live read) |
| HeyGen API wallet (what Video Studio spends) | US$8.05 left, auto-reload off (live read); our rate ≈ US$7.10 per video minute |
| Saving if ElevenLabs is dropped | US$22/mo (US$264/yr) |
| Break-even if voice-only clips then need avatar renders | ≈ 3 minutes of voice-only audio per month |

Today we make no voice-only audio, so dropping ElevenLabs would save US$22/mo with no direct new cost. The risk is quality in Persian and having no fallback.

## Recommendation
1. **Keep ElevenLabs.** Drop it only if HeyGen's own clone matches it **in Persian** in Narges's blind test *and* we commit to no voice-only use for six months.
2. **If kept, take the annual Creator offer before 1 Dec** (US$99 for the first year instead of US$264). This is Roozbeh's billing click.
3. **Either way, add a "HeyGen voice" fallback per language in Video Studio** (send the look's own voice instead of our audio file). Small Tech change in the OIH Worker, routed to chat 4; Roozbeh deploys. Also align the code's voice defaults with Narges's live picks so a settings wipe cannot bring back the two options she rejected.

## Blind test (optional, needs Roozbeh's go)
Protocol: `OIH/NAIGES/_voice-test/PROTOCOL.md`. Two HeyGen renders (English + Persian, same look and script as clips B and F) ≈ **US$6.30** of HeyGen API credit; the wallet holds US$8.05, so top up US$20 first (a render once failed for lack of credit). Four level-matched clips labelled V1–V4 go in the admin's Voice test section; Narges listens and tells Lux or Roozbeh her ranking (she does not press Pick).

What she listens for: does it sound like her; native Persian accent and vowel length; how English words inside Persian come out; her pauses and «در واقع» rhythm; any metallic or room sound; would she accept it on 50 videos.

## Process note
AI Model read HeyGen's API (voice and look details, wallet balance) through the existing hash-gated admin trigger. Those reads were free and changed nothing, but they used the live key. Future checks of this kind should be cleared with Rome first.
