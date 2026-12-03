---
name: project-nrg-agent-accuracy-fixes
description: "Narges feedback B1–B6 (chat 1): CMA subject lookup + deterministic comps, sold counts by sale date, document facts, no raw-JSON card, /api/leads/documents bridge, safe auto-attach; LIVE 2026-11-24 23:38Z; 4 QA follow-ups LIVE 2026-11-25 00:38Z; awaits Narges re-try"
metadata:
  node_type: memory
  type: project
  originSessionId: 32b25934-e3ae-48df-8d9f-9b514905e09d
  modified: 2026-11-24T23:47:31.758Z
---

**LIVE 2026-11-24, build 2026-11-24T23:38:44Z** (deploy_worker.sh 43/43 twice, accuracy journey step ran for real). Chat 1 of [[project-narges-feedback-2026-11-23]]. Brief + dispatch: `_team/briefs/2026-11-23-narges-feedback/01-accuracy*.md`; patches + isolate/build scripts `chat1-build/`; spec + evals `nrg-ai/evals/accuracy-2026-11-23/` (SPEC.md, probes before/after); QA evidence `_team/reports/2026-11-23-accuracy-qa/`.

**What changed (b0_agent_app.js MLS/tool blocks, b0_docs.js, one renderCard line):**
- B1 CMA: finds the subject in the feed by street (`agFeedLookup`, any status incl. past leases; geocode fallback), ranks Closed comps deterministically: same street (24 months) → 1/2/4 km rings → district → area, then beds/baths diff, newest, MLS®; sqft never ranked (feed fills 0%). Model's `area` is a hint only. 251 Tofino = X13858066 (lease record), Kanata - Bridlewood, 250 Tofino Private first, identical runs.
- B2: `search_listings` status active/sold/pending with window/count/truncated/note; reply never says "no sales". **Feed facts:** `sales.contractDate` = LISTING contract date (useless); `closeDate` is the future closing; sale date = earlier of closeDate and modified. Only 2 Pending rows ever (Dec 2025): agent says conditional sales aren't reliably in the feed, points to Market Watch. Live 24 h sold Ottawa = 25 vs OREB ~28.
- B3: listings shown in chat + mls_numbers/addresses lookups go to the writer as `facts.listings`; `[confirm]` only for facts absent from the feed.
- B4: no server error existed; the "error" was the raw JSON card from a pre-11-11 client held in memory (installed app never reloads: chat 2's B9). Fallback card now "Close the app and open it again."
- B5: `GET /api/leads/documents` + `/<id>/file`, Bearer website lead key, tenant-scoped, spec `nrg-ai/DOCUMENTS-BRIDGE.md`; chat 4 builds the OIH admin view. Roozbeh never answered option 1 vs 2; built for 1.
- B6: auto-attach ONLY a pasted app link or a document made the same turn when the draft says attach/CMA/report/PDF (QA caught a version that attached a seller CMA to a buyer agent's reply). Bill Mayer's link-only email did NOT come from NRG Agent (OIH admin path, chat 4).

**Follow-ups LIVE 2026-11-25, build 2026-11-25T00:38:39Z** (43/43): empty pending search shows no card, sold card shows sold price (list_price kept), any Closed/Leased row is a lease, no vacant land in unknown-type CMAs; chat 2's b0_team migration hunk rode along. Live probe: sold 24 h Ottawa 27, 7 days 169, 0 leases. Local test server flake fixed (fixture now rebuilt when the UTC date changes). **Open:** Narges's re-try (wording sent to Rome); B5 option 1 vs 2 in Roozbeh's queue (option 1 stands); chat 4 builds the admin view; Bill Mayer link-only email is OIH admin side (chat 4).

**Lessons:** a journey step for unshipped code must skip when its route is missing (it rolled back another chat's deploy); the deploy lock is for the deploy window only; build "live + my hunks" isolated when several chats share nrg-ai/src.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRG Agent._
