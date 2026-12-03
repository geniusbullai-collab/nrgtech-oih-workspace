> **FROZEN 2026-12-03** — copied verbatim into `.claude/memory/status_cross_project.md`, which is the live copy now.

# Roozbeh's step queue — kept by Rome (one step at a time, 2026-11-25)

Rule: Roozbeh stays in the Rome chat. Rome gives ONE step, waits for his reply, then the next. Deploy commands from task chats jump the queue when ready (one at a time).

| # | Step | From | State |
|---|---|---|---|
| 1 | Upgrade OIH Cloudflare to Workers Paid (US$5) — guide `_team/reports/2026-11-24-oih-workers-paid-upgrade-guide.md` | CPU chat | DONE 2026-11-25 ("Upgraded") |
| 2 | OK to deploy chat 2's NRG Agent release (document viewer, auto-refresh, inbox archive, Team page, lead hand-over; FUB write-back stays off). On yes, Rome runs `_team/briefs/2026-11-23-narges-feedback/02-deploy-runbook.md` from the Rome session | chat 2 | DONE 2026-11-25 ("Yes, deploy"; live build 2026-11-25T00:26:08Z) |
| 3 DONE 2026-11-25 | Cloudflare AI Crawl Control: PerplexityBot + Google-Extended → Allow; reply "crawlers done" (chat 6 re-checks) | chat 6 | REVISED 2026-11-25: PerplexityBot left as is (switch already off; 403s were our own spoofed tests, ops re-checks real traffic in a week). Google-Extended: Roozbeh said yes to moving the training opt-out into the site's own robots.txt (chat 4 add-on after B6), then he sets Training=Allow + per-bot Block in AI Crawl Control |
| 3c DONE 2026-11-25 ("All worked") | Phone check of the NRG Agent app on your iPhone, signed in as info@nrgtech.ca: open a PDF and close it; archive an email and undo; More → Team; hand a test client over and back; leave the app open across a deploy and see the update bar | chat 2 | queued |
| 3c2 | OIH workers.dev 301 deploy: `./_checks/deploy.sh`; expect 121 passed / 0 failed, HTTP 200 success=True, live bindings 40, live ae17ac0e663bc383 MATCH True | chat 4 | DONE 2026-11-25 (live ae17ac0e) |
| 3c3 | Explicit OK to DEPLOY the nrgtech.ca billing change (MLS Phase 1 + Team/Brokerage → Book a demo); built and QA-fixed, harness 14/14; Rome's go was blocked by the permission check pending his explicit deploy OK | copy chat | DONE 2026-11-25 07:15 EST (journey 46/46, both new guarded steps passed live) |
| 3d DONE 2026-11-25 (Roozbeh turned on; Rome verified crm_writeback=1 in D1; nothing queued yet: the only app-added client is Jack Smith with no email/phone; 1,232 Mailchimp-sourced rows are excluded by design; first real push happens on Narges's next new client) | Decide when to switch Follow Up Boss write-back ON for OIH (rec: after the phone check). Admin → Customers → tenant 1 → CRM write-back On | chat 2 | queued |
| 4 | Forward Narges's final note `OIH/Marketing/AI-Visibility/narges-confirmations.md` + `headshot-options.jpg`; paste her answers here | chat 6 / chat 4 | DONE 2026-11-25: handed to Lux at Roozbeh's request; Lux asks Narges next time she opens Lux, saves answers to OIH/Marketing/AI-Visibility/narges-answers.md and tells Rome |
| 5 | Decision (a): double MLS® charge Phase 1 — rec yes; plan `_team/reports/2026-11-24-mls-double-charge-plan.md` | copy chat | DONE 2026-11-25: "Yes, build it" (copy chat building) |
| 6 | Decisions R2–R5 + /pitch wording (one each, rec first) | copy chat | R2 DONE (Team+Brokerage → Book a demo); R3 DONE (remove both included bullets); R4 DONE (sold data where feed provides); R5 DONE (4 team highlights → Planned); /pitch DONE (drop DDF + call tracking, 'nightly self-checked valuation engine'). Follow-up copy deploy to come |
| 7 | B5: OIH admin shows NRG Agent documents (option 1, default) vs link only (option 2) | chat 1 | DONE: option 1 built and live 2026-11-25 (admin Documents card) |
| 8 DONE 2026-11-25 ("sent") | Send SkySlope Partnerships follow-up `_team/reports/2026-11-23-skyslope-followup.md` | admin specs | queued |
| 9 DONE 2026-11-25 (via Lux, "Yes, via Lux") | Pass Narges the specs note `_team/reports/2026-11-24-note-for-narges-admin-specs.md` + `_team/reports/2026-11-23-admin-specs-review/F4-today-phone-for-narges.png` | admin specs | queued |
| 10 HELD 2026-11-25 ("hold": send after the 4 gaps close, as part of the forms program: breach policy, DPA, privacy-policy update for outside-Canada processing, data regions; lawyer questions go with it) | Send broker-of-record letter `_team/reports/2026-11-24-broker-of-record-approval-letter.md`; book the lawyer `_team/reports/2026-11-24-lawyer-questions.md` | admin specs | queued |
| 11 PAUSED 2026-11-25 | Andrade monthly price — Roozbeh decides later; then Rome makes the proposal package | Andrade | paused |
| 12 DONE 2026-11-25 (key added; Rome checked format only) | Add ANTHROPIC_API_KEY to `~/.config/nrgtech/credentials.env` yourself (not present today) for chat 3's one live prompt test (< US$0.05) | chat 3 | queued |
| 13b | After samples are tested: decide when to turn seller-automations shadow mode OFF (ShowingTime showings then get drafted notes) | chat 3 | queued |
| 13a DONE 2026-11-25 ("Yes, deploy") | Price sign-off for the nrgtech.ca copy update: quotes for NRG Agent + concierge/Home Evaluation/AI drafting rise to match what Stripe already charges (e.g. Pro + concierge quoted $128.99 → $148.98; Stripe unchanged, 1,104 cases checked). Rec yes. Then OK to deploy. | copy chat | queued |
| 13 HELD 2026-11-25 (Narges has no showings; asked via Lux for old ones in OneDrive 'ShowingTime-samples'; shadow log collects real ones; shadow-off waits on review) | Drag 8–10 ShowingTime emails (confirmed, cancelled, rescheduled, feedback) from Narges's Outlook into a Finder folder; give the folder name | chat 3 | queued |
| 14 SKIPPED for now 2026-11-25 | Ask Royal LePage for a corrected brokerage badge (current artwork splits "Royal LePage Team Realty, Brokerage") | chat 4 | queued |
| 15 DECIDED BY ROME 2026-11-25 | Renovation chart: remove the 3 unsourced bars (same rule as hygiene row 44). Blog drafts: "appraisal" is fine ONLY when it means the lender's appraisal; never for our Home Evaluation. Both go into the later small OIH add-on | chat 4 | queued for the OIH add-on |
| 3b DONE 2026-11-25 (live 963fe05e, 112/0) | OIH B6 deploy: `./_checks/deploy.sh` from the project folder; expect 112 passed / 0 failed, HTTP 200 success=True, live bindings 40, live 963fe05e8f180b76 MATCH True; reply "success" | chat 4 | READY, give right after step 3 |
| 6b | OIH robots.txt training add-on deploy: `./_checks/deploy.sh`; expect 113 passed / 0 failed, HTTP 200 success=True, live bindings 40, live 40745875abc38145 MATCH True | chat 4 | DONE 2026-11-25 (live 40745875, 113/0) |
| 6c | OIH B5 deploy: `./_checks/deploy.sh`; expect 120 passed / 0 failed, HTTP 200 success=True, live bindings 40, live 8b98adcbc1c5e1f6 MATCH True | chat 4 | DONE 2026-11-25 (live 8b98adcb, 120/0) |
| — | NRGTech deploys after chat 2: chat 1 follow-ups → copy-chat live update → chat 3 seller automations | chats 1, copy, 3 | queued |
| END | When all done: Rome writes the Narges test guide and sends it to Lux | Rome | pending |

## Crawler click list (after chat 4's robots add-on is live)
Cloudflare AI Crawl Control → Security/Crawlers table → switch "Block Crawler" ON for: Amazonbot, Applebot-Extended, Bytespider, CCBot, ClaudeBot, Diffbot, GPTBot, omgili, anthropic-ai, Claude-Web, cohere-ai, MistralAI-Training, meta-externalagent, GoogleOther, Baiduspider, PetalBot, AwarioSmartBot, AwarioRssBot, Google-CloudVertexBot, QualifiedBot, Cotoyogi, ICC-Crawler, atlassian-bot, FishBot, BorderxBot, NavuBot, SemrushBot-SWA, WARDBot, magpie-crawler, KimiBot, CitibotSiteCrawler (tick "Show inactive crawlers"; rows not listed in Cloudflare's table are covered by robots.txt only). Leave OFF: PerplexityBot, Perplexity-User, OAI-SearchBot, Claude-SearchBot, Googlebot, Bingbot. THEN Security → Settings → AI Crawler and Agent access policies → Training = Allow → Save. Ops re-checks from outside.

## After everything above + Narges guide to Lux
NEXT PROGRAM: complete NRG Agent Team plan → reopen Subscribe; then Brokerage → reopen Subscribe (memory project_nrg_agent_team_brokerage_roadmap).

## Backlog (no action now)
- NRG Agent app: Undo button on the agent opt-out Today line; seller-updates screens (route exists) — chat 2 follow-ups, for the Team program.
- NRG Agent `agStreetKey` (b0_agent_app.js ~519): accept "813, Maplecrest Avenue" style (comma after house number) — optional improvement found by chat 4; route to the Team program or a small fix later.
- 2026-11-25: record MLS Phase 1 known limits for Team program: matching by email only; self-serve-after-proposal order still double-bills until info@ fixes by hand; admin price card ignores the cover (a5_admin.js); hand-set team/brokerage subs not seen by the guard.
- 2026-11-25 OIH visibility (934f335a) + image seed + claims hygiene (a9b15f9e) DONE by Roozbeh.
- PENDING Narges follow-up via Lux → then a small OIH add-on (also: remove 3 unsourced renovation-chart bars; check blog drafts use 'appraisal' only in the lender sense) (new short chat, brief = _team/reports/2026-11-25-chat4-oih-closeout.md): awards, openingHours days, /fa page + Persian FAQ, PerPalate/RRI if wanted, GBP postcode fix K2A 1C8 (Narges clicks).
- Backlog: OIH soft-404 catch-all still open.
- Later Content pass for NRG AI KB (no action now): KB 02 legacy deliverables not on the 2027 list; KB 04 "Zapier behind the scenes" (unused); KB 05 "Toronto data centre" hosting claim (likely untrue; fold into the forms-program data-regions gap); legacy package setup prices still include the retired DDF build (internal).

## From the false-claims close-out (2026-11-25, `_team/reports/2026-11-25-false-claims-closeout.md`)
- PRODUCT GAPS to plan before more paying clients: NRG Agent's own outgoing messages have no unsubscribe line (CASL); PIPEDA client-data export unverified; Google calendar app still in "Testing"; MLS® double-charge alert flag not shown in admin; MLS® fix Phase 2. → fold into the Team program kickoff.
- Small copy: /case-studies mock heading "Your Trusted Ottawa Real Estate Expert"; muted icon for "Planned:" bullets (design); legacy finalize enum "MLS/IDX/DDF".
- KB later pass: 02 legacy deliverables, 04 Zapier, 05 "Toronto data centre"; GoHighLevel wording depends on Roozbeh's answer (KB 05/07/08/10 if "no").
- Test records to clean: nrg_ai_sessions a79eda72e1044c8a8ea9263e7ca12518 + ~5 nrg_ai_events rows; untracked worker.* build copies in nrg-ai/src/.

## Now
- A: DONE 2026-11-25 (46/46) GoHighLevel correction batch (nrgtech.ca); Rome runs it (build sha aaecf60c, recipe adds patch_claims_2026_11_25d after 25c).
- B DONE 2026-11-25 (live 9d65115e, 145/0): OIH visibility add-on deploy (Roozbeh runs ./_checks/deploy.sh; expect 145/0, HTTP 200, 40 bindings, live 9d65115ed7cad499 MATCH) — give after A.
- C2 ROUTED to Narges via Lux 2026-11-25: Video Studio → Settings → "Persona prompt": check once signed in, without pressing Save, for a saved custom persona mentioning Red Diamond (delete that sentence if present). Route via Lux to Narges (OIH admin scope).
- C DONE 2026-11-25 (live d145b45b, 149/0): second small OIH add-on (Red Diamond out of Video Studio persona; unsourced renovation % on detail pages) — chat 6 building after B.

## From chat 6 close-out (2026-11-25, `_team/reports/2026-11-25-chat6-closeout.md`)
- DECLINED 2026-11-25 ("Not now"): ElevenLabs annual Creator offer (US$99 first year) ends 2026-12-01, if keeping ElevenLabs (recommendation: keep it; it voices every Video Studio video).
- After Narges answers the six Persian lines: build /fa page + Persian FAQ (plan §4 C–D) as a small fresh OIH task; Roozbeh deploys.
- Narges's own Google Business Profile, directory and review-request steps: narges-phone-guides.md, review-requests-and-gbp.md (Lux can walk her through).
- Re-measure AI visibility 2026-12-09 (same 12 phrasings + Roozbeh's signed-in Claude/Copilot/Perplexity runs).
- Backlog small OIH: /services "best return" line; kitchen contingency 10–15% vs 10–20% elsewhere; soft-404 (unknown addresses serve HAI with 200); RLP badge.
- OIH Today page (F4): Narges approved with Active buyers + Closing soon panels (2026-11-25). Forms & Deals on hold (Narges). Decision for Roozbeh: start the Today page build now?
- NEW from Narges (2026-11-25, via Lux): admin Edit & Regenerate comparable-sales table + CMA PDF: each comparable address as a hyperlink to its property details (screenshot `_team/reports/2026-11-25-narges-cma-comps-hyperlink-request.webp`). Small OIH admin build; bundle with the Today page task. Decision for Roozbeh.
- Narges declined the Video Studio persona-box check ("no need to do anything with Video studio now"); residual risk only if an old saved persona mentions Red Diamond.
- ShowingTime: 2 real FEEDBACK RECEIVED samples received (local, `_team/reports/2026-11-25-showingtime-samples/`); chat 3 redacting + tuning offline.
- ShowingTime (chat 3, 2026-11-25): 2 real FEEDBACK samples redacted into fixtures (raw deleted), parser tuned, one ready build (207/207) NOT deployed, shadow stays ON. Blocker routed to Narges via Lux: ShowingTime emails go to her RLP brokerage address (Google), not narges@ottawaidealhomes.ca; she should change the address in her ShowingTime profile. Still need CONFIRMED/RESCHEDULED/CANCELLED samples.
- DECISION for Roozbeh (queued after the Today-page question): may the weekly seller report quote showing feedback that the agent hasn't yet clicked 'Publish to Seller' in ShowingTime? Rec: yes, labelled 'agent feedback (not yet published in ShowingTime)', since Narges reviews every draft.
- ON HOLD by Roozbeh 2026-11-25 ("remind me later"): OIH admin Today page (Active buyers + Closing soon) + clickable comparable addresses in Edit & Regenerate and the CMA PDF. REMIND ROOZBEH at the next quiet moment / next session.
