# R2 — Deals Pipeline Module — Feature Spec for NRGTech Admin Panel

_Text extract made by Rome on 2026-11-23 from Narges's Claude Doc (dated 2026-11-19, author shown as "NRGTech"): https://claude.ai/artifact/QEAW4wyXTHDV6QDvWiTMxH . Faithful to the content; formatting flattened; two embedded screenshots of Follow Up Boss's Deals page (Buyers and Sellers pipelines) are referenced but not reproduced. This is Narges's proposal, not a decision._

## Overview

This spec covers a Deals module for the NRGTech admin panel. It is a Kanban pipeline where agents track each buyer and seller transaction from signed agreement to closing, with deal value, commission and close date on every card. It is modelled on the Deals page in Follow Up Boss (FUB). This spec copies what works there and fixes the gaps we found.

- For: Roozbeh (CTO), to scope and build
- Users: individual Realtors, team leads and brokerage admins. The module ships in both NRG Agent (single agents) and the brokerage CRM (teams, offices). It is one codebase, and features turn on by plan and role.
- Reference: FUB Deals, Buyers and Sellers tabs (screenshots from Narges, Nov 19 2026)
- Why it matters: agents get pipeline value and expected commission at a glance, and brokerages get forecasting across agents. In NRG Agent it serves solo agents. In the brokerage CRM it rolls up across the 10 connected offices.

## Reference: Follow Up Boss Deals

Two screenshots show the FUB layout being modelled: pipeline tabs, stage columns with counts and $ totals, deal cards, and the toolbar filters.
- Buyers pipeline: Buyer Contract → Offer → Pending → Closed, with a sample deal card (price, commission, projected close date, avatars).
- Sellers pipeline: Listed → Offer → Pending → Closed.

## Pipelines and stages

Ship with two default pipelines, shown as tabs at the top of the page. Admins can add more.

| Pipeline | Default stages (left to right) | Stage colour bar |
|---|---|---|
| Buyers | Buyer Contract → Offer → Pending → Closed | orange, purple, yellow, green |
| Sellers | Listed → Offer → Pending → Closed | orange, purple, yellow, green |
| Rentals / Leases | Listing / Searching → Application → Lease Signed → Closed | same scheme |

- Each stage is a column. Its header shows the stage name, the deal count and the total deal value, e.g. "1 deal $1,400,000".
- The Closed column also shows a "Closed" total (in red in FUB). It holds deals closed in the current period only, so the board doesn't fill up over time.
- Each column has a + button that adds a deal straight into that stage.
- Empty columns show "No deals, add deal", where "add deal" is a link.
- A dashed "Add a stage" column at the far right adds a new stage inline.
- A Rentals pipeline is included because lease deals (e.g. $2,450/month) otherwise inflate sales totals and commission forecasts.

## Deal card and deal record

The card on the board shows five things. Clicking it opens the full record in a side panel or detail page.

**On the card**
1. Deal name, e.g. "388 Clearpath" or "Smith – Kanata purchase"
2. Price, in green
3. Commission, with a cash icon, e.g. $42,000
4. Projected close date. Show it in red when the date is past and the deal isn't closed. FUB doesn't do this.
5. Avatars: the client(s), a divider, then the assigned agent(s)

**Full deal record**

| Field | Type | Notes |
|---|---|---|
| Deal name | text | required |
| Pipeline / Stage | dropdowns | required |
| Property address | text + MLS # | optional link to listing |
| Price | currency (CAD) | sale price, list price or monthly rent |
| Commission | currency or % | if %, calculate from price (3% of $1.4M = $42,000) |
| Agent split / brokerage split | % | needed for net-commission reporting |
| Projected close date | date | |
| Actual close date | date | set when moved to Closed |
| Firm date / condition deadlines | dates | financing, inspection (Ontario conditional offers) |
| Contacts | links to People | buyers, sellers, lawyer, lender |
| Agents | links to Users | one or more |
| Lead source | dropdown | inherited from contact |
| Notes, tasks, documents | related lists | link to DigiSign envelopes |
| Created / updated / stage-changed timestamps | system | used for reporting |

## Board interactions

Agents move a deal forward by dragging its card into the next column. Everything else on the board supports that.
- Drag and drop between columns and to reorder within a column. Log every move in the deal's activity history with user and timestamp.
- Moving to Closed asks for the actual close date and final price and commission (pre-filled).
- Add deal: the column + button, or the "add deal" link, opens a short form (name, price, commission, close date, contact, agent) with the stage pre-set.
- Live totals: column counts and $ totals update right away on every add, move, edit or delete.
- Archive / lost: a card menu option to mark a deal Lost or Archived. The deal leaves the board but stays in reports. FUB lacks a visible "lost" outcome.
- Horizontal scroll when stages overflow the screen. Columns keep a fixed width (about 520px).
- Help link ("How Deals work") opens a short in-app explainer.

## Filters and toolbar

The top-right toolbar controls which deals the board shows. Filters are kept per user.

| Control | Options | Behaviour |
|---|---|---|
| Deal timeframe | Current deals, Closed this month / quarter / year, Archived / Lost, All | default: Current deals |
| Agent filter | Everyone, My deals, a specific agent, a team, an office (brokerage tier) | agents without admin rights see only their own deals |
| Deal Reporting | button | opens the reporting view |
| Search | deal name, address, contact | uses the global search bar |
| Pipeline settings | gear icon beside the tabs | admins only |

## Deal reporting

Reporting answers three questions: what's in the pipeline, what will close and when, and what has closed. All views filter by pipeline, agent, team, office and date range.
- Pipeline value by stage: count, total price and total commission per stage.
- Commission forecast by month: expected commission grouped by projected close date. Optionally weight it by stage probability (e.g. Offer 25%, Pending 80%), set in pipeline settings.
- Closed volume and GCI: closed deals, sales volume and gross commission per period. Show net commission after splits.
- Agent leaderboard: deals, volume and GCI per agent. Brokerage admins can compare across offices.
- Conversion and velocity: share of deals that move stage to stage, and average days spent in each stage.
- Overdue deals: past projected close date and not closed.
- Lead source ROI: closed GCI by lead source.
- Export to CSV / .xlsx.

## Admin settings (gear icon)

Admins configure pipelines without a developer. This screen sits under Admin → Deals.
- Create, rename, reorder, hide or delete pipelines. A pipeline that still has deals needs those deals moved before it can be deleted.
- For each stage: name, colour, order, win probability %, and whether it counts as "Closed".
- Default commission % per pipeline, e.g. 2.5% buyer side.
- Custom deal fields per pipeline: text, number, currency, date, dropdown.
- Required fields per stage, e.g. Firm date required before entering Pending.
- Stage automations: entering a stage can trigger a task, an email or text template, or a DigiSign envelope. Example: entering Pending creates a "Send deposit receipt" task.
- Pipeline visibility by role (agent, team lead, office admin, brokerage admin).

## Lead-source auto-outreach alert

A dismissible banner across the top of the app warns when a lead source has no automatic first contact. In FUB it reads "4 lead sources missing auto outreach — Fix now".
- Check: count lead sources (website, HAI assistant, Realtor.ca, Zillow, open-house sign-in, etc.) that have no auto-responder or action plan assigned.
- Banner: "N lead sources missing auto outreach — Fix now", with an ✕ to dismiss for 7 days.
- Fix now opens a screen listing each uncovered source next to a template / action-plan picker.
- Shown to admins and to agents who own lead sources. It disappears when N = 0.
- Leads link to deals: a deal created from a contact inherits that contact's lead source, which drives the Lead source ROI report.

## Data model (suggested)

Six tables cover the module. Every table carries brokerage_id and office_id so one database can serve multiple brokerages.

| Table | Key fields |
|---|---|
| pipelines | id, brokerage_id, name, type (buyer / seller / rental / custom), sort_order, default_commission_pct, visible_roles |
| stages | id, pipeline_id, name, colour, sort_order, win_probability, is_closed, required_fields[] |
| deals | id, pipeline_id, stage_id, name, address, mls_no, price, commission_amount, commission_pct, projected_close, actual_close, status (open / won / lost / archived), lead_source_id, office_id, custom_fields (JSON), timestamps |
| deal_contacts | deal_id, contact_id, role (buyer, seller, lawyer, lender) |
| deal_agents | deal_id, user_id, split_pct |
| deal_stage_history | deal_id, from_stage_id, to_stage_id, user_id, changed_at |

Column totals are aggregate queries on deals grouped by stage_id, using the active filters. Velocity reports read from deal_stage_history.

## Permissions

| Role | Sees | Can edit |
|---|---|---|
| Agent | own deals | own deals |
| Team lead | team's deals | team's deals |
| Office admin | all deals in office | all deals in office, pipeline settings |
| Brokerage admin | all offices | everything |

## Build phases

1. Phase 1 – MVP: Buyers, Sellers and Rentals pipelines, board with drag and drop, deal card and record, column totals, add / edit / close deal, agent filter.
2. Phase 2 – Admin and reporting: pipeline / stage settings, custom fields, Deal Reporting, CSV export, overdue flags.
3. Phase 3 – Automation and integrations: stage automations, lead-source alert banner, DigiSign and NexOne links, multi-office rollups.

## Acceptance criteria (MVP)

- [ ] An agent can create a deal in any stage and see it on the board immediately
- [ ] Dragging a card updates its stage, the column counts and $ totals, and the stage history
- [ ] Commission entered as % calculates the correct $ amount
- [ ] Moving a deal to Closed requires an actual close date
- [ ] Deals past projected close date show a red date
- [ ] The Everyone / agent filter limits the board correctly by role

## Open questions (as written by Narges)

- Should commission forecasts be weighted by stage probability, or show raw totals only?
- Do we import existing deals from FUB (CSV / API) at launch?
- Which NexOne data (listings, trades) should create or update deals automatically?
