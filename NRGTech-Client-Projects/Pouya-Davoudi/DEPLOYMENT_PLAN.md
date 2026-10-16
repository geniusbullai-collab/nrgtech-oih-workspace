# Pouya Davoudi — Deployment Plan

**Scope (contracted, all free to the client):**
1. An agent-owned website with bio, testimonials, an Ottawa market blog and buyer/seller guides
2. Full MLS listing search
3. A technical SEO foundation

**Not in scope:** the valuation tool, monthly SEO/GEO/content services and managed hosting. These are upsells after launch.
**Promised timeline:** 5 weeks from kickoff (proposal timeline). **Proposed kickoff:** Mon 2026-10-05 → **target launch Fri 2026-11-06**.
**Owner:** Claude (developer) with Roozbeh (approvals, client contact).

---

## ⚠️ Revision 2026-10-07: scope and schedule changed after Pouya's reply

Pouya answered the kickoff email on 2026-10-07. **This section overrides anything below that conflicts with it.**

### What changed

| Item | Before | Now |
|---|---|---|
| **MLS listing search** | In scope (free); the long pole of the schedule | **Dropped at his request.** No PropTx authorization, no SimplyRETS, no broker signature. Phase 4 and steps 1.4–1.5 are cancelled. The code stays in the site behind a switch (`features.mls` in `site/src/config.js`) in case he wants it later. |
| **Scope** | Website + MLS search + technical SEO | **Website + technical SEO** |
| **His running costs** | ≈ CA$1,000 in year 1 + board fee | **≈ CA$15–25 per year** (the domain only). Hosting stays $0 on Cloudflare's free plan. |
| **Target launch** | Fri 2026-11-06 | **Fri 2026-10-23 (proposed)**, since nothing now waits on a board approval. It depends on his headshot, the domain and his review. |
| **Our effort** | ≈ 63 hours | ≈ 45 hours (MLS phase removed) |

### What he gave us (now in the site)

- **Brokerage:** Royal LePage Team Realty. **Title:** Sales Representative.
- **Lead inbox:** pouya@royallepage.ca (confirmed).
- **Bio:** full-time agent; residential and commercial; buy, sell and rent; first-time buyers, downsizers and investors; Civil Engineering background.
- **Languages:** English, Persian (Farsi), Azeri.
- **Instagram:** @pouya_realtor.
- **Google Business Profile:** https://share.google/Ebd9CPXMCA7VGJQis (5.0 rating, 5 reviews as of 2026-10-07).
- **Domain:** first choice PouyaHomes.ca is taken. Second choice **PouyaRealtor.ca is available** (WHOIS checked 2026-10-07).

### Decisions from Roozbeh (2026-10-07, later the same day)

1. **Headshot:** received and on the site (original kept in `assets-source/`).
2. **Domain: pouyarealtor.ca, confirmed.** NRGTech registers it at GoDaddy, in a dedicated account, so we hold every access during the build. After delivery we hand that GoDaddy account to Pouya and he takes over renewals. Roozbeh gets Pouya's final OK (including the brokerage check on "REALTOR" in the name) and registers it.
3. **Name:** "Pouya Davoudi" is the brand across the site. The full registered name, "Pouya Davoudi Zanjani", is used in the footer, email signatures, legal pages and structured data.
4. **Testimonials page (phase 1):** his Google reviews shown on the site, a "Review on Google" button, and a form to leave a testimonial directly on the site.
5. **Listings page:** his own listings, with automatic and manual updating.

### Built on 2026-10-07

- **Headshot** on Home and About.
- **/testimonials:** Google rating and reviews, "Review Pouya on Google" button, and an on-site testimonial form. On-site testimonials stay hidden until Pouya approves them.
- **/listings** and a page per listing: photos, facts, an inquiry form, and a link to the full listing. Sold and leased listings move to a "Recently sold & leased" section.
- **/admin** (private, password-protected) for Pouya: his leads, testimonial approval, and adding or editing listings with photo upload (photos are resized automatically).
- His current listing, **93 Beaver Ridge ($965,000, MLS® X13840248)**, is saved as a **draft**. It needs bedrooms, a description and photos before it's published.
- Tested: every route, sign-in protection, photo upload, approve and publish flows, phone width, smoke test.

### Automatic listing updates: what's possible

**Reading his Royal LePage page automatically is not possible.** That site is protected by a Cloudflare bot check that blocks every automated reader, and we must not work around it. It would also break whenever Royal LePage changed their page.

Two real options:

| Option | How it works | Cost | Status |
|---|---|---|---|
| **Manual (built)** | Pouya or NRGTech adds a listing in /admin in a few minutes. | $0 | Live in the draft |
| **CREA DDF feed (official, automatic)** | CREA offers members a data feed of their own listings. New listings would appear on his site on their own. He requests it through his CREA member account. | Believed free for members; **to confirm** | Not started. Needs Pouya's go-ahead, since he declined "MLS data" once. This is a different, free feed limited to his own listings. |

The listings table already has a `source` column, so a DDF sync can be added without changing the pages.

### Decisions from Roozbeh (2026-10-07, third round)

1. **Hosting:** a separate Cloudflare account for this project under Roozbeh's own login, on the free plan. Steps: [HOSTING_SETUP.md](HOSTING_SETUP.md). Deploy script: `site/scripts/deploy.sh`.
2. **Google reviews:** go ahead. Pouya creates the key himself and pastes it into his admin Settings page. Guide to send him: [03_google_reviews_guide.md](03_google_reviews_guide.md).
3. **CREA DDF feed:** wanted. Findings, routes and what Pouya must do: [04_crea_ddf_listing_feed.md](04_crea_ddf_listing_feed.md).

### Added to the site (2026-10-07, third round)

- **Admin → Settings:** Pouya pastes his Google key there. It's stored encrypted, tested against Google immediately, and the page says "Connected" or shows Google's error in plain words. The same page will hold his CREA feed login later.

### CREA DDF feed: summary

- Free for Pouya (included in CREA membership). Option: "Member Website Feed – My Listings".
- His brokerage must permit it.
- He may not share the feed login with us, so he enters it in his admin himself.
- **Recommended: Route A** (he runs his own feed), switched on at handover. Route B (NRGTech becomes a CREA Technology Provider) costs $1,500 plus quarterly fees and is a separate business decision.
- Build: about 12–14 hours, after launch. **Launch on October 23 does not wait for it**; manual listings cover the gap.

### Still open

1. **Roozbeh:** create the Cloudflare account and token ([HOSTING_SETUP.md](HOSTING_SETUP.md)), then run the deploy script.
2. **Roozbeh:** register pouyarealtor.ca once Pouya's brokerage is fine with "REALTOR" in the name.
3. **Pouya:** 93 Beaver Ridge details (bedrooms, description, photos).
4. **Pouya:** Google key, following the guide. Needs the deployed admin link and password first.
5. **Pouya:** ask his broker about DDF permission (question 1 in the CREA document).
6. **Roozbeh:** decide whether to email CREA about hosting during the build, and whether NRGTech wants Route B as a product.
7. **Lead email sending:** a Resend account and DNS records, once the domain is registered.
8. **Admin record:** note on inquiry #14 that he withdrew MLS search on 2026-10-07.

### Revised steps

1. **Roozbeh:** hosting account and token → run `deploy.sh` → private preview link.
2. **Roozbeh:** send Pouya the reply ([02_reply_after_kickoff_answers.md](02_reply_after_kickoff_answers.md)), then the preview link, admin password and the Google guide.
3. **Pouya:** reviews the draft, adds his Google key, sends the 93 Beaver Ridge details, asks his broker about DDF. One round of changes, then written approval.
4. **Launch (target Fri 2026-10-23):** point pouyarealtor.ca at the site, turn off draft mode, submit the sitemap, run the smoke test.
5. **Handover:** admin walkthrough, then transfer the GoDaddy and Cloudflare accounts to him.
6. **After handover:** build and switch on the DDF listing feed (Route A).

Phases 2, 3, 5, 6 and 7 below still apply, minus anything about listings.

---

## 0. Decisions (settled 2026-10-02)

- **D1 Hosting:** Pouya's own Cloudflare account on his card, with NRGTech as Administrator.
- **D2 Content:** we write 5 main pages (Home, About, Buyers, Sellers, Contact) plus 3 starter blog posts.
- **D3 Testimonials:** connect his Google Business Profile if he has one. Since he has no reviews yet, ask him for quotes from past clients.
- **D4 Domain:** ask Pouya (in the kickoff email).

Original options, for reference:

| # | Decision | Recommendation |
|---|---|---|
| D1 | **Where the site is hosted, and who pays.** Pouya unticked managed hosting ($34/mo). | Use **Pouya's own Cloudflare account** on his card, with NRGTech invited as an Administrator. It fits "a website that's truly yours", NRGTech carries no running cost, and the free plan is enough to launch. Alternative: host it on NRGTech's account and absorb about US$5/mo. |
| D2 | **How much launch content we write for free.** His intake says "Please write it for me". | Write the launch set: Home, About (bio), Buyers guide, Sellers guide, Contact, plus **3 starter blog posts**. Ongoing posts are the $349/mo content upsell. |
| D3 | **What "testimonials" means at launch.** He has no Google Business Profile reviews yet. | A testimonials section built from quotes he sends us (with his clients' permission). Live Google reviews come with the Local SEO upsell. |
| D4 | **Domain:** `.ca` or `.com`. | His choice. Suggest `pouyadavoudi.ca`, and check that it's available first. |

---

## Phase 1 — Kickoff & accounts (Week 1, Oct 5–9)

The MLS approval is the **long pole**, so it starts on day 1. Everything else runs alongside it.

| Step | Action | Who | Cost (paid by Pouya, at cost) | Guide |
|---|---|---|---|---|
| 1.1 | Send the **kickoff email** with the missing-info checklist (§ A below) and a 30-minute kickoff call link | Roozbeh (I draft it) | — | Use the admin panel's Draft Email on #14 |
| 1.2 | **Register the domain** in Pouya's name, with WHOIS privacy on | Pouya, with us on a call | `.ca` ≈ CA$15–25/yr · `.com` ≈ US$10–11/yr | Use Cloudflare Registrar if it offers .ca at checkout; otherwise a CIRA-certified registrar, then point the nameservers to Cloudflare |
| 1.3 | **Create his Cloudflare account** (his email and card). Invite info@nrgtech.ca as Administrator. Add the domain as a zone. | Pouya, with us | Free plan $0. Workers Paid US$5/mo is optional (see note) | dash.cloudflare.com → Manage Account → Members |
| 1.4 | **SimplyRETS**: create the app under Pouya's name (Basic plan) | Pouya pays; we set it up | **US$99 one-time + US$49/mo** (verified on simplyrets.com 2026-10-02) | simplyrets.com → Get started. SimplyRETS needs credentials from the MLS. |
| 1.5 | **MLS data authorization (OREB → PropTx)**: Pouya asks OREB/PropTx for an IDX (public display) data feed for his own website through SimplyRETS as the vendor. **His broker of record must sign**, even though Pouya makes the buying decision himself. | Pouya + broker; we prepare the request | Board/PropTx fee: **unknown, confirm** | OREB member services. OREB listings come through PropTx (since Nov 2024). Ask SimplyRETS support (support@simplyrets.com) for their PropTx onboarding steps. |
| 1.6 | **Email sending**: create a Resend account, verify his domain (SPF/DKIM records in Cloudflare) | Us | Free tier $0 (3,000 emails/mo) | resend.com → Domains |
| 1.7 | **Google**: Search Console (domain property, DNS TXT) + GA4 property, owned by Pouya's Google account with us as a user | Pouya, with us | $0 | Do this before launch so data starts on day 1 |
| 1.8 | Create the project folder `NRGTech-Client-Projects/Pouya-Davoudi/site/` and a credentials file `~/.config/nrgtech/clients/pouya.env` (chmod 600) | Us | — | Same pattern as `nrg-ai/scripts/env.sh` |

**Cloudflare plan note:** the free Workers plan allows 100k requests/day, which is plenty for one agent's site. We'd move to Paid (US$5/mo) only if we use KV caching heavily: the free KV limit is 1,000 writes/day, and that limit is what broke OIH on 2026-09-09. **Design the build to cache in the Cache API, not KV**, so the free plan is enough.

---

## Phase 2 — Discovery & design (Week 1–2, Oct 7–14)

1. **Kickoff call (30 min).** Go through § A, then agree the sitemap and the look.
2. **Brand mini-kit.** Pouya has no logo, so we make a clean wordmark of his name plus one accent colour. Royal LePage branding rules apply: the brokerage name and logo are shown the way RLP requires. Ask him for his office's agent brand guidelines.
3. **Sitemap:**
   - Home: hero, search bar, featured listings, about teaser, guides, latest posts, contact
   - `/search`: full MLS search with list and map views
   - Listing detail (a modal plus a shareable URL)
   - `/about`: bio and testimonials
   - `/buyers` and `/sellers` guides
   - `/blog` and individual posts
   - `/contact`
   - Privacy policy and terms
4. **Design mockup** of the home page and the search page, published as a private preview link. **Pouya approves it in writing (email)** before the build starts.
5. **Copywriting** (D2). The draft bio comes from his facts sheet. Guides are Ottawa-specific (land transfer tax, OREB market, neighbourhoods). Pouya approves the copy.

---

## Phase 3 — Core website build (Weeks 2–3, Oct 13–23)

**Stack:** one Cloudflare Worker (`pouya-site`) on his account.
- Server-rendered HTML, the same architecture as OIH and nrgtech.ca, so there's no framework to maintain.
- **D1** stores leads and blog posts. **R2** (free tier) stores images.

1. Build a page template with shared header and footer used on every page. This avoids the header/footer drift we hit on OIH.
2. **Compliance on every page** (RECO/TRESA advertising rules):
   - the brokerage name shown prominently, plus his title ("Sales Representative" or as registered)
   - a contact-the-brokerage line
   - MLS®/REALTOR® trademark notices
3. **Lead forms** (contact, "ask about this listing", guide requests):
   - Saved to D1
   - Emailed to pouya@royallepage.ca through Resend
   - Each lead gets an automatic "thanks, I'll be in touch" reply
   - **CASL:** a separate, unticked consent box for marketing, with the consent text and timestamp stored (the CASL forms service wasn't bought, but a basic consent record is the minimum we should ship)
   - Spam protection with Cloudflare Turnstile (free)
4. **Blog engine:** posts stored in D1. A small password-protected `/admin` lets Pouya add a post. It's a trimmed copy of nrgtech.ca's blog CMS. Optional: if we skip it, posts go through us.
5. Testimonials section (D3), and a Privacy Policy that names the data we collect and why (PIPEDA).

---

## Phase 4 — MLS listing search (Weeks 3–4, Oct 20–30)

**Hard rule:** never point Pouya's site at OIH's SimplyRETS credentials, not even for testing. That feed is licensed to Narges. Build against **SimplyRETS's public demo feed** (`simplyrets:simplyrets`) until his credentials arrive.

1. Port and trim from OIH `worker.js`:
   - `fetchSimplyRetsListings`, `simplifyListing`, `LISTING_MODAL_JS`, `MAP_VIEW_JS`
   - The Leaflet map, which is free with no Google billing
   - The fixes already learned there: show `listingId` as the visible MLS® number (not `mlsId`), the defensive type re-filter, and the lot-size parser fix
2. **Search filters:** price, beds, baths, type, area (multi-select Ottawa neighbourhoods), and keyword. Plus list/map toggle, pagination and sorting.
3. **Listing detail:** photos, facts, remarks, map, listing brokerage attribution (required by IDX rules), and an "Ask Pouya about this home" form.
4. **Home page featured listings:** newest Ottawa listings, or his own listings if he has any (filter by his agent ID).
5. **Caching:** responses go in the Cache API for 15 minutes, which stays inside SimplyRETS's limits and the free plan.
6. **Compliance:** the data disclaimer and last-updated timestamp on every results page. Apply the PropTx display rules exactly as stated in the approved agreement (sold data stays hidden unless VOW-approved).
7. Switch to his live credentials (stored as Worker secrets via the single-secret API), then re-test.

**If MLS approval is late:** launch on time with search showing a "Listing search coming soon — call/email Pouya" panel, then switch it on when credentials arrive. Nothing else waits on it.

---

## Phase 5 — Technical SEO foundation (Week 4–5, Oct 27–Nov 3)

- A unique title and meta description on every page, plus Open Graph/Twitter cards and an OG image
- `sitemap.xml` (including listing URLs), `robots.txt`, and canonical URLs. The site-wide canonical bug from OIH must not repeat: **each page canonicalises to itself.**
- Schema: `RealEstateAgent` + `Person` (him), `Organization` (the brokerage), `BreadcrumbList`, `Article` on posts, and `FAQPage` on the guides
- Images: WebP, sized, lazy-loaded, with alt text. Fonts self-hosted or preloaded.
- **Target PageSpeed mobile ≥ 90** and passing Core Web Vitals. Measure with our PageSpeed key and record the scores in the handover.
- A real 404 page (no soft-404s), HTTPS only, and `www` → apex redirect

---

## Phase 6 — QA & launch (Week 5, Nov 2–6)

1. **QA checklist:**
   - Every page loads at 390px, 768px and desktop
   - No console errors
   - Every form sends to D1 and email, and the auto-reply arrives
   - Search filters, map and modal work
   - Compliance text shows on every page
   - Lighthouse scores recorded
2. **Post-deploy functional probe** (lesson from the 2026-10-01 outage): a script submits a test lead in `selfTest` mode and runs a live search after **every** deploy. A deploy fails if either one fails.
3. **Pouya's review** on the preview URL (`*.workers.dev`), with one round of fixes. Then written go-live approval.
4. **Go live:**
   - Attach the Worker to the domain as a Custom Domain
   - Check the DNS records are proxied (orange-cloud). A grey-cloud apex silently broke OIH.
   - Submit the sitemap in Search Console and request indexing of the key pages
5. **Brokerage profile link:** ask Pouya to add his new site to his Royal LePage profile and Instagram bio. This is a free backlink plus traffic.

---

## Phase 7 — Handover & close-out (Week 6)

1. A **handover doc**, delivered through the client portal, covering:
   - what was built
   - logins: what he owns and where
   - how to post a blog entry
   - how leads reach him
   - his pass-through bills and when they renew
2. Update the admin panel stage to delivered, and mark the project complete.
3. **30-day support window** for fixes (standard goodwill on a free build).
4. **Day-30 check-in** with traffic and leads from GA4. This is the moment to offer the upsells: Valuation Tool $350, Local SEO $289/mo, GEO $199/mo, Content $349/mo, and a CRM once leads arrive.

---

## Costs at a glance

**Pouya's pass-through costs (he pays the vendors directly):**

| Item | One-time | Recurring | Year 1 |
|---|---|---|---|
| Domain (.ca) | — | ~CA$15–25/yr | ~CA$20 |
| Cloudflare hosting (free plan) | — | $0 (US$5/mo if Paid is ever needed) | $0 |
| SimplyRETS Basic | US$99 | US$49/mo | **US$687** (≈ CA$950) |
| OREB/PropTx data fee | ? | ? | **to confirm (step 1.5)** |
| Resend, Turnstile, GA4, Search Console, Leaflet/OSM map | — | $0 | $0 |
| **Total** | | | **≈ CA$1,000 + board fee** |

**NRGTech's internal effort** (no charge to the client; this is our real cost of acquisition):

| Phase | Hours |
|---|---|
| Kickoff and accounts | ~6 |
| Design and copy | ~14 |
| Core build | ~16 |
| MLS search | ~12 |
| SEO | ~6 |
| QA and launch | ~6 |
| Handover | ~3 |
| **Total** | **≈ 63** |

Much of the MLS and admin code is reused from OIH and nrgtech.ca, which keeps this low.

---

## A. Missing information to request from Pouya (kickoff email)

1. Domain name preference (2–3 options)
2. Exact brokerage legal name and his RECO-registered title
3. Professional headshot, plus any photos of himself or the areas he serves
4. Bio facts: years licensed, neighbourhoods, languages, specialties, a personal touch
5. 2–5 client testimonials (first name + last initial, with permission), and whether he has a Google Business Profile (if he does, we connect it)
6. Instagram handle (and any other profiles)
7. His Royal LePage agent ID / PropTx member ID (for the feed and his own listings)
8. Broker of record's name and email (for the IDX authorization signature)
9. Lead destination: confirm pouya@royallepage.ca, or another inbox
10. Any sites he likes the look of (optional) and a target launch date
11. A card for pass-through costs, entered by him directly in Cloudflare and SimplyRETS (we never handle card numbers)

---

## Progress log

### 2026-10-02 (day 0)
- Decisions D1–D4 settled (see §0).
- **Kickoff email drafted:** [01_kickoff_email.md](01_kickoff_email.md). Roozbeh to send it from the admin panel (#14). → Step 1.1
- **Site built locally, ahead of schedule** (Phases 3–5, first pass) in `site/`:
  - Pages: Home, Search (list + map), Listing detail, About, Buyers, Sellers, Contact, Blog + 3 posts, Privacy, Terms, real 404
  - Leads: saved to the database first, then emailed via Resend (once keys are set), with an auto-reply. CASL consent box (unticked) stored with its wording and timestamp. Honeypot field, plus Turnstile when keys are set.
  - SEO: self-canonical URLs, unique titles and descriptions, schema (RealEstateAgent, Person, FAQPage, Article, RealEstateListing), sitemap.xml, robots.txt (blocks all crawlers while in draft)
  - Compliance: brokerage name and franchise line, CREA trademark notice, listing brokerage attribution, data disclaimer
  - Runs on the **SimplyRETS demo feed** (Houston sample data) until his PropTx feed is approved
  - Draft mode: a yellow banner, highlighted "waiting on Pouya" items, and noindex on every page
  - Verified: all routes return the right status codes, no horizontal overflow at 390px, one H1 per page, map + 24 markers working, lead paths tested (valid, no-JavaScript, invalid email, bot). `scripts/smoke.sh` passes.
- Run locally: `npx wrangler dev` in `site/`, or start the `pouya-site` preview in the app.

- **Roozbeh reviewed the draft and approved it: keep this format and layout.** Next changes are content only (his details, photos, brand colour).
- Kickoff email sent from the admin panel on 2026-10-02 at 13:27 UTC; Resend accepted it (logged as communication #11 on inquiry #14).

### Next
1. ~~Roozbeh sends the kickoff email.~~ Done. **Waiting on Pouya's reply** and his kickoff call booking.
2. On the call: domain, Cloudflare account, SimplyRETS account, and the OREB/PropTx authorization (steps 1.2–1.5).
3. Fill `src/config.js` with his details. Write his bio from his facts. Add testimonials. Review brand colour and wordmark with him.
4. Deploy a draft to his account's `*.workers.dev` for his review.

### 2026-10-07
- Pouya replied to the kickoff email. **MLS search dropped at his request**; see the revision section at the top.
- Site updated: search and listing pages switched off (404), home page reworked without the search box and listings, his bio, brokerage, title, languages, Instagram, Google rating and registered name added. Smoke test passes; no leftover search links.
- Domain checked: pouyahomes.ca taken, **pouyarealtor.ca available**.
- Remaining placeholders on the draft: headshot, review quotes.
- Later on 2026-10-07: Roozbeh's five decisions applied (see "Decisions from Roozbeh" and "Built on 2026-10-07" at the top). Headshot, /testimonials, /listings, /admin built and tested locally. Auto-sync from his Royal LePage page ruled out (bot check); CREA DDF noted as the official automatic option.
- 2026-10-07, third round: hosting decision recorded and `site/scripts/deploy.sh` written (syntax-checked, build dry-run; not yet run on a real account). Admin Settings page with encrypted Google key entry built and tested (bad key shows Google's error; pages stay up). CREA DDF researched and documented.
- 2026-10-07, fourth round: Pouya's logo supplied. Mark rebuilt as a transparent vector (colour + white) and a transparent PNG; site rebranded to his logo's navy and slate with Poppins headings; favicon replaced. Brand kit written: [BRAND_KIT.md](BRAND_KIT.md).

### 2026-10-09
- **Blog rebuilt to match the OIH blog's features**, with posts stored in the site's own database instead of WordPress:
  - Public: blog page with category filter, post pages with cover photo, a "Helpful" like button, and comments (name, optional private email, text). Comments appear straight away; bot trap and a one-per-minute limit per visitor.
  - Admin → Blog: all posts (drafts and published) with like and comment counts and a "to reply" count; visual editor (headings, bold, italic, lists, quote, links, photos, cover photo); draft or published; delete.
  - Admin → Comments: reader's email visible to Pouya only; **reply is shown publicly under the comment, marked "Author"**, and emailed to the reader once email sending is connected; edit or remove a reply; delete a comment.
  - Everything saved from the editor is cleaned: scripts, inline styles, iframes, tables, insecure images and unsafe links are removed. Pasted text comes in as plain text.
  - The three launch posts were moved into the database (migration 0006) and are now editable.
  - Blog posts and listing pages are now in the sitemap.
- Fixed: local admin sign-in failed in Safari because the session cookie was marked https-only; it is now https-only on https and plain on local http.
- Tested: public pages, likes, comments and their protections, the editor in a browser, draft/publish, reply, delete, phone width, smoke test.

### 2026-10-09 (second round): pending items built

**Scope decisions from Roozbeh**
- **CREA feed is on hold.** No MLS integration and no property search in this phase. He shows only his own listings. The "search all listings" link to his Royal LePage page was removed.
- **No Google Analytics.** The admin has its own Analytics tab instead.
- **All email uses pouya@royallepage.ca** as the inbox and reply address (see [EMAIL_SETUP.md](EMAIL_SETUP.md) for why the sender is on his own domain).

**Built and tested locally**
- **Royal LePage Team Realty logo**, the same as on ottawaidealhomes.ca: fixed bottom-left, transparent, appears when the footer is in view, white version over the navy footer. Links to his Royal LePage profile.
- **"Powered by NRGTECH"** line with the NRGTech logo at the bottom of the footer, the same as OIH.
- **Social icons** (Instagram, YouTube) in the footer and on the About page. Icons for Facebook, LinkedIn, TikTok and X are ready for when he supplies more links (`socials` in `site/src/config.js`).
- **Admin → Analytics:** pageviews, visits, leads, pageviews by day, top pages and where visitors came from, for 7 or 30 days. Counted by the site itself, with no cookies.
- **Admin → Settings → password change.** Other devices are signed out when it changes.
- **Spam check (Cloudflare Turnstile)** wired into the contact, testimonial and comment forms. It switches on at deploy if the token allows it.
- **Email (Resend)** wired into the deploy script. It switches on once the key is in the env file.
- **Social share image** (`/media/og-default.jpg`) used on every page that has no image of its own.
- **Ottawa skyline band** on the home page (Wikimedia Commons, CC BY-SA 2.5 CA, credited on the image and on the Terms page).
- **Privacy policy** updated: no Google Analytics; visits are counted without cookies.
- Blog posts and listing pages are in the sitemap.

**Still waiting (cannot be done from here)**
| Item | Waiting on |
|---|---|
| Putting the site online (private preview link) | Roozbeh: Cloudflare account + token ([HOSTING_SETUP.md](HOSTING_SETUP.md)) |
| Spam check switched on | Same token, with "Turnstile: Edit" |
| Lead and reply emails | Domain registered → Resend account + key ([EMAIL_SETUP.md](EMAIL_SETUP.md)) |
| Search Console, speed test | Site online on its domain |
| Live Google reviews | Pouya: Google key, pasted into his admin ([03_google_reviews_guide.md](03_google_reviews_guide.md)) |
| 93 Beaver Ridge published | Pouya: bedrooms, description, photos |
| His own photos (properties, neighbourhoods) | Pouya |
| Wording approved; domain confirmed | Pouya (Roozbeh has emailed him about the domain) |
| Draft mode off | Launch |

### 2026-10-13: ready to go online
- Pouya registered **pouyarealtor.ca** himself on 2026-10-09 at GoDaddy (WHOIS). It still points at GoDaddy's parking page. This changes the earlier plan (NRGTech registering it and handing the account over): the domain is already his.
- Added **review mode** (`SITE_MODE`): the complete site, a small "preview" banner, hidden from search engines. The deploy script uses it by default; `SITE_MODE=live` makes the site public.
- Deploy script now **connects pouyarealtor.ca and www** automatically once the domain is active on Cloudflare, and replaces GoDaddy's parking records.
- `www.pouyarealtor.ca` redirects to `pouyarealtor.ca`.
- Removed the last yellow placeholders (Google reviews, privacy note). No page has any left.
- Written: [GO_LIVE_GUIDE.md](GO_LIVE_GUIDE.md) (Roozbeh's 10 steps), [05_delivery_email.md](05_delivery_email.md), [ADMIN_GUIDE_FOR_POUYA.md](ADMIN_GUIDE_FOR_POUYA.md).
- **Blocking:** the Cloudflare account, the nameserver change at GoDaddy, and the API token. All three are in the go-live guide.
- **2026-10-13, later: the site is ONLINE (private preview, review mode)** at https://pouya-site.pouya-davoudi-website.workers.dev on the new Cloudflare account "Pouya Davoudi Website".
  - Token first lacked D1, KV and Turnstile permissions; Roozbeh added them. Deploy then succeeded on its first run, and a second run was clean.
  - Created: database `pouya-site`, photo storage `pouya-site-media`, Turnstile widget, admin password and settings key (saved in `~/.config/nrgtech/clients/pouya.env`).
  - Verified live: all pages, health check, admin protection, robots blocked, http → https redirect (added today), pages load in 0.3–0.8 s.
  - **Not verified:** a real form submission through the spam check (automation can't pass it by design) and Google's speed score (the shared test quota was used up). Roozbeh to send one test message from his own browser.
  - **Next:** add pouyarealtor.ca to the Cloudflare account, change nameservers at GoDaddy, re-run `deploy.sh` to connect the domain (GO_LIVE_GUIDE.md steps 2, 3, 7), then Resend.
- **2026-10-13, pre-delivery audit** (live preview crawled: 19 pages, every internal and external link checked):
  - Fixed and deployed: browser and phone home-screen icons (`favicon.ico`, `apple-touch-icon.png`, web manifest); security headers (https-only, no framing, no camera/mic/location); over-long page titles; Terms page description; a blog post dated in the future (migration 0008); admin menu on phones (one swipeable row) and brand fonts in the admin.
  - Checked clean: wording read-through, phone width on all pages, tap-target sizes, structured data, no stray files exposed, admin pages at phone width.
  - pouyarealtor.ca is now **added to the Cloudflare account (status: pending)**. Nameservers to set at GoDaddy: `alexis.ns.cloudflare.com`, `brianna.ns.cloudflare.com`. GoDaddy's are still in place.
  - Still unverified: a real person submitting a form through the spam check; Google's speed score.
- **2026-10-13, afternoon: LIVE ON THE DOMAIN (review mode).** https://pouyarealtor.ca
  - Nameservers changed at GoDaddy; Cloudflare marked the domain Active at 12:40.
  - Connecting failed at first: Cloudflare had imported GoDaddy's parking records (two A records on the root, a CNAME on www), and the "override" option in the deploy script did not replace them. After Roozbeh added **Zone → DNS → Edit** to the token, the three parking records were removed by hand and both addresses connected. A copy of the DNS records as they were is in `assets-source/dns-records-before-2026-10-13.json`.
  - Verified on the domain: smoke test, http → https, www → root, canonical addresses, share image, sitemap, review banner, search engines blocked.
  - **Spam check confirmed with a real person:** Roozbeh's test message at 10:14 was saved as lead #1.
  - **Email switched on** (Resend key saved; `RESEND_API_KEY`, `MAIL_FROM`, `LEAD_TO` set). Resend's DNS records are in the zone. **Not yet confirmed by a real email:** lead #1 was sent before email was on. One more test message is needed.
  - Remaining before public launch: email test, Pouya's review and approval, his listing details and Google key, then `SITE_MODE=live`, Search Console and a speed test.

### 2026-10-16: PUBLIC LAUNCH
- Pouya reviewed and approved the site (via Roozbeh). `SITE_MODE=live` set in the env file and deployed.
- Verified on https://pouyarealtor.ca: no review banner, no "noindex", robots.txt allows indexing and points to the sitemap (13 URLs), canonical addresses on the real domain, admin still hidden from search (`x-robots-tag: noindex`), Googlebot and Bingbot both get 200.
- The workers.dev preview address now 301-redirects to pouyarealtor.ca, so search engines see one copy. The deploy script tests the real domain once live.
- **Submitted to search engines:** all 13 URLs via IndexNow (api.indexnow.org and Bing both answered 202 = accepted). Key file at `/<key>.txt`; key kept in `assets-source/indexnow-key.txt`.
- **Google:** needs Search Console (Roozbeh's steps in the chat of 2026-10-16). Google no longer accepts anonymous sitemap pings.
- Live data at launch: lead #1 (Roozbeh's test, email skipped: sent before Resend was on), listing 93 Beaver Ridge still a draft, 3 posts published, Pouya has changed his admin password.
- **Still open:** one real email test; 93 Beaver Ridge details; Google Places key for review texts; Search Console verification and sitemap submission; speed test.
