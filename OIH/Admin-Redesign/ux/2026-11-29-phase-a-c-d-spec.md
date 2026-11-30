# OIH admin redesign: UX spec for phase A (comp links), C (Active buyers), D (Closing soon), the Needs-you ranking and J (Inbox quick actions)

_UI/UX, 2026-11-29. Source of truth above this file: `OIH/Admin-Redesign/PLAN.md`. Brand: OIH kit only (white, #1D1D1F, #6E6E73, #F5F5F7, hairline #D2D2D7 / #EBEBED, Inter, 980 px pills). Phone first: 390, 375, 360 px. Words: every visible string below is a **copy slot**; the key names match Content's file `OIH/Admin-Redesign/copy/2026-11-29-microcopy.md` (`a.*` phase A, `t.*` Today). Where I quote words, they are Content's draft, not mine._

Wireframes: `OIH/Admin-Redesign/ux/2026-11-29-phase-a-c-d-wireframes.html` (phone frames at 390 px, annotated). Structure only; Design owns the final look (`previews/today-v2.html`, `previews/comp-link-styles.html`).

---

## 0. What I looked at (honest scope)

| Checked | How | Result |
|---|---|---|
| Live `/search?mlsId=1` (an id that does not exist) | Browser pane, 390 × 844, signed out | Lands on the search wizard ("I'm looking to… Buy / Rent / See what sold") with **no message**. The fetch fails and the code swallows it (`worker.js` ~21825, `.catch(function () {})`). |
| Live `/vow-access?redirect=%2Fsearch%3FmlsId%3D1` | Browser pane, 390 px, signed out | Opens on **Create Free Account** (Sign In is the second tab); nothing tells the visitor which listing they came for. The floating HAI and Narges bubbles sit over the right edge of the form fields. |
| Admin comps table | Code read, `worker.js` ~28087 `renderComps()` | A 7-column `<table>` in `overflow-x:auto`. It is **not** `table.admin-table`, so the phone layer does not turn it into cards: at 390 px it scrolls sideways inside the full-screen sheet. Memory `project_admin_mobile` lists the valuation editor as "not individually exercised". |
| Listing modal for a sold record | Code read, `LISTING_MODAL_JS` ~22444 | The header always says **"For Sale"** and the list price, and shows the mortgage calculator and "Schedule a Showing". A Sold badge appears, but the price line contradicts it. Every comp is sold, so phase A must fix this. |
| Sign-in return path | Code read, `vowSafeRedirect` ~1385, reset flow ~23439 | `/search?mlsId=123` is accepted as a `redirect`, including through Forgot password. The round trip is already possible; it only needs wiring and the right default tab. |
| Admin session on public pages | Code read, `adminSessionCookieHeader` | `admin_session` is `Path=/; SameSite=Lax`, so `/search/api/listing` receives it. Narges's "admin counts as signed in" is feasible with no cookie change. |
| Sold price exposure | Code read, `handleGetListing` ~20630 | Returns `simplifyListing()` (which includes `closePrice`) with no session check. Tech is verifying this live under brief 1 §2; this spec assumes it gets closed. |
| Not done | — | No signed-in VOW or admin session in the browser (no sign-ins, per the rules). No real PDF opened in iOS Mail or the Gmail app; the phone-viewer behaviour in §A6 comes from how those viewers handle PDF links and must be click-tested by QA on a real phone. |

---

## 1. Findings, ranked by impact

| # | Where | What the user experiences | Why it matters | Fix (section) |
|---|---|---|---|---|
| 1 | Listing modal, any sold comp, signed in | The client taps a comp and sees "**$1,249,900 For Sale**" with a mortgage calculator and "Schedule a Showing" on a home that sold for $1,200,000 | The links built in phase A would lead straight to a misleading page. It undercuts the CMA. | Sold header, §A7.4 |
| 2 | `/search?mlsId=` for a listing gone from the feed, or an upstream error | A blank search wizard, no message | The PDF keeps working for months, so every old CMA eventually hits this | §A7.6, §A7.7 |
| 3 | Signed-out client on a sold comp (other device, Gmail in-app browser, forwarded PDF) | Today: either sold data leaks (if the API returns it) or, once gated, a dead end | It is both the VOW compliance hole and the main client journey | §A7.2, §A8 |
| 4 | `/vow-access` reached from a listing | Lands on Create account although almost every CMA client already has an account; no listing context | It adds friction on the one step between the client and the comp | §A8.2 |
| 5 | Admin comps table at 390 px | Sideways scroll across 7 columns in a sheet; a checkbox and a new link would sit inches apart in a scrolling row | Narges works on her phone; mis-taps change the estimate | §A3 |
| 6 | Today "Showing today" (Narges's picture) | No showings data exists in OIH (Calendly only, consultations) | Showing a word we can't back is a false claim on her own dashboard | §C3, question N2 |

---

## Phase A. CMA comparable links

### A1. The rule for every surface

1. **Link target.** A comp links to `https://ottawaidealhomes.ca/search?mlsId=<numeric mlsId>`. Narges's own sold listings link to `/listings/<slug>` or `/listings/sold/<id>` when one exists (the same rule as `worker.js` ~26107). **Show the MLS® number (`listingId`, e.g. X13818696), link by `mlsId`.**
2. **The address text is the link.** The link is never a separate "View" button and never the whole row. Reasons: the address is meaningful link text for screen readers; it is the thing Narges asked to tap (her screenshot); and the admin rows already hold a checkbox that must stay a separate target.
3. **Missing id.** If a comp has neither `mlsId` nor a `listingId` that Tech can resolve through `learning_sales`, the address stays **plain text** with the "no link" line (`a.admin.no_link`). We never render a link that leads to a dead end.
4. **Agent-supplied sales** (added by hand, `manual: true`, no MLS record) are plain text with the badge (`a.admin.agent_supplied` in the admin, `a.report.agent_supplied` on client surfaces). If Narges added a sale by address and the lookup found it in the feed (`source: 'feed'`, shown "from MLS"), it **does** link.
5. **Visual.** Ink #1D1D1F text, 1 px underline (#D2D2D7 at rest, #1D1D1F on hover/focus, offset 3 px), plus a small trailing arrow icon (↗, 0.8 em, `aria-hidden`). Colour is never the only cue: the underline is always visible, in print too. Focus ring: 2 px #1D1D1F, 2 px offset, on the link itself.
6. **New tab** everywhere in the admin and on web report pages (`target="_blank" rel="noopener"`), with the screen-reader suffix (`a.admin.comp_link_sr` / `a.report.link_sr`). In the admin, Narges is mid-edit in a sheet with unsaved ticks and fields; a same-tab jump would lose them. The admin home-screen icon opens in the browser (`display: browser`), so a new tab works on her phone. PDFs have no tab concept (the viewer decides, §A6).
7. **Status after linking does not change behaviour.** Rejected comps link exactly like used ones; Narges needs to see why HAI dropped a sale.

### A2. Admin comps table, desktop (≥ 861 px)

Same table, same columns. Only the Address cell changes:

```
[✓]  825 Killeen Avenue ↗          $1,200,000   7 mo ago · 0.2 km   4 / 3   80 · Good match   pinned by agent · 12.6%
     MLS® X13818696                (grey 11.5 px under the address)
[✓]  12 Example Street  agent-supplied
     (no MLS line, no arrow, not a link)
```

- The Use checkbox keeps its own cell. Give it a 32 × 32 px label hit area (it is 13 px today) so it is not easy to miss next to the new link.
- Tooltip `a.admin.comp_link_title` on the link (desktop only; tooltips don't exist on touch).
- Append `a.admin.table_hint_add` to the existing hint sentence above the table.
- The "manual list" under the table (rows with Remove) follows the same rule: an address that came from the feed links; an agent-supplied one doesn't.

### A3. Admin comps, phone (≤ 860 px): cards, not a table

Render the same data as one card per comp inside `#val-comps` (a sibling markup path in `renderComps()`, chosen by `matchMedia('(max-width: 860px)')` and re-rendered on change, or both markups with CSS show/hide; Tech's choice).

```
┌──────────────────────────────────────────────┐
│ ┌────┐  825 Killeen Avenue ↗                 │  ← address = link (only this text)
│ │ ✓  │  MLS® X13818696                       │  ← grey 12 px
│ └────┘                                       │
│ 44×44   Sold $1,200,000 · 7 mo ago · 0.2 km  │  ← 13 px ink
│ Use     4 bd / 3 ba · Match 80 Good          │  ← 13 px slate
│         Pinned by agent · 12.6% of estimate  │  ← 12.5 px slate
└──────────────────────────────────────────────┘
```

- **Left column: a 44 × 44 px "Use" toggle** (the checkbox inside a label with visible text "Use" under it, or `aria-label="Use {address} in the estimate"`). It is the **only** control that changes the estimate, and it sits apart from the link (≥ 12 px gap; the link starts in the right column).
- **Unticked state** is visible without colour: the card body text goes to slate and the toggle shows an empty box. A rejected comp that Narges has not forced in reads "Not used · {reason}".
- Card: white, 1 px #EBEBED, radius 12, padding 12 px, 8 px gap between cards. Address may wrap to two lines; nothing truncates. **0 px horizontal overflow at 360 px.**
- The link's own tap area is the address line at its full height (min 44 px tall via padding on the anchor, `display:inline-block`). The rest of the card is not a link and not a toggle: a tap there does nothing, so scrolling the sheet with a thumb never changes an estimate.
- Agent-supplied card: same layout, address plain, badge on the MLS line instead of the number.

### A4. Admin Documents card (B5), OIH CMA entries

Gated by Rome on the item-13 chat (PLAN §5). The UX, when it ships:

- Under each OIH CMA entry, a disclosure row: `a.docs.count.other` ("8 comparables"), chevron right, full-width 44 px tap row. Expanded label switches to `a.docs.hide`.
- Expanded: one row per **used** comp (not rejected ones; this is the report as sent), ordered as in the PDF. Row = address link (A1 rules) + `a.docs.row` facts on the same line where they fit, MLS® line under it. Admin only, so the sold price may show.
- Older reports that stored no comps: the disclosure is replaced by the grey line `a.docs.older`, no chevron.
- Collapsed by default; expanding one entry doesn't collapse others. State is not remembered.

### A5. Client surfaces: CMA PDF, comparison report PDF, web report pages

**PDF (Chromium-rendered, so `<a href>` becomes a clickable link annotation).**

| PDF section | What links |
|---|---|
| Comp detail cards (one per comp, banner with price and address) | The address in the banner. This is the biggest link in the document and the best target on a phone; make the banner address 14 px semibold with the underline. |
| Comparable Properties summary table | The Address cell |
| Adjustment Grid | The comparable name cell ("1. 825 Killeen Avenue") |
| Also Considered | The Address cell |
| Active comparables (cards and table rows) | Same rule; they open as active listings or, if they've since sold, go through the sold flow |
| Maps, charts, the subject property | No links |

- Absolute URLs only (`https://ottawaidealhomes.ca/search?mlsId=…`).
- **The MLS® number is printed beside every linked address** (`a.report.comp_mls`, grey). It is the fallback for viewers that ignore links, for print, and for the "no longer available" case.
- One note line under each comps table (`a.report.table_note`), plus `a.report.agent_supplied_note` only when an agent-supplied sale is present.
- Link styling must survive print and greyscale: underline, no colour dependency.

**Web report pages** (Home Evaluation results/confirm page, comparison report page). Comps there are listing cards that already open the modal **in place** (no navigation). Keep that. Changes:
- The card's address line also becomes a real link to the same URL (so long-press → copy/share works and a keyboard user can reach it); a plain tap still opens the in-page modal (the click handler calls `preventDefault` and opens the modal).
- Show the MLS® number on every card (the confirm page already does via `.lc-mls`).
- The modal opened from a sold comp uses the sold header (§A7.4).
- On narrow pages use `a.report.table_note_short`.

### A6. The client's path from the PDF, by phone viewer

What happens when a client taps a comp link. QA must click-test the first four rows on real phones.

| Viewer | Where the link opens | Signed in? |
|---|---|---|
| iOS Mail → attachment (Quick Look) | Safari | Yes, if they used Safari for the Home Evaluation |
| iOS Files / Downloads (Quick Look) | Safari | Same |
| Gmail app on iOS | Gmail's in-app browser, or Safari/Chrome per the user's Gmail setting | **Usually no**: the in-app browser has its own cookie store |
| Gmail app on Android | Chrome Custom Tab | Yes, if they used Chrome |
| Outlook app (iOS/Android) | Outlook's in-app browser or the default browser | Often no |
| Desktop (Preview, Acrobat, Chrome PDF viewer) | Default browser, new tab | Yes, usually |

So **signed-out is a common case, not an edge case**, even for clients who have an account. The sign-in step (§A8) must therefore be short, default to **Sign in**, work with password managers, and survive Forgot password.

### A7. Listing page states for `/search?mlsId=` (the deep link)

The deep link keeps its current shape: the `/search` page loads and the listing opens in the existing modal. What changes is that **the modal always opens immediately** and shows one of these states, so the visitor never sees the bare wizard.

| # | Condition (API result) | Modal content | Actions |
|---|---|---|---|
| 1 | Loading (request in flight) | Modal shell with a photo-area skeleton and 3 grey text bars; `aria-busy="true"`; text "Loading this home…" for screen readers | Close (×) |
| 2 | Closed record, **no VOW and no admin session** → `401 {error:"sign_in_required"}` | **Sign-in card** (no photo, no address, no facts; decision 1 recommended): eyebrow `a.gate.eyebrow`, title `a.gate.title`, one sentence `a.gate.body`, primary pill `a.gate.btn_primary`, secondary pill `a.gate.btn_secondary`, grey line `a.gate.return_note`. Under it, a text link "Search homes for sale" → closes the modal to `/search` | Sign in → `/vow-access?redirect=<enc /search?mlsId=N>&tab=signin`; Create → same with `&tab=register` |
| 3 | Closed record, VOW signed in but password stale → `401 {error:"password_refresh_required"}` | Same card, `a.gate.expired_title`, `a.gate.expired_body` | One primary pill `a.gate.expired_btn` → `/vow-access?expired=1&redirect=…` |
| 4 | Closed record, VOW signed in (fresh) **or** admin session | Full record with the **sold header**: "Sold" badge; price line **"Sold $1,200,000"** (ink, 28 px); sub-line "Listed $1,249,900 · Sold Nov 3, 2026 · 12 days on market" (slate); status word "Sold" instead of "For Sale". **Hide** the mortgage calculator and "Schedule a Showing"; keep "Request Information" (relabelled by Content, e.g. "Ask Narges about this sale"). Leased records: same with "Leased". | Request Information, WhatsApp link, Close |
| 5 | Active record (any visitor) | Today's modal, unchanged | Unchanged |
| 6 | Not in the feed → `404 {error:"not_found"}` | **No longer available** state: a simple house outline icon (inline SVG, slate), title `a.gone.title`, body `a.gone.body_with_id` when the link carried a listingId (else `a.gone.body`), admin-only extra line `a.gone.admin_hint` | Primary pill `a.gone.btn` → `/search`; text link "Ask Narges" → `/contact` |
| 7 | Upstream error / timeout (`502`, network) | Title "This home couldn't load right now" (Content to word), one line | "Try again" (re-runs the fetch in place), Close |

Rules:
- **Closing the modal** leaves the visitor on `/search` step 1, as today. Also `history.replaceState` the `mlsId` away on close, so a refresh shows the search page and doesn't reopen the gate.
- **Status codes.** `/search/api/listing` must distinguish 401 sign-in, 401 refresh, 404 gone and 502 upstream. Today every failure looks the same to the page.
- **To make the "gone" state useful**, PDF links carry the display number too: `/search?mlsId=246089557&mls=X13818696` (`mls` is display-only, never used for lookup, escaped on render). Tech: optional, only if cheap.
- The sign-in card replaces the modal body, inside the same modal shell, so the visitor still feels "I'm looking at a home"; the close (×) stays top right at 44 × 44.
- Analytics: none needed. Don't add KV writes.

### A8. The sign-in round trip

**A8.1 Flow (signed out, sold comp)**

```
PDF tap ─▶ /search?mlsId=N ─▶ modal: Loading ─▶ 401 sign_in_required ─▶ Sign-in card
   │                                                          │ Sign in
   │                                                          ▼
   │                         /vow-access?redirect=/search%3FmlsId%3DN&tab=signin
   │                              │ email + password (autofill) ─▶ success panel ("You're signed in")
   │                              │ Forgot password ─▶ email link ─▶ /vow-access/reset ─▶ success
   │                              │ Create account tab ─▶ register ─▶ success
   │                              ▼   (auto-continue after 1.4 s, plus the "Continue" link)
   └──────────────────────────▶ /search?mlsId=N ─▶ modal: Loading ─▶ sold record (state 4)
```

**A8.2 Changes on `/vow-access` (small, same page and styles)**

1. New param `tab=signin|register`. When `tab=signin`, the **Sign In** tab is active on load and the email field gets focus (no auto-focus on phones if it would pop the keyboard over the context line; Tech: focus only at ≥ 861 px). Default stays Create account when no `tab` is given (other entry points unchanged).
2. **Context line** above the tabs, only when `redirect` starts with `/search?mlsId=`: Content slot (e.g. "Sign in to see the sold home you opened. You'll come right back to it."). No address (we don't know it signed out, and must not show sold facts).
3. Redirect already survives Forgot password (`resetRedirect`) and registration. Keep it that way; add a smoke check for `redirect=/search?mlsId=…`.
4. Success panel: keep the 1.4 s auto-continue; the "Continue →" link stays as a fallback.
5. The floating HAI and Narges bubbles cover the right edge of the inputs at 390 px. On `/vow-access`, hide both while an input has focus, or give the form 72 px right padding below 480 px. (Minor; same fix helps every form page.)

**A8.3 Narges in the admin**
- Her `admin_session` cookie (`Path=/`) counts as signed in on `/search/api/listing`: state 4, with the admin-only line in state 6.
- She has no VOW account under narges@. Nothing changes for her.

### A9. Accessibility checklist for phase A

- Links: the address is the accessible name; the screen-reader suffix says it opens a new tab or the site; the arrow icon is `aria-hidden`.
- Admin phone cards: the Use toggle has a unique accessible name per comp; tab order is toggle → link → next card.
- Modal states: focus moves to the modal title on open and on each state change (`aria-live="polite"` on the state container); Escape closes on desktop; focus returns to the opener when it was opened in place.
- Touch targets ≥ 44 px for the toggle, the address link, the pills and the close button. Inputs on `/vow-access` stay 16 px (no iOS zoom).
- Contrast: ink on white 16.8:1; slate #6E6E73 on white 5.1:1 (fine for the 12 px MLS line).

---

## Phase C. Active buyers panel

### C1. Who is an active buyer

- **Source:** Follow Up Boss people (the existing `fetchFubContacts` read with its cache; no per-row FUB calls) whose **stage** is one of the stages in a new setting, optionally narrowed by a **tag**.
- **Setting** (in Integrations → Follow Up Boss card): "Active buyers are contacts in stage(s) [multi-select of the account's real FUB stages] with tag [optional, text]". Seeded with Narges's answer to question N1. Until it is set, the panel shows its "not set up" state (C5). No hard-coded stage name.

### C2. Signals per buyer (all from data we already read)

| Signal | Source | Notes |
|---|---|---|
| `todayEvent` | Calendly events today (Ottawa time) whose invitee email matches one of the person's FUB emails | That is a **meeting**, not necessarily a showing. See C3 and question N2. |
| `lastTouch` | The latest of: FUB `lastActivity`; the last **outbound** `mailbox_messages` to any of the person's emails; the last reply sent on an inquiry with that email (`inquiry_activity`) | FUB `lastActivity` also moves on inbound events, so it can make a buyer look more recently touched than they are. Accepted: it errs toward quiet, not toward nagging. |
| `preApproved` | FUB tag matching "pre-approved" (case-insensitive, hyphen optional, not "needs pre-approval"), or a FUB custom field whose label contains "pre-approv" and has a value | Question N3 confirms how she marks it |
| `needsPreApproval` | FUB tag "needs pre-approval", **or** not `preApproved` while at least one other active buyer *is* marked pre-approved | Guard: if nobody in the list is marked pre-approved, Narges isn't tracking it in FUB, so neither word is shown for anyone (otherwise every row would say "Needs pre-approval") |
| `area` | The area of the client's active saved search (`saved_searches`, matched by email), else a FUB custom field labelled area / neighbourhood / target, else none | Shown only as part of "Pre-approved · {area}" |
| `addedAt` | FUB `created` | For "New this week" and the number card's "added this month" |

### C3. One status word per row, in this order (first match wins)

| Priority | Condition | Word (copy slot) | Tone |
|---|---|---|---|
| 1 | `todayEvent` | **"Meeting today · 4:00"** (new slot `t.buyers.st.meeting`, replaces `t.buyers.st.showing` until a showings source exists, N2) | Ink, semibold |
| 2 | `lastTouch` ≥ **10 days** (one constant, `BUYER_NO_TOUCH_DAYS`) | `t.buyers.st.notouch` "No touch {n} days" | **Amber** text (#8A6100) plus a small clock icon; the word carries the meaning |
| 3 | `needsPreApproval` | `t.buyers.st.needs_preapproval` | Slate |
| 4 | `preApproved` | `t.buyers.st.preapproved_area` or `t.buyers.st.preapproved` | Slate |
| 5 | `addedAt` within 7 days | `t.buyers.st.new` | Slate |
| 6 | else | `t.buyers.st.lastcontact` "Last contact {age} ago" | Slate |

"Showing today" (Narges's picture) needs a real showings source: FUB appointments of a showing type (OIH doesn't read `/v1/appointments` today) or ShowingTime through NRG Agent. Until one exists, the word is "Meeting today", so the dashboard never claims a showing it can't see.

### C4. Layout and behaviour

- **Rows:** phone **5**, desktop **6**. Sort by the priority above; within priority 1 by event time; within 2 by days, most first; everything else by `lastTouch`, **oldest first** (the next buyer about to go stale surfaces before the ones she just called).
- **Row:** name left (15 px semibold, one line, ellipsis), status word right (14 px, never truncated except the area part, which ellipsizes inside the word). Whole row is one 48 px tap target → opens the existing **contact detail sheet** for that FUB person (call, email, HAIPA draft are already there). Chevron is not needed; the row has a pressed state.
- **Header link "All"** (`t.buyers.link`) → Contacts (today: Subscribers) → Follow Up Boss tab with an **"Active buyers" filter chip** applied (same rule, removable). Under a capped list, `t.buyers.more` "{n} more buyers" goes to the same place.
- **Number card** (§2.3 of the plan): "Active buyers {N}", sub-line `t.buyers.sub` = count with `addedAt` this calendar month (Ottawa).
- **Needs-you link:** buyers at priority 2 also feed one grouped Needs-you row (rank 8, §N).
- **Desktop:** same card in the Today grid; no extra columns.

### C5. States

| State | Shows |
|---|---|
| Loading | 3 skeleton rows (grey bars), header visible |
| Not set up (no stage chosen) | One line + text button "Choose the stage" → Integrations, FUB card, scrolled to the setting |
| FUB not connected | One line + "Open Integrations" |
| FUB error, cache available | The cached rows + grey line "As of {time}" |
| FUB error, no cache | `t.buyers.error` + "Try again" |
| Zero buyers | `t.buyers.empty.title` + `t.buyers.empty.sub` (stage name from the setting) |

---

## Phase D. Closing soon panel and the add/edit sheet

### D1. Data the UI needs (Tech owns the schema; `oih_closings` in D1)

`id`, `client_name` (required), `fub_person_id` (optional), `inquiry_id` (optional), `address` (optional), `close_date` (required, `YYYY-MM-DD`, Ottawa calendar date), `status` key (required: `conditional | inspection | financing | firm | lawyer | other`), `status_other` (≤ 24 chars, when `other`), `price` (optional integer, see D5), `outcome` (`null | closed | fell_through`), `removed_at` (soft delete), `created_at`, `updated_at`. No KV.

### D2. The panel

```
Closing soon                                   + Add
Today · Client 3                        Lawyer docs sent
Dec 1 · Client 5                      Inspection pending   ← amber word
Dec 15 · Client 7                                   Firm
Jan 8, 2027 · Client 8                              Firm
Nov 26 · Client 2                               ✓ Closed   ← past, grey, bottom
                          2 more closings ›
```

- **Which rows:** every closing not removed, not `fell_through`, with `close_date ≥ today − 7 days`. Upcoming first by date ascending; then the past ones (date passed, or marked closed) at the bottom, newest first, in slate with a check icon and the word `t.closing.row_closed`. A past closing leaves Today **7 days** after its date (`CLOSING_KEEP_DAYS`). Nothing is deleted.
- **Caps:** phone 5 rows, desktop 6, then `t.closing.more` → a full-screen "All closings" list (upcoming, then past, then fell through), each row opens the edit sheet.
- **Left side:** date (semibold) · client. "Today" / "Tomorrow" replace the date for those two days; add the year when the date is not in the current year. Dates are Ottawa time.
- **Right side:** the status word. **Amber** (#8A6100) for `conditional`, `inspection`, `financing`; ink for `firm`, `lawyer`, `other`. The word is the cue; the colour only supports it.
- **Tap a row** → edit sheet. **"+ Add"** is the header action, a 44 px text button with a plus icon (replaces "Transactions" in Narges's picture, since Deals is on hold). Empty state has a pill `t.closing.empty.btn`.
- **Number card** "Closing in 30 days": count of upcoming closings with `close_date` in the next 30 days; sub-line per D5.

### D3. Add / edit sheet at 390 px

Full-screen sheet (the admin's existing overlay pattern on phone: sticky header, page scrolls, inputs 16 px). On desktop, a centred 480 px modal with the same fields.

```
┌ Add a closing                          ✕ ┐  sticky header, ✕ = 44×44
│                                          │
│ CLIENT *                                 │
│ [ Sar|                                 ] │  combobox
│   Sarah K. · Follow Up Boss              │  ← suggestions (FUB + inquiries)
│   Sara M. · Home Evaluation · Nov 18     │
│   Use "Sar"                              │
│ This list shows on your phone, so a      │  hint (t.sheet.client_hint)
│ first name is enough.                    │
│                                          │
│ PROPERTY ADDRESS                         │
│ [ 123 Example St, Kanata               ] │
│                                          │
│ CLOSE DATE *                             │
│ [ Dec 1, 2026                        📅 ] │  native date input
│ Tuesday · in 2 days                      │  live helper, slate
│                                          │
│ STATUS *                                 │
│ (Conditional) (Inspection pending)       │  single-select chips, wrap,
│ (Financing pending) (Firm)               │  44 px tall, ink fill when chosen
│ (Lawyer docs sent) (Other…)              │
│ [ A short word or two ]  ← only for Other│
│                                          │
│ SALE PRICE (optional)          ← D5      │
│ [ $                                    ] │  inputmode="numeric"
│                                          │
│ LINKED INQUIRY (optional)                │
│ [ None                               ▾ ] │  native select; only this client's
│                                          │  inquiries when a match exists
│ Only you see this list. It isn't sent    │  t.sheet.note
│ to anyone.                               │
│ ── edit mode only ──                     │
│ Mark as closed · Fell through            │  two text buttons, 44 px
│ Remove from list                         │  slate text button, confirm dialog
├──────────────────────────────────────────┤
│ (        Save        )   Cancel          │  sticky footer, safe-area inset
└──────────────────────────────────────────┘
```

Field rules:
1. **Client (required).** Type-ahead after 2 characters, from the cached FUB people list plus inquiries of the last 12 months (name + source + date). Choosing a suggestion stores `fub_person_id` / `inquiry_id` and shows the name as a chip with an × to clear. The last suggestion is always "Use '{typed}'" so a client who isn't in FUB yet is fine. Max 40 chars.
2. **Property address (optional).** Plain text, `autocomplete="off"`, max 80 chars. When the chosen inquiry has an address, pre-fill it (editable).
3. **Close date (required).** Native `<input type="date">` (iOS wheel, Android picker). Under it a live helper: weekday plus "in N days" / "today" / "N days ago". A past date is allowed; the helper adds "This will show as Closed."
4. **Status (required).** Single-select chips (`role="radiogroup"`, each chip `role="radio"`), in deal order: Conditional, Inspection pending, Financing pending, Firm, Lawyer docs sent, Other…. "Other…" reveals a 24-char text field. Default on Add: none selected.
5. **Sale price (optional)**, see D5.
6. **Linked inquiry (optional).** Native select listing that client's inquiries (`t.sheet.inquiry_opt`); hidden when there are none. "None" first.
7. **Validation** on Save only, inline under each field (`t.sheet.err.*`), focus moves to the first error. No disabled Save button.
8. **Save:** button shows a spinner and "Saving…", sheet stays open until the server answers; on success the sheet closes, the panel re-renders, toast `t.sheet.saved` (3 s, `role="status"`). On failure: `t.sheet.err.save` above the footer, inputs kept.
9. **Cancel / ✕** with unsaved changes: a confirm ("Discard changes?" Content slot). Without changes: close at once.
10. **Edit-only actions:** "Mark as closed" sets `outcome=closed` (useful when it closes early); "Fell through" sets `outcome=fell_through` and drops it off Today immediately (kept in All closings); "Remove from list" soft-deletes after the confirm `t.sheet.remove_confirm` (dialog buttons `t.sheet.remove_yes` / `t.sheet.remove_no`, the destructive one not pre-focused). Content's confirm text says "can't be undone"; it is a soft delete in data, but there is no undo in the UI, so the wording stays honest.
11. **Entry points:** the panel's "+ Add", the empty-state pill, and later (optional) "Add close date" in an inquiry's detail sheet, which pre-fills client, address and inquiry.

### D4. Needs-you row for a closing

Every closing that is not closed, removed or fell through, with `close_date` today, tomorrow, or in 2 or 3 days, gets its own Needs-you row (rank 3, §N): title `t.needs.closing.title.*`, sub `t.needs.closing.sub` ({address} · {status}), button `t.needs.closing.btn` "Open" → the edit sheet. Tone: red when it's today or tomorrow **and** the status is amber (a condition still open); amber otherwise.

### D5. "Closing in 30 days · $ volume"

PLAN §2.3 wants a dollar volume, which needs a price. Content flagged that the sheet had no price field (copy file, wording question 4). My call: **include an optional Sale price field**; the card shows "{n} closings" with the sub-line "${volume} volume" when at least one has a price, and "Next: {Mon D}" otherwise. If Roozbeh would rather not have a dollar figure on a screen Narges may show clients, the field and the volume line come out together (one constant, `CLOSING_SHOW_VOLUME`). This is Roozbeh's call, not Narges's.

### D6. States

| State | Shows |
|---|---|
| Loading | 3 skeleton rows |
| Zero rows | `t.closing.empty.title`, `t.closing.empty.sub`, pill `t.closing.empty.btn` |
| Load error | `t.section_error` + "Try again"; "+ Add" still works |

---

## N. Needs you today: the ranking rule

The list is built in one pass and sorted by **rank, then by the tie-break**. One row per item unless it says "grouped". Every row has a dot **and** a tone word (`t.tone.red` "Urgent" / `t.tone.amber` "Today" / `t.tone.grey` "When you can"), visible on desktop and announced on phone (on phone the word may be visually hidden if Design keeps only the dot; it is then in the row's accessible name). The meta line always carries the time fact (age or "in N days").

| Rank | Row | Source | Grouping | Tone | Tie-break | Button → |
|---|---|---|---|---|---|---|
| 1 | New inquiries not replied | D1 `inquiries` status new, not archived or test | **Grouped**: one row, count, oldest age, up to 3 categories | Red | — | Inbox, filter New |
| 2 | Client replied to your email | inbound `mailbox_messages` on an inquiry thread, newer than her last outbound on it | One row per client, max 3; a 4th or more collapses into one grouped row | Red | Oldest reply first | Reply → that inquiry's reply box (grouped: Inbox, filter Client replied) |
| 3 | Closing in 0–3 days (phase D) | `oih_closings` | One row per closing | Red if today/tomorrow and status is a pending condition; else amber | Soonest first | Edit sheet |
| 4 | Report ready to send (Home Evaluation or comparison) | Inquiry status "report ready", not yet sent | One per inquiry | Amber | Oldest first | Review report |
| 5 | Comparison needs MLS® PDFs | status "Needs MLS PDFs" | One per inquiry | Amber | Oldest first | Add PDFs |
| 6 | Other inquiries waiting on her (Viewed, Showing done, …) | The existing waiting-on-Narges badge logic, minus anything already in ranks 1, 2, 4, 5 | **Grouped** | Grey | — | Inbox, filter waiting |
| 7 | HAIPA drafts waiting (greetings, saved-search results, favourite suggestions, other drafts) and Video Studio scripts waiting | `haipa_drafts` pending; Video Studio queue | HAIPA: **grouped** when 2 or more; Video Studio: one row | Grey | Oldest first; HAIPA before Video Studio | Review |
| 8 | Active buyers not touched in 10+ days (phase C) | §C2 `lastTouch` | **Grouped**: "{n} active buyers not contacted in 10+ days" (Content slot) | Grey | — | Contacts, Active buyers filter, sorted by last touch |

Rules:
- **Dedupe:** an inquiry appears in one row only, at its highest rank.
- **Cap:** phone shows the first **5 rows**, desktop **6**; then `t.needs.more` "Show {n} more" expands in place (no navigation). The header count "{n} things need you" counts **rows** (a grouped row counts as one), all of them, not just the visible ones.
- **A row disappears** as soon as its source changes (status flips, draft sent, closing marked). The page re-fetches on focus/visibility change (`visibilitychange` → visible), not on a timer.
- **Empty:** `t.needs.empty.title` / `.sub`.
- **Not in Needs you:** birthdays and anniversaries (they have their own card and Stay in touch), listings at 30+ days (My listings flags them).

---

## J. Inbox quick actions: archive, close or remove from the list without opening (PLAN §4.1)

Narges's items 11 and 12 (2026-11-29): remove, close or archive an email or inquiry straight from the Inbox list, unread ones included, without opening it, with Undo.

### J0. What is there today (the three checks)

Checked in code and in the browser: the real `renderAdminDashboardPage` output with mock data (`_checks/preview/admin.html`, served by the `admin-mobile-preview` config), Inbox panel at **390 × 844**, `visibilityState` "visible". One mock card, Home Evaluation, status New, 1-line message.

**(a) Are Archive / Closed / Move to Test visible on the 390 px phone card? Mostly no.**
- The phone layer hides them on purpose: `worker.js` ~33954–33957 sets `display:none !important` on `[data-view-detail]`, `.folder-btn` (Move to Test / Move back to Inbox), `[data-action]` (**Archive / Restore**) and the FUB link inside `#inbox-list .item-actions`. Measured: Archive, Move to Test and View Full Details report `display:none`.
- What is visible, in a 2-column grid: **Reply by Email | Call** at **196 px** from the card top, then the **status dropdown** full width at **246 px**, then **View CMA Report | HAIPA** at **296 px**. The card is **353 px** tall (one-line message; up to about 380 px with the 3-line clamp), so about 2.3 cards fit on a screen.
- So on her phone the **only** list-level way to finish an item is the status dropdown, second row, by choosing **"Closed"** (the last of 7–8 options, in every category's flow). **Archive and Move to Test exist only inside the detail sheet** (`#detail-archive-btn` ~28385), which means opening the item. That is almost certainly what she means.

**(b) Does tapping the card or a button mark an unread inquiry as read? No.**
- There is no read/unread flag on inquiries. "Unread" is the status **New**; "read" is the status **Viewed** (`INQUIRY_STATUS_META.read`, label "Viewed", ~6149).
- `read` is set in only two ways: Narges picks "Viewed" in the dropdown, or an internal note is added while the status is New (`nextAutoInquiryStatus`, `note_added` → `read`, ~6236). Opening the card (`openInquiryDetail`, ~28305) sends no status change; the card's tap handler only opens the sheet.
- Archive is a status (`archived`), set via `POST /api/admin/inquiries/status`, so it works on a New item without opening it. The detail sheet's Archive works the same.
- Side issue found: **Restore always sets `new`** (card `data-action="new"`, sheet ~28437), so archiving and restoring a Replied inquiry silently turns it back into New and counts it in the badge again. Undo must not copy that.

**(c) Is there an Inbox view for Outlook mail not filed under an inquiry? Yes, but it's tucked away.**
- An email from someone with an inquiry is filed under that inquiry (status flips to Client Replied). In the list it **is** an inquiry card, so the actions here cover it.
- An email from a sender with no inquiry goes to **"Unmatched emails (N)"**, a small pill in the mailbox sync strip at the top of the Inbox (~34117). It opens a sheet (`openUnmatchedEmails`, ~27328) where each message has **Attach to inquiry** and **Ignore**. "Ignore" is, in effect, her archive for those emails: 12 px text, about 30 px tall, no Undo, and the label doesn't say archive.
- There is no admin view of all Outlook mail, by design; everything else stays in Outlook.

### J1. Phone quick-action row (≤ 860 px)

**Decision: a visible row, no swipe in this phase.** Swipe-to-archive can't be discovered (she didn't find the existing buttons), fights vertical scrolling on a long list, has no keyboard or screen-reader path, and is easy to fire by accident on a real lead. If she asks for swipe after using the row, it can come later as an extra on the same actions.

Add **one row at the bottom of each Inbox card**, under the existing grid, separated by a hairline. It has three equal buttons, 44 px tall, outline style (not filled, so Reply stays the visual primary):

| Tab | Button 1 | Button 2 | Button 3 |
|---|---|---|---|
| Inbox | **Archive** | **Close** | **More ⋯** |
| Closed | Archive | **Reopen** (status → the one before Closed, from the activity log; fallback Viewed) | More ⋯ |
| Archived | **Restore** (to the previous status, J2) | Close | More ⋯ |
| Test | **Back to Inbox** | Archive | More ⋯ |

- **Archive** → status `archived` (leaves Inbox, appears under Archived).
- **Close** → status `closed` (leaves Inbox, appears under Closed). The same as picking Closed in the dropdown, now one tap.
- **More ⋯** opens a phone action sheet (bottom sheet, 56 px rows, Cancel at the bottom): **Remove (move to Test)** · **Select several** · **View full details**. Content words "Remove"; the sheet line under it explains, e.g. "For spam and tests. It stays in the Test folder."
- None of these buttons opens the item, and none changes New to Viewed. The row's buttons carry `data-stop` like the others.
- The status dropdown stays where it is (more choices than the row).
- Desktop (≥ 861 px): the existing Archive, status menu and Move to Test buttons stay. Add the Undo toast (J2) and select mode (J3) there too, so both layouts behave the same.
- Placement trade-off, said plainly: the row adds about 56 px to each card and sits about 300–350 px down it. Putting a ⋯ at the card's top right was the alternative (always in view, but two taps for everything). Narges asked for one tap, so the row wins. Design may tighten card spacing to win the height back.

### J2. Undo toast (8 seconds)

- **What happens on tap:** the card collapses out of the list at once (200 ms height and opacity; no animation under `prefers-reduced-motion`). The request is sent immediately; nothing waits for the toast to expire.
- **The toast:** a dark pill (#1D1D1F, white text), pinned 12 px above the bottom tab bar (and above the select-mode bar, J3), full width minus 16 px gutters, safe-area aware. Text on the left: "Archived · {name}" / "Closed · {name}" / "Moved to Test · {name}" / "Archived 4 inquiries". On the right, an **Undo** button, 44 × 44 px minimum, underlined white text. `role="status"`, `aria-live="polite"`.
- **Timing:** visible **8 s**. The timer pauses while a finger is on the toast or it has focus or hover, and resumes after. A second action replaces the toast; the first action stays done (and is still undoable from its own tab).
- **Undo** restores the **exact previous state** of every item it covers: status **and** folder. The client keeps `{id: {status, folder}}` from before the action. The card animates back into place and the toast changes to "Restored" for 2 s. The badge count is refreshed.
- **Failure:** if the action's request fails, the card comes back and the toast says "Couldn't archive. Try again." (Content slot) with no Undo. If Undo itself fails: "Couldn't undo. It's in Archived." with a link to that tab.
- After 8 s the toast goes. Restore (Archived tab) and Back to Inbox (Test tab) remain the long-term undo, and **Restore now restores the previous status** (from the last `status_change` in the activity log; fallback New), fixing the J0(b) side issue.
- **Server (Tech):** a bulk endpoint, e.g. `POST /api/admin/inquiries/bulk {ids, status?, folder?, restore?: {id: {status, folder}}}`, logged per row like today, returning the previous state of each row. Today `/inquiries/status` takes one id and `/inquiries/folder` only knows test/inbox.

### J3. Select mode (several at once)

- **Enter:** "Select" text button in the Inbox toolbar (next to Sort & dates, 44 px), "Select several" in the More ⋯ sheet, or a long-press (500 ms) on a card. Long-press is a shortcut, not the only way.
- **In select mode:**
  - Top bar: "{n} selected" with **Cancel** on the left (replaces the menu button).
  - Each card shows a 44 × 44 px checkbox at its top left. A tap anywhere on the card toggles it, and nothing opens. The quick-action row and the grid buttons on cards are hidden, so a stray tap can't send or call.
  - A "Select all {n} in this view" link above the list applies to the current tab, category filter and search.
  - The bottom tab bar is replaced by a **sticky action bar**: **Archive · Close · Remove** (Remove = move to Test), plus **Back to Inbox** in the Test tab and **Restore** in the Archived tab. Buttons are disabled until one item is ticked.
- **Act:** one bulk request; the cards collapse; select mode ends; Undo toast "Archived {n} inquiries · Undo" (8 s, restores each item's own previous state).
- **Leave:** Cancel, the Android back gesture, or switching tab or panel. The selection is not kept.
- **Desktop:** the same mode, with a checkbox column and the action bar at the top of the list.

### J4. "Remove" is never a hard delete

- "Remove" in the More sheet and in the select bar means **move to the Test folder** (for spam, tests, duplicates). It has Undo, and "Back to Inbox" is always available from the Test tab.
- No hard delete anywhere in the Inbox list or in select mode. A real lead is never destroyed from the list (the 2026-10-01 lost-lead incident). Permanent deletion stays where it is today ("Clean up test inquiries", Test folder only) or in Account data tools if Roozbeh wants one; it keeps its own explicit confirm.

### J5. Unmatched emails (the "emails" in her request)

- Rename the strip pill's role in words: Content to choose, e.g. "Emails not linked to a client (N)". It stays at the top of the Inbox.
- In the sheet, per message: **Attach to inquiry** (primary) and **Archive** (secondary; today's "Ignore", same endpoint). Both are 44 px tall at full width on phone. Archive shows the same Undo toast (8 s); that needs an "un-ignore" call (Tech: `POST /api/admin/mail-sync/unignore` or a flag on the ignore call).
- **Admin-only, as PLAN decision 10 recommends:** archiving in the admin does not move the message in Outlook. A one-line note at the top of the sheet says so (Content slot). Moving it in Outlook too waits for Mail.ReadWrite, which is Roozbeh's console step.

### J6. Accessibility for J

- Quick-row buttons have unique accessible names: "Archive inquiry from {name}".
- Select-mode checkboxes are real `<input type="checkbox">` elements labelled with the client's name. The card's tap-to-toggle is a convenience; the whole card gets no extra ARIA role.
- The toast never takes focus; Undo is reachable by keyboard (focusable in DOM order after the list, plus Ctrl/⌘+Z on desktop while the toast is visible).
- Under reduced motion: no collapse animation, the card is removed at once.

---

## Questions for Narges (one each, plain)

- **N1.** In Follow Up Boss, which stage (and tag, if any) do you put buyers you are actively working with in?
- **N2.** When you book a showing, where does it go: Follow Up Boss appointments, Calendly, ShowingTime, or only your Outlook calendar?
- **N3.** How do you mark a buyer as pre-approved in Follow Up Boss: a tag, a field, or not at all?
- **N4.** When you say "remove" an inquiry, do you mean spam or a test you never want to see (we'd hide it in the Test folder), or a real client you're simply done with (that's Archive)?

(Roozbeh, not Narges: D5, the dollar volume on the Closing card; and decision 1, already recommended in the plan, which this spec builds on: the whole sold record waits behind sign-in.)

## Decisions I made (reversible, each one constant or one rule)

1. The address text is the link; no separate View button; the whole row is never a link (A1).
2. New tab in the admin and on web reports (A1.6).
3. Admin comps become cards on phone, with a separate 44 px Use toggle (A3).
4. The deep-link modal always opens immediately and has 7 explicit states; no more silent fallback to the wizard (A7).
5. Sold records get a sold header with no mortgage calculator and no "Schedule a Showing" (A7.4).
6. `/vow-access` gains `tab=signin` and a context line when coming from a listing (A8.2).
7. "Meeting today" instead of "Showing today" until there is a showings source (C3).
8. No-touch threshold 10 days (`BUYER_NO_TOUCH_DAYS`); pre-approval words hidden when nobody is marked pre-approved (C2/C3).
9. Closing soon: past closings stay 7 days (`CLOSING_KEEP_DAYS`); explicit "Fell through" and "Mark as closed" actions; soft delete (D2, D3).
10. Optional sale price field for the volume card, behind `CLOSING_SHOW_VOLUME` (D5).
11. Inbox quick actions are a visible row on each phone card (Archive · Close · More), not a swipe; Undo restores the exact previous status and folder; Remove = Test folder, never a hard delete; Restore stops resetting to New (J1–J4).
12. Full-screen sheet on phone for Add/Edit closing (Content's note says "bottom sheet"; with six fields and the keyboard up, a full-screen sheet is the admin's existing pattern and scrolls properly).

## For other disciplines (via Rome)

- **Content:** new slots: `t.buyers.st.meeting` ("Meeting today · {time}"); the `/vow-access` context line; the modal loading and upstream-error lines (A7 states 1 and 7); "Ask Narges about this sale" (sold CTA); "Discard changes?" confirm; "Mark as closed" / "Fell through" labels; the grouped Needs-you row for no-touch buyers; "Choose the stage" / "Open Integrations" / "As of {time}" for Active buyers states; the sold header sub-line pattern.
- **Design:** the sold header (A7.4), the gate card inside the modal shell, the "no longer available" icon, admin comp cards at 390, the status chips in the sheet. Amber #8A6100 is the only urgency colour besides red; it always sits next to a word.
- **Tech:** API status codes for `/search/api/listing` (401 sign-in / 401 refresh / 404 / 502); `tab=` param on `/vow-access`; `matchMedia` card render in `renderComps()`; `oih_closings` fields per D1; Active buyers setting in the FUB card; constants `BUYER_NO_TOUCH_DAYS`, `CLOSING_KEEP_DAYS`, `CLOSING_SHOW_VOLUME`; smoke checks for the deep-link states and the redirect round trip.
- **Phase J, Tech:** keep the grid buttons hidden on phone as they are; add the new quick-action row and More sheet; a bulk status/folder endpoint that returns the previous state; Restore uses the previous status; an un-ignore call for unmatched emails. **Content:** quick-row labels, More sheet lines, toast texts (done, failed, restored, bulk), select-mode labels, the unmatched-emails pill and its admin-only note.
- **QA:** click-test PDF links on a real iPhone (Mail, Files, Gmail app) and an Android (Gmail); the full signed-out → sign-in → same listing loop, including Forgot password; 0 overflow at 360/375/390 for the admin comp cards and the closing sheet with the keyboard open.
