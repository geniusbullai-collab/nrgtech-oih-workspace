# Digest — NRGTech group › "Social Media" chat (complete chat, single chunk)

Source chunk: `scratchpad/digest/social-part01.md` (~78k chars, 1,830 lines). This is the WHOLE chat, so the "Open items" section below is the chat's final state.

---

## 1. Scope and dates

- **First turn:** 2026-09-21 17:09 (user) — **Last turn:** 2026-10-22 17:47 (Claude).
- **Eight user requests** over five sessions: 2026-09-21 (two), 2026-09-22, 2026-09-25, 2026-10-21 (three, including a session-limit stall), 2026-10-22 (three).

The user opened the chat with "this chat is exclusively for NRGTech's social media accounts." The first stretch (Sept 21–25) built NRGTech's social identity: a profile icon for Instagram/Facebook/LinkedIn, two LinkedIn cover images, LinkedIn company-page copy, two recurring scheduled tasks that generate weekly LinkedIn and Instagram/Facebook posts from a shared `PLAYBOOK.md`, and Instagram bio / Facebook description copy. The second stretch (Oct 21–22) was driven by the **Ottawa Real Estate Show on Thursday Oct 22, 2026 (NRGTech, Booth 26)** and drifted beyond pure social media: an A4 landscape prize-draw flyer plus the live `nrgtech.ca/draw` entry page, admin Draw tab and NRG AI-drafted winner email (deployed to production), an internal A5 staff "booth brief" summarising the pitch deck, a full-screen light-themed booth monitor slide about the "AI agent for Canadian real estate", an Instagram Reel cover for the booth video, and finally the Reel's caption/hashtags/alt text. Everything is on-brand (mesh logo, Inter + IBM Plex Mono, teal/indigo) and consistently **unpriced**.

---

## 2. Timeline of work

### 2026-09-21 17:09 — Profile icon + LinkedIn cover

**User asked:** "this chat is exclusively for NRGTech's social media accounts." Wanted (a) the NRGTech icon in a version "perfect for being used as Instagram, Facebook and Linkedin Profile pic" and (b) a cover image for the LinkedIn profile.

**Claude did:** Read the brand-kit memory (dark theme, Inter/IBM Plex Mono, teal+indigo, mesh logo) and the trade-show print kit's source (`NRGTech-Trade-Show-Print/_source/` — assets `qr-nrg-ai.svg`, `wordmark-teal-hires.png`, fonts `IBMPlexMono-500/600.woff2`, `Inter-400-800.woff2`, `Inter-400.ttf`…), pulled the roll-up banner's headline/tagline so the messaging matches print, then created a new folder `NRGTech-Social-Media/` with `_source/build.py` (HTML templates rendered via headless Chrome screenshots, same pipeline as the print kit). Rendered four PNGs, reviewed each visually, moved the network ("mesh") graphic on the cover to the right edge because it ran under the headline, and fixed a thin blank strip on the right/bottom edges of the light profile version (verified edge pixels: light `(250,251,254)`, dark `(12,13,21)`).

**Outcome (delivered, 4 files sent in chat):**
- `NRGTech-Social-Media/NRGTech-profile-dark-1080.png` — **the recommended one**: mesh icon centred on black with soft teal/indigo glow, 1080×1080, safe for the circular crop all three platforms apply. Lettering deliberately omitted (unreadable at thumbnail size).
- `NRGTech-Social-Media/NRGTech-profile-light-1080.png` — same icon on white, alternate.
- `NRGTech-Social-Media/NRGTech-LinkedIn-company-cover-1128x191@2x.png` — LinkedIn's recommended company-page shape at 2×; wordmark + headline "Real Estate's Digital Foundation" + "Website · CRM · MLS/DDF · Marketing · AI · nrgtech.ca" with a network graphic on the right; **bottom-left kept empty** because the company logo overlaps it on LinkedIn.
- `NRGTech-Social-Media/NRGTech-LinkedIn-personal-banner-1584x396@2x.png` — bonus personal-profile banner shape for Narges or Roozbeh.
- Memory note created: `~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/project_nrgtech_social_media.md` + index entry.
- To change wording / make more social images: edit and re-run `NRGTech-Social-Media/_source/build.py`.

### 2026-09-21 17:38 — LinkedIn company description

**User asked:** "write a professional and great description for NRGtech linkedin profile."

**Claude did:** Read the business-plan and copy memories, wrote copy and counted characters against LinkedIn limits. Stated that every claim comes from nrgtech.ca and the trade-show materials: no prices, no invented numbers, Ottawa Ideal Homes as the only proof point.

**Outcome (copy delivered in chat, ready to paste; not confirmed as applied):**
- **Tagline** (110/120 chars): "Real Estate's Digital Foundation | Websites, CRM, marketing and AI for Canadian real estate, built by one team"
- **Overview/About** (1,472/2,000 chars). Opens "NRGTech is Real Estate's Digital Foundation." → "We build and run the complete digital system for Canadian real estate professionals: your website, your CRM, your marketing and your AI tools, delivered by one accountable team." → "Many real estate website platforms stop at lead capture. We start there…" → five arrow steps (Lead arrives / Routed / Followed up / Marketed to / Measured) → "What we do" bullets (real estate websites with MLS®/CREA DDF® and IDX listing search (sale and rental); CASL-compliant CRM and marketing automation; SEO and GEO; paid advertising, content and social media; AI tools in every layer incl. NRG AI) → "Who we work with: Solo agents, growing teams and brokerages." → "Why NRGTech" (built exclusively for real estate with PIPEDA/CASL designed in; no markup on third-party costs; a live demo before you pay anything; in production today: Ottawa Ideal Homes) → "Start with NRG AI: a free 2-minute assessment of your business, followed by a tailored plan within 24 hours." → "nrgtech.ca · info@nrgtech.ca".
- **Other fields:** Website https://nrgtech.ca; Industry "Software Development" (alt: "IT Services and IT Consulting"); Company type Privately held; **Specialties** (enter separately): Real Estate Websites, IDX Integration, MLS Integration, CREA DDF, Real Estate CRM, Marketing Automation, CASL Compliance, SEO, Generative Engine Optimization, Real Estate Marketing, Social Media Marketing, Digital Advertising, AI for Real Estate, Lead Management.
- Claude noted only the first 2–3 lines show before "see more", so the opening states what/who. Offered: add a city if told (business plan only says Ontario), and shorter versions for Instagram (150 chars) and Facebook intro (255 chars). **No reply to those offers in this chat** (the IG/FB copy was later found to exist from the other NRGTech chat — see Sept 25).

### 2026-09-22 14:49 — Recurring weekly post tasks

**User asked:** "set a recurring task for NRGTech: one linkedin post per week (ready every wed morning starting this week), and two instagram/facebook posts (every Monday and every Thursday morning, starting from this week). you need to make sure every time, we make a unique post with a new message to deliver (about our features, our services, etc.). each post (for both instagram/facebook and linkedin) should be designed and have perfect and professional caption."

**Claude did:** Inspected the existing pipeline (by then `NRGTech-Social-Media/` also held `NRGTech-Social-Copy.md`, `Facebook-Instagram-Posts/`, `LinkedIn-Post/`, `_source/build_posts.py` with `post1()`…`post5()` + `li_post()`, `_source/build_copy.py`, `_source/print_helpers.py` — the launch kit built in the NRGTech General chat). Invoked the `schedule` skill. Before scheduling, wrote a shared **`NRGTech-Social-Media/Weekly-Posts/PLAYBOOK.md`** (brand rules, verified-claims list, 30-topic bank, post formats, post log pre-seeded with the six launch-kit posts so they are not repeated). Created two local scheduled tasks:
- **`nrgtech-ig-fb-posts`** — task file `/Users/roozbeh/.claude/scheduled-tasks/nrgtech-ig-fb-posts/SKILL.md`; schedule "At 07:00 AM, only on Monday and Thursday"; output 1080×1350 image (or a short carousel when the topic suits), separate Instagram and Facebook captions, hashtags, alt text.
- **`nrgtech-linkedin-post`** — task file `/Users/roozbeh/.claude/scheduled-tasks/nrgtech-linkedin-post/SKILL.md`; schedule "At 07:01 AM, only on Wednesday"; output 1200×1200 image, post text with a hook for the first lines, alt text, suggested posting time, and a one-line reshare comment for the team's personal profiles.
- Each run writes to its own dated folder `Weekly-Posts/<date>-<channel>-<slug>/` and sends the images/captions in chat. **Nothing is published automatically; the user posts manually.**
- Memory updated with the schedule.

**Outcome:** Both tasks created. Claude's notes to the user: first LinkedIn post due Wed Sept 23, first IG/FB post Thu Sept 24 (the scheduler listed "tomorrow" for the IG/FB task but it is Mon+Thu); that week's Monday slot had already passed — offered to generate it now (no answer); **the Claude app must be open** at 7 am or the task runs when the app next opens; the first run may stop to ask permission (Chrome + file saves) — approve once, or click **Run now** in the sidebar's Scheduled section. To add topics or change a rule, edit `PLAYBOOK.md`; the next run picks it up without changing the task prompts.

*(Observed on disk, not from the chat: `Weekly-Posts/` now contains run folders `2026-09-23-linkedin-geo-ai-answers`, `2026-09-24-igfb-myth-website-enough`, `2026-09-28-igfb-checklist-5-questions`, `2026-09-30-linkedin-casl-consent-record`, `2026-10-01-igfb-home-evaluation-cma`, `2026-10-06-igfb-solo-agent-mid-showing`, `2026-10-07-linkedin-roi-by-channel`, `2026-10-08-igfb-portal-vs-own-site`, `2026-10-13-igfb-resource-library-seo`, `2026-10-14-linkedin-one-inbox`, `2026-10-21-linkedin-not-ready-yet` — so the tasks have been running; those runs happened outside this chat.)*

### 2026-09-25 13:55 — Instagram bio + Facebook description

**User asked:** "We forgot to make a nice instragram bio and facebook description for NRGTech. please make those for me now."

**Claude found:** They already existed, written in the other NRGTech chat, in `NRGTech-Social-Media/NRGTech-Social-Copy.md` sections 2 and 3 — the user likely never saw them. Claude re-verified character counts and added alternatives.

**Outcome (copy delivered in chat):**
- **Instagram name field** (searchable, 26/64): `NRGTech | Real Estate Tech`
- **IG bio option A (recommended, 121/150):** "Real Estate's Digital Foundation / Website · CRM · Marketing · AI / Built for Canadian real estate / Free 2-min AI assessment ↓"
- **Option B (137/150):** "Real Estate's Digital Foundation / Websites, CRM, marketing & AI for Canadian agents, teams & brokerages / One team. One system. / Start free ↓"
- **Option C (137/150):** "We build what happens after the lead arrives. / Website · CRM · Marketing · AI / Built for Canadian real estate 🇨🇦 / Start free ↓"
- Link in bio `https://nrgtech.ca/nrg-ai`; category Software Company; contact button email `info@nrgtech.ca`; switch to a Business profile for the contact button and insights.
- **Facebook intro** (95/101): "Real Estate's Digital Foundation. Websites, CRM, marketing & AI built for Canadian real estate."
- **Facebook short description** (187/255): "NRGTech builds the website, CRM, marketing and AI that Canadian real estate agents, teams and brokerages run on — one connected system, one team. Start with a free 2-minute AI assessment."
- **Facebook About / long** (980 chars): "Real Estate's Digital Foundation." → "Most real estate website platforms stop at lead capture. We start there…" → what we build (websites with MLS and commercial data feeds; CRM and marketing automation; SEO and GEO incl. AI search; AI in every layer from NRG AI assessment to valuation tools) → "We're proven in production. Our founder, Narges Shahsavarani, built the platform first for her own practice, Ottawa Ideal Homes, before opening it to others." → free assessment at nrgtech.ca/nrg-ai, tailored plan within 24 hours, live demo, pay nothing until plan confirmed → "Built exclusively for Canadian real estate. Ontario, Canada."
- **Page details:** website https://nrgtech.ca · email info@nrgtech.ca · location Ontario, Canada (service area Canada) · category Software Company · action button **Learn more** → nrgtech.ca/nrg-ai.
- Flagged as still missing: a **Facebook cover photo at 820×312** (offered to match the LinkedIn cover) and **Instagram highlight covers**. **No answer in this chat.**

### 2026-10-21 17:45 — Ottawa Real Estate Show draw: flyer + entry page

**User asked:** "we are going to Ottaea real estate show this thursday October 22, and we have a booth for NRGtech. We're going to run a draw…" Participants scan a QR, enter name, email (mandatory), brokerage, phone etc. (optional). Prize: a free website (homepage, exclusive listing page, 3 blog posts, contact us, basic admin panel). Wanted (1) an A4 landscape flyer, (2) the page behind the QR to collect entries and run the draw after the show; once the winner is picked, "NRG AI would draft an email to him/her with a special code" to use in the NRG AI assessment for the free website.

**Claude did (part 1, flyer):** Read the RRI show-flyer memory and pipeline (`NRGTech-Trade-Show-Print`-style build with bleed, `segno` for QR, PyMuPDF previews), launched a subagent to map the worker's routing/D1/admin-auth/email conventions, and asked four clarifying questions via AskUserQuestion. Answers recorded: flyer states **"Name + date + booth"** for the event; **"List what's included, no $"** for the prize value (other two answers truncated in the transcript). Created `NRGTech-Show-Draw/_source/build_flyer.py`, generated `qr` SVG (version 3, 33×33), fixed a QR-SVG header mismatch, rendered, tightened wrapping, and **verified the QR by decoding it back out of the PDF preview** (needed a padded crop/quiet zone — OpenCV's detector returned '' on the tight crop) → decodes to `https://nrgtech.ca/draw`. Checked `/privacy` route exists for the fine print. Wrote `README-PRINTING.txt` and `DRAW-SPEC.md`.

Fine print Claude put on the flyer (user asked to confirm): entries close at show close; winner drawn Oct 23 and emailed within two business days; re-draw after 7 days of silence; no cash value; hosting and domain not included (later superseded by the Agent Essentials terms); **19+** (Ontario age of majority). Flyer carries "Ottawa Real Estate Show · October 22, 2026 / NRGTech · Booth 26".

**17:51 user correction:** "the 5 items included in the free website I shared with you was an example. I want you to make it more comprehensive. use the options in Solo Starter (change the name) for the package of the free website we offer." (Two "session limit · resets 3:20pm" stalls followed; user replied "Try again" twice.)

**Claude then:** Located `PRICING_CATALOG` in `nrg-ai/src/worker.js` (~line 2449): Solo Starter = 7 services at $3,600 setup + $100/month. Asked two questions; answers: package name **"Agent Essentials"**; winner gets **"Build free + 3 months of monthly (Recommended)"**. Rebuilt the flyer with the 8-item list (custom website, IDX/MLS® listing search, CASL-compliant lead forms, CRM setup, automated email + SMS follow-up, managed hosting and monitoring, content and data updates, technical support), new headline **"Win your whole online presence"**, fixed the list colliding with the fine print, re-verified the QR.

**Part 2, the live site:** Ran `nrg-ai/scripts/fetch_worker.sh` (pulled live `nrg-ai/src/worker.js`, 1,316,789 bytes, 8 bindings snapshotted). Studied `renderContactPage`, `getAdminChrome` nav, `handleNewsletterSubscribe`, route chain, `renderNrgAiPage`, finalize insert, `callClaudeModel`, ESLint config. Wrote the idempotent patch script **`nrg-ai/scripts/patch_show_draw.py`** (+41,501 bytes to worker.js); first run failed an anchor-uniqueness assertion because the NRG AI hero eyebrow appears in both the chat renderer and a fallback renderer — scoped the anchor to the chat renderer. Static gates: `scripts/syntax_check.sh <file>` (JavaScriptCore via osascript; needs an explicit path), `lint_routes.py` ("portal routes OK"), ESLint OK. Deployed via the mandatory **`nrg-ai/scripts/deploy_worker.sh`**; first attempt auto-rolled back on a transient connection reset in one journey step; retry passed. Smoke-tested live endpoints; found that a re-entry with blank optional fields wiped the brokerage → patched both worker.js and the patch script to COALESCE optional fields; redeployed (**JOURNEY TEST: PASS 33/33, DEPLOY OK**). Verified `draw_entries` rows via the D1 HTTP API (D1 database id `2be650e1-6b61-49ee-9d11-9e2fe4a8e3a7`, binding name `DB`; credentials loaded by `nrg-ai/scripts/env.sh` from `~/.config/nrgtech/credentials.env`). Click-tested the live form on a 375×812 mobile viewport in the browser pane (success panel shown). Tested the prize-code path on `/nrg-ai?code=…` (valid code shows banner "you won"; bogus/absent show nothing). Deleted all test rows (0 entries remaining). Updated `README-PRINTING.txt`, rewrote `DRAW-SPEC.md`, created memory `project_show_draw.md` + index entry, re-sent the two flyer PDFs.

**What shipped (live at the end of this turn, 18:09):**
- Public **`nrgtech.ca/draw`** + `POST /api/draw/enter`: name + email required; brokerage, phone, optional "what would you want your website to do for you?"; optional marketing opt-in (writes a `subscribers` row with the consent wording); honeypot drops bots; one entry per email (re-entry updates, never duplicates); auto-closes at `DRAW_CLOSES_AT` = 2026-10-23T03:59Z (11:59 pm Oct 22 Ottawa).
- New D1 tables `draw_entries`, `draw_results`, `draw_winner_emails`, created lazily by `ensurePrizeDrawTables`. **No new bindings** (the deploy gate's binding-count assertion would have blocked that).
- Admin **Draw** tab at **`nrgtech.ca/admin/draw`**: entry list + CSV export; "Pick the winner" draws a random winner + 2 runner-ups and records it in `draw_results` so a re-roll is visibly a re-draw; one-time prize code format `NRG-SHOW-XXXXXX` (e.g. `NRG-SHOW-K4QX7M`, ambiguity-free alphabet); "Draft with NRG AI" (claude-sonnet-5; system prompt forbids dollar figures and invention) → user edits → explicit **Send** via Resend. Nothing auto-sends.
- `/nrg-ai?code=…` validates the code against the winner entry, greets by name with a banner; `handleNrgAiFinalize` marks the code redeemed and links the proposal. **`renderNrgAiPage` became async** (DB lookup) — its call site now awaits it.
- Terms: full build free + first 3 months of ongoing services (hosting/monitoring, content & data updates, support), then standard monthly rate, cancellable; third-party costs (board feed, domain, CRM platform) at cost, no markup; **no dollar figure anywhere**.

**Asked of the user (18:09):** (1) open `nrgtech.ca/admin/draw` once before the show (needs his login — the only part Claude couldn't click through); (2) scan a printed flyer with his own phone; (3) read the fine print since it now publicly commits to the 3-month inclusion and the re-draw-after-7-days rule. **No reply in this chat.**

### 2026-10-21 22:43 — A5 internal booth brief

**User asked:** "review the pitch deck and make a one A5 page out of it, which is a great summary of the pitch deck (mainly who we are, what makes us different and what we offer). this is a doc for internal use. I want to give it to our staff in the exhibition to know how to present NRGTech when talking to visitors of our booth."

**Claude did:** Extracted the live deck's copy from worker.js (`PITCH_DEMO_DATA` ~11661, `PITCH_DECK_CSS` ~11784, `renderPitchDeckPage` ~12081 with `svcClusters`, `aiCards`, `segCards`, `diffCards`, `afterLead`, `team` arrays). Built `NRGTech-Booth-Brief/_source/build_brief.py`; first render overflowed to 2 pages (right column long, left column empty) → moved the "Always close the same way" box to the left column → 1 page, columns end together. Verified fonts embedded (IBMPlexMono SemiBold/Medium, Inter Regular). Wrote `NRGTech-Booth-Brief/README.txt`, updated memory, sent PDF + preview.

**Outcome (delivered):** `NRGTech-Booth-Brief/NRGTech-booth-brief-A5.pdf` (1 page, 302 KB) + `preview-booth-brief.png`. Content: an opening line to say verbatim ("most real estate websites stop when a lead comes in, we build what happens after"); one qualifying question ("who looks after your website and follow-up today?") to sort visitors into solo agent / team / brokerage; the five "after the lead arrives" steps; all 11 service categories in three clusters; four differentiators; three segments; three real clients (OIH, Pouya, Sonya); answers to the five questions visitors ask — on cost, **staff are told not to quote on the floor and to route to the assessment**; a fixed close (point at the draw QR → free NRG AI assessment). Two deliberate, reversible choices: **white background** (read at arm's length, staff self-print; dark version offered) and **marked internal** in the footer (keep off the visitor table). Two copies fit on A4 printed 2-up. Copy lives in `OFFER`, `DIFF`, `FLOW`, `PROOF`, `ASKS` lists in `build_brief.py`; the build prints the page count. Offered to add an internal pricing line if staff should carry real numbers — **no answer**.

### 2026-10-22 14:06 — Booth monitor slide (show day)

**User asked:** one landscape full-screen slide for a booth monitor, **light background**, communicating that NRGTech is "basically making a dedicated AI agent for realtors, which is exclusively and profoundly trained on Canadian/local real estate market and it is self-training itself over time"; this agent is the core of the digital foundation, connecting Website, custom-built CRM, marketing channels, email marketing, LMS/IDX etc. into a "full, comprehensive, 360 digital foundation and auto-pilot AI-driven agent" working with the realtor day-to-day — "the main concept of what differs us from just making a website". Must be understood instantly; two monitors (one shows the pitch deck, the other this slide); include a QR to the NRGTech website.

**Claude did:** Created `NRGTech-Booth-Slide/` with `_source/build_slide.py` (SPOKES/PILLARS + headline in `page_html`; `hub_svg()` draws six spokes feeding one hub, pulses travel inward, hub breathes), generated the site QR (version 3, 33×33), fixed labels colliding with connector lines (placed radially outward), decode-verified the QR from the PNG → `https://nrgtech.ca`. Browser pane couldn't open local files ("no open project folder"), so Claude screenshotted the animated HTML mid-motion via Chrome instead. Wrote `README.txt`, updated memory, sent the PNG.

**Outcome (delivered):**
- `NRGTech-Booth-Slide/NRGTech-booth-slide.html` — **the one to show**; open in Chrome fullscreen (Cmd+Ctrl+F Mac / F11 Windows); scales to any monitor; loops, no sound. **Keep `assets/` and `fonts/` beside it.**
- `NRGTech-Booth-Slide/NRGTech-booth-slide-1920x1080.png` — static fallback for image-only TVs.
- Message: headline "Not just a website. Your own **AI agent** for Canadian real estate." → hub diagram (NRG AI centre; spokes Website & IDX, Custom CRM, MLS/DDF, Marketing, Email & SMS, Analytics) → three pillars (Canadian by design · It learns every night · It works your day with you) → closer "Anyone can build you a website. We build the agent that runs everything behind it." QR bottom-right → https://nrgtech.ca.
- Light theme: bg `#f6f7f9`, teal ink `#1f7d90`, indigo `#6b79d6` (from the memory note).
- **Claim boundary (Claude's deliberate choice, flagged to the user):** the slide claims what is provably true today — grounded in live local MLS data, Canadian rules (CASL/PIPEDA) built in, valuation engine recalibrating nightly against real sales — and does **not** claim a model trained from scratch on Canadian data. The honest framing for staff ("built on a frontier model, grounded in live Canadian MLS data and Canadian compliance rules, recalibrating nightly against real outcomes") is in the README. Claude offered to use the stronger wording if the user says so knowingly. **No answer.** Also offered a portrait rebuild if the monitor is vertical — **no answer**.

### 2026-10-22 17:14 — Instagram Reel cover for the booth video

**User asked:** a cover for a Reel of the booth, "using the same colour theme you used for that one slide", sized for an Instagram Reel cover.

**Claude did:** Noted Reel covers are 1080×1920 but the profile grid crops to the centre square, so designed for both. Created `NRGTech-Social-Media/_source/build_reel_cover.py` (+ `reel-cover.html`, `reel-cover-crop.html`), iterated: hub graphic squashed by flex / headline too long → simplified; enlarged hub; eyebrow too close to crop edge and footer under Instagram's caption overlay → adjusted safe zones. Wrote `Reel-Covers/README.txt`, updated memory, sent both files.

**Outcome (delivered):**
- `NRGTech-Social-Media/Reel-Covers/NRGTech-reel-cover-1080x1920.png` — **upload this one**; leave Instagram's grid positioning centred.
- `NRGTech-Social-Media/Reel-Covers/NRGTech-reel-cover-grid-crop-1080x1080.png` — preview of the grid crop, **not for upload**.
- Copy: eyebrow "Ottawa Real Estate Show 2026 · Booth 26", headline "Inside our **booth**.", subline "Come and see the AI agent built for Canadian real estate", footer "Real Estate's Digital Foundation / nrgtech.ca".
- Layout rules: all key content inside the middle 1080×1080; wordmark above that square; footer ≥250 px off the bottom (clear of caption/audio/buttons overlay); hub mark has no spoke labels (unreadable at thumbnail).
- Claude offered to switch "Come and see" to something retrospective ("That was the show") if posting after the show; headline/event text are constants in `build_reel_cover.py`. **No answer.**

### 2026-10-22 17:46 — Reel caption + hashtags (last turn)

**User asked:** "now write a caption (and hashtags) for this reel to be posted on instagram."

**Claude did:** Re-read `PLAYBOOK.md` rules and the post log, then **logged the reel in the post log** so scheduled runs don't repeat the message (entry: `2026-10-22 | IG/FB (manual reel) | Booth video… "so you build websites?" — no, we build the AI agent behind the website… | Reel-Covers/ (cover)`).

**Outcome (copy delivered in chat):**
- **Main caption (post-show):** "Booth 26 at the Ottawa Real Estate Show. / The question we kept getting: 'so you build websites?' Not quite. / We build the AI agent behind the website — one system that connects your site, your MLS® listing search, your CRM, your marketing and your follow-up, with AI in every layer. Our valuation engine even checks its own accuracy against real sales every night. / A website is where a lead arrives. Everything that decides whether that lead becomes a client happens after. / Thanks to everyone who came by, asked the hard questions, and let us show it running live. / Curious what it would look like for your business? The free 2-minute AI assessment is in our bio — you'll get a tailored plan within 24 hours and a live demo before you pay anything."
- **Hashtags (7):** `#NRGTech #RealEstateTech #CanadianRealEstate #OttawaRealEstate #PropTech #RealEstateMarketing #AI` — no #REALTOR / #MLS (trademarked; playbook rule). Last line or first comment.
- **Alt text:** "The NRGTech booth at the Ottawa Real Estate Show, with the NRG AI diagram on screen: one AI agent connecting a realtor's website, CRM, MLS data, marketing, email and analytics." (written from the cover/booth setup; adjust if the video shows something else).
- **Short same-day version** (only while the show is on): "We're at Booth 26… come see it running. / Not just a website: the AI agent behind it… / Scan the code at the booth before the doors close tonight and you're in the draw for a complete website build. Email is all it takes."
- Wording notes: nightly self-checking attributed specifically to the valuation engine (a blanket "it trains itself every night" would overstate); no price anywhere. **Chat ends here; no user reply.**

---

## 3. Decisions and rules the user set

- **Chat scope:** "this chat is exclusively for NRGTech's social media accounts." (In practice it also absorbed the show-day booth collateral.)
- **Profile pic** must work for Instagram, Facebook and LinkedIn; a LinkedIn cover was required.
- **Weekly cadence:** one LinkedIn post "ready every wed morning", two Instagram/Facebook posts "every Monday and every Thursday morning", starting the week of Sept 22. "every time, we make a unique post with a new message to deliver (about our features, our services, etc.)"; every post "should be designed and have perfect and professional caption."
- **Show draw entry fields:** name and **email mandatory**; brokerage, phone etc. optional.
- **Prize package:** the five items first listed "was an example" — "make it more comprehensive. use the options in Solo Starter (change the name)". Chosen name: **"Agent Essentials"**. Winner gets **"Build free + 3 months of monthly"**.
- **Flyer content answers:** event line = "Name + date + booth"; prize value = "List what's included, no $".
- **Winner flow:** when the winner is picked "NRG AI would draft an email to him/her with a special code" to use in the NRG AI assessment.
- **Booth brief:** "a doc for internal use" for staff — "who we are, what makes us different and what we offer", one A5 page, from the pitch deck.
- **Booth slide:** landscape, full screen, **light background**, one slide, must be instantly understood, QR to the NRGTech website; message = dedicated AI agent for realtors, Canadian/local-trained, self-training, core of the 360 digital foundation connecting Website / custom CRM / marketing / email / LMS(MLS)/IDX; "the main concept of what differs us from just making a website".
- **Reel cover:** same colour theme as the booth slide; Instagram Reel cover size.
- **Standing rules Claude applied and the user did not contest (from the PLAYBOOK / launch kit):** no prices, no "starting at"; no invented stats or testimonials; only features that actually exist; one CTA per post (nrgtech.ca/nrg-ai; IG says "link in bio"); no #REALTOR / #MLS hashtags; website colours and fonts; confident plain-spoken second-person voice; 5–8 hashtags.
- **Deploy rule honoured:** nrgtech.ca deployed only via `nrg-ai/scripts/deploy_worker.sh` (ESLint + journey test + auto-rollback).

---

## 4. Deliverables produced

All paths relative to `/Users/roozbeh/NRGTech Website-Code-Claude/` unless noted. No claude.ai artifact URLs appear in this chat (files were sent via SendUserFile).

**Social identity (2026-09-21)**
- `NRGTech-Social-Media/NRGTech-profile-dark-1080.png` (primary), `NRGTech-profile-light-1080.png`
- `NRGTech-Social-Media/NRGTech-LinkedIn-company-cover-1128x191@2x.png`, `NRGTech-LinkedIn-personal-banner-1584x396@2x.png`
- Source: `NRGTech-Social-Media/_source/build.py` + the four `.html` templates, `fonts/`, `assets/`, `wordmark-teal-hires.png`
- LinkedIn company-page copy (tagline, About, specialties) — in chat only (Sept 21 17:38)
- IG bio options A/B/C + FB intro/short/About — in chat and in `NRGTech-Social-Media/NRGTech-Social-Copy.md` sections 2–3 (from the General chat)

**Recurring posts (2026-09-22)**
- `NRGTech-Social-Media/Weekly-Posts/PLAYBOOK.md`
- Scheduled tasks: `~/.claude/scheduled-tasks/nrgtech-ig-fb-posts/SKILL.md` (Mon+Thu 07:00), `~/.claude/scheduled-tasks/nrgtech-linkedin-post/SKILL.md` (Wed 07:01)
- Output folders `NRGTech-Social-Media/Weekly-Posts/<date>-<channel>-<slug>/`

**Show draw (2026-10-21)**
- `NRGTech-Show-Draw/NRGTech-draw-flyer-A4-landscape-PRINT.pdf` (with bleed, 11.943×8.513 in, ~391 KB), `NRGTech-draw-flyer-A4-landscape-NO-BLEED-trim-size.pdf` (11.693×8.263 in), `preview-draw-flyer.png`
- `NRGTech-Show-Draw/README-PRINTING.txt`, `NRGTech-Show-Draw/DRAW-SPEC.md`
- `NRGTech-Show-Draw/_source/build_flyer.py` (+ assets incl. draw QR svg)
- `nrg-ai/scripts/patch_show_draw.py` (idempotent worker patch)
- Live: `https://nrgtech.ca/draw`, `POST /api/draw/enter`, `https://nrgtech.ca/admin/draw`, `/nrg-ai?code=…`
- Memory: `~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/project_show_draw.md`
- *(On disk now, not from this chat: `NRGTech-Show-Draw/draw-entries-2026-10-22.csv` — an export presumably made after the show in another session.)*

**Booth brief (2026-10-21)**
- `NRGTech-Booth-Brief/NRGTech-booth-brief-A5.pdf`, `preview-booth-brief.png`, `README.txt`, `_source/build_brief.py`

**Booth slide (2026-10-22)**
- `NRGTech-Booth-Slide/NRGTech-booth-slide.html` (animated), `NRGTech-booth-slide-1920x1080.png`, `README.txt`, `_source/build_slide.py`, `assets/`, `fonts/`

**Reel cover + caption (2026-10-22)**
- `NRGTech-Social-Media/Reel-Covers/NRGTech-reel-cover-1080x1920.png`, `NRGTech-reel-cover-grid-crop-1080x1080.png`, `README.txt`
- `NRGTech-Social-Media/_source/build_reel_cover.py`, `reel-cover.html`, `reel-cover-crop.html`
- Caption, hashtags, alt text, short same-day variant — in chat only; reel logged in `PLAYBOOK.md` post log

**Memory notes:** `project_nrgtech_social_media.md` (created Sept 21, updated Sept 22 and Oct 22), `project_show_draw.md` (created Oct 21, updated Oct 21 night and Oct 22), both with MEMORY.md index entries.

---

## 5. Facts learned

**Accounts / platforms**
- NRGTech socials (from the memory note, set up in the General chat): Instagram `@nrgtech.ca`, LinkedIn `/company/nrgtechca/`, Facebook page `facebook.com/people/NRGtech/61550880715941/`; linked under "Follow Us" in the site footer (`FOOTER_HTML`).
- LinkedIn limits used: tagline 120, About 2,000; Instagram: name 64, bio 150; Facebook: intro 101, short description 255.
- LinkedIn company cover: profile logo overlaps the bottom-left of the cover → keep it empty. Instagram Reel cover 1080×1920; profile grid crops to the centre 1080×1080; caption/audio/buttons overlay the bottom ~250 px during playback.
- Scheduled tasks are local: run only while the Claude app is open; first run may ask permissions for Chrome and file saves.

**Event**
- Ottawa Real Estate Show, Thursday October 22, 2026; NRGTech Booth 26; two monitors in the booth (one runs `nrgtech.ca/pitch`, the other the slide). Draw closes at show close (hard stop 2026-10-23T03:59Z); winner drawn Oct 23; 19+ (Ontario age of majority).

**Pricing / product**
- `PRICING_CATALOG` lives in `nrg-ai/src/worker.js` (~line 2449; `services[]` with `solo`/team pricing, `tiers[]`). **Solo Starter = 7 services, $3,600 setup + $100/month** (internal; never printed). Its two monthly services: managed hosting + uptime monitoring, and content & data updates. Renamed **Agent Essentials** for the draw only (note: the later NRGTech-Offer-2027 work also used "Agent Essentials" as the renamed Solo Starter).
- Third-party costs (board MLS feed, domain, CRM platform fee) are billed at cost, no markup.

**Code / infra**
- Live worker is fetched with `nrg-ai/scripts/fetch_worker.sh` (writes `nrg-ai/src/worker.js`, snapshots bindings → 8 bindings at the time). Credentials via `nrg-ai/scripts/env.sh` reading `~/.config/nrgtech/credentials.env` (never prints values).
- Gates: `nrg-ai/scripts/syntax_check.sh <file.js>` (JavaScriptCore via osascript, reads from disk, no ARG_MAX issue — must pass an explicit path), `lint_routes.py`, `eslint_check.sh`, then `deploy_worker.sh` (journey test 33 steps at the time; auto-rollback on failure; transient connection resets can fail a step — just retry).
- D1 database for nrgtech-site: binding `DB`, id `2be650e1-6b61-49ee-9d11-9e2fe4a8e3a7`; tables are created lazily with `CREATE TABLE IF NOT EXISTS` idioms (e.g. `nrg_ai_events` precedent). New tables: `draw_entries`, `draw_results`, `draw_winner_emails`.
- Worker file sizes at the time: `nrg-ai/src/worker.js` 1,316,789 bytes; OIH `worker.js` 6,740,233 bytes.
- `renderNrgAiPage` is now **async** (prize-code DB lookup); the NRG AI hero eyebrow markup exists twice (chat renderer + fallback), so patch anchors must be scoped.
- Winner email drafting uses `callClaudeModel` with claude-sonnet-5; sending goes through Resend.
- Pitch deck code: `PITCH_DEMO_DATA` ~11661, `PITCH_DECK_CSS` ~11784, `renderPitchDeckPage` ~12081 (arrays `svcClusters`, `aiCards`, `segCards`, `diffCards`, `afterLead`, `team`).
- Pipeline conventions for print/social: Python build scripts → HTML template → headless Chrome screenshot / PDF; `segno` for QR SVGs (version 3, 33×33 for short URLs); PyMuPDF (`fitz`) for previews and font-embedding checks; QR decode verification needs a padded crop (quiet zone) or OpenCV's detector returns ''. Browser pane cannot open local `file://` pages without an open project folder — screenshot via Chrome instead.
- `cat -A` is not available on macOS (`cat: illegal option -- A`) — came up twice.

**People / companies**
- Narges Shahsavarani — founder, Ottawa Ideal Homes (OIH), the production proof point. Real clients cited on the booth brief: OIH, Pouya, Sonya.

**Gotchas / bugs found**
- Light profile PNG had a 1-px blank strip on two edges (fixed in build.py).
- Draw re-entry with blank optional fields wiped previously saved brokerage → fixed with COALESCE.
- Flyer list collided with fine print after expanding to 8 items → tightened left column.
- Booth brief overflowed to 2 pages → moved close box to the left column.
- Slide labels collided with spokes → radial placement. Reel cover hub squashed by flex, headline too long for thumbnails → simplified.

---

## 6. Open items / pending at the end of this chunk

1. **Profile icon + LinkedIn covers**: user never confirmed they were uploaded to Instagram/Facebook/LinkedIn.
2. **LinkedIn company copy** (tagline/About/specialties): not confirmed applied; Claude's offer to add a city (business plan only says Ontario) unanswered.
3. **IG bio / FB description**: user did not pick option A/B/C or confirm applying any of it.
4. **Facebook cover photo 820×312** and **Instagram highlight covers** — flagged missing on Sept 25, offered, never requested.
5. **Scheduled tasks**: first-run permission approval ("Run now") and whether the user actually posts the generated content — never confirmed in this chat; the missed Monday Sept 21 post Claude offered to generate on demand — no answer. (Run folders exist on disk through 2026-10-21, so the tasks are producing output.)
6. **`nrgtech.ca/admin/draw`** — the user was asked to open it once before the show (needs his login); not confirmed here. Running the draw on Oct 23, drafting/sending the winner email, and the winner's redemption via `/nrg-ai?code=…` all happen after this chat (a `draw-entries-2026-10-22.csv` now exists on disk, suggesting the entries were exported elsewhere).
7. **Flyer fine print** — user was asked to confirm the public commitments (3-month inclusion, re-draw after 7 days, 19+, no cash value); no reply. Also asked to scan a printed copy with his phone.
8. **Booth brief**: offered a dark-brand version and an internal pricing line for staff — no answer.
9. **Booth slide**: Claude deliberately softened the "exclusively trained on Canadian data / self-training" claim to what is provably true and asked the user to decide knowingly whether to use the stronger wording — no answer. Portrait rebuild offered if the monitor is vertical — no answer.
10. **Reel cover**: offered a retrospective headline variant ("That was the show") if posted after the show — no answer. Whether the reel was posted, and with which caption (main vs. same-day short), is unknown.
11. From the earlier social-media memory: the user has not confirmed the launch-kit posts (`Facebook-Instagram-Posts/`, `LinkedIn-Post/`) were posted, and there is no Facebook cover or story set yet.

---

## 7. Anything unclear

- The AskUserQuestion result at 2026-10-21 17:47 is truncated in the transcript after the first two answers ("Name + date + booth"; "List what's included, no $"); the remaining two questions/answers (likely about entry fields/consent and winner-email handling) are not visible — their effect is only inferable from what Claude built (CASL opt-in, drafted-not-sent email).
- Several tool results are truncated (worker map subagent report, journey-test output, browser-pane steps), so exact intermediate details (e.g. the full list of 33 journey steps) are not in the chunk.
- The chat says "two monitors… one of them showing the pitch deck" — consistent with memory, but which laptop/TV drives each was never stated.
- The "session limit · resets 3:20pm" stalls on 2026-10-21 (17:51–17:54) interrupted the flow but no work was lost.
- The user wrote "Ottaea real estate show" (typo for Ottawa) and "LMS/IDX" (presumably MLS/IDX); Claude treated both as Ottawa / MLS.
- It is implied but not stated that the PLAYBOOK's "no #REALTOR/#MLS" and "no prices" rules were inherited from the General chat's launch kit rather than set explicitly in this chat.
