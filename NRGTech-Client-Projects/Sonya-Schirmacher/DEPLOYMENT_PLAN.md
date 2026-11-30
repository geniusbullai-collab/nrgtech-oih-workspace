# Sonya Schirmacher — Deployment Plan (2 days)

**Admin inquiry:** #16 · https://nrgtech.ca/admin/proposals/16
**Plan written:** Mon 2026-10-20 · **Target:** site complete and on her domain, in review mode, by end of **Tue 2026-10-21**. Public launch as soon as she approves.
**Approach:** reuse Pouya's finished site (pouyarealtor.ca) as the engine: admin, blog, listings, testimonials, lead capture, analytics, deploy script. Then add what Sonya's project needs, and redesign it with a new Airbnb-style look in her colours. Most of the 2 days goes on design, content and the new features, not on plumbing.

---

## 1. What she bought (from the confirmed final proposal, v7)

She confirmed **4 of 9 sections** on 2026-10-16 (selection [0,1,3,6], note "website"). All four are free to her.

| # | Section | Selected | Price to her |
|---|---|---|---|
| 0 | Custom website in her brand colours (bio, testimonials, listings, lead forms, mobile) | ✅ | $0 (was $2,200) |
| 1 | 8 community pages: Kanata, Stittsville, Arnprior, Pakenham, White Lake, Nepean, Constance Bay, Downtown Ottawa | ✅ | $0 (was $2,100) |
| 3 | CRM setup, pipelines, ~200-contact migration, website forms connected to the CRM | ✅ | $0 (was $900) |
| 6 | CASL-compliant lead capture + consent records | ✅ | $0 (was $339) |
| 2 | MLS/IDX listing search ($49/mo SimplyRETS) | ❌ | — |
| 4 | Automatic email + SMS follow-up | ❌ | — |
| 5 | CRM platform fee ($29/mo) | ❌ | — |
| 7 | Logo ($350) | ❌ | **Added free by Roozbeh** (see §3) |
| 8 | Managed hosting ($34/mo) | ❌ | Free Cloudflare plan in her own account, as for Pouya |

Status: NDA signed 2026-10-19, intake submitted 2026-10-19, no deposit (all selected items free).

## 2. Where her intake and her selection don't match (decisions needed today)

These need a decision from Roozbeh **before the build starts**. My recommendation is first in each row.

| # | Conflict | Options | Recommendation |
|---|---|---|---|
| **D1** | **CRM.** She bought "CRM setup" but not the platform fee, and the intake asks for texting from a local number. A GoHighLevel CRM costs about US$97/month on its own, and SMS needs a paid number and Canadian carrier registration. | (a) **Build the CRM into her website's admin:** contacts, buyer/seller pipeline stages, notes, CSV import/export, every website lead lands in it automatically. $0, done in the 2 days. (b) GoHighLevel: who pays the platform fee? Not finishable with SMS in 2 days. | **(a)** Then offer automatic follow-up + texting as the paid next step. |
| **D2** | **Lead alerts by text.** She wants new leads by email **and** text to 613-327-4512. | (a) Email alerts only for launch. (b) Text alerts via Twilio: ~US$1.15/month for a number + ~1¢ per text, on **her** card; about 1 hour of work, plus Twilio's sign-up checks. | **(a) at launch**, (b) right after if she wants it. |
| **D3** | **"Browse listings first",** but MLS search wasn't selected. | (a) **Her own listings**, added in her admin (as for Pouya). Home page leads with her listings and the community pages. (b) Add MLS back ($49/mo + board authorization; can't be done in 2 days). | **(a).** |
| **D4** | **Contact migration.** The proposal says migrate ~200 contacts; the intake says "Import existing contacts: **No**". | (a) Build the CSV import tool anyway; she imports when ready. (b) Skip. | **(a).** It's part of the CRM she bought. |
| **D5** | **Her title.** The intake says "Realtor"; her Royal LePage site says "Sales Representative". Ontario advertising rules (RECO) require her registered title. | Use "Sales Representative" (with REALTOR® as a CREA member mark). | Confirm with her. |
| **D6** | **Community list.** The proposal's 8 differ from areas in her bio (Crestview, Orleans, Rockland). | (a) Build the 8 contracted pages; mention the others in her bio and on the home page. (b) Swap some. | **(a).** Extra pages are a later add-on. |
| **D7** | **Her second domain.** `sonyahomes.com` is also hers (same GoDaddy account, same day as the main one, and it's on her email banner). | Redirect it to `sonyaschirmacher.com`. | Yes, if she gives access to both. |
| **D8** | **Lead inbox.** Gmail `sonyayouragent@gmail.com` (intake) vs `sonya.s@royallepage.ca` (banner). | Leads go to the address she asked for. | **Gmail**, as in her intake. |
| **D9** | **Email sending (Resend).** The free plan allows one domain per account. | (a) A separate free Resend account for her, as for Pouya. (b) One paid NRGTech account (US$20/mo, 10 domains) for all clients. | **(a)** today; consider (b) once there are 3+ clients. |

### Decisions made (Roozbeh, 2026-10-20)
- **D1 CRM:** built into her admin (contacts, pipeline, notes, CSV import/export). No GoHighLevel.
- **D2 Alerts:** email alerts at launch; text alerts later if she wants them.
- **D3 Listings:** her own listings only, managed in her admin. No MLS search on the site.
- **Property search (Roozbeh, 2026-10-20):** a **"Property search" tab** in the main navigation and a **section on the home page** send visitors to her free Royal LePage search, https://sonyaschirmacher.royallepage.ca (opens in a new tab). Roozbeh is getting the link to her own listings from Sonya today; those are showcased on her Listings page.
- **D9 Email:** a separate free Resend account for her domain.
- D4–D8 go ahead on the recommendations above unless Roozbeh says otherwise: CSV import tool built; title to confirm with her; the 8 contracted community pages; sonyahomes.com redirects; leads to her Gmail.

## 3. Branding (free addition): Airbnb as the benchmark

**Why Airbnb works for her:** warm, trustworthy, photo-led, very easy to use. A visitor finds a place in seconds. Her colours (navy, white, red) map naturally onto Airbnb's system of white space, near-black text and one strong red accent.

### Design principles taken from airbnb.ca (checked 2026-10-20)
- **White, uncluttered pages:** generous space; one font family in a few weights.
- **One accent colour, used sparingly:** Airbnb's red appears on the logo, the search button and key actions only. Sonya's red does the same job.
- **The pill-shaped search bar** in the header, split into segments with a round red button. For Sonya: **"Where" (community) · "Looking to" (buy / sell / rent) · "Budget"**. It leads to the matching community page or listings, with a "tell Sonya what you're looking for" form. It's a lead-capture tool, not an MLS search.
- **Top category tabs with small illustrations:** Airbnb has All / Homes / Experiences / Services. For Sonya: **Buy · Sell · Communities · Second homes abroad** (her Costa Rica / Mexico / Florida connections are a real differentiator).
- **Horizontal rows of rounded photo cards,** with a heart icon and a small white badge. For Sonya: rows titled "Sonya's listings", "Explore the communities Sonya knows", and "Client favourites" (testimonial cards with ★).
- **Small, quiet metadata** under each card: community · type · price.
- **A light grey footer** with simple link columns; the brokerage logo and compliance text sit here.

### Brand kit (to be finalised today)
| Element | Proposal |
|---|---|
| **Primary text / navy** | `#283048`, sampled from her banner. Used for headings and body text, like Airbnb's `#222`. |
| **Accent red** | `#E00828`, sampled from her banner, close to Royal LePage red. Used for the logo mark, the search button and main buttons, like Airbnb's red. |
| **Supporting** | White `#FFFFFF`, light grey `#F7F7F7` (sections and footer), border `#DDDDDD`, muted text `#6A6A6A` (Airbnb's own neutrals). |
| **Font** | **Plus Jakarta Sans** (free, Google Fonts). Airbnb's font (Cereal) is proprietary; this is the closest free match in feel: rounded, friendly, very readable. One family, weights 400/500/600/700. |
| **Shapes** | Cards rounded 12 px, buttons 8 px, the search bar fully round, soft shadows on hover only, like Airbnb. |
| **Logo** | A simple, single-colour mark that works at favicon size, in the spirit of Airbnb's one-line symbol. Concept: **a continuous-line house that also forms an "S"**, in red, beside the wordmark "Sonya Schirmacher" in navy. I'll present **3 concepts** today for Roozbeh to pick one, then deliver it as SVG, transparent PNG, white version, favicon and social image. |
| **Photography** | Her headshot (supplied, white background, ideal for a cut-out circle). Community images: properly licensed photos (Wikimedia / Creative Commons, credited), or her own if she has them. |

Deliverables: `BRAND_KIT.md`, a logo files folder, the colours and font applied site-wide.

## 4. Site map

| Page | Contents |
|---|---|
| **Home** | Header with logo, category tabs and pill search · hero with her headshot and "Find your place in Ottawa's west end, and beyond" · row of her listings · row of 8 community cards · "Client favourites" testimonials row · home evaluation band · about teaser · German-speaking note · contact |
| **Communities** (index + 8 pages) | Each page: hero image, about the area, lifestyle, housing types, why buyers choose it, her experience there, FAQ, "Get listings in [area]" form, and a home evaluation link. Written by us (she provides only her bio); she approves. |
| **Listings** (index + one page each) | Her own listings, managed in her admin |
| **Home evaluation** | Request form (address, property type, beds/baths, timeline, contact, CASL consent) → CRM + email |
| **Buying** / **Selling** guides | Adapted for the west end. **Not** copied from Pouya's site, since duplicate text across two sites hurts both in Google. |
| **Second homes abroad** | Short page on her Costa Rica / Riviera Maya / Tampa Bay connections, with a contact form |
| **About** | **Her own bio**, as supplied (typos fixed only), languages (English, German), Tony Robbins / animal sitter / traveller personality notes |
| **Testimonials** | Google rating and reviews (Places key), her client quotes, a "Review Sonya on Google" button, and an on-site form |
| **Contact** | Phone, Gmail, office, hours Mon–Sun 9–7, form |
| **Blog** | Built and ready, hidden from the menu until she publishes her first post. No borrowed articles. |
| Privacy, Terms | CASL / PIPEDA wording, photo credits |
| **Admin** | Leads · **CRM (contacts + pipeline + CSV import)** · Blog · Testimonials · Listings · Analytics · Settings |

Footer: Royal LePage Team Realty logo (the same office as Pouya, so the same badge), "Powered by NRGTECH", Instagram / Facebook / YouTube icons, her registered name and title, brokerage, CREA trademark text.

## 5. Two-day schedule

### Day 1 — today, Mon 2026-10-20
| When | Who | Task |
|---|---|---|
| Now | **Roozbeh** | Decide D1–D9 (§2) |
| Now | **Roozbeh** | Create Cloudflare account "Sonya Schirmacher Website" (free plan) + API token with the **same permissions as Pouya's, including Zone → DNS Edit and Turnstile**. Save to `~/.config/nrgtech/clients/sonya.env` |
| Now | **Roozbeh → Sonya** | Send the "what we need from you" message (§6) |
| +1 h | Claude | 3 logo concepts + brand kit draft → **Roozbeh picks one** |
| +1–4 h | Claude | Copy Pouya's engine into `Sonya-Schirmacher/site/`, fill her config, build the Airbnb-style design system (header, category tabs, pill search, card rows, footer) |
| +4–6 h | Claude | Pages: home, about (her bio), contact, testimonials, listings, buying, selling, second homes, home evaluation form |
| +6–8 h | Claude | 8 community pages (first drafts), CASL wording on every form |
| End of day | Claude | Deploy the **review preview** (`*.workers.dev`) on her Cloudflare account. Roozbeh reviews tonight or tomorrow morning |

### Day 2 — Tue 2026-10-21
| When | Who | Task |
|---|---|---|
| Morning | Claude | **CRM in admin:** contacts list, pipeline stages (New → Contacted → Showing/Appointment → Offer → Closed / Lost), notes, CSV import + export, every website form creates or updates a contact with its consent record |
| Morning | Roozbeh / Claude | Round of changes from Roozbeh's review |
| Midday | **Sonya** (with Roozbeh) | GoDaddy: change nameservers for `sonyaschirmacher.com` (and `sonyahomes.com`) to Cloudflare's |
| Midday | **Roozbeh** | Resend account + key for `sonyaschirmacher.com` (same guide as Pouya) |
| Afternoon | Claude | Connect the domain (+ www, + sonyahomes.com redirect), switch email on, Turnstile, full audit (links, phone width, metadata, icons, security headers) |
| Afternoon | Claude | Admin guide + delivery email for Sonya |
| End of day | **Roozbeh → Sonya** | Delivery for her review: https://sonyaschirmacher.com in review mode |
| After approval | Claude | Public: `SITE_MODE=live`, IndexNow, Search Console (Roozbeh pastes the TXT), Google Places key in her admin |

**Optional on Day 2 if chosen in D2:** text alerts for new leads via Twilio (needs her Twilio account and card).

## 6. What we need from Sonya (send today)

1. **GoDaddy access** for `sonyaschirmacher.com` and `sonyahomes.com`: either she changes the nameservers herself during a short call tomorrow, or she delegates access (GoDaddy → Account Settings → Delegate Access).
   - Heads-up for her: `sonyaschirmacher.com` currently forwards to her Royal LePage page. That forwarding stops when we switch.
2. **Her registered title:** "Sales Representative" (as on her Royal LePage site)? (D5)
3. **Her current listings:** which ones are actually hers (her Royal LePage "My Listings" page shows the whole office's 339 results). For each one: address, price, beds/baths, short description, photos, or the link to it.
4. **Client testimonials:** the quotes she wants shown, pasted as text. She has confirmed her clients agreed to be quoted. Her Royal LePage page has about 7, and she also mentioned Google and RateMyAgent. Copying them across ourselves isn't reliable, and the texts belong to her clients, so she should send the ones she wants.
5. **Contacts file (optional):** her ~200 contacts as a spreadsheet, if she later wants them in the CRM. She said "no" in the intake; the import tool will be there when she's ready.
6. **Community photos (optional):** any photos of Kanata, Stittsville, Arnprior, Pakenham, White Lake, Nepean, Constance Bay or downtown. Otherwise we use properly credited Creative Commons photos.
7. **Google key** for live reviews: after the site is up (same guide as Pouya's, `Pouya-Davoudi/03_google_reviews_guide.md`).

## 7. Costs

**To Sonya (all third-party, all free at her size):**
| Item | Cost |
|---|---|
| Domains (already hers, GoDaddy renewals) | Her existing renewals |
| Cloudflare hosting (free plan) | $0 |
| Resend email (free plan) | $0 |
| Google Places (reviews) | $0 within the free tier (card on file at Google) |
| Twilio text alerts (only if D2b) | ~US$1.15/month + ~1¢/text |

**NRGTech effort:** about 16–18 hours across 2 days. Logo and brand kit are added free, at Roozbeh's decision.

## 8. Risks

| Risk | Mitigation |
|---|---|
| Nameserver change waits on Sonya / GoDaddy access | Ask today; the site can be reviewed on the preview address meanwhile |
| GoDaddy parking/forwarding records block the domain connection (as with Pouya) | The token gets DNS Edit from the start; remove the forwarding records, then connect |
| Community-page facts | Kept general and checkable; Sonya approves every page before launch |
| Testimonials not received in time | Launch with the Google rating + review button; add quotes from her admin later |
| "CRM" expectations (she may picture texting/automation) | State clearly in the delivery email what's included now, and offer automation + texting as the next step |

## 9. Launch checklist
- [ ] Logo picked; brand kit applied
- [ ] All pages built; her bio verbatim (typos only); community pages approved by her
- [ ] Every form → CRM contact + email alert + CASL consent record; one real test end to end
- [ ] Royal LePage badge, NRGTech credit, social icons, registered title, brokerage text
- [ ] Domain + www + sonyahomes.com redirect; https; review mode
- [ ] Audit: links, phone width, icons, headers, share image, sitemap
- [ ] Delivery email + admin guide sent; password by text (her preferred channel)
- [ ] After approval: `SITE_MODE=live`, IndexNow, Search Console, Google key

---

## Progress log

**2026-10-20 (Day 1)**
- Engine copied from Pouya's site and adapted. Logo C ("sonya" with red roof) chosen; logo files, favicons, app icons and social image are made.
- Airbnb-style design: Plus Jakarta Sans, navy text with red accents, category tabs with icons (Buy · Sell · Communities · Listings · **Property search ↗** · Abroad), round menu button with her photo, pill search (Where · Looking to · Budget), rounded photo cards, light grey footer.
- Pages built: home (with the **Property search** section → https://sonyaschirmacher.royallepage.ca, new tab), about (her bio as supplied), buying, selling, contact (hours), home evaluation request form, second homes abroad, communities index + 8 community pages (**drafts for her approval**), listings, testimonials, privacy, terms.
- The blog stays hidden (menu entry and /blog) until her first post is published.
- Community photos: 8 Creative Commons images from Wikimedia Commons, credited on /terms. Any of them can be swapped for her own photos.
- Lead forms: contact, home evaluation (address, area, type, beds, baths, timeline), community "send me listings", abroad. The extra fields are saved with the lead.
- **Review preview online:** https://sonya-site.sonya-schirmacher-website.workers.dev (hidden from search engines). Smoke test passed.
- Still waiting on Sonya: title, her listings link, GoDaddy access, testimonial texts. Resend is not set up yet, so leads are saved in the admin but not emailed.
- Royal LePage profile cross-checked: bio, cell, office phone, languages and office address all match the site. Title confirmed **REALTOR®** (shown site-wide).
- Her 6 Royal LePage testimonials added (migration 0008, editable in admin) with a "More on Royal LePage ↗" link. Google profile "Sonya Schirmacher - Ottawa Area Realtor" (Place ID ChIJo7guiqOAh40R-56QgsogrIk, 5.0 from 6 reviews) is wired in, and a **Review Sonya on Google** button is on the home page, the Testimonials page and in the footer. Live review texts appear once the Google key is added in admin Settings.
- sonyahomes.com → 301 to sonyaschirmacher.com (in the Worker). The deploy script connects both domains and clears GoDaddy forwarding records automatically. Domain guide: `02_domain_setup_guide.md`.
- **Change (Roozbeh, 2026-10-20):** sonyahomes.com stays as is (GoDaddy forwarding to her Royal LePage page). Only sonyaschirmacher.com moves to Cloudflare. The redirect and the deploy step for sonyahomes.com are removed.
- **Domain connected (2026-10-20):** sonyaschirmacher.com is active on Cloudflare (jack/kami.ns.cloudflare.com). GoDaddy's forwarding A records were removed and the apex + www are connected to the Worker. Let's Encrypt certificate issued within about 2 minutes. Full smoke test passes on https://sonyaschirmacher.com. http and www both 301 to https://sonyaschirmacher.com in one hop. Still in **review mode** (noindex, robots Disallow). sonyahomes.com untouched (still 301 to her Royal LePage page).
- **Home hero (2026-10-21):** the pill search was removed (no MLS, it only led to a form). The hero is now her portrait (first on phones), name, REALTOR® · brokerage, a short intro, 4 service cards (Buying, Selling, Free home evaluation, Second homes abroad), Call / Message / Browse listings ↗ buttons, languages and hours. The repeated 'How Sonya can help' and 'Meet Sonya' sections were removed. /find 301s to /.
- **Mobile hero (2026-10-21):** framed portrait card with a frosted name/title/intro panel inside, over the lower part of the photo (OIH 'Meet the founder' style). Services and buttons sit below it. Desktop unchanged.
- **CRM live (2026-10-21):** admin Contacts tab (migration 0009, src/crm.js):
  - Website forms create or update a contact by email, with the inquiry, area, budget and consent on the timeline.
  - Pipeline: New → Contacted → Showing/appointment → Offer → Closed/Lost, as a list or a board.
  - Timeline notes (note/call/email/meeting/showing), next follow-up dates with a due badge on the tab.
  - Manual Add contact (duplicate check by email), CASL consent record/withdraw (website form/verbal/written), CSV export (formula-safe, sign-in required, checked in smoke.sh).
  - Times shown in Ottawa time. Live DB starts empty (0 leads).
- **Email live (2026-10-29):** Resend set up by Roozbeh (her own account, records added automatically via Resend's Cloudflare connection: send/rsend CNAMEs to forge.rmta.net + resend._domainkey DKIM). Key saved in sonya.env; deploy set RESEND_API_KEY, MAIL_FROM (hello@sonyaschirmacher.com) and LEAD_TO (sonyayouragent@gmail.com). Test email to info@nrgtech.ca accepted by Resend (id 01a1888e…). DMARC added by Roozbeh 2026-10-29 (v=DMARC1; p=none;), verified on 1.1.1.1 and 8.8.8.8.
