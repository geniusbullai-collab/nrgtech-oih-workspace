# Token rotation guide (Roozbeh), 2026-12-03

Why: these tokens sat in plain text in Claude memory files, chat-history copies, raw transcripts or git history (no remote, so nothing left the Mac). The working copies are now redacted; credentials live in `~/.config/nrgtech/credentials.env`. Rotate in this order. After each Cloudflare roll, tell Rome and the hash check is re-run.

| # | Token | Where to rotate | Update afterwards |
|---|---|---|---|
| 1 | OIH Cloudflare token (deploy, D1, analytics; Roab81 account) | dash.cloudflare.com > My Profile > API Tokens > that token > Roll | `OIH_CF_API_TOKEN` in credentials.env; Worker secret `CF_API_TOKEN` on oih-ai-search if it is the same token (Rome runs `set_secret.sh`) |
| 2 | Older OIH Cloudflare token (Workers Scripts + Routes) | same page > Delete (or Roll if still needed) | nothing uses it |
| 3 | NRGTech Cloudflare token | same page, NRGTech login > Roll | `CF_API_TOKEN` in credentials.env (used by deploy_worker.sh) |
| 4 | Three old Cloudflare tokens from early NRGTech chats | API Tokens on both logins > delete anything you don't recognise as in use | nothing |
| 5 | Old Anthropic API keys | console.anthropic.com > Settings > API Keys > disable old ones | Worker secret `ANTHROPIC_API_KEY` only if a disabled one was still in use |
| 6 | Follow Up Boss API key (OIH) | FUB > Admin > API > regenerate | `FUB_API_KEY` on oih-ai-search; NRG Agent tenant 1 FUB setting if the same |
| 7 | SimplyRETS API secret | SimplyRETS dashboard > Credentials > regenerate | SimplyRETS secret on oih-ai-search; NRG Agent tenant feed setting |
| 8 | Resend API keys (OIH and NRGTech) | resend.com > API Keys > delete and recreate | `RESEND_API_KEY` on both Workers |
| 9 | An older Google OAuth client secret (OIH) | Google Cloud > APIs & Services > Credentials > that client > Reset secret | matching secret on oih-ai-search |
| 10 | Old Stripe webhook secrets | Stripe > Developers > Webhooks > roll any still in use | matching NRGTech Worker secret |
| 11 | Mailchimp API key (partly exposed) | Mailchimp > Profile > Extras > API keys > new, then disable old | `MAILCHIMP_API_KEY` on oih-ai-search |
| 12 | WordPress.com OAuth app (WordPress retired) | developer.wordpress.com/apps > delete app | remove `WP_OAUTH_CLIENT_ID` / `_SECRET` from oih-ai-search |
| 13 | Old Google Maps key; key in root `page.html` | Google Cloud > Credentials > delete old; restrict the other to the site | nothing unless one is the live `GOOGLE_MAPS_API_KEY` |
| 14 | Google Ads developer token (optional) | Google Ads > Tools > API Center > reset | `GOOGLE_ADS_DEVELOPER_TOKEN` in credentials.env + Worker secret |

Done 2026-12-03: `_checks/deploy.sh` now reads `OIH_CF_API_TOKEN` from credentials.env (Roozbeh approved), and the last memory copy is redacted. After rolling token 1, only credentials.env needs the new value.

Not cleaned (decisions for Roozbeh): git history (31 commits of `_claude-backup/memory/` carry the two OIH Cloudflare tokens; HEAD carries the old Maps key and `page.html`), and 289 raw Claude transcripts under `~/.claude/projects/` that contain tokens. Rotation (above) makes both harmless; rewriting history or deleting transcripts is optional.
