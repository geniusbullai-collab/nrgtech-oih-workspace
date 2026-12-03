---
name: project_marketing_program_2026_12
description: "2026-12-01: IBP Google Ads completion pack + OIH Ideal Buyer Program Mailchimp email + first NRG Agent intro Mailchimp email, all built and QA'd as drafts; Roozbeh enables/sends; decision list and blockers (terms placeholders, Mailchimp DKIM, bulk-import consent)"
metadata:
  node_type: memory
  type: project
  originSessionId: 745cf73f-c75e-45fd-b9c3-e0e843a93989
  modified: 2026-12-01T14:12:54.703Z
---

**2026-12-01 — Marketing program (Roozbeh's ask: Google ad completion + two emails). Built, QA-cleared, nothing sent or enabled.** Brief: `_team/briefs/2026-12-01-marketing-ibp-ads-and-two-emails.md`. QA: `_team/reports/2026-12-01-marketing-program-qa.md`.

1. **IBP Google Ads (OIH account 842-130-1697, campaign 24463414043 "OIH · Ideal Buyer Program · Search", PAUSED).** Live audit via Google Ads REST (read-only, manager 625-458-9305) on 2026-12-01: all 5 ad groups, 5 approved RSAs, 6 sitelinks, 8 callouts, snippet, call asset, 78 negatives already exist (Roozbeh believed only one ad group was made). Remaining before Enable: First-time buyers group has 10 Google-suggested broad keywords instead of its 9; Description 1 not pinned in any ad; no languages set; campaign goal still Google's default "Get directions" with no IBP conversion actions (AW-18425567670 exists; secret `GOOGLE_ADS_CONVERSION_IBP` unset, /buyers gtag = 0); 4 wording fixes. Old campaign "Ottawa Buy & Rent Search - CTR" is ENABLED and the only thing spending (CA$106/30 days, rental keywords, homepage). `ad_copy.py` gained a `completion` mode + P.Eng. removed (live says "Engineering, MBA, PhD"); guides: `OIH/Marketing/Ideal-Buyer-Program/Google-Ads/COMPLETION-GUIDE.md` + `completion-guide.html`. After Roozbeh sends the two conversion labels: he runs `_checks/set_secret.sh GOOGLE_ADS_CONVERSION_IBP 'AW-18425567670/<guide>/<consult>'`, deploy.sh expected bindings 40→41.
2. **OIH IBP email** `OIH/Marketing/Ideal-Buyer-Program/Email-Campaign/`: `ibp-launch.html` (+ `-fa` Persian P.S. variant), `.txt`, previews, `copy.md`, `README.md`, `SEND-GUIDE.md`. From Narges; subjects A "A $2,000 Welcome Home Gift, from Narges" / B "Buying a home in Ottawa in 2027?"; images already live on ottawaidealhomes.ca/media/. Audience (read-only counts 2026-12-01): FUB 474 (399 with email), OIH Mailchimp ~1,580 subscribed (1,196 from two bulk imports 2026-10-05 + 2026-11-12, provenance unknown), website subscribers 18 real. Plan ≈1,600 send, one audience with five tags.
3. **NRG Agent intro email** `NRGTech-Email-Campaign/nrg-agent-intro/`: `nrg-agent-intro.html` (light kit), `.txt`, previews, `copy.md`, `README.md`, `SEND-GUIDE.md`. Subjects A "Your inbox, triaged before your first showing" / B "NRG Agent: a real estate PA for $49.99/mo"; six live-feature tiles, Gmail/WhatsApp as planned; CTA nrgtech.ca/nrg-agent#waitlist. Hero phone image needs hosting: patch `nrg-ai/scripts/patch_email_today_phone.py` applied to the working tree (constant `EMAIL_TODAY_PHONE_B64`, route `/email/today-phone-400.jpg`), rides the next `deploy_worker.sh` (logged in DEPLOY-LOCK); verify `curl -sI https://nrgtech.ca/email/today-phone-400.jpg` → 200.

**Blockers / decisions (sent to Roozbeh 2026-12-01):** live /buyers/terms still has bracket placeholders (broker name, approval date, office address, effective date) and both the email and the Program Terms sitelink point there; nrgtech.ca AND ottawaidealhomes.ca have no Mailchimp DKIM (k2/k3._domainkey missing) → authenticate before sending; bulk-import consent on the OIH list; pause Buy & Rent campaign; phone line (613) 263-4943; French ads (copy is English only); sender of the NRG Agent email (Narges as Founder vs Roozbeh); keep/cut the "first 20 solo agents" line.

Related: [[project_oih_ibp_google_ads]], [[project_oih_ideal_buyer_program]], [[project_email_campaign_ottawa_agents]], [[project_nrgtech_offer_2027]], [[feedback_rome_only_low_usage]].

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: Cross-project._
