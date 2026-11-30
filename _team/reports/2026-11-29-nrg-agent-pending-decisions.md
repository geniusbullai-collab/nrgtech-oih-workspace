# NRG Agent — decisions pending Roozbeh or Narges (2026-11-29)

_Kept by chat 3 at Roozbeh's request: "give me what is pending me (or Narges) one by one here … my objective today is to finish all pending tasks on NRG Agent." The OIH admin redesign is excluded (its own chat). Each decision is relayed to Rome, quoting Roozbeh._

## Already settled (not re-asked)
- Quoting unpublished ShowingTime feedback in the weekly report: YES, labelled (2026-11-29).
- Automatic sending of the 2 h feedback note: YES per listing, only after a real confirmed ShowingTime email has been checked; weekly reports stay drafts (2026-11-29).
- ShowingTime notification address: narges@ottawaidealhomes.ca (2026-11-29).
- Team and Brokerage stay "Book a demo" until built; next program = finish Team, then Brokerage (2026-11-25).
- CRM is custom, not GoHighLevel (2026-11-25). Andrade price $250/mo (2026-11-25).

## Open
| # | Item | Recommendation | Decision |
|---|---|---|---|
| 1 | Deploy the seller-automations bundle (after QA's three auto-send fixes and the five-sample tuning); record-only stays on; deploy runs from Rome's session | Yes | **YES (Roozbeh 2026-11-29: "Yes, deploy")** after QA fixes + sample tuning pass; Rome runs the window |
| 2 | Narges's wider ShowingTime spec: calendar sync, seller coordination, itinerary, listing analytics, CRM links, buyer-side showings | Later; calendar sync first | **LATER (Roozbeh 2026-11-29: "Later, calendar first")**: core runs on real emails first, then calendar sync, rest planned after |
| 3 | Narges as buyer's agent: Today reminder when ShowingTime asks her for feedback | Yes, quiet reminder | **YES (Roozbeh 2026-11-29: "Yes, quiet reminder")**: Today line only, no push, no email |
| 4 | Showing-data retention after a listing ends | Delete after 12 months; report PDFs stay in Documents | **YES (Roozbeh 2026-11-29: "Yes, 12 months")** |
| 5 | Sold-conditional counts (feed lacks them) | Keep "not in this feed"; ask SimplyRETS whether our plan can carry them | **YES (Roozbeh 2026-11-29: "Yes, ask SimplyRETS")**: email SENT by Roozbeh 2026-11-29; waiting on SimplyRETS's reply |
| 6 | Edit a CMA inside NRG Agent | Option A: revise by chat with `cma_revise` (1–1.5 days); C (Convert to Word) works today; B (edit screen) later | **YES option A (Roozbeh 2026-11-29: "Yes, revise by chat")**: building offline in chat 3 |
| 7 | Clickable comparable links in NRG Agent's own CMAs | Yes, small separate task | **YES (Roozbeh 2026-11-29: "Yes, add links")**: built with cma_revise, links to the tenant's site |
| 8 | Archive or close a contact in NRG Agent | Being built offline by Rome's Tech with the market-count fixes; nothing to decide unless you object | **BUILT offline 2026-11-29** (Rome's Tech, `release_market_archive.py`); ships in the combined bundle. Open: should archiving also tag/close the contact in Follow Up Boss? (later) |
| 9 | Deals Pipeline (Narges paused 11-24, asked again 11-29) | Decide now; per the 11-24 memo it lives in NRG Agent, after forms 2A/2B | **AFTER forms 2A/2B (Roozbeh 2026-11-30: "After forms 2A/2B")** |
| 10 | DocuSign "Connect" secret (Roozbeh creates) and go for the forms work | Go; create the key now; send the SkySlope Partnerships follow-up | **GO (Roozbeh 2026-11-30: "Yes, go")**: forms 2A then 2B; Roozbeh creates the Connect key, saves the 3 DocuSign values in credentials.env (never in chat); sends `2026-11-23-skyslope-followup.md` §4 on the support ticket; Narges's SkySlope screenshots (§5) via Lux |
| 11 | Broker-of-record letter + lawyer engagement (held) | Lawyer first, then the letter | **DONE (Roozbeh 2026-11-30: "Consider the engagement with lawyer and sending the letter to broker done")**: Roozbeh handles both; no further action from the team |
| 12 | Product gaps: CASL unsubscribe line on NRG Agent's outgoing messages, PIPEDA export check, Google Calendar out of Testing, MLS® double-charge alert in admin + Phase 2 | Fix 1–3 + admin flag now; MLS Phase 2 when subscribers exist | **YES, ALL FOUR (Roozbeh 2026-11-30: "Yes, all four")**: CASL unsubscribe on promotional sends, PIPEDA export verified/built, Google Calendar published (Roozbeh's console steps + Google review), MLS® admin flag + Phase 2 auto-remove/credit; next bundle |
| 13 | Gmail: send-only first vs full inbox | Send-only through Resend, replies to their Gmail; full Gmail later (CASA about US$540+/yr) | **gmail.send (Roozbeh 2026-11-30: "Add gmail.send")**: send through the realtor's real Gmail (sensitive scope, verification, no CASA); built in the next bundle; ONE Google verification submission with calendar.events + gmail.send after it is live (demo video needs it); full inbox (restricted + CASA) later |
| 14 | WhatsApp (on hold since 11-09) | Hold; ask Narges first | **ON NOW (Roozbeh 2026-11-30: "Turn it on now")**: Twilio WhatsApp sender on +1 343 459 4450, display name Ottawa Ideal Homes, templates, secrets; Ops guide + Tech readiness |
| 15 | "From NRG Agent" panel (all-documents bridge), only needed for client-attached docs on the OIH Today page | Optional, 1–1.5 days | **CLOSED, covered (Roozbeh via Rome 2026-11-30: "I need the NRG Agent tab in the new OIH admin panel redesign.")**: phase K NRG Agent tab in the OIH admin LIVE 1859c544, Roozbeh checked PASS, uses the ?all=1 bridge |
| 16 | Git: commit everything so far | — | |
| 17 | Team-view meeting questions (9) from the mockup | Probably for Wednesday's meeting | |
| 18 | Narges (via Lux): NRG Agent test items 1–11 and 14 untried (test 7 archive was run in the website admin, not the app, Lux asked her to retry; test 11 seller updates being re-explained); Jack Smith keep/delete; confirm Wednesday meeting | — | |
| 19 | Clients list flooded by Mailchimp subscribers (Narges test 10). Data: 1,757 clients = 524 real (FUB) + 1,233 subscribers (1,207 tagged Agent = other realtors); list stops at 200 rows so most real clients are unreachable; Ehsan = one person subscribed with 2 different emails (not a bug); 0 email duplicates, 98 same-name groups; shared office phones (one on 93 rows) can mis-attach leads | Next bundle. Part A (8–10 h): Clients = real clients only, "Newsletter subscribers · 1,233" folder row like Archived, Subscriber pill + tags + email, search covers everyone, Show more, auto-promote on web inquiry, stop phone matching on shared numbers. Part B (9–12 h): merge on same email + same-name suggestions where a real client is involved. Keep importing Agent-tagged members. Spec `2026-11-29-nrg-agent-clients-subscribers-spec.md` | |

## Market counts (Narges 11-29 items 1–3, 18)
Built offline by Rome's Tech: active = total inventory, summary table instead of cards unless asked. 63–64 vs 66 new listings was feed lag (same window counts 67 later); sold matched 28; sold-conditional not in feed (2 Pending rows region-wide from 2025), honest line stays pending SimplyRETS's reply.

## Deploy route
nrgtech.ca deploys run from Rome's session after Roozbeh's OK. Parked and ready: `patch_claims_2026_11_28`. The seller-automations bundle and the market-count fixes join it in one window.
