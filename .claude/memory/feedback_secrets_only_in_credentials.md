---
name: feedback-secrets-only-in-credentials
description: 2026-12-03: no token values in memory files or docs; scripts read ~/.config/nrgtech/credentials.env (OIH Cloudflare = OIH_CF_API_TOKEN)
metadata:
  type: feedback
---
Never write a token, key or secret value into a memory file, report, brief or chat-merge; write "in credentials.env as VARNAME" instead. Every script reads secrets from `~/.config/nrgtech/credentials.env` (mode 600). The OIH Cloudflare token is `OIH_CF_API_TOKEN` (used by `_checks/deploy.sh`, `live_hash.sh`, `d1_select.sh`, `set_secret.sh`, `kv_diag.sh`, `nrg-ai/scripts/pitch_demo/oihq.sh`); `CF_API_TOKEN` is the NRGTech account token and cannot read the OIH Worker.

**Why:** QA found on 2026-12-02 that deploy and helper scripts pulled the OIH Cloudflare token out of a memory file, and memory/backup copies held ~15 live-looking secrets in plain text. Roozbeh approved the cleanup 2026-12-03; rotation list in `_team/reports/2026-12-03-token-rotation-guide.md` (his job). Git history and raw transcripts were left as they are.

**How to apply:** when a report or note would mention a secret, name the variable only; when a new script needs a secret, read credentials.env; after Roozbeh rotates a token, only credentials.env (and the Worker secret, if any) changes. Related: [[feedback-oih-working-rules]], [[project-worker-deploy-safety]].

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
