# NRG Agent introduction email: audience and send guide

For Roozbeh. Written 2026-12-01 by Marketing (read-only; nothing was changed in Mailchimp or DNS).
The email (copy from Content, HTML from Design) lives in this folder. The September setup notes in `../CAMPAIGN-SETUP.md` still apply where this guide does not say otherwise.

## 1. Where the audience stands

| Item | State on 2026-12-01 | How I know |
|---|---|---|
| Ottawa agents audience in NRGTech's Mailchimp | about 4,000 addresses (September 2026 import); exact subscribed / unsubscribed / cleaned counts **not readable from here** (no Mailchimp key is stored for the NRGTech account and the Mailchimp connector only shows analytics in a dashboard) | memory + STATUS board |
| September intro email | built, **never sent** (STATUS: "built, unsent; DKIM needed first") | `_team/STATUS.md` |
| nrgtech.ca authenticated for Mailchimp | **No.** `k2._domainkey.nrgtech.ca` and `k3._domainkey.nrgtech.ca` have no CNAME | `dig` 2026-12-01 |
| nrgtech.ca SPF / DMARC | SPF `v=spf1 include:_spf.google.com ~all` (Google Workspace only); DMARC `p=none; rua=mailto:info@nrgtech.ca` | `dig` 2026-12-01 |
| Mailing address + permission reminder in the audience settings | unknown; confirm (Mailchimp will not send without an address) | |

Because the September email never went out, there are no September unsubscribes or bounces to suppress. There may still be people who unsubscribed or were cleaned after other sends from that account; Mailchimp keeps them out of any send automatically. The one thing worth doing is a list verification before the first send (step 3.3): a 4,000-address import that has sat for two months will contain dead addresses, and hard bounces above about 2% hurt the domain's reputation for every email after.

## 2. Blocker: authenticate nrgtech.ca first (10 minutes, one time)

Without DKIM the email leaves "via mcsv.net", fails DMARC alignment, and a 4,000-recipient first send from a domain with no bulk history has a real chance of landing in spam. This is the single biggest lever on the result.

1. Mailchimp (NRGTech account) → profile icon → **Account & billing → Settings → Domains**.
2. If `nrgtech.ca` is not listed: **Add & Verify Domain** → enter `info@nrgtech.ca` → Mailchimp emails a verification link to info@nrgtech.ca → click it.
3. Next to `nrgtech.ca` click **Authenticate** (or "Start authentication"). Mailchimp shows two CNAME records. They are normally:

   | Type | Name (host) | Value (target) |
   |---|---|---|
   | CNAME | `k2._domainkey.nrgtech.ca` | `dkim2.mcsv.net` |
   | CNAME | `k3._domainkey.nrgtech.ca` | `dkim3.mcsv.net` |

   Use the exact values on your screen if they differ.
4. Send Rome a screenshot or the two lines. **Ops adds them in Cloudflare DNS for nrgtech.ca** (Proxy status: DNS only / grey cloud, TTL Auto). Nothing else in DNS changes; Google Workspace mail is untouched because SPF and MX stay as they are.
5. Back in Mailchimp, after a few minutes, click **Verify / Check records**. The domain shows "Authenticated".
6. Optional, recommended after the first two clean sends: tighten DMARC from `p=none` to `p=quarantine` (Ops; not before authentication is green).

Test that it worked: send yourself a test (step 3.4) to a Gmail address, open it → three dots → Show original → it should say `DKIM: PASS with domain nrgtech.ca` and no "via mcsv.net" in the header line.

## 3. Build the send

3.1 **Read the audience.** Mailchimp → Audience → All contacts → pick the Ottawa agents audience → Overview. Write down Subscribed, Unsubscribed, Cleaned, and the last-import date. Tell Rome those four numbers.

3.2 **Suppress what should not get this email.** Audience → Segments → Create segment, "Contacts match ALL":
- Email marketing status is Subscribed (default; keeps unsubscribed/cleaned out)
- Tag is not `Client` / `Do not email` (if such tags exist; also exclude Pouya Davoudi, Sonya Schirmacher, Mike Assad, Shamil Jessa and anyone already an NRGTech client: they get a personal note from Client Success instead)
- Email address does not contain `nrgtech.ca` and does not contain `ottawaidealhomes.ca`
Save as `NRG Agent intro · Dec 2026`.

3.3 **Verify the list once** (recommended for a two-month-old import). Export the segment (Audience → Export) and run it through an email verifier (ZeroBounce, NeverBounce or similar; about $15 to $20 for 4,000). Re-import only the "valid" results with the tag `Verified 2026-12`, or mark the invalid ones as Cleaned by importing them with status Cleaned. If you would rather skip the cost, keep batch delivery (3.6) and watch the bounce rate on day 1 of batch 1: above 3%, stop and verify before batches 2 and 3.

3.4 **Campaign.** Create → Email → Regular → audience + segment above.

| Field | Value |
|---|---|
| From name | `Narges at NRGTech` (a person; same as September) unless `copy.md` says otherwise |
| From email / Reply-to | `info@nrgtech.ca` (must be on the authenticated domain) |
| Subject | A/B. A: `Your inbox, triaged before your first showing` · B: `NRG Agent: a real estate PA for $49.99/mo` |
| Preview text | `Drafts, briefs, comps and texts, each one a tap from sent. 14-day free trial, no card.` |
| Content | Design → Code your own → Paste in code → the HTML in this folder; plain-text tab → `.txt` |
| Tracking | opens on, clicks on; Google Analytics link tracking OFF (links carry `utm_campaign=nrg-agent-intro-2026-12`) |

Send a test to `info@nrgtech.ca` and your phone. Check: the DKIM line (section 2), both subject variants, every **Start your 14-day free trial** button lands on `nrgtech.ca/nrg-agent` with the UTM intact, the footer shows NRGTech's mailing address, unsubscribe and the permission reminder, prices read exactly $49.99 and $128.99, and nowhere does it say "NRG AI".

3.5 **A/B plan.** Setup → Subject line test → 20% + 20% of the segment (about 800 each) → winner by **click rate** (not opens: Apple Mail Privacy inflates opens) → wait **4 hours** → winner to the remaining 60%.

3.6 **Batch plan (pace the domain).** A domain with no bulk history should not send 4,000 in one hour. Preferred: in the schedule step choose **Batch delivery**, 3 batches, 1 hour apart on the same morning, if your plan has it. Otherwise split by hand: create three segments by the first letter of the email (A to H, I to P, Q to Z and digits) and send the same campaign on three consecutive days. Day 1 is the A/B test; days 2 and 3 use the winning subject straight away.

3.7 **Schedule.** Tuesday to Thursday, 10:00 AM Eastern. Proposed: **Tuesday 9 December 2026, 10:00 AM ET** (A/B; winner at about 2:00 PM), batches 2 and 3 on Wednesday 10 and Thursday 11 December, 10:00 AM. If the DKIM records and QA are not both green by Friday 5 December, move the whole thing to **Tuesday 13 January 2027** rather than into the week before Christmas (agents are off; opens collapse).

3.8 **Resend to non-openers.** 5 days after the last batch (Tuesday 16 December, or 20 January in the January plan), Campaign → Resend to non-openers, with the losing subject. One resend only.

## 4. CASL and Mailchimp permission (same as September, still open)

The email carries sender identification, the mailing address and an unsubscribe link. Implied consent for business-to-business email can apply when the address was published (an agent directory or brokerage roster) without a no-unsolicited-email notice, and the message is relevant to their business; NRG Agent for Ottawa agents meets the relevance test. What Rome needs from you, once: (a) where the ~4,000 addresses came from, and (b) that the audience's permission reminder says so truthfully (for example: "You are receiving this because your address is listed publicly as an Ottawa real estate professional"). If the list was bought or scraped, do not send through Mailchimp; they will suspend the account on complaints.

## 5. What good looks like (cold-ish B2B; directional, not promises)

| Metric | Good | Stop and tell Rome |
|---|---|---|
| Delivered | above 97% | bounces above 3% on batch 1 |
| Opens | 25 to 40% | |
| Clicks | 2 to 4% (about 80 to 160 visits to /nrg-agent) | |
| Trials started | the real metric: count sign-ups at app.nrgtech.ca in the 7 days after, by UTM in the admin analytics | |
| Unsubscribes | under 0.5% | above 1% |
| Spam complaints | under 0.1% | above 0.3%: pause remaining batches |
| Replies to info@nrgtech.ca | answer the same day; a reply is worth more than a click | |

Report to Rome: day-1 numbers after batch 1, then the day-7 trial count. Marketing turns them into the scorecard and decides whether a second email (feature deep-dive) goes out in January.
