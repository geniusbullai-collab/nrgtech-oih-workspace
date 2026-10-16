# NAIGES — Narges's AI video replica
## Project plan v1 — 2026-10-15

Internal codename: **NAIGES** (never used publicly; on screen she is "Narges" with an AI disclosure).
Owner: Roozbeh (NRGTech). Subject and approver of every video: Narges Shahsavarani (Ottawa Ideal Homes, Royal LePage).
Companion files in this folder:

- `RECORDING-GUIDE-FOR-NARGES.md` — what she records, how, and in what order (send this to her as is).
- `CONSENT-AND-DISCLOSURE.md` — the consent she signs, the on-screen/description disclosure wording, the usage rules.

---

## 1. What we are building (plain words)

A production line that turns a topic (a listing, a neighbourhood, a market update, a service intro) into a finished YouTube or Instagram video in which an AI version of Narges talks to camera, in English or Farsi, with her face, her voice, her phrasing and her mannerisms. Narges approves every script and every render before anything is published.

Four parts, built in this order:

| Part | What it is | Built from |
|---|---|---|
| **Voice** | A cloned voice that speaks English and Farsi like her | 45–60 min of clean audio per language |
| **Face/body** ("digital twin") | A video avatar that looks and moves like her | One 2–5 min continuous studio take per "look" + her live consent clip |
| **Persona** ("brain") | A script writer that writes the way she talks, in both languages | Transcripts of all her existing Instagram/YouTube videos + a style guide she signs off |
| **Pipeline** | Script → voice → avatar video → b-roll, captions, branding → review → publish | Admin-panel "Video Studio" tab on ottawaidealhomes.ca, HeyGen + ElevenLabs APIs, ffmpeg, YouTube/Instagram APIs |

### Honest ceiling on "exactly like her"
Today's best digital twins are convincing when the avatar is **talking to camera, seated or standing in a fixed scene, with modest natural gestures**. They are not convincing walking through a house, turning around, or handling objects. So the format is:

- **NAIGES on camera** for the talking parts (intro, explanation, call to action).
- **Real footage** for everything else: listing photos, walkthrough and drone clips from the listing photographer, Narges's own phone clips, maps, neighbourhood b-roll.
- **Narges's real videos stay the majority** of the channel. NAIGES fills the gaps (weekly cadence, every new listing, bilingual versions) so the channel never goes quiet.

The biggest single quality win is a trick: **Narges records a real video once in one language, and we produce the other-language version with her cloned voice and re-synced lips.** Body, lighting, setting and expressions are 100% real; only the speech changes. Use it wherever she can spare 5 minutes on camera.

---

## 2. Technology choices and why

### 2.1 Visual twin — HeyGen "Digital Twin" (video avatar), Synthesia as backup
- HeyGen's twin is trained from one continuous take and requires the subject to record a short **live consent statement** through HeyGen's own link (valid 24 h, clip under 35 s, same lighting and same person as the training take, or it fails identity match). Pre-recorded consent uploads are enterprise-only. Sources: [HeyGen consent video](https://help.heygen.com/en/articles/12092609-recording-your-consent-video), [HeyGen avatar consent (API)](https://developers.heygen.com/docs/avatar-consent), [Video to avatar (API)](https://developers.heygen.com/docs/avatar-from-video).
- HeyGen states Persian support for translation, subtitles, voiceover and phoneme-level lip-sync. Vendor claim, so Phase 3 includes a Farsi lip-sync test before we commit. Source: [HeyGen English→Persian](https://www.heygen.com/translate/english-to-persian).
- HeyGen also has a **video translation** product (speaks her real video in the other language with her voice and lip-sync), which is the "record once, publish twice" trick above.
- Synthesia's personal avatar is the fallback: same consent model (live recording only, must match the photo/footage, paid plans). Source: [Synthesia personal avatars](https://docs.synthesia.io/docs/personal-avatars).
- Open-source alternative kept in reserve (Tier 2, section 2.4).

### 2.2 Voice — ElevenLabs Professional Voice Clone (PVC)
- Persian is a supported ElevenLabs language and PVC works with the multilingual models. ElevenLabs' own v3 launch note said PVCs were **not yet fully optimised for v3** (the most expressive model); v3 went GA Feb 2026 and it is unclear whether that gap closed. So Phase 2 tests the same script three ways: PVC on Multilingual v2, PVC on v3, Instant clone on v3, and Narges picks by ear. Sources: [ElevenLabs Persian TTS](https://elevenlabs.io/text-to-speech/persian), [Eleven v3 launch](https://elevenlabs.io/blog/eleven-v3), [ElevenLabs models](https://elevenlabs.io/docs/models), [2026 review](https://www.coval.ai/blog/elevenlabs-review-2026-voice-cloning-and-synthesis-capabilities-explained/).
- PVC needs 30+ minutes of clean audio; more (and more varied) is better, so the guide asks for 45–60 min per language. ElevenLabs requires the voice owner's consent verification (she reads a captcha-style sentence in her voice).
- Backup voices if Farsi quality disappoints: HeyGen's own voice clone, or an open-source clone (Fish Audio / XTTS-class) run on our side.

### 2.3 Persona — Claude, grounded in her own transcripts
- Every existing video of hers is transcribed (Whisper large-v3 handles Farsi and English, including code-switching) and analysed for: opening lines, structure, favourite phrases, sign-off, how she says prices/addresses, English words she keeps inside Farsi sentences ("open house", "offer", "condo", "closing"), pace, humour, how formal she is in each language.
- Output: `PERSONA.md` (a style guide she reads and corrects) and a system prompt for a script generator. The generator takes a topic (or an MLS number, pulling facts from our SimplyRETS feed exactly as the Home Evaluation and listings pages already do) and writes a script in her voice, in either language, with shot notes (where b-roll goes) and a disclosure line.
- Hard rules in the prompt: no price predictions, no legal/financial advice, no claims about a property that are not in the MLS data or her notes, RECO/TRESA-safe wording, brokerage name present.

### 2.4 Fidelity tiers (we start at Tier 1 and move up only if needed)
| Tier | How | Realism | Effort |
|---|---|---|---|
| **1 — Twin** | HeyGen twin + ElevenLabs voice, scripted from scratch | Good talking-head; fixed scene | Low; starts in week 2 |
| **1b — Re-voiced real video** | She records once, we translate/re-voice/lip-sync | Highest (real body) | Low per video; needs 5 min of her time each |
| **2 — Template takes** | She records a library of silent/listening/walking takes in real settings (car, in front of a house, office); we drive the mouth with an open-source lip-sync model (LatentSync 1.6, Apache-2.0) and her cloned voice | High; scene variety | Medium; GPU rendering on our side |
| **3 — Fully generative** | Identity-trained video model | Research-grade, unreliable today | Not planned |

Open-source lip-sync references: [LatentSync/MuseTalk/Wav2Lip comparison](https://instavar.com/research/ai-video/open-source-lip-sync-models), [license guide](https://tomodahinata.com/en/blog/ai-lip-sync-talking-head-model-selection-guide-2026).

### 2.5 Pipeline and publishing
- Rendering: HeyGen API (avatar + linked ElevenLabs voice) → ffmpeg assembly: brand bumper (H mark, Inter), b-roll inserts, lower-thirds, bilingual captions (Farsi rendered RTL with Vazirmatn), end card with Calendly QR.
- Two masters per video: 9:16 (Reels/Shorts) and 16:9 (YouTube).
- Review: the admin panel shows the script, then the render, each with Approve / Request changes. Nothing publishes without Narges's click.
- Publish: YouTube Data API (needs a Google Cloud OAuth consent for her channel) and Instagram Graph API (the OIH Meta connection already exists in the admin panel for Meta Ads; it needs the Instagram content-publishing permission added).
- Disclosure applied automatically on every NAIGES video (section 4).

---

## 3. Step-by-step execution plan

Timeline assumes Narges can do one 2-hour recording session in week 1–2 and 30 minutes of review per week after that.

### Phase 0 — Governance and consent (week 1)
1. Narges reads `CONSENT-AND-DISCLOSURE.md` and signs the consent (scope: OIH marketing only, revocable, data deletion on request).
2. Royal LePage: Narges asks her brokerage manager whether AI-likeness videos need brokerage sign-off and whether they want wording in the disclosure. (RECO has no AI-specific rule; its general advertising rules apply to social video — every claim must be accurate. Sources: [RECO Bulletin 5.1](https://www.reco.on.ca/getmedia/fc6d0358-a8a1-4e6b-bfaa-2b8c312e1c3b/RECO-Bulletin-5-1-Advertising-requirements.pdf), [RECO Bulletin 5.3 online advertising](https://www.reco.on.ca/getmedia/398b2b0c-2c20-4bec-a8d9-d88fc9e03d18/RECO-Bulletin-5-3-Advertising-online.pdf).)
3. Accounts: HeyGen (Creator or Team plan — the plan must include at least one custom digital twin; verify at signup), ElevenLabs (Creator plan or higher includes PVC; verify), both under the OIH/NRGTech email with Narges as the consenting subject.
4. Decide the first three pilot videos (my proposal: (a) "Who I am and how I work" in English, (b) 251 Tofino Private listing tour in Farsi, (c) "Living in Kanata" neighbourhood guide in English). 

**Done when:** consent signed, brokerage answer received, accounts created, pilot topics chosen.

### Phase 1 — Data capture (weeks 1–2)
1. **Existing library.** You give me her YouTube channel URL and Instagram handle, plus either (a) permission to download her own public videos with yt-dlp, or (b) her Instagram data export and YouTube Studio originals (better quality). I build a catalogue: file, date, language, topic, setting, duration.
2. **Transcription + analysis.** Whisper large-v3 on everything; language-tagged transcripts; style analysis → `PERSONA.md` draft.
3. **Studio session** (she follows `RECORDING-GUIDE-FOR-NARGES.md`, ~2 hours):
   - Avatar training take, Look A (home/kitchen, her brand-shoot setting): 3–5 min continuous, half English half Farsi.
   - Avatar training take, Look B (neutral/office or plain wall): 3–5 min.
   - HeyGen live consent clip, recorded on the spot through the HeyGen link I send (24 h validity, so we schedule it).
   - Voice: 45–60 min English, 45–60 min Farsi, reading the scripts in the guide + 10 min free talk per language.
   - Optional Tier 2 template takes: 6–10 silent clips of 20–30 s in real settings.
   - Optional "record once" clip: one 60–90 s real video on any topic, in English, to be re-voiced into Farsi as the Phase 3 benchmark.
4. I QC every file the same day (lighting, cuts, noise) and ask for retakes immediately if needed.

**Done when:** catalogue built, transcripts done, all session files in `OIH/NAIGES/_capture/` and passing QC.

### Phase 2 — Voice clone (week 2)
1. Clean the audio (noise, breaths, room tone) without changing timbre; split into ElevenLabs-sized samples.
2. Train PVC; Narges does ElevenLabs' consent verification.
3. Blind test: same 3 paragraphs (English, Farsi, mixed) across PVC/v2, PVC/v3, IVC/v3; Narges and two people who know her rate naturalness and "is that her" 1–5.
4. Lock the model + voice settings (stability, style) per language.

**Done when:** Narges rates the chosen voice ≥4/5 in both languages, pronunciation of Ottawa street/neighbourhood names checked.

### Phase 3 — Visual twin (weeks 2–3)
1. Upload Look A take + consent to HeyGen; train; repeat for Look B.
2. Test render: 30-second script, English and Farsi, with the ElevenLabs voice linked.
3. Farsi lip-sync check (phoneme accuracy on Farsi-specific sounds). If weak: route Farsi through a Tier 2 lip-sync pass instead.
4. "Record once" benchmark: her real 60–90 s English clip → Farsi version via video translation with her cloned voice. This is the quality bar everything else is measured against.
5. Fidelity scorecard (section 5) on each render; iterate on framing/crop, idle motion, gesture level.

**Done when:** two looks approved by Narges, scorecard ≥ target, Farsi route decided.

### Phase 4 — Persona and script engine (weeks 2–3, parallel)
1. Narges reads and corrects `PERSONA.md` (her phrases, things she would never say, how she signs off).
2. Build the script generator (Claude, with the persona system prompt + MLS data tool + neighbourhood facts from the Resource Hub pages we already have).
3. Generate 10 test scripts (5 EN / 5 FA) across the four formats; Narges marks "sounds like me / doesn't"; refine.

**Done when:** 8 of 10 test scripts need only light edits.

### Phase 5 — Pipeline + admin "Video Studio" (weeks 3–4)
1. Admin tab **Video Studio** at ottawaidealhomes.ca/admin: New video → pick format + language + topic/MLS number → script → Approve → render (HeyGen job) → preview → Approve → publish/schedule. Status column, render log, cost per video.
2. ffmpeg assembly service (Cloudflare Worker cannot run ffmpeg; this runs on a small VPS or your Mac via a queue, like the PDF/KV seeding scripts we already use).
3. Caption and branding templates (EN + FA), end card with the Calendly link, listing lower-third fed from MLS data.
4. Publishing connectors: YouTube Data API OAuth for her channel; Instagram content publishing via the existing Meta app; disclosure flags set automatically.
5. Content library: every render, script and approval stored (D1 + KV/R2) — the audit trail if a regulator or the brokerage ever asks.

**Done when:** one video goes from topic to scheduled post entirely inside the admin, with disclosures set, without touching the terminal.

### Phase 6 — Pilot (weeks 4–5)
1. Produce the three pilot videos; Narges approves each.
2. Publish with full disclosure; watch 7 days of comments and retention vs her real videos.
3. Fix whatever the pilot exposes (voice settings, gesture level, caption timing, Farsi font).

### Phase 7 — Scale (week 6 onward)
1. Cadence: 1 NAIGES video per week per platform + 1 per new listing + bilingual versions of her real videos; her real videos unchanged.
2. Monthly: re-train nothing unless she changes her look (hair, glasses) — then a new 3–5 min take for a new Look.
3. Quarterly: re-run the fidelity scorecard; review platform policy changes (both platforms changed AI rules twice in 2026).

---

## 4. Disclosure and compliance (non-negotiable, built into the pipeline)

- **YouTube:** tick "altered or synthetic content" at upload. YouTube's 2024 policy requires it for realistic AI likeness of a real person; 2026 reporting says it is now a mandatory checklist item in the upload flow with removal/partner-program penalties for repeat non-disclosure. Sources: [YouTube AI disclosure explainer](https://air.io/en/youtube-glossary/what-is-youtubes-ai-content-disclosure-policy), [May 2026 update](https://minimatters.com/youtube-ai-content-labeling-update-in-may-2026/), [2026 badges report](https://primetel.com.cy/youtube-adds-mandatory-disclosure-b-badges-for-ai-generated-and-altered-content-8705).
- **Instagram:** apply the per-post "AI info" label on every NAIGES post. Since 31 Aug 2026 Instagram limits reach of *profiles* featuring an AI-generated person that are not labelled "AI-generated profile"; the OIH account is a real person's account that uses AI in some posts, which the per-post label covers, but we re-check Instagram's current wording before the pilot and ask Meta support if ambiguous. Sources: [Instagram AI-generated profile rule](https://www.implicator.ai/instagram-will-cut-the-reach-of-ai-personas-that-skip-its-new-label/), [AI creator label test](https://www.tech2.com/ai/instagram-is-testing-new-ai-creator-label-for-better-clarity-on-profiles-and-content-text-ws-l-10075014.html).
- **On screen:** a small persistent badge "AI version of Narges" (EN) / «نسخه هوش مصنوعی نرگس» (FA) in the first 3 seconds and in the end card; one line in every description: "This video features an AI-generated likeness and voice of Narges Shahsavarani, created with her consent. Ottawa Ideal Homes, Royal LePage [brokerage legal name]."
- **Accuracy:** every property fact comes from MLS data or Narges's written notes; the script engine refuses to invent features, renovations or prices; AI-rendered rooms are never shown as real.
- **Her likeness never:** gives financial/legal/investment advice, endorses anything outside OIH, appears in political content, or is used by anyone other than OIH/NRGTech. Written in the consent.

---

## 5. Fidelity scorecard (used in Phases 2, 3, 6 and quarterly)

Rated 1–5 by Narges plus two people who know her, blind where possible (real clip vs NAIGES clip, same script):

| Dimension | Target |
|---|---|
| "That is her" (face, at a glance) | ≥ 4.5 |
| Lip-sync EN / FA | ≥ 4 / ≥ 4 |
| Voice: timbre, accent, energy | ≥ 4 in both languages |
| Mannerisms (hands, head, smile timing) | ≥ 3.5 |
| Script "sounds like me" | ≥ 4 |
| Farsi naturalness incl. her English loanwords | ≥ 4 |
| Anything uncanny? (free text) | none that she would not publish |

---

## 6. What I need from you (with where the guide is)

**Decisions**
1. Approve the approach: HeyGen twin + ElevenLabs voice first, re-voiced real videos as the quality route, Tier 2 only if needed.
2. Approve the admin "Video Studio" integration (vs. running it from the terminal).
3. Budget: roughly US$50–120/month for HeyGen + ElevenLabs at Creator-level plans plus usage, and a small GPU/VPS cost only if Tier 2 is needed. I will confirm exact plan prices at signup.
4. Confirm the three pilot topics (or give me yours).

**From Narges** (everything is in `RECORDING-GUIDE-FOR-NARGES.md` and `CONSENT-AND-DISCLOSURE.md`)
5. Signed consent.
6. Her YouTube channel URL and Instagram handle, and either permission to fetch her public videos or the original files (YouTube Studio downloads / Instagram data export — originals are better).
7. The 2-hour recording session (two avatar takes, live HeyGen consent, two voice sessions, optional template takes and one "record once" clip). I schedule the HeyGen consent link so it is valid on the day.
8. Her brokerage's answer on AI-likeness advertising and the exact brokerage legal name for the disclosure.
9. Thirty minutes to read and correct `PERSONA.md` once drafted.

**Accounts and access**
10. HeyGen and ElevenLabs accounts (I can create them under info@ottawaidealhomes.ca; she must do the consent steps herself, on camera / by voice).
11. Google Cloud OAuth for the YouTube Data API on her channel (I prepare the project; she clicks "Allow" once).
12. Instagram content-publishing permission added to the existing Meta app (I prepare; she approves in the Meta dialog).

**Nice to have**
13. Listing photographer's raw walkthrough/drone clips for 251 Tofino Private (b-roll for the pilot).
14. Any older videos she especially likes or dislikes as reference points ("more like this one").

---

## 7. Risks and what we do about them

| Risk | Mitigation |
|---|---|
| Farsi voice clone sounds off (PVC/v3 gap) | Three-way blind test in Phase 2; HeyGen voice or open-source clone as fallback |
| Farsi lip-sync weak on HeyGen | Tier 2 LatentSync pass for Farsi only |
| Training take rejected (cuts, movement, lighting, consent mismatch) | Same-day QC + retake rule in the guide; consent recorded in the same setup as the take |
| Platform reach penalty from AI labels | Disclosure done right from day one; her real videos remain the majority |
| Brokerage objects | Asked in Phase 0 before any money is spent |
| Viewer backlash / "fake" comments | Transparent badge, honest description, she replies personally to comments |
| Vendor changes terms or shuts an API | Everything (takes, audio, transcripts, persona) stored locally; Tier 2 open-source path documented |

---

## 8. Folder layout (to be created as the project runs)
```
OIH/NAIGES/
  PLAN.md                         this file
  RECORDING-GUIDE-FOR-NARGES.md   her instructions
  CONSENT-AND-DISCLOSURE.md       consent + disclosure wording + usage rules
  PERSONA.md                      her style guide (Phase 1 output, she corrects it)
  _library/                       her existing videos + transcripts + catalogue.csv
  _capture/2026-xx-xx/            studio session originals (avatar takes, voice, templates)
  _voice/                         cleaned samples, test renders, chosen settings
  _twin/                          HeyGen avatar IDs, test renders, scorecards
  _scripts/                       generated + approved scripts (also stored in D1)
  _renders/                       masters 9:16 and 16:9 per video
  _pipeline/                      ffmpeg templates, caption styles, fonts (Inter, Vazirmatn)
```
