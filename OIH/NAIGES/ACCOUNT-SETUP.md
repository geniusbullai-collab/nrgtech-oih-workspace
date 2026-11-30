# NAIGES — account and access setup
Prepared 2026-10-15. Order matters: do the rows in sequence. "R" = Roozbeh, "N" = Narges (must be her, on camera / by voice).

Plan facts below were checked on 2026-10-15 against vendor docs and third-party pricing pages; confirm the price on the signup page before paying.

## 0. One decision first: studio plan vs API

| | HeyGen web plan (Creator) | HeyGen API (pay-as-you-go) |
|---|---|---|
| Who uses it | Narges / Roozbeh in the browser | the admin Video Studio |
| Cost | about US$29/mo (US$24 annual), 600 credits ≈ 30 min of premium avatar video | separate wallet, start with US$5; digital-twin rendering quoted between US$4 and US$7.20 per minute depending on engine |
| Digital twin | 1 custom twin included | twins created via API live in the same workspace |
| Needed for | manual experiments, the "record once → translate" trick in the UI, Narges previewing her twin | everything automated |

**Recommendation:** start with **Creator plan + API wallet (US$20)** on the same workspace. Creator gives the twin, the studio for manual tests and video translation; the API wallet is what the pipeline bills to. Sources: [HeyGen pricing 2026](https://www.arcade.software/post/heygen-pricing), [API pay-as-you-go](https://diyai.io/ai-tools/video-generation/heygen-pricing/), [credit math](https://pexo.ai/blog/heygen-pricing-7649).

ElevenLabs: **Creator plan, US$22/mo** (US$11 first month on some offers). It is the lowest tier that includes Professional Voice Cloning; roughly 121,000 credits ≈ characters per month, which is about 2–3 hours of generated speech, far more than we need. Source: [ElevenLabs plans 2026](https://www.gradually.ai/en/elevenlabs-pricing/), [Creator plan](https://mrktcorrect.com/blog/elevenlabs-creator-plan).

Monthly run cost at pilot volume (4 videos/week, ~1.5 min each): HeyGen ≈ US$30 + API ≈ US$25–45; ElevenLabs US$22; total ≈ **US$80–100/month**.

## 1. HeyGen (R creates, N consents)

1. **R:** sign up at heygen.com with `info@ottawaidealhomes.ca` (the OIH mailbox, not a personal one). Workspace name "Ottawa Ideal Homes". Choose Creator (monthly first; switch to annual after the pilot).
2. **R:** Settings → API → create an API key named `oih-video-studio`. Copy it once.
3. **R:** add it to the Worker as secret `HEYGEN_API_KEY` using the single-secret API (see memory note "Worker deploy safety": never redeploy with the full bindings list).
4. **R:** Settings → API → Webhooks → add endpoint `https://ottawaidealhomes.ca/api/heygen/webhook`, events `avatar_video.success`, `avatar_video.fail`, `instant_avatar.success`, `instant_avatar.fail`, `video_translate.success`, `video_translate.fail`. Save the signing secret as `HEYGEN_WEBHOOK_SECRET`.
5. **R:** API wallet: Billing → API → add US$20.
6. **Twin creation (after the recording session):**
   - `POST /v3/assets` with her Look A take (mp4, 15–600 s, long edge 640–4096 px, ≤200 MB direct upload; one person, facing camera, clear speech, no music).
   - `POST /v3/avatars` `{type:"digital_twin", name:"Narges — Look A office", file:{type:"asset_id", asset_id}}` → keep `avatar_item.id` (render id), `avatar_group.id`, `avatar_item.default_voice_id`.
   - Look B: same call with `avatar_group_id` set, so both looks share one consent.
   - Poll `GET /v3/avatars/looks/{id}` until status leaves `processing` (minutes), or wait for the webhook.
   - `POST /v3/avatars/{group_id}/consent` → returns a **URL valid 24 h, one submission**. Send it to Narges the moment her takes are uploaded.
7. **N:** open the consent link on her phone in the same room and light as the take, read the sentence shown, submit. If it fails identity match, re-record in the exact training setup. Source: [HeyGen consent](https://help.heygen.com/en/articles/12092609-recording-your-consent-video), [API consent](https://developers.heygen.com/reference/create-avatar-consent.md), [Video to avatar](https://developers.heygen.com/docs/avatar-from-video.md).
8. **R:** first render test: `POST /v3/videos` `{type:"avatar", avatar_id, script:"…", voice_id:<ElevenLabs-imported or HeyGen voice>, aspect_ratio:"9:16", resolution:"1080p", caption:{file_format:"srt", style:"default"}, callback_id}`. Source: [Create video](https://developers.heygen.com/reference/create-video.md).

Note: HeyGen clones a voice from the training footage automatically (`default_voice_id`). Keep it as a fallback; ElevenLabs is the primary voice.

## 2. ElevenLabs (R creates, N verifies)

1. **R:** sign up at elevenlabs.io with `info@ottawaidealhomes.ca`, Creator plan.
2. **R:** Voices → Add voice → Professional Voice Clone → name "Narges". Upload the cleaned session audio (both languages into **one** PVC first; the multilingual models handle both. If Farsi quality disappoints in the blind test, train a second PVC "Narges FA" from the Farsi files only).
3. **N:** complete the voice verification (she reads a short on-screen sentence into the microphone). Training takes a few hours; ElevenLabs emails when ready.
4. **R:** Settings → API Keys → create `oih-video-studio` with scopes: Text to Speech, Voices (read), Speech History (read). Save as secret `ELEVENLABS_API_KEY`; save the voice id as `ELEVENLABS_VOICE_ID` (and `ELEVENLABS_VOICE_ID_FA` if a second clone exists).
5. **R:** Phase 2 blind test: same three paragraphs rendered with `eleven_multilingual_v2` PVC, `eleven_v3` PVC, `eleven_v3` instant clone. Narges picks. Record the winner as `ELEVENLABS_MODEL_EN` / `ELEVENLABS_MODEL_FA` in the Video Studio settings.
6. **Optional, for manual use in HeyGen's studio:** HeyGen → Voices → Integrate 3rd Party Voice → ElevenLabs → paste the API key → import "Narges". The pipeline does not need this: it generates audio itself and sends `audio_asset_id` to HeyGen. Source: [HeyGen third-party voices](https://help.heygen.com/en/articles/8310663-how-to-integrate-elevenlabs-other-third-party-voices).

## 3. YouTube Data API (R prepares, N clicks Allow)

1. **R:** in the existing Google Cloud project used for Google Ads / Business Profile, enable **YouTube Data API v3**.
2. **R:** OAuth client (Web) with redirect `https://ottawaidealhomes.ca/api/admin/youtube/oauth/callback`; scopes `youtube.upload`, `youtube` (for thumbnails/playlists), `youtube.readonly`. Add Narges's Google account as a test user if the app is unverified (fine for a single channel).
3. **N:** signed into the Google account that owns the Ottawa Ideal Homes channel (@ottawaidealhomes), opens the admin → Video Studio → Settings → "Connect YouTube" and clicks Allow once. The refresh token is stored as `YOUTUBE_REFRESH_TOKEN` (client id/secret as `YOUTUBE_CLIENT_ID` / `YOUTUBE_CLIENT_SECRET`).
4. Quota: 10,000 units/day; one upload ≈ 1,600 units, so 6 uploads/day max. Enough.
5. Disclosure: uploads set `status.containsSyntheticMedia = true` (the Data API field behind YouTube's "altered or synthetic content" checkbox) and `status.selfDeclaredMadeForKids = false`.

## 4. Instagram publishing (R prepares, N approves in Meta)

1. The admin already has a Meta app with a system-user token (`META_SYSTEM_USER_TOKEN`), the Page id and the Instagram business account id. **R:** in Business Manager → System Users → the OIH system user → Assign assets: the Instagram account; then generate a new token adding `instagram_basic`, `instagram_content_publish`, `pages_read_engagement`. Replace `META_SYSTEM_USER_TOKEN`.
2. Verify with `GET /{ig-user-id}?fields=username,media_count` and `GET /{ig-user-id}/media?limit=3` — this also unlocks pulling her older reels for the persona.
3. Publishing a Reel = two calls: `POST /{ig-user-id}/media` `{media_type:"REELS", video_url, caption, share_to_feed:true}` → poll container `status_code` until FINISHED → `POST /{ig-user-id}/media_publish`. `video_url` must be a public HTTPS MP4 (our render store, section 6).
4. **AI label:** Meta's API has no documented parameter for the "AI info" label. Until it does, the pipeline posts the Reel and the checklist tells Narges to open it in the app and add the label (Instagram also auto-labels detected AI media). Alternative for the pilot: the pipeline prepares the file + caption and she posts from the app with the label on.

## 5. Claude (already in place)

`ANTHROPIC_API_KEY` exists in the Worker. The script engine uses the same key with the persona system prompt stored in KV (`naiges:persona:system`, editable in the Video Studio settings).

## 6. Render storage

KV values are capped at 25 MB; a 90 s 1080p Reel can exceed that. Add an **R2 bucket** `oih-video` bound as `VIDEO_R2`, served through the existing `/media/` route with Range support. Cost at pilot volume is cents.

## 7. Secrets checklist (add one at a time with the single-secret API)

| Secret | From |
|---|---|
| `HEYGEN_API_KEY` | HeyGen → Settings → API |
| `HEYGEN_WEBHOOK_SECRET` | HeyGen → Webhooks |
| `ELEVENLABS_API_KEY` | ElevenLabs → API Keys |
| `ELEVENLABS_VOICE_ID` (+ `_FA`) | ElevenLabs → Voices |
| `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET` | Google Cloud OAuth client |
| `YOUTUBE_REFRESH_TOKEN` | stored by the Connect flow |
| `META_SYSTEM_USER_TOKEN` (replaced) | Business Manager, with Instagram scopes |
| `NAIGES_WEBHOOK_SALT` | random, signs our own callback ids |

## 8. Timeline with owners

| When | Who | What |
|---|---|---|
| Now | R | HeyGen + ElevenLabs accounts, API keys as secrets, webhook endpoint, R2 bucket |
| Now | R | Google Cloud: enable YouTube API, OAuth client |
| Now | R | Business Manager: Instagram scopes on the system user |
| Recording day | N | takes + HeyGen consent link (we create the twin while she is still set up) + voice sessions |
| +1 day | R | ElevenLabs PVC upload; N verifies by voice |
| +3 days | R + N | voice blind test, first twin renders, scorecard |
| +1 week | N | "Connect YouTube" click; Instagram scope approval in Meta if prompted |
