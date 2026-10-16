# NRG AI — source, knowledge base, evals, deploy scripts

- `src/worker.js` — local working copy of the live `nrgtech-site` Cloudflare Worker (fetched, never hand-written from scratch).
- `kb/` — NRGTech knowledge base fed to NRG AI (services, integrations, compliance, playbooks, FAQs).
- `evals/` — replayable transcripts used to check prompt changes before deploy.
- `scripts/verify_token.sh` — confirm credentials work (prints no secrets).
- `scripts/fetch_worker.sh` — download live worker + snapshot bindings; keeps a timestamped backup.
- `scripts/deploy_worker.sh` — syntax-check, deploy with KV/D1-only bindings, verify binding count unchanged.

Credentials live in `~/.config/nrgtech/credentials.env` (chmod 600), never in this folder.
