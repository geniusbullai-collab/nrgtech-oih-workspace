---
name: project-nrg-agent-seller-automations
description: 2026-11-24 NRG Agent seller automations (ShowingTime feedback note + Monday seller report); plan APPROVED by Roozbeh 2026-11-24, offline build started; hooks + deploy wait on chat 1
metadata:
  node_type: memory
  type: project
  originSessionId: 8be6abe4-22de-47d1-a808-26c599cfbdd2
  modified: 2026-11-24T12:16:17.832Z
---

Task chat 3 of Narges's 2026-11-23 feedback. Plan: `_team/reports/2026-11-24-seller-automations-plan.md` (specialist reports `_team/reports/2026-11-23-seller-automations-{research,ai,ux,content,tech}.md`). Phase A done 2026-11-24; build (~6.5 days, new module `b0_showings.js` listed in patch_b0_agent.py) waits on Roozbeh's approval; F2 sales data waits on chat 1's sold-search fix.

Roozbeh's decisions (2026-11-24): English only v1; seller report shows showing agent name AND brokerage; weekly draft Monday 07:00 Ottawa, per-seller changeable; one 48 h reminder draft if no feedback/reply; no ShowingTime samples yet.

Key facts:
- ShowingTime has no public API/webhook; emails say never forward them (login links, seller phones) → read in place via Graph, store extracted fields only; agent email may be hidden by per-listing sharing; times have no zone.
- ShowingTime already sends its own feedback request + up to 9 follow-ups → our F1 is a short personal note, skipped once feedback arrives.
- `ag_approvals.kind` is the CHANNEL: anything not 'email' is sent as SMS by agApprovalSend; purpose goes elsewhere.
- agFeedSearch's sold `days` filter uses the listing date, not the close date (likely cause of Narges's B2 zero sales; chat 1).
- Cron model calls are not capped by the US$2/day chat cap; AG_PRICES has Sonnet 5.5 cache read 0.1 vs listed 0.2.

**Why:** Narges asked for both features; Roozbeh wants a plan before algorithm changes.
**How to apply:** build only after approval in chat 3; drafts-only, autopilot code-locked off; listing = existing Sell deal (read-only on ag_deals). Related: [[project_nrgtech_offer_2027]], [[project_nrg_agent_documents]], [[project_oih_ottawa_guide]], [[project_nrg_agent_forms_esign]].

2026-11-25: offline build FINAL — `nrg-ai/src/b0_showings.js` (~1,900 lines), harness `scripts/test_showings_local.mjs` 190/190, 16 hooks in `scripts/showings_hooks.md`, eval runner `nrg-ai/evals/seller-automations-2026-11-24/` (live run needs ANTHROPIC_API_KEY in credentials.env). QA signed off for deploy with shadow mode on. Key rules learned: subject listing refreshed ONLY by exact MLS® match; never print conditional/pending counts (feed lacks them); replies are feedback only when default-deny checks pass; ShowingTime samples need .eml files (no local Graph read credential). Waiting on Rome's deploy slot.

2026-11-25 LIVE: build 2026-11-25T00:56:02Z via deploy_worker.sh (journey 44/44, bindings 25/25), 16 hooks applied (H14 skipped), shadow mode ON for every tenant (ag_showing_tenants empty), AG_SHOW_AUTO_ALLOWED=false. Gotcha: a release that doesn't re-run patch_b0_agent.py keeps the old AG_BUILD stamp, so a build id alone doesn't say who deployed; prove with a module-only route (e.g. GET /api/showings/unsubscribe returns the confirm page). Open: API key for live eval, .eml samples, when to turn shadow off, chat 2 Undo button + screens.

2026-11-25 PENDING (do not deploy from working tree): `nrg-ai/src/b0_showings.js` working tree differs from live by the eval prompt fixes (+9/−4: MLS®/appointment-number guidance in the parse prompt, labelled F2 facts + offer line; harness 195/195; live spend so far US$0.040). **Why:** Rome/Roozbeh chose one deploy window that bundles these with parser tuning on real ShowingTime samples. **How to apply:** other chats build from live (module_drift --keep-live); only chat 3 ships this module, in its next window via Rome. Shadow stays ON until a few real ShowingTime emails are reviewed via `zsh nrg-ai/scripts/showings_shadow_log.sh`. Samples route: Narges saves old ShowingTime emails as .eml in OneDrive "ShowingTime-samples"; Roozbeh downloads the zip to the Mac; chat 3 redacts into fixtures and deletes raw (no in-app OneDrive route).

2026-11-25 real samples: 2 FEEDBACK RECEIVED emails redacted to `nrg-ai/scripts/fixtures/showingtime/real/` (raw deleted). Real format: sender callcenter@showingtime.com (SendGrid), subject `FEEDBACK RECEIVED | <street>, <city>, ON <postal>`, `ID# X########`, 5 numbered questions, "Buyer's Agent Details" with mailto, ref label `LA FB REC <9 digits>`, "Publish to Seller" button (ShowingTime holds feedback until the agent publishes). KEY RISK: the samples were addressed to Narges's brokerage mailbox via Google, not the Outlook NRG Agent reads; ShowingTime's notification address may need changing in her profile. Still need confirmed/rescheduled/cancelled samples before shadow comes off. Working tree = tuned build (harness 207/207), not deployed.

2026-11-29 Roozbeh decisions (in chat 3): (1) ShowingTime → narges@ottawaidealhomes.ca confirmed; (2) YES quote unpublished feedback, labelled; (3) Narges's "samples" were her spec `_team/reports/2026-11-27-narges-showingtime-spec.md`, 0 real ShowingTime emails in 10 days; (4) YES automatic sending of the 2 h feedback note per listing, ONLY after a real confirmed ShowingTime email is checked (gate: shadow off + owner validation flag + listing set to auto + all guards); weekly reports stay drafts, hard-locked. This is an explicit owner exception to the drafts-only rule for this one message type. Chat 3 building offline; one bundled deploy window via Rome.

2026-11-30 LIVE: combined bundle build 2026-11-30T14:30:32Z (Rome, journey 47/47) carries the tuned seller automations, gated per-listing auto-send (still off: shadow ON, no owner validation), cma_revise + comp links, docs bridge ?all=1, market/archive. Chat 3 verified live (modules verbatim, flags, shadow log 0 emails). Working tree = live now. Next: wait for a real confirmed ShowingTime email in narges@ via Graph, review it, then Roozbeh decides validation + shadow off. Decision list (one by one with Roozbeh): `_team/reports/2026-11-29-nrg-agent-pending-decisions.md`; items 1–10 decided, 11 (lawyer then broker letter) asked.

2026-12-01: SimplyRETS fixed the PropTx Active Under Contract mapping. Conditional sales = ActiveUnderContract + statusText Sold Conditional / Escape / Leased Conditional (37/24 h, 169/7 d live, no closePrice). Release `nrg-ai/releases/2026-12-01-market-conditional/` (market table Sold conditional row, list price only) QA signed, awaiting deploy. Shadow log: 1 ShowingTime email ("New Message", event other), still no CONFIRMED one. b0_showings keeps its no-conditional-wording rule (separate decision if wanted).

2026-12-01: SimplyRETS (Cody) fixed the PropTx ActiveUnderContract mapping and refreshed the feed: conditional sales now arrive as status ActiveUnderContract with mls.statusText "Sold Conditional" / "Sold Conditional Escape" / "Leased Conditional", no close price; sync every 30 min or faster. NRG Agent market table now has a "Sold conditional" row (LIVE build 2026-12-01T13:48:13Z). The old rule "never print conditional counts (feed lacks them)" is RETIRED; still never show an agreed price. OIH gap: Home Evaluation subject history omits ActiveUnderContract (next OIH bundle).

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRG Agent._
