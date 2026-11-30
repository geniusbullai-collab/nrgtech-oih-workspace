# Seller automations: UX spec (F1 showing feedback, F2 weekly seller report)

_UI/UX for Rome, 2026-11-24. Project: NRG Agent PWA (app.nrgtech.ca), phone first, user = Narges. No code. Every visual reuses components that already exist in `nrg-ai/src/b0_agent_client.js` (classes `.card`, `.k`, `.t`, `.sub`, `.body`, `.list`, `.item`, `.pill ok|warn|bad`, `.btn`, `.btn.pri`, `.row-btns.tap`, `.chips/.chip.on`, `h2.sec`, `.hello`, `.summary`, `.back`, `.field`, `.prog`, `.empty`, `.msg.err`). Text in `{content: …}` is a slot for Content to write; the sample words next to it only show the intent and length._

Preview of the key screens: `_team/reports/previews/2026-11-23-seller-automations.html` (static, 390 px phone frames, light theme, built from the app's own CSS tokens).

---

## 0. What I checked, and what I found in the current app

**Verified in a browser** (local harness `nrg-agent-local`, port 8791, test user `deals.owner@example.com`, 390 x 844, `document.visibilityState = "visible"`, light and dark):
- Today renders the "Waiting for you" list with Send / Edit in chat / Dismiss. 0 px horizontal overflow at 390 px.
- The client profile of a seller (Tom Henderson) shows Deals (a **Sell** deal, 41 Oak Rd, with a listing-expiry to-do), Documents, To-dos, Notes. This is where seller updates belong.
- I added one sample draft to the local database to see the approval row, then deleted it. No other data changed. Nothing was sent.

**Not verified:** a real ShowingTime email (none exist yet), the installed PWA in standalone mode, a real phone.

**Findings that affect this spec, ranked by impact**

| # | Where | What Narges experiences | Why it matters | Fix |
|---|---|---|---|---|
| 1 | Today → Waiting for you | Send, Edit in chat, Dismiss are **38 px tall** (measured). | F1 and F2 put more drafts in this list; a missed tap sends or dismisses the wrong thing on a phone. | Use `row-btns tap` on approval rows (the deal page already does, 44 px). Apply to every new card in this spec. |
| 2 | Today → Waiting for you | Every draft looks the same ("Email to Tom Henderson" + context line). | Feedback asks to *other agents* and reports to *her sellers* will sit next to web-lead replies; she has to read each body to know what it is. | Add an eyebrow (`.k`) per draft type: "Showing feedback", "Seller report", "Lead reply". |
| 3 | Approvals model (`ag_approvals`) | Drafts have no attachment field. | The weekly report must go out with its PDF attached. | Tech: add `attach_json` (and `deal_id`, `kind_detail`) to approvals. |
| 4 | Back links (`.back`) | 36 px tall. | Below target on every sub-page, including the new Showings view. | Min-height 44 px on `.back`. Small CSS change, app-wide. |
| 5 | Autopilot (More) | One global "after hours" switch, explained as "the only automatic client message". | Per-listing autopilot changes that promise; the More card copy must say so or it becomes untrue. | Update the Autopilot card copy (Content) when F1/F2 ship; list each listing with autopilot on. |

---

## 1. Where a "seller listing" lives

### Decision proposed: a listing is a **Sell deal**, not a new record
The app already has the right record: `ag_deals` with `kind = 'sell'`, `client_id` (the seller), `property_address`, `property_mls`, the sellers as `ag_deal_parties` (role seller / co_seller, each with email), a listing term (`term_start`, `term_end`) and a deal page. Tom Henderson's 41 Oak Rd is exactly this. So:

- **An active listing** = a Sell deal whose status is not `closed` or `dead`.
- **Seller updates** (F1 + F2) are switched on **per Sell deal**. The client's `kind = seller` alone is not enough (FUB marks many past sellers as "seller").
- **MLS® number is required** to switch on the weekly report (competing listings, nearby sales and the listing's own status come from the feed). F1 can run without it (address match).

### How Narges tells the app (smallest flows)

**Path A, explicit (one tap + confirm), from three places that already exist:**
1. Deal page of a Sell deal → new card **"Seller updates"** with one primary button **Turn on**.
2. Client profile → Deals row of a Sell deal → same card is on the deal page (one more tap).
3. Chat: "send Tom a weekly report every Monday" → the agent saves/finds the Sell deal and returns a **Seller updates card** with Turn on.

Turn on opens **Screen S1** (one screen, prefilled, one Save). If the deal has no MLS® number, S1 shows that one field first.

**Path B, suggested by the app (never switched on by itself):**
When a showing email arrives for an address or MLS® number that matches an active Sell deal **without** seller updates on, Today shows a **confirm card** (Screen S0). If it matches no deal at all, the card offers to start one.

**Recommendation:** ship both; Path B only ever *suggests*. It is the natural on-ramp (the first showing email arrives within days of listing) and costs nothing to ignore. Auto-enabling without a tap is rejected: the report goes to her client.

### S0 – Suggestion card on Today (Path B)
```
WAITING FOR YOU
┌──────────────────────────────────────────────┐
│ NEW LISTING?                         (.k)    │
│ 41 Oak Rd, Barrhaven                  (.t)   │
│ A showing was booked here for Thu 3:00 pm.   │
│ Is this your listing for Tom Henderson?      │
│ [ Yes, set up seller updates ]  [ Not mine ] │
└──────────────────────────────────────────────┘
```
- Matched deal → "Is this your listing for {seller}?"; unmatched → "Start a listing for this address?" and Yes opens the existing chat flow with "Start a sell deal for 41 Oak Rd, MLS® X…" prefilled.
- "Not mine" stores the address as ignored (no more cards for it). The showing is still logged.
- {content: card wording, both variants}

### S1 – Seller updates settings (deal page → Turn on)
Full sub-page, same pattern as the deal Fill page (`.back`, `.hello`, `.field`, block buttons).
```
‹ 41 Oak Rd
Seller updates                                   (.hello)
41 Oak Rd, Barrhaven · MLS® X1234567             (.summary)

SHOWING FEEDBACK                                 (h2.sec)
[x] Ask the showing agent for feedback
    2 hours after each showing
[ ] Send it by itself (autopilot)                 ← off by default
    {content: one-line consequence}

WEEKLY REPORT
[x] Weekly report to the sellers
    Day   [ Monday v ]   Time [ 8:00 am v ]
[ ] Send it by itself (autopilot)                 ← off by default
    {content: one-line consequence}

WHO RECEIVES THE REPORT
[x] Tom Henderson · tom.h@example.com
[x] Anne Henderson · anne.h@example.com          (co-seller, from deal parties)
[x] Copy me (narges@…)
+ Add another email

LANGUAGE   [ English v ]                          (Persian: see decision D4)

[ Save ]                                         (.btn.block.pri)
[ Cancel ]                                       (.btn.block)
Nothing is sent by saving. You'll see every draft before it goes, unless you turn on autopilot above.
```
- Checkbox rows are full-width `<label>` rows, min-height 44 px (the More → brief card pattern, made taller).
- Recipients come from the deal's seller/co-seller parties and the client record; a seller with consent `none` or a CRM placeholder email (`agPlaceholderEmail`) is shown unchecked and disabled with the reason.
- Turning on an autopilot box asks once with a native confirm: {content: "Send weekly reports to Tom and Anne without asking you first?"}.
- After Save: back on the deal page, the Seller updates card shows the state (below).

### Seller updates card on the deal page (state after setup)
```
SELLER UPDATES                                      (.k)
Feedback asks: on, waits for your tap   (pill ok / pill warn "autopilot")
Weekly report: Mondays 8:00 am, waits for your tap
Showings this week: 3 · feedback 1
[ Showings ]  [ Settings ]                          (.row-btns.tap)
```
Same card appears under the Sell deal row on the client profile (Section 4 below), so it is reachable in two taps from Clients.

### Settings model

Per listing (one row per Sell deal; Tech names the table, e.g. `ag_listing_updates`, `deal_id` as key). User-level defaults live in `ag_users.settings_json` next to `brief_time`.

| Setting | Type | Default | Where she changes it | Notes |
|---|---|---|---|---|
| `feedback_on` | bool | on (when set up) | S1 | Off = showings still logged, no drafts. |
| `feedback_delay_min` | int | 120 | not exposed in v1 | Measured from the showing **end** time (start + 30 min when no end). |
| `feedback_autopilot` | bool | off | S1 (with confirm) | Off = draft waits for a tap. |
| `quiet_hours` | user-level | 9 pm to 8 am | not exposed in v1 | A feedback ask due in quiet hours is drafted then, sent/surfaced at 8 am. |
| `report_on` | bool | on (when set up) | S1 | Needs `property_mls`. |
| `report_day` | enum Mon..Sun | Monday | S1 | |
| `report_time` | enum, 30-min steps 6:00–10:00 am | 8:00 am | S1 | Drafted 1 h before (see F2 timing). |
| `report_autopilot` | bool | off | S1 (with confirm) | |
| `report_autopilot_hold_min` | int | 120 (decision D3) | not exposed | Autopilot sends at report time + hold unless she edits or skips. |
| `recipients` | list of {name, email, source: party / client / manual, on} | all sellers with email + consent | S1 | |
| `cc_me` | bool | on | S1 | CC to the agent's own Outlook address. |
| `language` | `en` / `fa` | `en` | S1 | `fa` only if D4 = yes. |
| `paused_until` | date | null | Showings view menu "Pause this week" | For offers week, conditional period, etc. |
| `stopped_reason` | auto | null | — | Set when the deal turns firm/closed/dead: both automations stop and Today says so once. |

Per showing (Tech: e.g. `ag_showings`): `deal_id`, `start_at`, `end_at`, `agent_name`, `agent_email`, `agent_phone`, `brokerage`, `source` (`mail` + `mail_id` / `manual` / `chat`), `status` (see F1 states), `approval_id`, `feedback_text`, `feedback_at`, `feedback_source` (reply / showingtime / manual), `in_report` (bool, default on), `parse_note`.

---

## 2. F1 – Showing feedback ask

### The timeline Narges sees
| When | What appears | Where | Push |
|---|---|---|---|
| Showing email arrives (booking or confirmation) | Showing row "Thu 3:00 pm · Sam Lee (Royal LePage)" | Today → **Showings** section (new, right after Calendar) and the listing's Showings view | No push for a booking. Batched into the morning brief: "3 showings booked at 41 Oak Rd today". |
| Showing time passes | Row moves to "Done · asking at 5:30 pm" | Showings view | — |
| Showing end + 2 h | **Draft** in Waiting for you (eyebrow "Showing feedback") | Today, plus a chat message with the same card | Yes (copy below) |
| Autopilot on | Sent by itself; a line in the Showings view "Asked 5:30 pm (autopilot)" | Showings view; evening wrap lists them | No push per send; evening wrap line "Asked 3 agents for feedback" |
| Feedback comes back | **Feedback card** in Waiting for you (eyebrow "Feedback in") | Today, Showings view | Yes |
| Cancelled showing | Row struck through "Cancelled"; any waiting draft is withdrawn | Showings view | No |

### F1-1 Today, Showings section (on a day with showings)
```
SHOWINGS · 41 OAK RD                                    (h2.sec; one section per listing, max 2 listings shown, then "+1 more listing")
┌─────────────────────────────────────────────────────┐
│ 11:00 am  Priya Gill · Engel & Völkers   Done       │  (.item: .due time, .t agent, .sub brokerage, pill)
│ 3:00 pm   Sam Lee · Royal LePage        Booked      │
│ 6:30 pm   Agent's email missing          Check  >   │  (pill warn; tap → F1-5)
└─────────────────────────────────────────────────────┘
  See all showings ›                                    (link to Showings view)
```
- Tap a row → Showings view scrolled to that showing, details expanded.
- On days with no showings the section is not rendered (no empty state on Today; the Showings view has its own).

### F1-2 The draft (Waiting for you row, and the same as a chat card)
```
┌─────────────────────────────────────────────────────┐
│ SHOWING FEEDBACK · 41 OAK RD                 (.k)   │
│ Email to Sam Lee · Royal LePage              (.t)   │
│ Showed today 3:00 pm                         (.sub) │
│ Subject: 41 Oak Rd: how did it go?           (.sub b)│
│ {content: feedback-ask body, ≤ 90 words, 3 short    │
│  questions max, sign-off + signature}        (.body)│
│ [ Send ]  [ Edit in chat ]  [ Skip ]   (.row-btns.tap)│
│ To sam.lee@… · CC none · signature added      (.sub)│
└─────────────────────────────────────────────────────┘
```
- **Send**: the existing confirm pattern (`window.confirm("Send this email to Sam Lee?")`), then "Sent" inline. One confirm per send stays, as today.
- **Edit in chat**: existing behaviour (goes to Chat with "Rework the feedback ask to Sam Lee for 41 Oak Rd"); the reworked draft returns as a draft card with Send. The original row stays until the new one is sent or skipped (today's code dismisses first; for F1 keep the row so nothing is lost if she leaves chat).
- **Skip** (replaces "Dismiss" for this type): no confirm, undo for 5 s in the `.note` line ("Skipped. Undo"). Marks the showing "No ask sent".
- Collapsed body: show the first 3 lines with "Show all" so three drafts fit on one screen; full body on tap.
- Several asks at once (busy Saturday): each is its own row; no "Send all" (bulk sends always ask, per the autopilot rules). The Showings view offers "Review 4 drafts" which steps through them one per screen (same pattern as F2-2).

### F1-3 Feedback back
```
┌─────────────────────────────────────────────────────┐
│ FEEDBACK IN · 41 OAK RD                      (.k)   │
│ Sam Lee · showed Thu 3:00 pm                 (.t)   │
│ "Buyers liked the kitchen, found the            │
│  basement dated. Price feels high vs 37 Oak."   (.body)│
│ [x] Include in Monday's report               (label)│
│ [ Share with Tom now ]  [ Done ]       (.row-btns.tap)│
└─────────────────────────────────────────────────────┘
```
- Sources: a reply to the ask (Outlook sync matches the conversation id), a ShowingTime "feedback received" email, or Narges typing it ("Sam said they loved the kitchen" in chat → saved on that showing).
- "Share with Tom now" creates a seller draft (normal draft card, waits for a tap even with report autopilot on, decision D5).
- The verbatim quote is stored; what goes to the seller is decided in the report draft (Narges can edit).

### F1-4 Manual "add a showing" (needed now: no ShowingTime samples yet)
Three entry points, one form:
1. Showings view → **+ Add a showing** (top right of the list, `.btn`).
2. Chat: "Showing at 41 Oak tomorrow 3 pm, Sam Lee, sam@lee.ca" → showing card with "Saved · ask goes out 5:30 pm tomorrow" and Edit.
3. Forwarding a showing email into chat (paste) → same parse as the mail path.

```
‹ 41 Oak Rd showings
Add a showing                                    (.hello)
Date        [ Thu, Nov 26  ]   (type=date)
Start       [ 3:00 pm ]  End [ 3:30 pm ]  (type=time; End optional)
Agent name  [ Sam Lee ]
Agent email [ sam@lee.ca ]   (type=email, autocapitalize off; optional, but no ask without it)
Brokerage   [ Royal LePage ] (optional)
[x] Ask for feedback 2 hours after         (pre-ticked when feedback_on)
[ Save showing ]                            (.btn.block.pri)
{content: "No email? Save it anyway; you can add it later."}
```
- Listing picker only when opened from chat or Today without a listing context: chips of active listings (`.chips`), one tap.
- Past date allowed (logging a showing that already happened): the ask is drafted immediately if end + 2 h has passed, and the form says so.

### F1-5 Parse failed and other error states
All of these are rows in **Waiting for you** with a warn pill, never silent.

| State | Card text (slot) | Actions |
|---|---|---|
| Showing email read, agent email missing | {content: "I saw a ShowingTime email for 41 Oak Rd (Thu 3:00 pm) but couldn't read the agent's email."} | **[ Add email ]** (inline `.field` type=email + Save) · **[ Open email ]** (Outlook web link) · **[ Skip ]** |
| Email looks like a showing but nothing could be read | {content: "This looks like a showing notice, but I couldn't read the address or time."} + subject line | **[ Add it myself ]** (opens F1-4 prefilled with what was read) · **[ Open email ]** · **[ Not a showing ]** |
| Address matches no active listing | S0 card ("Start a listing for this address?") | Yes · Not mine |
| Two listings could match | "Which listing is this showing for?" + chips of the candidates | chip tap = choose |
| Outlook not connected | Showings view empty state: {content: "Connect Outlook so I can see ShowingTime emails. Until then, add showings yourself."} | [ Connect Outlook ] · [ Add a showing ] |
| Send failed (Outlook/Graph error) | Draft stays, `.note` red "Couldn't send: {reason}. Try again." | Send (retry) |
| Showing cancelled after draft made | Draft withdrawn, row in Showings view "Cancelled · ask not sent" | — |
| Same agent, same listing, second showing within 7 days | Draft is made but eyebrow says "Second showing" and the body is the second-visit variant | normal |

Parse-quality rule for autopilot: autopilot sends only when the address matched a listing **and** the agent email came from the email itself (not guessed). Anything uncertain falls back to a tap, and the card says why ({content: "Waiting for you because I wasn't sure about the agent's email."}).

### Push notifications (F1)
| Trigger | Title | Body | Opens |
|---|---|---|---|
| Draft ready | {content} e.g. "Feedback ask ready" | {content} e.g. "41 Oak Rd · Sam Lee showed at 3:00. Tap to send." | `?tab=today` scrolled to the row |
| Feedback in | {content} e.g. "Feedback on 41 Oak Rd" | {content} e.g. "Sam Lee: Buyers liked the kitchen…" (first 80 chars) | `?tab=today` |
| Parse failed | {content} e.g. "Showing needs a hand" | {content} e.g. "41 Oak Rd, Thu 3:00: agent email missing." | `?tab=today` |
Batching: at most one push per 15 minutes per listing; later events in the window are merged ("3 feedback asks ready"). No pushes in quiet hours; they go into the morning brief.

---

## 3. F2 – Weekly seller report

### Timing
- Report data is gathered and the draft (email + PDF) is made **1 hour before** `report_time`, so it is waiting when she wakes up.
- Tap mode: draft waits in Today until she sends or skips. If untouched by end of day, it stays, with a `.due hot` "Not sent yet" label; next week's draft replaces it (the old one is marked "Not sent").
- Autopilot mode: draft appears at the same time with "Sends by itself at 10:00 am" (report time + hold, D3). Editing or opening Edit in chat pauses the auto-send for that report; Skip cancels it.

### F2-1 The Monday card on Today
One grouped card, not one row per seller, placed **at the top of Waiting for you**:
```
┌─────────────────────────────────────────────────────┐
│ SELLER REPORTS · MONDAY                       (.k)  │
│ 3 reports ready to review                     (.t)  │
│ 41 Oak Rd · Tom Henderson       3 showings  ✓       │
│ 9 Birch Cres · Lee family       0 showings          │
│ 220 Main St #4 · R. Patel       5 showings  !       │  (! = data warning, F2-5)
│ [ Review reports ]                    (.btn.block.pri)│
└─────────────────────────────────────────────────────┘
```
- With one report the card is the report itself (F2-2 inline). With autopilot on for some, their lines read "Sends 10:00 am" with a pill.

### F2-2 Review, one seller at a time (stepper)
A sub-page reached from the card (pattern: deal Fill page + `.prog`):
```
‹ Today                                    1 of 3
═══════════░░░░░░░░░░░░                    (.prog)
41 Oak Rd · Tom Henderson                  (.hello, smaller)
To tom.h@…, anne.h@… · CC you              (.sub)

┌ EMAIL ─────────────────────────────────────────────┐
│ Subject: Your week at 41 Oak Rd (Nov 17–23)        │
│ [rendered email preview, first ~12 lines]          │
│ Show the whole email ›                             │
└────────────────────────────────────────────────────┘
┌ ATTACHED ──────────────────────────────────────────┐
│ Weekly report · 41 Oak Rd · PDF · 2 pages · 180 KB │
│ [ Open PDF ]                                       │  (in-app viewer with Close, see B8)
└────────────────────────────────────────────────────┘
[ Send to Tom and Anne ]                 (.btn.block.pri)
[ Edit in chat ]   [ Skip this week ]    (.row-btns.tap, two equal halves)
Next: 9 Birch Cres ›                     (text link; also "Back" to the previous)
```
- **Send**: confirm ("Send this report to Tom and Anne Henderson?"), then auto-advance to the next report after "Sent" shows for ~1 s. After the last: "All done. 2 sent, 1 skipped." with [ Back to Today ].
- **Edit in chat**: opens Chat with the report as context; typed or chip prompts below the composer for this context: "Shorter", "Leave out the price comment", "Add: open house Saturday 2–4", "Add a note from me". Each turn returns an updated report card (email preview + new PDF) with Send. Back to the stepper from the card's "Back to reports" button.
- **Skip this week**: one tap, Undo for 5 s; the seller gets nothing; the Showings view and client timeline record "Skipped".
- Fast review target: 3 reports in under a minute when nothing needs editing (3 x Send + confirm = 6 taps).

### F2-3 What the seller receives (proposal; Content writes the words)
**Email** (phone-readable, single column, ≤ 600 px, 16 px body text, tenant brand header + Narges's signature, PDF attached). Target **150–250 words**, readable in one minute. Section order:

1. **One-line summary** {content} e.g. "3 showings this week, 2 with feedback; 4 new homes listed nearby."
2. **Showings and feedback**: count this week, total since listing, feedback as short paraphrased bullets (no buyer agent names or contacts, D6).
3. **Your listing**: days on market, current price, any status change (from the feed; nothing invented, no portal "views" because we do not have them).
4. **New competing listings** (this week, same area and type, ±20% of list price): max 3 in the email, rest in the PDF. Address, price, beds/baths, MLS® number.
5. **Recent sales nearby** (last 30 days, same rule): max 3 in the email. Sold price only where the feed allows showing it (compliance item for research/tech).
6. **Market snapshot for the area**: 3 numbers max (active listings, new this week, sold in last 30 days, median sold price) from the tenant's feed.
7. **Narges's note** (optional; empty unless she adds one in chat) and **one next step** (one CTA: "Reply to this email" or "Call me", never both).
8. Footer: brokerage identification, unsubscribe/stop line (CASL position from research), "Data from {board} MLS® via {feed}".

**PDF** (2 pages, A4/Letter portrait, made by the existing document engine): page 1 = summary, showings table (date, time, feedback yes/no, paraphrased note), listing facts; page 2 = competing listings table, recent sales table, area numbers, small map optional (later). Same order as the email so the seller can match them.

**Empty week**: 0 showings is still reported honestly with a constructive line ({content}); the summary never hides it.

### F2-4 Where past reports are found
- **Client profile → new section "Seller updates"** (above Deals): the deal's settings card (Section 1) + last 4 reports as rows ("Nov 24 · sent · 3 showings", tap = open PDF; "Nov 17 · skipped").
- **Deal page (Sell)** → same "Seller updates" card + "Reports" list.
- **Documents page** (More → Documents): each report PDF is a document of kind "seller report", with the client name, so the existing search/list finds them. No new page.
- Chat: "show me Tom's last report" → documents card (exists).

### F2-5 Report states and errors
| State | Shown as | Action |
|---|---|---|
| Ready | normal row | Review |
| Data warning (feed error, sold data missing, 0 showings while showings are logged elsewhere, Outlook sync stale > 24 h) | `!` warn pill + one line on the report page: {content: "Sold data couldn't be loaded; that section is left out."} | Autopilot **holds** for any warning; Send still allowed by tap |
| No MLS® number | Report not made; Seller updates card says {content: "Add the MLS® number to turn on the weekly report."} | [ Add MLS® number ] (Fill page focused on that field) |
| No recipient with email/consent | Report not made; card says why | [ Settings ] |
| Deal became firm / closed / dead | Automations stop; one info row on Today {content: "41 Oak Rd is firm. Weekly reports stopped."} | [ Keep sending ] (until closing) · [ OK ] |
| Generation failed | `.msg.err` row with "Try again" | Try again |
| Sent | Row disappears from Today; history on profile | — |

### Push notifications (F2)
| Trigger | Title | Body |
|---|---|---|
| Reports ready (tap mode) | {content} e.g. "Seller reports ready" | {content} e.g. "3 reports for this week. Review in about a minute." |
| Autopilot about to send | none by default (the morning brief line says it); optional later | — |
| Autopilot held | {content} e.g. "Report held for 220 Main St" | {content} e.g. "Some data was missing, so it's waiting for you." |

---

## 4. Showings view (per listing)

Reached from: Today → Showings section "See all"; deal page Seller updates card → Showings; client profile Seller updates → Showings; chat card "showings" (new card type, same layout as the `deals` card) → Open.

```
‹ 41 Oak Rd                                      (back to wherever it was opened from, like dealBack)
Showings                                         (.hello)
41 Oak Rd, Barrhaven · MLS® X1234567 · 12 days on market   (.summary)

┌──────────┬──────────┬──────────┐
│    3     │    1     │    2     │   three stat tiles (mono numbers): This week · Feedback in · Waiting for feedback
│ this week│ feedback │ waiting  │   (inside one .card, grid of 3, no horizontal scroll at 360 px)
└──────────┴──────────┴──────────┘
[ Upcoming ] [ This week ] [ All ]        (.chips filter; default This week)        [ + Add ]

THIS WEEK                                        (h2.sec)
┌─────────────────────────────────────────────────────┐
│ Thu 3:00 pm  Sam Lee · Royal LePage                 │
│              Asked 5:30 pm · Feedback in      (ok)  │  tap → expands: feedback text, email, phone,
│ Thu 11:00 am Priya Gill · E&V                       │         [ Ask again ] [ Add feedback ] [ Edit ] [ Delete ]
│              Asked 1:30 pm · No reply yet     (warn)│
│ Wed 6:30 pm  (no email)                             │
│              Needs the agent's email          (warn)│
└─────────────────────────────────────────────────────┘

[ Review 1 draft ]   (only when drafts are waiting)
⋯ Pause updates this week · Seller update settings     (text links at the bottom)
```
- Status pills (one per row): Booked · Done, asking at {time} · Asked · Feedback in · No ask sent (skipped) · Cancelled · Needs email.
- Empty state: {content: "No showings yet. They'll appear here when ShowingTime emails arrive, or add one yourself."} + [ Add a showing ].
- The expanded row is an inline accordion (`aria-expanded`), not a modal, so back/forward stays simple.

---

## 5. Accessibility, mobile and consistency rules

- **Targets**: every new button uses `.row-btns.tap` (44 px min); filter chips on new screens get min-height 44 px (existing `.chip` is about 34 px). Checkbox rows are full-width labels ≥ 44 px. `.back` raised to 44 px (finding 4). Stat tiles are not buttons in v1.
- **No horizontal scroll** at 390 and 360 px: email previews render inside the card with `max-width:100%`, images scaled, long addresses wrap; tables in the PDF only (the app shows lists, not tables, for showings).
- **Bottom tabs stay** on every new page (Showings view, S1, report stepper, add-a-showing). New pages live under the **Clients** tab (like deals), so the Clients tab is highlighted; opening from Today returns to Today via the back link.
- **Focus**: after navigation, focus the `.back` button (existing `focusBack`). After Send/Skip in the stepper, focus moves to the next report's heading. Status messages use `role="status"` (existing `.note` pattern).
- **Screen readers**: eyebrows (`.k`) are real text; pills include the state in words; the progress bar has `aria-valuenow`/`aria-valuemax` like the Fill page; stat tiles read "3 showings this week".
- **Contrast**: reuse tokens only (`--teal` #1f7d90 on white passes AA for text; warn pills use `--amber` on `--amber-soft` as today).
- **Dark mode**: the app follows `prefers-color-scheme`; all new UI uses tokens, so it inherits. The email/PDF to the seller are light only (brand kit).
- **Reduced motion**: the stepper auto-advance is instant under `prefers-reduced-motion: reduce` (no slide).
- **Drafts only**: nothing in this spec sends without a tap unless that listing's autopilot box is ticked; every autopilot send is logged and listed in the evening wrap.
- **Copy**: no "AI" claims to the seller; the email is from Narges, in her voice, with her signature.

---

## 6. Implementation checklist for Tech (no build before Roozbeh approves the plan)

Data
1. Per-listing settings row keyed by Sell `deal_id` (fields in §1 table). Stored in D1, never KV.
2. Showings table (fields in §1). Scheduling state for "ask due at" and "report due at" in D1; the 5-min cron picks them up.
3. `ag_approvals`: add `attach_json`, `deal_id`, `kind_detail` (`showing_feedback`, `seller_report`, `feedback_share`), `send_after` (autopilot hold) and `hold_reason`.
4. Documents: report PDFs saved as `ag_documents` with `kind = 'seller_report'`, `client_id`, linked to the deal.

Server
5. Mail triage: recognise showing notices (ShowingTime and similar) → showing row or parse-failed row (states in F1-5). Until real samples arrive, the manual and chat paths ship first.
6. Matching: address/MLS® → active Sell deal; ambiguous → candidates; none → suggestion (S0).
7. Cron jobs: (a) feedback ask due → draft or autopilot send (quiet hours, parse-quality rule); (b) report due → gather data, make email + PDF, draft or schedule autopilot send with hold; (c) stop automations when the deal goes firm/closed/dead.
8. Reply matching: Outlook conversation id of the ask → feedback on the showing.
9. Endpoints: listing updates get/save; showings list/add/edit/delete/feedback; report regenerate; approvals send/skip/undo for the new kinds. `/api/today` returns `showings` (today, per listing) and typed approvals with `kind_detail`, `deal_id`, `attach`.
10. Chat tools: `add_showing`, `list_showings`, `set_seller_updates`, `seller_report` (preview/regenerate with instructions); cards `showings`, `seller_updates`, `seller_report`.
11. Push: three F1 and two F2 triggers with batching (15 min per listing) and quiet hours.

Client (`b0_agent_client.js`)
12. Today: Showings section after Calendar; typed eyebrows on Waiting for you; Seller reports grouped card at the top; Skip with Undo; `.tap` on all approval buttons (finding 1).
13. Deal page (Sell): Seller updates card; S1 settings page.
14. Client profile: Seller updates section above Deals.
15. Showings view, add-a-showing form, report stepper.
16. More → Autopilot card: list listings with autopilot on (copy from Content).
17. `.back` min-height 44 px.

Tests (local harness + journey)
18. Manual showing → ask drafted at end + 2 h (clock injected) → Send uses the existing confirm → approval sent; Skip → undo.
19. Parse-failed fixtures (no email, no address, ambiguous listing).
20. Report: 0-showing week, feed error (autopilot holds), recipients with consent none excluded, PDF attached on send.
21. Browser check at 390 and 360 px, light and dark, standalone mode: 0 overflow, all new buttons ≥ 44 px.
22. Every test email goes to @nrgtech.ca; test showings/deals listed for cleanup.

---

## 7. Copy slots for Content (all `{content}` above)
S0 two variants; S1 autopilot consequences (2) and confirm (2); F1 draft body (first showing, second showing), parse-failed lines (2), autopilot-held reason; F1-3 share-with-seller draft; push titles/bodies (6); F2 email: subject pattern, one-line summary patterns (busy week, quiet week, zero showings), section headings, CTA, footer; empty states (Showings view, no Outlook); report warnings (4); deal-stopped line; More → Autopilot card update. English only unless D4.

Design (visual assets): only the seller-report email/PDF layout in the tenant's brand kit (header, tables). Nothing new in the app.

---

## 8. Decisions for Roozbeh

| # | Decision | Recommendation |
|---|---|---|
| D1 | How a listing is set up: explicit only, or explicit + app suggests from the first showing email | **Explicit + suggestion card**; never switched on without her tap |
| D2 | One autopilot switch per listing, or one each for feedback asks and weekly reports | **Two switches** (agent-to-agent asks are lower risk than client reports) |
| D3 | Report autopilot: send at report time, or hold 2 h after it's drafted so she can stop it | **Hold 2 h**; any data warning holds it for a tap |
| D4 | Persian version of the seller report | Default English; offer Persian per listing only if Narges wants it (Content can write it) |
| D5 | Should report autopilot also cover "share this feedback with the seller now" | **No**; ad-hoc shares always wait for a tap |
| D6 | Do sellers see buyer agents' names/brokerages next to feedback | **No**; paraphrased feedback only |
| D7 | Bulk "Send all reports" button | **No**; one tap per report (matches "bulk messages always ask") |
| D8 | Weekly report default day/time | Monday 8:00 am Ottawa time, drafted at 7:00 |
