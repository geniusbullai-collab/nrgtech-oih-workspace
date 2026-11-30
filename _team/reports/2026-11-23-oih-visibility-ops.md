# OIH visibility: AI crawlers, llms/sitemap/og, and owner click paths

Ops, 2026-11-23/24. Read-only: nothing was changed on Cloudflare, Google, Royal LePage, realtor.ca or the Worker. Live checks were run 2026-11-24 ~01:30 UTC from Roozbeh's Mac.

## 1. Diagnosis in one line

Edge-blocked as well as robots-blocked. Training crawlers (GPTBot, ClaudeBot, anthropic-ai, CCBot, Bytespider, Amazonbot) get a hard Cloudflare **403** on every page except robots.txt. **PerplexityBot and YouBot are also 403'd at the edge although robots.txt allows them.** All the search and retrieval agents that matter get the full site: OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, Perplexity-User, Googlebot, Bingbot, Applebot and DuckAssistBot. The Worker itself blocks nothing.

## 2. robots.txt: who wrote what

The live file is saved verbatim at `_team/reports/2026-11-23-oih-robots-live.txt` (142 lines, 2,928 bytes, `content-type: text/plain`, `server: cloudflare`). It is made of three parts:

| Lines | Source | Content |
|---|---|---|
| 1-25 | Cloudflare (Content Signals Policy preamble) | legal text defining search / ai-input / ai-train / use |
| 27-129 | Cloudflare **managed robots.txt** ("BEGIN/END Cloudflare Managed content") | `User-agent: *` + `Content-Signal: search=yes,ai-train=no,use=reference` + `Allow: /`; then `Disallow: /` for 30 named bots |
| 131-142 | **The Worker** (`robotsResponse()`, worker.js line 23997, routed at line 56609) | its own `User-agent: *` group plus the sitemap line |

The Worker's own block (worker.js 23997-24013), quoted:

```
User-agent: *
Disallow: /admin
Disallow: /naiges
Disallow: /api/
Disallow: /search/api/
Disallow: /blog/api/
Disallow: /client-portal
Disallow: /360plan
Disallow: /downloads/
Disallow: /buyer-guide.pdf

Sitemap: https://ottawaidealhomes.ca/sitemap.xml
```

The Worker has no AI-bot lines at all. Every AI `Disallow` comes from Cloudflare prepending its managed block, which happens only when the zone has **Bot Preference Sync** on and a policy set to Block/Disallow (Cloudflare docs, "robots.txt setting", updated 2 Nov 2026). Note that `ai-input` is not stated, so the file neither grants nor refuses AI-answer use.

The full list of managed Disallows: Amazonbot, Applebot-Extended, Bytespider, CCBot, ClaudeBot, Diffbot, Google-Extended, GPTBot, omgili, anthropic-ai, Claude-Web, cohere-ai, MistralAI-Training, meta-externalagent, GoogleOther, Baiduspider, PetalBot, AwarioSmartBot, AwarioRssBot, Google-CloudVertexBot, QualifiedBot, Cotoyogi, ICC-Crawler, atlassian-bot, FishBot, BorderxBot, NavuBot, SemrushBot-SWA, WARDBot, magpie-crawler, KimiBot, CitibotSiteCrawler.

## 3. UA × path matrix (live, 2026-11-24)

Command per cell: `curl -s -D <hdr> -o <body> -w "%{http_code}" -A "<full UA>" --max-time 20 https://ottawaidealhomes.ca<path>`. The script is at `/private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/cc9f7088-8056-41e1-b6fd-744199aea907/scratchpad/ua_matrix.sh` (scratchpad, wiped overnight). No cell returned a challenge page or a `cf-mitigated` header. Every response had `server: cloudflare` and none showed the WordPress signature (`server: nginx` / `x-hacker`), so the root A records are still proxied.

| Agent | robots.txt says | `/` | `/narges` | `/faq` | `/robots.txt` | Verdict |
|---|---|---|---|---|---|---|
| Mozilla/5.0 (browser) | allowed | 200 212,437 | 200 131,551 | 200 251,473 | 200 2,928 | open |
| OAI-SearchBot | allowed (`*`) | 200 | 200 | 200 | 200 | open |
| ChatGPT-User | allowed (`*`) | 200 | 200 | 200 | 200 | open |
| GPTBot | **Disallow /** | **403 25** | **403 25** | **403 25** | 200 | robots + edge |
| ClaudeBot | **Disallow /** | **403** | **403** | **403** | 200 | robots + edge |
| Claude-SearchBot | allowed (`*`) | 200 | 200 | 200 | 200 | open |
| Claude-User | allowed (`*`) | 200 | 200 | 200 | 200 | open |
| anthropic-ai | **Disallow /** | **403** | **403** | **403** | 200 | robots + edge |
| PerplexityBot | allowed (`*`, not listed) | **403** | **403** | **403** | 200 | **edge only (mismatch)** |
| Perplexity-User | allowed (`*`) | 200 | 200 | 200 | 200 | open |
| Google-Extended | **Disallow /** | 200 | 200 | 200 | 200 | robots only (token, not a crawler) |
| Googlebot | allowed (`*`) | 200 | 200 | 200 | 200 | open |
| GoogleOther | **Disallow /** | 200 | 200 | 200 | 200 | robots only |
| Bingbot | allowed (`*`) | 200 | 200 | 200 | 200 | open |
| Applebot | allowed (`*`) | 200 | 200 | 200 | 200 | open |
| Applebot-Extended | **Disallow /** | 200 | 200 | 200 | 200 | robots only (token, not a crawler) |
| meta-externalagent | **Disallow /** | 200 | 200 | 200 | 200 | robots only |
| CCBot | **Disallow /** | **403** | **403** | **403** | 200 | robots + edge |
| Bytespider | **Disallow /** | **403** | **403** | **403** | 200 | robots + edge |
| DuckAssistBot | allowed (`*`) | 200 | 200 | 200 | 200 | open |
| YouBot | allowed (`*`, not listed) | **403** | **403** | **403** | 200 | **edge only (mismatch)** |
| Amazonbot | **Disallow /** | **403** | **403** | **403** | 200 | robots + edge |

Sizes are identical across agents for each path (200 = the same full page; 403 = 25 bytes). The 403 response looks like this:

```
HTTP/2 403
content-type: text/plain
content-length: 25
cache-control: private, max-age=0, no-store, no-cache, must-revalidate ...
server: cloudflare

Your request was blocked.
```

The blocked bots are also 403'd on `/sitemap.xml`, `/llms.txt` and `/media/*`; only `/robots.txt` is let through.

### What this looks like, and what it means

- The signature (a plain-text 25-byte 403 from Cloudflare, not a challenge, and the Worker never reached) matches Cloudflare's **AI Crawler and Agent access policies** (formerly "Block AI bots" / "Configure AI bot policies") with **Training = Block or Disallow + Bot Preference Sync on**. That combination writes the managed robots block and also edge-blocks training crawlers.
- PerplexityBot and YouBot are classed as **AI Search**, not Training. Search is evidently allowed, because OAI-SearchBot and Claude-SearchBot pass. So these two are most likely blocked **individually in AI Crawl Control → Crawlers (Action = Block)**, which writes a WAF custom rule. Another possibility is that Cloudflare classes them differently. **Not confirmed:** a read-only API read of the zone's bot settings and WAF rules was refused by the session's permission system, so I did not look at the settings themselves.
- On the Free plan Cloudflare matches AI crawlers **by user-agent string** (docs, "Manage AI crawlers"). The real bots coming from their own IPs will therefore get the same result as my spoofed requests.
- Effect on visibility (per vendor docs, not re-verified today):
  - ChatGPT search, Claude search, Perplexity answers-on-request, Google Search / AI Overviews, Bing/Copilot, Apple/Siri and DuckDuckGo can all read the site.
  - **Perplexity cannot build its own index of the site** (PerplexityBot is 403), so OIH appears there only when a user's question triggers a live Perplexity-User fetch.
  - `Google-Extended: Disallow` keeps the site out of Gemini training and, per Google's description, Gemini-app grounding. It does not affect Google Search or AI Overviews.
  - Amazonbot (Alexa answers) is blocked.
- Training stays blocked either way. That is a policy choice for Roozbeh, not a fault.

### Cloudflare click path for Roozbeh (review only; change nothing until he decides)

1. dash.cloudflare.com → the **Ottawa Ideal Homes** account → the **ottawaidealhomes.ca** domain.
2. Left menu **Security → Settings**. Filter by **Bot traffic** and open **AI Crawler and Agent access policies**.
   - What you should see: three rows (Search, Agents, Training), each with an action, plus a toggle **Enable Bot Preference Sync**. Expect Training = Block or Disallow, Sync = on, and Search = Allow.
   - The Agents row has a per-agent list (Personal Agents). Check that ChatGPT, Claude and Perplexity are on Allow.
3. Left menu **AI Crawl Control → Crawlers** tab.
   - What you should see: a table with a Crawler, Requests, Robots.txt violations and **Action** column. Look for **PerplexityBot** and **YouBot** set to **Block**.
   - To let Perplexity index the site, switch PerplexityBot to **Allow**. This is Roozbeh's decision.
4. Optional: in **AI Crawl Control → Directives** (also called Robots.txt), the status card shows whether managed robots.txt is on and which crawlers have violated it.
5. After any change, wait about 60 seconds. Ops then re-runs the matrix: PerplexityBot should go from 403 to 200 on `/`, and the robots file must still end with the Worker block.

## 4. /llms.txt, /sitemap.xml, /narges image and og

| URL | Status | Content-type | What is served |
|---|---|---|---|
| `/llms.txt` | 200 | text/html | **the HAI chat page** (279,473 bytes, `<title>HAI — Ottawa Ideal Homes</title>`, canonical /hai). There is no llms.txt; this is the soft-404 catch-all. `/this-does-not-exist-xyz` returns the identical 279,473-byte page with 200 |
| `/sitemap.xml` | 200 | application/xml | Worker-generated, **85 URLs**; `/narges`, `/about` and `/faq` are all listed |

First lines of the sitemap:

```
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://ottawaidealhomes.ca/</loc></url>
  <url><loc>https://ottawaidealhomes.ca/hai</loc></url>
  ... /about, /narges, /faq, /listings, /buyers, resources, community pages ...
```

Googlebot UA results: `/narges` 200 (131,551 bytes), `/about` 200 (131,875), `/faq` 200 (251,473).

**/narges images:**

- The hero portrait is first-party: `/media/narges-hero-kitchen-v2.jpg` (200, image/jpeg, 416,990 bytes, 2000×1333, from KV).
- The live-chat avatar is `/media/narges-avatar-2026.jpg` (200, 35,300 bytes, 512×512).
- **og:image / twitter:image** = `https://info7dc9d1b16a5-ruvta.wordpress.com/wp-content/uploads/2026/08/oih-og-image-1.png`. It returns 200 but is only **600×315 and 2,145 bytes**. It is the generic site card, on wordpress.com, and is the same on every page. Link previews and AI answers will never show Narges's face.
- Social icons and some CSS still load from wordpress.com.
- **Structured data:** /narges and / carry only the old WordPress `Organization` + `WebSite` JSON-LD:
  - All URLs in it use `http://`.
  - The WordPress `?s=` SearchAction does not exist on the Worker.
  - The logo URL `https://ottawaidealhomes.ca/wp-content/uploads/2026/08/oih-logo.png` returns **200 text/html** (the soft-404 HAI page), not an image.
  - There is **no `Person` / `RealEstateAgent` markup** for Narges, so nothing tells machines her name, languages (English, Persian), brokerage or photo.

These are Tech items (worker.js), listed under open items at the end.

## 5. Owner click paths

### Photo to use

- **Best square:** `OIH/Print-Marketing/_source/assets/portrait-head.png`, 1600×1600, the head-and-shoulders crop from the photographer's full-res autumn 2026 file (cream blazer, plum top).
  - It has a **transparent background**, so Design must flatten it onto white and export a JPG (1200×1200 is fine) before upload. Some viewers show a transparent PNG on black.
- Second choice: `OIH/Photos/2026-10-brand-shoot/narges-avatar-2026.jpg` (512×512, kitchen close-up). It is usable but small.
- **Portrait 3:4 for realtor.ca/RLP:** none exists yet. Design must cut one (CREA asks for 480×640 JPEG) from `OIH/Print-Marketing/_source/assets/_portrait2026/DSC_7414final-original-8256px.jpg`.
- Remember the facing rule: she turns to the viewer's right.

### 5a. Google Business Profile (Narges, on her phone; or Roozbeh on desktop)

The profile is place ID `ChIJP1cozQV0m40RRVm7n1LB0V4`, 1723 Carling Ave; the Worker links to it from /testimonials.

**Photo and logo**

1. Sign in to Google with the account that owns the profile. Open the **Google Maps** app, tap your profile picture (top right), then **Your Business Profiles** and choose **Ottawa Ideal Homes**. On desktop, search "my business" on google.com; a management panel appears above the results.
   - What you should see: your business card with buttons such as Edit profile, Promote, Customers, Photos.
2. Tap **Photos** (desktop: **Add photo**). Choose **Logo**, then **Change logo**, and upload the flattened square portrait JPG from Design. Do the same for **Cover photo** if you want her face there too. A wide kitchen shot such as `narges-hero-kitchen-v2.jpg` (2000×1333) also works as a cover.
   - What you should see: "Under review" or a confirmation. Google says photos can take 24-48 hours to appear, and Google may still choose to show a different cover.

**Description** (text from Content)

3. **Edit profile → Business information → About / Description.** Paste the text from Content and tap **Save**. Google's limit is 750 characters, and links or prices are not allowed.
   - What you should see: "Your edits are under review"; they go live usually within a day.

**Languages**

4. **Edit profile → More** (or **Business information → More** on desktop) and look for a **Languages** or **Spoken languages** attribute.
   - **Not found in Google's attribute documentation for Canada.** Google says the attributes on offer depend on category and country, so check this screen.
   - If it is not there, say "English and Persian (Farsi)" in the first line of the description and in posts.
   - The old public Q&A route is gone: Google retired Business Profile Q&A in late 2025 and replaced it with the AI "Ask" button. Do not plan on it.

**Persian post**

5. **Add update** (desktop: **Add update**). Choose **Add update** (not Offer or Event), paste the Persian text from Content, attach a photo of Narges, and add the **Learn more** button pointing to https://ottawaidealhomes.ca/narges. Then **Post**.
   - What you should see: the post appears under **Updates** on the profile after a short review. Posts in Persian are allowed.
   - No "cash back", "free money" or "guaranteed" wording.

**Wrong photo showing**

6. **Photos → By owner** shows what the business uploaded; **By customers** (or **By visitors**) shows the public's uploads.
   - If the wrong photo of Narges is a customer upload, the owner cannot delete it. Open it in Google Maps, tap the **⋮** (three dots) at the top right, choose **Report**, pick the closest reason (for example "Not relevant" or "Privacy concern" if it is a personal photo), and submit.
   - What you should see: "Thanks for reporting". Google decides, and removal is not guaranteed.
   - If the wrong photo is in **By owner**, delete it there directly (open it, tap the trash icon).

### 5b. Royal LePage (Narges, desktop)

- **Public profile URL:** I could not find a royallepage.ca agent page for her. Web search found royallepage.ca pages for other Team Realty agents (for example `royallepage.ca/en/agent/ontario/ottawa/<name>/<id>/`) but none for "Shahsavarani".
  - The brokerage page **https://teamrealty.ca/agent/narges-shahsavarani/** exists (search snippet: Sales Representative, Carling office, MBA Carleton 2004, 2022 Sales Achievement Award). It sits behind a Cloudflare bot challenge, so I could not read its photo or languages and did not try to get past the challenge.
- **How agents update it** (third-party help docs; not confirmed with RLP):
  1. Sign in at **rlpnetwork.com** (Royal LePage's agent intranet). Click the **blue arrow** at the top, then **Profile**.
  2. Upload the new photo and edit the bio. The docs say updates take up to 24 hours to reach RLP websites.
  3. Royal LePage public agent pages show a **"Spoken Languages"** section next to the introduction, so English and Persian should be set in the same profile. If no languages field is visible, ask the office.
- **If stuck:** RLP customer care **1-877-757-4545** (number from the ClientClick help page; verify). Or ask the **Team Realty office administrator at the Carling Avenue office**, who also controls the teamrealty.ca agent page.
- Ask the office one question: does a royallepage.ca agent page exist for Narges at all? If not, ask them to turn it on.

### 5c. realtor.ca (Narges emails or calls; desktop)

- realtor.ca profiles come from the **board's member record (Ottawa Real Estate Board) sent to CREA**, not from the brokerage website. CREA's guidance is to update the photo and profile in the **board's MLS® system**, and the fields offered vary by board.
- I could not see her realtor.ca page: realtor.ca returned "Sorry, you have been blocked" (403) to my fetch.

1. Sign in at **member.realtor.ca → My Tools → My Profile** (CREA's profile guide). Check what is editable there (video, website link, social links).
   - What you should see: your profile card with editable sections. Board-synced fields (name, photo, languages) may show as read-only.
2. If photo or languages are read-only, update them in the **OREB MLS® system member profile**, or email **OREB member services** asking them to update her photo and set languages to English and Persian.
3. If the board does not send photos to CREA, CREA's older support answer says to email **support@crea.ca** with a **480×640 JPEG**. Design cuts this one.
   - What you should see: the change on realtor.ca within about 24-48 hours of the board sync.

Who at the brokerage: the Team Realty office administrator (Carling office) can confirm her OREB member record. Name not found; ask Narges.

### 5d. Google Knowledge panel (Roozbeh or Narges, desktop)

- I did not find a person knowledge panel for "Narges Shahsavarani": no Wikipedia or Wikidata page, and web search for the exact name returns unrelated people. This is **not verified visually**, because a Google results page needs a browser.
- What she most likely has is the **business (local) panel**, which is managed through the Business Profile (5a), not through "claim".
- If a person panel does appear when you search her name on google.com:
  1. Scroll to the bottom of the panel and click **Claim this knowledge panel**.
  2. Sign in with an official profile Google lists (for example YouTube @NRGdiaries, Search Console for ottawaidealhomes.ca, or LinkedIn/Facebook if offered).
  3. Once verified, use **Suggest edits** on the panel, select the image, and give a public URL of the new photo (for example https://ottawaidealhomes.ca/media/narges-hero-kitchen-v2.jpg) with a one-line reason.
  - Google can only *replace* an existing image, never add one. Descriptions come from third-party sources and cannot be edited.

## 6. Other listings

| Platform | Listing found? | How checked |
|---|---|---|
| Bing Places | **Not found** in Bing web results for "Ottawa Ideal Homes" Ottawa (Bing ignored the quotes; generic Ottawa results). Inconclusive | curl bing.com/search |
| Apple Business Connect / Apple Maps | **Not checked**: no public search that works without a browser or app | n/a |
| Yelp | **Not checked**: yelp.ca returned 403 to an automated fetch | curl yelp.ca/search |

Owner check (2 minutes): search "Ottawa Ideal Homes" in Bing Maps, the Apple Maps app and yelp.ca. Bing Places has a "create from Google Business Profile" import at bingplaces.com; Apple's is businessconnect.apple.com. Both need sign-in by the owner.

## 7. Open items and questions

- **Roozbeh decision:** should PerplexityBot (and YouBot) stay blocked? Training stays blocked either way. Also decide whether `Google-Extended` should stay disallowed, since that keeps the site out of Gemini-app answers.
- **Not checked:** the actual Cloudflare zone settings. The read-only API read was refused by the permission system, so the "AI Crawl Control individual block" explanation for PerplexityBot and YouBot is inferred from behaviour.
- **Tech (worker.js; deploy by Roozbeh):**
  1. Serve a real `/llms.txt` or 404 it, and fix the site-wide soft-404 (unknown paths return the HAI page with 200; open since 2026-09-18).
  2. Use a per-page og:image for /narges, first-party 1200×630 with her face (Design cuts it).
  3. Replace the stale WordPress JSON-LD with `RealEstateAgent`/`Person` for Narges (`knowsLanguage` en/fa, `worksFor` Royal LePage Team Realty, `image`, `sameAs` the GBP/LinkedIn/RLP URLs) plus a correct https logo URL.
- **Design:** flatten `portrait-head.png` to a white JPG for GBP; cut a 480×640 portrait for CREA/RLP.
- **Content:** GBP description (≤750 chars, mentions English + Persian), one Persian GBP post.
- **Narges:** confirm whether a royallepage.ca agent page exists, and the office administrator's name.
- **Cleanup list:** none. No test records were created.
