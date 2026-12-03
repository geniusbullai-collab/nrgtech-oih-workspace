# Digest — "General" chat (NRGTech group), chunk 9 of 9 (FINAL)

Source: `general-part09.md` (~66k chars, 1,357 lines). Chat ID in the transcript: `5fbf881a-4a0b-4b8f-9044-9f0ff935a03c` (full JSONL at `/Users/roozbeh/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/5fbf881a-4a0b-4b8f-9044-9f0ff935a03c.jsonl`).

---

## 1. Scope and dates

**First timestamp:** 2026-10-19T13:46 (mid-task; the chunk opens inside Claude's work on the pitch-deck booth upgrade that was requested in chunk 8).
**Last timestamp:** 2026-10-28T18:02 (the final message of the whole chat: Claude delivers the draw-entries CSV).

This closing stretch of the original NRGTech "General" chat covers four pieces of work:

1. **Finishing and deploying the pitch-deck booth upgrade** (2026-10-19): Pouya card on "In The Wild", a full slideshow/kiosk mode for the Richard Robbins show booth screen, and three replayed real-data demo slides (HAI chat, Home Evaluation, Property Search) captured from ottawaidealhomes.ca. Deployed and verified live at nrgtech.ca/pitch (15 slides). Two factual errors by HAI were discovered during capture and handed off to a separate session as a task chip.
2. **Adding Sonya Schirmacher (client #16, sonyaschirmacher.com) across nrgtech.ca** (2026-10-21): logo band, homepage case card, /case-studies section, pitch "In The Wild" third card, and a 3-slide homepage testimonial slider (Narges, Pouya, Sonya). Testimonials were held until the user said "both … are approved", then published the same afternoon.
3. **Video Studio demo + content for the pitch deck** (2026-10-21, started late afternoon): Claude pulled real OIH Video Studio records, wrote a patch script (`nrg-ai/scripts/pitch_demo/patch_video_studio.py`) and applied it to the local `worker.js`, then **hit the usage limit** before testing or deploying. A context compaction happened mid-task (summary embedded at 17:38). **As of 2026-10-29 verification, that patch is NOT in the current local worker.js and NOT live** — see Open items.
4. **Show draw entries CSV** (2026-10-28): the user asked for a CSV of the 24 agents who entered the booth draw; Claude pulled them from the D1 draw table and produced `NRGTech-Show-Draw/draw-entries-2026-10-22.csv` with data-quality notes. This is the last exchange in the chat.

The chunk also carries a verbatim compaction summary (2026-10-21T17:38) which recaps the whole earlier continuation (chunk 8 territory): footer social links, FB/IG/LinkedIn copy, Vistaprint roll-up resize, Richard Robbins outreach email + pitch refresh + About origin story, Mailchimp campaign to ~4,000 agents, RRI booth flyer with $99/$199 starting prices and code RRI15, admin client-reminder feature, Pouya case study. Those are digested in chunk 8; only the facts the summary adds (technical architecture notes, errors/fixes, open flags) are recorded here so nothing is lost.

---

## 2. Timeline of work

### 2026-10-19 13:46–14:36 — Pitch-deck booth upgrade: capture, build, test, deploy

Context (request came in chunk 8, pasted by the user): "bring your memory about the pitch deck … 1. in the section labeled 'IN THE WILD' … add Pouyarealtor … 2. add a slideshow mode … booth … 3. add demo previews of HAI, Home Evaluation, and Property Search right from OIH website at the end of the pitch deck … real-replicated conversation with HAI, real address input (Ottawa address) …".

What Claude did in this chunk:

- **Captured real data from OIH** (ottawaidealhomes.ca):
  - Home Evaluation engine result for **251 Tofino Private, Kanata, ON K2M 0B1** (Narges's own listing; valuation record #59, engine 2026-09-15.3 — a stored run Narges had already made, because Home Evaluation needs a real VOW login which Claude cannot create on the production site): LOW/HIGH/CONF = **$825,000 / $915,000 / medium**, most likely **$870,000**, confidence "Good" (72/100). The summary text described it as a detached single-family home in Bridlewood–Emerald Meadows, built 2002, ~2,200 sq ft.
  - Property search within **2 km** of that address (Google find-place resolved; 20 results, e.g. X13643724 at 250 Tofino…).
  - A **real three-turn HAI session** run as one conversation: (1) "We're a young family looking for a 4-bedroom house in Kanata around $900,000. What does the market look like there right now?" → (2) neighbourhoods → (3) "what's my home worth?" which opens the evaluation. HAI's answers were used verbatim with `[...]` cuts, nothing reworded.
  - Looked at OIH's live /hai and /search pages in the browser pane so the demo frames match the real OIH light look (`.listing-card` styling etc.).
- **Built the deck changes** via Python exact-match patches on `nrg-ai/src/worker.js` (helper files written to `/tmp/demo/js_demos.js`, `/tmp/demo/js_ss.js`; "patched 1280961 / SYNTAX OK"). Deck grew from 12 to **15 slides**; 4 "demo slides" counted in the harness (3 demo sections + the proof slide's demo detection) — final live check shows `data-demo="hai"`, `"eval"`, `"search"` and `deckTotal` = 15.
- **Local testing** with a node render harness served on `http://127.0.0.1:8793/pitch.html` (the `/tmp/remtest` dir had been wiped and had to be recreated; one call used the wrong tool name `bash` → must be `Bash`). Verified: slideshow mode (`?slideshow=1`), all three demos play, both use cases (normal + slideshow), at the pane's default size and at an emulated **1920×1080** viewport (then reset to desktop). Fixes during testing: screenshots caught mid-transition (re-check with settled state); an `.ss-bar` CSS line checked for template-literal hazards ("backslash: 0 backtick: 0 dollar-brace: 0").
- **Deployed via the gate** `zsh nrg-ai/scripts/deploy_worker.sh` — journey test passed (steps shown: admin marks demo booked/done, proposal promoted to final, admin page shows final state…). Post-deploy live checks on https://nrgtech.ca/pitch: slideshow button live 1, pouyarealtor.ca 1, data-demo hai/eval/search 1 each, `deckTotal` 15, "PITCH" placeholder 0, "251 Tofino Private" 1, 1 inline script checked 0 broken, **privacy: sold-comp addresses in deck = 0**. Opened https://nrgtech.ca/pitch?slideshow=1 live: no console errors.
- **Demo-data refresh recipe saved** in `nrg-ai/scripts/pitch_demo/` (README.md, `hai_capture.py`, `build_demo_data.py`, `oihq.sh` — a read-only OIH D1 query helper). Captured data lives in the `PITCH_DEMO_DATA` const in worker.js ("Real sessions replayed on the booth demo slides").
- **Task chip spawned** (`task_7b443b33`, "Fix HAI's wrong mortgage-insurance and land-transfer-tax answers") — the user started it in a separate local session on 2026-10-21 (system note at 14:25). Its outcome is not in this chat.

**Claude's 14:36 report to the user (key content):**
- Slideshow: start with the top-bar **Slideshow** button, key **S**, or `nrgtech.ca/pitch?slideshow=1` (auto-starts; one click or **F** makes it full screen). Advances slide by slide, loops to cover, fades between slides; demo slides stay up long enough to finish. Each slide scaled to fill the screen (checked at 1920×1080). Menus and cursor hidden, screen kept awake (wake lock). Controls appear on mouse move: **Space/→** next, **←** back, **P** pause, **F** fullscreen, **Esc** exit. Visitors can't scroll it by accident.
- Demos: HAI (real 3-turn chat, answers shortened with `[...]`), Home Evaluation (stored run on 251 Tofino Private: $870,000 likely, $825,000–$915,000, Good 72/100), Property Search (real active results within 2 km).
- Compliance choices: **sold sales left out** (sold data is for registered/VOW users only); search slide shows **active listings only, each with its brokerage, no photos**.
- Asked the user to **confirm the board and SimplyRETS are fine with showing a few active listings at the booth**; otherwise Claude will cut results down to Narges's own listing. (No answer in this chat.)
- Swapping the address takes a few minutes with the recipe; **re-capture every few weeks** because listings and market numbers go stale.
- **HAI gave two wrong answers** (not used in the deck): (a) told a $900k buyer they are above the insured-mortgage ceiling and need 20% down — wrong, the cap has been **$1.5M since December 2024**; (b) computed Ontario land transfer tax on $900k as **$13,475**; correct is **$14,475**.

### 2026-10-21 14:25–14:47 — Sonya Schirmacher added across nrgtech.ca

User request (verbatim intent): "We have a new project deployed by NRGTech: https://sonyaschirmacher.com I want you to add this into: 1. Homepage -> Our clients - in the logo band 2. Homepage -> Case Studies (same as OIH and Pouya) 3. make a case study page for this site 4. in Testimonial section in the homepage (attached screenshot), add both for Sonya and Pouya - two slides (one for each) with their portrait and write something from them. keep the design and layout of those slides exactly same as the slide we already have for Narges. 5. Add Sonya's case into https://nrgtech.ca/pitch in the slide of IN THE WILD." (Screenshot attached of the "What our clients are saying" section.)

What Claude did:
- Read memory `project-sonya-site` (decisions D1–D9, Airbnb-benchmark branding, 2-day plan 2026-10-20/21, files in `NRGTech-Client-Projects/Sonya-Schirmacher/`).
- Checked her live site: HTTP 200, `<meta name="robots" content="noindex, nofollow">`, banner "Preview for your review. This site is not yet visible to search engines.", title "Sonya Schirmacher | Ottawa Real Estate".
- Gathered assets from `NRGTech-Client-Projects/Sonya-Schirmacher/` (`assets-source/headshot-original.jpg`, `branding/logo/sonya-logo-white.svg` (9,926 bytes, viewBox -4 2 290 150, red roof `#E00828`, white/`#C9CDD8` wordmark), icon SVGs navy/red) and read her site's `admin.js` to see what could truthfully be claimed (admin tabs: **Leads, Blog, Testimonials, Listings, Analytics, Settings** — no CRM).
- Refreshed source (`fetch_worker.sh`: "8 bindings snapshotted, LIVE == local"), found the existing `POUYA_TESTIMONIAL` const (line ~1255) and slider logic, and patched worker.js ("patched 1315913 / SYNTAX OK").
- Harness verified both flag states: with `approved=false` → 1 testimonial slide/1 dot, no leaked quotes; with `approved=true` → 3 slides/3 dots; Sonya logo chips = 2 (symbol shared via `<use href="#sonyaLogoW">`), home case cards real = 3, cases section present, pitch proof cards = 3, 12 inline scripts 0 bad. Browser-pane checks of home, /case-studies and /pitch (served on 127.0.0.1:8794); a blank pitch frame was the pane's known capture glitch right after a jump.
- Wrote an approval email for Sonya: `NRGTech-Client-Projects/Sonya-Schirmacher/07_testimonial_and_case_study_approval.md` (Pouya's equivalent is `NRGTech-Client-Projects/Pouya-Davoudi/06_testimonial_and_case_study_approval.md`). Each asks permission for the case study, the logo and the quote, with two shorter quote options.
- **Deployed** via the gate: "JOURNEY TEST: PASS (33/33 passed) / DEPLOY OK". Live checks: home sonya chips 2, symbol 1, case card 1, testi slides 1 (gated), no quote leaks; case-studies section 1; pitch sonya card 1, proof cards 3; 8 inline scripts 0 broken.

**Result reported (14:47):** 4 of 5 live:
1. Logo band: Sonya's white wordmark with red roof next to OIH and Pouya, linking to her site.
2. Homepage case studies: a third real card for Sonya after OIH and Pouya; it **replaced the "Lead Generation – coming soon" placeholder**; "Growing Team" and "Brokerage" remain coming-soon cards.
3. Case study page: new section https://nrgtech.ca/case-studies#sonya-schirmacher, same layout as Pouya's. Challenge: her web address only forwarded to her brokerage's page. Built: eight community pages each with an animated illustration, her own logo and brand colours, consent-recording forms; client stories page with Google review button; link to her Royal LePage property search; her admin area. **Not claimed:** a CRM (her admin has no CRM) and no results claims.
5. Pitch "In The Wild": all three cases side by side.
4. **Testimonials built but hidden** behind `approved` flags because the words were written by Claude and attributed to real clients who hadn't seen them. Sonya's draft quote: *"I wanted a website that sounded like me, not like a template. NRGTech gave me a page for every community I serve, a logo to match, and a simple admin area where I can see my leads. They handled the technical side so I can stay with my clients."* Pouya's draft was the one from the earlier session.
- Flag: sonyaschirmacher.com was still in **preview mode** (banner + noindex); visitors clicking through from the case study will see the banner until the user switches her site to live.

### 2026-10-21 14:49–14:52 — Testimonials published

User: "both testimonials (Pouya and Sonya) are approved. please push them up."
- Claude flipped `approved: true` on both `POUYA_TESTIMONIAL` and `SONYA_TESTIMONIAL`, deployed, verified live: "slides live: 3, dots=3, pouya quote=1 sonya quote=1, portraits alt='Pouya Davoudi' / alt='Sonya Schirmacher'", 8 inline scripts 0 broken. Checked https://nrgtech.ca/?v=live in the browser pane.
- Memory updated: `project_pouya_case_study_and_testimonial.md` index line now reads "his homepage testimonial PUBLISHED 2026-10-21 (Pouya + Sonya slides live, both approved)".
- Report: slider order **Narges → Pouya → Sonya**, three dots, swipe on phones, same design as Narges's slide. Published **exactly as drafted** since the user said approved without edits; if either client changed a word, send the corrected text. Reminder repeated: sonyaschirmacher.com still showing the preview banner / hidden from search.

### 2026-10-21 16:59–17:52 — Video Studio demo + deck content (INCOMPLETE)

User: "One more thing I want you to add to the pitch deck (nrgtech.ca/pitch): we now have a video studio at OIH ! I want you to make a demo of it and add it to the pitch deck. this is one of the other incredible services we make for realtors at NRGTech. So, not only add a demo of it, but also add this feature into the content of the pitch deck and update the pitch."

What Claude did:
- Read memory `project_naiges_ai_replica.md` (23 KB) and listed `OIH/NAIGES/`. One Bash call ran 37 minutes (17:00–17:37) and exited 1 after dumping the `naiges_videos` D1 schema (`id, created_at, created_by, updated_at, status, kind, languages_json, …`). Then **context compaction** at 17:38 (summary embedded in the transcript; see §5 for the facts it preserved).
- After compaction, pulled the **real Video Studio data** from OIH D1 (read-only via `oihq.sh`): video `nv_mvgz5l1kcea7d75c5c`, title "Kanata: Ottawa's Tech Corridor, Explained", status published, kind neighbourhood, languages `["en"]`, formats `["9:16"]`, look A, created 1792518368456; its `brief_json` (`area: kanata`, `cta: dm`, `targetSeconds: 60`), `facts_json` (label Kanata…), script v1 opening "If you are new in Canada and you're trying to figure out where to live in Ottawa, let's talk about Kanata. Kanata is Ottawa's tech corridor, and it's also one of the most family-friendly sub…", and the event trail. (The published YouTube title per memory is "Should You Live in Kanata? Ottawa Neighbourhood Guide", video 5tkCtgO6-pM, published 2026-10-20.)
- Read the OIH admin Video Studio UI from `/Users/roozbeh/NRGTech Website-Code-Claude/worker.js` (panel title "Video Studio", sub "Scripts in Narges's voice, in English or Farsi, approved by her before anything is voiced, rendered or posted."; `vsRenderNew()` at ~25817 with Language/Format radio tiles; `VS_STATUS_META` at ~3126 (draft grey, script_review "Script — waiting for approval" amber …); `VS_KINDS` = listing / neighbourhood / qa / market / service / custom); the NAIGES hub page template (~3113).
- Read the deck's `Demos` engine (`var Demos` ~11841, `newTimeline` ~11864, `buildHai` ~11892, `buildEval` ~11978, `register` ~12238), demo CSS (~11284 `.demo-frame`, `.se-step` ~11384, `@keyframes demoIn` ~11298), the Platform slide clusters (e.g. Growth Engine items "04 SEO, GEO & Technical Optimization", "05 Co…"), the Proof slide (`data-label="Proof" data-dwell="15"`), the deck `<title>`/og tags (~12461), favicon links.
- **Wrote `nrg-ai/scripts/pitch_demo/patch_video_studio.py`** and applied it. First run hit a Python error around a `.vs-check::before { content: "✓" }` replacement line (`css.replace('"\\\\2713"', '"✓"')`) — it was corrected and the second run printed "patched OK". The follow-up `syntax_check.sh` printed only `../scripts/syntax_check.sh:3: 1: file` (ambiguous — not a clear pass/fail; likely invoked with a wrong relative path/cwd).
- **Usage limit reached (17:52).** Claude stopped and reported:
  - In the local file only (NOT tested, NOT deployed): a **16th slide "Demo: Video Studio"** replaying the real first video (brief → script with sourced facts → script approval → voice → render → video approval → publish with the AI-generated disclosure; script and publishing details from stored records with `[...]` cuts; voice and render steps shown compressed and the caption says so; caption states the video uses an AI-generated likeness and voice of Narges created with her consent).
  - Deck content: a wide **"AI Video Studio" card** in the AI-Powered By Design slide; a new **"12" item** in the Platform slide; the OIH card on "In The Wild" now mentions the video studio; cover text reads "…marketing, AI, and video…"; slide counters read 16.
  - Wording choices: "its first video went live on October 20" (not "live today"); **no pricing** quoted; noted the studio was being re-recorded with new looks and voices and English voice paused pending clone re-verification.
  - Pre-patch backup at `/tmp/worker.pre_video.js` (**no longer exists** as of 2026-10-29).
  - Remaining steps listed: (1) run `zsh nrg-ai/scripts/syntax_check.sh` and understand the odd output; (2) render locally and check the slide fits the 30em demo screen (likeliest overflow spot); (3) check slideshow at 1920×1080; (4) `zsh nrg-ai/scripts/deploy_worker.sh` and check live; (5) update memory `project_nrgtech_pitch_deck.md`.

**Verification on 2026-10-29 (by this digest):** current `nrg-ai/src/worker.js` contains **0** occurrences of `data-demo="video"` and 0 of "Video Studio"; `deckTotal` is 15 locally and live; live https://nrgtech.ca/pitch has only hai/eval/search demos. The local patch was evidently overwritten by later `fetch_worker.sh` runs in other chats (the 2026-10-27 site relaunch etc.). **The Video Studio demo work survives only as the patch script** `nrg-ai/scripts/pitch_demo/patch_video_studio.py`, which targets the deck as it was on 2026-10-21 and will need re-validation against the current worker.

### 2026-10-28 18:02 — Draw entries CSV (last message of the chat)

User: "we had 24 agents participated in our draw during the show. I want you to find them in the admin panel, create a csv with their names, email, phone, etc. give me the csv file."
- Claude read memory `project_show_draw.md`, loaded the shared credential loader (`$HOME/.config/nrgtech/credentials.env` via `NRGTECH_CRED_FILE`; "never prints secret values"), queried the draw table in D1 (24 rows; columns `id, created_at, updated_at, name, email, brokerage, phone, note, marketing_consent, consent_text, source, user_agent, status, prize_code, code_redeemed_at, redeemed_proposal_id`).
- Produced **`NRGTech-Show-Draw/draw-entries-2026-10-22.csv`** (25 lines incl. header; UTF-8 BOM) with columns: Name, Email, Phone, Brokerage, Note, Marketing opt-in (CASL), Entered, Status, Prize code. "Entered" times are in the machine's local timezone.
- Findings reported: only **11/24** have a phone, **16/24** a brokerage (optional fields); **only 10/24 ticked the CASL marketing opt-in** — the other 14 entered the draw only and must not be mailed; one entry marked **winner (Nat Karam)**, two **runner-ups (Sheena Woollam, Ben Lefebvre)**, left in the file; **Mehdi Fallahi's email `yes@realottawa.xa`** is a nonexistent TLD, probably a typo; "Tara" (taraallen@royallepage.ca, Royal LePage) and "Olesya" gave first names only. Sample rows seen: Seneck Inelus (senrealtor@adaptew.com, Details Realty Inc, opt-in 1), Steve Sicard (steve@stevesicard.ca, opt-in 1).

No user reply follows; the chat ends here.

---

## 3. Decisions and rules the user set

- **Pitch deck "In The Wild" must list every real NRGTech client site**: OIH, Pouya (pouyarealtor.ca), Sonya (sonyaschirmacher.com) — "add Sonya's case into … the slide of IN THE WILD".
- **Testimonial slides must match Narges's slide exactly**: "keep the design and layout of those slides exactly same as the slide we already have for Narges", each with the client's portrait, in the "What our clients are saying" section.
- **Testimonial publication gate**: Claude would not publish Claude-written quotes attributed to real clients until the user confirmed approval; the user's "both testimonials (Pouya and Sonya) are approved. please push them up." was the go-ahead and they were published verbatim. Standing practice: if a client edits wording, the user sends the corrected text and Claude updates.
- **Video Studio is to be marketed as an NRGTech service**: "this is one of the other incredible services we make for realtors at NRGTech" — add both a demo AND feature content to the deck ("not only add a demo of it, but also add this feature into the content of the pitch deck and update the pitch").
- **Pitch demo rules Claude applied (from earlier user direction, "real-replicated conversation … real address input")**: real data only, verbatim HAI answers with `[...]` cuts, no sold comparables (VOW-only), active listings with brokerage and no photos, capture dates in captions, no pricing in the deck, no fabricated metrics.
- **Draw CSV**: deliver "names, email, phone, etc." as a CSV file — Claude added the CASL opt-in column and warned only opt-ins may be mailed.
- Carried from the compaction summary (earlier chunk, restated here): always deploy nrgtech.ca via `zsh nrg-ai/scripts/deploy_worker.sh` (zsh-only); flyer starting price "Website and CRM" = **$99** (user changed from $100), GEO $199/mo, 15% code **RRI15**; starting prices at least 20% below relevant competitors (AgentLocator/AvenueHQ, not DIY builders).

---

## 4. Deliverables produced

**Live on nrgtech.ca**
- https://nrgtech.ca/pitch — 15-slide deck with slideshow mode (`?slideshow=1`, `#slideshow`, S key, top-bar button) and three real-data demo slides (HAI / Home Evaluation / Property Search); "In The Wild" with OIH + Pouya + Sonya cards. (Deployed 2026-10-19; Sonya card 2026-10-21.)
- https://nrgtech.ca/ — logo band with OIH, Pouya, Sonya marks; three real case cards (OIH, Pouya, Sonya) + Growing Team / Brokerage coming-soon; 3-slide testimonial slider (Narges, Pouya, Sonya) live since 2026-10-21 ~14:51.
- https://nrgtech.ca/case-studies#sonya-schirmacher — Sonya case-study section (and #pouya-davoudi from earlier).
- Note: the whole public site was re-themed on 2026-10-27 in another chat (per memory "A2 new site LIVE"); the elements above were verified present on the live pitch page on 2026-10-29.

**Files**
- `/Users/roozbeh/NRGTech Website-Code-Claude/nrg-ai/scripts/pitch_demo/README.md`, `hai_capture.py`, `build_demo_data.py`, `oihq.sh` — recipe to re-capture the booth demo data.
- `/Users/roozbeh/NRGTech Website-Code-Claude/nrg-ai/scripts/pitch_demo/patch_video_studio.py` — the untested, undeployed Video Studio patch (see Open items).
- `/Users/roozbeh/NRGTech Website-Code-Claude/NRGTech-Client-Projects/Sonya-Schirmacher/07_testimonial_and_case_study_approval.md` — approval email to Sonya (case study, logo, quote + two shorter options).
- `/Users/roozbeh/NRGTech Website-Code-Claude/NRGTech-Client-Projects/Pouya-Davoudi/06_testimonial_and_case_study_approval.md` — same for Pouya (from earlier, referenced here).
- `/Users/roozbeh/NRGTech Website-Code-Claude/NRGTech-Show-Draw/draw-entries-2026-10-22.csv` — 24 draw entries.
- Temp/backup files mentioned (volatile, mostly gone): `/tmp/demo/js_demos.js`, `/tmp/demo/js_ss.js`, `/tmp/worker.pre_demo.js`, `/tmp/worker.pre_pub.js`, `/tmp/worker.pre_sonya.js`, `/tmp/worker.pre_video.js` (confirmed missing 2026-10-29), `/tmp/v59.json`, `/tmp/sonya-240.jpg`, `/tmp/remtest`.
- Memory files updated in this stretch: `project_nrgtech_pitch_deck.md`, `project_pouya_case_study_and_testimonial.md`, MEMORY.md index.

No claude.ai artifacts were produced in this chunk.

---

## 5. Facts learned

**Pitch deck internals (nrg-ai/src/worker.js, `renderPitchDeckPage`)**
- `PITCH_DECK_CSS` (~line 10884), `renderPitchDeckPage` (~11030), `PITCH_DEMO_DATA` const defined above the CSS and injected as `${demoJson}` (JSON with `<` → `<`).
- Slides (15): Cover, Problem, Solution, After The Lead, Why Now, Platform, AI-Native (AI-Powered By Design, `aiCards`), Proof/In The Wild, Who We Serve, Difference, Team, Let's Talk, Demo: HAI, Demo: Home Evaluation, Demo: Property Search. Per-slide `data-dwell` seconds; `deckTotal` fallback "15"; `ssCount` initial "1 / 15".
- Slideshow: `#ssOpen` button, key S, `?slideshow=1`/`#slideshow` autostart; wall-clock `setInterval(ssTick,100)` (rAF dt accumulation undercounted in throttled tabs); fade overlay `#ssFade`; per-slide CSS `zoom` fit via `ssMeasureZoom` (cap 1.8, min 0.6 — global zoom made content small); controls `#ssPrev/#ssPlay/#ssNext/#ssFs/#ssExit`, `#ssCount`, `#ssHint`, `#ssBar`; wake lock; `ssJump` adds `in-view` explicitly (cover was blank on autostart because IntersectionObserver hadn't fired); `goToSlide` routes to `ssGo` when slideshow on; `setActive` calls `Demos.stop/play` and `ssSlideChanged`.
- Demos engine: `Demos` IIFE with `newTimeline(run)` (wait/run/type), builders `buildHai`, `buildEval`, `buildSearch`, `register(name, builder)`, `play/stop/total`, replay button `[data-replay]`; reduced-motion shows final state instantly except in slideshow. Markup: `<section class="deck-slide deck-demo" data-label=… data-demo="hai|eval|search" data-dwell=…>` with `.demo-frame` (OIH light browser chrome, font-size `clamp(11px,min(1.3vw,2.05vh),18px)`), `.demo-screen[data-screen]` (30em tall), `.demo-caption`. `text-wrap:balance` caused jitter while typing → `.demo-screen * {text-wrap:wrap}`.
- `.deck-proof-grid` is 3 columns with `align-self:flex-start` tags.

**Homepage internals**
- Testimonial slider: `.testi-slider/.testi-track#testiTrack`, dots `#testiDots`, `testiExtra` filters `[POUYA_TESTIMONIAL, SONYA_TESTIMONIAL]` by `.approved`; `TESTI_SKYLINE_HTML`; portraits embedded as base64 (`POUYA_HEADSHOT_B64`, `SONYA_HEADSHOT_B64`). Comment in code: "To publish: replace `quote` with the wording he approves in writing, set `approved: true`, deploy. Nothing else changes."
- Logo chips: OIH, Pouya (`svg.wide`), Sonya (`<use href="#sonyaLogoW">` + shared `<symbol>`, CSS `svg.sonya`).
- Admin reminders (earlier chunk): `REMINDER_KINDS`, `computePendingClientSteps`, `buildReminderDrafts`, "Waiting on the client" card in `handleAdminProposalDetail`, `reminderKind` in `handleAdminSendEmail`, portal events filtered by `substr(event_type,1,9) != 'reminder_'`.

**Workflow / tooling gotchas**
- Standard loop: `nrg-ai/scripts/fetch_worker.sh` → verify LIVE == local → Python exact-match `rep()` patches with asserted counts → `zsh nrg-ai/scripts/syntax_check.sh` → local node harness render + browser pane → `zsh nrg-ai/scripts/deploy_worker.sh` (JSC syntax, `lint_routes.py`, ESLint no-undef/no-use-before-define, upload, visitor-submit self-test, live inline-script check, 33-step `journey_test.py`, auto-rollback) → curl/browser verification (~60 s edge propagation).
- Scripts dir listing: `build_kb.py, chat_probe.py, check_live_page.py, create_journey_fixture.sh, deploy_worker.sh, env.sh, eslint_check.sh, fetch_worker.sh, journey_test.py, lint_routes.py, patch_finalize_hardening.py, …`.
- `deploy_worker.sh` is zsh-only (`bash` fails); `echo "====="` errors in zsh (use printf); Read tool fails on worker.js regions with 88 KB single lines (base64) — use sed/awk/Python; `/tmp` gets wiped (recreate `/tmp/remtest`); browser-pane screenshots often blank right after a slide jump — retake; use `resize_window` 1920×1080 for slideshow tests and reset to `desktop`.
- Credentials: `$HOME/.config/nrgtech/credentials.env` (override with `NRGTECH_CRED_FILE`), loaded by a shared zsh loader that never prints values.
- OIH D1 (read-only queries via `oihq.sh`): database id `92fd3f53-5457-47d3-9ae7-713587e4d577`, account `bba261f11dc077c63d4f202002ae133a`; token referenced from memory file `project_admin_crm_panel.md`.
- Print: `background-clip:text` gradients leave border artifacts in Chrome `--print-to-pdf` → solid colours in print PDFs.

**OIH Video Studio (NAIGES) facts as captured here**
- Pipeline: brief → Claude script (forced tool `write_video_script`: title/hook/script/shot_notes/facts[{claim,source}]/caption/description/hashtags; facts from SimplyRETS or community pages) → Narges/approver approval → ElevenLabs voice (EN PVC / FA IVC, EQ "L" baked in) → HeyGen v3 render (avatar_v, 9:16/16:9, captions, optional background colour/listing photo, ~$7/min, 2–3 min) → video review → publish (YouTube Data API `containsSyntheticMedia:true`, disclosure first line; Instagram Reels `is_ai_generated`, unproven scope; scheduling via 5-min cron). Statuses: draft → script_review → script_approved → voiced → rendering → video_review → video_approved → published. D1 tables `naiges_videos/scripts/jobs/assets/events`; routes `/api/admin/video-studio/*`; `VS_KINDS` listing/neighbourhood/qa/market/service/custom.
- First real video: D1 id `nv_mvgz5l1kcea7d75c5c` ("Kanata: Ottawa's Tech Corridor, Explained", look A, EN, 9:16) → YouTube `5tkCtgO6-pM` on @ottawaidealhomes, 2026-10-20.
- Hub docs: `OIH/NAIGES/` (ACCOUNT-SETUP.md, CONSENT-AND-DISCLOSURE.md, DAY-OF-CHECKLIST.md, FIRST-VIDEO-WALKTHROUGH.md, PERSONA.md, PLAN.md, RECORDING-GUIDE-FOR-NARGES.md, VIDEO-STUDIO-DESIGN.md, _capture, _library, _site, _twin); gated hub at ottawaidealhomes.ca/naiges.

**People / clients**
- Sonya Schirmacher — client #16, Royal LePage agent, site sonyaschirmacher.com (NRGTech-built; preview/noindex as of 2026-10-21); logo red roof `#E00828`; admin tabs Leads/Blog/Testimonials/Listings/Analytics/Settings.
- Pouya Davoudi — client #14, pouyarealtor.ca.
- Draw participants (24, from the Ottawa RE Show booth, entries dated 2026-10-22): winner Nat Karam; runner-ups Sheena Woollam, Ben Lefebvre; others include Seneck Inelus (Details Realty Inc), Steve Sicard, Tara (Royal LePage), Olesya, Mehdi Fallahi (bad email domain).
- HAI knowledge gaps found: insured-mortgage cap ($1.5M since Dec 2024) and Ontario LTT math on $900k ($14,475).

**Other flags carried from the compaction summary**
- nrgtech.ca lacks Mailchimp DKIM (k2/k3._domainkey) — the user must authenticate the domain in Mailchimp before the ~4,000-agent send; Claude offered to add CNAMEs in Cloudflare, not yet authorized. CASL provenance of the 4,000 addresses was also flagged.
- RRI flyer price math documented in `NRGTech-RRI-Show-Flyer/README-PRINTING.txt` ($99 vs AgentLocator $249, AvenueHQ $189–299; $3,600 setup fee gets the 15% show discount rather than a forced 20% undercut).

---

## 6. Open items / pending at the end of this chunk (end of the chat)

1. **Video Studio pitch-deck demo + content — NOT DONE.** Requested 2026-10-21 16:59; patch written and applied locally but never syntax-verified, rendered, or deployed (usage limit). As of 2026-10-29 the patch is **absent from the local and live worker** (overwritten by later fetches/relaunch); only `nrg-ai/scripts/pitch_demo/patch_video_studio.py` remains and its exact-match anchors must be re-checked against the current (2026-10-27 re-themed) deck. To finish: re-fetch (`fetch_worker.sh`), re-apply/adapt the patch, `zsh nrg-ai/scripts/syntax_check.sh`, local render (check the 30em demo screen for overflow), slideshow at 1920×1080, `zsh nrg-ai/scripts/deploy_worker.sh`, live check, update `project_nrgtech_pitch_deck.md` and bump counters to 16. Keep: "first video went live on October 20", AI-likeness/consent caption, no pricing, note the studio's looks/voices were rebuilt 2026-10-21/26 (per memory) so the demo data may need refreshing.
2. **Booth demo listing permission** — Claude asked the user to confirm the board/SimplyRETS allow showing a few active listings in the booth demo; no answer. Fallback offered: limit to Narges's own listing.
3. **Demo data staleness** — re-capture every few weeks with `nrg-ai/scripts/pitch_demo/` (listings and market numbers go stale; also Home Evaluation engine versions change).
4. **HAI factual fixes** (`task_7b443b33`: insured-mortgage cap, LTT arithmetic) — started by the user in a separate session 2026-10-21; result not recorded in this chat.
5. **sonyaschirmacher.com still in preview mode** (noindex + "Preview for your review" banner) as of 2026-10-21; visitors from nrgtech.ca's case study/testimonial see it until the user switches her site live (deploy with `zsh site/scripts/deploy.sh` per memory).
6. **Testimonial wording** — published exactly as Claude drafted; if Pouya or Sonya changed any words, the user is to send corrected text.
7. **Mailchimp domain authentication (DKIM)** and **CASL provenance** of the 4,000-agent list — still open from the earlier stretch.
8. **Draw CSV follow-ups** — only 10/24 are CASL opt-ins (mail those only); Mehdi Fallahi's email typo (`yes@realottawa.xa`); two first-name-only entries. No further instruction from the user after the CSV.
9. The pitch deck still has no OG image (from older memory; not addressed here).

---

## 7. Anything unclear

- The chunk opens mid-task (first line is a RESULT at 13:46); the original pitch-upgrade request and the start of the capture work are in chunk 8.
- Tool-call bodies are elided (`[tool Bash: ]`) and results truncated, so exact patch contents, the full HAI transcript, and the demo JSON are not recoverable from this chunk — only from the live worker (`PITCH_DEMO_DATA`) and the JSONL transcript.
- The compaction summary at 2026-10-21T17:38 was written without seeing the last few pre-compaction messages; it says the Video Studio task was "NOT yet started in code" — consistent with what followed (the patch was written after 17:38).
- The `syntax_check.sh:3: 1: file` output after the Video Studio patch was never diagnosed; whether the patched file was syntactically valid is unknown (and now moot since the patch is gone from the working file).
- Whether `/tmp/worker.pre_video.js` and the patched worker were ever reconciled by a later chat is not visible here; the 2026-10-29 check shows the live/local deck without the Video Studio slide.
- The 37-minute Bash call (17:00–17:37) that exited 1 is unexplained beyond dumping the `naiges_videos` schema.
- The draw CSV is dated 2026-10-22 in its filename (the show date) though produced 2026-10-28; "Entered" timestamps are local-time, timezone not stated.
