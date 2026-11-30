# ElevenLabs vs HeyGen voice: do we still need ElevenLabs? (draft)

From: AI Model, for Rome. Written 2026-11-24 to answer Narges's question of 2026-11-23. Status: draft. Nothing was rendered, no plan was changed, and no admin login was used. Free read-only HeyGen API reads went through the existing hash-gated trigger.

Tags used below: **[measured]** = read from code, files or the live API; **[vendor]** = vendor page or doc, with the date read; **[inferred]** = my estimate.

## Short answer for Narges

ElevenLabs is the voice of every NAIGES video: it turns the approved script into her voice, in English and in Farsi. HeyGen then only moves her face and lips to that audio. HeyGen did make a copy of her voice by itself, but only from the 40 seconds of each look clip. It has never been used, and HeyGen does not document that its copied voices speak Persian. Keep ElevenLabs for now. A 4-clip blind test (about US$6 of HeyGen credit) would tell us whether HeyGen's own voice is good enough in Farsi to drop it.

## 1. What each service does in our pipeline (from worker.js)

| Fact | Where | Tag |
|---|---|---|
| Voice step = ElevenLabs text-to-speech, `POST /v1/text-to-speech/{voice_id}`, mp3 44.1 kHz 192 kb/s (or 24 kHz PCM → WAV when tone correction is on) | `vsElevenTts` lines 4047–4075 (fetch at 4062) | measured |
| Models offered: `eleven_v4`, `eleven_v4_turbo`, `eleven_v3`, `eleven_multilingual_v2` (labelled "English only") | `VS_TTS_MODELS` line 3823 | measured |
| Defaults: EN and FA both `eleven_v4`; stability 0.5, similarity 0.8, style 0.15, speed 1.0 | `VS_TTS_DEFAULTS` line 3824 | measured |
| Narges's live picks: EN = B (PVC `0Qq22j9VLRyaBkZ7dz0o` + v4), FA = F (instant clone `1wVRVBh12swHb7somt8r` + v4); tone correction off | memory 2026-10-26; settings live in KV `naiges:settings` (not re-read) | from memory |
| Voice ids: per-language override in Settings, else the secrets `ELEVENLABS_VOICE_ID_EN` / `_FA` | `vsVoiceIdFor` lines 3849–3852; UI fields lines 30363–30364 | measured |
| Farsi: `language_code: "fa"` on every model except multilingual_v2 (which has no Persian); optional name respelling/splice modes stay dormant | lines 4050, 4057 | measured |
| Render = HeyGen `POST /v3/videos`, `type: "avatar"`, `avatar_id` = one of 7 looks, **`audio_url` = our ElevenLabs file**, engine `avatar_v`, captions srt | `vsStartRender` lines 4563–4625 (body at 4616); looks `VS_HEYGEN_DEFAULTS` 4412–4428 | measured |
| Timeline (b-roll) renders call ElevenLabs again **per segment** at render time | `vsSynthesizeSegment` 4550–4556, used at 4594, scenes 4602–4604 | measured |
| The docs say `audio_asset_id`, but the code uses `audio_url` (a public /media/ link) | ACCOUNT-SETUP §1.8 / VIDEO-STUDIO-DESIGN line 90 vs code line 4616 | measured |
| HeyGen's own voice (`default_voice_id`) is **not used anywhere**. No fallback flag exists and there is no "HeyGen voice vs ElevenLabs voice" choice in the UI. The design proposed one as an open question (VIDEO-STUDIO-DESIGN line 152, "default: yes, flagged in settings"), but it was never built. | grep of worker.js: no `voice_id`/`default_voice` outside the docs blob on line 3251 | measured |
| HeyGen's auto-clones do exist: every look has its own. Examples: EP → `d3e6c620…` (made from 40 s of a **Farsi** take, labelled "English"); C → `a0a7f493…` (English take); A → `48dc4a62…`; B → `db3a2482…`; D → `377e64a7…` | live `GET /v3/avatars/looks/{id}` and `GET /v3/voices/{id}`, 2026-11-24 | measured |

**If the ElevenLabs key disappears:**
- `vsTtsConfigured` (line 3854) turns false, and Generate voice throws "ElevenLabs is not configured" (line 4048).
- A render needs an approved voice take (line 4566), so no new video can be made at all.
- Timeline renders fail even for videos that are already voiced, because they synthesise per segment.
- The voice test and the probe (line 4315) fail too.
- Only takes that were voiced and approved earlier can still render in simple mode, because their audio already sits in our KV.

**Small risk spotted:** if `naiges:settings.tts` were ever wiped, the code defaults would bring back tone correction "L" (line 3824) and the Farsi "splice" mode (line 4050), which Narges rejected on 2026-10-27. I suggest Tech aligns the code defaults with the live picks. It is not urgent.

## 2. Existing samples (inventory)

| What | Where | Note |
|---|---|---|
| ElevenLabs blind-test clips on the current clones: B/C (EN), D/E/F/G (FA), M/N production chain | `OIH/NAIGES/_twin/voicetest/v3/` | 192 kb/s mp3, 22–31 s; B-en 22.5 s, F-fa 27.8 s |
| First-generation clips A–H (old clones) + Whisper back-transcription | `_twin/voicetest/*.mp3`, `scores.txt` | Whisper match: EN 0.97–1.00, FA 0.70–0.75. The FA scores reflect Whisper's Persian accuracy as much as the voice, so they are not a quality score |
| Farsi name tests FT/FN/FS/FX | `_twin/voicetest/fa-names/` | the history behind the "Latin names" decision |
| Renders: Kanata v2 EN 68.8 s on EP; A/B compare R1–R7; 7 look tests | `_twin/renders/` | every one uses **ElevenLabs** audio |
| `_capture/_test/voice`, `voice2` | do not exist | `_test` holds only take videos |
| **Any HeyGen native-voice sample** | **none exist** | the gap the protocol fills |

Nothing new was listened to for this draft. The judgement below rests on Narges's earlier picks and on the vendors' documentation.

## 3. Comparison

| | ElevenLabs (what we run) | HeyGen's own clone |
|---|---|---|
| Our clone, English | Professional clone, about 20 min of lapel audio (2026-10-21), on eleven_v4; Narges approved it (pick B) | auto-clone from 40 s of one look clip; never heard by Narges |
| Our clone, Farsi | Instant clone, about 21 min of lapel audio, eleven_v4 + `language_code fa`; Narges approved it (pick F) | auto-clone from 40 s of a Farsi take, but tagged "English"; Persian output not tested |
| Persian documented? | Yes. v3, v4 and v4 Turbo list "Persian (fa)"; multilingual_v2 does not [vendor: elevenlabs.io/docs/overview/models, read 2026-11-23] | Persian (Iran) is in the 77 languages for HeyGen's built-in voices. For cloned voices the doc says "same languages" but gives no list. **Persian clones not confirmed** [vendor: help.heygen.com article 11391932 and developers.heygen.com/docs/voices/heygen-voice-instant-clone, read 2026-11-24] |
| Persian professional clone possible | Yes. PVC now trains in every v4 language, Persian included [vendor: ElevenLabs PVC guide, read 2026-11-23]. That is an upgrade path for the Farsi voice, which is an instant clone today | HeyGen "Professional Voice Clone" only on Pro (from US$49) [vendor: heygen.com/pricing, read 2026-11-23] |
| Engine | ElevenLabs' own | HeyGen's in-house "HeyGen Voice" model; one blog claims ElevenLabs runs underneath, but this is not verified [vendor docs; third-party, 2026-11-23] |
| Quality reports | Artificial Analysis leaderboard (Oct 2026, via a third party): Eleven v4 Turbo #3 | Same source: HeyGen Voice #1. HeyGen's own blind test claims a 41.7 % vs 23.0 % win over ElevenLabs v4 (vendor, promotional). **No Persian test found anywhere** |
| Voice-only audio (Reel voice-over, voice notes, a phone agent later) | Native: it is the product | API `POST /v3/voices/speech` and an MP3 export in the web app exist (search snippets only). The price is **not verified** (one snippet says US$0.12/min) |
| Used inside a render | We send its file as `audio_url` | `voice_id` + `script` in the same call. Whether HeyGen charges the same credits as for uploaded audio is **not stated** anywhere |
| Control | stability, similarity, style, speed, seed, `language_code`, pronunciation workarounds | fewer published knobs (pause support yes); no seed |
| Lock-in | voice portable to any avatar or video vendor | the voice lives inside HeyGen; switching avatar vendor means re-cloning |

## 4. Cost

Vendor list prices:

| Item | Price | Source, date read |
|---|---|---|
| ElevenLabs Starter | US$6/mo (US$60/yr), 30k credits, instant clones only | elevenlabs.io/pricing, 2026-11-23 |
| ElevenLabs Creator | **US$22/mo** (US$220/yr), 121k credits, first tier with a professional clone | same |
| ElevenLabs Pro | US$99/mo, 600k credits | same |
| ElevenLabs Black Friday | annual Creator **US$99 for the first year**, ends 1 Dec | same (verify on the page before buying) |
| HeyGen Creator | US$29/mo (US$24/mo annual), 600 credits | heygen.com/pricing, 2026-11-23 |
| HeyGen Pro | from US$49/mo, 1,000+ credits, 1 professional voice clone | same |
| HeyGen Business | US$149/mo + US$20/seat | same |
| HeyGen credits per minute | Avatar V 48, Avatar IV video look 31, Avatar 6 Turbo 20 | help.heygen.com article 15126059, 2026-11-24 |
| HeyGen API (what Video Studio bills to) | pay-as-you-go wallet; our measured rate is **≈ US$7.1/min on avatar_v** (US$3.00 for 25 s; about US$9.75 for 82 s; US$0.66 per 5–7 s test) | our renders 2026-10-20 / 10-26 [measured] |

What we actually pay (confirm in each billing page; there is no `naiges:settings.health` record, because the nightly health job in the design was never built):

| Account | What I can show | Tag |
|---|---|---|
| ElevenLabs | Creator was chosen in ACCOUNT-SETUP and created 2026-10-19 → **US$22/mo**. Tier: confirm in the billing page | inferred |
| HeyGen web plan | plan credits remaining **266** (live API, 2026-11-24), so a paid web plan is active; Creator per setup → **US$29/mo**. Confirm in the billing page | measured + inferred |
| HeyGen API wallet | **US$8.05** left, auto-reload off (live API, 2026-11-24) | measured |

What changes if ElevenLabs is dropped:

| Scenario | Monthly effect |
|---|---|
| Drop ElevenLabs Creator | **saves US$22/mo (US$264/yr)** |
| Keep it, but take the annual Black Friday Creator | US$99 for year one ≈ US$8.25/mo, saving US$165 against monthly. Decide before 1 Dec |
| Keep it on Starter (US$6) | saves US$16/mo, but English would have to move to an instant clone (a new blind test) and 30k credits is tight for about 16 videos/month (v4 credit multiplier not published) [inferred] |
| Video renders after the switch | about the same per-minute cost, if HeyGen charges its own voice like uploaded audio (not stated) [inferred] |
| Voice-only clips that would then need an avatar render (worst case, no audio-only API) | ≈ US$7.1 per minute. **Break-even ≈ 3 minutes of voice-only audio a month**; above that, dropping ElevenLabs costs more than it saves [inferred] |
| Voice-only through HeyGen's speech API | unverified price (one snippet says US$0.12/min); test before relying on it |

Today the pipeline makes no voice-only output, so the delta now is US$0. The question is what we plan next: Reel voice-overs over listing photos, voice notes, or a phone voice for NRG Agent/HAI later.

## 5. Recommendation

**Keep ElevenLabs for now. Drop it only if both of these hold:**
1. HeyGen's own clone matches or beats ElevenLabs **in Farsi** in Narges's blind test.
2. We commit to no voice-only use (Reel voice-overs, voice notes, phone voice) for the next six months.

If we keep it, take the annual Creator offer before 1 Dec if the page still shows it. Either way, ask Tech to add a "HeyGen voice" option per language to Video Studio as a fallback. It is small: send `script` + the look's `default_voice_id` instead of `audio_url`. It also removes the single point of failure, and the design asked for it.

Deciding criteria, in order:
1. Persian quality, judged by her ear, not by Whisper.
2. Voice-only use cases.
3. Fallback: we have none today.
4. Lock-in: an ElevenLabs voice works with any avatar vendor.
5. US$22/mo.

**What Narges should listen for:**
- Does it sound like her (timbre, pitch)?
- Native Farsi accent and vowel length, or an English speaker reading Persian?
- How it handles the English words inside Farsi.
- Natural pauses and her "در واقع" rhythm.
- Metallic or room artefacts.
- Would she accept this voice on 50 videos?

## 6. Blind test

Protocol: `OIH/NAIGES/_voice-test/PROTOCOL.md`.
- 2 HeyGen native-voice renders (EN + FA, same look EP, avatar_v), compared with the existing ElevenLabs B and F clips.
- The clips are level-matched, labelled V1–V4 and placed in the admin's existing Voice test section.
- **Cost ≈ US$6.30 of HeyGen API wallet.** The wallet holds US$8.05, so top up US$20 first.
- Optional matched ElevenLabs renders cost +US$6.30.
- Samples go in `OIH/NAIGES/_voice-test/2026-11-xx/`.

## 7. Side item: JSON-LD for Narges on ottawaidealhomes.ca (content check for Rome's spec)

Use one `@graph` with three nodes, each with a stable `@id`. Reuse the same ids on every page and keep one copy per page:

- **Person** `@id https://ottawaidealhomes.ca/#narges`
  - `name` "Narges Shahsavarani"
  - `jobTitle`: her registered title exactly as on the RECO register / brokerage profile (likely "Sales Representative"; confirm, do not guess)
  - `url` https://ottawaidealhomes.ca/narges
  - `telephone` "+1-613-263-4943"
  - `knowsLanguage` ["en", "fa"]. These are BCP 47 codes. Use "fa", not "fa-IR" or "per", unless you also want the name form `{"@type":"Language","name":"Persian","alternateName":"fa"}`
  - `worksFor` → the brokerage `@id`
  - `image` → 2–3 absolute URLs on ottawaidealhomes.ca/media/: a 1:1 crop at least 1200 px and a 16:9 (optionally 4:3) crop of the **real** 2026-10 brand-shoot portrait. Never a NAIGES/HeyGen frame
  - `sameAs`: only profiles she controls that resolve today: https://www.instagram.com/ottawaidealhomes/, https://www.youtube.com/@ottawaidealhomes, her Royal LePage agent profile URL, LinkedIn if it exists. Ops verifies each
  - ~~`award` "Royal LePage Red Diamond Award 2024", only if Narges confirms the exact wording~~ Superseded 2026-11-25: the Red Diamond was a team award and is never claimed; the schema uses "Sales Achievement Award, Royal LePage (2022)" (see `OIH/Marketing/AI-Visibility/final-facts.md`).
- **RealEstateAgent** (a LocalBusiness subtype) `@id https://ottawaidealhomes.ca/#business`
  - `name` "Ottawa Ideal Homes", `url`, `logo`, `image`, `telephone`
  - `founder` / `employee` → Person `@id`
  - `parentOrganization` → brokerage `@id`
  - `areaServed`: an array of `{"@type":"City","name":"Ottawa"}` plus the Community Hub areas actually covered (Kanata, Orléans, Barrhaven, Nepean, …)
  - `address` = the brokerage office
- **Organization** (or RealEstateAgent) `@id https://ottawaidealhomes.ca/#brokerage`
  - `name` "Royal LePage Team Realty"
  - `address` PostalAddress {streetAddress "1723 Carling Avenue", addressLocality "Ottawa", addressRegion "ON", postalCode "K2A 1C8", addressCountry "CA"}
  - `url` = the brokerage site

Pitfalls:
- Do not type the Person as RealEstateAgent. That type is a business or place, not a human.
- Put the office address on the business and brokerage nodes, not on the Person (on a Person, `address` reads as a home address).
- **No `aggregateRating`/`review`.** Google treats ratings a business marks up about itself as self-serving and ignores or penalises them. The /testimonials Google reviews come from the Places API and must not be copied into markup.
- One `@id` per entity across the site; no second, conflicting Person block in the /narges page template.
- Name, address and phone must match the Google Business Profile exactly.
- REALTOR® only with ® and in capitals, per CREA, if used at all.
- Validate with Google's Rich Results Test and validator.schema.org before deploy.

## Sources (read dates)

elevenlabs.io/pricing (2026-11-23); elevenlabs.io/docs/overview/models (2026-11-23); ElevenLabs PVC guide elevenlabs.io/docs/product-guides/voices/voice-cloning/professional-voice-cloning (2026-11-23); heygen.com/pricing (2026-11-23); help.heygen.com/en/articles/15126059 credits (2026-11-24); help.heygen.com/en/articles/11391932 voice languages (2026-11-24); developers.heygen.com/docs/voices/heygen-voice-instant-clone (2026-11-24); developers.heygen.com/reference/generate-speech and heygen.com/blog/generate-audio-only-in-heygen (search snippets, 2026-11-23); HeyGen research pages and orcarouter.ai/blog/heygen-voice-vs-elevenlabs (search snippets, 2026-11-23); techcrunch.com 2026-09-28 (v4 launch, snippet). Rows marked "snippet" were seen only in search results.
