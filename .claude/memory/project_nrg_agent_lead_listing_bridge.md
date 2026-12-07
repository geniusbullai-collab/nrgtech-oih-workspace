---
name: project_nrg_agent_lead_listing_bridge
description: 2026-12-07 NRG Agent website leads carry the listing (address, price, beds/baths, MLS®, photo, link) everywhere, write a chat card, come back via the recent_leads tool, a replied bridge marks drafts handled when the OIH admin answers, and Today "Needs you" rows open a sheet with edit/dismiss/handled/snooze/delete
metadata:
  type: project
---

# NRG Agent leads: listing kept, chat recall, replied bridge, Today sheets (LIVE 2026-12-07 build 15:38:14Z)

**What went wrong (Sue Fisher, OIH inquiry 182, 2026-12-06 22:24 Ottawa, showing request on MLS® X14222062 / 6120 Mcvagh Road):**
the OIH→NRG Agent webhook worked in real time (NRG rows 3 s after the inquiry), but (1) the structured listing details only went into the Haiku prompt; the to-do, the draft's context and the client record never named the listing or a link; (2) no chat message was ever written for a lead (push + Today row only), and the chat had no tool to fetch inquiries, so "bring it back" failed (find_clients did not surface it; the client-page "About Sue FISHER:" prefill got "isn't in your client list"); (3) Narges's reply from the OIH admin never reached NRG Agent, so draft 91 stayed "waiting"; (4) the FUB import overwrote the client's source 'website' with 'fub'; (5) Today "Needs you" rows had one button each. Chat history also shows only the last 60 messages.

**Fix (nrg-ai/src/b0_agent_app.js, b0_today.js, b0_agent_client.js, journey step "NRG Agent leads"):**
- `agLeadListing/agLeadRequest/agLeadLine`: listing parsed from `details` (listingId/mlsId/address/city/price/beds/baths/photo; url = lead.url or the feed's `listing_url` template); the "about" line ("Schedule a Showing · addr, city · $price · N bd M ba · MLS® X…") prefixes the draft context, the to-do notes (+ link + message), the client details note and the push; `ag_clients.lead_json` keeps the whole record (at, source, request, message, listing, url, external_id, approval_id, task_id, replied).
- Every lead writes an assistant chat message with a `lead` card (listing photo + link, message, status, "Open the draft on Today" / "Open client").
- Chat tool `recent_leads` ({name, days}) returns lead cards; the "About <name>:" prefill appends the record + latest inquiry; find_clients adds `last_inquiry`.
- `POST /api/leads/replied` (lead-key auth, email/phone + subject + via): waiting lead drafts → 'handled', lead to-dos → done, last_contact_at, `lead_json.replied`, a note, log `lead_replied_elsewhere`. OIH side: `_checks/patch_nrg_lead_bridge.py` (markers NRG-LEAD-BRIDGE) adds `url` to the lead post and calls the endpoint from `logInquiryActivity` on `draft_sent` (admin reply + Outlook sent).
- Approvals API: `edit` (subject/body, 409 when not waiting, subject frozen on ShowingTime refs) and `handled`; tasks API: edit title/notes/due date+time, status, `{status:"deleted"}`.
- Today: `agTodayNeeds` rows carry `client_id` (+ listing line for lead drafts, `approvals[].lead`); client `needRow` is a tap target → `needSheet` (draft: read/edit/send/rework in chat/handled/dismiss; to-do: edit/snooze/done/delete; text/WhatsApp/mail sheets with their actions). CSS lives inside the AG_APP_CSS template literal: no backslashes there.
- FUB upsert keeps a non-fub source.
- Journey step covers lead-in with listing, lead_json/context/notes/note/chat card, Today row + chat recall, replied bridge (+401/400), approval edit/handled, task edit/snooze/delete. Gotcha found on the first deploy: `agApprovalHandled` closes lead to-dos itself, so the replied endpoint must count/close the to-dos before the drafts loop (rolled back once, fixed, redeployed).

**Sue Fisher repaired live 2026-12-07** (7 D1 statements, scratch script, nothing sent): draft 91 handled + context prefixed, to-do 323 done (05:35:15Z = Narges's OIH reply, inquiry_activity 343), client 1901 source 'website' + lead_json with the X14222062 listing + replied via the OIH admin, 2 notes, 1 restored chat lead card, ag_events `lead_repaired`.

**OIH side LIVE 366fde13f43a1932 2026-12-07** (Roozbeh ran `_checks/deploy.sh`; pages 200, inline scripts parse, admin API 401 signed out).

**Still open:** signed-in click-through of the new Today sheet on app.nrgtech.ca (Roozbeh or Narges; the browser pane is not signed in); first real admin reply should show up as `lead_replied_elsewhere` in ag_events.

Related: [[project_nrg_agent_app_team_leads]], [[project_oih_nrg_agent_onboarding]], [[feedback_build_on_copy_not_root]].
