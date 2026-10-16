# Video Studio — admin tab design (v1, 2026-10-15)

A new tab in ottawaidealhomes.ca/admin where a topic becomes a published NAIGES video, with Narges approving the script and the render. Built inside worker.js like the Meta Ads and HAIPA tabs: routes under `/api/admin/video-studio/*`, D1 tables, KV for small state, a new R2 bucket for renders, work driven by the existing 5-minute cron plus vendor webhooks.

## 1. Goals / non-goals

**Goals:** topic → script in her voice (EN or FA) → her approval → cloned-voice audio → HeyGen twin render with b-roll and captions → her approval → publish to YouTube and/or Instagram with the AI disclosure → audit trail and cost per video.

**Non-goals (v1):** editing timelines, music beds, multi-person scenes, live avatars, auto-publishing without approval, analytics beyond the publish result.

## 2. The flow (what Narges sees)

```
[Videos list] ─ New video ─▶ [1 Brief] ─▶ [2 Script] ─▶ [3 Voice] ─▶ [4 Render] ─▶ [5 Review] ─▶ [6 Publish]
   status chips              wizard      edit/approve   preview      progress     approve      schedule
```

1. **Brief.** Format (Reel 9:16 / YouTube 16:9 / both), language (EN / FA / both), kind: *Listing* (MLS number → facts pulled from SimplyRETS exactly as the listing page does), *Neighbourhood* (pick from the Resource Hub areas), *Q&A* (a viewer question), *Market update* (month + OREB numbers typed in), *Service / intro*, *Custom*. Look (A office / B rocking chair / C kitchen). A `[HUMAN MOMENT]` box: one real detail from her week. CTA (DM / book / website). Target length.
2. **Script.** Claude writes it with the persona system prompt + the brief's facts; shows the script, shot notes (where b-roll goes), the caption and description with the disclosure line, and a facts panel listing every claim with its source. Buttons: *Regenerate*, *Edit* (inline), *Approve script* (Narges only), *Request changes* (comment → regenerate).
3. **Voice.** ElevenLabs TTS of the approved script per language; inline audio player; model/stability from settings; *Re-voice* with a different setting; *Approve voice* (optional gate; defaults to auto-continue).
4. **Render.** HeyGen job created; progress by webhook/cron; typical 2–8 min. B-roll: for Listing videos the listing photos become narrated image scenes between avatar scenes (HeyGen `studio` type); for others a single avatar scene with a background from the Look.
5. **Review.** Video player (9:16 and 16:9 if both), captions check (FA rendered right-to-left), disclosure badge visible, *Approve video* / *Request changes* (goes back to Script or Render with a note). Approval stores who/when.
6. **Publish.** Title, description (disclosure first line prefilled), hashtags, thumbnail (frame picker or upload), schedule time, targets (YouTube / Instagram). *Schedule* or *Publish now*. Instagram: after the API publishes, the row shows a reminder "add the AI info label in the app" until she ticks it.

Statuses: `draft → script_review → script_approved → voicing → rendering → video_review → video_approved → scheduled → publishing → published` with `failed` and `cancelled` side exits. The sidebar badge counts videos waiting on Narges (script_review + video_review), same pattern as the inbox badge.

## 3. Data model (D1, `OIH_DB`)

```sql
CREATE TABLE IF NOT EXISTS naiges_videos (
  id TEXT PRIMARY KEY,                -- nv_<ulid>
  created_at TEXT, created_by TEXT, updated_at TEXT,
  status TEXT, kind TEXT, language TEXT, formats TEXT,   -- formats: json ["9:16","16:9"]
  look TEXT, brief_json TEXT,         -- the wizard answers + pulled facts (mls, area)
  script_id TEXT,                     -- current approved/active script
  title TEXT, description TEXT, hashtags TEXT, thumbnail_key TEXT,
  approved_script_by TEXT, approved_script_at TEXT,
  approved_video_by TEXT, approved_video_at TEXT,
  scheduled_for TEXT, published_json TEXT,  -- {youtube:{id,url,at}, instagram:{id,url,at,ai_label_done}}
  cost_cents INTEGER DEFAULT 0, error TEXT
);
CREATE TABLE IF NOT EXISTS naiges_scripts (
  id TEXT PRIMARY KEY, video_id TEXT, version INTEGER, language TEXT,
  body TEXT, shot_notes_json TEXT, facts_json TEXT, caption TEXT,
  model TEXT, prompt_version TEXT, created_at TEXT, created_by TEXT, note TEXT
);
CREATE TABLE IF NOT EXISTS naiges_jobs (
  id TEXT PRIMARY KEY, video_id TEXT, vendor TEXT, kind TEXT,     -- heygen:video | heygen:translate | eleven:tts | youtube:upload | ig:publish
  vendor_id TEXT, status TEXT, request_json TEXT, result_json TEXT,
  cost_cents INTEGER, created_at TEXT, updated_at TEXT, attempts INTEGER DEFAULT 0, next_poll_at TEXT
);
CREATE TABLE IF NOT EXISTS naiges_assets (
  id TEXT PRIMARY KEY, video_id TEXT, kind TEXT,  -- voice_mp3 | render_mp4 | srt | thumbnail | broll_image
  r2_key TEXT, bytes INTEGER, meta_json TEXT, created_at TEXT
);
CREATE TABLE IF NOT EXISTS naiges_events (     -- audit trail
  id INTEGER PRIMARY KEY AUTOINCREMENT, video_id TEXT, at TEXT, actor TEXT, event TEXT, detail_json TEXT
);
```

KV (`BLOG_KV`): `naiges:persona:system` (the system prompt, editable), `naiges:settings` (voice ids, models, looks → avatar ids, disclosure texts, defaults), `naiges:heygen:looks` (cache of look status). R2 (`VIDEO_R2`): `naiges/<video_id>/voice-<lang>.mp3`, `render-<ratio>.mp4`, `captions-<lang>.srt`, `thumb.jpg`, served via `/media/naiges/...` with Range support (needed by Instagram's fetcher).

## 4. Routes

```
GET  /api/admin/video-studio/videos?status=        list
POST /api/admin/video-studio/videos                create from brief → generates script v1
GET  /api/admin/video-studio/videos/:id            full record (scripts, jobs, assets, events)
POST /api/admin/video-studio/videos/:id/script     {action: regenerate|edit|approve|request_changes, body?, note?}
POST /api/admin/video-studio/videos/:id/voice      {action: generate|approve, settings?}
POST /api/admin/video-studio/videos/:id/render     {action: start|approve|request_changes}
POST /api/admin/video-studio/videos/:id/publish    {targets, scheduled_for?, title, description, hashtags}
POST /api/admin/video-studio/videos/:id/cancel
POST /api/admin/video-studio/translate             {source_video_url, output_language}  -- "record once" route
GET  /api/admin/video-studio/settings | POST …      persona prompt, voices, looks, disclosure, defaults
GET  /api/admin/video-studio/health                 vendor key checks, wallet/credit balances, webhook last-seen
POST /api/admin/youtube/oauth/start | GET …/callback
POST /api/heygen/webhook                            public, signature-verified
```

All admin routes sit behind the existing admin session guard; approve actions additionally require the signed-in user to be Narges (or a flag `can_approve_videos` on the admin user), so Roozbeh can draft but not approve.

## 5. Vendor calls

**Script (Claude).** `claude-sonnet-5-5` for drafts, `claude-opus-5-5` when the brief is a listing or market update (facts). Tools: `get_listing(mls)` (SimplyRETS, same normaliser as the listing page), `get_area(slug)` (Resource Hub facts), `disclosure(lang)`. Output JSON: `{script, shot_notes[], facts[{claim, source}], caption, title, description}`. Persona prompt = PERSONA.md section 8 + the phrase banks; versioned (`prompt_version`) so a change can be A/B'd.

**Voice (ElevenLabs).** `POST /v1/text-to-speech/{voice_id}` with `model_id` from settings per language, `output_format: mp3_44100_128`, `voice_settings` from the blind test. Farsi: pass `language_code: "fa"` where the model supports it. Store the mp3 in R2; its duration sets the expected render length.

**Render (HeyGen v3).**
- Upload the voice mp3: `POST /v3/assets` → `asset_id`.
- Simple video: `POST /v3/videos` `{type:"avatar", avatar_id:<look>, audio_asset_id, aspect_ratio, resolution:"1080p", background:{type:"image", asset_id:<look background or none>}, caption:{file_format:"srt", style:"default"}, callback_id, callback_url}`.
- Listing video with b-roll: `{type:"studio", scenes:[{type:"avatar_video", input:{avatar_id, audio…}}, {type:"image", source:{url:<listing photo>}, audio:<narrated segment>}, …], aspect_ratio, resolution, caption}` where the script's shot notes decide which sentence goes over which photo. The voice is generated per scene (one TTS call per segment) so scene audio lines up.
- Captions: HeyGen returns `subtitle_url` always; `style` burns them in. For FA we keep the SRT sidecar and, if HeyGen's burn-in mishandles RTL, burn ourselves in Phase 2.
- Completion: webhook `avatar_video.success` with `video_id`, or cron poll `GET /v3/videos/{id}` every tick for jobs older than 2 min; download the mp4 to R2.
- "Record once" route: `POST /v3/video-translations` `{video:{type:"url", url}, output_languages:["Persian"|"English"], mode:"precision", callback_url}`; check `GET /v3/video-translations/languages` once for the exact Persian label.

**Publish.**
- YouTube: resumable upload from R2 stream, `snippet` (title, description, tags), `status: {privacyStatus, publishAt, containsSyntheticMedia:true, selfDeclaredMadeForKids:false}`; thumbnail via `thumbnails.set`.
- Instagram: `POST /{ig}/media` `{media_type:"REELS", video_url:<public R2 url>, caption, share_to_feed:true}` → poll container → `POST /{ig}/media_publish`. Scheduling handled on our side (cron fires at `scheduled_for`).

## 6. Approval gate and compliance, enforced in code

- A render cannot start unless `approved_script_at` is set and the script hash matches the approved version.
- Publishing cannot start unless `approved_video_at` is set by an approver.
- Description always begins with the disclosure line from settings; the on-screen badge is a scene overlay image in the first 3 s (studio mode) and in the end card.
- Every claim in a Listing script must map to a fact in `facts_json`; the generator is told to refuse otherwise, and the UI shows a red "unsourced claim" marker if the facts panel has gaps.
- `naiges_events` records: created, script generated/edited/approved, voice generated, render started/finished, video approved, published, label-done, each with actor and timestamp.

## 7. Cron tick additions (5-minute cron, same handler as mail sync)

1. Poll `naiges_jobs` with `status in (queued, running)` and `next_poll_at <= now` (max 5 per tick to respect subrequest budget; webhooks usually arrive first).
2. Advance videos whose jobs finished (`voicing → rendering`, `rendering → video_review`).
3. Fire publishes whose `scheduled_for <= now` and status `scheduled`.
4. Nightly: refresh HeyGen look status + ElevenLabs/HeyGen balances into `naiges:settings.health`; alert via the existing health-check path if a key fails.

## 8. UI (same look as the other tabs; mobile layer applies)

- **Videos list:** table → cards on phone; columns: thumbnail, title, kind, language, format chips, status chip, waiting-on, scheduled/published date, cost. Filters by status. Badge count in the sidebar.
- **New video wizard:** one card per step, big radio tiles for format/language/kind/look, the Human Moment box with a placeholder ("e.g. Mary and I finally tried the pistachio latte"), MLS number lookup with the listing card preview.
- **Script screen:** left = script editor (textarea with RTL toggle for FA), right = facts panel + shot notes + caption/description; sticky bottom bar with Approve / Request changes; version switcher.
- **Review screen:** vertical player for 9:16 with phone frame, horizontal below it; captions toggle; approve bar.
- **Settings:** persona prompt editor (with "load from PERSONA.md" import), voices (ids, model per language, stability sliders, test button), looks (avatar ids, background image, consent status), disclosure texts EN/FA, YouTube connect, Instagram scope check, vendor health.

## 9. Cost per video (pilot estimate)

| Item | 60 s Reel | 4 min YouTube |
|---|---|---|
| Claude script | < US$0.05 | < US$0.10 |
| ElevenLabs TTS (~900 / ~3,600 chars) | within plan | within plan |
| HeyGen render (digital twin, API) | ≈ US$4–7 | ≈ US$16–29 |
| Storage/egress | cents | cents |

So the YouTube long form is the expensive one; the plan's weekly cadence (1 Reel + listing Reels + occasional long form) lands around US$60–120/month in API usage on top of the plans.

## 10. Build plan

| Step | Scope | Effort |
|---|---|---|
| 1 | D1 tables, R2 binding, `/media/naiges/` serving, settings KV, tab shell + list + wizard + script generation + approve | 2 days |
| 2 | ElevenLabs voice step, HeyGen simple render, webhook + cron polling, review screen | 2 days |
| 3 | YouTube OAuth + upload + scheduling; Instagram publish + AI-label reminder | 1.5 days |
| 4 | Listing b-roll (studio scenes), end card + badge overlay, FA caption check | 1.5 days |
| 5 | "Record once" translate route, health panel, cost tracking, smoke checks in `_checks/` | 1 day |

Dependencies: HeyGen + ElevenLabs keys (step 2), her twin trained + consented (step 2 test), YouTube OAuth client (step 3), Instagram scopes (step 3). Step 1 can start before any of them.

## 11. Open questions

1. Instagram "AI info" via API: unknown; v1 uses the in-app reminder. Re-check Meta's changelog at build time.
2. HeyGen burn-in of Farsi captions (RTL, Vazirmatn): test on the first FA render; fallback is our own burn-in in a Phase 2 assembly service.
3. Approver model: Narges-only, or Roozbeh too for non-listing videos? Default: Narges-only.
4. Keep HeyGen's auto voice clone as an emergency fallback if ElevenLabs is down? Default: yes, flagged in settings.
