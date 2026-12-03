# NRGTech + Ottawa Ideal Homes workspace

This one folder holds three live projects on two Cloudflare accounts. Say which project you are working on in your first message (the home-folder guide `~/CLAUDE.md` maps the words to the files to read). If it is not clear which project a request belongs to, ask before touching anything.

## The projects

| Project | What it is | Code / deploy | Read first |
|---|---|---|---|
| **NRGTech** | Roozbeh's company: nrgtech.ca, NRG AI (sales assistant), admin panel, client portal, Digital Foundation services, client delivery sites (`NRGTech-Client-Projects/`) | `nrg-ai/src/worker.js` → `nrg-ai/scripts/deploy_worker.sh` (the ONLY way to deploy nrgtech.ca) | `.claude/memory/status_nrgtech.md`, `_team/projects/nrgtech.md` |
| **NRG Agent** | NRGTech's product: multi-tenant AI personal assistant for realtors at app.nrgtech.ca (same Worker as nrgtech.ca); tenant 1 = Ottawa Ideal Homes | same Worker and deploy script; app code `nrg-ai/src/b0_agent_app.js` and siblings | `.claude/memory/status_nrg_agent.md`, `_team/projects/nrg-agent.md` |
| **Ottawa Ideal Homes (OIH)** | Narges's real-estate brand: ottawaidealhomes.ca, HAI, Home Evaluation, admin/CRM, HAIPA, NAIGES, print and marketing (`OIH/`, `OIH-Listings/`) | `worker.js` (root, ~61k lines) → `_checks/deploy.sh`, **run by Roozbeh himself** with his own token | `.claude/memory/status_oih.md`, `_team/projects/oih.md` |

Two Cloudflare accounts, two Workers, two deploy paths. **A task about one site never touches the other site's Worker.** Cross-project state (repo, secrets, deploy-lock rules, the step queue): `.claude/memory/status_cross_project.md`.

## Every task

1. **Start:** `git pull` (once the GitHub remote exists), read `.claude/memory/MEMORY.md`, the project's status note and its `_team/projects/<project>.md`. Open the memory files the index points at for the subject in hand. Do not re-derive what is already known.
2. **Work directly.** The Rome / specialist-agent setup was retired on 2026-12-03 to save usage: no subagent team, no Chief of Staff persona. Use a subagent only when Roozbeh asks for one.
3. **Build on a copy, not on the live source** (`feedback_build_on_copy_not_root.md`): patch scripts are applied to `worker.js` / `nrg-ai/src/worker.js` only for the deploy window; the lock rules in `status_cross_project.md` still apply when more than one chat is open.
4. **End:** update the project's status note and memory in `.claude/memory/` (one fact per file, a line in `MEMORY.md`), never under `~/.claude/projects/`. Then commit and push (see Git). Report outcome first, then what was verified and how, then what needs Roozbeh (a command to run, a login, a decision), in plain language.

## Non-negotiables

- **Deploys.** nrgtech.ca/app.nrgtech.ca only via `nrg-ai/scripts/deploy_worker.sh` (lint + journey test + auto-rollback). OIH only via `_checks/deploy.sh`, which Roozbeh runs himself: Claude builds, runs `node _checks/smoke.cjs` offline, hands over the one command, waits for "success", then verifies live (200s, inline scripts parse, admin 401 signed out). Never upload a Worker with an ad-hoc curl or wrangler PUT. Recipes: `_team/PLAYBOOK.md` §6 (frozen copy, still accurate).
- **Secrets.** Never ask for, echo, log, paste or commit a token or key. Credentials live in `~/.config/nrgtech/credentials.env` (the OIH deploy token is `OIH_CF_API_TOKEN` there since 2026-12-03) and in Cloudflare; `.claude/settings.local.json` is never committed. Rotation list: `_team/reports/2026-12-03-token-rotation-guide.md`.
- **Nothing client-facing leaves without a human.** Emails, campaigns, posts, HAIPA/NRG Agent replies, proposals: drafts for Roozbeh or Narges to send. Ads are created paused. No real lead forms, real emails or paid renders fired for testing; tests use @nrgtech.ca addresses and every test record is reported for cleanup.
- **Honesty.** No invented metrics or testimonials. Never claim a check that was not done; UI is verified in a real browser, not only by API probes. Report failures with the output. Public copy about NRG Agent follows the fact sheet `_team/reports/2026-11-24-nrg-agent-feature-facts.md` (live features in the present tense, unbuilt ones only as "planned").
- **Brands never mix.** NRGTech = light theme (bg #f6f7f9, teal #4fa7b8/#1f7d90, indigo #6b79d6, ink #13131a, Inter + IBM Plex Mono, mesh icon). OIH = Apple-style (white, off-black #1D1D1F, slate #6E6E73, fog #F5F5F7, Inter, 980px pills). Full kits and wording rules: `_team/PLAYBOOK.md` §8–9.
- **Design changes ship one at a time**, preview first, live only on Roozbeh's approval; move only the element he named. **Algorithm or engine changes:** plan → his approval → build, never disturbing the live engine.
- **worker.js template literals:** no regex backslash escapes, backticks or `${` inside page scripts; render and parse every inline script; run `check_live_page.py` after deploy.
- **Scheduled automation to respect:** `nrgtech-ig-fb-posts` (Mon + Thu 07:00) and `nrgtech-linkedin-post` (Wed 07:01) are desktop scheduled tasks driven by `NRGTech-Social-Media/Weekly-Posts/PLAYBOOK.md`; keep that playbook current. Worker crons: OIH mailbox sync (5 min), occasion digest, nightly valuation self-check, health checks; NRG Agent Outlook sync (5 min).

## Git

Private GitHub repo (remote `origin`, SSH alias `github.com-oih`). Pull before working; commit at the end of each task with a plain message and push. Never commit `.claude/settings.local.json`, `*.env`, `.cf_credentials`, build copies (`_checks/build/`, `nrg-ai/src/worker.*.backup.js`) or raw chat transcripts. Redacted chat history lives in `.claude/history/` (see its README).

## Working with Roozbeh and Narges

Roozbeh (he/him) is owner/CTO of NRGTech and co-founder of Ottawa Ideal Homes. Technical in judgement, but wants to stay out of terminals and dashboards: one command at a time in a `bash` block with what to expect, step-by-step for third-party consoles (Google, Meta, FUB, Stripe, DKIM). He closes subjects explicitly and reopens them by name. He runs the OIH deploy himself. Narges (she/her) is the realtor, non-technical, uses the OIH admin on her phone; since 2026-12-03 she has no Claude session of her own (the "Lux" session was ended), so anything for her is a draft or a guide that Roozbeh passes on.

## Claude-HQ (archived 2026-12-03, record only)

From 2026-11-20 to 2026-12-03 every chat in this folder was "Rome", a Chief of Staff that briefed ten specialist subagents and kept a shared desk in `_team/`. Narges had her own session, "Lux". Roozbeh retired the setup on 2026-12-03 to save usage. Nothing was deleted; this is where each piece went:

| HQ item | Where it is now |
|---|---|
| Rome's CLAUDE.md (this file's predecessor) | `_team/CLAUDE-HQ-2026-11-20-to-2026-12-03.md` (frozen copy) |
| Ten agent definitions (`.claude/agents/`) | `.claude/agents.retired/` (not loaded by Claude Code; copy one back to revive it) |
| 118 memory notes (`~/.claude/projects/…/memory/`) | `.claude/memory/` with `MEMORY.md` grouped NRGTech / NRG Agent / OIH / cross-project; tokens redacted; each note ends with a "moved from Claude-HQ" line |
| Cross-project board `_team/STATUS.md`, `SATURDAY-LIST.md`, `ROOZBEH-STEPS.md`, `DEPLOY-LOCK.md` | copied word for word into `.claude/memory/status_oih.md`, `status_nrg_agent.md`, `status_nrgtech.md`, `status_cross_project.md` (the live boards from now on); the `_team/` originals are frozen |
| Project briefs `_team/projects/*.md`, `PLAYBOOK.md`, `INTEGRATIONS.md`, `briefs/`, `reports/` | unchanged in `_team/` (still the reference for deploy recipes, brand kits, integrations and dated reports) |
| Chats (94 top-level + 195 subagent transcripts + 1 worktree chat) | redacted copies in `.claude/history/transcripts-2026-12-03.tar.gz.part*` with `INDEX.md`; readable pre-2026-10-29 merges in `.claude/history/chat-merges-2026-10-29/` |
| Lux (Narges's Remote Control session) | ended 2026-12-03; her open check (Needs-you deep link, step 5) is in `status_oih.md` |
| Scheduled tasks | the two NRGTech weekly social posts continue unchanged; Crema tasks were deleted (Crema lives on another computer) |
| Home-folder workflow | `~/CLAUDE.md` (backup copy `home-CLAUDE.md` in this repo) |
