# NRG Agent: deals, forms and e-signature — phone-first UX spec

_UI/UX for Rome, 2026-11-20. Scope: the realtor's flow from "I have an offer" to "signed copy in Documents", built only from screens and components that already exist in `nrg-ai/src/b0_agent_client.js`. Data model and tools follow Tech's assessment (`ag_deals`, `ag_deal_parties`, `ag_forms`, `save_deal` / `find_deals` / `prefill_form` / `send_for_signature` / `signature_status`). No new tab, no new navigation model, no modal/sheet component: every new screen is a full-height page reached the way Documents and Library are today._

Verified in the browser before writing: local preview (`nrg-agent-local`, :8791) at 375×812, dark and light, on a seeded local-only test account (Chat, Today with a waiting approval, Clients → detail, More, Documents). Nothing touched live. Not checked at 360 px (the app has no fixed widths below 680 px, so no overflow is expected, but Tech should look once).

---

## 0. Principles that decide everything below

1. **The deal is the hub, chat is the hands.** Every fact enters through chat or a short fill page; every status is read on the deal page and on Today. Nothing important lives only in a chat bubble that scrolls away.
2. **The agent sends; NRG Agent prepares.** "Send for signature" is an approval, exactly like an email draft today: it sits in Today → Waiting for you until she taps. Guard line, verbatim everywhere it matters: **"NRG Agent never signs or sends an offer by itself. It prepares; you review and tap Send."**
3. **Status is words, never colour alone.** Seven states, each a pill with text, each with a one-line "who/when" under it.
4. **Phone truths:** legal names, dollar amounts and dates are typed wrong in a chat box and right in a labelled field with the proper keyboard; a PDF is read in the native viewer (pinch-zoom), not in an iframe; a filled form is checked field by field in the app, page by page in the viewer.
5. **Licensing truth in the UI:** NRG Agent fills a form the agent already has (her Library / OneDrive export) or one the vendor (SkySlope) provides. It never offers blank OREA forms of its own. The copy says so once, on the "find forms" card.

---

## 1. Where Deals live (navigation)

**Decision: Deals are the second segment of the Clients tab.** The Clients page gets a two-chip segment at the top, reusing the existing `.chips` / `.chip.on` pattern: `Clients · 12` and `Deals · 3`. The tab icon, label and top-bar title ("Clients") do not change. Deal detail is reached from four places: the Deals segment, the client's detail page (new "Deals" section), the Deal card in chat, and Today items.

Why not the alternatives:
- *A fifth tab* breaks the 4-column `.tabs` grid at 360 px and promotes something a solo agent has 2–6 of at a time. Not now; revisit if usage says so.
- *More → Deals (like Documents)* buries the one thing with deadlines in the settings page. More is for configuration and archives; Documents is there because it is an archive.
- *Client detail only* fails the "which offers are out right now?" question, which spans clients.

Fallback if Tech wants zero change to the Clients list in Phase 1: ship the Deals list behind a More entry row (same markup as "Documents") and move it to the Clients segment in Phase 2A. Not preferred.

State: `state.tab = "clients"` plus `state.seg = "deals"`; `state.dealId` for detail (cleared by `go()` like `clientId`). Deep link `/?tab=clients&seg=deals&deal=<id>` for push notifications (the existing `url: "/?tab=today"` pattern).

---

## 2. The flow (numbered screens)

```
 1 Chat: "offer on 18 Elm for Priya"      → Deal card (Deal saved · 6 of 11 facts)
 2 Chat: form finder                       → Forms card (candidates from Library / OneDrive / SkySlope)
 3 Chat: fill result                       → Form card (23 filled · 2 to check · 3 missing) [Fill in the rest] [Review]
 4 Fill page (missing items, grouped)      → back to 3 with counts updated       ↔ or answer in chat
 5 Review page (field table + Open PDF)    → [Send for signature]  → confirm → approval created
 6 Today → Waiting for you: esign item     → [Send] [Review] [Dismiss]  (one tap)
 7 Today → Signatures section + Deal page  → Sent / Viewed / Signed / Declined / Expired, [Remind] [Open]
 8 Documents + Deal page → signed copy     → "Signed" pill, Open / Download / Email it
```

Phase mapping: screens 1 and the Deals list/detail = **Phase 1**; 2–5 = **Phase 2A**; 6–8 = **Phase 2B**.

---

## 3. Screen-by-screen

Component vocabulary used below is the existing one: `.card` (`.k` eyebrow, `.t` title, `.sub`, `.body`, `table td.n`), `.list > .item` (`.grow`, `.t`, `.sub`, `.due`, `.check`), `.pill` (`.ok`, `.warn`), `.chips > .chip.on`, `.row-btns > .btn / .btn.pri / .btn.block`, `.field > label + input`, `.back`, `.hello`, `.summary`, `h2.sec`, `.empty`, `.note[role=status]`, `.msg.err`, `window.confirm` for the destructive/irreversible tap. One CSS addition: `.pill.bad { background: var(--red-soft); color: var(--red); }`.

### Screen 1 — Deal card in chat (Phase 1)

Trigger: she says anything that is a transaction ("offer on 18 Elm Street for Priya at 815, deposit 40k, irrevocable Friday 6 pm, financing and inspection 5 days") or confirms NRG Agent's own suggestion after an email/showing. `save_deal` runs; the reply shows a `deal` card.

Structure (a tappable `.card`, like the `client` card):
```
.k    DEAL SAVED · BUY            (or DEAL UPDATED · SELL / LEASE)
.t    18 Elm Street, Kanata
pills [Priya Shah + 1] [Draft] [$815,000] [MLS® X1234567]
.sub  6 of 11 facts on file · 5 missing: co-buyer legal name, deposit holder,
      completion date, lawyer, chattels
.row-btns  [Open deal]  [Fill in the rest]
```
- `Open deal` → deal page. `Fill in the rest` → fill page (Screen 4) for this deal; in Phase 1 (no fill page yet) it sends the chat message "Ask me for the missing deal facts, a few at a time" instead.
- The missing list is capped at five names then "and 2 more"; full list on the deal page.
- Assistant text above the card is short and confirms what was understood, not a restatement of every field: "Saved the offer on 18 Elm for Priya. Five facts are still missing before an APS can be filled."
- A `deals` list card (type `deals`, for `find_deals`): `.k "Your deals · 3"`, rows = deal rows (see Deals list). Empty: "No deals yet. Tell me about an offer or a listing agreement and I'll start one."

### Deals list (Phase 1) — Clients tab, `seg = "deals"`

```
.chips       [Clients · 12] [Deals · 3]                       (segment; aria-pressed)
.chips       [Active] [Waiting on signatures] [Closed] [All]  (filter; default Active)
.list
  .item (button) › .grow: .t "18 Elm Street, Kanata"
                          .sub "Buy · Priya Shah · irrevocable Fri 6:00 pm"
                 trailing: .pill status  ("Draft")
  .item         › .t "251 Tofino Private"  .sub "Sell · Tom and Dana Henderson · closing 15 Jan"  [Sent]
```
- Sort: anything with a deadline in the next 72 h first (irrevocable, condition, completion), then by updated.
- The `.sub` always carries the **next date that matters**, formatted `Fri 6:00 pm` / `15 Jan` / `today 5 pm`; overdue in `.due.hot` style text ("was due Thu").
- Empty (Active): "No active deals. Say \"offer on 18 Elm for Priya at 815\" in Chat and NRG Agent starts the record." Empty (Waiting on signatures): "Nothing out for signature." Empty (Closed): "Nothing closed yet."
- Loading: `.empty "Loading…"`; error: `.msg.err` with the server text.

### Deal page (Phase 1, grows in 2A/2B) — `state.dealId`

```
.back        ‹ Deals            (or ‹ Priya Shah when opened from the client page)
.hello       18 Elm Street, Kanata
pills        [Buy] [Draft] [$815,000] [MLS® X1234567]
.summary     Priya Shah and Dev Shah, buyers · you represent the buyer

.card "Next step"                         ← the one card that changes with state (see §5)
  .k NEXT STEP   .t "5 facts missing before the APS can be filled"
  .row-btns [Fill in the rest] [Ask in chat]

h2.sec Key dates
.list  .item: .due "Fri 6 pm"  .t "Irrevocable"
       .item: .due "Wed"       .t "Financing condition"   .sub "5 business days from acceptance"
       .item: .due "15 Jan"    .t "Completion"
       (each is also a to-do; the .check toggles it like any task)

h2.sec Forms                               ← Phase 2A+; hidden when empty in Phase 1
.list  .item (button): .t "Agreement of Purchase and Sale (OREA 100)"
                       .sub "Sent to Priya and Dev · 3 h ago · not opened yet"   trailing .pill "Sent"

h2.sec Facts
.card  table, one group heading row per group (Parties / Property / Money / Dates / Conditions / Inclusions / Brokerage)
       rows: td label · td value   (missing value = "— missing" in amber text; tap row → fill page at that field)
       .sub "Tap a line to change it. Everything here came from you, your client records or the MLS® listing."

h2.sec Documents                           ← deal sheet PDF, signed copies (docRow)
h2.sec Notes                               ← notes tagged to the deal (existing note rows)
.btn.block   Ask NRG Agent about 18 Elm
```
- Status pill in the header = **deal** status (Draft / Offer / Conditional / Firm / Closed / Dead) and is set by chat (`save_deal`) or by signing events; the **form** statuses live on the form rows.
- "Ask NRG Agent about 18 Elm" prefills the composer with "About the deal at 18 Elm Street: " (the existing client button pattern).
- Error states: not found → `.msg.err "This deal isn't here any more."` with the back button; partial load (facts ok, forms failed) → the Forms section shows `.empty "Couldn't load signing status: <error>"` and the rest renders.

### Client detail addition (Phase 1)

New section after "What NRG Agent knows": `h2.sec Deals` → `.list` of deal rows (same row as the Deals list). Hidden when the client has none. The `client` chat card gets no change.

### Screen 2 — Find forms (Phase 2A)

Trigger: she asks ("fill the APS for 18 Elm", "which forms do I need for Priya's offer") or taps `Fill the form` on the Next-step card when facts are complete. `find_forms` searches her Library, OneDrive and, when connected, the SkySlope catalogue.

Card type `forms`:
```
.k    FORMS · 18 ELM STREET · 3 FOUND
.list .item: .t "Agreement of Purchase and Sale — OREA Form 100"
             .sub "SkySlope Forms · current 2026 version"            [Use this]
      .item: .t "APS blank (my export).pdf"
             .sub "OneDrive · Forms · 2025-11-03"                      [Use this]
      .item: .t "Confirmation of Co-operation — OREA 320"
             .sub "SkySlope Forms"                                     [Use this]
.sub  NRG Agent fills forms you already have or that SkySlope provides. It doesn't keep blank OREA forms of its own.
```
- `Use this` sends the chat message "Fill <form title> for the deal at 18 Elm" (so the transcript stays the record).
- Suggested set when she asks "which forms": the card lists the recommended set first (APS, Confirmation of Co-operation, Schedule A, Buyer Rep if missing) with a `.pill "Recommended"` on each; the `.sub` under the card says "Based on a buyer-side offer in Ontario. You decide what goes out."
- Empty: "Nothing matched. Upload the form under More → Library, or connect SkySlope under More → Connections." (second half only when SkySlope is not connected).
- SkySlope not connected but a Library/OneDrive copy exists: no warning, just her copy.

### Screen 3 — Fill result card (Phase 2A)

Card type `form` (one per `ag_forms` row; the same card is re-sent after each fill pass):
```
.k    APS · 18 ELM STREET · FILLED           (eyebrow carries the status word)
.t    Agreement of Purchase and Sale (OREA 100)
pills [Filled]  [Priya Shah + 1]
.sub  23 filled · 2 to check · 3 missing
.row-btns [Review] [Fill in the rest] [Open PDF]
```
- Counts: **filled** = taken from the record; **to check** = NRG Agent made an assumption (e.g. a default irrevocable time, the brokerage deposit holder); **missing** = blank in the PDF. `Fill in the rest` is hidden when missing = 0; `Review` is primary (`.btn.pri`) when missing = 0, otherwise `Fill in the rest` is primary.
- Assistant text: "Filled the APS from the deal record. Three lines are still blank and two are my assumptions; have a look before anything goes out."
- Failure: card is not sent; the reply is an `.msg.err`-styled line from the server: "Couldn't fill this form: <reason>. The deal record is unchanged." (reasons: PDF has no fillable fields / vendor refused / timeout).

### Screen 4 — Missing fields: the interaction (Phase 2A)

**Decision: both, with a rule.** The checklist is always shown as a whole (card `.sub` and the deal page Facts table), so she sees the size of the job. She can answer in chat free-form, dictating ("deposit forty thousand to Royal LePage in trust, completion January fifteen") and NRG Agent re-runs `save_deal` and re-sends the `form` card with lower counts. Or she taps **Fill in the rest** and gets a page of labelled fields. Chat asks for missing items **in groups of 2–3 related facts, never one at a time and never all eleven in one message**; it leads with the group that blocks the form (parties, then money, then dates).

Fill page (`state.tab = "dealfill"`, full page, same chrome as Documents):
```
.back      ‹ 18 Elm Street
.hello     Fill in the rest
.summary   5 facts the Agreement of Purchase and Sale needs. Skip anything you don't have yet.
.prog      ▮▮▮▮▮▮▯▯▯▯▯  6 of 11                 (existing .prog bar)

h2.sec Parties
.field  label "Co-buyer legal name"            input autocomplete=off autocapitalize=words enterkeyhint=next
        .note "As it appears on ID. Priya Shah is already on the form."
h2.sec Money
.field  label "Deposit held by"                input   .note "Usually the listing brokerage, in trust."
h2.sec Dates
.field  label "Completion date"                input type=date
.field  label "Irrevocable until"              input type=datetime-local
h2.sec Inclusions
.field  label "Chattels included"              textarea rows=2  .note "Fridge, stove, washer, dryer, window coverings…"

.btn.block.pri  Save and refill the form
.btn.block      Save for later
.note           Nothing is sent by saving. You'll review the filled form next.
```
- Only missing (and "to check") fields are listed; "to check" fields are pre-filled with the assumption and a `.pill.warn "Check"` next to the label.
- Input types: money → `inputmode="decimal"` with a leading "$" in the label ("Deposit ($)"), phone → `type=tel`, email → `type=email`, dates → native pickers. No custom widgets.
- Validation is light and inline (`.error` under the field): a date in the past for irrevocable → "That's already passed. Still use it?"; deposit over price → "Deposit is higher than the price. Still use it?" Never blocks saving.
- Save → `POST /api/deals/<id>/facts` → returns the updated counts → if a form is in play, `prefill_form` re-runs and the page returns to chat with a fresh `form` card; otherwise it returns to the deal page.
- Offline/failure: `.note[role=status] "Couldn't save: <error>. Your entries are still here."` (keep the inputs).

Profile-level facts (brokerage legal name, RECO registration, brokerage address/phone) are asked **once**, on first fill, as the last group, with the note "Saved to your profile. You won't be asked again." and they appear under More → Your profile afterwards.

### Screen 5 — Review page for the filled PDF (Phase 2A)

`state.tab = "formreview"`, reached from the `form` card, the deal page Forms row, or the Today esign item.

```
.back      ‹ 18 Elm Street
.hello     Agreement of Purchase and Sale
pills      [Filled] [OREA 100] [Priya Shah + 1]
.summary   23 lines filled from the deal record. 2 are my assumptions, marked Check. 0 blank.

.row-btns  [Open PDF]  [Download]                      ← native viewer; pinch-zoom; comes back with the back gesture
.note      The PDF opens in your phone's viewer. Come back here to send it.

h2.sec What's on the form
.card  table (grouped as on the deal page); each row: label · value · source tag in .sub ("you", "client record", "MLS®", "assumed")
       "assumed" rows carry .pill.warn "Check"; blank rows carry .pill.bad "Missing" and "— blank"
       tapping a row → fill page focused on that field (returns here after save)

h2.sec Who signs
.list  .item: .t "Priya Shah"  .sub "priya.shah@example.com · signs first"   .pill.ok "CASL: express"
       .item: .t "Dev Shah"    .sub "dev.shah@example.com"                    .pill.warn "CASL: unknown"
.note  Signing invitations are transactional messages to your own clients; they still need a correct email.
       (Content to confirm the CASL wording.)

.btn.block.pri   Send for signature            disabled while Missing > 0 or a signer has no email
.note            NRG Agent never signs or sends an offer by itself. It prepares; you review and tap Send.
.btn.block       Ask NRG Agent to change something
```
- Disabled-button reason sits directly above it in `.note`: "2 lines are still blank: completion date, deposit holder." or "Dev Shah has no email address yet."
- **Tap Send for signature** → `window.confirm`: "Send the Agreement of Purchase and Sale for 18 Elm Street to Priya Shah and Dev Shah for signature? They'll get an email from SkySlope DigiSign on your behalf. You can void it afterwards. NRG Agent never signs for anyone." → OK creates the `ag_approvals` row (kind `esign`) **and sends immediately** (she is the approver, this tap is the approval; no second stop). The page then shows the Sent state (pill `Sent`, "Sent just now · nobody has opened it yet", buttons `Open deal` / `Done`).
- When the approval was created by chat (she said "send it" in chat, or NRG Agent proposed it), it is NOT sent; it waits on Today (Screen 6). The chat reply says: "Ready to go. It's waiting for your tap under Today → Waiting for you."
- Vendor not connected: the Send button is replaced by `.sub "Connect SkySlope under More → Connections to send for signature from here. You can still open and download the filled PDF."` (mirrors the draft card's `can_send=false` lines).
- The in-app PDF is never embedded. On iOS standalone PWAs an iframe PDF is a single unzoomable page; the native viewer via `target=_blank` is the right phone experience and is what Documents already does.

### Screen 6 — Today: Waiting for you, esign item (Phase 2B)

The existing approval list dispatches on `a.kind`; add the `esign` rendering:
```
.item (flex-wrap)
  .t    Send for signature · Agreement of Purchase and Sale
  .sub  18 Elm Street · to Priya Shah and Dev Shah
  .sub  Buyer offer at $815,000 · irrevocable Fri 6:00 pm           (a.context)
  .row-btns [Send] [Review] [Dismiss]   .note
```
- `Send` → `window.confirm("Send the Agreement of Purchase and Sale to Priya Shah and Dev Shah for signature? NRG Agent never signs for anyone.")` → `POST /api/approvals/<id>/send` (same endpoint; `agApprovalSend` dispatches `esign` → `send_for_signature`).
- `Review` → the review page (Screen 5) instead of "Edit in chat"; the review page's own Send button sends this approval.
- `Dismiss` → `window.confirm("Dismiss this? The filled form stays on the deal; nothing is sent.")`.
- The Today summary line counts it: "1 reply and 1 form waiting for your tap" (server `parts` join).
- Push (when the approval came from chat/automation): title "APS for 18 Elm is ready", body "Tap to review and send for signature. Nothing goes out until you do.", url `/?tab=today`.
- **Autopilot never touches `esign`**: no toggle, no after-hours path. The More → Autopilot card already says "Never: signing, offers or money."; add one sentence to its `.sub`: "Forms and offers always wait for your tap, even with the after-hours reply on."

### Screen 7 — Signing status on Today and on the deal (Phase 2B)

New Today section **Signatures** (between "Waiting for you" and "Texts"; shown only when the agent has a form in `sent` / `viewed` / `declined` / `expired`, or `signed` within the last 48 h):
```
h2.sec Signatures
.list .item: .t "APS · 18 Elm Street"     .pill "Viewed"
             .sub "Dev Shah opened it 10:14 · Priya hasn't yet · expires Fri 6:00 pm"
             .row-btns [Remind] [Open deal]
      .item: .t "Buyer Representation · Priya Shah"   .pill.ok "Signed"
             .sub "Signed by 2 of 2 · 14 Nov · PDF in Documents"
             .row-btns [Open PDF] [Open deal]
      .item: .t "APS · 251 Tofino"        .pill.bad "Declined"
             .sub "Declined by the seller's side · 'price' (their note)"
             .row-btns [Open deal] [Ask NRG Agent]
```
- `Remind` → drafts a short nudge email/text to the signers who have not signed (goes through the normal draft approval; never auto).
- The same rows appear on the deal page under **Forms**; tapping a row opens the review page in its current state (read-only once sent: the Facts table stays visible, the Send button becomes `Void and refill` with its own confirm "Void this signing request? Everyone who received it will see it cancelled. The filled form stays and you can send it again.").
- Server detail: Today payload gets `signatures: [{form_id, deal_id, title, address, status, line, actions}]`; `line` is built server-side so push, Today and the deal row say the same thing.

### Screen 8 — Signed copy in Documents (Phase 2B)

- On `signed`, the signed PDF is stored (R2, `kind = "signed"`, `client`, `deal_id`) and appears in Documents, on the deal page under Documents, and on the client page under Documents, through the existing `docRow` with `.sub "PDF · signed form · Priya Shah · 2026-11-21 · 412 KB"` and a `.pill.ok "Signed"` after the title. No "convert" buttons on signed rows (they are legal records).
- Documents page `.summary` gets one more clause: "…slides, CMAs and signed forms." Add a filter chip row `[All] [Signed forms] [CMAs] [Guides]` only if the list gets long; not needed for launch.
- Push: title "Signed: APS for 18 Elm", body "Priya and Dev have both signed. The PDF is in Documents and on the deal.", url `/?tab=clients&seg=deals&deal=<id>`.
- Deal status flips to **Offer** on sent / **Conditional** or **Firm** on signed (NRG Agent asks in chat if it cannot tell: "Is 18 Elm firm now, or still conditional on financing?").

---

## 4. Status badges (forms)

| status | pill class | label | sub-line pattern | primary action |
|---|---|---|---|---|
| draft | `.pill` | Draft | "Started 20 Nov · 5 facts missing" | Fill in the rest |
| filled | `.pill` | Filled | "23 filled · 2 to check · 0 missing" | Review |
| sent | `.pill.warn` | Sent | "Sent to Priya and Dev 3 h ago · nobody has opened it yet" | Remind (after 24 h) |
| viewed | `.pill.warn` | Viewed | "Dev opened it 10:14 · Priya hasn't yet" / "1 of 2 signed" | Remind |
| signed | `.pill.ok` | Signed | "Signed by 2 of 2 · 14 Nov · PDF in Documents" | Open PDF |
| declined | `.pill.bad` | Declined | "Declined by Dev Shah · 'wants a longer close' (their note)" | Ask NRG Agent |
| expired | `.pill.bad` | Expired | "Expired Fri 6:00 pm · not signed" | Refill and resend |
| voided (by her) | `.pill` | Voided | "You cancelled it 21 Nov" | Refill and resend |

Rules: the label is always text (colour is secondary); the sub-line always names the person and the time ("3 h ago" under 24 h, then "Thu 10:14", then "14 Nov"); partial signing says "1 of 2 signed", never a percentage; the deal header pill is the **deal** status and uses the same `.pill` (neutral) / `.pill.ok` (Firm, Closed) / `.pill.bad` (Dead) mapping.

---

## 5. The "Next step" card (deal page) — one card, one state

| deal state | `.t` | buttons |
|---|---|---|
| missing facts, no form | "5 facts missing before a form can be filled" | Fill in the rest · Ask in chat |
| facts complete, no form | "Ready to fill the Agreement of Purchase and Sale" | Find the forms |
| form filled, missing > 0 | "The APS has 3 blank lines" | Fill in the rest |
| form filled, missing = 0 | "The APS is ready for your review" | Review |
| approval waiting | "The APS is waiting for your tap" | Review and send |
| sent / viewed | "Waiting on Priya Shah to sign · expires Fri 6:00 pm" | Remind · Open PDF |
| signed | "Signed by everyone. Is the deal firm or conditional?" | Firm · Conditional |
| declined / expired | "The APS was declined. Change the terms and resend?" | Ask NRG Agent · Refill |
| vendor not connected, form ready | "Connect SkySlope to send this from your phone" | Open Connections |

Markup: `.card` with `.k NEXT STEP`, `.t`, optional `.sub`, `.row-btns`. Never two Next-step cards.

---

## 6. Microcopy (exact strings; Content may polish tone, not meaning)

**Guard line (all surfaces):** "NRG Agent never signs or sends an offer by itself. It prepares; you review and tap Send."
**Short variant (pills/toasts):** "You send it. NRG Agent never signs."
**System prompt line (for AI Model):** "You prepare forms and ask; the agent taps Send for signature. You never sign for anyone and never send an offer on your own. If asked to send without review, say that it is waiting under Today."

Chat replies
- Deal saved: "Saved the offer on 18 Elm for Priya. Five facts are still missing before an APS can be filled."
- Asking for facts (group of 3): "To fill the APS I still need: the co-buyer's legal name, who holds the deposit, and the completion date. Say them or tap Fill in the rest."
- Form filled: "Filled the APS from the deal record. Three lines are still blank and two are my assumptions; have a look before anything goes out."
- Ready, waiting: "Ready to go. It's waiting for your tap under Today → Waiting for you."
- She says "send it" with blanks: "Not yet: completion date and deposit holder are still blank. Give me those and it's ready."
- Vendor absent: "I can fill the PDF, but sending it for signature from here needs SkySlope connected under More → Connections. You can download the filled form now."

Confirms
- Send (review page): "Send the Agreement of Purchase and Sale for 18 Elm Street to Priya Shah and Dev Shah for signature? They'll get an email from SkySlope DigiSign on your behalf. You can void it afterwards. NRG Agent never signs for anyone."
- Send (Today): "Send the Agreement of Purchase and Sale to Priya Shah and Dev Shah for signature? NRG Agent never signs for anyone."
- Void: "Void this signing request? Everyone who received it will see it cancelled. The filled form stays and you can send it again."
- Dismiss: "Dismiss this? The filled form stays on the deal; nothing is sent."

Empty states
- Deals (Active): "No active deals. Say \"offer on 18 Elm for Priya at 815\" in Chat and NRG Agent starts the record."
- Deals (Waiting on signatures): "Nothing out for signature."
- Deal page Forms (Phase 2A, none yet): "No forms yet. Ask in Chat: \"fill the APS for 18 Elm\"."
- Forms card, nothing found: "Nothing matched. Upload the form under More → Library, or connect SkySlope under More → Connections."
- Today Signatures: section hidden when empty (no text).

Errors
- Fill failed: "Couldn't fill this form: <reason>. The deal record is unchanged."
- Send failed (Today note): "Couldn't send: <vendor message>. Nothing went out." (button re-enabled)
- Status unknown (vendor down): deal row sub "Status unavailable right now; last known: Sent 3 h ago."

Push
- Ready: "APS for 18 Elm is ready" / "Tap to review and send for signature. Nothing goes out until you do."
- Viewed: "Dev Shah opened the APS for 18 Elm" / "Priya hasn't yet. Expires Fri 6:00 pm."
- Signed: "Signed: APS for 18 Elm" / "Priya and Dev have both signed. The PDF is in Documents and on the deal."
- Declined: "APS for 18 Elm was declined" / "Dev Shah declined with a note. Open the deal to read it."
- Expiring: "APS for 18 Elm expires in 3 hours" / "1 of 2 signed. Remind Priya?"

---

## 7. Accessibility

- **Status never by colour alone**: every pill has its word; `.pill.bad` adds red but the text carries the meaning. Contrast: `--red #b4432f` on `--red-soft` and the dark-mode `#e58a78` on `rgba(229,138,120,.13)` both clear 4.5:1 against the resolved surface (same pairing the `.msg.err` already uses).
- **Focus**: on entering a new page (deal, fill, review), move focus to the `.back` button (one line in each renderer: `view.querySelector(".back").focus()`); without it a screen-reader user stays on the list button that no longer exists. Same for returning.
- **Live regions**: every `.note` that receives "Sending…/Sent/Couldn't…" gets `role="status"` (Documents and Help already do; the Today approval note does not; add it there too).
- **Buttons**: `.btn` resolves to about 36 px tall; in `.row-btns` on these screens give the three action buttons `min-height: 44px` via a `style` or a `.row-btns.tap` modifier (no global change). `.btn.block` is already 47 px.
- **Forms**: every input has a `<label for>`; grouped under `h2.sec` headings; `enterkeyhint="next"`, last field `"done"`; `autocomplete="off"` on legal names (browser autofill puts the agent's own name in); `inputmode="decimal"` for money; native date/time pickers only.
- **Confirms** stay `window.confirm` (keyboard- and VoiceOver-safe, and it is the existing pattern); the text names the document, the people and the irreversibility.
- **Reduced motion**: the `.card` rise animation is already gated; nothing new animates.
- **Dark mode**: all new elements use the tokens; no literal colours. Verified the token set renders in both schemes.
- **Touch**: deal rows and form rows are whole-row buttons (`button.item`), not text links; the status pill inside is not a separate target.

---

## 8. Implementation items for Tech, by phase

### Phase 1 — deal record, Deal card, Deals list/detail (no vendor)
1. Client state: `state.seg` (`"clients" | "deals"`), `state.dealId`; `go()` clears `dealId`; `render()` title map unchanged ("Clients"); deep-link parsing for `?tab=clients&seg=deals&deal=<id>` alongside the existing `?tab=today` handling.
2. `renderClients`: prepend the two-chip segment (`.chips` with `aria-pressed`); when `seg === "deals"` render `renderDeals(view)` (filter chips Active / Waiting on signatures / Closed / All; `.list` of `dealRow(d)`; empty strings from §6).
3. `dealRow(d)`: `button.item` → `.grow` (`.t` address, `.sub` "<Buy|Sell|Lease> · <parties> · <next date line>"), trailing `span.pill[.ok|.warn|.bad]` with the deal status word. Server supplies `next_line` and `status_label`.
4. `renderDealDetail(view, id)`: back (text depends on `state.dealFrom`: "Deals" or the client name), `.hello`, pills, `.summary`, Next-step card (server returns `next: {text, actions[]}`), Key dates list (reuse `taskRow`; server mirrors irrevocable/conditions/completion into `ag_tasks` with `source = "deal:<id>"`), Facts card (grouped table; missing rows amber "— missing", `button`-rows that set `state.tab = "dealfill"` with `state.fillFocus`), Documents (`docRow`), Notes, "Ask NRG Agent about <short address>" block button.
5. Client detail: `h2.sec Deals` + `dealRow` list when `d.deals.length`.
6. Chat cards: `renderCard` branches for `deal` (tappable, §3 Screen 1) and `deals` (list). Server card payload: `{type:"deal", deal:{id, kind, status, status_label, address, mls, price, parties_label, facts_total, facts_filled, missing:[labels]}, updated:bool}`.
7. API: `GET /api/deals?filter=`, `GET /api/deals/<id>` (deal, parties, facts grouped with `{key,label,value,source,missing}`, tasks, documents, notes, next), `POST /api/deals/<id>/facts` (partial update; returns counts), `POST /api/deals/<id>/status`.
8. CSS: `.pill.bad`; nothing else.
9. Fill page (`renderDealFill`) can ship in Phase 1 even before PDF fill exists: it is just the facts form (§3 Screen 4) with "Save" / "Save for later" and no refill step. Recommended, because it is the fastest way to get a complete record from the phone.
10. Journey test: a seeded deal renders in the Deals segment and the Deal card appears after a `save_deal` chat turn (same style as the Documents step).

### Phase 2A — find forms, fill, review (vendor fill or her own PDF)
11. Chat cards `forms` (Screen 2) and `form` (Screen 3); `Use this` and `Fill in the rest` send canned chat messages; `Review` opens `renderFormReview`.
12. `renderFormReview(view, formId)` (Screen 5): `GET /api/forms/<id>` → `{form, fields:[{group,label,value,source,flag:"ok"|"check"|"missing"}], signers:[{name,email,consent,order}], pdf_url, download_url, can_send, cannot_send_reason, status, line}`; Open PDF/Download as `<a target=_blank>` like `docRow`; Facts table with `.pill.warn "Check"` / `.pill.bad "Missing"`; Who signs list; `Send for signature` `.btn.block.pri` disabled with reason above it; guard `.note` below it.
13. Fill page gains the "Save and refill the form" primary action (`POST /api/forms/<id>/refill` after facts save) and returns to chat with the new `form` card.
14. Deal page: Forms section (`formRow` = `button.item` with status pill and `line`), Next-step states for filled/ready.
15. Profile fields (brokerage legal name, RECO number, address, phone) under More → Your profile, asked once on the fill page.
16. Server rule (Tech's own): `send_for_signature` refuses while `missing > 0` or a signer lacks an email; the client mirrors this with the disabled button.

### Phase 2B — send, approvals, status, signed copy
17. `ag_approvals.kind = "esign"`: Today rendering branch (Screen 6: Send / Review / Dismiss, confirm text from §6), summary line count, `agApprovalSend` dispatch to `send_for_signature`; the review page's Send creates-and-sends in one tap when she is the actor.
18. Today payload `signatures[]` + `h2.sec Signatures` section (Screen 7) with Remind (drafts a nudge through the normal draft approval) / Open deal / Open PDF; deal page Forms rows share the same `line`.
19. Review page post-send state: read-only facts, `Void and refill` with its confirm; vendor-down fallback text.
20. Webhook/cron → status changes → push copy from §6; deep links to `/?tab=clients&seg=deals&deal=<id>`.
21. Signed copy: `ag_documents.kind = "signed"` with `deal_id`; `docRow` shows `.pill.ok "Signed"` after the title and hides convert buttons for `kind === "signed"`; appears on Documents, deal page and client page.
22. More → Autopilot card: add the sentence "Forms and offers always wait for your tap, even with the after-hours reply on."; server guard `kind !== "esign"` in the auto path (Tech already listed it).
23. Journey test steps: esign approval appears on Today with a stub vendor; `Send` flips status to `sent`; a stubbed `signed` webhook produces the Documents row.

---

## 9. What still needs other disciplines

- **Content**: tone pass on §6 (meaning fixed), the CASL/consent sentence under "Who signs", the one-line explanation of "Check" vs "Missing" for first-time users, the Narges guide chapter.
- **AI Model**: the system-prompt paragraph (§6), grouping rule for missing facts (2–3 per message, blocking group first), the "is it firm or conditional?" follow-up after signing, and the refusal wording when asked to send unreviewed.
- **Design**: none required (no new visuals); optional later: a small document glyph for form rows if the lists get mixed.
- **Tech**: everything in §8; the decision to ship the fill page in Phase 1 (recommended).
- **Research/Rome**: whether SkySlope returns per-signer "viewed" events (if not, the `Viewed` state collapses into `Sent` and the sub-line says "sent 3 h ago"; nothing else changes).

## 10. Verification note

Looked at, in the browser pane at 375×812 on the local preview with a seeded local-only account (`ux.review@example.com` in the OS-temp SQLite; nothing live, no cleanup needed on production): Chat (first-run), Today with a real "Waiting for you" email approval item (Send / Edit in chat / Dismiss), Clients → Priya Shah detail (pills, What NRG Agent knows, To-dos, Notes, block button), More (entry rows Brand / Documents / Library), Documents (light scheme, empty state). Not verified: 360 px, a real PDF open from the standalone PWA on iOS (expected to behave as Documents does today).
