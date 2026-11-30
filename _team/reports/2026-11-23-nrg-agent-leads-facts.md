# NRG Agent: team members, lead assignment, Clients vs Subscribers (Narges, 2026-11-23)

Client Success, 2026-11-24. Facts from `nrg-ai/src/b0_agent_app.js` / `b0_agent_client.js` (same code as the deployed `src/worker.live.js`), OIH `worker.js` (read-only) and live D1 SELECTs only. Nothing sent; nothing written to FUB, Mailchimp or D1.

## Q1. Adding or editing a team member
Facts
- Team card is in Set up: More → "Set-up checklist" (Open), or the "Set up NRG Agent · x of y done" banner, then the "Invite your team" item → Set up → Name + Email → "Add teammate" (client ~376–383).
- **Narges cannot do this today.** The item only appears when the tenant's plan allows more than one agent (app.js 749: `seg.maxAgents > 1`). Tenant 1 is `segment = solo` (D1: ag_tenants id 1). Solo = 1 seat (offer_2027.json). Tenant 1 is also deliberately excluded from the automatic plan sync (app.js 723: `tenant.id !== 1`). Her access is "internal" via the beta allowlist (app.js 7), not a paid Team plan. A direct invite call would refuse: "Seats are part of the Team and Brokerage plans" (app.js 799).
- If enabled (segment = team: 5 seats included, max 15): invite creates the user (role "member") and **emails the invitee automatically** via Resend (app.js 806–808: sign in at app.nrgtech.ca with that email and a 6-digit code; add to Home Screen; connect own calendar). The invitee gets in through the owner's access (app.js 186–190; owner "internal" counts), so no separate beta-gate entry is needed.
- Editing after invite: the owner can only **Remove** (app.js 813–822; signs them out, "records stay with your account"). No owner edit of name or role; role is always "member". The teammate can change their own name in the profile card at the top of More (`/api/profile`, client ~765). Fixing a wrong email = remove + re-invite.
- Members today: **only Narges** (D1 ag_users tenant_id 1: id 3, owner, last seen 2026-11-23 17:43 UTC).
- **Gap found:** the team card says "clients and connections are shared", but clients are stored and listed per user (`ag_clients WHERE user_id = ?`, app.js agClients; FUB, Mailchimp and website leads all land on the owner, app.js 1409 / agLeadInbound). A teammate today would open an empty Clients list. Tenant-wide connections (FUB, feed, texting, library) are shared; Outlook is per user. This must be fixed before OIH adds anyone (Tech).

## Q2. Assigning a lead to a team member
Facts: nothing in the app assigns. `ag_clients.user_id` = who created it; every import and web lead goes to the owner. The FUB "Assigned to" field is shown read-only on FUB contacts (client ~665) but not used. The public Team plan promises "lead routing" (offer_2027.json team summary; a2_site.js 636, 741), so this is a product commitment, not only an OIH wish.
What a 2–5 person team expects: owner assigns (or a rule does), the member sees the lead on their Today and Clients with a to-do and a drafted first reply, the owner still sees everything and can reassign.
Options for Roozbeh (uiux designs whichever he picks):
1. **Owner assigns by hand, owner sees all.** One "Assigned to" on each client; members see only theirs. Simple and private; leads wait for the owner to tap, which is slow after hours.
2. **Shared team list, assignment is a label.** Everyone sees every client; "assigned to" is a filter. Fastest to build, suits a close 2–3 person team; no privacy between agents, risk of two agents calling the same lead.
3. **Rules (round robin, by area or type) or follow FUB's "Assigned to".** Automatic, matches the "lead routing" promise, and FUB already holds assignments for OIH. Most work (rules screen, FUB write-back), and wrong rules misroute silently.
Client Success suggestion: 1 now (with owner sees all), 3 as the Team-plan feature later. Decision is Roozbeh's.

## Q3. Clients (app) vs Subscribers (admin) and Jack Smith
(a) What the app writes: every route (chat `save_client` app.js 2443–2462, website lead-in `agLeadProcess`, FUB/Mailchimp imports) writes **only to NRG Agent's own D1 table `ag_clients`**. There is no code that writes a person to FUB or Mailchimp (grep: only GET calls; app.js 624 and 1319 "FUB stays the system of record; nothing is written back"). The Clients screen has no add form; adding is through Chat.
(b) What the admin Subscribers tab lists (OIH worker.js 32731–32736, 29089–29125): tabs All / Occasions / Follow Up Boss / Mailchimp / Website. It reads live from FUB and Mailchimp (cached 6 h in app_state) plus the OIH site's own `subscribers` table, merged by email. It never reads NRG Agent. So an app-only contact cannot appear there. OIH's own website forms do reach FUB (`syncToFollowUpBoss`, worker.js 1304, POST /v1/events), which is why website leads show in both places.
"FUB tag" = the grey "FUB" marker on the app's client list, shown when `source = 'fub'` (client 643). Jack has none because he was never in FUB.
(c) Jack Smith (D1 ag_clients id 1828, user 3): created 2026-11-20 01:52:54 UTC (19 Nov, 8:52 pm Ottawa) by chat ("Can you add jack smith ti my database and add a note that i need to call hime tomorrow", message 762, Haiku, tools save_client + add_task). Email null, phone null, kind lead, stage new, source null, no consent, no notes; one to-do "Call Jack Smith" due 2026-11-20, already marked done. He is the only app-created client of her 1,754 (521 FUB, 1,232 Mailchimp). Verdict: **looks like a test** (generic name, no contact details, typed during an evening of trying features), but only Narges can say. Either way he cannot go to FUB or Mailchimp as he stands: no email or phone, no consent.
(d) Sync rule, per Roozbeh's decision (2026-11-24, via Rome): every contact added in NRG Agent is also created in FUB; Mailchimp only with express consent. Proposed detail for Tech:
- FUB: create via POST /v1/events (same pattern as the OIH site) with **source "NRG Agent"** (matches the existing "OIH Website — …" source style) and **tag "NRG Agent"** (OIH tags are Title Case words: Newsletter 426, Friend 161, investor 111, Business Owner 73, Past Client 48, Ottawa Realtor 30, Agent 24 …; no "NRG Agent" tag exists, so it is unambiguous).
- Only when the contact has an email or phone (same rule as web leads). A name-only contact stays app-only with a "needs email or phone to sync" note.
- When express consent is recorded, also add tag **"CASL Express Consent"**: the app's FUB import already treats tags matching casl/consent/express as express consent (app.js 1342), so the consent survives the round trip. No consent tag otherwise; nothing marketed.
- Save the returned FUB id on the app row, so the next FUB sync updates it instead of duplicating it (agFubUpsert would otherwise match by email and flip it to source "fub", acceptable but untidy).
- Mailchimp: add only with express consent, with the consent note as the merge note; never for implied/unknown.
- Appearance in admin Subscribers: after the FUB write, within the 6-hour cache (or on refresh).
- Needs a brief to Tech; also a write permission check on OIH's FUB key in NRG Agent (it was connected read-only).

## DRAFT answers for Narges (not sent; Rome/Lux to deliver)
Q1, team members
- Today: Your NRG Agent is set up for one person right now, so the "Invite your team" step does not show yet. Roozbeh is switching your account to the team version first. Nothing for you to do yet.
- After the change: tap More, then Set-up checklist, then "Invite your team". Type their name and email and tap Add teammate. They get an email telling them to open app.nrgtech.ca, type their email and enter the 6-digit code we send. To change someone, tap Remove and add them again; they can fix the spelling of their own name in More. [Seats on your plan: PLACEHOLDER, Roozbeh to confirm]
Q2, assigning leads
- Today: Not yet. Every new lead comes to you, and only you see your clients.
- After the change: [PLACEHOLDER, Roozbeh's choice of option 1/2/3] For example: on any client you tap "Assign to" and pick a teammate; they see the lead on their Today with a reply ready, and you still see everyone.
Q3, Clients and Subscribers
- Today: Yes, they are two different lists. Subscribers in your admin shows the people in Follow Up Boss, Mailchimp and your website. Clients in NRG Agent is the app's own list: it brings people in from Follow Up Boss and Mailchimp, but people you add in the app stay in the app. That is why Jack Smith shows in the app and not in the admin, and why he has no FUB mark. Jack also has no email or phone saved; was he a real lead or a test? If he is real, tell NRG Agent his email or phone.
- After the change: Anyone you add in NRG Agent with an email or phone will also be created in Follow Up Boss, marked "NRG Agent", and will show in Subscribers within a few hours. They go to your Mailchimp newsletter only if they told you yes to emails, and you tell the app so. You will not need a separate Clients list in the admin.
