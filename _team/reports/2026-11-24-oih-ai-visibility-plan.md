# Ottawa Ideal Homes: AI-search visibility plan (Narges's Q6)

_Rome, chat 6 of Narges's 2026-11-23 feedback. Written 2026-11-24. Plan only: nothing was posted, no profile or Cloudflare setting was changed, no code was written. Detail lives in the specialist files listed at the end; this file is the decision document._

## Answer for Narges (plain)
The AI assistants do know who you are: asked "Who is Narges Shahsavarani?" or "Who runs Ottawa Ideal Homes?", ChatGPT, Google and Gemini all answer correctly. The problem is the other question, "who is a good Persian-speaking realtor in Ottawa?": Google and Gemini never named you, and ChatGPT named you in about half its answers. The wrong picture is real: ChatGPT puts **other agents' photos** next to your name (one came from a RE/MAX agent's page), because no website gives it a clear, official photo of you to use. The fixes are mostly ours (the website, Google settings) plus some clicks in your Google Business Profile and a few directory profiles, and asking happy clients for Google reviews.

## 1. Baseline (measured 2026-11-23/24, logged out, 12 fixed phrasings: 8 English, 4 Persian)
| | ChatGPT | Perplexity | Google AI Overview | Gemini |
|---|---|---|---|---|
| "Persian/Iranian realtor in Ottawa" questions where she appears | **5 of 9** (#1 twice) | 2 of 2 (#1 once); 7 blocked by a sign-in wall | **0 of 9** | **0 of 6** (3 not run) |
| "Who is Narges / who runs OIH" answered correctly | 3 of 3 | n/a | 3 of 3 (no Knowledge panel) | 3 of 3 |
| Photo shown is really from her own page | **0 of 5** (three different wrong-source images) | no photos | thumbnail is a directory card | 1 of 1 (PersianAgent.org) |
| Cites ottawaidealhomes.ca | 6 answers | 1 | 3 (name questions only) | 0, cites the old `workers.dev` copy instead |

Not measured (need a signed-in run by Roozbeh, about 20 minutes, prompts in the baseline file): Claude, Copilot, most of Perplexity, Gemini EN-8/FA-2/FA-3. Gemini's logged-out answer to EN-1 named five agents who appear in no source at all, so it may have invented them.

Most-cited sources across 35 answers: iranianagent.com 15 · Google Business Profiles 12 · ottawaidealhomes.ca 10 · realtor.ca 9 · rankmyagent.com 8 (tied with competitor hillan.ca) · myottawaproperty.ca 5 · rate-my-agent.com 5 · royallepage.ca 4. Persian Google answers draw on a separate layer (metamarce.com, kiusk.ca, Instagram, a Facebook group) where she is absent.

## 2. Causes (each backed by a capture or a live check)
1. **The wrong photo.** ChatGPT finds images by name search. Captured alt texts show it used a RE/MAX page of another Ottawa agent (Naj Sadaat), an image it also uses for two other agents, and a Harcourts page. Around her name online: an unrelated namesake (Tehran, AstraZeneca) in Google Images; a team award graphic on her Facebook; old photos on realtor.ca (2021), PersianAgent.org and the PAND directory; no portrait on her Google Business Profile; and on her own site the social-share image (og:image) is a dark logo card, with no machine-readable photo of her at all.
2. **AI crawlers partly blocked on the real domain** (live check by Ops, re-verified by Rome 2026-11-24). Cloudflare's managed robots file and edge rules block the *training* bots (GPTBot, ClaudeBot and others). That does not hide her from ChatGPT or Claude answers: their answer-time fetchers get the full page. But **PerplexityBot is refused at the edge** although robots allows it, and **Google-Extended is disallowed**, which Google says also keeps the site out of Gemini-app answers. Meanwhile the old address `oih-ai-search.roab81.workers.dev` serves the full site with no AI blocks, and Gemini cites that copy.
3. **No entity markup.** The site's structured data is the old WordPress Organization block (http URLs, a logo link that does not return an image). No Person or RealEstateAgent entry says who she is, what languages she speaks, which brokerage she is with, or which photo is hers.
4. **Google Business Profile too weak to rank.** Google's category answers are built from Business Profiles with 25–140 reviews; hers appears in none of the four local packs captured. A duplicate unclaimed Maps listing ("Narges Shahsavarani:Royal LePage Team Realty") splits signals.
5. **Thin or wrong directory data.** iranianagent.com (most cited) misspells her Persian name; PersianAgent.org shows a wrong cell number (613-801-2759); PAND has a wrong postcode; realtor.ca lists English and Farsi but still shows the 2021 photo and "17 years in Nepean"; royallepage.ca lists only Farsi (English missing) and links the dead @NRGdiaries YouTube channel (Ops, verified in a browser 2026-11-24); she has no RankMyAgent or Rate-My-Agent profile; findmyagent.ca and Bazaarche.ca rank for the query without her.
6. **No Persian content on her own site, and no page that answers the category question.** Competitors' "Persian-speaking realtor in Ottawa" pages are cited in 13 answers.
7. **Unconfirmed claims spreading from our own copy:** "over 20 years of investment experience" (homepage meta) is repeated by three assistants; "licensed since 2021" and "P.Eng." appear in answers too. Narges should confirm each.

## 3. Plan with owners and dates
"This week" = by Fri 2026-11-28 · "30 days" = by 2026-12-24 · "90 days" = by 2027-02-22.

| # | Action | Owner | When |
|---|---|---|---|
| 1 | **Cloudflare AI-crawler policy**: allow the answer/search bots (PerplexityBot, Google-Extended, plus the ones already allowed); keep training-only bots blocked if wanted. Review only, Ops guide §3 of `2026-11-23-oih-visibility-ops.md` | **Roozbeh decides and clicks** | This week |
| 2 | Narges confirms: Persian spelling of her name (شاهسوارانی vs شهسوارانی), which headshot is current, "20+ years", "licensed 2021", P.Eng. wording, Red Diamond award wording, office hours (8–5 or 9–5), whether NRGTech co-founder stays public | **Narges** (via Lux or Roozbeh) | This week |
| 3 | Design: headshot crops from the 2026-10 brand shoot: square ≥1200 px JPG, 1200×630 share card, 480×640 for CREA/Royal LePage, white-flattened square for Google | Design | After #2 |
| 4 | **Site build (chat 4, spec in §4)**: structured data, og:image, `/fa` page, Persian FAQ block, category answer page, workers.dev redirect, real `/llms.txt` | Tech via chat 4; **Roozbeh runs deploy.sh** | Structured data + og:image this week; pages within 30 days |
| 5 | Google Business Profile: portrait as profile photo, description from Content (mentions English and Persian), one Persian post, merge or remove the duplicate Maps listing | **Narges clicks** (Ops guide §5a) | This week |
| 6 | Google review requests to past clients, English and Persian, no incentive; target +20 in 90 days | Content drafts; **Narges sends** | Start this week |
| 7 | Directory fixes: iranianagent.com (spelling, ask for the Ottawa page), PersianAgent.org (phone, photo), PAND (postcode, photo), realtor.ca/OREB (photo newer than 2021) and royallepage.ca (add English, fix the YouTube link) via the office administrator | Ops guides; **Narges clicks or emails** | This week to 30 days |
| 8 | New free listings: RankMyAgent, Rate-My-Agent, findmyagent.ca, Bazaarche.ca, metamarce.com, kiusk.ca (free tiers only unless Roozbeh approves a cost) | Ops guides; **Narges creates her own accounts** | 30 days |
| 9 | Search Console and Bing Webmaster Tools: verify, submit sitemap, request indexing of /narges, /fa, the answer page | **Roozbeh clicks** (already on his open list) | 30 days |
| 10 | Persian Instagram/YouTube: Persian bio line, a monthly Persian first-time-buyer reel, same headshot everywhere | Marketing + Content; **Narges posts** | 30 days, then monthly |
| 11 | Earned mentions: a Persian-community or Ottawa media profile, a Persian first-time-buyer seminar with a recap page | Marketing + Content; Narges | 90 days |
| 12 | Re-measure: same 12 phrasings monthly from 2026-12-01; extra check two weeks after #1 and #4 go live; full review 2027-02-22 | Marketing (logged out); Roozbeh (signed-in run) | Monthly |
| — | Wikipedia: not eligible (no independent coverage). Wikidata: revisit only after #11 produces coverage | Marketing | 90-day review |

**Order matters:** #1 (unblock answer bots) must go before the workers.dev redirect in #4, otherwise Gemini loses the only copy of the site it can read today.

## 4. Spec for chat 4 (OIH worker.js; Roozbeh deploys with `_checks/deploy.sh`)
Build only after Roozbeh approves this plan; facts marked ⚠ wait on Narges's answers in #2. Follow the template-literal rules (no `${`, backticks or regex escapes inside page scripts); run smoke + `check_live_page.py`.

**A. Structured data (every public page, replacing the scraped WordPress `@graph`)**
One `<script type="application/ld+json">` with an `@graph` of three nodes, same `@id`s site-wide, all URLs https:
- `Person` `@id https://ottawaidealhomes.ca/#narges`: `name` "Narges Shahsavarani"; `alternateName` ["نرگس شاهسوارانی" ⚠ spelling]; `jobTitle` her registered title ⚠ (likely "Sales Representative"); `url` https://ottawaidealhomes.ca/narges; `image` [square ≥1200 px, 1200×630] as absolute `https://ottawaidealhomes.ca/media/...` URLs of the real brand-shoot portrait (never a NAIGES/HeyGen frame); `telephone` "+1-613-263-4943"; `email` "narges@ottawaidealhomes.ca"; `knowsLanguage` ["en","fa"]; `worksFor` → `#brokerage`; `sameAs` only profiles that resolve today and are hers: instagram.com/ottawaidealhomes, youtube.com/@ottawaidealhomes, ca.linkedin.com/in/nshahsavarani, facebook.com/Ottawaidealhomes, her royallepage.ca agent page, her realtor.ca page, iranianagent.com/agent/narges-shahsavarani (Ops re-checks each URL before build); `award` only if Narges confirms wording ⚠. No `address` on the Person.
- `RealEstateAgent` `@id https://ottawaidealhomes.ca/#business`: `name` "Ottawa Ideal Homes"; `url`; `logo` = an https URL that returns an image (the current one returns the HTML soft-404); `image`; `telephone`; `founder` → `#narges`; `parentOrganization` → `#brokerage`; `address` PostalAddress 1723 Carling Avenue, Ottawa, ON, K2A 1C8, CA; `areaServed` City Ottawa + Kanata, Barrhaven, Orléans, Nepean, Stittsville, Riverside South; `knowsLanguage` ["en","fa"]. Name, address and phone exactly as on the Google Business Profile.
- `Organization` `@id https://ottawaidealhomes.ca/#brokerage`: "Royal LePage Team Realty", same PostalAddress, url.
- `/narges` additionally: `ProfilePage` with `mainEntity` → `#narges`. `/fa`: same, with `inLanguage` "fa".
- No `aggregateRating` or `review` markup (self-serving; the reviews come from the Places API). Keep the existing FAQPage and RealEstateListing blocks.
- Validate with Google's Rich Results Test and validator.schema.org; add a smoke check that the graph parses and contains `knowsLanguage`.

**B. Share image**: `og:image` / `twitter:image` on `/narges` and `/fa` = the 1200×630 portrait card served from `/media/`; site-wide default = a first-party 1200×630 OIH card (today's 600×315 PNG on wordpress.com goes).

**C. Persian page `/fa`** (copy: `OIH/Marketing/AI-Visibility/persian-about-page-draft.md`, after the Persian review and Narges's ✎ answers): `<html lang="fa" dir="rtl">` for that page; the English summary block `dir="ltr"`; phone, email and addresses in `<bdi>`; Vazirmatn or another Persian-capable font for Persian text with Inter for Latin; same header and footer as every page (`FALLBACK_NAV`); one CTA (Calendly consultation). `hreflang` pair: `/narges` en ↔ `/fa` fa, `x-default` → `/narges`. Link to `/fa` from `/narges` and the footer ("فارسی"). Add to sitemap.

**D. FAQ**: per `persian-faq-draft.md` placement table, through `_checks/faq_import.py`: five new English entries, one replaced answer ("What languages do you speak?"), and the ten Persian entries as a `lang="fa"` block whose FAQPage entries carry `inLanguage: "fa"`. No duplicate English questions.

**E. Category answer page** (Content to draft; 30 days): "Persian and Farsi-speaking REALTOR® in Ottawa", factual, no self-ranking, FAQPage markup, one CTA.

**F. Old host**: 301 every path on `oih-ai-search.roab81.workers.dev` to the same path on ottawaidealhomes.ca (or turn the workers.dev route off). **Only after Roozbeh's Cloudflare change in #1.**

**G. `/llms.txt`**: today returns the HAI chat page with 200 (the site-wide soft-404). Serve a short plain-text file (who Narges is, languages, links to /narges, /fa, /faq, /buyers), or a 404. Low value by itself; the real fix is the soft-404 (open since 2026-09-18), which chat 4 should scope separately.

**H. Copy hygiene** (after #2): remove or correct unconfirmed claims ("20+ years of investment experience" in homepage meta, P.Eng. wording, office hours 8–5 vs 9–5) so assistants stop repeating them.

**Not in scope for chat 4:** robots.txt. The Worker's own robots block is fine; the AI-bot rules come from the Cloudflare zone setting in #1.

## 5. What needs whom
- **Roozbeh:** the Cloudflare AI-crawler decision (#1); approve this plan so chat 4 can build; Search Console/Bing (#9); the signed-in measurement run when convenient.
- **Narges:** the confirmations in #2; Google Business Profile clicks (#5); review requests (#6); directory updates (#7, #8); Persian posts (#10).
- **Before any Persian text reaches Narges:** one more Persian review pass by a fresh Content read (brief rule).

## Files
- Baseline and answers: `OIH/Marketing/AI-Visibility/2026-11-23-baseline.md`, `answers/` (38), `screenshots/` (47)
- Marketing plan draft: `OIH/Marketing/AI-Visibility/2026-11-23-geo-plan-draft.md`
- Research (photo hunt, how each assistant sources answers, directories, schema): `_team/reports/2026-11-23-oih-ai-visibility-research.md`
- Ops (bot-access matrix, Cloudflare click path, Google/Royal LePage/realtor.ca click paths): `_team/reports/2026-11-23-oih-visibility-ops.md`, `2026-11-23-oih-robots-live.txt`
- Content drafts: `OIH/Marketing/AI-Visibility/persian-about-page-draft.md`, `persian-faq-draft.md`, `bios-and-name-lines.md`
- Q5 voice report: `_team/reports/2026-11-24-elevenlabs-vs-heygen.md`


## Update 2026-11-24 (after Roozbeh's approval)
- realtor.ca page confirmed by hand: https://www.realtor.ca/agent/2135650/narges-shahsavarani-1723-carling-avenue-suite-1-ottawa-ontario-k2a1c8 (title "Salesperson", address "1723 CARLING AVENUE, SUITE 1, OTTAWA, Ontario K2A1C8", languages English + Farsi, 2021 photo). royallepage.ca: https://www.royallepage.ca/en/agent/ontario/ottawa/narges-shahsavarani/75007/ ("Sales Representative", "1723 CARLING AVE., K2A 1C8", Farsi only). Google shows K2A 1C9. The address in structured data waits on Narges's answer (note question 9) and must match her Google Business Profile.
- Drafts ready: `OIH/Marketing/AI-Visibility/narges-confirmations.md` (11 questions + `headshot-options.jpg`), `review-requests-and-gbp.md`, `narges-phone-guides.md`; Persian page, FAQ and review texts passed the second Persian review.


## Crawler change verified 2026-11-25 (Rome re-checked live)
Roozbeh changed the Cloudflare AI-crawler setting. robots.txt is now the site's own file (`_team/reports/2026-11-25-oih-robots-live.txt`, 105 lines): `Content-Signal: search=yes, ai-input=yes, ai-train=no`, training crawlers disallowed, Google-Extended deliberately allowed, no Cloudflare managed block.

Live user-agent test on `/`, `/narges`, `/faq` (2026-11-25):
| Gets the full site (200) | Refused at the edge (403) |
|---|---|
| PerplexityBot, Perplexity-User, OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, Googlebot, Bingbot, Applebot, DuckAssistBot, YouBot | GPTBot, ClaudeBot, CCBot, Bytespider, Amazonbot, meta-externalagent, Google-CloudVertexBot (Rome also reports FacebookBot, PetalBot, TikTokSpider, Timpibot) |

Plan item #1 is DONE. Consequences:
- The old `oih-ai-search.roab81.workers.dev` copy still serves the full site with 200 and no redirect (checked 2026-11-25). Its 301 (spec §4 F) can now go ahead with chat 4.
- **Re-measure the 12 phrasings on 2026-12-09** (two weeks after the change), then monthly as planned. Watch first: Gemini EN-6 citing ottawaidealhomes.ca instead of workers.dev, Perplexity answers, Gemini/Google category answers. Results show only after the assistants re-crawl, so 2026-12-09 is an early read, not the verdict.
