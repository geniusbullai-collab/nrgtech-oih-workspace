---
name: feedback-task-chats-route-via-rome
description: "Since 2026-11-25 Roozbeh reads only Rome's chat; task chats send deploy commands and previews to Rome, never to him directly"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 0dd5c273-d9c2-45ec-bba1-b15d55567030
  modified: 2026-11-25T00:21:23.207Z
---

From 2026-11-25 Roozbeh stays only in Rome's chat and no longer reads the task sub-chats. Every OIH deploy command (one `bash` block plus what he should expect) and every preview to approve (file or screenshot path) goes to Rome via SendMessage; Rome passes it to him, and his "success" comes back through Rome.

**Why:** he re-ran an OIH deploy by mistake from a sub-chat on 2026-11-25; one channel, one command at a time, avoids that.

**How to apply:** in a task chat, never ask Roozbeh for a deploy or approval in the chat itself; message Rome with the command/preview and wait for Rome's relay. Related: [[project-agent-team-rome]], [[feedback-oih-working-rules]].

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: Cross-project._
_SUPERSEDED 2026-12-03: the Rome / agent-team / Lux working mode was retired on 2026-12-03 (Roozbeh). Kept as record only; the current way of working is in `CLAUDE.md` and `~/CLAUDE.md`._
