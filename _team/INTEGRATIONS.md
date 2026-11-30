# Integrations the team can reach (2026-11-20)

Connectors are claude.ai account-level: once Roozbeh connects one, Rome and every specialist session in this folder can use it (subagents inherit the session's tools). Roozbeh connects them himself in the Claude app (Settings → Connectors, or the Connect buttons Rome shows); Claude cannot sign in on his behalf.

## Connected now
| Connector | Used by | Notes |
|---|---|---|
| Gmail (info@nrgtech.ca) | Rome, client-success, marketing, ops | read, search, draft, label; sends only on Roozbeh's explicit yes |
| Google Drive | all | business plan, show follow-up list, shared docs |
| Google Sheets | marketing, research, client-success | reports, lead lists, draw entries |
| Claude Docs | Rome, content | living documents to share with Narges/clients |
| WordPress.com | tech, content | OIH blog posts + footer still live on WP.com (site id 256551540); nothing else |
| Supermetrics Marketing Analytics | marketing, research | ad/social/analytics pulls |
| Scheduled tasks (desktop) | marketing | weekly social posts Mon/Thu/Wed; reminders |
| Google Calendar (connected 2026-11-20) | client-success, ops | demo bookings, Narges's showings, reminders; events created only on Roozbeh's yes |
| Canva (connected 2026-11-20) | design | shared templates for social/print; export designs the team made |
| Stripe (connected 2026-11-20) | client-success, ops | read-only: subscriptions/customers/MRR; never write |
| Cloudflare Developer Platform (connected 2026-11-20) | ops, tech | list/inspect Workers, KV, D1 (read/inspect only; deploys still go through the gated scripts) |

## To connect (Roozbeh, one click in the card Rome showed)
| Connector | Why the team needs it | Owner agent |
|---|---|---|
| **Intuit Mailchimp** | OIH list + the 4,000-agent NRGTech campaign: build campaigns as drafts from Claude | marketing |

## GitHub
There is no GitHub connector in the registry and no `gh` CLI or Homebrew on this Mac. GitHub access for the team = **git over SSH**: key `~/.ssh/github_oih`, host alias `github.com-oih`. Still needed from Roozbeh: create the private repo under the new GitHub account, add that key, then Rome adds the remote `git@github.com-oih:<account>/<repo>.git` and pushes `main`. `.claude/settings.local.json` is never committed (live tokens in its allowlist). Cloud sessions (optional later) need the Claude GitHub app installed on that repo.

## Accounts reached through saved credentials or the sites' own admin (no connector)
Cloudflare API (both accounts; `~/.config/nrgtech/credentials.env` for NRGTech, saved tokens for OIH deploy), Resend, Stripe live key (in credentials.env), Calendly API, Google Ads REST (manager 6254589305; NRGTech admin panel), Meta Ads, Follow Up Boss, SimplyRETS, Microsoft Graph (Narges's mailbox), Twilio, ElevenLabs, HeyGen, Google Places/Geocoding, PageSpeed. These are used by the Workers and the scripts under `nrg-ai/scripts/` and `_checks/`, never typed into chat.

## Browsers
Built-in browser pane (default; its own sign-ins) and Claude in Chrome (Roozbeh's real Chrome, on request) for consoles that have no API: Google Ads UI, Meta Business, FUB settings, Mailchimp DKIM, Search Console.
