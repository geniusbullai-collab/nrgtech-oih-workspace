---
name: project-oih-chat-group-layout
description: "OIH sidebar group since 2026-10-29 = ONE chat for everything Ottawa Ideal Homes ('Merge OIH group chats', local_f2e6a7b8…) + 'NAIGES' (AI video replica). Genral/HAI/Backend/360 marketing + its IBP side sessions were merged and archived; full transcripts, 15 digests and HANDOVER.md in _claude-backup/chat-merges/2026-10-29-oih/"
metadata:
  type: project
---

**Layout since 2026-10-29 (user instruction):** the sidebar group **OIH** holds exactly two chats:
- **Merge OIH group chats** (session `local_f2e6a7b8-0b01-495e-a63c-eddef0986855`) — everything Ottawa Ideal Homes: the public site and Worker, HAI/Home Evaluation/search algorithms, admin panel/CRM/integrations, client portal, marketing (Ideal Buyer Program, print kit, brand photos/videos, emails), listings.
- **NAIGES** (session `local_d8fdecfc-fcae-4875-9961-d066442d2344`) — the AI video replica / Video Studio project only — see [[project-naiges-ai-replica]].

**Merged + archived on 2026-10-29:** Genral (`local_45a62ecc…`, 2026-08-04 → 2026-10-19, the original catch-all; a fork of a since-deleted parent whose history it contains), HAI (`local_f3a7bf59…`, 2026-09-03 → 2026-10-29, algorithms + the Oct-2026 CRM features), Backend (`local_ce40b28e…`, 2026-09-03 → 2026-10-01), 360 marketing (`local_11f3771a…`, 2026-10-15/16) and its side sessions IBP Landing Page (`local_d8c2e4c2…`), IBP Terms (`local_73a5e530…`), IBP Pdf (`local_fbeb7c74…`).

**Where their content lives:** `/Users/roozbeh/NRGTech Website-Code-Claude/_claude-backup/chat-merges/2026-10-29-oih/` — `HANDOVER.md` (state of every OIH piece + consolidated open items + standing rules + reference facts), `readable/*.md` (every user/assistant message of all seven chats, secrets redacted), `digests/*.md` (15 chunk digests: Genral ×10, HAI ×3, Backend, 360+IBP), `raw/` (redacted JSONL bundle, split 90 MB parts + sha256). Read `HANDOVER.md` first when a question is about something the old chats did; the originals stay in `~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/<transcript id>.jsonl` while the sessions exist.

**Why:** the user wants one focused OIH chat plus NAIGES instead of seven overlapping threads; memory is shared per folder so nothing was lost, but the handover captures the unfinished tasks and never-answered questions the chats ended on ([[project-oih-open-items]]).
**How to apply:** keep all non-NAIGES OIH work in the merged chat; follow [[feedback-oih-working-rules]]. Sibling layout for NRGTech: [[project-nrgtech-chat-group-layout]]. OIH's Worker source is `worker.js` in the project root (not `nrg-ai/src/worker.js`).

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
