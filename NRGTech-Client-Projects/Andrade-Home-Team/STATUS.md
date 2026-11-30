# Andrade Home Team — client status

Client: Andrade Home Team (Eduardo Andrade and Elisabeth Andrade, REALTORS, Royal LePage Team Realty, 1723 Carling Ave., Ottawa). Website https://www.andradehometeam.ca (kept). CRM RLP Sphere (kept). MLS on site today: RealtyNinja (to be replaced by SimplyRETS).
Stage: **proposal drafted 2026-11-25** (phase 3 of 3). Price set by Roozbeh 2026-11-25: $250/month + HST, custom team package, 2 agents, all 11 features + French. Proposal package in `proposal/` (PDF 15 pages, cover email from Narges, summary). Not sent.
Kept by Client Success through Rome's task chat "Andrade Home Team — needs + cost analysis". Nothing has been sent to the client; no account, email or proposal exists. Brief: `_team/briefs/2026-11-23-andrade-home-team-cost-analysis.md`.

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

Roozbeh
- Since 2026-11-25: resolve the 7 items in the "To confirm with NRGTech" box (proposal page 12; list in `proposal/00-proposal-summary.md`), then rebuild with `SHOW_CONFIRM_BOX = False` and hand to Narges to send.
- Price decision: DONE 2026-11-25 ($250/month + HST).
- Check whether the CA$79 MLS-feed line in our price list covers SimplyRETS Premium (sold data, CA$135.63); it covers Basic only (CA$67.13).
- Decide whether the question list (`00-requirements.md` §3) goes to the client now (as a discovery call agenda) or after pricing.

Client (Andrade Home Team)
- The question list in `00-requirements.md` §3 — not sent; nothing is waiting on them yet. The answers that move the cost most: team size and roles (A1), RLP Sphere API access (E1/E2), website maintainer and repo access (D1), subscriber count and cadence (B1/B2), RealtyNinja price and renewal (I1), NexOne mandated scope (F1).

Us (Client Success)
- Nothing until priced. Next action after Roozbeh's price: open the proposal phase (new brief from Rome), prepare the discovery-call agenda from §3, and set up the CRM record when Roozbeh confirms the contact details.

Rome's specialists (phase 1, done 2026-11-23/24)
- Research `_team/reports/2026-11-23-andrade-vendor-research.md`; Tech `…-andrade-tech-gap-analysis.md`; AI-Model `…-andrade-ai-running-cost.md` (+ calculator); QA `…-andrade-qa-cost-check.md`; roll-up `…-andrade-cost-rollup.py`.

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
