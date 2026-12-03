---
name: project-oih-open-items
description: Consolidated OIH open items as of the 2026-10-29 chat merge — Claude's unfinished work (IBP messaging reframe, vendor quotes, SimplyRETS emails, small fixes), what waits on Roozbeh/Narges (click-throughs, Google My Business enable, DKIM test, Search Console, Workers Paid decision, broker placeholders), and questions never answered
metadata:
  type: project
---

Single checklist distilled from all seven merged OIH chats (detail and context in `_claude-backup/chat-merges/2026-10-29-oih/HANDOVER.md` §2; the user's own 26-item list is `PENDING-FOR-ROOZBEH.md` in the project root, compiled 2026-10-16). Dates are when the item was last touched.

**Claude's side, not finished**
- Ideal Buyer Program messaging reframe (2026-11-03): directions A–D now written into proposal §5 + PDF for the team; Narges has not picked one; none applied to the site; on a pick update /buyers hero + credit section, FAQ opener, guide email, hub bands, proposal §5 ([[project-oih-ideal-buyer-program]]).
- IBP precedents: 5 programs "not opened"; more Ontario agents to search. Vendor quote requests unsent (send himself vs Gmail drafts unanswered); Feb media deadline 10 Jan 2027.
- Mailchimp vendor email still says "Home Valuation"//home-valuation (works via 301); new-site + vendor emails never confirmed sent; vendor CSV has 4 missing emails.
- Homepage "15 years" vs /narges "20 years" inconsistency; `inbound-reply-check` debug route still in worker.js.
- SimplyRETS: Cody's reply to the first email pending; Phase E email (condo corp number, building name, fee frequency) drafted, unsent; Phase 3 engine basement/garage pricing waits on sold-record coverage; zoning + school catchments on hold ([[project-simplyrets-compliance-upgrade]], [[project-home-facts-location-plan]]).
- Offered, not built: real 404 page; 4 /blog links to workers.dev; dead WP CSS/JS assets; homepage featured-listing block; Stittsville hub page; HAIPA returns tool; Due Diligence PDF + Cap Rate calculator; 9 remaining checklist PDFs; OG images for /buyers and /buyer-guide; branded sign-in sheet; Google Ads demographic targeting; Calendly reminders; FUB emailsCreated webhook; FUB lead-source rename; Performance Max; Ottawa River waterfront gap.

**Waiting on Roozbeh / Narges**
- 2026-10-29 CRM features: client heart → portal → inbox card → suggestions email; client recurring search → card → switch on; Occasions tab vs real FUB custom fields; one real Video Studio timeline render ([[project-oih-crm-features-2026-10]]).
- Home Evaluation: portal signup/login click-through; re-test 88 Richmond Rd #814; Narges runs one evaluation signed in (lost-lead cause unproven); decide Cloudflare Workers Paid $5/mo (also lifts KV 1,000 writes/day); Narges replaces the 4.5% placeholder rate in Admin → Account → Return Assumptions.
- Accounts: enable legacy Google My Business API (project 118310257966) then Claude re-tests; M365 DKIM header test then optional DMARC quarantine; Search Console add site + submit sitemap; decide Mail.ReadWrite for threaded replies; optionally remove old Outlook redirect/forwarding rules.
- Signed-in click-throughs never done: Meta Ads tab, Google Ads edit/delete, document attachments, View/Send report, per-entry Reply, Inbox status/Closed/Test cleanup, admin on a real phone, Google Business tab, Add Subscriber/Unsubscribe, HAIPA attachments, Log a Reply, HAIPA Google Ads advisor, Home Comparison Approve & Send, nightly engine self-check unattended.
- Brand: confirm videos play on desktop + pick placements; full-res photo originals from the photographer. Listings: Drive folder → Viewer; bathrooms 4 vs 3.5; test-fire the showing form. Print kit: hard proof, printer spec, registered title, RLP vector logo, brokerage approval; `/go/doorhanger` never curl-confirmed.
- IBP: broker's 19 terms placeholders before 1 Dec 2026; share artifacts with the broker; tracking phone number; six 360-plan questions; guide email in a real mail client; remove test leads #151/#152 from FUB/Mailchimp.
- Housekeeping: delete used Cloudflare tokens and rotate keys pasted in old chats; delete the named test leads (list in HANDOVER §2B).

**Never answered:** auto-send client-requested recurring-search results? HAIPA PDF auto-attach to drafts? change the default Reply subject? separate opt-in before the Home Evaluation request reaches Narges?

**How to apply:** when the user picks something up, do it in the merged OIH chat, then tick it here (edit this file) and in the topic's own memory file.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
