---
name: feedback_claude_code_transcript_token_counting
description: Claude Code transcripts repeat usage on every content-block line; dedupe by message id + requestId before costing build tokens, and price cache writes at the 1-hour rate
metadata:
  type: feedback
---

When estimating what Claude Code "burns" from `~/.claude/projects/<proj>/*.jsonl`, count each `(message.id, requestId)` once: one API message is written as several transcript lines (one per content block), each repeating the same `usage`. Summing lines overstated the Andrade build estimate about 3× (Nov 1–23: US$2,034 raw vs US$697 real at Fable 5.1 list). Cache writes are mostly 1-hour TTL (`cache_creation.ephemeral_1h_input_tokens`; 5-minute only in subagent threads), so price them at the 1-hour rate.

**Why:** caught by QA on 2026-11-23 after Tech's first estimate (see [[project_andrade_home_team]]). Measured yardsticks after the fix: median build session-day US$20.75, P90 US$56.62 (Fable 5.1); ~US$0.019 per shipped line on a smooth build.

**How to apply:** any future "cost to build" or usage analysis from transcripts: dedupe first, split cache-write TTLs, state the session unit (one build chat incl. its subagents, per day). On the Max plan the cash cost is CA$0; the dollar figure is a shadow price.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: Cross-project._
