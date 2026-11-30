# False feature claims on nrgtech.ca: close-out (2026-11-24 → 2026-11-25)

Started from one false chat bubble on nrgtech.ca/nrg-agent ("The Hendersons opened your listing email twice": NRG Agent has no email-open tracking). Ended with every public NRG Agent / NRG AI claim checked against the code and the live app, and six deploys, all through `deploy_worker.sh`, each QA'd before and browser-checked after.

## What shipped (all live, all verified)

| # | Live | What | Checks |
|---|---|---|---|
| 1 | 2026-11-24 18:25 EST | 42 copy edits: Hendersons bubble → "emailed asking for a second viewing. Want me to draft a reply?"; WhatsApp no longer shown as live; no "three similar homes" in lead replies; Gmail "planned"; CRM tile = Follow Up Boss; NRG AI tile → Mailchimp consent; "remembers what you tell it" (not "learns from your edits"); CASL tile without the unsubscribe claim; Team/Brokerage features "Planned:"; founding wording "lock $49.99/mo for as long as they stay subscribed" (never "for life"); /pitch NRG AI "priced recommendation" | journey 43/43, QA 7 pages × 1280/375, `2026-11-24-false-claims-live/` |
| 2 | 2026-11-24 19:45 EST | **NRG Agent is live** (Roozbeh): NRG AI points to the 14-day free trial (waitlist only if they'd rather wait; real conversation verified), proposals say "start with the free trial", /pricing "open at launch" and "plus a broker console" fixed, FAQ founding sentence, T&B H1 "NRG Agent for the whole office", to-do hyphen | journey 43/43, QA PASS, `2026-11-25-live-rule-update/` |
| 3 | 2026-11-25 07:15 EST | **MLS® double-charge fix (Phase 1)** + **Team/Brokerage → Book a demo** (Roozbeh): proposal checkout skips an MLS® line already paid on an active subscription (never under-bills); other order / carrier ended → one alert to info@nrgtech.ca, no automatic Stripe changes; Team $258 and Brokerage $648 can't be self-subscribed or trialled | QA code review found 4 billing defects, all fixed first; journey 46/46 incl. 2 new guarded steps; release notes `2026-11-25-mls-phase1-and-r2-release-notes.md` |
| 4 | 2026-11-25 ~08:00 EST | R3 no "included with NRG Agent" (quotes now match what Stripe charges), R4 "sold data where your board's feed provides it", R5 team analytics/routing "Planned:", /pitch + /about without DDF / call tracking / "self-learning", admin price card shows the MLS® cover + trial/demo wording | QA 1,104 checkout cases unchanged; live QA 7 pages × 2 widths, `2026-11-25-copy-update-live/` |
| 5 | 2026-11-25 | DDF + call-tracking claims out of NRG AI's knowledge base and visitor summary tag; KB FAQ #22 MLS fees; Brokerage "one account for the office"; /pitch "Lead routing is planned."; /about Narges "more than 17 years of investment experience" | journey 46/46, browser-checked |
| 6 | 2026-11-25 | Staff catalog: DDF feed build + call tracking retired; /case-studies "15 years" out; /about "REALTOR®" + Narges's LinkedIn link removed; KB 02/04 legacy GoHighLevel/WordPress/"quoted per project" wording, 01/08 Ottawa first, 08 package price $49.99; Oct 27 brochure rebuilt + "superseded, do not send" banner | journey 46/46, browser-checked |

Also fixed along the way: Stripe had switched off charges and payouts on the NRGTech account (proof of registration overdue since 2026-11-10); Roozbeh fixed it in the dashboard on 2026-11-24.

Rules switched to "NRG Agent is live" in: `_team/PLAYBOOK.md` §9, `_team/projects/nrg-agent.md` (also corrected: push, calendars, listing alerts, routes, evening wrap are live), the content / marketing / ai-model / client-success agent files, `NRGTech-Social-Media/Weekly-Posts/PLAYBOOK.md`, and both scheduled-post prompts.

Build recipe on fresh live (14 scripts, never `patch_b0_agent.py`): patch_a2_site, patch_offer_a1, build_kb, patch_claims_2026_11_24, patch_claims_2026_11_25, patch_claims_2026_11_25b, patch_claims_2026_11_25c, patch_claims_2026_11_25d, sync_prompt, patch_a3_nrg_ai, patch_a4b_proposals, patch_a4_checkout, patch_a5_admin, patch_claims_2026_11_28 (added 2026-11-28 by Tech: SATURDAY-LIST items 14-15; 25c accepts its renamed category as applied).

Reference: code-cited fact sheet of what NRG Agent does today vs planned: `2026-11-24-nrg-agent-feature-facts.md`. Sweep + edit lists: `2026-11-24-false-claims-sweep.md`, `2026-11-24-false-claims-edits.md`, `2026-11-25-copy-update-r3-r5-pitch.md`.

## Test records to clean

- D1 `nrg_ai_sessions` row `a79eda72e1044c8a8ea9263e7ca12518` and its ~5 `nrg_ai_events` rows (NRG AI probe, 2026-11-25, no email, no lead, no waitlist row).
- Journey steps (MLS cover, R2) create and delete their own rows in `finally`; nothing else was written to live D1.
- Local clutter in `nrg-ai/src/` (untracked): `worker.claims-build.js`, `worker.copy2-build.js`, `worker.batch3-build.js`, `worker.batch4-build.js`, `worker.live-phaseB.js`, `worker.live-liverule.js`, `worker.live-mls.js`, `worker.live-copy2.js`, `worker.local-before-claims*.js`, `worker.local-before-liverule.js`, `worker.local-before-mls.js`, `worker.local-before-copy2.js`. Safe to delete once nobody needs them.

## Open (later Content / product passes)

1. **Roozbeh's answer pending:** is "NRGTech CRM" built on GoHighLevel? If no, ~8 sentences in KB 05, 07, 08, 10 need the "NRGTech CRM" wording (tiny batch).
2. KB 02 still lists legacy deliverables not on the 2027 price list (landing pages, retargeting, AI lead qualification bot, ROI analysis…).
3. KB 04 "Zapier used behind the scenes" (no code uses it); KB 05 "hosted in a Canadian data centre (Toronto)" (the Worker runs on Cloudflare's network).
4. Legacy finalize-prompt category "MLS/IDX/DDF & Data Integrations" (stored in saved proposals; needs a mapping); legacy package setup prices still include the retired DDF build's cost; retired ids still accepted via a hand-made `/nrg-ai?customServices=` URL; legacy Team Pro tagline "…and full attribution."
5. /case-studies OIH mock-up heading "Your Trusted Ottawa Real Estate Expert" (wording OIH dropped on 2026-11-24).
6. Design: "Planned:" items carry the same green tick as live features (muted icon suggested).
7. Product gaps the sweep found (not copy): no unsubscribe on NRG Agent's own messages (CASL); "exportable any time" (PIPEDA) not verified in code; Google calendar app still in Testing (7-day tokens); the MLS® cover alert flag isn't shown in the admin.
8. MLS® fix Phase 2 (optional): automatic duplicate removal + credit in Stripe; app passes the signed-in email to checkout.
9. NRG AI tone: its "for life" correction is wordy.
10. Assist + Instant Home Evaluation quotes with no MLS® line, though the evaluation needs sold comps (catalog question).
