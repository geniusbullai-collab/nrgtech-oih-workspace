# _team — the agent team's shared desk

Roozbeh talks to **Rome** (Chief of Staff; defined in `/CLAUDE.md`). Rome briefs the specialists defined in `/.claude/agents/` and brings back the outcome. This folder is where the team keeps shared state so nothing depends on one chat's memory.

| File | Purpose | Who writes |
|---|---|---|
| `PLAYBOOK.md` | How the team works: brief format, report format, hand-offs, brand kits, standing rules | Rome (rarely changes) |
| `STATUS.md` | The cross-project board: what is in flight, waiting on whom, next up | Rome, at the end of every working session |
| `projects/nrgtech.md`, `projects/nrg-agent.md`, `projects/oih.md` | One-page brief per project: what it is, where the code is, how it deploys, open items, gotchas | Rome and specialists, at milestones |
| `briefs/` | Longer briefs Rome hands to specialists when a chat message is not enough (dated, one file per brief) | Rome |
| `reports/` | Specialist reports worth keeping (audits, research briefs, post-mortems), dated | specialists |
| `INTEGRATIONS.md` | Which connectors and accounts the team can reach, how, and what is still to connect | Rome / Ops |

Deep history lives in Claude's memory (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`, indexed by `MEMORY.md`) and in `_claude-backup/chat-merges/*/` (full transcripts, digests and HANDOVER files of the pre-2026-11-20 chats).

> **FROZEN 2026-12-03.** Rome and the specialist team were retired. `PLAYBOOK.md` (deploy recipes, brand kits, wording rules), `projects/*.md`, `INTEGRATIONS.md`, `briefs/` and `reports/` remain the reference; the live status boards moved to `.claude/memory/status_*.md`. See `CLAUDE.md` §Claude-HQ.
