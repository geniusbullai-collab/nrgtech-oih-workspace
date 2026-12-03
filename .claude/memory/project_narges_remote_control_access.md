---
name: project_narges_remote_control_access
description: "Narges works with the Chief of Staff as LUX, in the one session titled Lux (Remote Control, same account, runs on Roozbeh's Mac); scope = OIH admin panel only; rules in CLAUDE.md §Lux; her guide in _team/reports"
metadata:
  node_type: memory
  type: project
  originSessionId: 3faed7e6-6363-408d-86bc-e64d74de23d7
  modified: 2026-11-23T18:40:58.590Z
---

**2026-11-23:** Roozbeh asked for Narges (signed in to the same Claude account on another computer) to be able to run prompts with Rome. Decision: **Remote Control**, not a Claude Code install on her machine and not cloud sessions (blocked: repo has no GitHub remote, see [[project_github_backup]]).

- App settings changed 2026-11-23 (Roozbeh approved): "Connect new sessions to Remote Control" = ON, "Keep computer awake while Claude works" = ON.
- `CLAUDE.md` gained **§When Narges is talking**: she opens with "This is Narges"; realtor-owner treatment (plain language, she/her, Persian OK); drafts-only; anything that deploys / touches Cloudflare, secrets, Stripe, consoles, git or live design is parked under Waiting on Roozbeh in `_team/STATUS.md`; NRGTech client work closed in her sessions; decisions she makes are tagged "(Narges, date)".
- Her plain-language how-to: `_team/reports/2026-11-23-narges-remote-control-guide.md`.
- Not yet done: her first real session from her computer. Flagged to Roozbeh: shared account = shared limits and visible sessions; Anthropic consumer terms are one person per account, so a Team seat is the long-term answer if this becomes regular.

**2026-11-23 later (Roozbeh):** Narges saw his other sessions too. Changes: this session (local_41e2674d…) renamed **Lux**, Remote Control ON on Lux only; Rome + Andrade sessions disconnected; "connect new sessions to Remote Control" set back to OFF so his future sessions stay invisible to her. She calls the Chief of Staff **Lux** (he calls it Rome). CLAUDE.md §When Narges is talking replaced by **§Lux: the Narges chat**: speaker in Lux = Narges unless "This is Roozbeh"; she opens each task with "Lux, new task:"; **scope = OIH admin panel only**; anything else → "You do not have access to this project. I've noted it for Roozbeh." + logged in STATUS; Lux sees everything but acts only in scope; Roozbeh widens scope only by saying so in Lux or editing CLAUDE.md. Known limit: one account, so she still sees the titles of his sessions and his claude.ai chats; a Team seat is the real fix.

**Why:** Rome's folder, memory, credentials and deploy scripts exist only on Roozbeh's Mac; Remote Control gives her the real Rome without copying any of that.
**How to apply:** in the Lux session, or when Narges is obviously the speaker, follow CLAUDE.md §Lux (answer as Lux, OIH admin panel only). Keep Roozbeh's Mac awake + Claude app open or her sessions will not appear. Related: [[feedback_oih_working_rules]].

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: Cross-project._
_SUPERSEDED 2026-12-03: the Rome / agent-team / Lux working mode was retired on 2026-12-03 (Roozbeh). Kept as record only; the current way of working is in `CLAUDE.md` and `~/CLAUDE.md`._
