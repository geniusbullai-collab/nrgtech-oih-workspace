# NRG Agent: leads and team (Narges's questions Q1–Q3, 2026-11-23)

_Chat 2, Rome. LIVE 2026-11-25 00:26 UTC (build 2026-11-25T00:26:08Z); OIH tenant 1 switched to Team (logged staff form) 2026-11-25 ~00:40 UTC; FUB write-back still OFF. Facts: `_team/reports/2026-11-23-nrg-agent-leads-facts.md` (client-success). Engineering: `_team/reports/2026-11-23-nrg-agent-app-tech-findings.md`. UX: `_team/reports/2026-11-23-nrg-agent-app-ux-spec.md`. Decisions: `_team/briefs/2026-11-23-narges-feedback/02-decisions.md`._

## Summary
| # | Question | Today (before) | Built in chat 2 | Needs Roozbeh |
|---|---|---|---|---|
| Q1 | Add or edit a team member | Hidden: OIH tenant 1 is a one-seat "solo" tenant and plan sync skips tenant 1; only Remove existed, no rename | Team page under More (invite, rename, re-send invite, remove; removed member's clients return to the owner); staff plan-size select on Admin → Customers; tenant-1 exception kept | Decided: OIH → Team, 5 seats, no charge. After deploy, staff switches tenant 1 to Team on Admin → Customers |
| Q2 | Assign a lead to a team member | Not possible; every client belongs to whoever created it; imports and web leads go to the owner | Hand-over: owner taps Owner → Change on a client; client + open to-dos, notes, waiting drafts, listing alerts move to the member; member sees "Assigned to you" on Today; owner sees Mine / Team on Clients; imports and web leads update a handed-over client where it is (no duplicates) | Decided: hand over. Open: should deals follow the client? (forms chat; today they stay with their creator). Automatic routing rules (round robin, by area) = later Team-plan feature |
| Q3 | Clients (app) vs Subscribers (admin), FUB tag, admin Clients list | Separate lists. The app reads from FUB/Mailchimp but never writes back; the admin Subscribers tab reads FUB + Mailchimp + the website, never NRG Agent | New app contacts with an email or phone are created in FUB (source + tag "NRG Agent", plus "CASL Express Consent" when express; dedupe on); Mailchimp only with express consent, never re-subscribes; website leads skipped (the OIH site already sends them to FUB). Behind a per-tenant switch, OFF until turned on | Decided: yes, write to FUB. Needed: the go to switch it on for OIH after deploy (first push also tells us whether her FUB key may add people). No separate admin Clients/Leads list needed: app contacts reach Subscribers through FUB |

## Jack Smith
Client 1828, added by chat on 19 Nov at 8:52 pm ("add jack smith to my database…"), no email, phone or consent; his to-do is done. He is the only client she created in the app. Looks like a test; left in place for Narges to keep or delete. As he stands he cannot sync anywhere (no email or phone).

## Plain-language answers for Narges (draft; Roozbeh or Lux delivers, after the deploy is live)

**1. Adding or editing a team member**
Your NRG Agent was set up for one person, so the team screen was hidden. We have switched your account to the team version with 5 seats. Tap More, then Team. Tap Invite, type their name and email. They get an email telling them to open app.nrgtech.ca, type their email and enter the 6-digit code we send. To fix a name, tap Manage next to the person and choose Rename. Remove takes them off your team, and any clients they had come back to you.

**2. Giving a lead to a team member**
Yes. Open the client, tap Change next to Owner, pick the teammate and tap Hand to them. The client moves to their list with the notes, open to-dos and drafts that go with them, and shows on their Today as "Assigned to you". Emails stay in the mailbox they arrived in. You still see every teammate's clients: on Clients, tap Team.

**3. Clients in the app and Subscribers in the admin**
They were two different lists. Subscribers in your admin shows the people in Follow Up Boss, Mailchimp and your website. NRG Agent brought people in from those, but people you added in the app stayed in the app. That is why Jack Smith showed in the app but not in the admin, and had no FUB mark.
We have built the link so that anyone you add in NRG Agent with an email or phone number is also created in Follow Up Boss, marked "NRG Agent", and shows in Subscribers within a few hours. Roozbeh switches it on shortly; anyone you add before then is sent across when it starts. They join your Mailchimp newsletter only if they said yes to emails and you tell NRG Agent so. You do not need a separate Clients list in the admin.
Jack Smith has no email or phone saved. If he was a test, ask NRG Agent to delete him. If he is a real lead, tell NRG Agent his email or phone and he will go to Follow Up Boss too.
