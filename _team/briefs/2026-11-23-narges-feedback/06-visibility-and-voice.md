# Chat 6 — Ottawa Ideal Homes: AI-search visibility (GEO) + ElevenLabs vs HeyGen

_Rome brief, 2026-11-23. Read `00-coordination.md` first. Project: OIH (`_team/projects/oih.md`). Memory: `project_seo_sitemap_canonical`, `project_testimonials_google_reviews`, `project_google_integrations`, `project_naiges_ai_replica`, `project_narges_brand_photos`, `project_oih_faq_rewrite`._

## Items
- **Q6 AI assistants don't show Narges, or show a wrong picture.** When people ask ChatGPT, Claude or Gemini for a Farsi/Persian-speaking realtor in Ottawa (or Ottawa realtors), she is missing or the photo is wrong. Deliver: (1) a measured baseline: the actual answers from ChatGPT, Gemini, Claude, Perplexity and Google AI Overviews to 8–10 phrasings in English and Persian, with screenshots/text saved under `OIH/Marketing/AI-Visibility/`; where does the wrong picture come from (Google Knowledge panel? Business Profile? a directory? Royal LePage profile? an old WordPress image)? (2) a plan with owner steps: structured data on ottawaidealhomes.ca (Person/RealEstateAgent/LocalBusiness with `knowsLanguage` fa + en, `image`, sameAs), a Persian-language page and FAQ entries, Google Business Profile photo + Persian attributes, Royal LePage / realtor.ca / RECO-facing profiles consistency, directory listings (Persian community directories in Ottawa), Wikipedia/Wikidata only if eligible, press/citations, llms.txt and crawlability for AI bots (robots.txt currently?), consistent name/photo everywhere. (3) what we can do ourselves this week vs. what needs Narges's or Roozbeh's clicks. Site code changes (schema, Persian page, robots) are specified here and routed by Rome to chat 4 for the build.
- **Q5 What are we using ElevenLabs for now that her voice is cloned in HeyGen?** Facts today: NAIGES Video Studio uses ElevenLabs v3 voice clones (EN + FA) for speech and HeyGen for the 7 avatar looks. Answer: what each is used for, whether HeyGen's own voice clone matches in English AND Persian (test the same 20-second script both ways, Persian included; save the samples), cost of each plan today, and a recommendation (keep both / drop ElevenLabs / drop with conditions). No plan changes made; drafts and recommendation only.

## Team
- **marketing** — owns Q6: baseline, GEO plan, Business Profile and directory steps, measurement cadence.
- **research** — source hunt for the wrong photo; how each assistant sources local-business answers; Persian directories; AI-bot crawling policies.
- **content** — Persian "about Narges" page copy + Persian FAQ entries + bios for profiles (drafts for Narges to approve); consistent name/title lines.
- **ai-model** — the ElevenLabs vs HeyGen comparison (quality, Persian, cost) and the Q5 recommendation; structured-data content check.
- **ops** — owner click paths (Business Profile photo, attributes, Royal LePage profile) and current robots.txt/AI-bot access on the live site.

## Done looks like
`_team/reports/2026-11-2x-oih-ai-visibility-plan.md` (baseline table, causes, plan with owners and dates, spec for chat 4) and `_team/reports/2026-11-2x-elevenlabs-vs-heygen.md` (comparison + recommendation); §5 report with the plain answers for Narges.

## Rules
No posting, no profile edits, no plan cancellations: drafts and click paths only. No code; specs go to Rome for chat 4. Persian text written by content, reviewed once more before it reaches Narges. Questions for Roozbeh in this chat, one at a time.
