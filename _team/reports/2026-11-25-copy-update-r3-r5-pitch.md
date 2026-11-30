# nrgtech.ca copy update 2026-11-25 (R3, R4, R5, /pitch, admin price card): offline build

Outcome: built and gate-passed offline on a scratch copy of current live. Nothing deployed, DEPLOY-LOCK not touched, nrg-ai/src/worker.js not touched (sha1 c8c89b82… before and after), no b0_* file and no journey_test.py edit.

- Live baseline: fetched 2026-11-25 07:17 EST with module_drift.py (no --keep-live). sha256 f6a8bcdf… = the MLS+R2 deploy build from 07:20 EST (AG_BUILD stamp 2026-11-25T00:56:02Z, since b0 did not change). 25 bindings.
- Reproduction proof: running the 8 deploy scripts (patch_a2_site, patch_offer_a1, build_kb, patch_claims_2026_11_24, sync_prompt, patch_a3_nrg_ai, patch_a4b_proposals, patch_a4_checkout) on that live copy, with the unchanged sources, gave a byte-identical file. Adding patch_a5_admin.py was also byte-identical, so a5_admin.js in the working tree equalled live before I edited it. gen_offer_catalog.py also reproduced offer_2027.json byte for byte before my edits.
- New build: `/private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/977aa602-d171-4e16-aa5a-1460da0bddbb/scratchpad/copy2/build_copy2.js` (sha256 a748f275…, rebuilt after Rome's follow-up, section 8). Diff against live: 21 hunks, +38/−21 lines, all from this update (`…/scratchpad/copy2/build_vs_live.diff`). Running every script again gives the same file (idempotent).

## 1. What `includedWithAgent` did, and the price changes

The flag was more than a label. In `offerQuote()` (patch_offer_a1.py helper), `if (s.includedWithAgent && hasAgent)` dropped the service line from the quote and added the note "X is included with NRG Agent." whenever NRG Agent was in the quote (a tier, or a package with the agent). That made the service $0. It also fed:
- the "Included with NRG Agent" tag on /pricing (a2_site.js:131),
- `included_with_nrg_agent: true` in NRG AI's lookup_catalog, and "(included with NRG Agent)" in the price list inside NRG AI's prompt and the proposal prompts (offerPromptText),
- NRG AI's `price_quote`, proposal totals (`applyOfferPricing2027` → investment_summary / total_estimate), the portal's "selected sections" total and the admin card total (all through `a4bQuote` → `offerQuote`).

It never changed what Stripe charges. `/checkout` and the proposal checkout (`a4CheckoutLines`) always quote with `agent: false`, so concierge, homeval and aidraft were already billed at full price. Live was inconsistent because of that. Example: a Pro + concierge proposal showed a section price of $19.99, a proposal total of $128.99 (concierge counted as $0) and a first Stripe charge of $19.99.

Now `includedWithAgent` is false for all three (gen_offer_catalog.py → offer_2027.json). Every displayed amount listed below goes UP, and Roozbeh must see these before deploy:

| Quote (monthly billing; yearly in brackets) | Live | New |
|---|---|---|
| Solo Pro + concierge | $128.99 ($1,447/yr) | $148.98 ($1,646/yr) |
| Solo Pro + homeval | $128.99 | $153.98 ($1,696/yr) |
| Solo Pro + aidraft | $128.99 | $138.98 ($1,546/yr) |
| Solo Pro + all three | $128.99 | $183.96 ($1,994/yr) |
| Solo Assist + concierge / homeval / aidraft / all three | $49.99 | $69.98 / $74.98 / $59.98 / $104.96 |
| Solo Essentials + concierge / homeval / aidraft / all three | $178 | $197.99 / $202.99 / $187.99 / $232.97 |
| Team (NRG Agent) + concierge / homeval / aidraft / all three | $258 | $297.98 / $307.98 / $277.98 / $367.94 |
| Team Essentials + the same | $378 | $417.98 / $427.98 / $397.98 / $487.94 |
| Brokerage (NRG Agent) + the same | $648 | $727.96 / $747.96 / $687.96 / $867.88 |
| Brokerage Essentials + the same | $948 | $1,027.96 / $1,047.96 / $987.96 / $1,167.88 |
| Any quote without NRG Agent (e.g. Solo Launch + concierge) | unchanged | unchanged |

Service prices are unchanged: concierge $19.99, homeval $24.99, aidraft $9.99 solo (team ×2, brokerage ×4). Packages are unchanged too, because none of the 15 packages contains concierge, homeval or aidraft.

The Stripe first charge is unchanged in every case (offline check on live and new builds): Pro+concierge $19.99 → $19.99; Pro+homeval+aidraft $34.98 → $34.98; Essentials+concierge $19.99 → $19.99; Team+homeval $49.98 → $49.98.

Proposal-side totals (live → new): Pro+concierge $128.99 → $148.98; Pro+homeval+aidraft $128.99 → $163.97 ($1,447 → $1,795/yr); Essentials+concierge $178 → $197.99; Team+homeval $258 → $307.98. Proposals store investment_summary when they are generated, so stored figures stay as they are. The portal's selected total and the admin card are recomputed on every view, so existing 2027 proposals that combine NRG Agent with one of these three services will show a higher total after deploy. **Not checked:** which live proposals are affected. My read-only D1 query was refused by the permission classifier. If needed: SELECT 2027 proposals whose proposal_json contains "concierge", "homeval" or "aidraft" alongside solo-pro, solo-assist, team, brokerage or an *-essentials/growth/complete package.

## 2. Before/after by decision

### R3: NRG Agent does not include concierge, Instant Home Evaluation or AI drafting
| Where | Before | After |
|---|---|---|
| a2_site.js A2_TIER_POINTS solo-assist | …, "Website chat concierge and AI drafting included" | bullet removed |
| a2_site.js A2_TIER_POINTS solo-pro | …, "Instant Home Evaluation on your site included" | bullet removed |
| a2_site.js:42 AI tools blurb | "Website chat concierge, instant home evaluation and AI drafting, included with NRG Agent." | "Website chat concierge, instant home evaluation and AI drafting, for your site and your content." |
| a2_site.js:131 service tag | `if (s.includedWithAgent) tags.push("Included with NRG Agent");` | line removed |
| offer_2027.json agentTiers[0].summary (gen_offer_catalog.py:45) | "…email and text drafting, website chat." | "…email and text drafting." |
| offer_2027.json services concierge/homeval/aidraft (gen:25) | includedWithAgent true | false |
| kb/03_packages.md:23 | "NRG Agent includes the website AI chat concierge, Instant Home Evaluation and AI drafting tool." | "NRG Agent does not include the website AI chat concierge, Instant Home Evaluation or the AI drafting tool; each is a separate AI Tools service with its own price on the list." |
| build.py:43 | `incl = " Included with NRG Agent." if cat == "AI Tools for Real Estate" else (…comp…)` | `incl = " Included free with every website and CRM plan." if k == "comp" else ""` |
| a3_nrg_ai.js lookup_catalog | included_with_nrg_agent: true for the three | false (field kept; it is now false for every service, so NRG AI is told plainly) |
| offerPromptText (NRG AI + proposal prompts) | "(included with NRG Agent)" on the three lines | gone (it prints only when the flag is true) |
| a4b_proposals.js, system_prompt_v2.txt | no claim found | unchanged |

### R4: "sold data" → "sold data where your board's feed provides it"
| Where | Before | After |
|---|---|---|
| a2_site.js:56 Pro bullet | "Live MLS® search and sold data, from your phone" | "Live MLS® search, and sold data where your board's feed provides it" |
| a2_site.js:480 /nrg-agent Plans intro | "Pro adds live listings, sold data and valuations through your own feed." | "Pro adds live listings and valuations through your own feed, plus sold data where your board's feed provides it." |
| a2_site.js:526 FAQ | "Pro adds live listings, sold data and valuations through your own SimplyRETS feed, which costs $79/mo…" | "Pro adds live listings and valuations through your own SimplyRETS feed, plus sold data where your board's feed provides it. The feed costs $79/mo…" |
| a2_site.js:36 MLS® category blurb (unconditional claim, so same treatment) | "MLS® listing search and sold data on your site through your own feed, plus…" | "MLS® listing search on your site through your own feed, with sold data where your board's feed provides it, plus…" |
| offer_2027.json Pro summary (gen:47) | "…plus live MLS search, sold data, valuations…" | "…plus live MLS search, sold data where your board's feed provides it, valuations…" |
| offer_2027.json idx includes (build.py:10 INC, unconditional) | "MLS® listing search on your site, with sold data, through your own feed." | "MLS® listing search on your site through your own feed, plus sold data where your board's feed provides it." |
| kb/03_packages.md:11 (NRG Agent intro, also a Pro claim) | "pulls live listings, sold data and valuations with CMA reports." | "pulls live listings and valuations with CMA reports, plus sold data where the agent's board feed provides it." |
| kb:17 | "Pro (solo): everything in Assist plus live MLS(R) search, sold data, valuations…" | "…live MLS(R) search, sold data where the agent's board feed provides it, valuations…" |
| kb:40 | "…or Pro if they want listings, sold data and CMAs." | "…or Pro if they want listings and CMAs (sold data where their board's feed provides it)." |

### R5: team and brokerage package highlights marked "Planned: " (source build.py SEG_DESC → gen_offer_catalog.py → offer_2027.json → /pricing, /teams-and-brokerages, NRG AI lookup_catalog and price list, proposal prompts)
| Item | Before | After |
|---|---|---|
| Team Essentials highlight | "Shared CRM with lead routing" | "Shared CRM", "Planned: lead routing" (**split, see note**) |
| Team Growth description | "Leads for the whole team, with a leaderboard to show who converts them." | "Leads for the whole team. Planned: a leaderboard to show who converts them." |
| Team Growth highlight | "Team dashboard and leaderboard" | "Planned: team dashboard and leaderboard" |
| Brokerage Essentials highlight | "Centralized CRM, office-wide routing" | "Centralized CRM", "Planned: office-wide routing" (**split**) |
| Brokerage Growth description | "Office-wide lead generation with production reporting." | "Office-wide lead generation. Planned: production reporting." |
| Brokerage Growth highlight | "Office and agent analytics" | "Planned: office and agent analytics" |
| a2_site.js Enterprise card (close variant) | "Multi-office routing and reporting" | "Planned: multi-office routing and reporting" |

Note on the split: the CRM itself is the real `crm` service inside both Essentials packages (and Solo Essentials sells "NRGTech CRM" as real). Prefixing the whole item would have called the CRM planned, so only the routing half is marked. Reversing this is a one-line change in build.py SEG_DESC if Roozbeh wants the whole item marked.

These were already worded as planned and were left alone: team/brokerage tier points and summaries, a2:647, a2:752, kb:18–19.

### /pitch (new scripts/patch_claims_2026_11_25.py, core worker.js)
| Item | Before | After |
|---|---|---|
| Services card 03 | "MLS/IDX/DDF & Data Integrations" | "MLS/IDX & Data Integrations" |
| Problem slide | "A web agency that doesn't understand MLS or DDF data." | "…MLS or IDX data." |
| Solution slide | "MLS/DDF integration and CASL-compliant lead capture from day one…" | "MLS/IDX integration and…" |
| "Built For Real Estate" card | "from MLS/DDF integration to CASL-compliant forms" | "from MLS/IDX integration to…" |
| After-the-lead "Routed" step | "The CRM assigns it to the right agent; team inbox and call tracking log every touch." | "The CRM assigns it to the right agent, and the team inbox logs every touch." |
| AI card | h "Self-Learning Valuation Engine" / "Reviews its own accuracy every night against real outcomes and recalibrates itself — the kind of continuous improvement most real estate tech never gets." | h "Nightly Self-Checked Valuation Engine" / "Every night it re-tests its own estimates against recent real sales, so its accuracy is measured, not assumed — the kind of ongoing check most real estate tech never gets." |

How the script behaves: each edit is applied when the old text is there, skipped when it was already applied, and the script exits 1 with "ANCHOR PROBLEM" without writing anything if an anchor drifted. After the edits it also checks that renderPitchDeckPage contains no "DDF", "call tracking", "Self-Learning" or "recalibrates", and fails if any is left.

## 3. Admin price card (a5_admin.js + patch_a5_admin.py)

- (a) MLS® cover: a new `a5ApplyPriceCover(env, proposal, pj)` calls the same `a4bApplyMlsCover` the portal uses, keyed on proposal.id and contact_email. A new `once()` hook in patch_a5_admin.py inserts `try { await a5ApplyPriceCover(env, proposal, proposalJson); } catch (e) {} /* A5 price card: MLS cover */` right after proposalJson is parsed in handleAdminProposalDetail. The anchor occurs exactly once, and proposalJson is not reassigned before the card renders. With a cover, the card's total and "charged at checkout now" match the client's portal, and a line names the covering subscription.
- (b) "starts at NRG Agent launch" is replaced. Solo: "NRG Agent Pro is not in this checkout: the client starts it with the 14-day free trial (no card)". Team/brokerage: "NRG Agent Team is not in this checkout: it starts with a 30-minute demo".

Full admin inquiry page rendered offline through handleAdminProposalDetail (in-memory SQLite; the journey fixture proposal is solo-presence + lseo + solo-pro):
- With no cover row, live and new both show $218.98 total and $168.99 at checkout, so the journey `$168.99/mo` assertion holds. The new build drops the launch wording.
- With a cover row, live showed $218.98 / $168.99 while the portal said $89.99 (the bug). The new build shows:
  > If the client selects every section: **$139.98/mo**; charged at checkout now: **$89.99/mo** plus tax; NRG Agent Pro is not in this checkout: the client starts it with the 14-day free trial (no card).
  > MLS® already paid on the client's NRG Agent subscription (sub_journeymls_page), so these totals leave it out, as the client's portal does.
  
  For the same proposal and cover, the portal gives total $139.98 and first charge $89.99 (identical). The page has 4 inline scripts and 0 parse errors. Rendered card: `…/scratchpad/copy2/admin_card_rendered.html`.
- Team example (no cover): "$486.98/mo (includes $79/mo MLS® data); charged at checkout now: $307.98/mo plus tax; NRG Agent Team is not in this checkout: it starts with a 30-minute demo."

## 4. Gates and checks (scratch build)
```
syntax_check.sh            SYNTAX OK
eslint_check.sh            eslint: OK
lint_routes.py             lint: portal routes OK
re-run all 10 scripts      IDEMPOTENT (byte-identical)
```
Offline render of /, /nrg-agent, /pricing (no seg, seg=solo|team|brokerage, each with tab=packages), /teams-and-brokerages, /pitch and /digital-foundation, every one HTTP 200, with every inline script parsed by new Function:

| Page | Inline scripts | Parse errors | "included with NRG Agent" live → new | unconditional "sold data" live → new | /pitch DDF, call tracking, self-learning live → new |
|---|---|---|---|---|---|
| / | 4 | 0 | 1 → 0 | 4 → 0 | – |
| /nrg-agent | 5 | 0 | 0 → 0 (2 "…included" bullets → 0) | 3 → 0 | – |
| /pricing (all 7 variants) | 5 | 0 | 9 → 0 | 5 → 0 | – |
| /teams-and-brokerages | 4 | 0 | 0 | 0 | – ("Planned: " 4 → 11) |
| /pitch | 1 | 0 | – | – | 4, 1, 2 → 0, 0, 0 |
| /digital-foundation | 4 | 0 | 1 → 0 | 2 → 0 | – |
| /about | 4 | 0 | – | – | DDF 2 → 0 (section 8) |
| /case-studies | 4 | 0 | – | – | – |

I added no page-script code. All copy edits are server-side strings, and the a5 code is server-side with no regex and no nested backticks.

NRG AI tools on the new build:
- lookup_catalog: concierge $19.99, homeval $24.99, aidraft $9.99, each with included_with_nrg_agent false.
- price_quote: Pro + concierge = NRG Agent Pro $49.99 + concierge $19.99 + MLS $79 = $148.98, notes []. Live gave $128.99 with the note "Website AI chat concierge is included with NRG Agent.". Pro + homeval + aidraft = $163.97. Pro alone = $128.99 (unchanged). Assist + concierge = $69.98. Team Essentials + concierge = $417.98.
- Price list: 0 "included with", 2 "sold data where…", 4 "Planned: ". team-essentials and brokerage-growth lookups return the Planned items.

Journey (shared file NOT edited):
- The fixture uses solo-presence + lseo + solo-pro and the checkout step uses solo-launch, so no AI tools are involved and every price assertion still holds. Admin "$168.99/mo" with no cover is verified above, the portal $168.99 / $89.99 logic is untouched, and "14-day free trial" is still on the portal.
- No journey string matches any copy I changed.
- Optional new admin check (rule-5 guarded, no-op on older builds): `…/scratchpad/copy2/journey_a5_cover_step.py`, to splice into portal_2027_mls_cover() after its portal $89.99 line:
```python
        adm = http("GET", "/admin/proposals/%d" % PID, AD)
        if "is not in this checkout" in adm.body:
            expect_page(adm, must=['data-mls-covered="1"', "MLS® already paid on", "$89.99/mo"], mustnot=["starts at NRG Agent launch"])
```

## 5. Files changed (working tree)
- nrg-ai/scripts/gen_offer_catalog.py (flag false; Assist and Pro summaries)
- NRGTech-Offer-Proposal/_source/build.py (idx INC, line 43, SEG_DESC team/brokerage Essentials and Growth). The proposal HTML document (NRGTech-Offer-Proposal/nrgtech-offer-proposal.html, last built Oct 27) was NOT regenerated. It is stale for other reasons too.
- nrg-ai/src/offer_2027.json (regenerated; only the 12 changes listed above)
- nrg-ai/src/a2_site.js, nrg-ai/kb/03_packages.md
- nrg-ai/src/a5_admin.js, nrg-ai/scripts/patch_a5_admin.py (new once() hook)
- nrg-ai/scripts/patch_claims_2026_11_25.py (new)
- Untouched: a3_nrg_ai.js, a4b_proposals.js, a4_checkout.js, prompts, every b0_*, src/worker.js, journey_test.py, DEPLOY-LOCK.md.
- Originals before my edits are in `…/scratchpad/copy2/orig/`.

## 6. Deploy recipe (when Roozbeh approves; take the lock for the window only)
```
python3 nrg-ai/scripts/module_drift.py --keep-live      # live into src/worker.js (local build parked)
cd nrg-ai && python3 scripts/patch_a2_site.py && python3 scripts/patch_offer_a1.py && python3 scripts/build_kb.py \
  && python3 scripts/patch_claims_2026_11_24.py && python3 scripts/patch_claims_2026_11_25.py && python3 scripts/sync_prompt.py \
  && python3 scripts/patch_a3_nrg_ai.py && python3 scripts/patch_a4b_proposals.py && python3 scripts/patch_a4_checkout.py \
  && python3 scripts/patch_a5_admin.py
diff against the fetched live: expect exactly the 21 hunks in build_vs_live.diff
zsh scripts/deploy_worker.sh
```
Run gen_offer_catalog.py only if build.py changes again (offer_2027.json is already regenerated). After deploy:
- check_live_page.py on /, /nrg-agent, /pricing, /teams-and-brokerages, /pitch, /digital-foundation
- 25 bindings
- browser check of /pricing (Team and Brokerage packages tabs, AI Tools rows have no tag) and /pitch
- signed-in check of one inquiry's admin price card

## 7. Needs Roozbeh / open
1. **Price change sign-off (section 1).** Quotes, proposal totals and portal/admin totals rise whenever NRG Agent is combined with concierge, homeval or aidraft. Stripe charges do not change. Existing 2027 proposals with such a combination will show a higher total on the next portal or admin view. Live D1 was not checked for affected proposals (query refused).
2. **R5 split** of the two CRM highlights ("Shared CRM" + "Planned: lead routing"; "Centralized CRM" + "Planned: office-wide routing"). Confirm, or mark the whole item planned.
3. Left for Rome to put to Roozbeh: /pitch "Growing Teams … with lead routing that actually works" (the Digital Foundation CRM service). /pitch "Routed: The CRM assigns it to the right agent" is kept, apart from dropping call tracking. The a2:196 sold-comps line, the DDF category and the older core pages are handled in section 8.
4. Homeval without MLS: Assist + homeval now quotes $74.98 with no MLS® line, but the evaluation tool needs comps. That is a catalog question, outside this task.
5. No test records were created. Everything ran in in-memory SQLite.

## 8. Follow-up from Rome (same scratch build, same rules)

1. **R4, a2_site.js:196 (day-in-the-life on / and /nrg-agent):**
   - Before: "Ask for sold comps on the street you're standing on. A CMA draft is waiting when you're back in the car."
   - After: "Ask for sold comps on the street you're standing on (Pro, where your board's feed has them). A CMA draft is waiting when you're back in the car."

2. **DDF category name.**
   - Usage check:
     - The string "MLS/IDX/DDF & Data Integrations" comes from pricing.py. gen_offer_catalog.py uses it only to look up CAT_KEY, giving categoryKey "mls".
     - Every code path keys on `categoryKey` or the service id, never on `category`: a2 (a2CategoryServices), offerQuote (website/crm checks), a4b (webOrCrm).
     - `category` itself is display-only: NRG AI lookup_catalog's `category` field and its free-text search haystack.
     - D1 nrg_customers rows store service_ids, not categories.
     - Saved 2027 proposals do not store OFFER_2027 categories, because offerPromptText never prints them.
   - The fix: gen_offer_catalog.py now has `CAT_LABEL = {"MLS/IDX/DDF & Data Integrations": "MLS/IDX & Data Integrations"}` and writes `"category": CAT_LABEL.get(cat, cat)`. CAT_KEY, categoryKey ("mls"), the ids and pricing.py are unchanged.
   - Result: offer_2027.json has 2× "MLS/IDX & Data Integrations" (idx, integ), and NRG AI lookup_catalog now returns idx/integ with that category.
   - Not renamed, and why:
     - The legacy proposal category enum in NRG_AI_FINALIZE_PROMPT (core worker.js) still lists "MLS/IDX/DDF & Data Integrations". It is a key: the finalize LLM must answer with one of those exact strings, and it is saved per proposal (proposals.recommended_categories and recommended_solution[].category in D1). It also shows as the service tag on proposal documents (pdoc-service-tag). Renaming it needs a mapping for already-saved proposals, so it is Rome's call.
     - The source pricing.py/pricing.json and the stale proposal HTML document are not served.
     - KB 02_services.md "## 3. MLS/IDX/DDF and Data Integrations" and 04_integrations.md (title plus the IDX vs VOW vs DDF explainer) are NRG AI knowledge. 04 explains what DDF is, which is legitimate. The 02 heading could drop DDF in a later KB pass.

3. **Older core pages with DDF or "Call Tracking".** Live GET with a browser UA, 2026-11-25:

   | Route | Live | Renderer | DDF / call tracking on live |
   |---|---|---|---|
   | / | 200, served by A2 (renderA2HomePage) | renderHomePage shadowed (it also holds SITE_DESCRIPTION "MLS/DDF data"; that constant is used only by renderHomePage) | 0 / 0 |
   | /platform | 301 → /nrg-agent | renderPlatformPage unreachable | – |
   | /solutions | 301 → /digital-foundation | renderSolutionsPage unreachable | – |
   | /solutions/solo-agents, /growing-teams, /brokerages | 301 → /pricing, /teams-and-brokerages | SOLUTION_DETAIL_PAGES unreachable | – |
   | /packages | 301 → /pricing?tab=packages | renderPackagesPage / PRICING_TIER_COPY unreachable | – |
   | **/about** | **200, served by core renderAboutPage** | reachable | **2 DDF / 0** |
   | /case-studies | 200 | core | 0 / 0 |
   | /pitch | 200 | core | 4 real DDF (the other 2 hits are base64 image noise) / 1, fixed in section 2 |

   - /about is fixed in patch_claims_2026_11_25.py:
     - "the website, the CRM, the MLS/DDF integrations, the marketing automation" → "…the MLS/IDX integrations…"
     - "<p>Every decision — from MLS/DDF integration to CASL-compliant forms…" → "…from MLS/IDX integration…"
   - The script's end check now also fails if renderAboutPage still contains "DDF" or "call tracking".
   - The legacy PRICING_CATALOG (old-model proposals only) still has DDF and call-tracking service names. Listed only.
   - Side note, not changed (outside the brief): the same /about paragraph says Narges has "more than 20 years of experience investing in the Ottawa market". The OIH claims hygiene removed "20 years" wording on OIH, so worth a look.

**Re-run on the rebuilt scratch build** (`…/scratchpad/copy2/build_copy2.js`, sha256 a748f275…):

```
patch_claims_2026_11_25   P1 services card / problem slide / solution slide / difference card / about: story / about: approach, P2, P3: applied
re-run all 10 scripts     IDEMPOTENT
syntax_check.sh           SYNTAX OK
eslint_check.sh           eslint: OK
lint_routes.py            lint: portal routes OK
diff vs live              21 hunks, +38/−21
```

- Pages: all 14 renders (the 12 above plus /about and /case-studies) return 200 with 0 inline-script parse errors.
- The unconditional sold-comps line is gone (1 → 0 on / and /nrg-agent), /about DDF 2 → 0, and /pitch DDF 4 → 0.
- The admin page still shows $168.99 with no cover row and $89.99 plus data-mls-covered with a cover row (0 parse errors).

Files touched in this round: nrg-ai/src/a2_site.js, nrg-ai/scripts/gen_offer_catalog.py, nrg-ai/src/offer_2027.json (regenerated), nrg-ai/scripts/patch_claims_2026_11_25.py.
