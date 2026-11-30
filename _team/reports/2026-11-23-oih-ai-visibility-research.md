# OIH: AI-assistant visibility and Narges's "wrong picture" (Research)

Brief from Rome, 2026-11-23. Research only: no profiles edited, no sign-ins, no contact with any site. All checks were run on 2026-11-23/24 (Toronto time) unless a different date is given. "Unknown" means I could not verify it.

**Question and decision it serves.** Where could an AI assistant get a wrong photo of Narges, and why is she missing from "Farsi realtor in Ottawa" answers? This tells Rome which fixes to queue: listings, schema, bot policy, and directories.

## Outcome (answer first)

The wrong picture most likely comes from one of three places. (1) **Name collisions.** The second Google Images result for her exact name is a different Narges Shahsavarani (Tehran, AstraZeneca). LinkedIn publicly lists four people with her name. Bing Images mixes in Nobel laureate Narges Mohammadi and other people named Narges. (2) **A team award graphic on her own Facebook page** that shows her next to two other women and two men. (3) **Out-of-date or non-portrait images on the sources assistants trust most.** These include realtor.ca's 2021 photo, PersianAgent.org's 2025 photo (which also shows a wrong cell number), a living-room photo as the Google Business Profile cover, a blank silhouette on OREB, and a logo card as the og:image on /narges.

She is likely missing from answers because of retrieval, not because of the content itself. Live checks show the Cloudflare edge returns **403 Forbidden to PerplexityBot**, even though robots.txt does not name it. The managed robots.txt **disallows Google-Extended**, which, according to Google's documentation, also covers *grounding* in the Gemini apps, not only training. Bing/DuckDuckGo results for "Persian speaking realtor Ottawa" show directories she is not on (findmyagent.ca, Bazaarche) or is on with stale data (PersianAgent.org). Her own site has no Person schema and no machine-readable photo of her. She also has a duplicate, unclaimed Google Maps listing.

## 1. Wrong-photo hunt

### 1a. Every public page found with her name and a photo

| # | Page (URL) | What image shows | Name / title / phone shown | Assistants cite this kind of site? | Image URL (not downloaded) |
|---|---|---|---|---|---|
| 1 | royallepage.ca agent page: https://www.royallepage.ca/en/agent/ontario/ottawa/narges-shahsavarani/75007/ | **Current** brand-shoot portrait (kitchen, light blazer) | "Narges Shahsavarani, Sales Representative", 613.263.4943 mobile, 613.725.1171 office. Lists designations **"P.Eng., Ph.D., MBA"**; YouTube link points to **@NRGdiaries, which is now 404** | Yes (brokerage page, high trust) | https://rlp.jumplisting.com/photos/agents/750/75007.jpg |
| 2 | realtor.ca: https://www.realtor.ca/agent/2135650/narges-shahsavarani-1723-carling-avenue-suite-1-ottawa-ontario-k2a1c8 | **Old photo** (blue blazer, long straight hair, dark studio background). The CDN timestamp TS637636213800000000 decodes to about 3 Aug 2021 (my calculation) | Name correct; page returns 403 to automated fetches, so other fields were not read | Yes (top Canadian realtor source) | https://cdn.realtor.ca/individuals/TS637636213800000000/highres/1387959.jpg |
| 3 | Google Business Profile "Ottawa Ideal Homes by Narges Shahsavarani" (Maps CID 0x5ed1c1529fbb5945) | **Cover = living-room interior** (May 2025); logo = OIH "H" mark; about 15 of 39 gallery photos visible logged out, **all properties, no portrait** | 5.0 (4 reviews), (613) 263-4943, "1723 Carling Ave, Ottawa, ON **K2A 1C9**", women-owned | Yes (Google surfaces; GBP = 28.6% of local AI citations, BrightLocal Sep 2026) | gallery lh3.googleusercontent.com/gps-cs-s/ANWiy9QE5K... |
| 4 | **Duplicate** Google Maps listing "Narges Shahsavarani:Royal LePage Team Realty" (CID 0x25a2d7ef6a807ae5), **unclaimed** ("Claim this business" shown) | Only a **Street View image of the Carling Ave strip** | (613) 263-4943, K2A 1C9, ottawaidealhomes.ca, no reviews | Yes (Google local pack shows both) | n/a |
| 5 | Google Images for "Narges Shahsavarani": https://www.google.com/search?q=%22Narges+Shahsavarani%22&udm=2 | Mixed. Result 2 in the grid is **a different person** (young woman, long light hair) from ir.linkedin.com/in/narges-shahsavarani-84a3446a (Tehran, Medical Advisor at AstraZeneca). The LinkedIn directory thumbnail shows **an unidentified woman with long curly hair** | n/a | Image search feeds the images that assistants pick | via LinkedIn pages below |
| 6 | LinkedIn public directory: https://www.linkedin.com/pub/dir/Narges/Shahsavarani | **4 people named Narges Shahsavarani**: Ottawa (hers, NRGTech), Tehran (AstraZeneca), Los Angeles, Los Angeles (Rite Aid) | n/a | Yes (LinkedIn is heavily cited for people) | Tehran: https://media.licdn.com/dms/image/v2/D4E03AQFXmSPCSFT1vQ/profile-displayphoto-scale_200_200/B4EaHvdLIZJUAc-/0/1795018765793 |
| 7 | Her LinkedIn: https://ca.linkedin.com/in/nshahsavarani | **Current** (maroon top, brand shoot) | "Narges Shahsavarani, PhD, Founder and CEO @ NRGTech" | Yes | https://media.licdn.com/dms/image/v2/D5603AQH_zyB-ne-5DQ/profile-displayphoto-scale_200_200/B56aEZa.aZGcAc-/0/1791427867676 |
| 8 | Facebook post, 30 Jan 2025, on her page: https://www.facebook.com/photo.php?fbid=913396294296489 | **Team award graphic, "Ottawa Dream Home Real Estate Team"** (Red Diamond 2024, Top 5% 2024, Award of Excellence 2024). Four faces: Narges, two men, **another woman**. Named: Dawei Zhu, Mahesh Dachavaram, Mariia Liu, Narges Shahsavarani, Rachel Nguyen | Indexed under "Narges Shahsavarani, Ottawa Realtor" | Facebook is a top local review source (Whitespark 2025) | https://lookaside.fbsbx.com/lookaside/crawler/media/?media_id=913396294296489 |
| 9 | Facebook page: https://www.facebook.com/Ottawaidealhomes/ | Several images of her from different years (Bing indexes media 1135635128739270, 892771553025630, 1108233274812789, 851148267187959) | "Narges Shahsavarani, Ottawa Realtor" | Yes | lookaside.fbsbx.com/...media_id=... |
| 10 | PersianAgent.org: https://www.persianagent.org/canada/ontario/ottawa/narges-shahsavarani/ | **Old photo** (blue blazer, uploaded 2025/05) with Persian name overlay, plus "(613) 801-2759" printed on the image | **Cell (613) 801-2759** (not her published number), Direct 613-263-4943, **narges@royallepage.ca**, **K2A 1C9**; Persian spelling شهسوارانی; Basic (free) profile "not visible on city and province pages" | Yes (ranks for Persian-realtor queries) | https://www.persianagent.org/wp-content/uploads/2025/05/narges-shahsavarani-ottawa.webp |
| 11 | IranianAgent.com: https://www.iranianagent.com/agent/narges-shahsavarani | **Current** (sofa, maroon top). Joined 2026-11-22, verified badge. Has ProfilePage + Person + FAQPage JSON-LD, en/fa | Mobile 613 263 4943, office 613 725 1171, narges@ottawaidealhomes.ca; Persian شاهسوارانی; "Licensed since 2021" | Yes (built for AI/Google discovery) | https://www.iranianagent.com/images/agents/narges-shahsavarani.webp |
| 12 | PAND Settlement real estate directory: https://pandsettlement.ca/directory/real-estate-directory/ | Business-card image with an **older photo** (white blazer) | narges@royallepage.ca, postal code **"K2N 1C8"** (wrong) | Medium (Ottawa charity for Farsi newcomers) | https://pandsettlement.ca/wp-content/uploads/photo_2025-02-02_10-27-17-1024x1024.jpg |
| 13 | OREB member page: https://www.oreb.ca/newsroom/wps-members/narges-shahsavarani/ | **Grey silhouette placeholder ("noImage")** | Salesperson, Royal LePage Team Realty, 613-263-4943, K2A 1C8 | Yes (board site, authoritative) | placeholder |
| 14 | ottawaidealhomes.ca/narges | Page shows the current kitchen hero (/media/narges-hero-kitchen-v2.jpg) and avatar (/media/narges-avatar-2026.jpg). **og:image / twitter:image = dark logo card on wordpress.com**; JSON-LD = WordPress Organization only | Founder & CEO, Royal LePage REALTOR® | Yes, but see §2–3 (bots) | https://info7dc9d1b16a5-ruvta.wordpress.com/wp-content/uploads/2026/08/oih-og-image-1.png |
| 15 | YouTube @ottawaidealhomes: https://www.youtube.com/@ottawaidealhomes | **Current** (black dress, kitchen) | "Ottawa Ideal Homes, Narges Shahsavarani" | Yes | yt3.googleusercontent.com/3thSYtOHW6-... |
| 16 | YouTube **@NRGdiaries** | **404 now.** Bing still indexes it as "Narges Shahsavarani - YouTube" with an older avatar (orange coat). Linked from royallepage.ca and from the Instagram @ottawaidealhomes_ir bio | n/a | Dead link on high-trust pages | yt3.googleusercontent.com/bxnZ6KDN... (old avatar, still served) |
| 17 | Instagram @ottawaidealhomes and **@ottawaidealhomes_ir** (Persian account, 306 followers) | Various reels; profile picture not visible logged out | _ir bio: 613-263-4943; link in bio is the 404 @nrgdiaries | Yes | n/a |
| 18 | teamrealty.ca agent page: https://teamrealty.ca/agent/narges-shahsavarani/ | Unknown (403 to fetch) | Bio says Nepean "17 years" (RLP says 20; IranianAgent says Ottawa 23) | Medium | unknown |
| 19 | nargesshahsavarani.royallepage.ca | Text logo "Narges Shahsavarani REALTOR"; site returns 403 to fetch | "Ottawa Ideal Homes" | Low–medium | unknown |
| 20 | GoPlaza.ca (Persian directory) | Not inspected | Listed: Ottawa, real-estate agent | Low–medium | unknown |
| 21 | Royal LePage Shelter Foundation "Top 25% donor" graphic (Instagram) | **Old blue-blazer photo** | n/a | Low | via Google Images |
| 22 | AllEvents FTHB seminar flyer (12 Nov 2026) | Her photo **next to Kelvin Chan** (co-presenter) | n/a | Low | via Google Images |

**Indexing issue for Tech/Ops:** Google indexes the old Worker host as "Ottawa Ideal Homes" (https://oih-ai-search.roab81.workers.dev, seen in the Google SERP 2026-11-24). It serves the full site with HTTP 200 and a canonical tag pointing to ottawaidealhomes.ca, but it does not redirect. It should 301 to the real domain.

### 1b. Name collisions (confirmed)

| Person | Where | Risk |
|---|---|---|
| Narges Shahsavarani, Tehran, Medical Advisor at AstraZeneca | ir.linkedin.com/in/narges-shahsavarani-84a3446a; ZoomInfo (Cambridge, UK) | **High**: second image in Google Images for her exact name |
| Narges Shahsavarani ×2, Los Angeles (one at Rite Aid) | LinkedIn directory | Low–medium |
| Unidentified woman with long curly hair | Google's thumbnail for the LinkedIn directory page | Medium; **Narges should confirm it is not an old photo of herself** |
| Narges Mohammadi (Nobel laureate) and other Narges researchers | Bing Images for "Narges Shahsavarani" (NYT, BBC, Yahoo, Forbes ME) | Medium for image pickers that match on first name plus "Iranian" |
| Arash Shahsavarani (ECCC director, Ottawa); Sepideh Shahsavarani (MGM data science) | opengovca.com, LinkedIn | Low (different first name) |

No Persian-script web results exist for "نرگس شاهسوارانی" (search 2026-11-23). Her own profiles use two spellings: شاهسوارانی (IranianAgent) and شهسوارانی (PersianAgent header).

### 1c. Most likely source(s) of "my picture is wrong", ranked

1. **A namesake's photo** (AstraZeneca/Tehran LinkedIn, or the curly-haired directory thumbnail), picked up by name match. Evidence: rows 5–6.
2. **A face from the "Ottawa Dream Home Real Estate Team" award graphic** (row 8). The image is captioned with her page name and shows two other women.
3. **An old photo of her** (realtor.ca 2021; PersianAgent 2025; PAND card), or **no portrait at all**: GBP cover = living room, OREB = silhouette, /narges og:image = logo, duplicate GBP = Street View.

Which one she actually saw is **unknown**. Marketing's captured answers should be matched to this table.

**Inconsistencies to fix wherever she can edit (Content/Client Success):** phone (613) 801-2759 on PersianAgent; postal codes K2A 1C8 (RLP, OREB, realtor.ca) vs K2A 1C9 (both GBP listings, PersianAgent) vs K2N 1C8 (PAND); email narges@royallepage.ca vs narges@ottawaidealhomes.ca; years in Nepean/Ottawa 17/20/23; the "P.Eng." designation on royallepage.ca. P.Eng. is a regulated title in Ontario, so it should be verified or removed.

## 2. How each assistant sources local answers, and which user-agents to test

| Assistant | Search/index crawler (decides eligibility to be cited) | User-triggered fetcher (answer time) | Training crawler | Underlying index / local data | Live result for ottawaidealhomes.ca/narges (UA spoof, 2026-11-24) |
|---|---|---|---|---|---|
| **ChatGPT** | `OAI-SearchBot/1.4` ("opted out sites will not be shown in ChatGPT search answers") | `ChatGPT-User/1.0` ("robots.txt rules may not apply") | `GPTBot/1.4` (training only; "each setting is independent") | OpenAI does not name its local data provider. Bing reported (secondary). Yelp licensing deal reported by Axios on 2026-07-23 (not read; 403). "Businesses in ChatGPT" claimable profiles, beta from 2026-11-10 | OAI-SearchBot **200**, ChatGPT-User **200**, GPTBot **403** |
| **Claude** | `Claude-SearchBot` ("blocking may reduce visibility … in search results") | `Claude-User` (Cloudflare Radar: `Claude-User/1.0`) | `ClaudeBot` | Brave Search, **inferred** (Brave on Anthropic's subprocessor list; results matched Brave; TechCrunch and Simon Willison, Mar 2025). Not formally confirmed | Claude-SearchBot **200**, Claude-User **200**, ClaudeBot **403** |
| **Gemini app** | Googlebot (shared Search index) | Google user-triggered fetchers "generally ignore robots.txt" (e.g. `Google-Agent`, `Google-GeminiNotebook`) | Token **`Google-Extended`** (not a separate UA): controls Gemini training **and grounding in Gemini Apps / Vertex AI**; no effect on Search | Google index + Maps/Business Profile (Grounding with Google Maps GA in the API; consumer-side details are secondary) | **Google-Extended is disallowed in our robots.txt**, so Gemini-app grounding may exclude the site |
| **Google AI Overviews / AI Mode** | Googlebot only; needs to be indexed and snippet-eligible. Controls are nosnippet/max-snippet/noindex. "No special schema.org structured data" or AI text files needed | n/a | n/a | Google index, Knowledge Graph, Business Profile | Unaffected by Google-Extended; Googlebot allowed |
| **Perplexity** | `PerplexityBot/1.0`. Perplexity recommends allowing it to appear in results | `Perplexity-User/1.0` ("generally ignores robots.txt") | none (states it does not train foundation models with it) | Own index | **PerplexityBot 403**, even though robots.txt does not name it, so this is an **edge block**. Perplexity-User 200 |
| **Microsoft Copilot** | `bingbot` (no separate Copilot retrieval UA documented; **unknown**) | unknown | n/a | Bing index + Bing Places (Bing Places relaunched Oct 2025; the Copilot link comes from vendor claims, not Microsoft docs) | not tested (Bingbot is not in the disallow list) |

**What a `Disallow` on the training bot does and does not do:**
- **GPTBot:** opts out of training only; ChatGPT search still uses OAI-SearchBot.
- **ClaudeBot:** opts out of training only; Claude-SearchBot and Claude-User are separate.
- **Google-Extended:** opts out of Gemini training **and** grounding in Gemini apps/Vertex, but not AI Overviews or AI Mode.
- **CCBot, meta-externalagent, Amazonbot, Applebot-Extended:** training and data collection only.
- **Test caveat:** my test spoofs the user-agent from a normal IP. On the free plan, Cloudflare identifies crawlers by UA string (AI Crawl Control docs), so real bots most likely get the same 403. Ops should confirm in the AI Crawl Control dashboard.

Sources: OpenAI crawler docs https://developers.openai.com/api/docs/bots; Anthropic https://support.claude.com/en/articles/8896518 (also notes the Oct 30, 2026 aipref training signal); Google common crawlers https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers; user-triggered fetchers https://developers.google.com/crawling/docs/crawlers-fetchers/google-user-triggered-fetchers; AI features https://developers.google.com/search/docs/appearance/ai-features; Perplexity https://docs.perplexity.ai/docs/resources/perplexity-crawlers.md; Brave inference https://techcrunch.com/2025/03/21/anthropic-appears-to-be-using-brave-to-power-web-searches-for-its-claude-chatbot/; Businesses in ChatGPT https://openai.com/index/introducing-businesses-chatgpt/ (Canada not named; local agents not mentioned); Bing Places https://blogs.bing.com/search/October-2025/Introducing-the-New-Bing-Places-for-Business-Built-for-Business-Owners,-Powered-by-Research (not read; session limit). All checked 2026-11-23/24.

## 3. Cloudflare AI-bot policy and llms.txt

| Feature | What it does | Enforced at edge? | Our live state |
|---|---|---|---|
| Managed robots.txt | Prepends Cloudflare's directives + Content-Signal before the site's own robots.txt. Advisory: "does not prevent crawlers from accessing your content at a technical level". All plans | No (but Training = Disallow "enables edge blocking for AI training crawlers") | Present: `Content-Signal: search=yes,ai-train=no,use=reference`; disallows Amazonbot, Applebot-Extended, Bytespider, CCBot, ClaudeBot, Diffbot, **Google-Extended**, GPTBot, anthropic-ai, Claude-Web, cohere-ai, MistralAI-Training, meta-externalagent, **GoogleOther**, Baiduspider, **Google-CloudVertexBot** and others |
| AI Crawl Control (per-crawler Allow/Block) | Block "creates or updates a WAF custom rule". Custom 403/402 responses on paid plans. Free plan detects by UA | **Yes** | GPTBot, ClaudeBot, **PerplexityBot** return 403 |
| Legacy "Block AI bots" toggle | Being deprecated for Search/Agent/Training controls. Since 1 Jul 2025, default-on for new domains. From 15 Sep 2026, new domains get Training + Agent blocked on pages with ads and Search allowed | Yes | Which of the two produces the PerplexityBot 403 is **unknown** (Ops) |

Sources: https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/; https://developers.cloudflare.com/ai-crawl-control/features/manage-ai-crawlers/; https://blog.cloudflare.com/content-independence-day-ai-options/ (2026-07-01); live robots.txt fetched 2026-11-24.

**Recommendation.**
- **Unblock PerplexityBot at the edge.** Perplexity says it is a search crawler, not a training crawler.
- **Decide Google-Extended** (Roozbeh's call). Allowing it lets Gemini apps ground answers on the site, but it also allows Gemini training. Keeping it blocked costs nothing in AI Overviews or AI Mode.
- Keep the GPTBot and ClaudeBot blocks if the training opt-out matters. They do not hide her from ChatGPT or Claude answers.

**llms.txt.** Low value. Google says you "don't need to create new machine readable files, AI text files" for AI features (AI features doc), yet Chrome Lighthouse 13.3 added an llms.txt audit on 2026-05-05 (https://developer.chrome.com/docs/lighthouse/agentic-browsing/llms-txt). OpenAI's crawler docs do not mention it. Claims that Anthropic honours it are **unverified**. A secondary analysis found 97% of llms.txt files got zero requests in May 2026. It is cheap to add, but it will not fix this problem.

## 4. Persian-community directories (ranked by likely value for AI citations)

| Rank | Directory | URL | Narges listed? | Cost / requirements | Indexed by Google? |
|---|---|---|---|---|---|
| 1 | PersianAgent.org | https://www.persianagent.org/canada/ontario/ottawa/ | **Yes, but stale**: old photo, wrong cell, royallepage email, K2A 1C9; Basic profile hidden from city page | Basic free; "Gold" paid (price not shown) | Yes (in Google Images and DDG top 10) |
| 2 | findmyagent.ca | https://findmyagent.ca/realtors-ottawa-on | **No** (27 Persian-speaking Ottawa agents listed; she is missing) | "Free, no sign-up, agents do not pay"; built from brokerage/agent websites; how to get added **unknown** | Yes (DDG/Bing top 10 for "Persian speaking realtor Ottawa") |
| 3 | IranianAgent.com | https://www.iranianagent.com/location/ottawa/ | **Yes, current** (joined 2026-11-22; 6 Ottawa agents) | Bronze free; Gold/Silver paid (prices not public) | Yes |
| 4 | PAND Settlement directory | https://pandsettlement.ca/directory/real-estate-directory/ | **Yes, stale** (old photo, wrong postcode) | Charity; process not stated (info@pandsettlement.ca) | Yes |
| 5 | Bazaarche.ca | https://bazaarche.ca/location/ottawa/ | **No** | "Add Listing" exists; price unknown | Yes (DDG top 10) |
| 6 | GoPlaza.ca | https://goplaza.ca | Yes (Ottawa, real estate) | Has a pricing page; unknown | Yes |
| 7 | PersiansHome.com | https://persianshome.com/in/ca/ottawa/real-estate | No | Free plan; paid adds photos | Yes (DDG) |
| 8 | Niyazmandiha Online, IranPage.com | niyazmandihaonline.com, iranpage.com/listing/realtors | Unknown (fetch failed) | Unknown | Unknown |

Community bodies (sponsorship or mentions rather than directories): United Iranian Community of Ottawa, PACSO, CSIEA-Ottawa, Ottawa Persian Radio (https://www.corona.imamhossein.ca/). Competitors visible for the query: Saeideh Shabani (hillan.ca), Arian Marius and Keon Shariatmadar (self-published "best Persian realtors" post, 2026-08-03), Sepehr Safaee, Negin/Megan Razavi.

## 5. Review/aggregator sites for "best realtor in Ottawa"

| Site | She is on it? | Free claimed profile? | Weight in AI answers |
|---|---|---|---|
| Google Business Profile | Yes, 5.0 (4 reviews) **plus an unclaimed duplicate** | Free | Highest on Google surfaces (28.6% of citations, BrightLocal 2026-09-16) |
| Yelp | Not found (unknown) | Free (Yelp for Business) | 9.5% overall, higher on ChatGPT (BrightLocal); OpenAI licensing deal reported Jul 2026 |
| Facebook | Yes (page) | Free | Top review source for real-estate agents on Bing Places (Whitespark, 2025-08-26) |
| Bing Places | Unknown | Free; imports from GBP | Copilot (vendor claims) |
| Businesses in ChatGPT | Not claimed (beta since 2026-11-10) | Free reported; Canada eligibility **unknown** | ChatGPT |
| RankMyAgent | Not found; direct check blocked by a Cloudflare challenge (I did not solve it) | Has "Pricing Plans"; free tier unknown | Ranks for "best Ottawa agents" |
| Rate-My-Agent, Zolo, HouseSigma, Point2, Houseful, Three Best Rated, Top Rated Local | Not found in searches; **unknown** | Unknown | Unknown |
| OREB, realtor.ca, royallepage.ca, teamrealty.ca | Yes (see §1) | Edited through board/brokerage portals | High trust |

## 6. Structured data for an individual agent (for the spec)

Google says AI Overviews and AI Mode need "no special schema.org structured data" (https://developers.google.com/search/docs/appearance/ai-features, 2026-11-24), so schema is about disambiguation, not eligibility. That is exactly the namesake problem here.

Google's LocalBusiness guide asks for the most specific subtype (https://developers.google.com/search/docs/appearance/structured-data/local-business). **RealEstateAgent** is a schema.org LocalBusiness subtype (Google's reference: https://developers.google.cn/gmail/markup/reference/types/RealEstateAgent). Google's ProfilePage markup takes `mainEntity` Person and is aimed at creator profile pages (https://developers.google.com/search/docs/appearance/structured-data/profile-page). Google has been retiring lesser-used rich results (Jun and Nov 2025 Search Central posts), and no Google feature documents `knowsLanguage`. It is valid schema.org, so assistants that read it can use it, but there is **no Google rich result** for it.

**Spec suggestion for /narges:**
- A `ProfilePage` whose `mainEntity` is a `Person` with:
  - `name` "Narges Shahsavarani" and `alternateName` "نرگس شاهسوارانی" (pick one Persian spelling and use it everywhere)
  - `jobTitle` "REALTOR®, Sales Representative"
  - `image`: an absolute URL to the current headshot on ottawaidealhomes.ca
  - `knowsLanguage` ["en","fa"]
  - `worksFor` → `RealEstateAgent` "Ottawa Ideal Homes" (address 1723 Carling Ave, K2A 1C8, telephone, url, image), with `parentOrganization` or `memberOf` Royal LePage Team Realty
  - `sameAs` → realtor.ca, royallepage.ca, teamrealty.ca, OREB, LinkedIn (ca/in/nshahsavarani), both Instagrams, Facebook, YouTube @ottawaidealhomes, the GBP Maps URL, IranianAgent, PersianAgent
- Set og:image on /narges to the same headshot.
- The IranianAgent page already ships Person + ProfilePage JSON-LD and can serve as a working reference.

## Risks and unknowns

- I did not see the actual wrong picture; Marketing's captures decide which of §1c is the cause.
- Bing web results were degraded in the automated browser (spam results), so Bing web ranking is **unknown**. DuckDuckGo threw a CAPTCHA on the second query; I stopped.
- Not read: realtor.ca, teamrealty.ca and royallepage.ca subdomain pages (403); Ottawa Citizen BB Cafe article (fetch blocked); Axios Yelp article (403); RankMyAgent (challenge).
- Whether the curly-haired LinkedIn thumbnail is an old photo of Narges: ask her.
- Cloudflare setting behind the PerplexityBot 403: Ops.
- "Businesses in ChatGPT" eligibility in Canada for a realtor: unknown.

## Cross-discipline needs

- **Ops:** unblock PerplexityBot; check the Google-Extended decision; 301 the workers.dev host; owner click paths for merging or removing the duplicate GBP, setting a headshot as the GBP profile photo, OREB photo upload, realtor.ca photo via the brokerage/CREA.
- **Tech:** Person schema and og:image on /narges.
- **Content/Client Success:** emails for Narges to send to PersianAgent.org, PAND and findmyagent.ca; Bazaarche listing; fix the @NRGdiaries links on royallepage.ca and Instagram _ir; P.Eng. check.
