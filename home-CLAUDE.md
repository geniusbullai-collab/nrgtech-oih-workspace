# Roozbeh's Claude workspace (home folder)

Every chat opens here, in `/Users/roozbeh`. Roozbeh names the project in his first message. Find it in the table, read that project's files first, then work inside that project's folder. If the project is not clear from his words, ask which project before doing anything else.

## Projects

| Words Roozbeh uses | Project folder | Read first (in this order) |
|---|---|---|
| NRGTech, nrgtech.ca, NRG AI, NRGTech admin, Digital Foundation, pricing, Stripe, client sites, Pouya, Sonya, Mike Assad, Shamil, Andrade, Tulip Team, social posts, Google Ads (NRGTech), pitch deck, trade show | `~/NRGTech Website-Code-Claude` | `CLAUDE.md`, `.claude/memory/MEMORY.md`, `.claude/memory/status_nrgtech.md`, `_team/projects/nrgtech.md` |
| NRG Agent, app.nrgtech.ca, the agent app, tenant, Outlook sync, ShowingTime, seller automations, WhatsApp, deals, forms, e-sign, Team plan, Brokerage plan | `~/NRGTech Website-Code-Claude` (same folder) | `CLAUDE.md`, `.claude/memory/MEMORY.md`, `.claude/memory/status_nrg_agent.md`, `_team/projects/nrg-agent.md` |
| OIH, Ottawa Ideal Homes, ottawaidealhomes.ca, Narges, HAI, HAIPA, Home Evaluation, OIH admin, inbox, contacts, Ideal Buyer Program, Ottawa Guide, NAIGES, Video Studio, listings, print kit | `~/NRGTech Website-Code-Claude` (same folder) | `CLAUDE.md`, `.claude/memory/MEMORY.md`, `.claude/memory/status_oih.md`, `_team/projects/oih.md` |
| Genius Bull, #option, #fx, #forex, #crypto, #stock, IBKR, OANDA, trading | `~/Genius-Bull` | `CLAUDE.md`, `.claude/memory/MEMORY.md`, `handover/PROJECT-STATE.md` |
| Crema House, Crema Books, Caffe Crema, PerPalate, BB Cafe; iwann, aiwan.news | **not on this computer** (they live on the MacBook Air under another Claude account) | say so and stop; do not recreate them here |

The NRGTech, NRG Agent and OIH projects share one folder and one git repo on purpose (shared checks and deploy scripts). Their `CLAUDE.md` says which Worker and deploy path belongs to which project; a task about one never touches the other's Worker.

## Rules for every chat

1. **Memory lives in the project.** Save memory in the project's `.claude/memory/` (one fact per file, a line in its `MEMORY.md`), never in `~/.claude/projects/…`. Read the project's `MEMORY.md` and status note before working.
2. **`git pull` before working**, in the project folder.
3. **Follow the project's own rules** for tests, commits, pushes and deploys, exactly as its `CLAUDE.md` says (OIH deploys are run by Roozbeh himself; nrgtech.ca only via its gated deploy script; Genius Bull production deploy only on his explicit go).
4. **Never leave work only on this computer.** Every task ends with the project committed and pushed to its GitHub remote; if a push is impossible, say so in the report.
5. **Update the project's status note and memory at the end of each task**, then report: outcome first, what was verified and how, what needs Roozbeh (one command at a time in a `bash` block, plain expectations), and the one decision if any.
6. **Secrets** are never asked for, echoed, logged or committed. They live in `~/.config/nrgtech/credentials.env`, the Workers' secrets and the projects' gitignored files.
7. No subagent teams by default (the Claude-HQ "Rome" setup was retired on 2026-12-03 to save usage). Work directly; use a subagent only when Roozbeh asks.

## About Roozbeh

Owner/CTO of NRGTech, co-founder of Ottawa Ideal Homes with Narges (the realtor), owner of Genius Bull. Pronouns he/him. Technical in judgement, but wants to stay out of terminals and dashboards: one command at a time, plain language, step-by-step for third-party consoles. He closes subjects explicitly and reopens them by name, approves designs one at a time, and wants a plan before any algorithm change.

_Written 2026-12-03 when the Claude-HQ setup was retired. Backup copy: `~/NRGTech Website-Code-Claude/home-CLAUDE.md`._
