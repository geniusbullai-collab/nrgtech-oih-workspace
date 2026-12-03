# NRG Agent — Today tab and Team view for solo, team and brokerage: audit, scope and deployment plan

_Written 2026-12-03 for Roozbeh. Mockup: `_checks/preview/nrg-agent-today-team-mockup-2026-12-03.html` (artifact https://claude.ai/artifact/4r8vm7X4YVMapHqTJ7BBHG). Status: PLAN, waiting on Roozbeh's confirmation; nothing built._

## 1. What is deployed vs. what the original plan promised

Sources: `nrg-ai/src/b0_agent_app.js` (`agTodayData` ~line 3169), `b0_agent_client.js` (`drawToday` ~line 681, `renderTeam` ~line 1810), `b0_team.js`, `b0_deals.js`, `b0_showings.js`, `a2_site.js:57-58`, `offer_2027.json`, the proposal `NRGTech-Offer-Proposal/nrg-agent-proposal.html` (weeks 17–24), fact sheet `_team/reports/2026-11-24-nrg-agent-feature-facts.md` (row 18), roadmap memory `project_nrg_agent_team_brokerage_roadmap.md`.

### Today tab (live, every plan)
| Section | State |
|---|---|
| Greeting + one-line summary ("3 to-dos today, 2 overdue, …") | live |
| Assigned to you (hand-overs) | live |
| Calendar (Outlook + Google events of the day) | live, read only |
| To-dos: Overdue / Today / Next 7 days / No date | live |
| Waiting for you (drafted replies: Send / Edit in chat / Dismiss) | live |
| WhatsApp, Texts, Inbox (archive, select, undo) | live |
| Follow up (clients quiet 10+ days) | live, listed only |
| ShowingTime feedback lines (listing-agent side, plus quiet buyer-side reminder) | live (shadow) |
| Morning brief 07:30 + evening wrap (push + chat); occasions in the brief only | live |
| Number tiles, ranked "Needs you" list, pipeline strip, Active buyers, Closing soon, Stay in touch on Today, desktop layout | **not built** |

### Team plan (site promises vs. code)
| Promise (nrgtech.ca, proposal) | State |
|---|---|
| Pro for 5 agents, invite from the app, seat cap, rename, remove | live (`/api/setup/team/*`, More → Team) |
| Client hand-over (Mine / Team on Clients, "Assigned to you" on Today) | live |
| Team library (uploads are tenant-wide) | live |
| Lead routing across the team | **not built** (every website lead lands with the owner, or with the teammate who already holds that person) |
| Team dashboard, leaderboard, agent analytics | **not built** |
| Shared team knowledge (facts, clauses) | **not built** (library only) |
| Slack/Teams alerts (proposal) | not built, out of this program |

### Brokerage plan
| Promise | State |
|---|---|
| Pro for 15 agents, invites | live (same code as Team) |
| Broker console, compliance review queue, audit log UI, office reporting, office-wide routing | **not built** (`ag_events` exists as a raw table; no UI) |
| Multi-office (Enterprise line) | not built, stays "Later" |

Both plans are "Book a demo" on nrgtech.ca since 2026-11-25 by Roozbeh's decision; they go back to Subscribe only when fully built and verified.

### Data already there to build on
`ag_clients` (kind, stage, last_contact_at, holder + assigned_by/at), `ag_approvals` (created_at → sent_at = speed to lead), `ag_events` (`lead_in`, hand-overs, sends), `ag_deals` (status draft/offer/conditional/firm/closed, completion_date, price, conditions with dates), `ag_seller_listings` + `ag_showings` (listed_at, feedback), `ag_mail` urgency now/today/this week, `ag_sms`, `ag_wa`, FUB occasions (`agOccasions`), `ag_users.role` owner/member + `ag_tenants.segment`.

## 2. What must be developed

**Shared by every plan (P1 — Today v2):** number tiles (Needs you, Schedule, New leads 7 days, Closing in 30 days); one ranked "Needs you today" list with one predicate shared by the tab badge and the pushes (texts, WhatsApp, drafted replies, urgent mail, deal deadlines ≤ 48 h, overdue to-dos, showing feedback, unopened hand-overs); schedule merging calendar events and ShowingTime showings; pipeline strip (clients by stage + deals by status); Active buyers (buyer clients: showing today / pre-approved / no touch N days / needs pre-approval); Closing soon (deals with completion_date ≤ 30 days); Stay in touch (occasions + quiet past clients → "Draft a check-in"); two-column layout from ~1,000 px. The OIH admin Today (phases B–G) is the model: same ranking idea, same tone words (Urgent / Today / When you can).

**Team (P2–P4):** Me / Team switch on Today (owner only) with a period; team tiles (unassigned leads, team speed to lead, new leads, closing); "Needs the team lead" rows (lead waiting with no reply, condition ≤ 48 h anywhere in the team, listing 30+ days without a price review, hand-over not opened); agent performance (new leads, not contacted, speed to lead, appointments, under contract) as cards on the phone and a table on desktop; team schedule; team facts and clauses the assistant uses in every member's drafts; lead routing rules (source, language, round robin, named agent, listing agent) + 15-minute no-reply reassign on the 5-minute cron + routing log; goals and GCI (numeric gross-side commission + split per deal, yearly goal per agent/team, hide amounts), leaderboard, weekly Monday team brief, CSV export.

**Brokerage (P5):** roles broker / team lead / agent and teams inside one tenant; Office switch; compliance review queue from the deal record + the forms checklist (FINTRAC ID record, deposit receipt, condition waivers), approve/request one-tap; approvals (commission splits); audit log page from `ag_events` (sign-ins, sends, hand-overs, exports, e-sign); teams at a glance + office report + export; office-wide routing by team.

## 3. Phases (one deploy each, in this order)
| Phase | Ships | Plans | Days |
|---|---|---|---|
| P1 Today v2 | tiles, ranked Needs-you, schedule merge, pipeline, Active buyers, Closing soon, Stay in touch, wide layout; journey step updated | all | 5–7 |
| P2 Team Today + Team view | Me/Team switch + period, team tiles, Needs-the-lead, agent performance, team schedule, team facts, desktop Team page | Team, Brokerage | 5–7 |
| P3 Lead routing | rules table, language field + detection, round robin, 15-min reassign + alert, routing log, Assign/Reassign | Team, Brokerage | 4–6 |
| P4 Goals, GCI, leaderboard | numeric commission + split, goals, GCI tiles (solo too), leaderboard, weekly team brief, CSV export | all | 4–6 |
| → Team verified | nrgtech.ca Team: Book a demo → Subscribe; "Planned:" lines to present tense; fact sheet + Narges guide updated | | 0.5 |
| P5 Brokerage console | roles + teams, Office switch, review queue, approvals, audit log, office report, office routing | Brokerage | 9–12 |
| → Brokerage verified | Brokerage: Book a demo → Subscribe | | 0.5 |

Total 27–38 developer-days. P5 starts after forms 2A is live (it supplies the document checklist). Multi-office stays Later.

### Recipe per phase (same every time)
1. Build on a copy: module edits in `nrg-ai/src/b0_*.js` (new `b0_today.js` for P1 so `b0_agent_app.js` stops growing), applied to `worker.js` only for the deploy window via a patch script `nrg-ai/scripts/patch_today_team_pN.py`; `module_drift.py` before cutting.
2. Offline checks: ESLint, `lint_routes.py`, local harness on `:8791`, a new journey step per phase.
3. Preview to Roozbeh: phone (390 px) and desktop screenshots from the local harness; he approves the screen, one phase at a time.
4. Deploy through `nrg-ai/scripts/deploy_worker.sh` on his go (lint + journey + auto-rollback); never an ad-hoc upload. The lock rules in `status_cross_project.md` apply when another chat holds the OIH or NRG window.
5. Live check at 390 px signed in (Roozbeh or Narges), status note + memory, commit + push.

## 4. Decisions for Roozbeh (recommendation first)
1. Team view = Me / Team switch on Today + the expanded More → Team page (not a fifth tab). **Rec: yes.**
2. Speed to lead counts only replies sent from NRG Agent; calls/texts from a personal phone are invisible, stated on the tile. **Rec: accept.**
3. Routing defaults for Team tenants with 2+ members: round robin among members on today, 15-min no-reply reassign, alert to the lead; owner can switch routing off. **Rec: on by default.**
4. Commission (gross side) + split per deal, goals per agent/team, amounts hidden by default, in NRG Agent in P4 (mirrors OIH phases L and N). **Rec: yes.**
5. Brokerage roles: add "team lead" and teams inside one tenant in P5 only; Team plan keeps owner = lead. **Rec: yes.**

## 5. Not in this program (named so it is not rebuilt by accident)
Slack/Teams alerts; multi-office; email open tracking (impossible, no tracking); automatic nudge drafting for quiet clients (separate item); Deals pipeline board (R2, after forms 2A/2B); WhatsApp templates; Gmail inbox.
