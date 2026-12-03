# NRG Agent — project brief (for the team)

**What it is.** NRGTech's product: a multi-tenant AI personal assistant for realtors on the move. "Your real estate PA, in your pocket." Lives at **app.nrgtech.ca** (custom domain on the same `nrgtech-site` Worker; marketing page nrgtech.ca/nrg-agent). LIVE with a 14-day free trial, no card (Roozbeh confirmed 2026-11-24; trial sign-up at nrgtech.ca/nrg-agent creates a 14-day "trial" access row); founding members lock $49.99/mo. Tenant 1 = Ottawa Ideal Homes (user 3 = Narges). Name decided 2026-10-27 ("RealtyAI" dropped: existing Calgary company). Voice is OUT of v1.

## State (2026-11-20)
- **Phase 0 LIVE** (2026-11-09): email-code sign-in (beta gate: info@, narges@ottawaidealhomes.ca, waitlist status "invited"), chat with tools (clients + consent, to-dos, notes, drafts, LTT and mortgage calculators), Today, Clients, More, PWA + tenant app icon. Default model Haiku 5.5; per-turn cost meter.
- **Connections live for OIH**: Outlook (Graph; 5-min cron; triage verified), SimplyRETS feed, Follow Up Boss (526 imported; birthdays/anniversaries as custom fields), Twilio +1 343 459-4450, website lead key (`NRG_AGENT_LEAD_KEY`; case bug fixed 2026-11-09; end-to-end proven), Mailchimp (536 added), push device. Google: optional, not connected. WhatsApp: on hold (Twilio-hosted sender, Meta registration pending). Autopilot OFF; agent memory EMPTY; approval 2 waiting on Narges.
- **Brand + signature** (2026-11-10): per-tenant brand kit (uploads, Sonnet-generated kit, browser-composed PNGs, app icon); per-user email signature on every Outlook send.
- **Documents** (2026-11-11): in-Worker PDF/Word/PowerPoint/HTML engine, `create_document`, `cma_report` from the tenant feed, `list_documents`, Documents page, Outlook attachments. Sonnet with `thinking` between tool calls (never disable).
- **Library** (2026-11-11): tenant uploads + website-library bridge (OIH `DOC_LIBRARY` via 2 endpoints keyed by the lead key), `find_files` across library + website + OneDrive.
- **Deals (forms Phase 1) LIVE 2026-11-23**: `b0_deals.js`, Deals segment on Clients, deal page + fill page, deal sheet PDF, registrant facts on profile.
- **Forms + e-signature** (2026-11-20 research): see `_team/reports/2026-11-20-forms-esign-plan.md`. OREB bundles SkySlope Forms via PropTx; OREA licenses the forms (never host/prefill blanks ourselves); SkySlope-first (Forms Partnership API: field-level prefill + DigiSign documented 2026-11-23, credentials via Partnerships), DocuSign fallback for send/track; OREA will not license third-party prefill (2026-11-23), so in-Worker fill = agent's own non-OREA docs only; Phase 1 = `ag_deals` deal record. Reports: `_team/reports/2026-11-2*-forms-*`, `2026-11-23-skyslope-followup.md`.
- **Also LIVE (since 2026-11-03/04, per research fact sheet 2026-11-24)**: push + 5-min cron, 07:30 morning brief + 21:00 evening wrap (in-app + web push), Outlook + Google calendars (read only; Google app still in Testing), new-listing alerts to the agent (Pro), route planning on request, portal lead emails → leads, self-serve texting number, team invites. NOT built: email open tracking/read receipts, WhatsApp send/receive, Gmail, auto-drafted nudges, learning from edits, unsubscribe on agent messages, lead routing/leaderboard/broker console. Code-cited fact sheet: `_team/reports/2026-11-24-nrg-agent-feature-facts.md`; check all public copy against it.
- **Marketing (2026-12-01)**: first NRG Agent intro email (Mailchimp HTML, light kit, drafts) in `NRGTech-Email-Campaign/nrg-agent-intro/` with copy facts table + SEND-GUIDE; hero image route `/email/today-phone-400.jpg` staged via `nrg-ai/scripts/patch_email_today_phone.py`, rides the next deploy; nrgtech.ca Mailchimp DKIM still missing.
- **Next**: B4 integrations (Gmail/GBP/Meta/GHL/widget), team features, B5 launch.

## Code
`nrg-ai/src/b0_agent_app.js` (server), `b0_agent_client.js` (PWA client), `b0_brand.js`, `b0_docs.js`, `b0_library.js`; patch script `nrg-ai/scripts/patch_b0_agent.py`; handover `nrg-ai/NRG-AGENT-PHASE1-HANDOVER.md`; verification guide `nrg-ai/NRG-AGENT-STEP2-VERIFICATION-GUIDE.md`; evals `nrg-ai/evals/agent-cost-2026-11-03`. Same deploy gate as NRGTech (`deploy_worker.sh`, journey expects the library connection kind). Local: launch config `nrg-agent-local` (:8791, host app.nrgtech.ca).

## Tenant 1 folder
`NRGTech-Client-Projects/Ottawa-Ideal-Homes-NRG-Agent/`: `STATUS.md` (single status page: connections table, data findings, who waits on what, log), `BRIEFS-FOR-DEPLOYMENT-CHAT.md` (code briefs A–I; G/F shipped; H = WhatsApp build; I = Instagram/Facebook via Meta App Review), `WHATSAPP-OWNER-STEPS.md`, Narges guide (`narges-guide.html`, PDF `NRG-Agent-for-Narges.pdf`, artifact v2), `lead_key_check.sh`, `cleanup_test_contacts.sh`.

## Rules specific to NRG Agent
- Autopilot: asks first except the first reply to a new web lead after 9 pm; never signs, sends offers or moves money.
- Every outbound message is a draft the agent approves (one tap) until they switch autopilot on.
- CASL consent record per contact; unsubscribe on every message; PIPEDA: client data for the agent's business only, exportable.
- Pricing: Assist $49.99 / Pro $128.99 / Team $258 / Brokerage $648; founding 20 solo seats; 14-day trial no card; everything stays on nrgtech.ca (no nrgagent.ca zone for now).
- Copy (Roozbeh, 2026-11-24): NRG Agent is LIVE; CTA = "start your 14-day free trial" (nrgtech.ca/nrg-agent). Live features in the present tense, unbuilt ones only as "planned" (fact sheet `_team/reports/2026-11-24-nrg-agent-feature-facts.md`); never confuse with NRG AI.

## Memory files
project_nrgtech_offer_2027 (build log A1–A5, B0), project_oih_nrg_agent_onboarding, project_nrg_agent_brand, project_nrg_agent_documents, project_nrg_agent_library. Open items in `_team/STATUS.md`.
