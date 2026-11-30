# Narges's test results (guide: `2026-11-25-narges-test-guide.md`)

Recorded by Lux. Status per item: pass / fail / not tried yet. Her words quoted; Lux's notes marked.

## Part 2 · Website admin

| # | Item | Status | Her words / notes |
|---|---|---|---|
| 12 | CMA attached to client emails (Bill Meyer / 813 Maplecrest) | **PASS** (Narges, 2026-11-25) | "I just checked B1 and confirmed it works." |
| 13 | NRG Agent CMAs inside the admin (251 Tofino inquiry, Documents section) | **not found yet** (Narges, 2026-11-25) | "I cannot find B2, can you provide detail instruction for me." Lux re-explained: small grey DOCUMENTS heading between the inquiry content and Activity (same card on a Subscriber's details). Awaiting retry. |
| Video Studio | Persona prompt box, "Red Diamond" check (Rome request) | **skipped by her** (Narges, 2026-11-25) | "C: no need to do anything with Video studio now." |

### Feature request from item 12 (Narges, 2026-11-25) — admin, Edit & Regenerate comparable-sales table
"regarding B1, as a gent i want to be able to have a hyper link on each address that listed as part of CMA collection and see the actual detail of the property when i open the file . For example 825 Keelling Ave in the list/picture need to have a link to show the detail of the property."
Screenshot: `2026-11-25-narges-cma-comps-hyperlink-request.webp` (Bill Meyer inquiry, Version 2 estimate $1,075,000, Comparable Sales table: 825 Killeen Ave, 2110 Honeywell Ave, 2045 Saville Row, 878 Dunlevie Ave, 949 Kingsmere Ave). Lux reading: she wants each comparable address to be a link that opens the property's details, both in the admin table and ("when i open the file") in the CMA PDF.

## ShowingTime samples (Narges, 2026-11-25)
Her words: "For item D, I have attached some sample emails for feedback received, are you connected to showingtime apps?"
- She uploaded **2 .eml files in the Lux chat** (not a OneDrive folder): FEEDBACK RECEIVED for 388 Clearpath Private (2025-08-13) and 251 Tofino Private (2026-10-08). Saved in `_team/reports/2026-11-25-showingtime-samples/` with a README. Both contain one-click ShowingTime login links: keep local, never forward or commit to a remote.
- OneDrive folder "ShowingTime-samples": not created (she used the chat instead).
- Lux told her: no direct link to the ShowingTime app; the feature works from the ShowingTime emails in her mailbox; question passed to Rome to confirm.

### Two feature requests she attached to item D (Narges, 2026-11-25), her words:
"here are the 2 features that need to be added to the admin panel, When a ShowingTime feedback request comes in, auto-write a personalized email to the agent who did the showing, 2 hours after the showing and 2. Weekly report for seller clients. Generate a weekly report for each seller client showing the number of showings (and showing feedback), a market update for their area, and other useful info like new competing listings and recent sales nearby."
Lux note: she says "admin panel"; these match the NRG Agent seller-automation work Rome's team has in progress. Not explained to her beyond "passed to Roozbeh's team". Routed to Rome.

## Part 1 · NRG Agent app — not tried yet
## Part 3 · Public website — not tried yet
## Part 4 · Her questions — not tried yet

## Rome's answers relayed to Narges (2026-11-25)
- ShowingTime: no direct app connection; NRG Agent reads the ShowingTime emails arriving in her Outlook; her two samples are with the team to tune that reading.
- Her requests 2 and 3 (feedback email 2 h after a showing, weekly seller report) are already built in NRG Agent (test guide item 11: "Turn on seller updates for [address], MLS® [number], seller [name]" in Chat; drafts on Today). ShowingTime-email feedback notes start once tuning on her samples is done.
- Request 1 (comparable addresses as links in Edit & Regenerate + CMA PDF) noted for Roozbeh as a new small admin improvement.
- Video Studio: nothing to do now. Item 13 retry still awaited.

## Update (Narges, 2026-11-27)

| # | Item | Status | Her words / notes |
|---|---|---|---|
| 13 | NRG Agent CMAs inside the admin (251 Tofino Documents card) | **FAIL** (Narges, 2026-11-27) | "Q1 failed, here is the scenario, I asked NRG agent to generate a CMA for me for 251 Tofino Private, saw the CMA I can open, download and email the CMA but cannot edit the CMA, Also this request dosen't show up on my Ottawa Ideal home dashboard". Lux reading: (a) the NRG Agent-made 251 Tofino CMA does not appear in the admin Documents card ("dashboard" = OIH admin); (b) new request: she wants to EDIT a CMA inside NRG Agent (open/download/email work). Not fixed or explained by Lux; routed to Rome. |
| Blog 225 | Last line → "Start with a free Home Evaluation" linked to /home-evaluation | **DONE + verified live** (Narges, 2026-11-27; Lux checked ottawaidealhomes.ca/blog/why-isnt-my-ottawa-home-selling) | "Q5 done". Live HTML: `Start with a free <a href="https://ottawaidealhomes.ca/home-evaluation">Home Evaluation</a>`. |
| Today page | F4 phone preview | confirmed again | "f4 today phone for narges, confirmed" |
| Headshot | Option D | confirmed again | "Headshot option: D" |

## ShowingTime (Narges, 2026-11-27)
- "I changed my showingtime email to narges@ottawaidealhomes.ca" → DONE by her (not verifiable by Lux until the next ShowingTime email lands in that mailbox).
- Confirmed / rescheduled / cancelled sample emails: still to come.
- She wrote a spec: "for the showing time process map, I have created an artifact for you, attached in this message and you can share with Roozbeh to develop that" → saved as `_team/reports/2026-11-27-narges-showingtime-spec.md` ("NRG Agent — ShowingTime AI Automation, Functional development specification for Claude": email-only integration, 8 modules, feedback email at end+2h from the listing agent's mailbox, 48 h follow-up default, data model, acceptance tests). Routed to Rome.

## Google Business Profile (item 4)
- 2026-11-27: she said "ok, got it"; Lux starting her on the postcode step; photo/description/Persian post to be delivered through Lux (Rome approved 2026-11-26). Nothing done on Google yet.

## 2026-11-29 (Narges): 18-item to-do list for Roozbeh's team
Verbatim list + 3 screenshots in `_team/reports/2026-11-29-narges-todo-list/`. From the screenshots: NRG Agent counted 63–64 new listings in 24 h vs Market Watch 66; active count given as "63 (listed in that window)"; sold conditional "not reliably in this feed" vs Market Watch Sold Cond 30; sold 28 matches Market Watch. Check-in answers (Persian, Google, NRG Agent items, ShowingTime, FUB stage) still outstanding.

## 2026-11-29 (Narges, later): re-sent earlier answers + 5 ShowingTime samples
- She re-pasted her 2026-11-24/25 answers (11 confirmations, follow-up Option 2 / Royal LePage / Mon–Fri / Crema house / no Richard Robbins, Today page panels, B1 pass + comps-link request, B2 not found, Video Studio skip, ShowingTime features). All were already recorded in `narges-answers.md` and this file; nothing new in that text.
- NEW: 5 ShowingTime .eml samples (requested, confirmed, rescheduled, declined/reschedule-required, feedback-requested as buyer's agent) saved in `2026-11-25-showingtime-samples/` (README updated). That covers the confirmed/rescheduled/cancelled-type samples Rome asked for (no plain CANCELLED yet).
- Still outstanding from her: check-in Q1–Q10 + Wednesday meeting date/with whom (see Lux's message of 2026-11-29).

## Google Business Profile walk-through (Narges, 2026-11-29)
- Postcode → K2A 1C8: **done** ("postcode done"). No re-verification reported. Pending Google review.
- Logo + cover photo → photo D square: **done** ("photo done"), pending Google review.
- Description (698 chars, Rome's final text) pasted: **done** ("description done"). Languages attribute: Persian/Farsi not offered by Google for this business type; left unchanged.

- 2026-11-29 21:21 GBP step 4 Persian post published ("Post done", Narges, 2026-11-29). Next: duplicate pin (Guide B), review link, photo check, directory fixes C1-C4.

- 2026-11-29 21:26 GBP step 5 review link received (Narges, 2026-11-29): https://g.page/r/CUVZu59SwdFeEAE/review

- 2026-11-29 21:27 Item 13 (Documents card on 251 Tofino inquiry, Inbox → Test): PASS, confirmed by Roozbeh 2026-11-29 (4 NRG Agent reports under DOCUMENTS after a full admin reload). Narges need not retry. Rome: a new "NRG Agent" admin section listing all her NRG Agent documents is built, publish pending.

- 2026-11-29 21:30 GBP step 6 photo check done ("photoes done", Narges, 2026-11-29). Next: duplicate pin report.

- 2026-11-29 21:37 GBP step 7 duplicate pin reported (Narges, 2026-11-29, from desktop Maps): "Narges Shahsavarani:Royal LePage Team Realty" → Suggest an edit → Duplicate of another place → right location = Ottawa Ideal Homes by Narges Shahsavarani (5.0, 7 reviews) → Submit. Screenshot verified before submit. Google decision pending (check Your contributions → Edits in ~2 weeks). Next: directory fixes C1–C4.

- 2026-11-29 21:41 C1 IranianAgent.com fix DONE (Narges, 2026-11-29). C2: Narges says she can fix realtor.ca (Board photo) herself; royallepage.ca items (add English, YouTube link, remove P.Eng.) still open, asked her whether she does them in rlpNetwork or sends the office email. Photos (tall + square) sent to her.

- 2026-11-29 21:57 C3 PersianAgent.org change request submitted via Suggest an edit / contact form (Narges, 2026-11-29): phone 613-263-4943 only, new photo, OIH email, K2A 1C8, Persian spelling. Awaiting their reply. Remaining: C4 PAND email + royallepage.ca items (English, YouTube, P.Eng.).

- 2026-11-29 22:01 C4 PAND request submitted (Narges, 2026-11-29). GOOGLE + DIRECTORIES JOB COMPLETE except: royallepage.ca items (add English, YouTube @ottawaidealhomes, remove P.Eng.) and realtor.ca/Board photo, which Narges said she will do herself; re-check all pages ~2026-12-13.

## Admin-redesign questions (Narges, 2026-11-29)

- **Q1 (where a buyer showing booking goes), verbatim:** "goes to Showingtime app, but you can see 2 emails in my mailbox when i send the request, one showing request submitted and one showing confirmed. as requested all the emails from now one will come to my narges@ottawaidealhomes.ca, see samples attached, also see attached for my sample emails and showingtime flow"
- Re-uploaded with it: the ShowingTime spec (byte-identical to `_team/reports/2026-11-27-narges-showingtime-spec.md`) and four .eml samples (SHOWING REQUESTED 10/31, SHOWING RESCHEDULED 10/14, SHOWING CONFIRMED 10/13, DECLINED: RESCHEDULE REQUIRED 10/16) already redacted into `nrg-ai/scripts/fixtures/showingtime/real/` R03–R07; nothing new saved.
- Q2–Q5, Wednesday meeting, NRG Agent checks 1–11, CANCELLED sample, royallepage.ca route: still open.
- **Q2 (pre-approved / active buyer in FUB), verbatim:** "I do not mark that in FUB, no need to do that. If i need to i can always add a note for each client"
- **Q3 ("remove" an inquiry), verbatim:** "by remove inquiry, i mean if i answer any inquiries from my other email instead of admin dashboard, i want to be able to either archive or move it to closed or test"
  (Lux reading: not deletion; she wants a quick way to file an inquiry she handled outside the admin as Archived, Closed or Test.)
- **Q4 (Today page urgency words), verbatim:** "Urgent / Today / When you can"
- **Q5 (CMA label for a comparable she adds herself), verbatim:** "Agent-supplied sale"
- **Q6 (Wednesday meeting), verbatim (Narges, 2026-11-29):** "Wednesday meeting: is with Tulip team at Remax office and its very important, they have a big team and we need team Mockup for that meeting to show them" (Lux: date assumed Wed 2 Dec 2026, time not given; she wants the NRG Agent Team mockups ready to show. Relayed to Rome.)
- **Q8 (ShowingTime at new address / CANCELLED sample):** Narges considers this answered by her Q1 reply (address changed, all future ShowingTime emails go to narges@ottawaidealhomes.ca; samples already supplied). CLOSED on her side; the team takes the first real emails that arrive at the new address, no separate CANCELLED sample requested.
- **Q9 (royallepage.ca: English, YouTube link, remove P.Eng.; realtor.ca/Board photo):** "already fixed" (Narges, 2026-11-29, done herself). Team to verify live on the ~2026-12-13 re-check.
- **Q6 addendum:** Wednesday meeting time = 11:30 am (Narges, 2026-11-29). Wed 2 Dec 2026, 11:30 am, Tulip team, RE/MAX office.

## NRG Agent checks 1–11 (Narges, 2026-11-29, verbatim)

1. Sales count: PASS
2. PASS
3. PASS
4. PASS
5. PASS
6. PASS
7. Archive email: "Fail, see pictures attached, I cannot archive Sharaf email" — screenshot `2026-11-29-narges-admin-inbox-no-archive-fub.webp` shows the WEBSITE ADMIN Inbox, not the NRG Agent app: Charaf (FOLLOWUP BOSS · NEW) has Reply by Email / View in FollowUp Boss / View Full Details / HAIPA and NO Archive or Move to Test, while bill meyer (Home Evaluation) has Archive + Move to Test. Two findings: (a) item 7 not yet tested in the NRG Agent app (Today tab inbox); asked her to retry there. (b) Real admin gap: Follow Up Boss-sourced inquiries lack Archive / Move to Test / status controls, which is exactly her Q3 ask.
8. PASS
9. PASS
10. "I saw lots of names under my client section, see pictures attached, where are they coming from and i do not see a tag for them . FAIL" — screenshot `2026-11-29-narges-nrg-agent-clients-list.webp`: Clients list full of "subscriber · nurture" rows (Nitasha, Mitra, Jordan, Jonas, Jennifer, Farzin, Fady, Elissa, Ehsan ×2, Derek…). Lux reading from code: these are the Mailchimp newsletter import (kind subscriber, stage nurture, tag Newsletter) so a later email from them is recognised. The actual test (add a new client with email → FUB tag "NRG Agent") was not run. UX point for the team: the list needs a filter/section so newsletter subscribers do not swamp her real clients, and the tag should be visible.
11. "I do not understand this item" — Lux re-explained seller updates in plain words; result pending.
Sold-prices (VOW) account: not answered yet.
- **7 retried in the NRG Agent app (Today tab inbox): PASS** ("archive email passed on NRG agent", Narges, 2026-11-29). The admin-side gap (no Archive / Move to Test on Follow Up Boss inquiries) stands as a separate bug.
- **10 (Narges, 2026-11-30):** "added G smith in NRG agent but cannot find it in FUB". Lux note: per project memory the NRG Agent → Follow Up Boss write-back is built but switched OFF per tenant (default OFF, Roozbeh to turn on), so this is expected, not a bug; "G smith" is a TEST contact to clean up (Narges to tell NRG Agent to delete it, or Tech). Needs Roozbeh: turn write-back ON for tenant 1 before she retests.
- **10 correction (Rome, 2026-11-30):** FUB write-back has been ON for tenant 1 since 2026-11-25; "G Smith" (Test@testing.com) was created 05:01 UTC and is queued for the 5-minute sync, expected in FUB within ~10 min tagged "NRG Agent". Narges asked to recheck FUB in 10–15 min, NOT delete in NRG Agent before it shows, then delete in both NRG Agent and FUB. Result pending.
- **11 Seller updates:** "pass for now untill I get more data" (Narges, 2026-11-30). Turned on via Chat for 251 Tofino; report content to be judged once real showings/data accumulate.
- **10 Clients → Follow Up Boss: PASS** ("item 10 confirmed", Narges, 2026-11-30): G Smith arrived in FUB. Cleanup: she is to delete G Smith (Test@testing.com) in NRG Agent and in FUB. SCORE: 10 of 11 PASS, item 11 provisional pass. Open: VOW account yes/no; UX asks from item 10 (filter newsletter subscribers, show tag, duplicate Ehsan); admin bug from item 7 (no Archive/Move to Test on FUB inquiries).
- **Sold-prices (VOW) account (Narges, 2026-11-30):** "i do have an account with my personal email, what do you want me to test for this part?" Lux asked for: (a) sign in at /vow-access with that account and open a sold listing; (b) optional Forgot password test. Result pending.
- **VOW Forgot password: PASS** ("forgot password pass", Narges, 2026-11-30). Sign-in + sold price visible: not stated separately (implied by having completed a reset); asked her to confirm.
- **VOW sold-price check (Narges, 2026-11-30):** signed in; asked HAI "sold house on Palsen st, ottawa for the past 12 months" → HAI: no sold houses for Palsen, suggests spelling/neighbourhood (screenshot `2026-11-30-narges-hai-palsen-no-sold.png`). Tech asked to check feed vs HAI lookup (data gap or bug). Narges given the simpler test: Search → Sold → open a listing → sold price visible.
- Narges (2026-11-30): "for Palsen st ottawa, i know there was properties sold on that street in the past 12 months" → strengthens the HAI finding (bug or feed gap, Tech checking). She opened /listings (her own past listings) for the sold test; redirected to /search?status=Closed where signed-in VOW users see "Sold $…" on each card.
- **VOW sold prices on /search?status=Closed: PASS** ("sold price showed correctly on the website", Narges, 2026-11-30). Only open thread from the test: HAI Palsen St answer wrong (Tech investigating). NARGES TEST GUIDE: ALL ITEMS NOW ANSWERED.
- **HAI Palsen St verdict (Tech, 2026-11-30): HAI lookup BUG, not a data gap.** HAI's sold-search tool only accepts property type / area / beds / baths; a street name is geocoded as a route, so it falls back to a citywide page and keeps only rows whose city or MLS area contains the word, which a street can never match → every street query returns 0. OIH D1 nightly sold cache shows 24 closed sales within 600 m of Palsen in 18 months, 5 within 90 m of the street (e.g. X13735610 2026-09-02 $850,000; X13785162 2026-09-15 $945,000). Proposed minimal fix for Rome to route: add an optional `street` input to the HAI sold-search tool in worker.js, pass it as `addressQuery` (q=) and post-filter on address, mention street lookups in the HAI prompt, add a smoke check for q=Palsen. No code changed, nothing deployed. Tech could not run the feed query directly (OIH key is a Cloudflare secret only; an attempt to read the NRG Agent tenant copy was refused by permissions, correctly, and will not be retried).
- **G Smith cleanup (Narges, 2026-11-30):** deleted in FUB. In NRG Agent, Chat told her to use the Clients tab, but the client card has no Remove/Archive button (screenshot: lead · new · CASL unknown, FUB block, Owner, To-dos, Notes, Ask NRG Agent). Cause: the client archive/delete chat tool + cards (archive_client in b0_team.js, "Client archived"/"Delete client?" cards in b0_agent_client.js, built 2026-11-29) are NOT in the live app.js (0 matches live, 3 in source). Needs a deploy via nrg-ai/scripts/deploy_worker.sh. Routed to Rome. G Smith stays in her list until then (harmless).
- Rome (2026-11-30): client archive/delete is in the combined NRG Agent update, built + QA-cleared, waiting only for Roozbeh's deploy OK; Rome deploys and tells Lux, then Narges retries "Delete G Smith".

- Rome (2026-11-30): NRG Agent update LIVE. Narges told to close/reopen the app (or tap "NRG Agent was updated · Reload"), then "Delete G Smith" in Chat + confirm card, or Clients → G Smith → Archive → Delete permanently. Also live: market questions as short tables, CMA edits by chat, comparable links to her site, ShowingTime emails recorded (feedback notes still drafts). Awaiting her pass/fail.

## Tulip Team pitch (Rome → Lux, 2026-11-30)
- Scope extension (Roozbeh, 2026-11-30, in Rome's chat): "I checked the Tulip Team pitch. send it to Lux so Narges would see it and confirm it." Covers delivering the pitch and her reply only.
- Delivered to Narges: _checks/preview/nrg-agent-team-pitch.pdf (+ 1280 and 390 PNGs). Awaiting "confirmed" or changes (Wed 2 Dec 11:30 am, Tulip team, RE/MAX).

- Rome (2026-11-30): HAI Palsen St sold-search fix LIVE. Narges asked to retest: sign in on ottawaidealhomes.ca (confirm email via "Send the link" if asked, one-time), ask HAI "sold houses on Palsen St, Ottawa, past 12 months"; expect sale cards incl. two from Sept 2026. Also told: CMA comparables now clickable links; new "NRG Agent" section in her admin. Question asked: is Sina Naderi Shahi the seller of 251 Tofino Private (weekly update draft linked to him)? Awaiting her answers.
- Narges (2026-11-30), verbatim: "Tulip team pitch confirmed" → CONFIRMED, no changes. Relayed to Rome.
- Narges (2026-11-30), verbatim: "sold house on Palsen confirmed, and yes SIna is the seller for 251 Tofino Private" → HAI Palsen St sold search PASS; Sina Naderi Shahi confirmed as seller of 251 Tofino Private (Narges, 2026-11-30). Relayed to Rome. Still open: G Smith delete.

## Jack Smith + WhatsApp templates (Rome → Lux, 2026-11-30, Roozbeh's OK)
- Asked Narges: (1) NRG Agent test client "Jack Smith" (no email/phone): keep or delete ("Delete Jack Smith" in Chat if test). (2) Shown the 8 WhatsApp templates from _team/reports/2026-11-30-whatsapp-templates.md (7 + appendix oih_new_lead_reply) as plain text; asked "approve as written, or what to change?". Awaiting her answers; relay both together verbatim.
- Narges (2026-11-30), verbatim: "Delete Jack Smith its a test" → Jack Smith = test, to delete. Told her to say "Delete Jack Smith" in NRG Agent Chat and confirm (same flow as G Smith). WhatsApp answer still pending; relay both together per Rome.
