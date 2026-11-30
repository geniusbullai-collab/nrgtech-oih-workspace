# Voice test: ElevenLabs clone vs HeyGen's own clone (EN + FA)

Written 2026-11-24 by AI Model for Rome. Nothing in this file has been run. Steps 0 and 1 are free; step 2 spends HeyGen API wallet money and runs **only after Roozbeh says go in the Rome chat**.

## Why this is not a Video Studio click path

Video Studio has no "HeyGen voice" option. Every render sends our own audio file (`audio_url`, worker.js line 4616; timeline scenes line 4602–4604), and that audio always comes from ElevenLabs (`vsElevenTts`, line 4047). HeyGen's own clone is never called anywhere in the code. The HeyGen web app is no help either: it does not list the looks we created through the API (A–EP), only the old 2026-10-19 look made from the poor first recording, so a web-app render would not be a fair comparison.

So the HeyGen half is run from the terminal through the existing hash-gated trigger `/api/naiges/voice-test/<token>`, which already passes a JSON `POST` straight through to HeyGen (worker.js lines 4276–4282). No code change or deploy is needed. Narges does the listening in the admin, in the existing blind-test section.

## What is compared

Both halves use the same text: the blind-test paragraph already stored in the Worker (`VS_VOICE_TEST_TEXT`, worker.js lines 3825–3828). It is drawn from the VOICE-SCRIPT files and runs about 24 s in English and 29 s in Farsi.

| Clip | Voice | How it is made | Cost |
|---|---|---|---|
| EN-ElevenLabs | ElevenLabs PVC `0Qq22j9VLRyaBkZ7dz0o` + `eleven_v4` (Narges's live pick, B) | already exists: `OIH/NAIGES/_twin/voicetest/v3/B-en.mp3` (22.5 s, 192 kb/s) | 0 |
| FA-ElevenLabs | ElevenLabs instant clone `1wVRVBh12swHb7somt8r` + `eleven_v4`, `language_code fa` (live pick, F) | already exists: `_twin/voicetest/v3/F-fa.mp3` (27.8 s) | 0 |
| EN-HeyGen | HeyGen auto-clone of the **boardroom** look `a0a7f493830c48c4a954e4bc052658ae`, trained on 40 s of her English take (look C source `look3-office-landscape-en.MOV`) | HeyGen render, script + voice_id, on look EP | ≈ US$2.9 |
| FA-HeyGen | HeyGen auto-clone of the **green armchair portrait** look `d3e6c620ab664053b31f23ff65b291e2`, trained on 40 s of her Farsi take (`look6-armchair-portrait-fa.MOV`). HeyGen labels it "English". | HeyGen render, script + voice_id, on look EP | ≈ US$3.4 |

The voice ids were read on 2026-11-24 with read-only `GET /v3/avatars/looks/{id}` and `GET /v3/voices/{id}` calls through the trigger. Each API-made look carries its own auto-clone; none of them is used by the pipeline.

Matched settings: the same look (EP, green armchair portrait, which has the best exposure), the same engine (`avatar_v`), 9:16, 1080p, and no background removal. Lip-sync and picture then come from the same HeyGen engine in every clip, so the only thing that changes is the voice.

## Step 0: free listening check (no spend)

1. Claude reads the `preview_audio_url` of both HeyGen voices above. It is a free read-only `GET /v3/voices/{id}` through the trigger.
2. Claude downloads the two previews into `OIH/NAIGES/_voice-test/2026-11-xx/preview/`. Downloading needs Roozbeh's OK in chat; each file is small, under 1 MB.
3. Roozbeh listens. If the Farsi preview is plainly not her or not Persian, stop: ElevenLabs stays and step 2 is skipped.

## Step 1: get the wallet ready (Roozbeh, about 2 minutes)

On 2026-11-24 the API wallet held **US$8.05**, with auto-reload off. Step 2 costs about US$6.30, which leaves almost nothing. A render failed on credit once before (2026-10-20). **Top up US$20 first:** HeyGen → Billing → API. Doing so also covers the next real video.

## Step 2: HeyGen-voice renders (Claude runs this after Roozbeh's go)

For each language, Claude makes one call to `POST /v3/videos` through the trigger (`?heygen=/v3/videos`):

```json
{ "type": "avatar", "avatar_id": "7d642dbb8d4bdf8a77e54c50061dc2e7",
  "script": "<VS_VOICE_TEST_TEXT.en or .fa, verbatim>",
  "voice_id": "<a0a7f493… for EN | d3e6c620… for FA>",
  "engine": { "type": "avatar_v" }, "aspect_ratio": "9:16", "resolution": "1080p",
  "title": "voice-test 2026-11 HeyGen-native EN|FA" }
```

Then Claude polls `GET /v3/videos/{id}` until the status is `completed` (2–3 minutes, going by earlier renders) and saves each mp4 to `OIH/NAIGES/_voice-test/2026-11-xx/`.

Optional, and costs about US$6.30 more: render the two ElevenLabs clips on the same look EP (send `audio_url` instead of `script`/`voice_id`). This lets her judge lip-sync with each voice as well as the voice itself. The voice-only decision does not need these renders.

## Step 3: make the test blind (Claude, free)

1. Pull the audio track out of the two HeyGen mp4s with PyAV from the `_library` venv (this Mac has no ffmpeg).
2. Level-match all four clips to the same loudness (RMS within 0.5 dB), so the louder clip does not win.
3. Shuffle the four clips into neutral ids. Use **V1/V2 for English and V3/V4 for Farsi**, with the assignment made at random. Write the answer key to `2026-11-xx/KEY.txt` and do not show it to Narges.
4. Add each clip to the admin voice test with the existing `PUT ?heygen=/store&id=V1&lang=en&model=blind&note=` route. Leave the note empty, because the label is hidden until Reveal anyway.

## Step 4: Narges listens (her click path)

1. ottawaidealhomes.ca/admin → **Video Studio** → **Settings** → scroll to **Voice test** at the bottom.
2. Play V1 and V2 (English), then V3 and V4 (Farsi). Use headphones, then the phone speaker.
3. **Do not press "Pick" on V1–V4.** These clips are not voice settings, so picking them saves nothing useful. Tell Lux or Roozbeh the ranking instead, for example: "English V2 better, Farsi V3 better, both fine / one unusable".
4. What to listen for:
   - **Is it me?** Timbre and pitch. Earlier clones measured about 10 % high in pitch.
   - **Farsi accent.** Does it sound like a native Tehrani speaker, or like an English speaker reading Persian? Check vowel length, the «ه» endings and stress.
   - **Mixed words.** The English words inside Farsi ("Ottawa Ideal Homes", "pre-approval"). Does it switch smoothly, or stumble?
   - **Rhythm.** Natural pauses and her friendly "در واقع" cadence, versus a flat read.
   - **Artefacts.** Metallic edges, breaths in odd places, clipped endings, or a room sound she does not have.
   - **Consistency.** Would she be happy hearing this voice in 50 videos?

## Decision rule

| Result | Action |
|---|---|
| HeyGen voice wins or ties in **both** languages | Plan the switch: a Tech change adds a "HeyGen voice" option per language to Video Studio, run on one real video first; ElevenLabs is cancelled only after a month with no fallback needed |
| HeyGen wins EN, loses FA (expected) | Keep ElevenLabs. Optionally use HeyGen's voice for English only, but that saves nothing unless ElevenLabs drops to a cheaper tier |
| ElevenLabs wins both | Keep ElevenLabs; close the question |

## Cost of the whole test

| Item | Measured basis | Estimate |
|---|---|---|
| 2 HeyGen-voice renders, about 53 s in total | our own avatar_v renders: US$3.00 for 25 s (2026-10-20), about US$9.75 for 82 s; ≈ US$0.12/s | **≈ US$6.30** of API wallet |
| Optional 2 matched ElevenLabs renders | same rate | ≈ US$6.30 more |
| ElevenLabs characters | none new; the existing B and F clips are reused | 0 |
| Fairer variant: a fresh HeyGen Voice clone from 1–3 min of her lapel audio per language, plus 2 renders | HeyGen asks for about 1 min of audio and uses the first 3 min; clone credit cost not published | ≈ US$6.30 + clone cost (confirm in HeyGen) |

Samples go in `OIH/NAIGES/_voice-test/2026-11-xx/`, with `xx` set to the day the test is run.
