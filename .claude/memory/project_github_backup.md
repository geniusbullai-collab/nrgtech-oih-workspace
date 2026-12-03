---
name: project_github_backup
description: Private GitHub backup repo of the whole working folder (OIH + NRGTech) with Claude memory + redacted transcripts; SSH alias github.com-oih; what is excluded and why
metadata:
  node_type: memory
  type: project
  originSessionId: e54ec274-4453-42c0-b4fe-42f6388e4ee0
  modified: 2026-10-16T15:05:32.462Z
---

**2026-10-16:** the working folder `/Users/roozbeh/NRGTech Website-Code-Claude` was turned into a git repo
(branch `main`, local identity Roozbeh / info@nrgtech.ca) as a backup after the move to the new MacBook Pro.
First commit 42dca23: 1,201 tracked files, ~1.5 GB. Push to GitHub pending the user creating a private repo
under a NEW GitHub account (not geniusbullai-collab) and adding the key below.

- **SSH:** dedicated key `~/.ssh/github_oih` (ed25519, no passphrase), host alias `github.com-oih` in `~/.ssh/config`
  → remote URL must use `git@github.com-oih:<account>/<repo>.git`. The other keys on the Mac
  (`github_genius_bull` works for geniusbullai-collab; `github_crema_house` is rejected by GitHub).
- **No `gh` CLI, no Homebrew, no git-lfs** on this Mac → repos are created in the browser, pushed over SSH.
  Every file is < 100 MB so LFS is not needed.
- **Excluded by .gitignore:** `.claude/settings.local.json` (its Bash allowlist contains live Cloudflare API
  tokens inside curl commands), `.cf_credentials`, `*.env`, `.venv/` (NAIGES _library, 220 MB), `.wrangler/`,
  `__pycache__`, `.DS_Store`.
- **`_claude-backup/`** inside the repo holds: `memory/` (copy of the 70 memory files, with the Google Maps key
  in project_address_geocoding_provider.md replaced by `<REDACTED-GOOGLE-KEY>`), `scheduled-tasks/` (the two
  NRGTech weekly-post SKILL.md), `transcripts/` (all 32 project transcripts, credential-redacted by
  `redact_transcripts.py` — 571 replacements, zero leftover key-shaped strings — tarred and split into 90 MB
  parts + sha256). Restore recipe is in its README.
- The auto-mode classifier blocks `git add` whenever unredacted credentials are in the tree; redact first.

**Why:** the chat history and memory exist nowhere else; the old laptop is to be wiped.
**How to apply:** after each big milestone, `git add -A && git commit && git push` from the folder; refresh
`_claude-backup/memory` (copy + re-redact) and the transcript bundle before pushing if those matter. Never
commit settings.local.json. Related: [[project_worker_deploy_safety]].

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: Cross-project._
