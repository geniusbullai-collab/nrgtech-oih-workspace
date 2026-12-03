---
name: project-mpac-data-integration
description: Ottawa Ideal Homes — integrating a property/assessment data feed into HAI and Home Evaluation. MPAC (Ontario's assessment authority) CLOSED as an option 2026-08-31 — their real API costs $20,000+/year minimum, out of scope for a single-agent business. Now researching lower-cost alternatives.
metadata:
  type: project
  originSessionId: 45a62ecc-48dc-4073-8221-df029af1baaf
  modified: 2026-08-31T18:41:30.957Z
---

**Goal**: ground HAI (the customer-facing AI assistant) and the Home Evaluation tool in real property/assessment data — current AI estimate is comps-only (active/sold MLS listings via SimplyRETS), with no access to a property's official assessed value, verified structural attributes, or permit history. See the earlier-published call-prep artifact (published via this session, title "MPAC Call Brief") for the full original use-case writeup — same reasoning applies to whatever provider ends up chosen, not MPAC-specific.

**MPAC — researched, pursued, CLOSED 2026-08-31.**
- MPAC (Municipal Property Assessment Corporation) is Ontario's official property assessment authority — the only source for a property's real, government-assessed value in Ontario.
- Two distinct MPAC products exist, easy to conflate: (1) **propertyline™** via GeoWarehouse/Matrix/REALM single sign-on — an interactive lookup tool REALTORS® already have through their board/MLS relationship, NOT API-embeddable into a custom website; (2) **Property Data Solutions / Property Intelligence** (MPAC Commercial Solutions → Real Estate) — the real API + bulk-extract product, the one actually relevant here.
- Had the sales call 2026-08-31. **Result: MPAC's real API pricing starts at a minimum of ~$20,000/year** — completely out of scope for a single-agent real estate business. **Decision: closed, not revisiting unless the business's scale/budget changes dramatically.**
- Prep work from before the call (business case, exact use cases for HAI/Home Evaluation, questions asked) is preserved in an Artifact published this session, titled "MPAC Call Brief" — worth reading again if a similar sales conversation happens with an alternative provider, since the underlying use cases don't change, only the vendor does.

**Now researching lower-cost alternatives — status as of this memory's creation: research just starting, nothing found/vetted yet.** Key constraint driving the search: MPAC is Ontario-*government* data, so many well-known property-data APIs (most are US-focused — Estated, Attom Data, HouseCanary, CoreLogic's *US* products, Black Knight) may have weak or no Canadian coverage at all — any candidate needs Canadian (ideally Ontario/Ottawa-specific) coverage confirmed before it's worth a real sales conversation, not just assumed from a US-centric marketing page. Worth specifically checking (not yet done): GeoWarehouse's own standalone commercial/API offering (it's CoreLogic Canada's product, already surfaced in the MPAC research as the tool propertyline SSOs into — may have its own separate, more affordable API/data-licensing tier apart from the interactive lookup); Teranet (Canada's land registry/title data company, a similarly authoritative national data source, runs the Teranet–National Bank House Price Index); Local Logic (Canadian location-intelligence company, commonly integrated into Canadian real estate platforms); and any other Canada-specific property-data aggregator. Budget expectation for a realistic recommendation: meaningfully below MPAC's $20k/year floor, ideally in a range workable for a single-agent business (no specific number confirmed with the user yet — worth asking directly once real candidate pricing is found, rather than assuming a ceiling).

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
