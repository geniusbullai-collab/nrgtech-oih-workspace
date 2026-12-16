# NRG Agent: Phase 1 build plan for Andrade Home Team (for Roozbeh's approval)

_2026-12-16. Plan first, per the house rule for engine changes: nothing here is built or deployed until Roozbeh approves. Each piece is built on a build copy, tested locally and in the journey test, previewed, and shipped through `nrg-ai/scripts/deploy_worker.sh` one at a time on his go. Everything is generic (any NRG Agent tenant gets it); Andrade is the first user._

Target: all of B1–B8 live by **Mon Jan 5, 2027** so Phase 1 starts the day their trial starts, and the "Phase 1 live in about three weeks" promise is comfortable.

## What is already live and only needs configuring
| Need | Live today | For Andrade |
|---|---|---|
| Website leads → client + to-do + drafted first reply + push | `/api/leads/in` with a per-tenant key | Lead key + Chris's snippet (Part A of the Chris pack) |
| Team of 2, routing by language/seller, Team Today, GCI, team facts | P1–P5 (Dec 3–4) | Set routing at kickoff |
| Brand kit, email signatures, documents, CMA PDF | yes | Their logo + headshots |
| Texting (Twilio), CASL gate, STOP | yes | A Canadian number for the tenant (admin form exists) |
| Gmail send (after a Send tap) + Google Calendar | yes (Google app status to check) | Try on royallepage.ca at kickoff |
| Birthdays/anniversaries | **Follow Up Boss only** | → B5 |

## What we build (B1–B8)

| # | Piece | What it does | Why Andrade needs it | Size (est.) |
|---|---|---|---|---|
| **B1** | **Prepare a customer (admin)** | Staff create a tenant ahead of time: name, plan (team), seats, owner + member emails, brand files, routing, lead key, texting number, **trial start date**. Users exist but get **no email** until staff press "Send invitations". The trial counts from the chosen date, not from sign-in. | Today a tenant only appears when the owner first signs in, which starts the trial at once. B1 lets us have everything ready now and start the trial on Jan 5 (as promised). | ½ day |
| **B2** | **Lead copy to the team's CRM by email** (BoldTrail Lead Dropbox) | Per-tenant setting "Copy every new lead to: <address>" (or a Zapier webhook URL). Each new lead is sent in a plain, parser-friendly format (name, email, phone, source, message), queued with retries, shown in admin. Reuses the CRM write-back queue (built for Follow Up Boss). | "Every lead copied to BoldTrail" (proposal Phase 1) and the condition for cancelling Supabase. | ½ day |
| **B3** | **Calendly bookings** | Per-tenant Calendly connection (personal access token, OAuth later): webhook `invitee.created/canceled` → contact + to-do + calendar entry, routed like a website lead; a cancellation updates the to-do. | Calendly bookings are one of the three lead sources Supabase logs today. (Calendly webhooks need their Standard plan or higher: check at kickoff; fallback: Calendly's own notification email forwarded to the tenant's inbound address.) | ½–1 day |
| **B4** | **Follow-up cadences** | Per-tenant sequences by lead type, e.g. day 0 drafted reply → day 1 text → day 3 email → day 7 check-in; every step a draft on Today unless the owner switches that step to automatic; **stops on any reply**, on opt-out, or when the agent marks the lead handled; editable templates; consent-checked (implied consent = replies only, no marketing). | "Automatic lead follow-up by email and text", the client's #2 ask. Today only the first reply exists. | 1½ days |
| **B5** | **Birthdays and anniversaries from a CSV** | Birthday and home-anniversary fields on every client (not only FUB); CSV import with column mapping (a BoldTrail/rlpSPHERE preset once we see their export); the existing occasions engine, morning brief and drafted greetings a week ahead read these fields. | Their contacts live in BoldTrail, not FUB. | 1 day |
| **B6** | **Branded checklists and intake forms** | Public, branded forms hosted by NRG Agent (buyer checklist, seller checklist, follow-up/"dream home" form); a link the agent sends by email or text; submissions become client details + to-do + push; a completed-checklist PDF in the client's documents. | Proposal Phase 1 "branded checklists and intake forms". The form framework is also the base for evaluations (Phase 2) and e-sign intake (Phase 4). | 1½ days |
| **B7** | **Per-tenant sending domain** | Staff add a tenant's domain in admin → we create it in Resend, show the 3 DNS records, check verification; once verified, automated and cadence emails go out `From: <agent>@<their domain>`, `Reply-To:` the agent's real mailbox, Bcc-to-self optional. Never sends before verification (their DMARC is quarantine). | Eduardo works from royallepage.ca, which we cannot send as; automated mail must come from andradehometeam.ca. | 1 day |
| **B8** | **French opt-out words for texts** | ARRÊT / ARRET / DÉSABONNER / DESABONNER handled like STOP (Twilio's built-in list is English only); confirmation in the client's language. | CASL; they serve French-speaking clients. | ¼ day |

**Total ≈ 7–8 build days**, in this order: B1 → B2 → B7 → B4 → B5 → B6 → B3 → B8 (B1 first because every other piece needs the tenant; B2 + B7 before B4 because cadences need the BoldTrail copy and a sending domain).

## Infra steps (no code; Roozbeh's dashboard clicks with a guide, or me with his OK)
- **I1** Cloudflare for SaaS on nrgtech.ca (custom hostnames: fallback origin, `customers.nrgtech.ca`, Worker route for custom hostnames). Needed for `homes.andradehometeam.ca` before the PropTx filing. ~15 min.
- **I2** A placeholder page for `homes.<custom hostname>` in the Worker (branded "listings coming soon" is refused by PropTx, so it shows the team's name, contact and a link to their site): part of B1's deploy.
- **I3** Twilio: buy a local 613/343 number for the tenant when B1 is live; set its webhook (the admin form does this).

## Phase 2 (planned after Phase 1, separate approval)
Listings API + widget, hosted listing pages and sold-prices (VOW) gate on the custom hostname, OIH home-evaluation engine ported to tenants. Estimated 6 build days; starts when the PropTx agreement is filed.

## Risks and how this plan handles them
- **Another chat has uncommitted changes in `nrg-ai/src/worker.js`** (client journeys P4, 2026-12-16). I build on a separate copy and deploy only when that work is committed or its chat agrees, so nothing unreviewed ships inside this deploy (the 2026-12-02 lesson).
- **Automatic sends to real people:** every new automation ships with its switch OFF and is tested only with @nrgtech.ca addresses.
- **BoldTrail format unknown until kickoff:** B2 sends a generic, well-structured email; the exact Lead Dropbox format is adjusted after one real test.
