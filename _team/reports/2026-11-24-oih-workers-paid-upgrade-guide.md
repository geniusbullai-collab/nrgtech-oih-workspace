# Owner guide: move the OIH Cloudflare account to Workers Paid

_For Roozbeh. Written 2026-11-24 by the OIH CPU-errors task chat. Decision already made by Roozbeh (2026-11-24); this is only the click path. Billing is your click; nobody on the team changes the plan._

**Which account:** the Ottawa Ideal Homes Cloudflare account (account id `bba261f11dc077c63d4f202002ae133a`), the one that runs ottawaidealhomes.ca. **Not** the NRGTech account: that is a separate login and separate bill, and this upgrade does not touch it.

## Price (Cloudflare's published pricing, checked 2026-11-24)

| Item | Workers Paid |
|---|---|
| Subscription | **US$5.00 per month** minimum, per account, plus any tax Cloudflare adds for Canada |
| Included each month | 10 million requests, 30 million CPU-milliseconds, 1 million KV writes, 10 million KV reads |
| Beyond that | $0.30 per extra million requests, $0.02 per extra million CPU-ms, $5 per extra million KV writes |

What OIH will realistically pay: **US$5/month.** The site uses a small fraction of the included amounts (the 5-minute cron is about 8,600 runs a month; even at 100 ms each that is under 1 million CPU-ms of the 30 million included).

The page will show you the price before you confirm. If it shows anything other than US$5/month for "Workers Paid", stop and tell Rome.

## What changes

| Limit | Free (today) | Workers Paid |
|---|---|---|
| CPU time per run (web request or cron) | **10 ms** — the cause of today's "exceededResources" errors | **30 seconds** default (up to 5 min) |
| KV writes | **1,000 per day**, then every save fails until 7 pm Ottawa (the Video Studio / Google Ads outages of Sep 9 and Nov 3) | no daily cap; 1 million/month included |
| D1 database reads/writes | daily free caps, enforced since 1 Sep 2026 (queries fail when hit) | much higher monthly allowance, no daily cut-off |
| Outgoing calls per run (to Microsoft, FUB, SimplyRETS, Mailchimp…) | 50 | 10,000 |
| Secrets/settings per Worker | 64 (OIH uses ~35) | 128 |
| Requests per day | 100,000 | no limit |
| Worker size | 64 MB on both plans | 64 MB — **no change.** Cloudflare dropped the old 3 MB (free) / 10 MB (paid) compressed limit on 4 Sep 2026, so the "OIH Worker is near 3 MB" worry no longer applies on either plan. |

Nothing about the site, the domain, the admin, the data or the deploy command changes. No downtime.

## Click path (about 3 minutes)

1. Open **https://dash.cloudflare.com** and sign in with the Ottawa Ideal Homes Cloudflare login.
2. If you see an account list, pick the Ottawa Ideal Homes account (the one whose Workers list shows **oih-ai-search**).
3. Go straight to the plans page: **https://dash.cloudflare.com/bba261f11dc077c63d4f202002ae133a/workers/plans**
   (Same page by menu: left sidebar **Compute (Workers)** → **Workers & Pages** → the **Plans** link / "Upgrade" button on the right of the overview.)
4. Under **Workers Paid**, click **Purchase Workers Paid** (some accounts show "Upgrade").
5. Check the summary says **US$5.00 / month**. Use the card already on the account, or add one if asked (you type the card details yourself; never paste them into a chat).
6. Click **Confirm** / **Purchase**.
7. Optional but recommended: on the same Workers area, set a **spending limit** (for example US$20/month) or a billing **email alert**, so a runaway bug can never become a surprise bill.

## What you should see when it is done

- The plans page shows **Workers Paid** as your current plan.
- **Manage Account → Billing → Subscriptions** lists **Workers Paid — $5.00/month**.
- Cloudflare sends a receipt email to the account's billing address.

Then reply **"upgraded"** in the Rome chat. Ops will confirm from our side (plan readable in `_checks/kv_diag.sh`, cron CPU errors at zero over the next few hours) and tell you. You do **not** need to run a deploy for the upgrade to take effect; the next normal `./_checks/deploy.sh` will also pick it up.

## Does the upgrade alone fix the CPU errors?

**Yes for the errors themselves.** Ops measured it (2026-10-25 → 2026-11-24): 1,388 of 8,785 cron runs (15.8%) were killed, every one at exactly 10.0 ms of CPU, the Free limit; pages were not affected after 4 Nov. A normal cron run needs 20–50 ms and catch-up runs up to ~1,600 ms, all far below Paid's 30-second limit. No emails were lost (the sync re-reads after a killed run); the harm was delay, up to ~16 hours on 22–23 Nov for mail filing, alerts, saved searches and the occasion digest.

**The code fix is still worth doing, but it is no longer urgent:** it makes the 5-minute cron cheaper and keeps one slow job from holding the others up. Final recommendation goes in the task report once tech's measurements are in.
