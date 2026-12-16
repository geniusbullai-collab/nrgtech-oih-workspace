# Andrade Home Team: onboarding and deployment plan

_Written 2026-12-16. Sources: the proposal (PDF sent Nov 26, $250/month + HST, 2 agents, 11 features + French), `00`–`02` analysis files, `_team/reports/2026-11-25-andrade-domains-gmail-research.md`, the email thread in info@ (Nov 23 → Dec 5), and NRG Agent's live code (Team plan, routing, Gmail send, Twilio, CMA all live since early December)._

Target: both agents using NRG Agent in the **first week of January 2027** (Phase 1 starts Mon Jan 5), Phase 1 live about **Jan 23**, Phase 2 as soon as the board approves the MLS® feed.

---

## 1. Who and what

| | |
|---|---|
| Client | Andrade Home Team: Eduardo Andrade (royallepage.ca mailbox, EN/FR/ES) and Elisabeth Andrade (royallepage.ca mailbox, EN/DE/ES), Royal LePage Team Realty, 1723 Carling Ave. "Top 5% of Royal LePage nationwide." |
| Website contact | **Chris van Popta** (introduced Dec 5 by email, cc in the thread; also uses the team marketing@ mailbox). Looks after andradehometeam.ca (static HTML on Vercel, six forms → `/api/contact`). DNS at GoDaddy: confirm Chris has that login too. |
| Other mailboxes | admin@andradehometeam.ca (used by former assistants), marketing@andradehometeam.ca (Chris). |
| Price | $250/month + HST ($282.50), $0 setup, 14-day free trial **held until January**, billed through Stripe. |
| Kept tools | andradehometeam.ca (Vercel), BoldTrail / rlpSPHERE, Calendly, Canva, NexOne, Google Workspace. |
| Replaced tools | **Supabase** Pro (US$28.25/mo; current period Nov 23 – Dec 22, so it renews **Dec 22**) and **RealtyNinja** (current period Dec 3 – Jan 3, renews **Jan 3**). |
| Brand files received Dec 5 | Logo PNG (no vector yet), 4 headshots (Eduardo ×3, Elisabeth ×1), 1 team photo. Still in the email; not yet saved to our folder. No colours/fonts/signature details given (proposal assumes their navy). |

### What Eduardo answered on Dec 5 (his blue text)
1. **Meeting: Monday Dec 22, video, around 11:00.** ⚠ Nobody has replied or sent an invite yet (no event on the calendar as of Dec 16).
2. **Website + DNS:** Chris van Popta.
3. **Email:** he works mainly from **@royallepage.ca** (Google Workspace run by Royal LePage) and also uses it as his **personal** email; andradehometeam.ca mailboxes are admin@ (old assistants) and marketing@ (Chris).
4. **Brand files:** attached (above).
5. **Renewals:** RealtyNinja Jan 3; Supabase Dec 22.

---

## 2. Decisions for Roozbeh (before Dec 22)

| # | Decision | My recommendation | Why |
|---|---|---|---|
| D1 | **How NRG Agent sends and reads their email** (they live in royallepage.ca, which Royal LePage administers, and Eduardo's inbox is also personal) | **Two lanes.** (a) Automated and bulk mail (lead follow-up, newsletters, birthday notes) sends from **andradehometeam.ca via Resend** (3 DNS records at GoDaddy through Chris; their DMARC is already `p=quarantine`, so nothing goes out before DKIM verifies), From `eduardo@` / `elisabeth@andradehometeam.ca`, **Reply-To their royallepage.ca address**. (b) One-to-one drafts they tap Send on: try **Connect Google** on their royallepage.ca account at the meeting (gmail.send + own calendar is live); if Royal LePage's admin blocks our app, those also go through lane (a). **No inbox reading** at launch: Calendly + website + BoldTrail leads reach us directly, so we don't need their personal inbox. | We cannot send as royallepage.ca from our servers (DMARC); RLP may block third-party apps; reading a personal inbox is a privacy risk we don't need for Phase 1. |
| D2 | Is our Google app out of **Testing**? | Check today in Google Cloud (project "NRG Agent", OAuth consent screen). If it still says Testing, do Part 1 of `_team/reports/2026-11-30-google-oauth-publish-guide.md` (10 min) before Dec 22, or the calendar connection dies after 7 days. | Blocks D1(b) and the calendar on their phones. |
| D3 | The seven **"To confirm"** terms (proposal p.12): billing from day 15 of trial; 12-month minimum; fair use 1,000 SMS segments + 200 call minutes + 5,000 newsletter contacts; 2 agents; phone-call voice planned; hosted pages on homes.andradehometeam.ca; dates are targets | Accept all seven as written, plus: **proposal validity extended** (it says valid until Dec 24; signing on Dec 22 is inside it, so only needed if signing slips). | The PDF they accepted showed the box; the agreement must settle it. |
| D4 | **Service agreement**: none exists in the repo | I draft a short NRGTech Service Agreement (parties, scope = proposal pages 5–9 by phase, price, the seven terms, data ownership + export, privacy/PIPEDA/CASL roles, MLS® data rules, termination, Ontario law) for your review by **Dec 19**, signed at the meeting (e-sign or PDF). Not legal advice: a lawyer's read is your call. | Nothing to sign today. |
| D5 | **Listing pages' address** | `homes.andradehometeam.ca` (Cloudflare for SaaS custom hostname on nrgtech.ca, US$0) named on the PropTx agreement. Fallback `andrade.nrgtech.ca`. | PropTx: one URL per agreement; andradehometeam.ca is on RealtyNinja's agreement today. |
| D6 | **SimplyRETS Premium** (sold data, ≈CA$136/mo, our cost) | Order it once the PropTx agreement is submitted (not before): billing starts when the feed is live. | Biggest monthly cost line; no point paying before approval. |

---

## 3. What we need from them

**At or before the Dec 22 meeting**

| # | Item | From | Status |
|---|---|---|---|
| C1 | Confirm Dec 22 11:00 video (invite) | Eduardo, Elisabeth | **Reply owed by us** (draft `proposal/03_reply_confirm_meeting_2026-12-16.md`) |
| C2 | Logo **vector** (SVG/AI/EPS/PDF), exact brand colours and fonts, email-signature details for each (title, phones, licence line, brokerage line required by RLP) | Eduardo / Chris | PNG + headshots received |
| C3 | GoDaddy DNS access confirmed, Vercel/repo access or willingness to paste our snippets | Chris | intro done, nothing asked yet |
| C4 | Signed service agreement | both | we draft (D4) |
| C5 | PropTx IDX + VOW agreement signed in the PropTx portal (syndication.ampre.ca), naming SimplyRETS and `homes.andradehometeam.ca`; Broker of Record approval | both + their BoR | at the meeting |
| C6 | BoldTrail: Lead Dropbox address or Zapier option, and a contact **CSV export with birthdays and home anniversaries** | Eduardo (screen-share) | at the meeting |
| C7 | Supabase: what it does today exactly (which sources, how it pushes to BoldTrail), so we copy the routing | Chris | ask Chris |
| C8 | Calendly: account owner, event types, permission to add a webhook (needs a paid Calendly plan) or to add NRG Agent's address as a notification | Eduardo / Chris | at the meeting |
| C9 | Mobile numbers of both agents (for app sign-in, push and team texting) and consent to SMS | both | at the meeting |
| C10 | Answers to the 8 kickoff questions (proposal p.13): team growth / assistant seat; BoldTrail options; newsletter subscriber count + consent records; RealtyNinja plan; NexOne / SkySlope use; Canva plan; clients texting NRG Agent yes/no | both | at the meeting |

**January (Phase 1–3)**
- Newsletter list export with consent records (Phase 3).
- Native review of French, German, Spanish templates (Eduardo FR/ES, Elisabeth DE).
- Their three checklists' wording preferences (buyer, seller, follow-up) or approval of our drafts.
- Canva plan and one listing-presentation template (Phase 4).

---

## 4. What Roozbeh does (one at a time)

| When | Step | Time |
|---|---|---|
| Today | Approve and send the reply confirming Dec 22 11:00 + welcoming Chris (I send from info@ on your yes, then create the Calendar invite with a Meet link) | 2 min |
| Today | Check Google app status (D2); publish if still Testing | 10 min |
| By Dec 19 | Decide D1, D3, D5, D6; review the service agreement draft (D4) | 30 min |
| By Dec 19 | Confirm Stripe: a $250/month + HST price for "Andrade Home Team package" exists or let me create it in test mode first; subscription starts on trial day 15 (Jan 19 if trial starts Jan 5) | 10 min |
| Dec 22 | Run the meeting with Narges (agenda in §6) | 60 min |
| After Dec 22 | Cloudflare for SaaS on nrgtech.ca: enable Custom Hostnames, fallback origin + `customers.nrgtech.ca` (step-by-step guide from me; dashboard clicks) | 15 min |
| After PropTx submission | Order SimplyRETS Premium for Andrade (D6) | 10 min |
| Jan | Production deploys of each phase (`deploy_worker.sh`), approve previews one at a time | per phase |

---

## 5. What I build and deploy (NRG Agent, nrgtech.ca Worker only)

All on a build copy, through `nrg-ai/scripts/deploy_worker.sh` (lint + journey test + auto-rollback). Never the OIH Worker.

### Before the meeting (Dec 16–21)
1. **Reply + invite** (after your yes).
2. **Save brand files** from the Dec 5 email into `NRGTech-Client-Projects/Andrade-Home-Team/brand/` (needs your OK to download the 6 attachments, ~10 MB).
3. **Service agreement draft** (D4) and the PropTx form walkthrough for the meeting.
4. **Admin record** in nrgtech.ca/admin (customer, journey stage "Onboarding").
5. **Tenant 2 "Andrade Home Team"**, segment Team, 2 seats, owner Eduardo, member Elisabeth, **trial not started** (starts Jan 5); brand kit from their logo + headshots; draft email signatures for both. Invitations go out only at the meeting.
6. **Website lead key** for tenant 2 + the ~20-line forward snippet for their `/api/contact` (same pattern as OIH) and a test page, ready to hand to Chris.
7. **Meeting pack**: one-page agenda + checklist (§6), phone install steps.

### Phase 1, Jan 5 → ~Jan 23 (day-one value)
| Piece | State today | Work |
|---|---|---|
| Website forms → NRG Agent (+ first reply drafted) | live engine | Chris pastes the forward into `/api/contact`; test with an @nrgtech.ca address |
| Every lead copied to BoldTrail | new | Send each lead to their Lead Dropbox address (or Zapier); retire Supabase routing after 1 clean week |
| Calendly bookings → leads + calendar | new for tenants | Calendly webhook (or notification-email parse) into the lead intake |
| Follow-up cadences, email + text, stop on reply | partial (first reply live) | Multi-step cadences per lead source, editable templates; Twilio Canadian number for the team; STOP + French ARRET handling |
| Birthdays + anniversaries | live for FUB only | CSV import with column mapping (BoldTrail preset), daily digest, greetings drafted a week ahead |
| Branded checklists (buyer, seller, follow-up) | partial | Public branded form framework on our Worker; submissions → client + to-do + push; "send checklist" by email/text |
| Team routing, Today, GCI, team page | **live** | Configure: Elisabeth gets DE/ES leads, Eduardo FR/ES/seller leads (confirm at meeting) |
| Mail lanes (D1) | Resend live, gmail.send live | Resend domain andradehometeam.ca (3 GoDaddy records via Chris); per-tenant From/Reply-To |
→ **Supabase can be cancelled** once BoldTrail copies are clean (target end of January; it will renew once on Dec 22).

### Phase 2, from board approval (~mid-January) → ~6 weeks
Listings API + embeddable widget on their static pages, hosted listing pages and the **gated sold-prices (VOW) page** on homes.andradehometeam.ca, AI home evaluations with agent edit + branded CMA PDF (port the OIH engine to the tenant model). PropTx URL switch from RealtyNinja to ours. → **RealtyNinja can be cancelled** (it will renew Jan 3 and likely once more on Feb 3; tell Eduardo now so it isn't a surprise).

### Phase 3 (weeks 7–12) and Phase 4 (weeks 10–16)
Newsletter + scheduler + bulk send with unsubscribe; NRG Agent by text for clients (owner switch, off by default); EN/FR/DE/ES. Then e-sign via SkySlope (partner access pending), Canva connection, push-to-talk voice + Siri shortcut.

---

## 6. Dec 22 meeting agenda (60 min, video)

1. (5) Welcome, timeline recap, Supabase/RealtyNinja timing.
2. (15) Eight kickoff questions + routing preferences + languages.
3. (10) Service agreement: walk through, sign.
4. (10) PropTx IDX/VOW agreement in the portal (screen-share), BoR name for approval.
5. (10) BoldTrail: find Lead Dropbox / Zapier; export contacts CSV.
6. (10) NRG Agent on both phones (app.nrgtech.ca → Add to Home Screen), try Connect Google on royallepage.ca, push on; Calendly access.
Follow-up email the same day: what was agreed, what each side does next, dates.

---

## 7. Timeline at a glance

| Date | Milestone |
|---|---|
| Dec 16 | Reply + invite sent; Google app status checked |
| Dec 19 | Agreement draft, tenant 2 + brand kit + lead snippet ready (not live to them) |
| **Dec 22** | Meeting: agreement signed, PropTx filed, BoldTrail export, phones. Supabase renews |
| Dec 23–Jan 2 | Holidays: DNS records (Resend + homes CNAME) via Chris; Cloudflare for SaaS setup; SimplyRETS ordered |
| Jan 3 | RealtyNinja renews (expected, keep it) |
| **Jan 5** | Trial starts, Phase 1 build week 1; forms forward live |
| ~Jan 19 | Billing starts (trial day 15) |
| ~Jan 23 | Phase 1 live; Supabase cancel date given |
| PropTx approval + ~6 wks | Phase 2 live; RealtyNinja cancel date given |

## 8. Risks
- **Meeting not yet confirmed** with 6 days to go, over the holidays.
- **Royal LePage Workspace** may block our Google app and auto-forwarding: covered by lane (a) in D1.
- **PropTx one-URL rule**: homes.andradehometeam.ca must be reachable (a placeholder page) before it can be named; andradehometeam.ca itself stays on RealtyNinja until the switch.
- **Holiday DNS**: Chris may be away Dec 23 – Jan 2; ask for his availability in the reply.
- **Margin**: expected cost CA$226/mo vs $250 price; watch SMS and newsletter volume against fair use.
- **Proposal validity** Dec 24: sign on Dec 22 or extend in writing.
