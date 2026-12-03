---
name: project-pouya-pending-and-brand
description: Pouya Davoudi site (#14) — what Claude is waiting on from Roozbeh and from Pouya (as of 2026-10-07), plus his brand kit (navy/slate, Poppins) from his logo
metadata:
  type: project
---

Companion to [[project-client-delivery]]. User said (2026-10-07) "I'll get back to those" about the pending items below — don't re-ask unprompted; pick them up when the user returns to them.

**Waiting on Roozbeh**
1. Create the separate Cloudflare account (free plan) + API token, save to `~/.config/nrgtech/clients/pouya.env`, run `NRGTech-Client-Projects/Pouya-Davoudi/site/scripts/deploy.sh` (steps: `HOSTING_SETUP.md`; script never run on a real account yet). Nothing is online until this is done.
2. Send Pouya the reply `02_reply_after_kickoff_answers.md`; after deploy send preview link + admin password + `03_google_reviews_guide.md`.
3. Register pouyarealtor.ca at GoDaddy (after Pouya's brokerage OKs "REALTOR" in the name); at launch add the zone to the new Cloudflare account and switch nameservers.
4. Decide: email CREA about hosting during the build? Does NRGTech want to become a CREA Technology Provider ($1,500 + quarterly fees)?
5. Note on admin inquiry #14 that Pouya withdrew MLS search on 2026-10-07.
6. Resend account + DNS for lead emails once the domain exists.

**Waiting on Pouya**
1. 93 Beaver Ridge details (bedrooms, description, photos) — listing is a draft.
2. Google Places API key, pasted by him into /admin → Settings (needs deployed admin first).
3. Ask his broker: does Royal LePage Team Realty participate in CREA DDF and may he set up a Member Website Feed? Then create the feed in REALTOR Link and paste the login into admin himself (never send it to us).
4. Brokerage logo files + Royal LePage rules for using them (DDF needs the brokerage logo on every page).
5. Confirm: his mark used alone (without the white crescent/window layers in his file); any RLP rule about his personal logo next to the brokerage name.
6. Review of the draft, one round of changes, written approval. Launch target Fri 2026-10-23.

**Brand kit (from his logo, applied 2026-10-07; full doc `Pouya-Davoudi/BRAND_KIT.md`)**
- Navy `#002446` (roof/wordmark: headings, buttons, footer), slate `#2A4348` (gable/tagline), teal `#3A6670` (derived tint for small highlights). Page `#FAFBFC`, mist `#EEF2F5`, line `#DCE3EA`.
- Fonts: Poppins (headings, logo text, caps labels with wide tracking) + Inter (body). Replaced the earlier Fraunces/brick-red placeholder theme.
- Logo: original `assets-source/logo-original.png` is RGBA and contains hidden WHITE layers (crescent + window) visible only on dark backgrounds. Mark = roof+chimney polygon + gable path, traced to vector (0.2% mismatch): `site/public/media/logo-mark.svg`, `logo-mark-white.svg`, transparent `logo-mark.png`; inline via `logoMark()` in `site/src/layout.js`; favicon `site/public/favicon.svg`.
- User approved the site's format/layout on 2026-10-02 — keep the layout; this change was colours, fonts and logo only.

**UPDATE 2026-10-09 (supersedes the lists above where they differ)**
- **CREA DDF is ON HOLD** by the user ("he did not ask for it"): no MLS, no property search this phase; don't raise it with Pouya. Removed from both waiting lists (broker permission, brokerage logo files for DDF, CREA email/Technology Provider decisions). `externalListingsUrl` set to null.
- **No Google Analytics**; admin has a first-party Analytics tab (`site/src/analytics.js`, tables pv_daily/pv_visitors/pv_referrers, `/api/hit` beacon, no cookies). OIH's tab uses Cloudflare RUM GraphQL — deliberately not copied to avoid an extra token.
- **Email rule:** pouya@royallepage.ca is the inbox (LEAD_TO) and reply-to for everything; sender must be on his own domain (`hello@pouyarealtor.ca`) because royallepage.ca can't be verified in Resend. User steps: `EMAIL_SETUP.md` (separate Resend account, free plan = 1 domain; RESEND_API_KEY into `~/.config/nrgtech/clients/pouya.env`; deploy.sh sets secrets).
- Built 2026-10-09: RLP Team Realty badge (assets extracted from OIH worker.js → `site/public/media/rlp-team-realty*.png`, same show-on-footer script), "Powered by NRGTECH" (`nrgtech-logo.png`, 15 px, links nrgtech.ca), social icons (IG https://www.instagram.com/pouya_realtor/ , YT https://www.youtube.com/@PouyaHomes ; user will ask Pouya for more), admin password change (PBKDF2 in settings, sessions invalidated), Turnstile on all forms (deploy.sh creates the widget; token needs Turnstile: Edit), OG image `og-default.jpg` (regenerate if the domain changes — it prints pouyarealtor.ca), Ottawa skyline band (Wikimedia, Óðinn, CC BY-SA 2.5 CA, credits in config `photoCredits` + /terms).
- **Still waiting on Roozbeh:** Cloudflare account+token → run deploy.sh; domain registration (he emailed Pouya 2026-10-09 for the domain decision); Resend account/key; note on inquiry #14 about MLS withdrawal.
- **Still waiting on Pouya:** domain confirmation; 93 Beaver Ridge details; Google Places key (after deploy); his own photos; approval of wording; more social links if any.

**UPDATE 2026-10-13 (latest):** user wants to go live TODAY for Pouya's final review. pouyarealtor.ca was registered by POUYA himself 2026-10-09 at GoDaddy (ns07/08.domaincontrol.com, parked) — so no GoDaddy account handover; nameservers must be changed in his GoDaddy account. `~/.config/nrgtech/clients/pouya.env` still did NOT exist. Site code complete: `SITE_MODE` var (draft local / review online default / live), www→apex 301, deploy.sh finds the zone, connects apex+www via Workers custom domains (`override_existing_dns_record`), sets SITE_URL. Local `.dev.vars` currently has SITE_MODE="review". User guide: `Pouya-Davoudi/GO_LIVE_GUIDE.md` (10 steps: CF account → add domain → GoDaddy nameservers → token → env file → deploy.sh → rerun when Active → Resend → delivery email `05_delivery_email.md` + `ADMIN_GUIDE_FOR_POUYA.md` → SITE_MODE=live after approval). deploy.sh still never run on a real account — expect to debug its first run. After go-live: Search Console submit, PageSpeed check, regenerate OG image only if domain changes.

**DEPLOYED 2026-10-13:** Pouya's site is ONLINE in review mode at https://pouya-site.pouya-davoudi-website.workers.dev (Cloudflare account "Pouya Davoudi Website", id ends b16b43; worker `pouya-site`; D1 `pouya-site`; KV `pouya-site-media`; Turnstile widget `pouya-site`). `~/.config/nrgtech/clients/pouya.env` now holds CLOUDFLARE_ACCOUNT_ID/API_TOKEN + generated ADMIN_PASSWORD + SETTINGS_KEY. `site/scripts/deploy.sh` RUNS FINE from Claude's session (not blocked) and is idempotent — proven twice. Token needed D1/KV/Turnstile Edit added after first check. Single-hop http→https + www→apex redirect added. NOT done yet: domain zone not in the account (GO_LIVE_GUIDE steps 2–3, then re-run deploy.sh to connect), Resend, real-human Turnstile form test (user), PageSpeed (public PSI quota exhausted — retry or use a key), SITE_MODE=live after Pouya approves. Don't sign in to the live /admin from the browser tools (real password on a non-local host) — ask the user to check it.

**2026-10-13 pre-delivery audit done + deployed:** icons/manifest, HSTS + frame + permissions headers, title-length rule (suffix dropped when > 62 chars), post dates fixed (migration 0008), admin mobile nav (single scroll row) + fonts. Crawl script kept at /private/tmp/claude-501/audit.py (ephemeral). Zone pouyarealtor.ca is now IN the Cloudflare account, status pending; assigned nameservers alexis.ns.cloudflare.com + brianna.ns.cloudflare.com; GoDaddy still on domaincontrol (user is waiting for Pouya to come to the office to change them). Then: re-run deploy.sh (connects apex + www), Resend (user has the step guide), delivery email. Still unverified: human Turnstile form test, PageSpeed.

**LIVE ON DOMAIN 2026-10-13 12:54:** https://pouyarealtor.ca serves the site in REVIEW mode (noindex, banner). Zone active (alexis/brianna.ns.cloudflare.com). Lesson: Cloudflare's zone import copies GoDaddy parking records (A 15.197.148.33 + 3.33.130.190 on apex, CNAME www→apex, all proxied) and Workers custom-domain attach then fails with 100117; `override_existing_dns_record` did NOT help — delete those records first (token needs Zone → DNS Edit), then PUT /workers/domains. Token now has DNS Edit. Resend: key saved in pouya.env, secrets set (MAIL_FROM "Pouya Davoudi <hello@pouyarealtor.ca>", LEAD_TO pouya@royallepage.ca); zone has send/rsend CNAMEs → forge.rmta.net + resend._domainkey TXT + GoDaddy-default _dmarc; restricted key can't query domain status. Human Turnstile test PASSED (lead #1 saved 14:14Z, email 'skipped' because Resend wasn't on yet). Open: one real email test (check leads.email_status = sent via D1 query), delivery email to Pouya + password by phone, his review, listing details, Google key, then SITE_MODE=live + Search Console + PageSpeed. dig returns empty in this sandbox at times — use curl/API instead.

**CLOSED 2026-10-13 — RankMyAgent:** user asked about connecting rankmyagent.com/pouya-davoudi. Their review widget needs RMA Premium (Pouya is not on it) and there is no way to push reviews into RMA. Pouya does NOT want any link to RankMyAgent on his site. Subject closed by the user: no widget, no buttons, no links — don't raise it again.

**PUBLIC 2026-10-16:** Pouya approved; SITE_MODE=live in pouya.env, deployed, indexable (robots allow + sitemap 13 URLs, no noindex). workers.dev preview now 301 → pouyarealtor.ca when live (index.js); deploy.sh smoke tests the domain when live. IndexNow submitted (api.indexnow.org + bing → 202); key in Pouya-Davoudi/assets-source/indexnow-key.txt and served at /<key>.txt (static file in site/public). Google needs Search Console — waiting on the user to create the Domain property and paste the TXT verification value (Claude adds it via the token's DNS Edit, then user clicks Verify + submits sitemap.xml). Pouya changed his admin password 2026-10-13 (settings.admin_password exists) — the pouya.env ADMIN_PASSWORD no longer works for him. Still open: real email test (no lead has email_status=sent yet), 93 Beaver Ridge (draft, 0 photos), Google Places key, PageSpeed. Local preview server not running — start it before running local smoke.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRGTech._
