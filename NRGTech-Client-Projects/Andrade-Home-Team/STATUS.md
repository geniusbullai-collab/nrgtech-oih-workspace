# Andrade Home Team — client status

Client: Andrade Home Team (Eduardo Andrade and Elisabeth Andrade, REALTORS, Royal LePage Team Realty, 1723 Carling Ave., Ottawa). Website https://www.andradehometeam.ca (kept). CRM RLP Sphere (kept). MLS on site today: RealtyNinja (to be replaced by SimplyRETS).
Stage: **ONBOARDING, kickoff ON HOLD until they're back from travel (Roozbeh 2026-12-16).** Working pack in `onboarding/`: `00-GUIDEBOOK-for-Roozbeh.md` (stages 0–5, kickoff script + answers table), `01-website-setup-pack-for-chris.md` (lead-forward snippet for /api/contact, 3 Resend DNS records, homes CNAME, Supabase exit, email templates), `02-service-agreement-DRAFT.md`, `03-phase1-build-plan-FOR-APPROVAL.md` (B1–B8; B1 "prepare a customer" first, because a tenant only appears at the owner's first sign-in, which starts the trial, so no tenant was created yet). Nothing sent, nothing deployed. Background plan `03-onboarding-deployment-plan.md`. Eduardo's Dec 5 answers: offered Mon Dec 22 11:00 video (now on hold); website + DNS = Chris van Popta; works from royallepage.ca (also personal); brand PNG + headshots attached; Supabase renews Dec 22, RealtyNinja Jan 3. Earlier: PROPOSAL ACCEPTED 2026-12-03 (Eduardo's email to Narges: ready to start, away until Dec 17, prefers a January start, asks for a setup meeting and the next steps). Price $250/month + HST, 2 agents, all 11 features + French. Proposal sent by Narges (PDF in `proposal/`). Reply drafted 2026-12-03: `proposal/02_reply_to_eduardo_2026-12-03.md` (meeting Dec 19 / 22 / 23, four pre-meeting asks, meeting agenda, January Phase 1). Not sent.
Kept by Client Success through Rome's task chat until 2026-12-03, now by the working chat. The proposal has been sent and accepted; no account or tenant exists yet. Brief: `_team/briefs/2026-11-23-andrade-home-team-cost-analysis.md`.

This folder is analysis only: no code, no deploys, no client contact. The public website was read on 2026-11-23 without touching any form.

## 1. Requested features (11)

| # | Feature (client's ask) | State | Note |
|---|---|---|---|
| 1 | e-Newsletter + semi-automated client communications, scheduled, generated from their input + brand kit | analysed (phase 1) | Their site already has a "Monthly market report" sign-up and a monthly blog market update; subscriber count unknown. |
| 2 | Automatic lead follow-up by email and text | analysed (phase 1) | All six site forms post to one Vercel function `/api/contact`; destination unknown. |
| 3 | AI home evaluations with agent edit (OIH engine) | analysed (phase 1) | "Free Home Evaluation" is already their main form; engine exists for OIH, needs porting to the tenant model. |
| 4 | Automatic listing uploads to their website | analysed (phase 1) | RealtyNinja embed (account `eduardoandrade2`) + 7 hand-made listing pages; the sold-prices (VOW) page is a hidden dependency. |
| 5 | Webforms into NexOne incl. e-signature | analysed (phase 1) | NexOne has no public API; SkySlope-first / DocuSign fallback is the realistic path; mandated scope unknown. |
| 6 | Canva connection | analysed (phase 1) | Depends on their Canva tier and whether a brand kit exists. |
| 7 | Branded buyer/seller checklists + follow-up checklist form | analysed (phase 1) | A "dream home checklist" questionnaire already exists on their site. |
| 8 | NRG Agent by text (clients and team) | analysed (phase 1) | Team texting exists (Twilio); client-facing texting is new and consent-gated. |
| 9 | NRG Agent by voice, "Hey NRG Agent" | analysed (phase 1) | True wake word not feasible in a PWA; push-to-talk or call-in are the feasible versions. |
| 10 | Birthdays and anniversaries touchpoints | analysed (phase 1) | Exists for FUB (OIH); here the source is RLP Sphere — access unknown. |
| 11 | English, German and Spanish | analysed (phase 1) | Site is English + GTranslate widget (en/fr/de/es); French is on the site but not in the ask. |

Details: `00-requirements.md` (client facts, requirements table, question list). Gap/build: `01-gap-and-build-analysis.md` (Rome from Tech, done 2026-11-23). Costs: `02-cost-analysis.md` (Rome, done and QA-corrected 2026-11-24).

## 2. What waits on whom

Narges
- Send the reply `proposal/02_reply_to_eduardo_2026-12-03.md` (check her calendar for Dec 19 / 22 / 23 first).

Roozbeh (before the setup meeting)
- Decide the mailbox approach for a Google-Workspace client (both their domains are on Google): research recommends Resend sending from andradehometeam.ca + Gmail forward for inbound (`_team/reports/2026-11-25-andrade-domains-gmail-research.md`); the Google app is still in Testing.
- Settle the seven "To confirm" items (proposal page 12) in the service agreement to sign at the meeting, if the box was not cleared before the PDF went out.
- Create the customer record in nrgtech.ca/admin and the NRG Agent tenant (tenant 2, two users); trial access only when the trial starts in January.
- Prepare the PropTx IDX/VOW agreement paperwork (andradehometeam.ca + homes.andradehometeam.ca, SimplyRETS).

Client (Andrade Home Team)
- Pick a meeting day (Dec 19 / 22 / 23). Before the meeting: website + DNS contact, which mailbox they work from, brand files, RealtyNinja and Supabase renewal dates. At the meeting: eight kickoff questions, agreement, MLS® data agreement signatures, BoldTrail lead address + contact export, phones.

## 3. Cost summary (from `02-cost-analysis.md`, 2026-11-24; CAD at US$1 = CA$1.37; no human cost)

| | Low | Expected | High |
|---|---|---|---|
| One-time deployment (SimplyRETS setup + Twilio registration + Anthropic build tokens at pay-as-you-go prices) | 386 | 674 | 1,558 |
| Monthly running cost, 3 agents | 172 | 242 | 598 |
| Monthly running cost, 5 agents | 177 | 272 | 737 |
| Monthly running cost, 10 agents | 189 | 403 | 1,085 |
| Monthly, the 2 realtors shown today | 170 | 226 | 528 |

- On the current Claude Max plan the build tokens cost CA$0 in cash (about 18 build session-days of plan capacity).
- Biggest monthly line: SimplyRETS Premium CA$135.63 (sold data needed for the sold-prices page and evaluations); then newsletter sender (CA$27–110) and client texting (volume is a guess).
- Cannot do as asked: forms straight into NexOne (no API), a true "Hey NRG Agent" wake word, NRG Agent filling OREA forms itself, a live RLP Sphere connection. Nearest alternatives in `02-cost-analysis.md` §5.
- Phased start: day-one value (lead follow-up, occasions, checklists) → website (listings, sold-prices page, evaluations) → communications (newsletter, texting, languages) → vendor-gated (e-sign, Canva, voice).
- **Monthly price:** $250/month + HST (Roozbeh, 2026-11-25). Client stops paying RealtyNinja + Supabase ≈ CA$98–105/mo.

## 4. Files in this folder

- `00-requirements.md` — what we know, the 11-row requirements table, the grouped question list (Client Success, 2026-11-23).
- `STATUS.md` — this page.
- `01-gap-and-build-analysis.md` — per-feature status, approach, what cannot be done as asked, risks, build order (Rome from Tech, 2026-11-23).
- `02-cost-analysis.md` — one-time and monthly cost to NRGTech, 3 / 5 / 10 agents, low / expected / high (Rome, QA-corrected 2026-11-24).
- `proposal/` — `NRGTech-Proposal-Andrade-Home-Team.pdf`, `_source/build.py` + `proposal.html`, `01_email_to_eduardo.md`, `00-proposal-summary.md` (Client Success, 2026-11-25).

## 5. Log

- 2026-11-23: folder opened by Client Success. Public website read (static HTML on Vercel; RealtyNinja embed account `eduardoandrade2` on listings + sold/VOW pages; six forms → `/api/contact`; GTranslate en/fr/de/es; two realtors shown; monthly market-report sign-up; Calendly, Elfsight Google reviews, GA4). `00-requirements.md` and `STATUS.md` written. No client contact, no proposal, nothing committed.
- 2026-11-23: Research, Tech and AI-Model reported; `01-gap-and-build-analysis.md` and first `02-cost-analysis.md` written by Rome.
- 2026-11-23: QA found three errors (build tokens triple-counted from repeated transcript lines; SimplyRETS Basic has no sold data; inbound texts carry no carrier fee). Routed to Tech and Research, corrected.
- 2026-11-24: `02-cost-analysis.md` rewritten with the corrections. QA re-check PASSED: tables match the roll-up to the cent, Tech's build-day rates reproduced independently (median US$20.72 vs US$20.75); four wording fixes applied (feed share of the month, rounding note, Max plan and MMS listed as not allocated/not priced, this log). Waiting on Roozbeh's price. Nothing sent to the client, nothing committed.
- 2026-11-25: Eduardo's email to Narges: 2 agents, add French, also pays Supabase Pro (US$28.25/mo) to log leads into BoldTrail. Roozbeh set the price at $250/month + HST. Client Success built the proposal package in `proposal/` (15-page PDF, fonts embedded, every page rendered and checked; cover email from Narges; summary for Rome). Waiting on Roozbeh to clear the "To confirm" box. Nothing sent, nothing committed.
- 2026-12-03: Eduardo accepted the proposal (email saved `eduardo-email-2026-12-03.md`): away until Dec 17, wants a January start and a setup meeting. Reply drafted for Narges in `proposal/02_reply_to_eduardo_2026-12-03.md`: agrees to a January build, proposes a one-hour setup meeting Fri Dec 19 / Mon Dec 22 / Tue Dec 23, asks for the website + DNS contact, mailbox (both domains are Google), brand files and renewal dates, lists the meeting agenda (kickoff questions, agreement, PropTx paperwork, BoldTrail, phones) and the January Phase 1 timing; trial held until January. Internal to-dos listed in §2. Nothing sent.
- 2026-12-16: Eduardo's Dec 5 reply read (answers inline: Dec 22 11:00 video; Chris van Popta for the website; royallepage.ca is his main and personal mailbox, team admin@/marketing@ mailboxes exist; logo PNG + 5 photos attached; Supabase period ends Dec 22, RealtyNinja Jan 3). No reply or invite had gone out. Wrote `03-onboarding-deployment-plan.md` (decisions D1-D6, client items C1-C10, Roozbeh steps, build by phase, Dec 22 agenda, timeline, risks) and reply draft `proposal/03_reply_confirm_meeting_2026-12-16.md`. Found: no service agreement exists yet.
- 2026-12-21: Phase 1 B1–B8 all LIVE on NRG Agent (no Andrade tenant created yet). Drafted two emails in `onboarding/04-emails-ready-for-onboarding-2026-12-21.md`: to Eduardo (Phase 1 ready, what's coming in Phases 2–4, next steps: kickoff in the first week back, invitations + how to start, connecting tools with us, Supabase/RealtyNinja timing) and to Chris (forms → NRG Agent, 3 GoDaddy records, homes CNAME, Supabase exit, four questions). Not sent; Roozbeh sends from info@.
- 2026-12-21: **Real account created** in nrgtech.ca/admin → Customers → Prepare a customer (Roozbeh signed in; Claude filled the form on his instruction): **tenant #41 "Andrade Home Team"**, team plan, Royal LePage Team Realty, owner Eduardo, member Elisabeth (their Royal LePage addresses, per Roozbeh), trial start Tue 2027-01-05, trial reminder emails OFF. State PREPARED, NOT INVITED: nobody can sign in, nothing emailed. Connections on #41 all empty on purpose: website lead key (make it the day it goes to Chris; shown once), BoldTrail lead copy (address from the kickoff), sending domain andradehometeam.ca, Calendly, texting number (after they reply, right after the holidays, per Roozbeh), MLS® feed (Phase 2), Mailchimp/WhatsApp/FUB (not in Phase 1). Brand files (logo + photos from Eduardo's Dec 5 email) are not saved in the repo yet. Next: press **Send invitations** on #41 after the kickoff.
- 2026-12-21: Roozbeh SENT both emails (Eduardo: NRG Agent ready + next steps; Chris: website changes for January). Waiting on their replies; onboarding resumes right after the holidays in the same chat.
