# Brief — Andrade Home Team: needs analysis + cost estimate (NRGTech)

_Written by Rome, 2026-11-23. Task chat: "Andrade Home Team — needs + cost analysis". Owner of the ask: Roozbeh._

## Goal (what Roozbeh asked for, in order)
1. **Now:** analyse what Andrade Home Team asked for, map it against what NRGTech / NRG Agent already has, and work out
   - the **deployment cost** (one-time: what it costs us to build and set it up, counted as third-party tool/setup fees + the Anthropic tokens Claude Code will burn building it; **no human-hour cost**), and
   - the **running cost** per month for us (third-party subscriptions and per-use fees + Anthropic API cost of the agent in daily use).
2. **Then Roozbeh decides the monthly price** he will offer them.
3. **Then** (a later brief, not now) the team writes the client proposal.

Nothing goes to the client in this phase. No code is written, nothing is deployed, no vendor is emailed. This is analysis, with numbers Roozbeh can price from.

## The client
- **Andrade Home Team** — a growing real-estate team (size unknown: ask-list below). Website https://www.andradehometeam.ca, which they **keep**.
- CRM: **RLP Sphere** (Royal LePage's rlpSPHERE), which they **keep**. We integrate with it, we do not replace it.
- MLS → website today: **RealtyNinja** (paid). **We replace it with SimplyRETS** (our standard; $79/mo solo/team line in our price list, Basic US$49 + US$99 one-time, Premium US$99 for brokerage).
- Likely our first early adopter for NRG Agent plus other NRGTech solutions.

## The 11 requested features (verbatim intent, cleaned up)
1. **e-Newsletter and semi-automated client communications.** Recurring newsletter with video and images, and more generally every form of client/subscriber communication semi-automated: NRG Agent designs and writes the content from their input (chat, links, uploaded images/files/PDFs) and their brand kit (provided at onboarding). They review, edit by hand or by chatting with NRG Agent, approve, then NRG Agent sends it as a single email or a bulk send. Bulk sends (newsletter) can be **scheduled**, each issue freshly generated from their input.
2. **Automatic lead follow-up.** Online leads captured and followed up automatically by **email and text**.
3. **Home evaluations.** AI home evaluations for sellers with the agent's edit in the back end — same as OIH's Home Evaluation + Edit & Regenerate + CMA PDF.
4. **Uploading listings.** Listings added to **their** website without doing it by hand (SimplyRETS feed into andradehometeam.ca — find out what the site runs on).
5. **Webforms connected to NexOne.** Website forms flow into NexOne, including e-signatures. (Known: NexOne has **no public API**; OREA forms must go through a licensee; our current direction is SkySlope-first with DocuSign fallback. The analysis must say plainly what is possible with NexOne and what the realistic alternative is.)
6. **Canva connection.** Listing presentations and marketing made in Canva with their brand (Canva Connect API / brand templates / autofill).
7. **Checklists.** Buyer and seller checklists, plus a follow-up checklist as a **branded form**.
8. **NRG Agent by text.** Clients and the team can text NRG Agent (Twilio SMS exists for the agent today; client-facing texting is new).
9. **NRG Agent by voice.** Hands-free "Hey NRG Agent" (voice is OUT of NRG Agent v1 today; wake-word on a PWA has real limits — say what is feasible: in-app push-to-talk vs. true wake word vs. phone-call voice).
10. **Birthdays and anniversaries.** Automatic client touchpoints (we have FUB occasions + digest for OIH; here the source would be RLP Sphere).
11. **Three languages.** English, German and Spanish (UI, agent replies, generated content, newsletters).

## What already exists (start from this, do not re-derive)
Read `_team/projects/nrg-agent.md` and `_team/projects/nrgtech.md` first, then the memory files they point to. In short: NRG Agent Phase 0 live at app.nrgtech.ca (chat + tools, Today/Clients, PWA, Haiku 5.5 default with Sonnet for documents), Outlook send + 5-min sync, SimplyRETS feed, Follow Up Boss import incl. birthdays/anniversaries, Twilio SMS number per tenant with inbound webhook + CASL gate, website lead key with Haiku-drafted first reply + after-hours autopilot, Mailchimp connection, push, per-tenant brand kit + signature, in-Worker PDF/Word/PowerPoint engine + CMA report from the feed, document library + OneDrive search, forms/e-sign Phase 1 (deal record) in build in another chat. OIH's Home Evaluation engine, Edit & Regenerate, CMA PDF and occasion digest are single-tenant in the OIH Worker (`worker.js`) and would need porting into the NRG Agent tenant model. Cost evals: `nrg-ai/evals/agent-cost-2026-11-03`. Earlier AI-cost estimate for the offer: ≈CA$17.65–24 per solo agent per month (see memory `project_nrgtech_offer_2027`).

## Team for this task and who does what
The task chat is Rome for this task: it dispatches these specialists with the `Agent` tool, reviews their reports, and integrates. Independent briefs go out together.
- **client-success** — opens the client folder `NRGTech-Client-Projects/Andrade-Home-Team/` (`STATUS.md` + `00-requirements.md`): the 11 features as a requirements table, what we know about the client, and the **question list for the client** (team size and roles, subscriber count, newsletter cadence, lead volume/month, website platform and host, RLP Sphere plan/API access, NexOne plan, Canva plan, languages per audience, what they pay RealtyNinja today).
- **research** — vendor facts with sources and dates, in CAD: RLP Sphere (kvCORE / Inside Real Estate) API or integration options and cost; NexOne integration reality; RealtyNinja pricing (what we replace); SimplyRETS; Twilio SMS + voice (Canadian numbers, 10DLC/registration, per-message and per-minute); Canva Connect API terms and any paid tiers; e-sign (DocuSign plan limits already known: 10 API sends/user/month on Standard/Business Pro, Developer Starter CA$66 = 40 envelopes; SkySlope partner API price unpublished); bulk email sending (Resend vs Mailchimp vs Amazon SES at their subscriber count); speech-to-text / text-to-speech for voice; translation/multilingual quality for German and Spanish with Claude. Also: what andradehometeam.ca is built on (CMS, host) and how RealtyNinja is embedded.
- **tech** — gap analysis per feature against the NRG Agent code (`nrg-ai/src/b0_*.js`, `a5_admin.js`) and the OIH Worker: exists / partial / new; architecture notes (what is shared platform work that every future tenant benefits from vs. Andrade-specific); build size per feature in Claude Code working sessions and an **estimate of Anthropic tokens Claude Code will consume to build it** (use past features as yardsticks: documents, library, brand kit, SMS; token figures from this project's own usage where available); Cloudflare plan implications (Workers Paid, D1/R2/KV, Queues, Durable Objects if any, cron limits); third-party setup fees. **Read-only: no edits to `nrg-ai/src/` or `worker.js`** — the forms/e-sign chat is building there.
- **ai-model** — the running-cost model: per feature, which Claude model (Haiku 5.5 / Sonnet 5.5 / Opus 5.5), tokens per operation (newsletter issue, lead reply, home evaluation, listing description, translation, voice turn), expected operations per month for a team, cache hits; produce a monthly Anthropic API cost table for **three scenarios: 3, 5 and 10 agents** on the team; use the `claude-api` skill for current model prices, never memory.
- **qa** — independent check of the final numbers: every price has a source and date, every assumption is stated, totals add up, nothing claimed as existing that is not live.
Rome (task chat) adds the one thing no specialist owns: the **pricing-ready summary**.

## What "done" looks like
Files in `NRGTech-Client-Projects/Andrade-Home-Team/`:
1. `00-requirements.md` — the 11 features, our reading of each, open questions for the client.
2. `01-gap-and-build-analysis.md` — per feature: exists / partial / new, approach, dependencies, risks (NexOne, voice wake word, OREA forms, RLP Sphere API access), build size.
3. `02-cost-analysis.md` — the deliverable Roozbeh prices from:
   - **Deployment (one-time) cost to us**: third-party setup fees + estimated Anthropic tokens to build (in CAD, with the assumptions), per feature and total; a phased option (what to ship first).
   - **Running cost per month to us**: tools/subscriptions + per-use fees + Anthropic API, per feature, for 3 / 5 / 10 agents; a low / expected / high band.
   - Clear notes on what we cannot do as asked (and the nearest thing we can).
4. `STATUS.md` — client status page in the same shape as the OIH tenant folder's.
Plus one report to Rome (this chat) in the §5 playbook format: outcome, the cost table in a few lines, assumptions that change the price, the questions Roozbeh should ask the client, and what is not verified. Rome brings it to Roozbeh; **Roozbeh then sets the price**, and only after that does anyone start a proposal.

## Rules for this task
- Analysis only. No code changes, no deploys, no emails to the client or vendors, no account sign-ups. If a vendor's price is behind a sales call, say so and give the best public evidence.
- CAD with the exchange rate stated once; prices quoted exactly with source URL and date; no invented numbers; "unknown" is an acceptable answer.
- Exclude human cost everywhere, per Roozbeh. Make the exclusion explicit in the tables.
- Our own list prices (`_team/projects/nrgtech.md` §Prices) are context, not the answer: Roozbeh prices this himself afterwards.
- Writes go only into `NRGTech-Client-Projects/Andrade-Home-Team/` and `_team/reports/`. Commit nothing. Touch no other project's files. Other Rome chats may be editing `nrg-ai/src/` (forms/e-sign) at the same time.
- Log progress under NRGTech → Andrade Home Team in `_team/STATUS.md` (one row) at the end; Rome keeps memory.
