# GEO plan (draft): Narges Shahsavarani / Ottawa Ideal Homes

Draft for Rome, 2026-11-24. Based on `2026-11-23-baseline.md` (same folder) and on findings Rome passed on from Research, Content and Ops, each marked where used. Nothing here has been published, edited or sent.

## Recommendation

Get her **Google Business Profile, her own entity data and the top two directories right first**. Content comes after that.

The baseline shows assistants already know who she is: every name and brand question answers correctly. They do not pick her for "Persian/Farsi realtor in Ottawa" because:

- Google and Gemini rank Google Business Profiles by review count and pull from a few directories where she is missing or weak.
- ChatGPT attaches other agents' photos to her name.

| Metric (baseline 2026-11-24) | ChatGPT | Perplexity | Google AI Overview | Gemini |
|---|---|---|---|---|
| Category questions where she appears | 5/9 | 2/2 (7 not measured) | **0/9** | **0/6** (3 not measured) |
| Name/brand questions correct | 3/3 | n/a | 3/3 | 3/3 |
| Photo shown that comes from her own page | 0/5 | n/a (no photos) | Images row yes; AIO thumbnail is a PAND card | 1/1 |
| Her Google Business Profile in a local pack | n/a | n/a | 0 of 4 local packs | n/a |
| Own site cited | 6 answers | 1 | 3 (name/brand only) | 0 (cites the workers.dev copy instead) |

**90-day target:**
- She appears in at least 5 of 9 category answers on Google AI Overviews and on Gemini.
- She stays at 5/9 or better on ChatGPT.
- The photo comes from her own page in every assistant that shows one.

## Causes the baseline supports

1. **Google Business Profile weakness.** Every Google category AI Overview and every Google local pack is built from Business Profiles with 25–140 reviews (EN-1, EN-2, EN-3, EN-7, FA-3). Hers never appears. ChatGPT's map widget shows a 5-star profile "Ottawa Ideal Homes by Narges Shahsavarani", so a profile exists, but its review volume is too low to rank. The Facebook page shows 5.0 from 2 reviews.
   - Ops found a duplicate, unclaimed Maps listing "Narges Shahsavarani:Royal LePage Team Realty", which would split reviews and signals. I did not capture it myself.
2. **AI crawlers blocked on the real domain, while a duplicate host stays open.** Gemini EN-6 cites `oih-ai-search.roab81.workers.dev`, not ottawaidealhomes.ca.
   - That host returns 200 with the full site, the Worker's own robots.txt (no AI-bot rules) and a canonical tag pointing at ottawaidealhomes.ca. I checked this read-only with curl.
   - The main domain serves Cloudflare's managed file, which disallows Google-Extended. Per Research, Google-Extended also controls Gemini-app grounding.
   - Ops found PerplexityBot and YouBot get 403 at Cloudflare's edge.
   - Caveat: Perplexity EN-1 still cited ottawaidealhomes.ca/about, so it is not fully blind, possibly from an older index. ChatGPT cites the domain often, which fits Ops' finding that OAI-SearchBot and ChatGPT-User get 200.
3. **No entity markup; the photo is left to chance.** No assistant has a verified image to use, so ChatGPT picks images by name search: three different wrong-source images in five answers (Naj Sadaat RE/MAX page; an image it also uses for Mary Hajialiakbar and Yalda Shirazi; a Harcourts page).
   - There is no Google Knowledge Panel for "Who is Narges Shahsavarani?" or "Who runs Ottawa Ideal Homes?".
   - The Persian name query returns three namesakes (pharmacist in Sari, author in Iran). English answers flag a namesake at AstraZeneca, whose photo shows in Google Images.
   - From Rome: live JSON-LD is the scraped WordPress Organization/WebSite only, with no Person/RealEstateAgent and no knowsLanguage, and og:image on /narges is a logo card.
4. **Thin and inconsistent third-party citations.** The most-cited source, iranianagent.com (15 answers), has her profile, but:
   - Google's snippet of its Ottawa location page lists other agents.
   - Its Persian bio misspells her as "نرگس شهسواری".
   - It says "since 2021".

   Other gaps:
   - PersianAgent.org lists cell (613) 801-2759.
   - RankMyAgent (8 answers) and Rate-My-Agent (5) drive the "best realtor" answers, and she has no profile on either in any capture.
   - Royal LePage's language field lifts same-brokerage agent Sanaz Saeedi to #1 for "Persian real estate agent Kanata"; hers did not surface.
   - Per Ops, her REALTOR.ca photo dates from 2021, and findmyagent.ca and Bazaarche.ca rank without her. Only findmyagent.ca appeared in my captures (Perplexity EN-2).
5. **No Persian-language content.** Persian Google answers cite a separate layer: metamarce.com, kiusk.ca, iranianadvisors.com, Instagram (Mary Akbari, 27.9K followers), the Facebook group "Persian ottawa", and a Persian r/ottawa thread. She is absent from all of them.
   - ChatGPT's Persian answer about her (FA-4) cites only iranianagent.com, never ottawaidealhomes.ca, which has no Persian pages.
   - Two spellings of her name are used across sources.
6. **Competitors publish answer-shaped pages.** hillan.ca's "Persian and Farsi Speaking Realtor in Ottawa" page is cited in 8 answers. myottawaproperty.ca's self-ranking "Best Iranian & Persian Real Estate Agents in Ottawa" is #1 organic in 4 of 12 Google results and cited in 5 AI answers. OIH has no page that answers the category question.
7. **Unconfirmed claims spread from our own copy.** "Over 20 years of investment experience" (OIH homepage meta) is repeated by ChatGPT, Perplexity and Google. It needs Narges's confirmation, as do "licensed since 2021" and "seminars in English and Persian".

## Plan

Owners:
- **Rome/Tech via chat 4**: site changes in worker.js; Roozbeh runs `_checks/deploy.sh`.
- **Marketing**: this team.
- **Content**: words and Persian.
- **Ops**: click-path guides and live checks.
- **Narges clicks**: her own accounts.
- **Roozbeh clicks**: Cloudflare, Search Console.

Research, Content and Ops deliverables already in progress are referenced, not duplicated.

| # | Action | Why (assistant / source it moves) | Owner | When | How we measure |
|---|---|---|---|---|---|
| 1 | **Decide the AI-crawler policy**: allow search/answer bots (Google-Extended, PerplexityBot, OAI-SearchBot, Claude-SearchBot/User, Bingbot); keep training bots blocked if preferred. Lift the PerplexityBot/YouBot 403 at the edge. | Gemini (cites workers.dev today), Perplexity, Google AIO grounding | Roozbeh decides and clicks in Cloudflare (Ops deliverable: click path) | This week | Ops bot-access check returns 200 for each bot; Gemini EN-6 cites ottawaidealhomes.ca |
| 2 | **Then** 301 `oih-ai-search.roab81.workers.dev/*` to ottawaidealhomes.ca, or switch the workers.dev route off. **Only after #1**, or Gemini loses the only copy it can read. | Gemini; removes duplicate-host confusion (also an open SEO item) | Rome/Tech via chat 4; Roozbeh deploys | This week, after #1 | curl shows 301; Gemini EN-5/EN-6 citations |
| 3 | Narges confirms: canonical Persian spelling (شاهسوارانی or شهسوارانی), the one current headshot, "20+ years", "since 2021", the seminars claim, and whether NRGTech co-founder stays public | Every entity fix below depends on these | Narges (via Rome) | This week | Decisions logged in OIH memory |
| 4 | **Person + RealEstateAgent JSON-LD** on /narges and the homepage, replacing the scraped WordPress Organization:<br>- name, alternateName (Persian), image (current headshot on ottawaidealhomes.ca), jobTitle<br>- worksFor Royal LePage Team Realty, address, telephone (613) 263-4943<br>- knowsLanguage en + fa, areaServed<br>- sameAs: REALTOR.ca, royallepage.ca, OREB, LinkedIn, Instagram, YouTube, Facebook, iranianagent.com<br>Set og:image on /narges to her headshot. | ChatGPT photo; Google Knowledge Panel; entity disambiguation from namesakes | Rome/Tech via chat 4 (spec from Marketing); Design picks the crop; Narges approves | This week (build), live on next deploy | Rich Results test passes; ChatGPT EN-5/FA-4 photo; Knowledge Panel on EN-5 |
| 5 | **Google Business Profile**:<br>- remove or merge the duplicate unclaimed listing<br>- primary category Real Estate Agent; add "Farsi/Persian" in the description and services<br>- set "Provides: First-time home buyer services"<br>- current headshot plus office photos; consistent name, address and phone | Google AIO category answers, local packs, ChatGPT map widget | Ops deliverable (click path); Narges clicks | This week | Appears in the EN-1/EN-2/EN-3/EN-7 local pack; ChatGPT map |
| 6 | **Review drive**: ask past clients for Google reviews (EN + FA request, one CTA). Target +20 in 90 days. Never incentivised; no scripted wording. | Google AIO ranks by review count (competitors 25–140) | Content drafts EN + FA request; Narges sends from her mailbox; Marketing tracks count | Start this week, run 90 days | GBP review count monthly; local-pack position |
| 7 | **Fix the top directory profiles**:<br>- iranianagent.com: spelling, photo, dates; ask to be listed on the Ottawa location page<br>- persianagent.org: phone to (613) 263-4943, photo<br>- PAND directory card: photo<br>- REALTOR.ca/OREB: photo newer than 2021, Persian/Farsi language<br>- royallepage.ca: Persian/Farsi language field | Most-cited sources (iranianagent 15, realtor.ca 9, royallepage 4); photo consistency | Ops deliverable (click paths); Narges clicks (her logins) | This week to 30 days | Google EN-1/FA-4 snippets; ChatGPT citations name the corrected facts |
| 8 | **English answer page**: "Persian and Farsi-speaking REALTOR® in Ottawa", factual, her services in Farsi, areas, FAQ with FAQPage schema, one CTA. No "best agent" self-ranking. | Competes with hillan.ca and myottawaproperty.ca, cited in 13 answers combined | Content (Content deliverable already in progress); Rome/Tech via chat 4 publishes | Next 30 days | Google organic for EN-1/EN-2/EN-7; ChatGPT/Gemini citations |
| 9 | **Persian pages**: /fa bio and Persian FAQ with hreflang, linked from /narges, using the confirmed spelling | Persian answers (FA-1 to FA-4) cite OIH nowhere today | Content (Persian drafts, in progress); Rome/Tech via chat 4 | Next 30 days | FA-1 to FA-4 cite ottawaidealhomes.ca |
| 10 | **RankMyAgent and Rate-My-Agent profiles** with verified client reviews. Check cost first; free tier only unless Roozbeh approves. | "Best realtors" answers (EN-4) and ChatGPT category answers cite these 13 times | Ops (sign-up path; Narges creates her own accounts); Marketing tracks | Next 30 days | Profile live; cited in ChatGPT/Gemini EN-1/EN-4 |
| 11 | **Persian-diaspora listings**: metamarce.com, kiusk.ca, iranianadvisors.com, findmyagent.ca, Bazaarche.ca. Free listings only, same name/address/phone and photo. | Google Persian AI Overviews (FA-1, FA-2) cite metamarce and kiusk | Ops (list and click paths); Narges submits | Next 30 days | Google FA-1/FA-2 organic and AIO |
| 12 | **Search Console and Bing Webmaster Tools**: verify, submit sitemap, request indexing of /narges, the answer page and /fa | Speeds up items 4, 8 and 9 | Roozbeh clicks (Ops click path) | Next 30 days | Indexed pages count |
| 13 | **Instagram/YouTube in Persian**: Persian bio line, a Persian highlight, a monthly Persian first-time-buyer reel, consistent headshot | Google Persian AIO cites Instagram (Mary Akbari) | Marketing (calendar); Content (captions); Design (covers); Narges posts | Next 30 days, then monthly | Google FA-1/FA-2 citations; follower count |
| 14 | **Earned mentions**: community profile or interview in Persian-community or Ottawa media; Farsi first-time-buyer seminar listed on Eventbrite/Meetup with a recap page; SUTA Ottawa and Carleton alumni mentions with a link to /narges | Independent sources raise entity confidence and give AIs something to cite besides directories | Marketing (pitch list); Content (pitch and recap); Narges | 90 days | New third-party domains citing her in the monthly run |
| 15 | **Knowledge-base hygiene**: confirm or remove "20+ years investment experience" on the homepage and /about once Narges answers #3 | Stops assistants repeating an unconfirmed claim | Content; Rome/Tech via chat 4 | Next 30 days | Claim gone from Google EN-6 snippet |
| 16 | **Wikipedia / Wikidata**:<br>- Wikipedia: **not eligible** (no significant independent coverage of her)<br>- Wikidata: *possibly* defensible via her Carleton PhD thesis record, but low value and at risk of deletion<br>Revisit only after #14 produces independent coverage. | Entity disambiguation (namesakes) | Marketing to revisit | 90-day review | n/a |

### Five directory and citation targets, in order (from what the assistants actually cite)

1. **Google Business Profile**: 12 AI answers plus every local pack (#5, #6).
2. **iranianagent.com**: 15 AI answers, the most-cited single domain (#7).
3. **REALTOR.ca and royallepage.ca**: 9 + 4 answers. Language field and photo (#7).
4. **RankMyAgent**: 8 answers. Rate-My-Agent (5) is the runner-up (#10).
5. **Persian-diaspora layer: metamarce.com and kiusk.ca**, plus the PersianAgent.org fix. These drive the Persian AI Overviews (#11).

## Re-measurement cadence

- **Monthly, first business day**: the same 12 phrasings, written exactly as in the baseline.
  - Logged out: ChatGPT, Google (AI Overview + organic + local pack) and Gemini.
  - Signed in: Perplexity, Copilot and Claude (Roozbeh, about 20 minutes).
- Save to `OIH/Marketing/AI-Visibility/YYYY-MM-DD-run.md` with screenshots, and add one scorecard row per assistant:
  - appear rate (category / name)
  - average position
  - photo from her own page Y/N
  - ottawaidealhomes.ca cited Y/N
  - local-pack presence and GBP review count
- Run an extra check **2 weeks after items #1, #2 and #4 go live** (Gemini EN-5/EN-6 citations, ChatGPT EN-5 photo), because those changes should show up first.
- First scheduled re-measure: **2026-12-01**. Full 90-day review: **2027-02-22**.

## Needs another discipline (for Rome to route)

- **Tech (chat 4)**: #2, #4, the publishing for #8/#9, #15. Spec for #4 comes from Marketing once Narges answers #3.
- **Ops**: click paths for #1, #5, #7, #10, #11, #12 (partly already briefed), plus the duplicate Maps listing.
- **Content**: #6 review request (EN + FA), #8, #9, #13 captions, #14 pitch, #15.
- **Design**: headshot crop for schema and og:image (#4), Instagram covers (#13).
- **Narges**: decisions in #3, then her own clicks in #5, #6, #7, #10, #11, #13.
