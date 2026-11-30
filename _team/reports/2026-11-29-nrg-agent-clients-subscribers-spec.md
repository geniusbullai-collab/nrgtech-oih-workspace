# NRG Agent: Clients list vs. newsletter subscribers, and duplicates (spec)

UI/UX for Rome, 2026-11-29. Spec only: no code changed, nothing deployed. Ships in the bundle AFTER the current final one, and builds on it: it assumes item 10 (archive/restore/delete, `archived_at`) is live. As of tonight `archived_at` is not yet in the live `ag_clients` schema.
Source: Narges's test 10, screenshot `_team/reports/2026-11-29-narges-nrg-agent-clients-list.webp`.
Brand: NRGTech light (bg #f6f7f9, teal #1f7d90, ink #13131a, Inter). Reuse the existing `.chips`, `.item`, `.pill`, `.hintbox` and `.linkbtn` styles. No new visual language.

---

## 1. Problem, with numbers (live D1, read-only, tenant 1 = OIH, users 3 Narges + 6 teammate, 2026-11-29)

| | rows |
|---|---|
| All clients | 1,757 |
| Mailchimp import (`kind=subscriber`, `stage=nurture`, `source=mailchimp`) | **1,233** (70%) |
| of which tagged `Agent` (other realtors on the newsletter list) | 1,207 |
| FUB clients | 523 (426 of them also carry the `Newsletter` tag, matched by email) |
| Manual / app | 1 |
| Real clients (everything that is not `kind=subscriber`) | **524** |
| The first 200 rows the list shows (`ORDER BY updated_at DESC LIMIT 200`) | **186 subscribers**, 14 real clients |
| Subscriber rows with any activity (deal, party, note, task, SMS, approval, document, alert, contact date, matched mail) | **0** |

The row's sub-line prints `kind · stage · areas`, so every one of those 186 reads "subscriber · nurture". The tag, which says what they are (Newsletter, Agent), is never shown.

**The same flood reaches the assistant, not just the screen:**
- Mail triage hands the model the first 60 clients by `updated_at` as "Known clients". Today 46 of those 60 are subscribers (`b0_agent_app.js` agTriageCall ~1895). The mail-sync window (~1951, `LIMIT 200`) that links a to-do to a client by email is 186/200 subscribers. A real client outside the window gets an unlinked to-do.
- `find_clients` with an empty query lists the 20 most recent: 6 of 20 are subscribers today.
- Today's "no contact in 10 days" list (~3085) qualifies every subscriber (never contacted, not closed). FUB rows are older so they fill the 8 slots today, but subscribers will surface as FUB clients get contacted.
- `agMcSync` sets `updated_at` on every matched row even when nothing changed, so each sync reshuffles the list.
- The list is also capped at 200 with no "more", so even with subscribers hidden Narges cannot reach all 524 real clients.

**The two "Ehsan" rows (ids 1806, 1807):** two different Mailchimp members, not a code bug. Both have a first name only (no LNAME in Mailchimp). One email is e…@gmail.com and the other is e…@hallmarkottawa.com: a personal address and a brokerage address. Both are tagged `Newsletter, New, Agent`, have express consent and no phone, and were created 111 ms apart in the same import run on 2026-11-12. The email dedupe worked as designed. It is almost certainly one realtor subscribed twice.

**Duplicate groups (tenant 1):**

| Match on | Groups | Rows | Make-up |
|---|---|---|---|
| lower(email) | **0** | 0 | the import dedupe holds |
| exact full name | **98** | 198 | 80 subscriber+subscriber, 11 FUB+subscriber, 7 FUB+FUB (different FUB ids) |
| same name AND same phone | 28 | | the strongest "same person" signal |
| phone (last 10 digits) | 85 | **611** | almost all shared office lines: one number is on 93 rows (17 email domains), another on 81 (40 domains) |

**Phone is not an identity on this list.** It is mostly brokerage switchboards. That is also a live risk today: `agTeamMatchClient` (b0_team.js ~32, web leads) and `agFubUpsert` (b0_agent_app.js ~1595) fall back to "first row with this phone". So a web lead or FUB contact who calls from a brokerage line can be attached to an unrelated subscriber.

**Merge or dedupe routes:** none exist. There is archive, unarchive and delete (b0_team.js `agClientArchiveApi`). `scripts/dedupe_fub_clients.sh` was a one-off delete by `fub_id`.

---

## 2. What "real client" means

A subscriber who became a lead must never vanish. So the rule is about activity, not the `kind` label alone:

**Subscriber-only** = `kind = 'subscriber'` AND `fub_id IS NULL` AND `last_contact_at IS NULL` AND no row in `ag_deals`, `ag_deal_parties`, `ag_notes`, `ag_tasks`, `ag_sms`, `ag_seller_listings` for that client.
**Client** = everything else, archived excluded as today.

Today this predicate returns exactly the 1,233 Mailchimp rows. The tables are tiny (68 tasks, 0 notes, 0 deals), so the NOT EXISTS checks cost nothing.

On top of that, **promotion keeps the label honest:**
- A web inquiry (`agLeadProcess`) on a subscriber sets `kind='lead', stage='new'`. Today it leaves `kind='subscriber'`.
- The FUB upsert already overwrites `kind` and `source` when it links by email. No change is needed there.
- `save_client` with a kind, and Clients → New for the same email, already update `kind`.
- The subscriber detail page gets a **Make a client** button: a kind picker that sets the kind and `stage='new'`.

---

## 3. List behaviour

### Decision: a "folder" row, not a new filter control

The header stays as it is: Clients · Deals, then search, then Mine · Team. Subscribers get one tappable row pinned at the top of the list. Tapping it opens the Subscribers list, with "‹ Back to clients", the same way Archived works since item 10.

Why not a third segment or chip:
- At 390 px, "Clients · 524 / Subscribers · 1,233 / Deals · 0" needs about 385 px against 358 px available. At 360 px it is worse. The row would scroll sideways and hide a chip.
- A Subscribers chip in the Mine · Team row mixes two meanings ("whose" and "what kind") in one control.
- The folder row adds nothing to the header. It moves no existing element, it is discoverable without scrolling 200 rows, and it is a 56 px touch target.

### Default view (390 px)

```
┌──────────────────────────────────────┐
│ [H] Clients                     (NS) │
├──────────────────────────────────────┤
│ (Clients · 524) ( Deals · 0 )        │  segment unchanged; the count is real clients only
│ ┌──────────────────────────────────┐ │
│ │ Search clients and subscribers   │ │  placeholder copy: Content
│ └──────────────────────────────────┘ │
│ Updated 2 min ago                    │
│ (Mine · 524) ( Team · 0 )            │  owner with teammates only; unchanged
│ ┌──────────────────────────────────┐ │
│ │ [mail icon] Newsletter subscribers│ │  folder row: mine scope, no query,
│ │ 1,233 from Mailchimp           ›  │ │  not archived, count > 0
│ ├──────────────────────────────────┤ │
│ │ Sara M.                      FUB │ │  real clients as today
│ │ lead · new · Kanata              │ │
│ ├──────────────────────────────────┤ │
│ │ …                                │ │
│ └──────────────────────────────────┘ │
│        [ Show more ]                 │  new: 200 per page
│ Archived · 3                         │  unchanged
└──────────────────────────────────────┘
```

### Subscribers view

```
│ ‹ Back to clients                    │  same .linkbtn as Archived
│ (Clients · 524) ( Deals · 0 )        │
│ [ Search subscribers              ]  │
│ ┌ hintbox ─────────────────────────┐ │
│ │ People on your Mailchimp          │ │  copy: Content
│ │ newsletter. They become clients   │ │
│ │ when they reach out or you make   │ │
│ │ them one.                         │ │
│ └───────────────────────────────────┘ │
│ ┌──────────────────────────────────┐ │
│ │ Ehsan                [Subscriber]│ │  .pill on the right, where FUB sits
│ │ Agent · e…@gmail.com             │ │  tags minus "Newsletter"/"New", then email
│ ├──────────────────────────────────┤ │
│ │ Ehsan                [Subscriber]│ │
│ │ Agent · e…@hallmarkottawa.com    │ │  (the app shows the full address)
│ ├──────────────────────────────────┤ │
│ │ Maya K.            [Unsubscribed]│ │  consent_type none → .pill.bad
│ │ Business Owner · m…@…            │ │
```

The email on the subscriber sub-line is what tells the two Ehsans apart. "nurture" is never shown for subscribers.

### Counts
- The Clients segment chip shows real clients, so `counts.mine` becomes real clients.
- The folder row shows `counts.subscribers`, in mine scope only. Every subscriber sits on the owner. A teammate sees no folder row.
- Archived keeps its count.
- While a search is running, the counts do not change, as the code behaves today.

### Search
- **Default view: searches everyone** in the scope (not archived). Real clients come first, then subscribers, each subscriber with its `Subscriber` pill. Typing "Ehsan" finds both Ehsans and labels them.
- **Subscribers view:** searches subscribers only.
- **Archived:** unchanged, searches archived only.
- Fields matched: name, email, tags, areas, kind. Phone digits too when the query has 4 or more digits. Today only name, areas and kind are matched, so an email lookup fails.
- The folder row hides while a query is typed.

### Detail page for a subscriber
- Header pill: "Newsletter subscriber · since 2026-11-12" (from `consent_note` or `created_at`).
- **Make a client** opens a kind picker, sets the kind and `stage='new'`, and the person moves to Clients.
- Possible-duplicate card: see §4.
- "‹ All clients" returns to the view the person came from (subscribers or clients).

### Accessibility
- The folder row is a `<button>`: name "Newsletter subscribers, 1,233", height at least 48 px.
- The pills are text, not colour alone.
- Focus goes to "‹ Back to clients" when the Subscribers view opens.
- 0 horizontal overflow at 390 px and 360 px.

---

## 4. Duplicates: rule and merge

**Matching signals, strongest first**
1. Same `fub_id`: already one row. Nothing to do.
2. Same lower(email), including stored aliases (see below): **automatic merge** at import time. Today there are 0 such groups, and this prevents new ones. This is the only automatic case.
3. Same full name (2 or more words, normalised case and spaces) with a different email: **suggestion only**. A card on the client's detail page reads: "Possible duplicate: Ehsan · e…@hallmarkottawa.com · Subscriber [Review]". A same phone as well raises it to "Likely the same person".
4. Phone alone: **never a signal** (office lines). First names alone (Ehsan) never auto-suggest. They show only when the email local parts are similar, and Narges reviews them.

**Where suggestions appear (recommended)**
- Only where at least one side is a real client.
- 11 FUB+subscriber groups today: these can be merged in the app.
- 7 FUB+FUB groups have two different FUB ids. The app refuses to merge them and says: "These are two contacts in Follow Up Boss. Merge them there; the next sync follows."
- 80 subscriber+subscriber pairs, Ehsan included: no suggestion. Both addresses are real Mailchimp members, both carry consent, and the pair sits out of the way under Subscribers. Narges can still merge from a subscriber's detail page if she wants to.

**What a merge keeps.** Survivor priority: real client over subscriber, then FUB-linked over not, then the older id.
- **id:** the survivor's. Repoint the loser's `client_id` in ag_deals, ag_deal_parties, ag_notes, ag_tasks, ag_documents, ag_sms, ag_approvals, ag_listing_alerts, ag_seller_listings, and `co_client_id` in ag_clients. Tech also checks JSON-held ids in ag_forms and ag_memory.
- **name:** the survivor's. Take the loser's only if the survivor has a single word and the loser has a full name.
- **email and phone:** the survivor's. Fill a blank one from the loser. Store the loser's in a new `ag_client_aliases (client_id, kind 'email'|'phone'|'fub_id', value)` table. **Without aliases the next Mailchimp sync re-creates the loser**, because it matches by email.
- **consent:** `none` wins from either side, keeping that note and date. Otherwise express beats implied beats unknown, with the winning note.
- **tags:** union. **details:** both, plus the line "Merged from <name> on <date>". **last_contact_at:** the later one. **created_at:** the earlier one.
- **kind and stage:** the survivor's. **fub_id:** the one that exists. Two different ones means refuse (FUB first).
- **holder:** different holders → owner only, and the survivor's holder stays. A member can merge only their own clients.
- **Confirmation:** an explicit tap (`confirm: true`), as delete works today. Never from the model alone.
- **Log:** `client_merged` with both ids and a JSON snapshot of the loser in `agLog`, so a merge can be undone by hand.
- **External systems:** Mailchimp and FUB are never changed.

**Importers must read aliases:** `agMcSync` (email), `agFubUpsert` (email, fub_id), `agTeamMatchClient` (email), and inbound mail matching.

**Prevention fix (do it in the same bundle as the list work):** in `agTeamMatchClient` and `agFubUpsert`, skip the phone fallback when that number is on 2 or more rows in the tenant. A shared line is not a person.

---

## 5. Changes for Tech, by file and function

### Part A: list and filter

**`b0_team.js`**
- New `agSubOnlySql(alias)`: returns the §2 predicate. Single source; everything below uses it.
- `agClientsScoped`:
  - `view=clients|subscribers` (default `clients`). Clients view: `AND NOT (subOnly)` when there is no `q`. With `q`: both, `ORDER BY (subOnly), updated_at DESC`. Subscribers view: `AND (subOnly)`.
  - Each row gets `subscriber: true|false`.
  - `counts.mine` = real clients; new `counts.subscribers` (mine scope).
  - `q` also matches `email`, `tags`, and phone digits.
  - Paging: `offset` plus `more: true`.
- `agTeamFindExtra`: exclude subscriber-only unless `q` is given; mark matches `subscriber: true`.
- `agTeamMatchClient`: phone fallback only for a number that is unique in the tenant.

**`b0_agent_app.js`**
- `agMcSync` (~1480–1495): no `updated_at` bump when the tags and consent are unchanged. The import itself is unchanged.
- `agLeadProcess` (~1151): promote `kind='subscriber'` to `lead` / `new`.
- `find_clients` (~2733): an empty query excludes subscriber-only. With a query, subscribers are included after the clients and marked `subscriber: true`. Update the tool description: "subscriber: true = newsletter-only, not a client yet; say so if you name them". Route the wording to AI Model.
- `agFindClient` (~2599): order real clients before subscriber-only, so `add_note` and `save_client` pick the client.
- Mail sync client window (~1951) and the triage "Known clients" (~1895): exclude subscriber-only.
- `agTodayData` stale list and counts (~3085): exclude subscriber-only.
- `agFubUpsert` (~1595): unique-phone-only fallback.

**`b0_agent_client.js`**
- `state.clientView`. `clientsUrl()` adds `&view=subscribers`. The `renderClients` cache check must compare `cached.view` as well as scope and archived.
- `drawClients`:
  - The folder row first in the list (conditions in §3).
  - The Subscribers view: back link, hintbox and search placeholder.
  - The row renderer: if `c.subscriber`, a right-hand `.pill` ("Subscriber", or "Unsubscribed" `.pill.bad`) and the sub-line "tags minus Newsletter/New · email". Otherwise unchanged.
  - "Show more" button.
  - The segment chip uses `counts.mine` as now.
- `renderClientDetail`: subscriber pill, **Make a client** (the kind picker posts to the existing client-update route), and back-to-origin view.

### Part B: duplicates

- **D1:** `ag_client_aliases` (created in the existing ensure-schema block), plus an index on `(value)`.
- **`b0_team.js`:**
  - `GET /api/clients/<id>/duplicates` returns candidates by the §4 rules.
  - `POST /api/clients/<id>/merge {other_id, confirm:true}` merges in one D1 `batch` and refuses the cases listed in §4.
  - `GET /api/clients/duplicates` (owner) returns grouped suggestions for a later review list. This is optional in phase B.
- **Importers:** alias lookups in `agMcSync`, `agFubUpsert`, `agTeamMatchClient` and inbound mail matching.
- **`b0_agent_client.js`:** the possible-duplicate card on detail, and a merge sheet. The sheet shows the two records side by side, what survives, "Consent: none wins" spelled out, and a Merge (confirm) button. Content writes the copy.

---

## 6. Test checks for the harness

**`scripts/journey_test.py`.** Live-safe: @nrgtech.ca records only, and each one is reported for cleanup.
1. `POST /api/clients/new {kind:'subscriber', email: journey-sub@nrgtech.ca}`. Then:
   - `GET /api/clients`: the row is absent and `counts.subscribers` ≥ 1.
   - `?view=subscribers`: present, with `subscriber:true`.
   - `?q=Journey Sub`: present, `subscriber:true`, listed after any client match.
2. Add a task linked to it. `GET /api/clients`: it is now listed (activity makes it a client).
3. A web lead (`/api/leads/in`, the test key) with a subscriber's email: kind becomes `lead`, and the person shows in the Clients view.
4. `counts.mine` equals the number of non-subscriber-only rows (a SQL cross-check in the local harness).
5. `?q=` with an email fragment finds the client.
6. Paging: `offset=200` returns the next page, and `more` is correct.

**Local harness** (`scripts/local_db.mjs` / `a2_local_server.mjs`; no Mailchimp calls):
7. A simulated Mailchimp pass with an unchanged member leaves `updated_at` alone.
8. `find_clients` with an empty query returns no subscriber-only rows. With the name, it returns them with `subscriber:true`.
9. The triage client window and the Today stale list contain no subscriber-only rows.
10. Phone fallback: two rows share a number, then a lead from that number creates a new client and does not attach to either.

**Merge** (local, plus one live step):
11. Two clients, same name, different emails: `/duplicates` lists the pair. Merge checks:
    - Without `confirm`, the merge returns 400.
    - With `confirm`, the survivor keeps union tags.
    - Consent `none` from the loser wins.
    - Tasks and notes are repointed and the loser row is gone.
    - An alias row is written.
12. A simulated Mailchimp pass with the loser's email matches the survivor through the alias and creates nothing.
13. Two different `fub_id`s give a 409 with the "merge in Follow Up Boss" text. A member merging a teammate's client gives a 404.

**Browser:**
14. At 390 px and 360 px, light theme:
    - The folder row is visible above the fold.
    - `scrollWidth == clientWidth`.
    - Touch targets are at least 44 px.
    - The Subscribers view and its back link work.
    - The pill is readable.
15. QA does the click-through on the PWA as Narges's tenant, read-only.

---

## 7. Size

| Part | Hours |
|---|---|
| A. List and filter: predicate, API view, counts, search fields, paging, promotion, sync `updated_at` fix, folder row, Subscribers view, pill, detail Make a client, find_clients / agFindClient / triage / Today exclusions, phone-fallback guard, tests 1–10 and 14 | **8–10 h** |
| B. Duplicates: aliases table, alias lookups in 4 matchers, `/duplicates` and `/merge` (transaction, refusals, snapshot), detail card and merge sheet, tests 11–13 | **9–12 h** |
| B2 (optional, later): owner review list of all suggestions | +3 h |

Part A stands alone and fixes what Narges saw. Part B can follow in the same or the next bundle.

---

## 8. Open questions for Roozbeh (with recommendations)

1. **1,207 of the 1,233 subscribers are tagged "Agent" (other realtors). Import them at all?** *Recommend: keep importing.* The consent record matters if Narges ever emails them from NRG Agent, and under Subscribers they are out of the way. The alternative is a setting to skip chosen Mailchimp tags.
2. **Should the Clients count include subscribers?** *Recommend: no.* "Clients · 524", with subscribers counted on their own row.
3. **Promote a subscriber to "lead" automatically when they send a web inquiry?** *Recommend: yes.*
4. **Merge subscriber-only pairs like the two Ehsans?** *Recommend: no automatic suggestion.* Both addresses are real Mailchimp members, and merging keeps both as aliases anyway, so the gain is small. Suggestions go only where a real client is involved (11 groups today). Narges can still merge by hand.
5. **Ship the phone-fallback guard with Part A?** *Recommend: yes.* It stops new wrong attachments to shared office numbers now, before any merge work.
6. **Add "Show more" so all 524 clients are reachable?** *Recommend: yes, in Part A.* Today the list stops at 200.

---

### Appendix: how the numbers were taken
These were read-only Cloudflare D1 queries (database `2be650e1…`) through a helper that sources `nrg-ai/scripts/env.sh` and refuses non-SELECT statements. No token was printed, and emails and phones were masked in SQL (first letter + domain, last 3 digits). The helper is at `/private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/8be6abe4-22de-47d1-a808-26c599cfbdd2/scratchpad/d1ro.sh`. Tech may copy it into `nrg-ai/scripts/` as a reusable read-only check.
Not verified: no live click-through of app.nrgtech.ca was done for this spec (it needs Narges's sign-in). The list behaviour above is read from the code and her screenshot. The wireframes are text only, and no HTML preview has been built yet.
