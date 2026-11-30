# Ottawa Ideal Homes on NRG Agent — onboarding status

Tenant 1 of NRG Agent (app.nrgtech.ca). Owner user: Narges Shahsavarani, narges@ottawaidealhomes.ca, Royal LePage Team Realty.
Kept by the "OIH onboarding" chat. Verified live against D1, Twilio and the OIH Worker on 2026-11-05 ~16:30 UTC.

This chat never edits app code, never deploys, and reads live data only. Code work goes to the
"NRG Agent Deployment" chat through BRIEFS-FOR-DEPLOYMENT-CHAT.md.

## 1. Connections (live rows in ag_connections, tenant 1)

| Connection | Status | Evidence | Open point |
|---|---|---|---|
| Outlook mail + calendar + OneDrive | CONNECTED, TRIAGE VERIFIED 2026-11-09 | Reconnected 2026-11-05 15:44 UTC with Files.Read.All; cron every 5 min, no errors. Test email received 15:57:49 UTC, triaged at the 16:00 tick: client matter, urgency today, to-do 115 created, sender-vs-file mismatch spotted | Her Inbox is simply quiet (one vendor email in 4 days). Brief E not needed. |
| MLS® feed (SimplyRETS) | CONNECTED | feed_probe.py 1: Kanata 248+, Orleans 336+, downtown condos 177+, rentals 109, land 15; 137+ new listings in the last 2 days | None. |
| Listing alerts | WORKING | 11 alerts created 2026-11-05 12:30 UTC for client 20 (areas Kanata); brief said "New listings since yesterday that fit Roozbeh" | Client 20 is a test contact, so the first real alert will be for a real buyer once Narges saves areas on them. |
| Follow Up Boss (read-only) | CONNECTED | 526 contacts imported (286 sphere, 105 lead, 101 investor, 34 past client); synced 2026-11-05 15:35 UTC; 40 contacts carry Birthday / ClosingAnniversary custom fields | Agent gap: no tool to scan occasions (brief A). |
| Text messages (Twilio +1 343 459-4450) | CONNECTED | Twilio number webhook = https://app.nrgtech.ca/api/sms/twilio; 2026-11-04 test: inbound received, reply delivered | None. Narges should save the number in her phone as "NRG Agent texts". |
| Website leads (ottawaidealhomes.ca) | WORKING end to end since 2026-11-09 15:20 UTC | OIH inquiry 163 (15:30:11) → lead_in 15:30:13 (under 2 s), matched existing FUB client 102 by email, details appended, to-do 112, approval 2 drafted ("Re: Your home sale at 377 Crossway Terrace"), consent kept express | Tenant key made 2026-11-04 17:53; OIH Worker live with 40 bindings, NRG_AGENT_LEAD_KEY bound, live script posts to /api/leads/in; endpoint answers 401 to a wrong key | PROVEN FAILING 2026-11-09: Narges's own listing inquiry (OIH inquiry 161, 2026-11-05 02:43 UTC, synced to FUB) produced NO lead_in event, no to-do, no approval in NRG Agent, ever. ROOT CAUSE 2026-11-09: the admin's one-time key banner uses `.admin-badge`, whose CSS uppercases text, so the copied key was `NRGL_…`; the app accepts lowercase only → 401 on every lead, silently. Owner fix: run lead_key_check.sh (lowercases + re-sets the secret). Code fix: brief G. |
| Mailchimp | CONNECTED | Audience "Ottawa Ideal Homes" (955 members); 536 subscriber clients added; last sync 2026-11-05 12:45 UTC; cron every 6 h | One duplicate created by the first pass (brief C). |
| Google Calendar + Drive | NOT CONNECTED | No google row for tenant 1 | Optional: her Calendly books into the Outlook calendar, so Today already sees bookings. Connect only if she keeps a Google calendar too. |
| WhatsApp Business | ON HOLD by the owner (2026-11-09); reminder set for Fri 2026-11-13 | Twilio-hosted sender on +1 343 459-4450, display name "Ottawa Ideal Homes" (WHATSAPP-OWNER-STEPS.md) | Owner registers the sender in Twilio Console (Meta embedded sign-up); build = brief H (deployment chat, after A–D). |
| Push notifications | ON (1 device) | push_subscribed 2026-11-04 15:24 UTC for user 3 | If she uses a second phone or iPad, repeat Add to Home Screen + Turn on notifications there. |

Cron health: job "cron" 521 runs, last 2026-11-05 16:10:03 UTC OK, errors []. Morning brief sent today 12:30 UTC
(7:30 Ottawa), evening wrap sent 2026-11-04. Settings: autopilot after hours OFF (correct for OIH: Narges taps every send).

## 2. Her data in the app (user 3)

- Clients: 1,062 rows = 526 from FUB + 536 Mailchimp subscribers. Stages: nurture 914, new 100, closed 41, active 7.
- Consent: express 891 (536 Mailchimp + 355 FUB), not stated 153 (FUB), none 18 (FUB). Correct per CASL: "not stated" is never marketed to.
- Agent memory: EMPTY. Notes: 0. Chat: 22 messages (first night 2026-11-05 03:35 UTC: two to-dos added, then the occasions question).
- Phones: 976 present; 728 dashed (613-555-0100), 245 bare 10-digit, 1 with +1. SMS matching already matched a bare number, fine.

Data-quality findings (none block her; each has a brief or an owner step):

1. DONE 2026-11-09 15:45 UTC (cleanup_test_contacts.sh --apply: 10 clients, 27 alerts, 1 to-do, 1 draft removed; 1,053 clients remain). Was: test contacts imported from OIH's own FUB: ids 37 "IBP Test Submission", 92–95 "Test … Verify" (example.com), 100 "Test User" (info@nrgtech.ca), plus four Roozbeh rows (20, 102, 396, 590). Delete them in Follow Up Boss first (it is the system of record), then the app rows (brief D).
2. DONE (row 590 removed). Was: client 590's email is 6478045602@kvleads.com, a kvCore placeholder address, not a mailbox. The agent must never send to @kvleads.com (brief D).
3. FUB "price" is imported as "budget": six sphere contacts show "$1,199,000", which is a listing price they viewed, not a budget (brief B).
4. DONE (887 removed; brief C still prevents a repeat). Was: Mark Lalonde (ids 885 and 887) was created twice by the Mailchimp first pass, 160 ms apart (brief C).
5. Narges asked on her first night "any birthday or closing anniversary for my client this week" and was told the data is not available. It IS imported (40 clients, e.g. Birthday 1979-01-03, ClosingAnniversary 2022-07-18) but only surfaces when one client is looked up by name. Next real birthday in the imported set: 2026-11-30 (brief A).

## 2b. Remaining to deploy for OIH (2026-11-09 16:30 UTC)

| Item | Kind | Where | State |
|---|---|---|---|
| Briefs A (occasions tool), B (FUB price ≠ budget), C (Mailchimp dedupe), D (kvleads rule) | code | deployment chat | owner pasting A→D now |
| WhatsApp on +1 343 459-4450 | owner registration, then code (brief H) | owner → deployment chat | ON HOLD (owner, 2026-11-09); reminder Fri 2026-11-13 10:00 Ottawa; steps in WHATSAPP-OWNER-STEPS.md |
| Instagram/Facebook posting | owner Meta app + App Review (weeks), then code (brief I) | owner → deployment chat | unblocked by Meta; start the app review early |
| Launch-tier: Google Business Profile, Canva, DocuSign, task sync, Slack | code | deployment chat roadmap | not started; product roadmap, not OIH-specific |
| Google Calendar | Narges, optional | app → More | her choice |
| Narges's first week | usage | Narges | guide v2 published https://claude.ai/artifact/EqySECM7LTC7i3p8mT4nEo (private; share with her); as of 16:30 UTC she has not used the app since 5 Nov, memory empty, test draft (approval 2) still waiting |

## 3. What waits on whom

Narges
- Read the guide: https://claude.ai/artifact/EqySECM7LTC7i3p8mT4nEo (v2, 2026-11-09; source NARGES-GUIDE.md / narges-guide.html). Roozbeh must share the private page with her first.
- Tell the agent about her business so memory stops being empty (the guide lists what to say).
- Save +1 343 459-4450 in her phone; try "send Priya the buyer guide" once (OneDrive scope is now granted).
- Optional: connect Google Calendar in More if she keeps one.

Roozbeh (owner)
- Two live tests, section 4.
- Delete the test contacts in OIH's Follow Up Boss (links printed by `zsh NRGTech-Client-Projects/Ottawa-Ideal-Homes-NRG-Agent/cleanup_test_contacts.sh`, preview mode), then run the same script with `--apply` to remove the app rows (ids 37, 92–95, 100, 590, 887, 1124, 20 and their alerts/tasks/approvals; 102 and 396 kept).
- Meta: VERIFIED 2026-11-09 (my-tasks chat archived). Next: register the WhatsApp sender in Twilio Console (WHATSAPP-OWNER-STEPS.md) and create the Meta app for Instagram/Facebook (brief I's owner part).

NRG Agent Deployment chat (code)
- Briefs A–E in BRIEFS-FOR-DEPLOYMENT-CHAT.md, queued behind its self-serve onboarding build.

## 4. Two live tests only the owner can run (2 minutes)

1. Inbox triage: from a personal address (not @ottawaidealhomes.ca), email narges@ottawaidealhomes.ca a client-style
   question, e.g. "Hi Narges, we're thinking of selling our Kanata townhouse in spring, can we talk this week?".
   Within 5 minutes the OIH onboarding chat checks ag_mail for the row and Narges's Today shows it under Inbox.
   RESULT 2026-11-09: arrived and triaged within 3 minutes. Closed.
2. Website lead: submit the contact form on ottawaidealhomes.ca with a personal email and phone and a short message.
   RESULT 2026-11-09: works after the lead-key fix (section 4b/4c); inquiry 163 → lead in 2 s. Closed.

## 4b. Website-lead hand-off: owner fix (no code)

Evidence: ag_events has zero `lead_in` rows since the key went live; OIH inquiry 161 (Narges, 2026-11-05 02:43 UTC) reached FUB but not NRG Agent. The OIH Worker posts the lead and ignores the answer, so a wrong key fails silently. Analytics and Workers Logs are not readable with the saved tokens (permission denied), so the key is re-issued rather than inspected:

1. nrgtech.ca/admin → Customers → Ottawa Ideal Homes → Website leads → "Make lead key". Copy the new key (shown once). The old key stops working at that moment.
2. In Terminal: `cd "/Users/roozbeh/NRGTech Website-Code-Claude" && zsh _checks/set_secret.sh NRG_AGENT_LEAD_KEY <paste the key>` (OIH bindings stay at 40).
3. Submit a contact-form inquiry on ottawaidealhomes.ca with a personal email and phone.
4. Say "lead test sent"; this chat checks ag_events for `lead_in`, ag_approvals for the drafted reply and Narges's Today for "Waiting for you".
If it still fails after a fresh key, the cause is on the NRG Agent side and brief F (below) goes to the deployment chat.

## 4c. Root cause (2026-11-09 15:20 UTC)
The one-time lead key is printed inside an `admin-badge` div whose CSS has `text-transform: uppercase`; Safari/Chrome copy the uppercased text, so both pastes (4 Nov, 9 Nov) stored `NRGL_…` on the OIH Worker. The app's lookup is case-sensitive → 401 on every lead, swallowed by the OIH side. lead_key_check.sh now lowercases the key before setting it. Permanent fix = brief G (deployment chat).

## 5. Log

- 2026-11-09 17:00 UTC: WhatsApp put ON HOLD by the owner; reminder scheduled for Fri 2026-11-13 10:00 Ottawa. Guide PDF produced: NRG-Agent-for-Narges.pdf (from narges-guide-print.html, headless Chrome).
- 2026-11-09 16:30 UTC: Meta verified → WHATSAPP-OWNER-STEPS.md + briefs H (WhatsApp) and I (Instagram/Facebook) written; Narges guide v2 refreshed for the live self-serve UI and published as a private page; section 2b lists everything still to deploy for OIH.
- 2026-11-09 ~16:15 UTC: deployment chat shipped brief G (+F) on its own after reading this folder: key notice no longer uppercased, lookup accepts uppercased keys, refusals logged + shown in Admin → Customers, lead-reply metered, build stamp on /api/health. Commit 484e7f0. Remaining briefs to paste: A, B, C, D.
- 2026-11-09 16:00 UTC: inbox test email (from roozbeh@perpalate.com, subject "Hi Test") received 15:57:49, triaged 16:00:12 → to-do 115. Outlook triage VERIFIED; brief E closed. All OIH connections now verified except Google (optional) and WhatsApp (Meta).
- 2026-11-09 15:45 UTC: owner ran cleanup_test_contacts.sh --apply: 10 clients + 27 alerts + 1 to-do + 1 draft deleted, 1,053 clients remain. If the 8 FUB-sourced ones were not deleted in FUB, they return only if edited there.
- 2026-11-09 15:40 UTC: cleanup_test_contacts.sh written (preview by default, --apply deletes); inbox test email still outstanding.
- 2026-11-09 15:30 UTC: REAL submission confirmed: OIH inquiry 163 → NRG Agent lead in under 2 s, to-do + drafted reply on Narges's Today; approval 1 (probe) was dismissed. Website-lead onboarding item CLOSED; code hardening = brief G.
- 2026-11-09 15:20 UTC: lead_key_check.sh run with the same key: uppercase detected, secret re-set lowercase, probe lead HTTP 200 → client 1124 + approval 1 on Narges's Today (she should Dismiss it). Hand-off WORKS; awaiting one real form submission to confirm the OIH→app path.
- 2026-11-09 15:20 UTC: ROOT CAUSE found (uppercased key banner, section 4c); lead_key_check.sh updated to lowercase the paste; awaiting the owner's re-run.
- 2026-11-09 15:03 UTC: owner rotated the lead key (stored hash changed, so the app holds the new key), set the OIH secret, submitted inquiry 162 (perpalate@gmail.com) at 15:05:23 — reached OIH + FUB, still NO lead in NRG Agent. Next: `zsh NRGTech-Client-Projects/Ottawa-Ideal-Homes-NRG-Agent/lead_key_check.sh` (sets the secret again, then posts one test lead directly with the same key: 200 = key fine → OIH outbound call is the fault; 401 = pasted key wrong).
- 2026-11-09: owner's two tests re-checked: nothing arrived in either system (no new OIH inquiry since 161, no new inbox mail since the 2026-11-06 vendor pitch); website→NRG Agent path proven broken from inquiry 161; owner fix written (4b).
- 2026-11-05: folder created; live verification pass, data-quality pass, briefs A–E, guide v1 written. Nothing deployed, nothing committed from this chat.
