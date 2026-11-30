# Andrade Home Team proposal: summary for Rome

_Client Success, 2026-11-25. Draft only: nothing sent, no account created, nothing deployed or committed._

## Files
- `NRGTech-Proposal-Andrade-Home-Team.pdf`: 15 pages, US Letter, NRGTech light brand, all fonts embedded (Inter 400/500/600/700, IBM Plex Mono 500/600).
- `_source/build.py` → `_source/proposal.html` → the PDF (headless Chrome), with an automatic page-overflow check and page PNGs in `_source/_preview/`.
- `01_email_to_eduardo.md`: cover email from Narges, checked against `../eduardo-email-2026-11-25.md` (French included from Phase 3; Supabase not needed once Phase 1 is confirmed, export first).

## Page map
1 Cover · 2 Situation and goals (11 asks + French, in their words) · 3 How it fits (hub of kept and replaced tools, before/after) · 4 Day one: what is live + the three automation levels · 5–8 The 11 features (day to day, how it works, runs on its own / one-tap / stays with you, live today vs built for you, phase tag) + "a week with NRG Agent" · 9 Honest limits (NexOne, wake word, OREA via SkySlope, BoldTrail) · 10 Rollout Gantt · 11 Savings + time saved · 12 Investment + "To confirm" box · 13 Onboarding + 8 kickoff questions · 14 Why NRGTech + data, privacy, CASL · 15 Next steps (one CTA: reply "yes" to Narges).

## Key numbers
| Item | Figure |
|---|---|
| Price | $250/month + HST = $282.50 incl. 13% HST; $0 setup; custom team package, 2 agents |
| They stop paying | RealtyNinja $59.14–66.67/mo incl. HST (plan inferred) + Supabase CA$38.70 (US$28.25 × 1.37) = **$97.84–105.37/mo**, **$1,174–1,264/yr** |
| Net new spend | ≈ $177–185/mo incl. HST (≈ $157–163 before tax) |
| Time saved (estimate, once all four phases are live; every row quantified; 4.33 weeks a month) | about 4.5–8 h/week across both agents |
| Our cost (from 02-cost-analysis.md, not in the PDF) | CA$170 / 226 / 528 low / expected / high a month |

## Rollout used (targets, weeks from kickoff)
Phase 1 weeks 1–3 (lead follow-up, BoldTrail copy, Calendly, birthdays, checklists, intake forms; Supabase can go) · Phase 2 weeks 3–8 (listings, sold-prices page, evaluations; RealtyNinja can go; board approval 1–3 weeks) · Phase 3 weeks 7–12 (newsletter, texting, four languages) · Phase 4 weeks 10–16 (e-sign via SkySlope, Canva, voice; partner-dependent).

## "To confirm with NRGTech" box (page 12; Roozbeh decides, then `SHOW_CONFIRM_BOX = False`)
1. Billing starts on day 15 after the 14-day free trial (alternative: when Phase 1 is live).
2. 12-month minimum on monthly billing for the whole package, then month to month.
3. Fair use: 1,000 SMS segments a month for the team, newsletter list up to 5,000 contacts; above that at cost.
4. Price covers 2 agents; a third agent is quoted separately.
5. Phone-call voice: planned, priced when it ships; not part of the $250.
6. Hosted pages on an NRGTech address; branded sub-domain (homes.andradehometeam.ca) planned, confirmed at kickoff (Cloudflare for SaaS cost not priced).
7. Phase dates are targets; proposal valid until December 24, 2026.

## Honesty notes
- Every feature carries a "Live today" and/or "Phase N" tag, checked against `_team/reports/2026-11-24-nrg-agent-feature-facts.md`. Most of the 11 asks are planned builds; the PDF says so.
- Unsubscribe on automated emails is described as part of what we build (NRG Agent's current 1:1 sends do not add one).
- Not verified: their mailbox type (M365 vs Google; Gmail is not built), BoldTrail Lead Dropbox/Zapier access, RealtyNinja plan, subscriber count, Canva plan, SkySlope access via their board.

## QA round 1 (2026-11-25), applied
Email: French and Supabase stated as planned/conditional, Cc removed, CTA "within a week of your reply", internal Team-plan note fixed. PDF source: SkySlope "asked for partner access; not confirmed yet" (p6, p9) and the board-membership claim softened to "confirmed at kickoff"; "Ottawa Ideal Homes, our first team, runs on it" (p4, p14); texts blocked for opted-out contacts, STOP-to-consent shown as part of the build; Siri shortcut "opens NRG Agent; one tap to talk"; call-in voice "planned, priced when it ships" everywhere and removed from fair use and the included list; QA's Anthropic commercial-terms wording; PIPEDA line on providers outside Canada; "alerts to you for your buyers"; "each anniversary"; OREA approved-vendor wording; time table rebuilt; "in short"; ad-spend line removed; all labels at least 7.5 pt. Checked in a scratch build (15 pages, no overflow). **The final PDF has not been rebuilt** and still shows the pre-QA text; `_source/proposal.html` already has the new text. Waiting on Rome for the Gmail approach and the terms.
