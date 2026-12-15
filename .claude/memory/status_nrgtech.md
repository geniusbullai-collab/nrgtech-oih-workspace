---
name: status_nrgtech
description: NRGTech status board moved from the HQ _team/STATUS.md on 2026-12-03: in-flight rows incl. clients, waiting-on items, log; update at the end of every NRGTech task
metadata:
  type: project
---

# NRGTech — status board

_Copied word for word from the Claude-HQ board `_team/STATUS.md` (plus `_team/SATURDAY-LIST.md`, `_team/ROOZBEH-STEPS.md`, `_team/DEPLOY-LOCK.md`) on 2026-12-03 when the HQ (Rome + agent team) was retired. The HQ files stay in `_team/` as a frozen record; from now on this note is the live status for the project. Update it at the end of every task._

## In flight (HQ board rows for this project)
| Project | Item | Owner | State |
|---|---|---|---|
| NRGTech | **Client journeys in the admin (Roozbeh 2026-12-15)**: one page per client joining trial row, app milestones, NRG AI chats, inquiries, Stripe and every email; journey bar + "what we do now" rules + Needs-you queue; NRG AI drafts, Send only on press. PLAN + MOCKUP awaiting approval: `_team/reports/2026-12-15-nrgtech-client-journeys-plan.md`, `_checks/preview/nrgtech-client-journey-mockup-2026-12-15.html`. Phases P1 page/log/rules, P2 NRG AI drafts, P3 connect info@ (decision A/B/C, A recommended), P4 inquiry clients | Roozbeh | awaiting approval |
| NRGTech | **RESOLVED 2026-11-24: Stripe had disabled payments on the NRGTech account** (found 2026-11-24 by the false-claims deploy's journey test; confirmed by Rome via the Stripe API): charges_enabled=false, payouts_enabled=false, card_payments inactive; requirement `documents.proof_of_registration.files` PAST DUE since 2026-11-10 with error "Extraneous directors have been added to the account. Update the account and upload a registration document with current directors" (company Nikandshah IT Consulting Inc.). Every live checkout on nrgtech.ca now fails (portal confirm, paid path, self-serve subscription 502). Recent checkout sessions are all journey-test@nrgtech.ca; real-visitor attempts that failed at creation leave no Stripe record. Also blocks every nrgtech-site deploy (3 journey steps fail) | Roozbeh | resolved 2026-11-24 (Roozbeh fixed directors + registration doc; Rome verified via API: charges + payouts enabled, card_payments active, nothing due) |
| NRGTech | **Andrade Home Team** (potential early adopter: team on Royal LePage, keeps andradehometeam.ca + RLP Sphere, RealtyNinja → SimplyRETS; 11 wanted features). Phase 1 = needs + cost analysis (one-time build cost + monthly running cost to us, no human cost) in task chat "Andrade Home Team — needs + cost analysis" (brief `_team/briefs/2026-11-23-andrade-home-team-cost-analysis.md`, outputs `NRGTech-Client-Projects/Andrade-Home-Team/`); then Roozbeh sets the price; proposal is phase 3 **Phase 1 DONE 2026-11-24** (QA-corrected): one-time CA$386 / 674 / 1,558 (low/exp/high; build tokens CA$0 cash on Max); monthly to us 3 agents CA$172 / 242 / 598, 5 agents 177 / 272 / 737, 10 agents 189 / 403 / 1,085; biggest line SimplyRETS Premium CA$135.63 (sold data; note our CA$79 feed line covers Basic only); files 00–02 + STATUS in the client folder | client-success + qa | PRICE SET 2026-11-25: $250/month (2 agents); proposal SENT by Narges; **ACCEPTED 2026-12-03** (Eduardo: January start, away until Dec 17). Reply + setup-meeting plan drafted `NRGTech-Client-Projects/Andrade-Home-Team/proposal/02_reply_to_eduardo_2026-12-03.md` (Narges to send). Before the meeting, Roozbeh: Google-mailbox approach, agreement terms, admin record + tenant 2, PropTx paperwork (client STATUS.md §2) |
| NRGTech | **False feature claims on nrgtech.ca: CLOSED 2026-11-25.** Six deploys (copy fix; NRG Agent live → free trial; MLS® double-charge Phase 1 + Team/Brokerage Book a demo; R3/R4/R5/pitch/admin card; DDF/call-tracking out of NRG AI + Narges 17 years; staff catalog, brochure banner, REALTOR®, KB legacy stack, Ottawa first) all live and browser-verified. Close-out with test records + later Content/product list: `_team/reports/2026-11-25-false-claims-closeout.md`. Pending: Roozbeh's GoHighLevel answer (tiny KB batch if 'no') | false-claims chat | done |
| NRGTech | Google Ads campaign (account 281-565-6244): Roozbeh at step 7.2; remaining YouTube uploads V3–V9, custom segments, campaign check, search terms | marketing + Roozbeh | waiting on Roozbeh's clicks |
| NRGTech | Pitch deck: Video Studio demo slide requested 2026-10-21 NOT done (patch script survives); needs an OG image | design / tech | backlog |
| NRGTech | Mailchimp intro email to ~4,000 Ottawa agents built, unsent; Mailchimp domain authentication (DKIM) needed first | marketing | waiting on Roozbeh |
| Clients | Shamil Jessa proposal ($158.98/mo) awaiting reply; Mike Assad NDA + intake open; Pouya open items (Search Console verify, email test, 93 Beaver Ridge, Google key); Sonya preview for review | client-success | follow-ups due |

## Waiting on Roozbeh (older list)
- NRGTech: old OIH Calendly demo event to deactivate; Twilio number purchase (reminder fired 2026-11-04); show follow-up list (Google Doc) beyond Jason + Ian; Video Studio slide decision.

## Log
- 2026-12-03 NRGTech LinkedIn page posted the Team view video (https://lnkd.in/p/g3vzNGyc, posted outside the weekly scheduled task); Roozbeh's personal repost note (two versions) in `NRGTech-Social-Media/Weekly-Posts/2026-12-03-linkedin-repost-note-team-view/post.md`, for him to paste when reposting.
- 2026-12-02 Tulip Team meeting (11:30, RE/MAX office): 9-slide deck built by Rome, online https://claude.ai/artifact/G2noABZxpgJdzhgmWE4n32 + backup PDF and sources in NRGTech-Client-Projects/Tulip-Team/. Honest Live vs Coming per the 2026-11-24 fact sheet. Outcome of the meeting: TBD.

## Recently done
2026-12-07 LinkedIn weekly task redesigned: video (1080×1080, narrated) + image every Wednesday, fresh NRG Agent features checked first; first run today (Team + Brokerage launch post, `NRGTech-Social-Media/Weekly-Posts/2026-12-07-linkedin-team-lead-routing/`), not yet posted by Roozbeh · 2026-11-23 NRG Agent deals Phase 1 live · 2026-11-13 guide download gate (OIH) · 2026-11-11 NRG Agent library + documents · 2026-11-10 NRG Agent brand kit + signatures; OIH Market Update tab; IBP terms v3.1 live · 2026-11-09 OIH website→NRG Agent lead hand-off fixed; Ottawa Guide live · 2026-11-03 KV write-limit recurrence handled; social playbook switched to the light site · 2026-10-28 Stripe LIVE, first real purchase · 2026-10-27 new light site + NRG Agent + public pricing live.

## Open threads from the Rome sessions ended 2026-12-03
- Marketing program 2026-12-01: IBP Google Ads completion guide + two Mailchimp emails built as drafts, QA-cleared, nothing sent; decisions and DKIM blockers listed in `project_marketing_program_2026_12.md` (restart prompt 3 in `_team/reports/2026-12-03-restart-prompts.md`).
- Weekly social posts (Mon/Thu IG+FB, Wed LinkedIn) keep running as desktop scheduled tasks; the 2026-12-03 Thursday post was mid-run when HQ was retired (check `NRGTech-Social-Media/Weekly-Posts/` for its folder and the PLAYBOOK log row).
