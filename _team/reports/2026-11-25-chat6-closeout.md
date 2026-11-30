# Chat 6 close-out: Ottawa Ideal Homes AI-search visibility + ElevenLabs vs HeyGen (Narges Q6, Q5)

_Chat 6, 2026-11-25. Everything marked LIVE was verified on ottawaidealhomes.ca after Roozbeh's deploy. Live version now: d145b45b57e69136. OIH deploy lock freed._

## What this chat delivered

| # | What | State |
|---|---|---|
| 1 | **Baseline:** 12 fixed phrasings (8 English, 4 Persian) asked of ChatGPT, Google AI Overviews, Gemini and Perplexity; answers and 47 screenshots in `OIH/Marketing/AI-Visibility/`. ChatGPT named her in 5 of 9 "Persian realtor" answers but showed other agents' photos; Google and Gemini named her in none | done 2026-11-24 |
| 2 | **Diagnosis + plan:** `_team/reports/2026-11-24-oih-ai-visibility-plan.md` (causes, owners, dates, build spec) | approved by Roozbeh 2026-11-24 |
| 3 | **Q5 answer:** `_team/reports/2026-11-24-elevenlabs-vs-heygen.md`. ElevenLabs is the only voice in Video Studio; HeyGen's own clone is unused and its Persian support is unconfirmed. Recommendation: keep ElevenLabs | done |
| 4 | **Cloudflare crawler change** (Roozbeh's click): Perplexity, Gemini and every answer bot now read the site; training bots still blocked | LIVE, verified 2026-11-25 |
| 5 | **Facts confirmed with Narges and checked against public records:** `OIH/Marketing/AI-Visibility/final-facts.md`. Persian name شاهسوارانی; photo D; REALTOR® (CREA membership confirmed via OREB); postcode K2A 1C8 (Canada Post); PhD in Management, Carleton; no P.Eng.; no licence year; Monday to Friday, 9 am–7 pm; award option 2; PerPalate / Crema House | done |
| 6 | Chat 4 built the main site work from this chat's spec: structured data, share cards, footer, workers.dev redirect, wording clean-up | LIVE (chat 4) |
| 7 | **Add-on 1** (`_checks/patch_vis_addon.py`): award sentence "She received a Sales Achievement Award from Royal LePage in 2022." on /narges and in the schema; office days in the schema and on every hours line; PerPalate / Crema House line on /narges; unsourced renovation chart removed | LIVE 9d65115e, verified 2026-11-25 |
| 8 | **Add-on 2** (`_checks/patch_vis_addon2.py`): Video Studio default persona and NAIGES hub no longer claim the team Red Diamond Award (2022 award only); `PERSONA.md` matches; renovation hub + 6 guide pages without unsourced percentages or "most/highest" return claims | LIVE d145b45b, verified 2026-11-25 |
| 9 | **Drafts ready (not published):** Persian about page `/fa` and 10 Persian FAQ entries (two Persian reviews, RECO-checked), bios for every profile, Google review requests (EN + FA), Google Business Profile description + Persian post, Narges's phone guides, final image set `images/narges-*` | ready |
| 10 | Blog check: no post calls our Home Evaluation an "appraisal"; the 3 outside-appraiser uses stay (Rome's ruling). Nothing edited in WordPress | done |

## What is left

| Item | Owner | Next step |
|---|---|---|
| `/fa` Persian page and Persian FAQ block | Narges, then a builder | She answers the six lines in `OIH/Marketing/AI-Visibility/narges-persian-lines-note.md` (via Lux). Then build per plan §4 C–D, with copy from `persian-about-page-draft.md` and `persian-faq-draft.md`; Roozbeh deploys |
| Video Studio "Persona prompt" box | Narges (via Lux) | Signed in, open Video Studio → Settings and look without saving. Empty = done. If it holds saved text with "Red Diamond", delete that sentence and save |
| Google Business Profile | Narges | Follow `narges-phone-guides.md`: postcode K2A 1C9 → K2A 1C8 first, then photo D, the description and Persian post from `review-requests-and-gbp.md`, the review link, reporting the duplicate Maps pin |
| Directory and brokerage fixes | Narges | Same guide: office administrator email (royallepage.ca: add English, remove P.Eng., fix the YouTube link; realtor.ca/OREB: new photo), PersianAgent.org, PAND, iranianagent.com |
| Google review requests | Narges | Drafts in `review-requests-and-gbp.md`; send to every past client in the list, never a picked few |
| Post 225 last line | Narges (WordPress) | "Start with a free Home Evaluation", linked to /home-evaluation (line given to Rome) |
| **Re-measure** | Marketing (chat 6 or its successor) | **2026-12-09**: the same 12 phrasings, saved as `OIH/Marketing/AI-Visibility/2026-12-09-run.md`; signed-in Claude, Copilot and Perplexity runs by Roozbeh. Then monthly; 90-day review 2027-02-22 |
| ElevenLabs annual Creator offer (US$99 first year) | Roozbeh | Decide before 1 Dec 2026 if keeping ElevenLabs; optional US$6.30 blind test in `OIH/NAIGES/_voice-test/PROTOCOL.md` |
| Small items seen, not in scope | Rome to route | `/services` renovation card says "sequence work for the best return"; kitchen page contingency 10–15% vs 10–20% elsewhere; unknown addresses (e.g. /kitchen-renovations) serve the HAI page with 200 instead of a real "not found" (open since 2026-09-18); Royal LePage logo badge splits the brokerage name (Royal LePage artwork) |

## Patch order (for anyone rebuilding OIH)
To re-run any earlier visibility script: `patch_vis_addon2.py --remove`, then `patch_vis_addon.py --remove`, then the earlier script, then re-apply add-on 1, then add-on 2. Both add-ons' `--remove` restore their base byte for byte.

## Test records to clean
None. This chat made no form submissions, accounts, leads, emails or WordPress changes. Every check was read-only or offline.
