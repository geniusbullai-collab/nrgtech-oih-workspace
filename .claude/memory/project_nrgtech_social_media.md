---
name: project-nrgtech-social-media
description: "NRGTech social media chat — profile icon + LinkedIn cover built 2026-09-21 in NRGTech-Social-Media/ (build.py, headless Chrome)"
metadata: 
  node_type: memory
  type: project
  originSessionId: fe9a5094-ce5a-432a-a21b-1e2d8cf0ac93
  modified: 2026-11-03T18:48:23.181Z
---

A dedicated chat handles NRGTech's social media accounts (Instagram, Facebook, LinkedIn).

2026-09-21: built in `NRGTech-Social-Media/` (regenerate with `python3 _source/build.py`, headless Chrome screenshots, same mesh icon/wordmark/Inter as [[project-nrgtech-trade-show-print]] and [[project-brand-kit]]):
- `NRGTech-profile-dark-1080.png` (primary: mesh icon centered on a black background with a teal/indigo glow, safe for circle crops) + a `-light-` alternate
- `NRGTech-LinkedIn-company-cover-1128x191@2x.png` (company page) + `NRGTech-LinkedIn-personal-banner-1584x396@2x.png`
- Cover copy: "Real Estate's Digital Foundation" / Website · CRM · MLS/DDF · Marketing · AI / nrgtech.ca. Left side is kept empty because LinkedIn's logo overlaps it.

**How to apply:** For future social assets, extend build.py so they stay on-brand. The user hasn't confirmed the images are uploaded yet.

**2026-09-21 (later, from the NRGTech General chat): accounts + launch kit.** Instagram `@nrgtech.ca`, LinkedIn company `/company/nrgtechca/`, Facebook page `facebook.com/people/NRGtech/61550880715941/` (tracking params stripped) are linked as icon buttons under "Follow Us" in the site footer (`FOOTER_HTML`, deployed, verified desktop + 375px). Same folder now also has `NRGTech-Social-Copy.md` (FB intro/short/About, IG name + bio, per-post FB/IG captions, alt text, hashtags, LinkedIn post text), `Facebook-Instagram-Posts/` (5 PNGs 1080x1350: meet NRGTech, after the lead, one team hub, built for a real practice first, start here) and `LinkedIn-Post/` (1200x1200). Rebuild with `python3 _source/build_posts.py [fb|li]` and `_source/build_copy.py` (reuses the print kit's `hub_svg` via `_source/print_helpers.py`). Rules applied: no pricing, no invented stats/testimonials, one CTA per post (nrgtech.ca/nrg-ai; IG says "link in bio"), no #REALTOR/#MLS hashtags. Open: user hasn't posted or confirmed copy; no Facebook cover (820x312) or story set yet.

**2026-09-22: recurring post routines.** Two local scheduled tasks: `nrgtech-ig-fb-posts` (Mon + Thu 7:00, 1080×1350 image + IG/FB captions) and `nrgtech-linkedin-post` (Wed ~7:00, 1200×1200 + post text). Each writes to `Weekly-Posts/<date>-<channel>-<slug>/` and draws on `Weekly-Posts/PLAYBOOK.md` (rules, verified-claims list, 30-topic bank, post log that guarantees no repeated message). They only produce files; the user posts manually. They run only while the Claude app is open. To change rules/topics, edit PLAYBOOK.md, not the task prompts.

**2026-10-22: Instagram Reel cover for the booth video.** `NRGTech-Social-Media/Reel-Covers/` — `NRGTech-reel-cover-1080x1920.png` (the upload) + `NRGTech-reel-cover-grid-crop-1080x1080.png` (preview of the profile-grid centre crop, not for upload) + README. Rebuild `python3 _source/build_reel_cover.py` (EVENT/BOOTH constants; headline in page_html — keep it to 2 short lines or it dies at thumbnail size). **Light theme reused from [[project-show-draw]]'s booth monitor slide** (bg #f6f7f9, teal ink #1f7d90, indigo #6b79d6, label-free hub mark), not the usual dark social look. Layout rules worth keeping for any future reel cover: all key content inside the middle 1080×1080 (the grid crops to it), wordmark above that square, footer ≥250px off the bottom so Instagram's caption/action overlay doesn't cover it.


## 2026-11-03: posts follow the NEW site (user instruction)
User (mid-run of the LinkedIn task): check the new website, NRG AI, the solutions and the new pricing model, and modify the posts from now on accordingly. Done: `Weekly-Posts/PLAYBOOK.md` rewritten (light theme tokens, NRG Agent = product IN DEVELOPMENT / waitlist, 11 Digital Foundation solutions, public price list verified 2026-11-03, new CTA rule per post type, new topic bank), and both scheduled-task prompts (`~/.claude/scheduled-tasks/nrgtech-linkedin-post`, `nrgtech-ig-fb-posts`) updated: light theme, prices allowed as listed, NRG Agent framing. First post under the new rules = LinkedIn 2026-11-04 "Meet NRG Agent" (phone chat-card, `Weekly-Posts/2026-11-04-linkedin-meet-nrg-agent/`, its `build.py` holds the reusable `LIGHT` CSS override for `_source/build_posts.py`, whose defaults are still dark).
**How to apply:** every future NRGTech post is light-themed, may quote prices exactly from nrgtech.ca/pricing, never says NRG Agent is live, uses "for as long as they stay subscribed" for founding pricing. The user repeated the instruction on 2026-11-03 during the IG/FB run: each run should also re-check the LIVE pages (curl with a browser UA works; strip tags) rather than trust the playbook alone. First IG/FB post under the new rules = 2026-11-03 "Every message is a draft. You approve it with one tap." (`Weekly-Posts/2026-11-03-igfb-draft-you-approve/`, claims matched to /nrg-agent "03 Approve and go" + FAQ). Orphan folder `Weekly-Posts/2026-10-21-linkedin-not-ready-yet/` (dark, PNG only, never logged/posted) is superseded.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRGTech._

**2026-12-07 (Roozbeh): LinkedIn task redesigned to video + image every Wednesday.** The scheduled task `nrgtech-linkedin-post` (still Wed 07:00) now produces a 1080×1080 narrated MP4 (Kokoro af_heart, word captions) + the 1200×1200 PNG + post.md, runs a "Fresh-features check" first (status_nrg_agent.md, fact-sheet addenda, live /nrg-agent /teams-and-brokerages /pricing) and prefers the newest live NRG Agent feature as the topic, then commits + pushes its folder. New reusable kit `NRGTech-Social-Media/_source/video_kit.py` (imports render_videos.py helpers/voice; scene types statement/pills, cards, flow diagram, end card; `--sheet` contact sheet into NRG_TMP). This week ran on Monday 2026-12-07 as the exception: "NRG Agent Team + Brokerage are live / No reply in 15 minutes? It moves." in `Weekly-Posts/2026-12-07-linkedin-team-lead-routing/` (43 s video + routing-diagram image). PLAYBOOK updated: Team/Brokerage live claims, Today v2, Gmail "coming soon", new topics 38–44, rule never to use `_checks/preview/` screenshots (seeded sample data). The IG/FB task prompt was NOT changed (still image-only; it reads the same playbook, so it gets the new claims).
**How to apply:** change rules in PLAYBOOK.md, not in the prompts; reuse video_kit for any square social video.
