# Triage of Narges's 18-item list (Rome, 2026-11-29)

| # | Item | Status | Owner / next step |
|---|---|---|---|
| 1 | Active count regardless of list date | NEW BUG: NRG Agent says "active 63 (listed in that window)", i.e. the new-listing count. Should be the total active inventory | Tech subagent (NRG Agent market stats), offline; next NRG deploy |
| 2 | New listings 63–64 vs Market Watch 66 | INVESTIGATE: window/time-zone, "New Listing" definition (re-lists, extensions), feed lag | same |
| 3 | Sold conditional missing (MW: 30) | INVESTIGATE: does the SimplyRETS feed carry Pending/conditional statuses we can count honestly? Current rule: never print conditional counts the feed lacks | same |
| 18 | Market stats as a summary table, not property cards, unless asked | NEW: output-format change | same |
| 10 | Remove / close / archive a contact in NRG Agent | NEW feature (today: delete only by asking in chat) | same agent, offline |
| 4 | All NRG Agent CMAs visible in the admin | FIX BUILT (`_checks/patch_b5b_owner_docs.py`), awaiting OIH deploy; the 251 Tofino inquiry is in Inbox → Test. A "From NRG Agent" panel is optional item I in the admin-redesign plan | Roozbeh deploy; plan decision |
| 5 | Clickable MLS® links on CMA comparables | BUILDING: admin-redesign phase A (OIH). NRG Agent's own CMAs = separate small task (plan decision 6) | admin-redesign team |
| 6 | ShowingTime automation, feedback email at 2 h | BUILDING in chat 3; Roozbeh approved gated auto-send 2026-11-29; needs a real confirmed ShowingTime email | chat 3 |
| 7 | Password reset on OIH site | LIVE since 2026-11-24 (Forgot password? on /vow-access). She has no account under narges@ottawaidealhomes.ca and must create one first | Lux has told her |
| 8 | Dashboard mockup + NRG Agent Team mockup for "Wednesday's meeting" (2026-12-02?) | NEW: mockups due Tue 2026-12-01 | admin-redesign team (design) |
| 9 | Weekly seller reports | LIVE as drafts (record-only mode); her wording + extra content being built in chat 3 | chat 3 |
| 11 | Remove / close / archive an email from the OIH admin | NEW for the OIH admin inbox | admin-redesign team, as its own phase |
| 12 | Archive unread emails without opening | LIVE in NRG Agent (test item 7). For the OIH admin inbox: with item 11 | admin-redesign team |
| 13 | Deals Pipeline module | DECISION FOR ROOZBEH: she put it on hold on 2026-11-24 and now asks for it; per the 11-24 memo it lives in NRG Agent | Roozbeh |
| 14 | New admin dashboard mockups | IN PROGRESS: admin-redesign team (PLAN.md phases A–H) | admin-redesign team |
| 15 | Lead assignment to team members | LIVE in NRG Agent (test item 9: Change owner → Hand to them). Admin-side routing = later Team view | Lux points her to test item 9 |
| 16 | How to manage team members | LIVE in NRG Agent: More → Team (test item 8) | Lux points her to test item 8 |
| 17 | Clients vs Subscribers | ANSWERED in test guide item 10 | Lux points her to item 10 |
