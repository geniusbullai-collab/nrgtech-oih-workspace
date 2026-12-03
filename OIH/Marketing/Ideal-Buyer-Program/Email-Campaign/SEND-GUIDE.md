# Ideal Buyer Program email: audience and send guide

For Roozbeh. Written 2026-12-01 by Marketing (read-only audit; nothing was imported, tagged or sent).
The email itself (copy from Content, HTML from Design) lives in this folder; this guide covers who gets it and how to send it.

## 1. What is in each source today (counted 2026-12-01)

| Source | Total | With email | Breakdown | How counted |
|---|---|---|---|---|
| Follow Up Boss `royallepage436` | 474 people (524 rows after the Nov import, 26 of them merged/removed since) | 399 | Sphere 289 (218 with email), Leads 100 (54), Investors 101 (93), Past clients 34 (34). Consent on file: 349 are also subscribed in Mailchimp (express), 22 unsubscribed from the Mailchimp newsletter, 28 have no consent record | NRG Agent client table (synced from Follow Up Boss every 5 minutes; last sync 2026-12-01 13:40 UTC) |
| Mailchimp audience "Ottawa Ideal Homes" (`dda72f5c4b`, us18) | about 1,580 subscribed | all | 1,232 are Mailchimp-only people; 349 are also in Follow Up Boss. Join dates: 498 added 2026-10-05, 698 added 2026-11-12, the rest May to October sign-ups. Unsubscribed/cleaned seen: 20 (only those also known to the app; read the true number in Mailchimp → Audience → Overview) | NRG Agent Mailchimp sync (read-only, every 6 h; last 2026-12-01 12:10 UTC) |
| Website subscribers (ottawaidealhomes.ca admin → Subscribers → Website) | 29 | 29 | 11 are test addresses (@nrgtech.ca / "test" / example), so 18 real people. All joined in the last 6 months (Aug to Nov 2026). 2 ticked the optional "Narges may email me" box (express, written). 0 unsubscribed. 6 already pushed to Mailchimp | D1 `subscribers` table |
| Website inquiries (same admin, Inbox) | 33 distinct emails | 33 | every one is already in the Website subscribers list above; nothing extra to add | D1 `inquiries` |

Overlap: the three sources already overlap heavily (349 Follow Up Boss people are in Mailchimp; the 6 synced website people are too). After dedupe the whole base is roughly **1,650 unique addresses**, of which about **1,600 can be emailed** (see section 3).

What I could not read: the live Mailchimp member statuses (unsubscribed, cleaned, pending) and Follow Up Boss tags. The counts above come from the app's read-only copies, which are hours old at most. Read the exact totals in Mailchimp before you send (step 4.1).

## 2. Recommendation

Send from the existing Mailchimp audience "Ottawa Ideal Homes". Do not create a second audience: Mailchimp bills on total contacts across audiences, and a duplicate audience would lose the unsubscribe history. Add the missing people to it with tags, then send to one saved segment.

| Segment (tag) | Who | Size (approx.) | CASL basis | Include? |
|---|---|---|---|---|
| `IBP · Past clients` | Follow Up Boss kind "past client" | 34 | Implied consent: purchase within the last 2 years (existing business relationship); 31 of them are also newsletter subscribers (express) | Yes, all 34. Any closing older than 2 years that is not a newsletter subscriber: drop |
| `IBP · Leads` | Follow Up Boss kind "lead" or "investor", stage new/active/nurture | 147 with email | Express for the 128 subscribed in Mailchimp; implied (inquiry within 6 months) for the ones with a dated contact in the last 6 months; none for the rest | Yes for express + recent; drop the 3 unsubscribed and anyone whose last contact is older than 6 months with no newsletter opt-in |
| `IBP · Sphere` | Follow Up Boss kind "sphere" | 218 with email | Express for the 188 subscribed in Mailchimp; the 14 with no record and no inquiry have no CASL basis | Yes for the 188 (+ up to 8 contacted in the last 6 months); drop 16 unsubscribed and the rest |
| `IBP · Newsletter` | Mailchimp-only members | 1,232 | Express on paper (status "subscribed"). Caveat: 1,196 of them arrived in two bulk imports (5 Oct and 12 Nov 2026), not through a sign-up form. Express consent needs the person's own action, so Narges must be able to say where those lists came from | Yes if Narges confirms they are her own sign-ups/clients (open-house sheets, her phone contacts who agreed). If a batch cannot be explained, leave that batch out |
| `IBP · Website` | Website subscribers, test addresses removed | 18 | 2 express (ticked box on /buyers or /resources/ottawa-guide); 16 implied (inquiry within 6 months: Home Evaluation, VOW sign-up, contact form) | Yes, all 18 |

Always exclude: anyone Mailchimp shows as Unsubscribed or Cleaned (Mailchimp blocks them automatically; never re-import them), the 22 Follow Up Boss people marked "Unsubscribed from the Mailchimp newsletter", test addresses, Narges's and your own addresses, and other agents, lenders, lawyers and vendors in Follow Up Boss (they are "sphere" there; filter by her tags when exporting). The email footer already says it is not meant to solicit buyers under contract with another brokerage.

## 3. Build the audience (about 40 minutes, once)

Nothing here sends anything. Mailchimp updates existing contacts instead of duplicating them when you import with "Update existing contacts" ticked.

1. **Follow Up Boss export.** Sign in at `royallepage436.followupboss.com` → People → filter Stage = Past Client → the three-dot menu → Export → CSV. Repeat for Lead + Investor stages (one file) and for Sphere (one file). You get three CSV files with name, email, phone, stage, tags.
2. **Clean the three files** (any spreadsheet): delete rows with no email; delete rows whose tag or notes say agent, lender, lawyer, inspector, vendor; delete rows you know are test records. Keep the columns Email, First Name, Last Name, Stage. Save each.
3. **Mailchimp import, three times.** Mailchimp → Audience → All contacts → Add contacts → Import contacts → Upload a file → pick the first CSV → match Email, First name, Last name → Status: **Subscribed** → tick **Update any existing contacts** → Tags: type `IBP · Past clients` (or `IBP · Leads`, `IBP · Sphere` for the other files) → Import. Mailchimp will refuse any address already unsubscribed; that is correct.
4. **Website people.** In the OIH admin (ottawaidealhomes.ca/admin → Subscribers → Website tab) read the list, skip test rows, and add the 18 real addresses the same way (a small CSV with Email, Name) with tag `IBP · Website`. If the admin offers "Add to Mailchimp" on a row, that works too.
5. **Tag the existing newsletter members.** Audience → All contacts → filter "Tag is not any of IBP ·…" (or simply select all) → Actions → Add tag `IBP · Newsletter`. Tags are labels only; nothing is sent.
6. **Make the segment.** Audience → Segments → Create segment → "Contacts match ANY of the following": Tag is `IBP · Past clients`, Tag is `IBP · Leads`, Tag is `IBP · Sphere`, Tag is `IBP · Newsletter`, Tag is `IBP · Website` → Preview → Save as `Ideal Buyer Program · Dec 2026`. Mailchimp only ever sends to subscribed contacts inside a segment, so unsubscribed and cleaned people fall out by themselves.
7. **Audience settings check.** Audience → Settings → Audience name and defaults: default From name `Narges Shahsavarani`, default From email `narges@ottawaidealhomes.ca`, the mailing address must read `Royal LePage Team Realty, 1723 Carling Avenue, Ottawa, ON K2A 1C8`, and the permission reminder should say "You are receiving this because you are a client, subscriber or recent enquirer of Ottawa Ideal Homes (Narges Shahsavarani, Royal LePage Team Realty)".

## 4. Campaign settings

| Field | Value |
|---|---|
| Audience / segment | Ottawa Ideal Homes → `Ideal Buyer Program · Dec 2026` |
| From name | `Narges Shahsavarani` |
| From email / Reply-to | `narges@ottawaidealhomes.ca` |
| Subject | A/B test. A: `A $2,000 Welcome Home Gift, from Narges` · B: `Buying a home in Ottawa in 2027?` |
| Preview text | `After closing, $2,000 in gift cards for the sofa, the paint or the movers.` |
| Content | Design → Code your own → Paste in code → the HTML in this folder; plain-text tab → the `.txt` file |
| Tracking | Opens on, clicks on (HTML and plain text), Google Analytics link tracking OFF (the links already carry `utm_campaign=ibp-launch-2026-12`) |
| A/B | Subject line, 20% + 20% of the segment, winner by **click rate** after 4 hours, winner to the remaining 60% |

4.1 Before you build the campaign, open Audience → Overview and note: Subscribed, Unsubscribed, Cleaned, and the segment size. Tell Rome the four numbers; they go in the scorecard.

4.2 Domain authentication (recommended, 5 minutes). Mailchimp's DKIM records for ottawaidealhomes.ca are **not in DNS** (checked 2026-12-01: `k2._domainkey` and `k3._domainkey` have no CNAME). Without them the email goes out "via mcsv.net". Mailchimp → Account → Settings → Domains → `ottawaidealhomes.ca` → Authenticate → it shows two CNAME records (`k2._domainkey` → `dkim2.mcsv.net`, `k3._domainkey` → `dkim3.mcsv.net`; copy the exact values it shows). Give them to Rome; Ops adds them in the ottawaidealhomes.ca DNS (Cloudflare, DNS only / grey cloud) and you click Verify. If you skip this, the send still works; inbox placement is just a little worse.

## 5. Test, schedule, resend

1. Preview and Test → Send a test email → `info@nrgtech.ca` (and your own phone). Open it in Gmail, Outlook and iPhone Mail; click **Book a free consultation** (must land on calendly.com/ottawaidealhomes/consultation with the Ideal Buyer Program topic filled) and **Get the First-Time Buyer Guide** (/buyer-guide). Check the footer shows the Carling Avenue address, the unsubscribe link, "Royal LePage Team Realty, Brokerage" and the terms link.
2. Schedule: **Tuesday 9 December 2026, 10:00 AM Eastern** (consumers; mid-week, mid-morning). If Design/QA finish earlier, Thursday 4 December 10:00 AM works too. Avoid 12 to 26 December.
3. Resend to non-openers: 4 days later, **Saturday 13 December, 10:00 AM**, using the losing subject line, A or B (Campaign → Resend to non-openers). One resend only.
4. Do not send anything else to this audience for two weeks after.

## 6. What to watch (and what good looks like for a warm list)

| Metric | Watch for | Rough benchmark (not a promise) |
|---|---|---|
| Opens | directional only (Apple Mail inflates) | 35 to 55% |
| Clicks | the real signal; compare the two buttons (Book a free consultation vs Get the First-Time Buyer Guide) in the click map | 3 to 6% |
| Consultations booked | Calendly notifications + the admin Inbox (Ideal Buyer Program category) | the goal; report the count at day 7 |
| Unsubscribes | under 0.5%; above 1% means the bulk-import batches were not expecting her | |
| Spam complaints | above 0.1% stop; above 0.3% pause the resend and tell Rome | |
| Replies | land in narges@ottawaidealhomes.ca and the admin Activity log | answer same day |

Tell Rome the day-1 and day-7 numbers; Marketing turns them into the weekly scorecard.
