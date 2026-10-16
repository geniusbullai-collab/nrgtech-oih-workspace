# NRGTech, Ottawa agents introduction: Mailchimp campaign setup

Files in this folder
- `ottawa-agents-intro.html`: the email (Mailchimp-ready, 28 KB, well under Gmail's 102 KB clipping limit)
- `ottawa-agents-intro.txt`: plain-text version (paste into Mailchimp's plain-text tab)
- `preview-desktop.png`, `preview-mobile.png`: what it looks like (merge tags filled with samples)
- `_source/`: rebuild with `python3 _source/build_email.py` (edit `email.tpl.html` / `build_email.py`)

The two hosted images (banner, founder photo) are live at `nrgtech.ca/email/…`, and the logo at `nrgtech.ca/logo.png`, so the HTML needs no uploads.

---

## 1. Campaign settings (copy these)

| Field | Value |
|---|---|
| **From name** | `Narges at NRGTech` (a person's name lifts opens; company-only names read as marketing) |
| **From email** | `info@nrgtech.ca` (must be an address on nrgtech.ca; see section 3) |
| **Reply-to** | `info@nrgtech.ca`. The email invites replies; replies also help inbox placement. |
| **Preview text** | `A free 2-minute AI assessment shows what your website, CRM and follow-up are missing.` (85 chars) |

**Subject line: run an A/B test** (Mailchimp: *Setup → Subject → A/B test*)

- **A:** `Where do your Ottawa leads go after the form?` (46 chars: a question tied to their day-to-day)
- **B:** `Most Ottawa agent websites stop at lead capture` (47 chars: a direct claim)

Optional variant C, only if 95%+ of the audience has a first name: `*|FNAME|*, where do your leads go after the form?`

Why these: under ~50 characters (fully visible on phones), no "free", no exclamation marks, no ALL CAPS, no emoji, specific to Ottawa agents.

**A/B test setup:** test the subject line, 25% of the list per variant (about 1,000 each), **winner by click rate** (not opens: Apple Mail's privacy feature inflates opens), wait 4 hours, then the winner goes to the other 50%.

## 2. Build the campaign

1. Mailchimp → **Create → Email → Regular**. Pick the Ottawa agents audience.
2. Fill in section 1's settings.
3. **Design → Code your own → Paste in code** → paste all of `ottawa-agents-intro.html`.
4. In the design editor, open the **plain-text** tab and paste `ottawa-agents-intro.txt`.
5. **Enable:** track opens, track clicks in HTML and plain text.
6. Send yourself a test (**Preview and Test → Send a test email**) to a Gmail, an Outlook and an iPhone before anything else. Tap all three "Start your free assessment" buttons.

## 3. Deliverability: do this BEFORE sending (biggest open-rate lever)

I checked nrgtech.ca's public DNS on 2026-09-24:

| Record | Found | Meaning |
|---|---|---|
| SPF | `v=spf1 include:_spf.google.com ~all` | Only Google Workspace is authorized |
| DMARC | `p=none` | Monitoring only, nothing enforced |
| Mailchimp DKIM (`k2._domainkey`, `k3._domainkey`) | **missing** | Mailchimp isn't authenticated as a sender for nrgtech.ca |

Without Mailchimp's DKIM, the email goes out "via mcsv.net" and fails domain alignment. For a 4,000-recipient send from a domain with no bulk history, that risks the spam folder, which would waste the whole send.

**Fix (5 minutes):** Mailchimp → *Account → Settings → Domains → Add & Verify* → `nrgtech.ca` → *Authenticate*. It shows two CNAME records to add in Cloudflare DNS (they are `k2._domainkey` → `dkim2.mcsv.net` and `k3._domainkey` → `dkim3.mcsv.net`; use the exact values it shows). Add them, click Verify. **I can add the two records for you in Cloudflare: just tell me.**

Also worth doing:
- **Batch the send.** A brand-new sending domain blasting 4,000 at once looks like spam to Gmail and Outlook. In the schedule step choose **Batch delivery** (about 1,300 per day over 3 days) if your plan has it. If not, the A/B test above already staggers the send by roughly 4 hours.
- **Clean the list first.** Run it through an email verifier; hard bounces above about 2% damage sender reputation, and Mailchimp can pause an account over a bad list.
- **Consent (CASL).** Mailchimp requires a permission-based list. For business-to-business email in Canada, implied consent can apply when the address is *published* (for example a public agent directory) without a "no unsolicited email" notice, **and** the message is relevant to their business. The email already carries: sender identification, a working unsubscribe, and Mailchimp's address block. Please confirm (a) where the 4,000 addresses came from and (b) that your Mailchimp audience settings have your **mailing address** and a truthful **permission reminder** (the email prints it in the footer). If the list came from a scrape or a purchase, Mailchimp's rules and CASL both put you at risk, so check with them before importing.

## 3b. Timing

- **Best send window:** Tuesday to Thursday, about 10:00 AM Eastern. Suggested: **Tuesday, September 29, 10:00 AM ET**. Avoid Monday mornings, Friday afternoons and weekends (agents are showing homes).
- **Follow-up:** 4 to 5 days later, use Mailchimp's **Resend to non-openers** with subject B (or the losing subject). This typically adds a meaningful share of extra opens for free.

## 4. How the email is built to lift opens and clicks

- **One goal, one destination.** Every button goes to the free NRG AI assessment (`nrgtech.ca/nrg-ai`): the hero, after the "what you get" section, and the close. Same CTA, three positions, so nobody scrolls past without a chance to click.
- **Risk reversal under the first button:** "2 minutes · Tailored plan within 24 hours · Pay nothing until you've confirmed it." (all true to the live flow).
- **Opens with their problem, not our company.** "Where do your leads go after they fill out your form?" is the subject, the headline and the one thing they can't answer quickly.
- **Skimmable:** about 500 words in short blocks, five numbered steps, four tiles, one proof block. The plain-spoken "Full disclosure: I'm an Ottawa agent too" builds trust with the exact audience.
- **No prices, no invented stats or testimonials.** Proof is only what's verifiable: Ottawa Ideal Homes and what runs there.
- **Phones first.** Buttons go full-width, tiles stack, tap targets are 50px+. Works with images off (live text, solid dark background, alt text on the logo).
- **Brand:** the live NRGTech kit: black and near-black surfaces, teal `#4fa7b8` and indigo `#7c8ce0`, Inter and IBM Plex Mono (with safe fallbacks in Gmail and Outlook), the three-node mesh mark.

## 5. Tracking

Every link carries `utm_source=mailchimp&utm_medium=email&utm_campaign=ottawa-agents-intro-2026-09&utm_content=<position>` with positions `hero-cta`, `mid-cta`, `close-cta`, `oih-link`, `solutions-link`, `header-logo`, `footer-site`. In Mailchimp's click map you can compare the three CTAs; in analytics filter by campaign name.

**What "good" looks like for a cold-ish B2B list** (rough guides, not promises): opens 25 to 40% (treat as directional), clicks 2 to 5%, unsubscribes under 0.5%, spam complaints under 0.1%. If complaints pass 0.3%, stop and fix the list before continuing.

## 6. After it sends

- Watch `info@nrgtech.ca`: replies will come, and a same-day answer is worth more than any subject line.
- Assessments started from this email land in the NRGTech admin inbox as usual; match them to the campaign by timing and by the click report in Mailchimp.
- Send the 24-hour follow-ups you promised. That claim is on the email.
