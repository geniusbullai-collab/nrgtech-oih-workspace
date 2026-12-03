---
name: project-email-campaign-ottawa-agents
description: "2026-09-24: Mailchimp intro email to ~4,000 Ottawa agents built in NRGTech-Email-Campaign/ (HTML, plain text, setup guide); hosted images at nrgtech.ca/email/; deliverability gap found (no Mailchimp DKIM)"
metadata:
  type: project
---

Built the cold-ish B2B intro email to ~4,000 Ottawa real estate agents, to send through Mailchimp. Folder: `NRGTech Website-Code-Claude/NRGTech-Email-Campaign/` — `ottawa-agents-intro.html` (Mailchimp merge tags, 28 KB), `.txt`, previews, `CAMPAIGN-SETUP.md` (from name/reply-to, A/B subjects, timing, deliverability, CASL notes). Rebuild: `python3 _source/build_email.py` (+ `build_assets.py` for the two images, `render_previews.sh`).

**Design decisions:** dark live brand kit (teal/indigo, Inter + IBM Plex Mono with email-safe fallbacks); one goal and one link (`nrgtech.ca/nrg-ai`, UTM `ottawa-agents-intro-2026-09`, utm_content per position); hook = "Where do your leads go after they fill out your form?"; founder note is paraphrased from the About page with a "Full disclosure: I'm an Ottawa agent too" line, NOT an invented quote; no prices/stats/testimonials (see [[project_competitor_copy_realtyninja]]). Subjects to A/B by click rate: "Where do your Ottawa leads go after the form?" vs "Most Ottawa agent websites stop at lead capture". Suggested send Tue 2026-09-29 10:00 ET, resend to non-openers 4-5 days later.

**Infra:** hero banner + Narges headshot hosted by the nrgtech-site Worker at `/email/hero-1200x360.jpg` and `/email/narges-240.jpg` (base64 consts `EMAIL_HERO_B64`/`EMAIL_NARGES_B64`, deployed 2026-09-24, bindings 8→8). Logo/mesh come from existing `/logo.png`, `/mesh-icon.png`.

**Deliverability finding (2026-09-24):** nrgtech.ca DNS = SPF Google-only, DMARC p=none, NO Mailchimp DKIM (`k2/k3._domainkey` CNAMEs missing). Must authenticate the domain in Mailchimp before sending; offered to add the CNAMEs via Cloudflare (needs the user's go-ahead). Also open: user must confirm where the 4,000 addresses came from (CASL/Mailchimp permission) and that the Mailchimp audience has a mailing address + permission reminder.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRGTech._
