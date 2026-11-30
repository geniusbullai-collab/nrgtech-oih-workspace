# False-claims fix: approved edit list (Rome, 2026-11-24)

Source findings: `false-claims-sweep-content.md` (Content, # numbers below) and `nrg-agent-feature-facts.md` (Research).
Every edit is copy only. Never touch `b0_*` modules. Paste each replacement exactly.

## A. nrg-ai/src/a2_site.js
| # | line | find (exact) | replace with |
|---|---|---|---|
| 1 | 174 | `The Hendersons opened your listing email twice. Want me to suggest a second viewing?` | `The Hendersons emailed asking for a second viewing. Want me to draft a reply?` |
| 3 | 185 | `A buyer asks about a listing. NRG Agent drafts a reply with three similar homes for you to send.` | `A buyer asks about a listing. NRG Agent saves the client, adds a to-do and drafts a reply to send.` |
| B4 | 184 | `Showings, follow-ups due and the leads worth calling first, before your coffee.` | `Showings, follow-ups due and replies waiting for your tap, before your coffee.` |
| 17 | 187 | `Clients who went quiet get a friendly nudge drafted, in your voice, on the right channel.` | `Clients who went quiet show up on Today. Ask, and a friendly nudge is drafted in your voice.` |
| 2 | 188 | `["18:30", "WhatsApp from a buyer", "Questions about strata fees or offer dates are answered from the listing and your notes, ready to approve."]` | `["18:30", "Text from a buyer", "A buyer texts about condo fees or offer dates. Tap Reply and a draft from your notes is ready to send."]` |
| B5 | 165 | `Connect your mail, calendar, CRM and texting number yourself, one tap each.` | `Connect your mail, calendar, CRM and texting number yourself, a step each.` |
| 10 | 198 | `"Leads and chats from your site"` | `"Leads from your site's forms"` |
| 6 | 199 | `"NRGTech CRM, with others to follow"` | `"Follow Up Boss, with others to follow"` |
| 7 | 201 | `"Gmail and Outlook"` | `"Outlook today, Gmail planned"` |
| 8 | 203 | `"For clients who live there"` | `"Planned, after Meta approval"` |
| 9 | 205 | `["chat", "NRG AI", "Website chat and drafting"]` | `["shield", "Mailchimp", "Newsletter consent, kept in sync"]` |
| 11 | 211 | `The integrations planned for launch. Founding members help decide what comes next.` | `Live today, except WhatsApp and Gmail, which are planned. Founding members help decide what comes next.` |
| CASL | 215 | `Every contact carries a consent record, and every message has a working unsubscribe.` | `Every contact carries a consent record, and nothing goes to a client who has opted out.` |
| 13 | 55 | `"Replies to new leads from your website, email and texts"` | `"Drafts first replies to new leads from your site and lead emails"` |
| hot | 55 | `"A morning brief: today's showings, follow-ups and hot leads"` | `"A morning brief: today's showings, follow-ups and new leads"` |
| 12 | 55 | `"Drafts emails, texts and WhatsApp messages in your voice"` | `"Drafts emails and texts in your voice, sent with one tap"` |
| B2 | 55 | `"Works with your CRM and calendar"` | `"Works with Follow Up Boss and your calendar"` |
| B3 | 56 | `"Listing alerts for your clients"` | `"New-listing alerts matched to your buyers"` |
| 18 | 57 | `"Lead routing across the team", "Team leaderboard", "Shared team knowledge"` | `"Invite your agents from the app", "Planned: lead routing and a team leaderboard", "Planned: shared team knowledge"` |
| 19 | 58 | `"Broker console with compliance review", "Audit log and office reporting", "Office-wide lead routing"` | `"Invite your agents from the app", "Planned: broker console with compliance review", "Planned: audit log, office reporting and routing"` |
| B1 | 457 | `NRG Agent answers your leads, briefs you every morning, drafts your follow-ups and pulls live MLS® data, all from your phone.` | `NRG Agent drafts replies to your leads, briefs you every morning, writes your follow-ups and pulls live MLS® data, all from your phone.` |
| 4 | 467 | `the last WhatsApp of the night` | `the last text of the night` |
| 15 | 510 | `It learns from your edits.` | `It remembers what you tell it.` |
| 16 | 511 | `Every message is a draft you approve with one tap, until you choose to let it send on its own.` | `Every message is a draft you approve with one tap. Optional: overnight first replies to new leads.` |
| B6 | 517 | `Not unless you allow it. Everything starts as a draft you approve.` | `Only if you switch on autopilot, and then only the first reply to a new lead overnight. Everything else is a draft you approve.` |
| 5 | 527 | `It answers your leads, briefs you every morning, drafts your follow-ups across email, text and WhatsApp, and pulls live MLS® data` | `It drafts replies to new leads, briefs you every morning, writes your follow-ups by email and text, and pulls live MLS® data` |
| 21 | 636 | `"One assistant shared by " + segs.seatsIncluded + " agents, with lead routing. Extra agents "` | `"NRG Agent for " + segs.seatsIncluded + " agents on one account; lead routing is planned. Extra agents "` |
| 21 | 637 | `"One assistant for " + segs.seatsIncluded + " agents plus the broker console. Extra agents "` | `"NRG Agent for " + segs.seatsIncluded + " agents on one account; the broker console is planned. Extra agents "` |
| B8 | 734 | `A monthly look at routing, response times and what to change.` | `A monthly look at how leads were handled, response times and what to change.` |
| 22 | 741 | `NRG Agent for every agent, lead routing that follows your rules, and a broker console that keeps the office compliant.` | `NRG Agent for every agent on one account, with lead routing and a broker console planned as the next team features.` |
| 23 | 753 | `teams and brokerages: lead routing, broker console, compliance and public pricing.` | `teams and brokerages: a seat for every agent, setup help, compliance and public pricing.` |

Line numbers are approximate; match on text. If a find string is not found exactly, report it rather than improvising.

## B. Offer catalog: nrg-ai/src/offer_2027.json AND its generators (gen_offer_catalog.py tier summaries, NRGTech-Offer-Proposal/_source/build.py package text) so a regeneration keeps the fix
| # | find | replace |
|---|---|---|
| 14 | `CRM, calendar, email, text and WhatsApp drafting, website chat.` | `CRM, calendar, email and text drafting, website chat.` (website chat stays pending Roozbeh R3) |
| 20 | `Pro for 5 seats plus lead routing, team leaderboard and shared team knowledge.` | `Pro for 5 seats on one account. Lead routing, a team leaderboard and shared knowledge are planned.` |
| 20 | `Pro for 15 seats plus broker console: compliance review, audit log and office reporting.` | `Pro for 15 seats on one account. A broker console with compliance review, audit log and office reporting is planned.` |
| 24 | `One assistant for the whole team that routes every lead.` | `NRG Agent for the whole team, with the shared CRM under it.` |
| 24 | `NRG Agent Brokerage, 15 seats + broker console` | `NRG Agent Brokerage, 15 seats (broker console planned)` |
Do NOT change the R5 package highlights (team dashboard, office analytics, shared CRM routing) yet.

## C. NRG AI knowledge base: nrg-ai/kb/03_packages.md, rebuilt with scripts/build_kb.py
| # | find | replace |
|---|---|---|
| 25 (partial) | `It answers new leads, gives a morning brief, drafts follow-ups across email, text and WhatsApp in the agent's voice` | `It drafts first replies to new website and portal leads, sends a morning brief and an evening wrap, turns Outlook email into to-dos, drafts follow-ups by email and text in the agent's voice` ; and add before "No phone or voice calls": `WhatsApp and Gmail are planned.` Leave the "in development ... cannot be used yet: offer the waitlist" sentence UNCHANGED (Roozbeh R1). |
| 26 | Team line `Pro for 5 agents plus lead routing, team leaderboard and shared team knowledge;` | `Pro for 5 agents on one account (lead routing, a team leaderboard and shared knowledge are planned);` |
| 26 | Brokerage line `Pro for 15 agents plus a broker console (compliance review, audit log, office reporting);` | `Pro for 15 agents on one account (a broker console with compliance review, audit log and office reporting is planned);` |
Do NOT touch prompts/system_prompt_v2.txt (R1).

## D. Founding wording: nrg-ai/scripts/patch_offer_a1.py:90 (worker.js offerPromptText)
| 28 | `first 20 solo agents keep $49.99 for life.` | `the first 20 solo agents lock $49.99/mo for as long as they stay subscribed.` |

## E. /pitch (worker.js ~21198, no module): small re-runnable patch script
| B10 | `turns a website visitor into a qualified, tailored proposal in minutes` | `turns a website visitor into a qualified, priced recommendation in minutes` |

## Held for Roozbeh (not edited)
R1 live vs in development (NRG AI prompt/KB waitlist, proposals), R2 Subscribe on Team/Brokerage, R3 "included" website chat / Instant Home Evaluation, R4 sold data on Pro, R5 package analytics/routing highlights, /pitch "MLS/IDX/DDF", "call tracking", "self-learning valuation engine".
