# Mike Assad — Project Status

**Admin inquiry:** #15 · https://nrgtech.ca/admin/proposals/15
**Snapshot taken:** 2026-10-02, read from D1 (`nrgtech-proposals`)
**Stage:** `new` · proposal at **Version 2 (draft)** · not finalized · not sent · no client account

## Where we are

| Date (UTC) | Event |
|---|---|
| 2026-10-01 | Mike finished the NRG AI assessment, but the submit failed because of the finalize outage. The inquiry was rebuilt from his saved session (no emails were sent to him). |
| 2026-10-01 17:26 | Version 1 generated |
| 2026-10-02 12:50 | Version 2: website, listing search and booking scheduler set to $0 ("special pricing", $3,390 waived), plus checkbox and lock rules |

There is nothing after that: no finalize, no email to Mike, no portal account, no demo meeting, no selections, no NDA, no intake form.

## What we know (from the transcript)

- Solo Royal LePage agent in **Ottawa and the surrounding areas**. Email: mikeassad@royallepage.ca. Phone: none on file.
- No website of his own. He has a generic Royal LePage profile that he doesn't use. Leads are tracked in a **spreadsheet**.
- Gets about **5 leads a month** and wants **10**.
- Wants:
  - MLS search focused on nearby Ottawa neighbourhoods
  - Lead capture (home valuation form and new-listing alerts)
  - A CRM with automated follow-up
  - A booking calendar
  - A social-to-website funnel: his social posts send people to the site so they can browse and book
- Already does his own social media. Content help is a possible add-on later.
- Reference sites: **Tom Storey** (Toronto) and **@thehannahfowler** (Ottawa).
- Prefers to pay upfront, wants to start within **the next couple of weeks**, and is the sole decision maker.

## Version 2 pricing (as drafted)

| Item | Price |
|---|---|
| A Website That's Finally Yours | ~~$2,200~~ **$0** |
| Ottawa-Focused Listing Search | ~~$750~~ **$0** + MLS board feed passed through at cost |
| Make It Easy to Book Time With You | ~~$440~~ **$0** |
| Replace the Spreadsheet With a Real System (CRM) | $900 |
| Automatic Follow-Up (nurture) | $590 |
| Lead Capture Done the Right Way (CASL forms) | $339 |
| Your Site, Always Online and Secure (hosting) | $34/mo |
| Pass-through costs | MLS feed "$50–200/mo"; GoHighLevel $97/mo (only if he takes the CRM) |

Maximum setup cost is $1,829. The deposit is 50% of the paid one-time items he selects.

## What we still need before the project can start

### Fix before sending (our side)

1. **The portal can't do what Version 2 promises.** The client portal only has plain checkboxes, so it can't:
   - lock hosting on when he picks only the $0 items, or
   - add the CRM automatically when he picks nurture or CASL forms.

   This is the same gap that let Pouya untick hosting. Either build these rules into `/portal` before sending (recommended; small change, reusable for every client), or drop that wording from the proposal.
2. **MLS feed cost doesn't match Pouya's proposal.** Mike's says "$50–200/mo". Pouya's says "SimplyRETS $49/mo". The verified figures are **US$49/mo + a US$99 one-time connection fee** (simplyrets.com, 2026-10-02), plus any PropTx/OREB data fee (still to be confirmed). Use one standard wording for both.
3. Finalize, then send through the admin panel (Finalize Initial or Final Proposal → Draft Email).

### Client steps

4. Demo call. The Calendly link is in the admin panel.
5. Selections and confirmation in the portal, then pay the deposit (Stripe).
6. Sign the NDA, then fill in the intake form.

### Intake data the standard form doesn't ask for (add these to his form)

- Phone number, the exact brokerage name, and his RECO title
- Domain preference
- Headshot, logo or colours
- Social account URLs (Instagram, Facebook)
- Booking: which tool he uses and what types of appointments
- CRM:
  - a GoHighLevel account (his own card, or our sub-account)
  - an export of his lead spreadsheet to import
  - the email/SMS sending identity
  - the follow-up cadence he wants
- MLS: the IDX authorization signed by his broker of record (same process as Pouya, step 1.5 in Pouya's plan)
- Neighbourhoods to feature in "nearby" search

Once all of this is in, I'll write a `DEPLOYMENT_PLAN.md` for Mike using Pouya's plan as the template.
