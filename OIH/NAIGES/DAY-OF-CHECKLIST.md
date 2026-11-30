# Recording day — Roozbeh's checklist
### 2026-10-19 · what happens with the files the moment Narges hands them over

The one thing that must exist **before she finishes**: a HeyGen account. Everything else below runs in minutes once the files are on this Mac.

## 0. Before she finishes (15 minutes)

1. **HeyGen account** at heygen.com with `info@ottawaidealhomes.ca`, Creator plan (monthly). This is where the twin is created today, in the browser, not through the API.
2. **ElevenLabs account** at elevenlabs.io with the same email, Creator plan. The voice clone needs her to verify by voice, so do this while she is still with you.
3. Have her phone and your laptop on the same Wi‑Fi; AirDrop on.

## 1. Files arrive (AirDrop → `OIH/NAIGES/_capture/2026-10-19/`)

Expected: `lookA-landscape.mov`, `lookA-portrait.mov`, `lookB-landscape.mov`, `voice-en-*.m4a`, `voice-fa-*.m4a`, optional `record-once-en.mov`, `template-*.mov`. Keep the originals untouched.

Quick check per video (plays, one continuous take, face in frame, no filters): open in QuickTime, scrub.

## 2. Twin in HeyGen (do this with Narges still in the room — consent is recorded in the same session)

**Status 2026-10-19:** the takes are encoded and cropped; the files to upload are in `_capture/2026-10-19/upload/`:

| File | What it is | Use |
|---|---|---|
| `narges-lookA-office-portrait-close.mp4` | red wall, close seated framing, 9:16, 1.6 min | **upload first — best twin** |
| `narges-lookA-office-portrait-seated.mp4` | red wall at the table with laptop, 9:16, 3.5 min | second look in the same group |
| `narges-lookA-office-landscape.mp4` | red wall, 16:9, 5.6 min | landscape look (YouTube) |
| `narges-lookB-armchair-portrait.mp4` | green armchair with laptop, framed prints, 9:16, 5 min | Look B |

How they were made (for the record; `prep.sh take` with a crop box in 4K pixels, 1080p output, 8 Mbps, audio untouched):
`lookA-landscape.MOV 0 0 … 730 40 2336 1314` · `lookA-portrait.mov 0 212 … 560 300 1500 2667` · `lookA-portrait.mov 220 0 … 680 950 1100 1956` · `lookB-landscape.MOV 0 0 … 160 800 1320 2347`.

1. HeyGen → Avatars → Create avatar → Digital twin (video) → upload `narges-lookA-office-portrait-close.mp4` → name it **Narges — office close**.
2. HeyGen then asks for the **consent recording**. Narges records it on the spot, in the same chair and light, reading the sentence shown (say any code in it clearly). If HeyGen offers a QR code, she can do it from her phone.
3. Training takes 10–20 minutes. Meanwhile add the other three files as **additional looks of the same avatar** (not new avatars), so one consent covers all.
4. When a look shows **ready**, generate a 20-second test with any stock voice to confirm it moves like her. Send me the avatar/look ids from the avatar page (or screenshots); the API renders use those ids later.

If the account has the API enabled, the same can be done from here with the API key, but the upload limit through the API is 32 MB per file, so the browser upload is the practical route.

## 3. Voice clone in ElevenLabs (also while she is here)

1. Split each session into ElevenLabs-sized pieces (10-minute M4A chunks, untouched sound):

```bash
cd "/Users/roozbeh/NRGTech Website-Code-Claude/OIH/NAIGES/_capture" && for f in 2026-10-19/voice-*.m4a; do ./prep.sh voice "$f" 2026-10-19/eleven "$(basename "${f%.*}")" 10; done
```

2. ElevenLabs → Voices → Add → **Professional Voice Clone** → name **Narges** → upload every chunk from `2026-10-19/eleven/` (English and Farsi together; one multilingual clone first) → tick "remove background noise" only if the room was noisy → submit.
3. **Narges verifies**: ElevenLabs asks her to read a short sentence into the mic. Do it now, same microphone.
4. Training takes a few hours; ElevenLabs emails when ready. Then Settings → API Keys → create `oih-video-studio` (Text to Speech + Voices read) and save it as the Worker secret `ELEVENLABS_API_KEY`; copy the voice id to `ELEVENLABS_VOICE_ID`.

## 4. Send me

- The avatar/look ids (or screenshots of the avatar page) and whether consent shows as approved.
- The ElevenLabs voice id once training finishes.
- The HeyGen API key and ElevenLabs API key, added as Worker secrets with the single-secret API (never pasted into a chat or a doc).
- The `record-once-en.mov` file if she recorded it; I run the Farsi translation test on it the same day.

## 5. What I do the same evening

- Transcribe the voice sessions and the takes (Whisper) and add them to the hub's transcripts.
- Run the three-way voice blind test as soon as the clone is ready and send you the three clips for Narges to pick.
- Start Video Studio step 2 (voice + render) against the real ids.
