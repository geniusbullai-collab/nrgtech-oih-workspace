# Andrade Home Team onboarding: Roozbeh's guidebook

_Written 2026-12-16. Follow it top to bottom; tick each box. Each step says **who**, **what to do or send**, and **what you should see**. When a step needs me (Claude), it says "tell Claude" with the words to use._

**Files in this folder**
- `00-GUIDEBOOK-for-Roozbeh.md` (this file)
- `01-website-setup-pack-for-chris.md`: everything Chris does, with email templates
- `02-service-agreement-DRAFT.md`: the agreement to sign
- `03-phase1-build-plan-FOR-APPROVAL.md`: what I build before January
- Background: `../03-onboarding-deployment-plan.md` (decisions D1–D6, timeline, risks), `../proposal/` (what they accepted)

**People**
| Who | Role | How to reach |
|---|---|---|
| Eduardo Andrade | Team lead, decides | his Royal LePage email (in the proposal thread) |
| Elisabeth Andrade | Agent | cc on everything |
| Chris van Popta | Website (Vercel) and probably GoDaddy DNS | his email is in Eduardo's Dec 5 reply (cc) |
| Their Broker of Record (Royal LePage Team Realty) | Approves the MLS® data agreement | through Eduardo |
| Narges | Co-presenter at the kickoff | |

---

## Stage 0. While they travel (now → their return)

- [ ] **0.1 Tell Eduardo we'll meet when they're back** (you, 2 min). Short reply in the same thread, so the Dec 22 slot he offered isn't left hanging:
  > Hi Eduardo, thank you for the answers and the files, and for introducing Chris. Since you're travelling, let's meet when you're back in January instead of on the 22nd: just send us a couple of days that suit you and Elisabeth. Your price and terms stay exactly as in the proposal (it said valid until December 24; we're holding it for you), and your free trial starts when we begin. Supabase renews on the 22nd and RealtyNinja on January 3rd: please let both renew as usual; we'll tell you the exact day each can be cancelled once its replacement is running. Safe travels, Roozbeh
  - Tell Claude "send the hold reply to Eduardo" if you want me to send it from info@.
- [ ] **0.2 First note to Chris** (you or Claude, 2 min): template 1 at the end of `01-website-setup-pack-for-chris.md`. It only introduces what's coming and asks two questions (does he run GoDaddy DNS; what Supabase does today). No changes requested yet.
- [ ] **0.3 Approve the Phase 1 build** (you, 10 min reading): `03-phase1-build-plan-FOR-APPROVAL.md`. Tell Claude "approve Phase 1 build" (or which pieces). I then build B1–B8 one by one and show you a preview of each before it goes live.
- [ ] **0.4 Review the service agreement** (you, 20 min): `02-service-agreement-DRAFT.md`. Fill the five boxes at its end (legal name, early-exit clause, numbers, signing method). Optional: a lawyer's read.
- [ ] **0.5 Google app status** (you, 2 min): console.cloud.google.com → project **NRG Agent** → APIs & Services → OAuth consent screen. **Expect:** "Publishing status: In production". If it says **Testing**, click **Publish app** (guide `_team/reports/2026-11-30-google-oauth-publish-guide.md`, Part 1). Without this, their calendar connection drops every 7 days.
- [ ] **0.6 Brand files** (Claude, with your OK): Eduardo sent a logo PNG, 4 headshots and a team photo on Dec 5. Tell Claude "save the Andrade brand files" and I'll save them to `brand/` and prepare their brand kit and two email signatures as drafts.
- [ ] **0.7 Cloudflare for SaaS** (you with my click-by-click guide, or me with your OK, 15 min): needed so `homes.andradehometeam.ca` can exist before the MLS® paperwork. Tell Claude "Cloudflare for SaaS guide".

## Stage 1. The kickoff meeting (when they're back; 60 min, video or Carling office)

**Before:** send the calendar invite (Claude can create it with a Meet link); print or open the agreement; have the PropTx portal open (syndication.ampre.ca, signed in as Eduardo during the call, not as us).

| Min | Topic | What you do | Done when |
|---|---|---|---|
| 5 | Welcome, recap | "January start; Phase 1 about 3 weeks; Supabase and RealtyNinja go when replacements run." | |
| 15 | Eight kickoff questions (proposal p.13) | Ask and write answers in the table below | all 8 answered |
| 10 | Agreement | Walk through §1–§7, sign (DocuSign or PDF) | signed by all three |
| 10 | MLS® data agreement | Eduardo signs in to the PropTx portal → IDX + VOW agreement → vendor **SimplyRETS** → website `https://homes.andradehometeam.ca` (and `andradehometeam.ca` only once RealtyNinja's agreement releases it) → submit; tell them their Broker of Record gets an approval request | submitted; BoR name noted |
| 10 | BoldTrail | Eduardo shares screen: look for **Lead Dropbox** (an email address for incoming leads) or a **Zapier** option in BoldTrail's settings / lead sources. Then **export contacts to CSV**, including birthday and home-anniversary columns if they exist | address or Zapier noted; CSV sent to info@ |
| 10 | Phones + accounts | Each opens **app.nrgtech.ca** on their phone → iPhone: Safari → Share → **Add to Home Screen**; Android: Chrome → ⋮ → **Install app**. Sign in with the email they'll use. Allow notifications. Try **More → Connect Google** with their Royal LePage account | app on both home screens; Google connected **or** "blocked by admin" noted |

**Kickoff answers** (fill during the call)
| # | Question | Answer |
|---|---|---|
| 1 | Team growth in 12 months; an assistant seat? | |
| 2 | Royal LePage mailbox: Google (confirmed); does RLP allow third-party apps? (the Connect Google test answers it) | |
| 3 | Chris: repository access or he pastes our snippet? | |
| 4 | BoldTrail: Lead Dropbox / Zapier / API? | |
| 5 | Newsletter subscribers: how many, where, consent records? | |
| 6 | RealtyNinja plan; is andradehometeam.ca on its PropTx agreement? | |
| 7 | NexOne: what Royal LePage Team Realty requires; SkySlope today? | |
| 8 | Canva plan; should clients be able to text NRG Agent? | |
| + | Routing: who gets seller leads, French/Spanish/German leads, round robin for the rest? | |
| + | Calendly plan (webhooks need Standard or higher) and event types | |
| + | Each agent's mobile number (team texting, sign-in) | |
| + | Signature details for each (title, phones, RLP required lines) | |

**After the meeting, same day:** tell Claude "kickoff notes:" and paste the table. I write the follow-up email to Eduardo (what was agreed, who does what next, dates) for you to send.

## Stage 2. Start of service (target Mon Jan 5)

- [ ] **2.1 Tenant ready** (Claude, needs B1 live): "Andrade Home Team", Team plan, 2 seats, owner Eduardo, member Elisabeth, trial start = Jan 5, brand kit, routing from the kickoff table. **You see:** it in nrgtech.ca/admin → Customers.
- [ ] **2.2 Invitations** (you press, in admin → Customers → Andrade → **Send invitations**): each gets a sign-in email. **Expect:** both show "signed in" within a day; their Today screen shows their brand.
- [ ] **2.3 Stripe** (you, 5 min): in Stripe → Customers → new customer "Andrade Home Team", subscription **$250/month + 13% HST**, **trial end = day 15** (Jan 19 if the trial starts Jan 5), card collected by Stripe's own link sent to Eduardo. Tell Claude "Stripe for Andrade" for click-by-click steps.
- [ ] **2.4 Lead key + Chris Part A** (Claude makes the key in admin and sends it to Chris in its own email; you send Chris the Part A email): **expect** Chris's preview test leads to appear in admin → Customers → Website leads "Last lead …" within a minute.
- [ ] **2.5 Texting number** (Claude, after your OK on the cost ≈ CA$1.50/month + usage): local 613 number in admin → Text number.
- [ ] **2.6 Sending domain + Chris Part B** (Claude creates the domain in Resend; Chris adds 3 GoDaddy records): **expect** "Verified" in admin within an hour of Chris saving them. Nothing is emailed from andradehometeam.ca before this.
- [ ] **2.7 BoldTrail copy** (Claude sets the Lead Dropbox address in admin): send one test lead with an @nrgtech.ca address. **Expect:** it appears in BoldTrail within minutes. Then Eduardo deletes the test contact in BoldTrail.
- [ ] **2.8 Calendly** (Eduardo or Chris creates a Calendly personal access token at calendly.com → Integrations → API & Webhooks and sends it **to you by phone or a password manager, never by email**; you paste it into admin): **expect** a test booking to appear as a lead + to-do.
- [ ] **2.9 Contacts + occasions** (Claude imports the BoldTrail CSV): **expect** this week's birthdays/anniversaries in their morning brief.
- [ ] **2.10 Checklists** (Claude): three branded forms ready; send Eduardo the links to try.

## Stage 3. Phase 1 live (target ~Jan 23)

- [ ] **3.1 One week of clean BoldTrail copies** (Claude checks the admin log; you ask Eduardo "is every lead showing up in BoldTrail?").
- [ ] **3.2 Supabase off** (Chris, Part D of his pack): export tables to us → remove Supabase calls → cancel Pro. Tell Eduardo the cancel date in writing.
- [ ] **3.3 Cadences on** (Eduardo decides which steps are automatic; default = drafts he taps).
- [ ] **3.4 Phase 1 check-in call** (15 min): what's working, what's noisy, fix list.

## Stage 4. Phase 2: website listings (after board approval, ~6 weeks)

- [ ] **4.1 Board approval email** arrives (to Eduardo / the vendor). Order **SimplyRETS Premium** for the tenant (you; ≈CA$136/month is our cost, already in the price). Paste the API key/secret in admin → Customers → MLS® feed.
- [ ] **4.2 Chris Part C step C1** (CNAME `homes` → `customers.nrgtech.ca`) if not done in Stage 0.
- [ ] **4.3 Preview** of listings, listing pages, sold-prices page, home evaluation (Claude shows you; you approve; then Eduardo approves).
- [ ] **4.4 Chris Part C step C2** (swap the RealtyNinja embed and links).
- [ ] **4.5 RealtyNinja off**: once pages are live and leads flow, Eduardo cancels RealtyNinja and its PropTx agreement; we add `andradehometeam.ca` to ours if needed.

## Stage 5. Phases 3–4 (weeks 7–16)

- [ ] Newsletter list + consent records from Eduardo; first issue drafted, reviewed by him, scheduled.
- [ ] Native review of French (Eduardo), German and Spanish (Elisabeth) templates.
- [ ] Canva plan confirmed; one listing-presentation template made by them; connection.
- [ ] SkySlope access through their board; e-sign flow tried on a non-live document.
- [ ] Push-to-talk + Siri shortcut set up on both phones.

---

## What to say if they ask…
- **"Can NRG Agent read my email?"** No. It sends what you approve and never reads your inbox. Leads reach it from your website, Calendly and BoldTrail.
- **"Will my website break?"** No. Each change is a few lines, tested on a preview first, and easy to undo. Nothing changes until you say go.
- **"When do I stop paying RealtyNinja and Supabase?"** We tell you the exact day, once the replacement is running: Supabase about the end of January, RealtyNinja after your new listings pages are live.
- **"When do we start paying?"** Day 15 of the free trial.
- **"What does NRG Agent send on its own?"** Nothing, unless you switch on an automation for that kind of message. Everything else is a draft you tap Send on.

## Things only you can do (summary)
1. Send the hold reply (0.1) and first note to Chris (0.2), or tell Claude to.
2. Approve the build plan (0.3) and each preview after it.
3. Fill the agreement boxes (0.4).
4. Google app status (0.5).
5. Run the kickoff with Narges (Stage 1).
6. Stripe subscription (2.3), SimplyRETS order (4.1), Cloudflare (0.7) if you'd rather click it yourself.
