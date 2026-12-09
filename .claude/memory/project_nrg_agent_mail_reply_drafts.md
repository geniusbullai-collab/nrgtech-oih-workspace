---
name: project_nrg_agent_mail_reply_drafts
description: 2026-12-09 client email replies in NRG Agent: Needs-you list had silently dropped every email (client_matter missing from agMailList), a known client's email now gets a drafted reply tied to the email (ag_approvals.mail_id, sent as a threaded Outlook reply), the OIH replied-bridge ignores NRG Agent's own sends, and the OIH mailbox sync files activity oldest-first so a client reply after our email leaves the inquiry on Client Replied
metadata:
  type: project
---

# NRG Agent: replies from clients reach Today and get a drafted answer (2026-12-09)

**Roozbeh's test (inquiry 184, 28 Windcrest Court showing request, all times UTC):** 16:47 OIH form → NRG Agent lead + drafted first reply (approval 114); 16:50 he tapped Send (new message from Narges's Outlook mailbox); 16:52 he answered from his Gmail "I'd like to see this listing on Thursday"; 16:55 the OIH cron synced both messages and NRG Agent's cron triaged the reply (ag_mail status new, urgency today, client_matter 1, next step "Confirm Thursday showing time"). Yet nothing showed on NRG Agent Today's Needs you, no reply was drafted, and the OIH admin inbox did not show the inquiry as waiting on Narges.

**Four causes, four fixes:**
1. **Needs you never listed any email** (`b0_agent_app.js` agMailList): Today's `agTodayNeeds` filters inbox rows on `m.client_matter`, but agMailList never returned that field, so every email was skipped (since the Today v2 build of 2026-12-03). Fixed: `client_matter` is returned.
2. **No drafted reply for a client's email** (new `agDraftMailReply`, called from agMailSync after triage): an email from someone already in the client list (not a subscriber), triaged as a client matter at "now"/"today", gets a Haiku-drafted reply as an `ag_approvals` row (kind email, `mail_id` = ag_mail.id, context "Reply to their email …", no lead_source). The draft uses the full body via Graph with the quoted history cut (`agShowReplyPart`), the client's `lead_json` inquiry and our last sent email to that address for continuity; it never promises a slot ("will confirm the exact time"). One per email; a chat line and a push ("Reply drafted for X") announce it. Today shows the email once, as the draft (`b0_today.js` skips inbox rows whose id is a waiting approval's mail_id). **Send** → `agApprovalSend` passes `reply_to: a.mail_id` → `agMailSend` uses Graph `/messages/{id}/reply` (same thread) and marks the ag_mail row done; "handled" marks it done too. New column `ag_approvals.mail_id TEXT` (guarded ALTER in agEnsureTables). Events: `mail_reply_drafted`, `mail_reply_error`, `mail_draft_error`, job usage `mail_reply`.
3. **False "replied elsewhere"** (`agLeadReplied`): the OIH sync files the Sent Items copy of NRG Agent's own send as `draft_sent` and calls `/api/leads/replied`, which bumped last_contact_at and wrote "Replied from the OIH admin panel … the drafted reply was not needed". Fixed: a sent email approval for that client with the same subject within 6 h = our own send → logged `lead_replied_own_send`, nothing changed. Roozbeh's client 396 repaired (note 66 deleted, lead_json.replied removed).
4. **OIH inquiry status ended on Replied** (`worker.js` syncMailboxToInquiries, patch `_checks/patch_mail_sync_order.py`, markers MAIL-SYNC-ORDER): the sync read Inbox before Sent Items, so the activity went client_replied → replied although the client's email was the later one. Fixed: the two logInquiryActivity calls are deferred and written oldest-first across both folders. Smoke case "Mailbox sync order (2026-12-09)" fails on the old code, passes on the patched one (431/431).

**Deploys:** NRG Agent via `nrg-ai/scripts/deploy_worker.sh` (see `status_nrg_agent.md` for the build stamp and journey result). OIH half LIVE 943575e8 2026-12-09 (Roozbeh ran `_checks/deploy.sh`; pages 200, admin 401 signed out, first cron sync ok); inquiry 184's status needs a one-time manual move to Client Replied (the sync does not re-read old messages).

**Not covered yet:** the triage-retry path (`agMailRetryTriage`) does not draft; an email from an unknown sender still shows only as "Email from … · Reply" (the Reply tap drafts in chat); a dismissed draft lets the email row come back under Needs you.

Related: [[project_nrg_agent_lead_listing_bridge]], [[project_m365_mailbox_sync]], [[project_nrg_agent_app_team_leads]].
