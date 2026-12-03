# NRG AI Knowledge Base Index

When to use: this file is the routing table code uses to decide which knowledge base file(s) to inject into a given NRG AI prompt, based on keyword matching against the visitor's message.

| File | Description | Trigger Keywords |
|---|---|---|
| 01_company.md | Who NRGTech is, founder, positioning vs. generic agencies and enterprise platforms, values, guarantees, contact/CTA | who is nrgtech, founder, narges, about, company, mission, values, contact, discovery call, bold trail, kvcore, boomtown, lofty, real geeks, sierra interactive, ylopo, placester, agentfire, competitor, why nrgtech |
| 02_services.md | Every service category explained plainly, with what's included and what's not offered | services, website, crm, integration, seo, ads, advertising, branding, ai tools, compliance, analytics, reporting, support, maintenance, what do you offer, what's included |
| 03_packages.md | NRG Agent plans, packages, public prices, MLS data connection, billing and terms, how to choose | price, pricing, cost, package, tier, plan, how much, budget, bundle, a la carte, quote, setup fee, monthly fee, yearly, annual, discount, nrg agent, assistant, app, waitlist, launch, presence, essentials, growth, complete, assist, pro, founding, trial, contract, minimum |
| 04_integrations.md | MLS(R)/IDX facts (the client's own SimplyRETS feed, board IDX/VOW approval), board notes, IDX vs VOW, why NRGTech does not use CREA DDF, RETS vs RESO, tool integrations | mls, idx, ddf, vow, trreb, oreb, rahb, itso, board, rets, reso, docusign, calendly, stripe, e-signature, feed, listing data, highlevel |
| 05_compliance.md | CASL, PIPEDA, RECO/TRESA rules and what NRGTech does about each | casl, pipeda, reco, tresa, consent, privacy, unsubscribe, spam, data handling, compliance, legal, penalty |
| 06_seo_geo.md | Local SEO, Google Business Profile, GEO/AEO explained, realistic timelines | seo, geo, aeo, google business profile, ranking, chatgpt, ai search, ai overview, perplexity, google ads rank, local search, timeline, how long |
| 07_playbooks.md | Discovery conversation playbooks by visitor situation | new agent, brokerage site, kvcore unhappy, boldtrail unhappy, lead routing, follow-up, migrating crm, compliance gap, just ads, switching brokerages, commercial, pre-construction, french, bilingual |
| 08_faq.md | 30+ common visitor questions answered in NRGTech's voice | faq, question, own my website, own my data, how long does it take, contract, hosting, support, cancel, cancellation, who does the work, is this a bot, real person |
| 09_objections.md | How to honestly handle common objections | too expensive, free site, tried seo before, zillow, realtor.ca, not technical, don't have time, objection, hesitant |
| 10_glossary.md | One to two line definitions of real estate and digital marketing terms | glossary, define, what does mean, what is, acronym, term, highlevel, white-label |

## Notes for Injection Logic

- 03_packages.md, 08_faq.md and 09_objections.md share one rule: prices are public and come only from the NRGTECH PRICE LIST (and price_quote for combinations); never invent, estimate or discount a figure.
- 01_company.md and 07_playbooks.md are good general-context files to include on most conversations involving competitor comparisons or "what makes you different" style questions.
- 04_integrations.md and 05_compliance.md contain multiple "(verify)" markers; these are flagged explicitly in each file and should not be presented to a visitor as more certain than they are.
