# Digest: 02-Genral-part03 (OIH "Genral" chat)

## 1. Period covered and overview

First timestamp: 2026-08-12 14:11. Last timestamp: 2026-08-17 16:33 (the chunk ends mid-task, while adding a defensive client-side `type` filter in `fetchSimplyRetsListings`).

This stretch covers the end of the WordPress-era build of ottawaidealhomes.ca (OIH, Narges's real-estate site) and the first big wave of Worker features after the domain move.
- 12 Aug: the "Meet Narges" banner and the homepage "MEET THE FOUNDER" section were reworked many times (portrait, background removal, hair-light fix, layout, flush-to-bottom).
- 12 Aug: the SimplyRETS RESO Web API credentials path was clarified, and a support email was drafted.
- 13 Aug: the nav was restructured into categories (Tools, Resources Hub, Contact, About) on both WordPress and the Worker. The domain was moved to Cloudflare, with Worker pages served as top-level subpaths. The SimplyRETS MLS feed went live. HAI became a multi-turn chat with a PDF report and then MLS tool-use.
- 17 Aug: listing detail modal, Load More, editable search criteria, rent-specific price scale, Condo/Apartment relabel, listing badges, and the Home Evaluation tool (page plus HAI inline widget plus homepage section). The chunk ends in the middle of an accuracy-refinement pass on Home Evaluation.

At the start of the chunk the site was still WordPress.com (blog_id 256551540, `info7dc9d1b16a5-ruvta.wordpress.com`) plus the Cloudflare Worker `oih-ai-search` (`oih-ai-search.roab81.workers.dev`, account `bba261f11dc077c63d4f202002ae133a`). Later memory says the site moved fully into worker.js on 2026-08-21; that is outside this chunk.

## 2. Chronological work log

**2026-08-12 (all WordPress `pages.update` / template-part work, verified in the browser pane)**

- **Meet Narges banner full-bleed fix** (WP page id 52, `/narges/`).
  - The banner was capped at ~620px by the theme's `is-layout-constrained` wrapper.
  - Fix: `width:100vw`, `margin-left/right: calc(50% - 50vw) !important`. The theme forces auto-margins with `!important`, so ours had to match.
  - Result: edge-to-edge on desktop and mobile. Deployed and verified.
- **High-res portrait swap.**
  - User saved `Narges_Portrait-HD.png` (11.5MB, 4878x3496, transparent cutout) in the project folder.
  - Assistant could not upload it safely (see section 4, base64). User uploaded it via the WP media library: media id 141, pixel-identical to the local file.
  - Used with WordPress Photon crop and resize URLs, no extra uploads.
  - Dark hero banner with the portrait. Same photo put in the homepage Meet-the-Founder section.
- **Banner text and portrait tweaks.**
  - Text moved to the upper left, then back to the bottom left.
  - Subtitle on two lines: "Founder & CEO, Ottawa Ideal Homes" / "Royal LePage REALTOR®".
  - Portrait aspect-ratio fix: `max-height` + `max-width` with `width:auto; height:auto`.
- **Homepage Meet-the-Founder background** changed to black as an experiment, then reverted later (see below).
- **Meet Narges page restructure.**
  - Banner height reduced to content and starting right under the sticky header.
  - Buttons Message/Call (later Message/Call/Email, three in one line, also on mobile) moved up under the banner.
  - Social icons (Facebook, Instagram, LinkedIn, YouTube only) moved below the content, with the grey background removed.
  - Email and call icons removed. The email icon file was genuinely corrupted (leftover from an earlier base64 upload).
  - LinkedIn and Instagram icons redrawn to match the solid-circle style and uploaded, pixel-verified.
- **Homepage hero "no-scroll first section" attempt.**
  - Tried `min-height: calc(100vh - 93px)` (an undocumented 25px theme padding-top on `.entry-content` was found).
  - User said "don't like the resizing... bring it back". Reverted. The white-gap fix under the skyline sketch was kept.
- **Stray `<p>` from wpautop.**
  - A stray `<p>` created a gap at the bottom of the banner and was fixed by wrapping the whole page in `<!-- wp:html -->`.
  - The image now sits flush on the banner bottom.
  - The portrait was nudged right. The assistant noted it could not find any actual clipping and read the request as "shift right"; the user was asked whether that was the right direction.
- **Portrait-02 swap.**
  - User uploaded `Narges_Portrait-02` (WP media 152, JPEG on a taupe `#C0B2B1` backdrop).
  - Assistant removed the background with a flood-fill and skin-safe approach (scipy), sent the PNG to the user via SendUserFile, and the user uploaded it (media 155, byte-verified).
  - Homepage section: white background. Banner: `#C0B2B1` background.
  - User then asked to fix a white-looking patch of hair on her left. Assistant did a luminance correction restricted to hair pixels (versions v1 to v5; mirror approach failed with ghosting).
  - The corrected image was sent, then uploaded by the user as media 159 (`narges_portrait_02_optimized.png`), byte-verified.
  - Banner background then changed to black.
- **Homepage Meet-the-Founder layout saga.**
  - Assistant first restructured it to stacked (image centered, text below). The user rejected this strongly (see section 3).
  - Final: two-column flexbox (text left, image right, same on all screen sizes, no overlap).
  - Background `#f5f5f7` (the grey used in other sections).
  - Image flush with the section bottom: `align-items:flex-end`, row bottom padding removed, bottom padding put on the text column only.
  - Verified at 375, 768 and 1280px (diff 0).
- **White band under the skyline sketch.**
  - Assistant measured 0px gap at 375, 768 and 1280px and suggested a hard refresh.
  - On 12 Aug 17:27 the user found the band was part of the sketch image itself and cropped the sketch in the WP media library (attachment 37 edited in place, new file `oih-hero-skyline-v5-e1786555496341.png`, 1200x292).
  - Assistant swapped it into the homepage hero. Verified clean at all sizes.
- **MLS: RETS shut down.**
  - PropTx/AMPRE replied to Narges that RETS servers were shut down 2025-03-15 (reply from "Grigor"). SimplyRETS must log in at syndication.ampre.ca and use "Tokens".
  - Assistant read it as SimplyRETS's job, not Narges's.
  - Draft email to SimplyRETS support written (saved as `simplyrets_email_draft.txt` in the old scratchpad, not sent).
  - It cites DLA #1870159, IDX #1870222, VOW #1870225, PropTx Member ID 9647621.

**2026-08-13**

- **Nav categories.**
  - User gave the new menu: Home; Services (renamed from Our Services); Tools (HAI, Property Search, Home Evaluation, Mortgage Calculator); Resources Hub (Buyer's Guide, Seller's Guide, Community Hub, Commercial Hub, First-Time Buyers, Newcomers, Renovation Hub); Contact (Free Consultation, Contact Us, Meet Narges); About (About Us, Meet Narges, Blog, Testimonials, Privacy Policy, FAQ). Categories expand with an arrow like "More".
  - Built the WP header template part (`pub/assembler//header`, details/summary, no JS) and Global Styles CSS.
  - Added 11 "Coming Soon" Worker pages (Home Evaluation, 7 Resources Hub pages, Testimonials, Privacy Policy, FAQ).
  - Updated the worker.js `FALLBACK_NAV` and nav scraper, and fixed a double-encoded apostrophe bug (`&#8217;`).
  - Deployed and verified on WP and Worker, desktop and mobile.
- **Hamburger menu categories.**
  - The hamburger also gets collapsible categories, with identical markup and design on WP and Worker.
  - "Meet Narges" removed from About (kept in Contact). Deployed and verified.
- **Accordion exclusivity.**
  - The user asked that opening one category collapse the others.
  - Assistant tested the native `<details name="...">` attribute. WordPress.com strips it, and `<script>` too, so it is impossible there.
  - Asked the user; the user chose to keep independent toggling on both platforms.
  - Worker reverted to match. Memory updated.
- **Domain connection to Cloudflare** (guided step by step).
  - The user had already added GoDaddy-panel DNS records pointing at WordPress.com. Assistant said nothing needs undoing.
  - Added `ottawaidealhomes.ca` to Cloudflare (Free plan, "Connect" not "Transfer"). Zone id `6399e0e209daeeb3dd0e4063a858ce9d`. Nameservers `camilo.ns.cloudflare.com` and `marissa.ns.cloudflare.com`.
  - Via API, fixed 6 Office365-related CNAMEs (autodiscover, email, sip, lyncdiscover, msoid, _domainconnect) that had been imported as proxied; set them to DNS-only.
  - The SSL mode API call failed (token lacked the permission); the user set SSL/TLS to Full in the dashboard.
  - The user changed the nameservers at GoDaddy. Full propagation was confirmed by 17:19, with `server: cloudflare` and a cf-ray header on live traffic.
  - SSL valid (expires Nov 11 2026), MX preserved, www 301s to apex. Memory updated.
- **Flat subpath routing** (user chose "first option": clean top-level paths such as `/hai`, `/search`, `/services`, `/home-evaluation`, `/mortgage-calculator`).
  - worker.js: `SITE_URL=https://ottawaidealhomes.ca`, `HOME_URL`, relative internal links, `ogTags` og:url. The two FormSubmit `_next` URLs kept absolute.
  - WP header and homepage: 11 substitutions of workers.dev links to the real domain, pushed after a sed and diff verification.
  - 13 Workers Routes created via API (the user supplied a Workers Routes: Edit token). All subpaths verified live. Root `/` deliberately left to WordPress.
- **HAI-link regression.**
  - The user reported that the HAI button on the homepage and the HAI nav link stay on the homepage.
  - Cause: the bare-root link was the Worker root and now resolves to WordPress.
  - Fixed in 4 places: worker.js FALLBACK_NAV, worker.js coming-soon page, WP header desktop and mobile, and the homepage "Ask AI" hero button, all pointed to `/hai`. Deployed and verified; memory updated.
- **HAI becomes a real chat.**
  - Multi-turn `messages` array, `POST /api/chat` (`handleChatApi`), `MAX_HISTORY_MESSAGES=40`. `/hai` is served by the catch-all `renderChatPage`.
  - Old `?q=` links still work.
  - Download link "Download a Report of This Conversation (PDF)" (jsPDF 2.5.1 from cdnjs).
  - CTA row: "Message Narges" (WhatsApp), "Email Narges" (mailto), "Back to Home" as a plain link. One line even on narrow phones (`flex-wrap:nowrap; overflow-x:auto`).
- **PDF rewritten as a synthesized report.**
  - User: not a copy-paste of the chat, but a professional report with the HAI logo and the site's look.
  - New `POST /api/chat/report` using `REPORT_SYSTEM_PROMPT` returns JSON `{title, summary, sections[], nextSteps[]}`. Fallback report on parse failure.
  - The PDF has a dark header band, a vector "H" mark (`H_LOGO_PATH` converted to jsPDF `lines`), brand colours `#1d1d1f` / `#6e6e73` / `#f5f5f7`, accent-bar section headers, a numbered next-steps box, and a footer with contact info and page numbers.
  - Verified by inspecting the PDF content stream, because screenshots were unreliable.
- **MLS integration built and then made live.**
  - 15:29 user: set up the SimplyRETS "OIH Website" App and paid ($99/mo + $99 one-time). It showed "Syncing", and the key and secret read "Available after sync".
  - Assistant built the `/search` results integration against SimplyRETS demo creds (`/search/api/results`, listing cards).
  - 17:58 the app went active. The user supplied the credentials by screenshot and fresh tokens in chat (all REDACTED here). Redeployed with real credentials.
  - Real feed: Vendor TRREB/AMPRE, province-wide Ontario. Ottawa is reachable via `county: "Ottawa"` and the `city` field holds neighbourhood names.
  - Fixes: switched to `counties=Ottawa` plus substring sub-area matching; **Gatineau removed** from the wizard area picker (user's call); Buy searches now use `type=RES,CND` so rentals are excluded.
- **HAI gets MLS tool-use.**
  - User: HAI must show property results from the MLS.
  - Added a `search_listings` Anthropic tool and a tool-use loop in `handleChatApi`. Listing cards render inline in the chat. HAI text stays brief and does not re-list.
  - Verified multi-turn refinement, zero-match handling and photos.
- **Field inventory and property-type fix.**
  - User asked for all MLS data points, and said property type and bed/bath filters must work.
  - Delivered the inventory (section 4). Found the `subtype` filter (SingleFamilyResidence / Townhouse / Duplex+Triplex, repeated params for multi-value). Deployed on `/search` and HAI. `minbeds` / `minbaths` were already fine.
- **Add-on review** (Geocoding $15/mo, Market Analytics $40/mo, Agents API $40/mo; the user said he would buy them).
  - Assistant also fixed: Rent+Condo now maps to `subtype=Apartment`; sort (cheapest / most expensive / newest); free-text neighbourhood search in HAI; HAI explains data gaps naturally.
  - Bug: sort plus sub-area returned zero because the API sorts the whole county first. Fixed by sorting client-side after the area filter. Verified.
  - Also noted Open Houses as a possible fourth option (ambiguous error).

**2026-08-17**

- **Listing detail modal** (shared `LISTING_MODAL_JS/HTML/CSS` on `/search` and HAI).
  - Photo gallery, price, key facts, remarks, "Schedule a Showing" and "Request Information" inline forms (FormSubmit AJAX to Narges, pre-filled with address and MLS#), and a mortgage calculator pre-filled with the price (buy-only, hidden for rentals).
  - The reference example was dinaplemieux.ca/listing/X13659988/287-st-laurent-boulevard-ottawa-on/.
  - `/mortgage-calculator` got query-param prefill.
  - Bug: the modal script ran before its HTML existed; reordered. A one-off duplicate listing with a null photo was a transient upstream blip. Deployed and verified.
- **Show all results + Load More.**
  - The 6/12 cap was removed. Up to 100 results; 12 on `/search` and 6 on HAI revealed at a time via "Load More (N more)".
  - List responses carry only the cover photo. Full gallery is lazy-loaded when a card is clicked (new route `/search/api/...` photos handler, using numeric `mlsId` single-listing lookup).
  - Deployed and verified.
- **Editable search criteria on `/search`.**
  - Clicking a result chip jumps to that wizard step in quick-edit mode and returns to refreshed results.
  - Step 1 got a back/cancel button. Deployed and verified.
- **Map view and "search near an address".**
  - Blocked: need geocoding lat/lng, and the Geocoding add-on was not reflecting on the API.
  - Not built (this was also requested for HAI).
- **A syntax bug was caught before deploy.** Markdown backticks in a comment inside the `LISTING_MODAL_JS` template literal broke the file.
- **Badges research.** Assistant listed candidates and did not implement until approved: Active (`mls.status`, constant), New and Price Change and Extension (`mls.statusText`), derived Price Reduced (`originalListPrice` > `listPrice`), Virtual Tour. `daysOnMarket` is 0% populated.
- **Rent criteria and Condo/Apartment.** Built and deployed:
  - rent-specific price scale ($1,000 to $15,000+/mo);
  - "Condo" relabeled "Apartment" when renting;
  - max price default fixed to "No Max".
- **Add-on activation.** Re-checked several times; geo.lat/lng still null and analytics still "not enabled". Assistant drafted an email to support@simplyrets.com (not sent) and advised emailing support. The dashboard showed both add-ons enabled.
- **Badges built.** One badge on the card image (bottom right, priority Price Reduced > New > Virtual Tour > Active) and all badges in the modal below the gallery, right-aligned. Both pages. Deployed and verified.
- **Home Evaluation tool built** (`/home-evaluation`).
  - Step form like the `/search` wizard: address with autocomplete (Nominatim at the time), property type, beds/baths, size/age (optional), condition/upgrades (optional), name/email/phone gate (estimate hidden until name and email given), then the estimate.
  - Estimate grounded in active-MLS comps plus Claude reasoning, with confidence and a rough-estimate disclaimer. Comps are clickable cards.
  - Lead email goes to Narges on passing the gate; the assistant treats this as "sending the request to Narges". Two or three test leads were sent (fake names).
  - Added a HAI tool, first answering in chat, then (next user request) opening the same wizard as an inline widget in the chat while the composer stays active. Address hint extracted from the message.
- **Homepage Home Evaluation section** added below Free Mortgage Calculator.
  - Eyebrow "KNOW YOUR HOME'S VALUE"; title "What's Your Home Really Worth?"; description "Get a free, AI-powered estimate of your home's current market value in minutes — grounded in real, currently active Ottawa-area listings, not guesswork."; button "Get Your Free Estimate →". White background.
  - Pushed with sed and diff verification and confirmed live.
- **Results CTA swap.** "Message Narges on WhatsApp" replaced by "Book a Free Consultation" (to `/consultation?topic=...`, which I added so it preselects the Property Valuation/ROI consultation type).
- **Home Evaluation accuracy refinement (IN PROGRESS at chunk end).**
  - User said results were inaccurate and asked whether Market Analytics would help. The honest answer had a structural part that cannot be fixed.
  - Done so far:
    - `maxbeds` / `maxbaths` (verified to work) for tighter comps;
    - tiered comp fetching with relevance scoring;
    - dedupe by address;
    - `max_tokens` raised.
    - Deployed and re-tested on a Kanata scenario.
  - Found a real SimplyRETS bug: `type=CND` alone does not reliably exclude rentals (`type=RES` alone is fine). This affects `/search`, HAI and Home Evaluation. A condo test fell into the graceful-fallback path.
  - Assistant was adding a defensive client-side `type` filter in `fetchSimplyRetsListings` when the chunk ended.
  - The answer to "does Market Analytics make it more accurate" had not yet been given in this chunk (partially given in the opening diagnosis; unclear).

## 3. Rules, preferences and corrections from the user

- **Do not over-interpret layout requests.** Quote: "you completely changed the structure of the MEET THE FOUNDER section at homepage ! now the image is on top in the middle and then the text below it !! I don't want this. this section should be two blocks (left and right). on the left we have all the texts and on the right we have the image. same thing for all screen sizes. and you need to make sure texts and the image are not overlapping each other."
  - Meaning: keep the existing structural paradigm, move only the named elements, and do not bundle in unrelated changes.
- **Portraits in banners and sections:** use the entire portrait (no cut-off). It must sit flush on the lower border of the section or banner with no gap. Keep the correct aspect ratio and quality on all screen sizes. Use the image's own backdrop colour or transparency to blend into the banner.
- **No-scroll hero.** User asked, then rejected the attempt: "don't like the resizing done on the homepage just now... bring it back to how it was before." Do not force the first section to fit the viewport.
- **Gaps.** The user dislikes any white band or gap between header and banner, and between the skyline and the next section.
- **Icons.** All social icons must look the same size and weight. Removed email and call icons from the icon row.
- **Menu.**
  - Categories must expand and collapse the same in desktop and hamburger menus.
  - The design must be identical on WordPress and Cloudflare pages.
  - Mutual exclusivity was dropped when it proved impossible on WordPress.
  - On being told that, the user chose to keep both platforms identical and not accept a CSS-only workaround.
- **URL structure:** flat top-level paths, "first option".
- **Process request:** "update your memory on this subject" after milestones; the assistant updates the memory files itself. Guide the user step by step for dashboard actions (Cloudflare, GoDaddy).
- **Do not implement until the user approves** when told ("do not implement until you share the list of them all with me"): the badges research was shared first, then built after the OK.
- **HAI behaviour:** HAI should surface MLS results in the chat itself. For a home value question, switch the rest of the conversation to the Home Evaluation tool design while keeping the composer active.
- **PDF report:** synthesized, professional, branded; not a transcript.
- **Home Evaluation:** Ontario rule, so name and email (phone optional) must be given before the value is shown. Always say it is a rough estimate. Narges can do a fully accurate evaluation, and the request goes to her from the same page.
- **Search result display:** show all results with Load More. Listings must be clickable with a detail modal designed to match the site. Criteria are editable in place. Rent criteria must differ from buy (monthly price). Both Condo and Apartment types should be offered.
- **Standing quality bar:** the user keeps asking for accuracy ("as accurate as possible"). The assistant should give honest diagnoses first (it did, and flagged what cannot be fixed).
- **Style preference noted by the assistant (earlier rule):** favour concrete, industry-specific suggestions over generic ones.

## 4. Facts and gotchas discovered

**Infrastructure and tooling**
- WordPress.com strips from `wp:html` content: `<script>`, `<nav>`, `<input>`, `<button>`, `<iframe>`, `<svg>`, and the `name` attribute on `<details>`. So no JS in WordPress headers.
- WordPress `wpautop` inserts stray `<p>` tags unless the whole page is wrapped in `<!-- wp:html -->`.
- Theme `is-layout-constrained` forces `margin-left/right` with `!important`. A full-bleed breakout needs `width:100vw` plus `margin-left/right: calc(50% - 50vw) !important`.
- Theme `.entry-content` has a fixed 25px top padding at ≥768px (about 18.75px on narrow mobile).
- WP `pages.update` / `pages.get` often returns an "oversized response" error but the update still lands. Verify with `jq '.data | {id, status, modified}'` on the saved file. `page-sections` API is rejected for the homepage ("classic/freeform sections").
- **Base64 transcription:** the assistant's own transcription of long base64 strings corrupts bytes (3 errors found in ~9.8K chars). Not a WordPress bug.
  - Workflow: the user uploads big images via the WP media library or the assistant sends files with SendUserFile; the assistant verifies by pixel `tobytes()` comparison. Small quantized images (a few KB) can be uploaded directly, with MD5 checks.
  - WordPress re-encodes PNG containers (file size differs, pixels identical).
  - Photon crop and resize URLs preserve alpha.
- Images pasted into chat are not readable from disk; the user must save into the project folder, upload to WP media, or the assistant must use SendUserFile.
- Browser-pane quirks: scroll/screenshot flakiness; a "detached tab" with `innerWidth` 0 gives false readings (cross-check `window.innerWidth`); blob URLs die on navigation; stale tab caches can mislead (re-check with curl or a fresh tab).
- Bash `for` loops intermittently reported `command not found: curl` in this sandbox; use sequential commands.
- **Worker deploy (at the time):** source fetched from the Cloudflare multipart GET, edited in the scratchpad, syntax-checked in two layers via JavaScriptCore (`osascript -l JavaScript`): the outer file, and the extracted embedded client scripts after rendering pages. Deployed via PUT multipart with a bindings list. At the time secrets had to be resent every deploy (`ANTHROPIC_API_KEY`, `SIMPLYRETS_API_KEY`, `SIMPLYRETS_API_SECRET`, plus the `BLOG_KV` kv_namespace binding id `bdd4f000d31e434d9c31dd839ef6c441`). Later memory says a KV+D1-only bindings deploy is safe.
- worker.js gotchas: backticks in comments inside template literals break the file; the `\\n` escaping in embedded client scripts; an unescaped apostrophe in a tool description broke a string; the modal script must come after its HTML in the template.
- Cloudflare API tokens are scoped per permission (Workers Scripts Edit, DNS Edit, SSL and Certificates Edit, Workers Routes Edit) and were pasted fresh in chat each time. All values REDACTED here. The DNS token lacked the SSL setting permission.
- Cloudflare imported Office365 CNAMEs as proxied; they must be DNS-only.
- Workers Routes are path-based. The bare `/` must stay unrouted or WordPress breaks; any link to "the Worker root" must be `/hai`. `/hai` needs no route entry because `renderChatPage` is the catch-all.
- FormSubmit `_next` redirects must be absolute URLs.

**SimplyRETS and MLS**
- Feed: Vendor TRREB/AMPRE (PropTx), province-wide Ontario. Use `counties=Ottawa`; `city` is neighbourhood-level (e.g. "Orleans - Convent Glen and Area", "Carp - Huntley Ward"). No listing uses "Nepean" (zero results), and Gatineau is not in the feed.
- API: `GET /properties` with HTTP Basic auth, Link header and `X-Total-Count`.
  - Comma-separated `type=RES,CND` works, but `type=CND` alone leaks rentals (bug found at the end of the chunk; RES alone is fine). Later memory in this chat says `type=RES,CND` returns RES only; that is outside this chunk.
  - `subtype` filter works with repeated params.
  - `minbeds`, `minbaths`, `maxbeds`, `maxbaths`, `minarea` work.
  - `sort` works, but sorting is applied to the whole county pool before sub-area filtering, so client-side sort is needed with a sub-area.
  - `q` free text, pool/fireplace/heating filters: silently ignored or unreliable.
  - Single-listing lookup works via the numeric `mlsId` (not `listingId`).
- Field inventory (200 Ottawa listings sampled):
  - ~100% populated: price, address, city, postal code, beds, baths (full/half/¾/total).
  - ~97 to 100%: subtype (SingleFamilyResidence, Townhouse, Apartment, Duplex, Triplex, ManufacturedHome, UnimprovedLand), style, heating, cooling, construction, subdivision, parking spaces (98%, no clean garage flag), foundation 72%, property tax 77%, pool (100% populated but 94% "None"), virtual tour URL 38 to 40%.
  - 0% populated: year built, square footage, dedicated garage spaces, structured basement (only free text in remarks ~12%), school info.
  - Listing `geo.lat/lng` are null until the Geocoding add-on works.
- Add-ons: Geocoding $15/mo (lat/lng, maps, radius), Market Analytics $40/mo (aggregate stats; avg year built and sqft would be meaningless due to 0% fields), Agents API $40/mo (low value). None give year built, sqft or basement (missing at the source). They did not activate on the API side by 2026-08-17 15:01 despite showing enabled in the dashboard.
- The statusText values are New, Price Change and Extension.
- Dedupe by address and by id helps with duplicate MLS records for one address.
- The demo credentials were the public ones (`simplyrets` / `simplyrets`), safe to use. The production API key id is <REDACTED>.

## 5. Open items at the end of this chunk

- Home Evaluation accuracy refinement is mid-task: add the defensive client-side `type` filter so `type=CND` cannot leak rentals; then redeploy, re-test the condo scenario that fell into the JSON-parse fallback, and give the user the Market Analytics accuracy answer. Maybe update memory.
- Map view with clickable pins on `/search` and HAI, and "search near an address" on `/search` and HAI: blocked on Geocoding activation. Support email drafted (not sent). The user said Geocoding and Market Analytics were enabled.
- The user said he has "so many adjustments" for `/search` results; these were being delivered one by one.
- Not yet sent / not confirmed: the SimplyRETS support email about add-ons; the earlier RESO tokens email.
- Test leads in Narges's inbox from verification (fake names/emails: Test Verification User / test-verify@example.com, hai-test-verify@example.com, address 216 Gossamer Street): safe to delete.
- Known imprecision: Rent + Condo only catches apartment-style condo rentals, not condo townhouses; property subtype distinctions beyond that left as-is.
- The user was asked whether the portrait "shift right" on the Meet Narges banner was the right direction; no reply recorded.
- Home page "white band" confirmation: resolved by the user's own sketch crop.
- Possible Open Houses add-on question for SimplyRETS support; daysOnMarket could be derived from `originalEntryTimestamp` if wanted.
- Domain: the whole subpath migration was marked complete; the assistant noted it did not exhaustively re-check every page (individual blog posts) for stray `workers.dev` links.
- "Home Evaluation" should be cross-checked later; the lead email was designed to double as the request to Narges (assistant flagged: tell me if you wanted a separate opt-in step).

## 6. External references (deduplicated)

URLs and domains
- https://ottawaidealhomes.ca (and /hai, /search, /services, /contact, /consultation, /mortgage-calculator, /blog, /home-evaluation, /testimonials, /privacy-policy, /faq, /narges/, /about/, /resources/* including /resources/buyers-guide)
- https://oih-ai-search.roab81.workers.dev (Worker)
- https://info7dc9d1b16a5-ruvta.wordpress.com (WP origin; media at wordpress.com/media/info7dc9d1b16a5-ruvta.wordpress.com)
- https://bbcafeottawa.ca (PerPalate Inc. / BB Cafe Ottawa)
- https://syndication.ampre.ca (AMPRE vendor account, Tokens)
- https://api.simplyrets.com (`GET /properties`, `/properties/analytics`); support@simplyrets.com
- https://dash.cloudflare.com; GoDaddy DNS and nameserver settings
- https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js
- FormSubmit.co (form posts and AJAX)
- Reference listing page: https://dinaplemieux.ca/listing/X13659988/287-st-laurent-boulevard-ottawa-on/
- OpenStreetMap Nominatim (address autocomplete at that time)
- WhatsApp link `https://wa.me/16132634943`

IDs and names
- WP: blog_id 256551540; pages id 7 (Home), id 52 (Narges); template part `pub/assembler//header`; media ids 28, 37, 130, 134, 136, 141, 152, 155, 159.
- Cloudflare: account `bba261f11dc077c63d4f202002ae133a`; zone `6399e0e209daeeb3dd0e4063a858ce9d`; script `oih-ai-search`; KV `BLOG_KV` id `bdd4f000d31e434d9c31dd839ef6c441`; nameservers camilo.ns.cloudflare.com and marissa.ns.cloudflare.com.
- PropTx agreements: DLA #1870159, IDX #1870222, VOW #1870225, PropTx Member ID 9647621.
- Contact: narges@ottawaidealhomes.ca, (613) 263-4943.

Files and paths
- Working worker source (old scratchpad): `/private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/45a62ecc-48dc-4073-8221-df029af1baaf/scratchpad/worker.js`
- Original transcript jsonl: `/Users/roozbeh/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/45a62ecc-48dc-4073-8221-df029af1baaf.jsonl`
- Memory files touched: `/Users/roozbeh/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/project_ai_search_setup.md` and `project_domain_migration_plan.md`
- User images in the project folder: `/Users/roozbeh/NRGTech Website-Code-Claude/Narges_Portrait-HD.png` (also NRGTECH-logo.png as the precedent)
- Local files sent to the user: Narges_Portrait-02-transparent.png, Narges_Portrait-02-fixed.png.
- Draft emails (scratchpad): simplyrets_email_draft.txt, simplyrets_support_email.txt.
