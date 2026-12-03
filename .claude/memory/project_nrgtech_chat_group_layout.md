---
name: project-nrgtech-chat-group-layout
description: "NRGTech sidebar group since 2026-10-29 = ONE chat for everything NRGTech ('NRGTech chat consolidation', local_527e1970…) + 'Projects Deploy' (client delivery). General/NRG AI/Website/Meetings & Comms/Social Media + the HAI fork were merged and archived; full transcripts + handover in _claude-backup/chat-merges/2026-10-29-nrgtech/"
metadata:
  type: project
---

**Layout since 2026-10-29 (user instruction):** the sidebar group **NRGTech** holds exactly two chats:
- **NRGTech chat consolidation** (session `local_527e1970-0d83-431f-9778-2240ebafcb86`) — everything NRGTech: nrgtech.ca site/packages/pricing, NRG AI sales assistant, NRG Agent app (app.nrgtech.ca), offer/pricing, social media, outreach emails, print, pitch deck, admin panel.
- **Projects Deploy** (session `local_19a96357-5d4f-4d9c-9d1c-7208e35e7fb1`) — the projects NRGTech delivers for clients (Pouya, Sonya, Mike, Shamil …) — see [[project-client-delivery]].

**Merged + archived on 2026-10-29:** General (`local_5fbf881a…`, the original 2026-07-30 → 2026-10-28 main chat), its fork "Fix HAI's wrong mortgage-insurance and land-transfer-tax answers" (`local_457f5a8c…`, worktree `elastic-saha-459f4f`, branch `claude/elastic-saha-459f4f` — no commits, droppable), NRG AI (`local_fe788bdd…`, 2026-09-03 → 2026-10-29), Website (`local_92caffac…`, 2026-10-28), Meetings & Comms (`local_2c0fd639…`, 2026-10-28), Social Media (`local_ddeb54c1…`, 2026-09-21 → 2026-10-22).

**Where their content lives:** `/Users/roozbeh/NRGTech Website-Code-Claude/_claude-backup/chat-merges/2026-10-29-nrgtech/` — `HANDOVER.md` (state of every NRGTech piece + consolidated open items + standing rules + reference facts), `readable/*.md` (every user/assistant message, secrets redacted), `digests/*.md` (12 detailed chunk digests), `raw/` (redacted JSONL bundle). Read `HANDOVER.md` first when a question is about something the old chats did.

**Why:** the user wants one focused chat per concern instead of six overlapping threads; memory is per folder so nothing was lost, but the handover captures the unfinished tasks the chats ended on.
**How to apply:** keep NRGTech work in the consolidation chat; client-delivery work in Projects Deploy. Any chat must be opened with this folder selected (a "No folder" chat has EMPTY memory — move it with `change_directory`). OIH memories share this folder's memory dir.

**Site code location (still true):** nrgtech.ca = Cloudflare Worker `nrgtech-site`, local source `nrg-ai/src/worker.js`, deploy only via `nrg-ai/scripts/deploy_worker.sh` ([[feedback-nrgtech-deploy-gate]]). Do not confuse with OIH's `worker.js` in the project root.

**2026-11-03 update:** a third chat, **"NRG Agent deployment"**, takes over Phase 1 of the NRG Agent app (OIH as first tenant) from 2026-11-04; its brief is `nrg-ai/NRG-AGENT-PHASE1-HANDOVER.md`. The consolidation chat finishes the owner setup tasks (Twilio, Meta) and is then archived. Projects Deploy unchanged.

- 2026-11-09: the consolidation chat's last open thread (owner setup tasks: Twilio + Meta) closed — Twilio +1 (343) 459-4450 done 2026-11-04, Meta business verified 2026-11-09. Chat ready to archive per the owner's 2026-11-03 instruction. NRG Agent build continues in "NRG Agent deployment"; OIH ops in the OIH onboarding chat.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRGTech._
