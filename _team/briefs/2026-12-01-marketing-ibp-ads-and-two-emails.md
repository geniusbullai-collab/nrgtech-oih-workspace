# Marketing program 2026-12-01: IBP Google Ads completion + two Mailchimp emails

Owner: Rome. Asked by Roozbeh 2026-12-01 ("social media and content team"). Three deliverables, all hand-offs: Roozbeh enables the ad and sends both emails himself through Mailchimp. Nothing goes live from this program.

## The three asks
1. **OIH · Ideal Buyer Program · Search** (Google Ads, OIH account 842-130-1697) is paused and incomplete: only one ad group exists in the account. Bring the campaign design back, give Roozbeh the other ad groups and everything else still missing so he can enable it.
2. **OIH Ideal Buyer Program email** to all of Narges's contacts (Follow Up Boss + Mailchimp + website subscribers) promoting the $2,000 Welcome Home Gift. HTML email + content; Roozbeh sends via Mailchimp.
3. **NRG Agent introduction email** to the Ottawa real estate agents list in NRGTech's Mailchimp (~4,000 addresses, from the September 2026 campaign). First NRG Agent email-marketing piece. HTML email + content; Roozbeh sends via Mailchimp.

## Team and sequence
| # | Agent | Deliverable | Runs |
|---|---|---|---|
| A | marketing (ads) | Google Ads completion pack: live-state audit, ad groups 2–5, assets, negatives, conversion tracking, enable checklist | now |
| B | content (OIH) | IBP email copy (subject A/B, preview text, body, plain text, CTA) | now |
| C | content (NRG Agent) | NRG Agent intro email copy (same parts), fact-checked against the feature fact sheet | now |
| D | marketing (audiences) | Audience plan + Mailchimp send guides for both emails: OIH three-source merge + CASL, NRGTech list + DKIM status, A/B, timing, UTMs | now |
| E | design (OIH) | IBP HTML email from B's copy, OIH kit, Mailchimp-ready, previews | after B |
| F | design (NRGTech) | NRG Agent HTML email from C's copy, NRGTech light kit, Mailchimp-ready, previews | after C |
| G | qa | Independent check of E, F and A: renders, links, claims vs live, Mailchimp paste test | after E/F |

## Output folders
- A: `OIH/Marketing/Ideal-Buyer-Program/Google-Ads/` (`ad_copy.py` stays the source of truth; new `COMPLETION-GUIDE.md` + `completion-guide.html`)
- B, D(OIH), E: `OIH/Marketing/Ideal-Buyer-Program/Email-Campaign/`
- C, D(NRG), F: `NRGTech-Email-Campaign/nrg-agent-intro/`
- G: `_team/reports/2026-12-01-marketing-program-qa.md`

## Rules for every agent (from CLAUDE.md, repeated)
- Never ask Roozbeh or Narges anything; put questions and decisions in the report to Rome (Rome batches them). Reports: outcome first, 8–15 lines, paths, evidence; no long prose.
- Drafts only. Nothing is sent, published, enabled or deployed. No real lead forms submitted; no emails sent to anyone but @nrgtech.ca test addresses, and only if asked.
- No tokens or keys echoed. Credentials live in `~/.config/nrgtech/credentials.env` and Cloudflare; read-only use only.
- Brands never mix. OIH = Apple-style (white, off-black #1D1D1F, slate #6E6E73, fog #F5F5F7, Inter, 980px pills, OIH logo). NRGTech = light theme (bg #f6f7f9, teal #4fa7b8 / #1f7d90, indigo #6b79d6, ink #13131a, Inter + IBM Plex Mono, mesh icon). Full kits in `_team/PLAYBOOK.md`.
- Honesty: no invented numbers, testimonials or features. OIH words: never "cash back", "free money", "guaranteed", "appraisal"; the gift is "$2,000 Welcome Home Gift" in gift cards, $500,000 minimum purchase, Buyer Representation Agreement by 31 Mar 2027, brokerage name (Royal LePage Team Realty) on every ad/email. NRG Agent: live features in the present tense, unbuilt ones only as "planned"; never confuse NRG Agent with NRG AI.
- Minimise usage: read only what the brief names, no repeated re-checks, no exploratory browsing beyond the task.

---

## Brief A — marketing: Google Ads completion pack
Goal: Roozbeh can open Google Ads, follow one guide top to bottom, and enable "OIH · Ideal Buyer Program · Search" complete.
Project: OIH
Context: Design and copy exist and are the source of truth: `OIH/Marketing/Ideal-Buyer-Program/Google-Ads/ad_copy.py` (campaign settings, 5 ad groups, keywords, negatives, sitelinks, callouts, snippet, call asset, validator; `python3 ad_copy.py` regenerates `GOOGLE-ADS-SETUP-GUIDE.md` + `guide.html`). Memory `project_oih_ibp_google_ads` (in `/Users/roozbeh/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`): on 2026-11-13 Roozbeh created the campaign in the Google Ads UI, Google forced a default "Get directions" conversion goal at step 1, he built ONE ad group ("Buyer's agent · Ottawa" presumably) and stopped at Step 9 (conversion tracking). The campaign is now PAUSED. Website side: `ibpGoogleAdsConversion` / `oihIbpConv` in `worker.js` emit gtag on /buyers only when Worker secret `GOOGLE_ADS_CONVERSION_IBP` = `AW-<id>/<guide label>[/<book label>]` is set; code has been deployed many times since 13 Nov, the secret almost certainly is not set. Landing pages live: ottawaidealhomes.ca/buyers, /buyers/terms, /buyer-guide. Terms v3.1 (gift cards, $500k min, BRA by 31 Mar 2027).
Scope:
1. Audit what exists in the live account, read-only. Try in this order: (a) Supermetrics MCP (`campaign_and_resource_get` / `data_query` for Google Ads, account 842-130-1697: campaigns, ad groups, keywords, ads, assets, conversion actions); (b) the Google Ads REST API with the credentials in `~/.config/nrgtech/credentials.env` if an OIH Google Ads token/refresh token is there (manager 6254589305 is NRGTech's; check which customer ids are reachable; read-only GAQL only); (c) if neither works, say so and build the pack assuming only ad group 1 exists, with a 2-minute "confirm what you see" checklist at the top.
2. Confirm the copy in `ad_copy.py` still matches live program facts (/buyers, /buyers/terms) and the wording rules; fix in `ad_copy.py` only if something is wrong, rerun the validator and regenerate.
3. Check live: does `curl -s https://ottawaidealhomes.ca/buyers | grep -c gtag` show the tag? Report yes/no (expected no, secret unset).
4. Produce `COMPLETION-GUIDE.md` + `completion-guide.html` in the Google-Ads folder: what is done, then only the remaining steps in order: ad groups 2–5 with their ads (full copy-paste blocks), campaign-level assets, negative keyword list, swap the "Get directions" goal for the two IBP conversion actions + call conversion, what to send Rome (AW id + labels) so Ops sets the secret, budget/bidding check, advertiser verification, then the exact "Enable" click, and a day-1/day-7/day-30 check list. Regenerate from `ad_copy.py` where possible (add a `completion` mode rather than hand-writing copy twice).
Constraints: nothing created, edited or enabled in Google Ads by you; no secret set; the OIH admin "New Campaign" builder is NOT used (phrase match only, no assets). Guide written for Roozbeh: where to click, what to paste, what he should see; no code.
Done looks like: the two guide files exist, validator passes, the audit section states exactly what is live (or that it could not be read and why).
Report to Rome: live-state findings (one table), anything changed in `ad_copy.py`, the tag check, open decisions for Roozbeh (budget, phone line, French ads), the one thing Ops must do after he sends the AW id.

## Brief B — content: OIH Ideal Buyer Program email copy
Goal: the words for one email from Narges to her whole contact base announcing the Ideal Buyer Program, ready for Design to build.
Project: OIH
Context: Program facts are LIVE at ottawaidealhomes.ca/buyers and /buyers/terms (read them with curl; they are the only source of facts). Read the 360-plan and proposal only if needed for tone: `OIH/Marketing/Ideal-Buyer-Program/Ideal-Buyer-Program-360-Plan.html`. Voice: Narges, warm, plain, Apple-calm; she is a REALTOR® with Royal LePage Team Realty, 17 years in Ottawa (no other biography claims). Audience: past clients, leads and subscribers who already know her; many are not buying right now, so the email should also be forwardable to a friend or family member who is.
Scope: write `OIH/Marketing/Ideal-Buyer-Program/Email-Campaign/copy.md` containing: 2 subject lines (A/B, under 50 chars, no "free", no exclamation), preview text (under 90 chars), from name / reply-to suggestion (narges@ottawaidealhomes.ca), the body in sections with a one-line design note per section (hero, what the gift is, who qualifies in 3 bullets, how it works in 3 steps, "know someone buying? forward this", Narges sign-off, legal footer line with brokerage name and the terms link), one primary CTA (Book a consultation → calendly.com/ottawaidealhomes/consultation with a1 topic prefill if that pattern exists on /buyers; else /buyers) and one secondary (Download the First-Time Buyer Guide → /buyer-guide), image suggestions by name from `OIH/Photos/2026-10-brand-shoot` (no new photography), a plain-text version, and UTM scheme `utm_source=mailchimp&utm_medium=email&utm_campaign=ibp-launch-2026-12&utm_content=<position>`. Also a 3-line Persian P.S. variant for a possible Persian segment (optional block, clearly marked).
Constraints: about 250–350 words in the body; wording rules above; every mention of the gift carries "in gift cards" or links to terms; the $500,000 minimum and the 31 Mar 2027 date appear once in the body or footer; no invented stats, no "best", no urgency tricks; CASL footer placeholder for Mailchimp's `*|UNSUB|*` and `*|LIST:ADDRESSLINE|*`.
Done looks like: `copy.md` complete, every fact traceable to /buyers or /buyers/terms (cite the line).
Report to Rome: the two subjects, the hook sentence, word count, anything you could not verify, 1–2 choices for Roozbeh/Narges if real.

## Brief C — content: NRG Agent introduction email copy
Goal: the words for NRGTech's first NRG Agent email to Ottawa real estate agents, ready for Design to build.
Project: NRG Agent
Context: Facts come ONLY from: `_team/reports/2026-11-24-nrg-agent-feature-facts.md` (code-cited, what is live vs not), `_team/reports/2026-11-30-nrg-agent-product-gaps-release-notes.md` and `_team/reports/2026-11-25-mls-phase1-and-r2-release-notes.md` (newest shipped items), `_team/projects/nrg-agent.md` (state + pricing + copy rules), and the live page nrgtech.ca/nrg-agent (curl). Pricing: Assist $49.99/mo, Pro $128.99/mo, Team and Brokerage = Book a demo; 14-day free trial, no card; founding members lock $49.99. CTA: "Start your 14-day free trial" → nrgtech.ca/nrg-agent. Audience: Ottawa agents who got NRGTech's September intro (or never opened it); cold-ish B2B. Previous email for voice/structure reference: `NRGTech-Email-Campaign/ottawa-agents-intro.txt` (do not reuse its hook).
Scope: write `NRGTech-Email-Campaign/nrg-agent-intro/copy.md`: 2 subject lines (A/B, under 50 chars), preview text, from name/reply-to (Narges at NRGTech / info@nrgtech.ca unless a better case), body sections with a design note each (hook on the agent's day, what NRG Agent is in one sentence, 5–6 live features as short tiles each phrased as what the agent gets, "built by an Ottawa agent" proof line about Ottawa Ideal Homes using it, pricing line with trial, primary CTA, one-line "what it is not" honesty note if useful, founder sign-off, CASL footer placeholders), a plain-text version, UTM scheme `utm_campaign=nrg-agent-intro-2026-12`, and a 12-word one-liner for the social/LinkedIn teaser.
Constraints: 300–400 words; only live features in the present tense (email triage and drafts, Outlook/Google calendar, Follow Up Boss, MLS feed answers and CMA documents, morning brief and evening wrap, texting number, to-dos/notes, deals record, document library...), planned ones only if labelled planned, none of the NOT-built list (WhatsApp, Gmail send unless the 11-30 notes say live, open tracking, lead routing, broker console); no invented metrics; never "NRG AI"; REALTOR® with the symbol; NRGTech voice: plain, specific, no hype.
Done looks like: `copy.md` complete with a facts table (claim → source line).
Report to Rome: subjects, hook, the feature list you chose, anything in the sources that conflicts, 1–2 choices for Roozbeh if real.

## Brief D — marketing: audiences + Mailchimp send guides
Goal: Roozbeh knows exactly which list each email goes to, how to assemble it, and the Mailchimp steps to send each one safely.
Project: OIH (email 2) and NRG Agent (email 3)
Context: OIH sources: Follow Up Boss account royallepage436 (~526 contacts, imported into NRG Agent 2026-11; the OIH admin Subscribers tab has a Follow Up Boss tab and a CSV import with CASL fields), OIH Mailchimp list `dda72f5c4b` on us18 (~536), website subscribers in D1 `oih-admin-db` (read-only: `_checks/d1_select.sh`; table names via `sqlite_master`; consent/CASL columns exist). NRGTech Mailchimp: the Ottawa agents audience (~4,000) from the September campaign; `NRGTech-Email-Campaign/CAMPAIGN-SETUP.md` has the deliverability findings (Mailchimp DKIM for nrgtech.ca was missing 2026-09-24; STATUS says still waiting). Mailchimp MCP connector is available in this session's tool list (`get_capabilities` first); credentials file may hold Mailchimp API keys for read-only checks. CASL: implied consent for existing business relationships (purchase within 2 years, inquiry within 6 months), express consent otherwise; every email needs sender id, mailing address and unsubscribe.
Scope:
1. Count, read-only, what is in each source today (FUB total + how many with email + tags/stages; OIH Mailchimp audience size + status breakdown; website subscribers with consent flags; NRGTech agents audience size, cleaned/bounced counts, whether nrgtech.ca and ottawaidealhomes.ca are authenticated in each Mailchimp account). If a source cannot be read, say which and why.
2. OIH audience plan: recommended segments (clients vs leads vs subscribers), the merge/dedupe path into ONE Mailchimp audience or tagged segment (FUB export → CSV → Mailchimp import with tags; website subscribers export from the admin), who to EXCLUDE (unsubscribed, bounced, no consent basis, agents/vendors), and the CASL basis per segment in one table. Write `OIH/Marketing/Ideal-Buyer-Program/Email-Campaign/SEND-GUIDE.md`: settings (from, reply-to, subjects placeholder to be filled from Content), audience steps, test send to info@nrgtech.ca, schedule (day/time), resend-to-non-openers, what to watch.
3. NRG Agent: write `NRGTech-Email-Campaign/nrg-agent-intro/SEND-GUIDE.md`: audience state, the DKIM/domain-authentication step (if still missing, the exact Mailchimp + Cloudflare records; Ops can add the records on Roozbeh's go), suppress people who unsubscribed/bounced from the September send, A/B and batch plan, schedule, what good looks like.
Constraints: read-only everywhere; no imports, exports, tags, sends or audience changes performed; no API keys in files or reports; guides in plain language for Roozbeh.
Done looks like: both SEND-GUIDE.md files exist with the counts table and a numbered click list.
Report to Rome: counts table, blockers (DKIM, consent gaps), decisions for Roozbeh (segments to include, send date), what Ops must do.

## Briefs E/F — design (issued after B/C report)
Build the Mailchimp-ready HTML email from the copy file, in the brand kit named above, following the proven pattern in `NRGTech-Email-Campaign/_source/` (template + `build_email.py`, 600px, table layout, inline CSS, images hosted on the brand's own domain or as existing live URLs, under 60 KB, works images-off, Mailchimp merge tags, UTM links from the copy file), plus `.txt`, desktop/mobile PNG previews and a README for pasting into Mailchimp ("Code your own").

## Brief G — qa (issued after E/F)
Render both HTML emails (browser at 600px and 375px, images off too), click every link live (200, right page, UTM intact), check every claim in both emails against the sources named in B and C, check the Google Ads completion guide against `ad_copy.py` and the live /buyers page, and report defects only.
