---
name: project-oih-chat-split-hai-algorithms
description: "2026-09-03 the user split OIH work into separate chats in the \"OIH\" sidebar group; the \"HAI\" chat is for HAI and the algorithms behind the tools (Home Evaluation, property search). Records the \"Home Evaluation Algorithm\" artifact, the 8 accuracy findings read from the live source, and that worker.js now exists locally in the project folder (fetched by the user with their own token)."
metadata: 
  node_type: memory
  type: project
  originSessionId: 5a6789c8-481d-40e7-9820-bec7a6703347
  modified: 2026-09-03T13:17:55.146Z
---

**SUPERSEDED 2026-10-29:** the OIH group now has one merged chat + NAIGES — see [[project-oih-chat-group-layout]]. The algorithm findings below remain valid history.

**Chat split (2026-09-03):** the user moved OIH work into separate chats under the "OIH" sidebar group. The chat titled **"HAI"** is for HAI and the algorithms behind the tools (Home Evaluation, property search). The chat titled **"Genral"** is the original catch-all. All chats share this project folder and this memory directory.

**Why:** the user wants focused threads without losing shared history. The user also said they are "not good at this stuff" — give terminal instructions one command at a time, with plain-language checks.

**How to apply:** in the HAI chat, keep to algorithm/accuracy work on Home Evaluation and search; write findings here so the other chats see them. See [[project-home-evaluation-accuracy]], [[project-cma-report]], [[project-ai-search-setup]].

**Worker source is now LOCAL (2026-09-03):** `/Users/roozbeh/NRGTech Website-Code-Claude/worker.js` (32,350 lines, extracted from `oih-ai-search.multipart` in the same folder, downloaded by the user via curl with a fresh Workers-Scripts-Read token). This is a snapshot of the 2026-09-02 deploy — re-fetch before editing if another chat may have deployed since. The auto-mode classifier blocks any Bash command that reads a stored Cloudflare token, so the user must run the curl themselves; the exact command is in the HAI chat transcript. The user pasted the token `cfut_czF7…` in chat and was told to delete it afterward.

**Deliverable: artifact "Home Evaluation Algorithm"** (https://claude.ai/code/artifact/49e5484f-dc91-46ab-a6f5-9335d8c97007), verified line-by-line against the source. Key verified figures: score = 10×bed gap + 8×bath gap (+6 subtype, +≤10 sqft, +≤6 year, all inert) −50 same building; tiers 0/1/2/3/4 with thresholds <5, <5 (needs area), <3; Tier 1 band N..N+1 beds, M..M+1 baths; Tier 2 N−1..N+2 beds, NO bath filter; sold windows 6/12/24 months (30-day months) by contractDate, MIN 3, 24-month set used even if 1–2, else all (monthsBack still says 24); past-sale q= search limit 10, exact unit match, closeDate for age, ≤18 months enters clamp; clamp 0.88/1.12 with snap branch; model claude-sonnet-5, max_tokens 2200; CMA PDF KV TTL 1 YEAR (not 30 days); fresh-signup 15 min; KV pending 48 h.

**8 accuracy findings from the source (not in earlier notes) — candidates for next work, none yet acted on:**
1. Google locality (3rd-from-last Places term) is usually "Ottawa" → treated as NO area filter → central-city subjects get county-wide comps from Tier 1; only former municipalities (Kanata/Orleans/Stittsville/Barrhaven/Manotick) get any neighbourhood anchoring. Nepean matches nothing.
2. Home Evaluation never uses the `near`/radius search even though lat/lng exist on every listing.
3. Sub-type mismatch penalty (+6) is dead: both callers pass subjectSubType=null.
4. Tier 2 drops the bath filter entirely.
5. fetchSubjectPastSale reads only 10 results → large buildings can hide the subject's own sale.
6. monthsBack reports 24 even when falling through to undated/all data.
7. Type/subtype filters apply to the Tier 0 same-building query → wrong property-type pick empties it.
8. CMA "Avg. List Price" averages asking prices across active AND sold comps (display only).

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
