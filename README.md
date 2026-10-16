# NRGTech Website-Code-Claude — OIH + NRGTech working folder

Private backup of the whole working folder behind ottawaidealhomes.ca (OIH) and nrgtech.ca (NRGTech),
as built with Claude Code. Deployed code runs on Cloudflare Workers; secrets live in Cloudflare and are
deliberately not in this repo (`.claude/settings.local.json`, `.cf_credentials`, `*.env` are ignored).

| Path | What it is |
|------|------------|
| `worker.js` | the live OIH site + HAI + admin panel (single Cloudflare Worker) |
| `OIH/` | OIH brand assets, print kit, photos/videos, NAIGES AI-replica library, marketing docs |
| `OIH-Listings/` | Narges's listing media + seed scripts |
| `_checks/` | deploy, smoke-test and asset-seed scripts for OIH |
| `chk_*.json`, `land_*.json` | SimplyRETS MLS data dumps used for engine backtests |
| `nrg-ai/` | NRG AI engine (nrgtech.ca/nrg-ai) source, scripts, KB, evals |
| `NRGTech-*` | NRGTech marketing, print, email campaign, social media, client projects |
| `_claude-backup/` | Claude memory, scheduled tasks and chat transcripts (see its README) |
