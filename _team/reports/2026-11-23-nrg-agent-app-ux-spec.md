# NRG Agent app: three bug fixes + Assign and Team — phone-first UX spec

_UI/UX for Rome, 2026-11-23/24. Client `nrg-ai/src/b0_agent_client.js`, server `nrg-ai/src/b0_agent_app.js`. Existing vocabulary only (`.card .list .item .row-btns .btn(.pri) .chips .chip.on .pill .field .back .hello .summary h2.sec .note[role=status] .empty .msg.err`, `window.confirm`). New CSS: one block appended to `AG_APP_CSS` (`.viewer`, `.sheet`, `.toast`, `.updbar`, `.ptr`, `.selbar`, `.btn.ico`), tokens only, dark scheme inherited from the token set._

Mocks (light kit, 390 px, hash switches state): `_team/reports/mocks/2026-11-23-nrg-agent-app/viewer.html` (`#pdf #loading #error #word #html`) and `inbox.html` (`#rows #select #empty`). Screenshots in `.../shots/`. Local static server: `.claude/launch.json` → `ux-mocks` (:8766).

**Verified in the browser pane:** the local preview (`nrg-agent-local`, seeded local-only account) at 390×844 in light and dark: Today (overdue + Waiting for you), More, Documents (`Open` is `target=_blank` to `/api/documents/<id>/file`; row buttons measure **38 px**, under 44). File route headers checked: `inline` + `content-security-policy: default-src 'none'`, no frame-deny (safe to iframe HTML docs, fetchable by PDF.js). Mocks checked at 390 and 360: no horizontal overflow, every tap target ≥ 44 px. **Not verified:** the Inbox section live (the local preview has no Outlook connection, so `mailRow` was read from code); anything on a real iPhone (PDF.js memory on a long CMA, `navigator.share` with files, swipe vs. iOS back-swipe).

---

## 0. Shared pieces (build once, used by B8, B10, Q1, Q2)

- **Sheet stack.** `openSheet(kind, el)` appends a `.sheet` (bottom panel, `max-height: 85dvh`, radius 18 top, handle bar, backdrop `rgba(19,19,26,.35)`) or `.viewer` (full screen). On open: `history.pushState({ nrgSheet: kind }, "")`, `app.inert = true` for the content behind, focus the sheet's first control (viewer: Close). Close button calls `history.back()`; a `popstate` while a sheet is open closes it (Android back, iOS edge-swipe in browser mode). Escape closes (desktop). On close: remove, `app.inert = false`, return focus to the opener. One sheet at a time. Backdrop tap closes `.sheet`, never `.viewer`.
- **Toast.** `toast(text, undoFn)`: `.toast` fixed 12 px above the tab bar, ink background, `role="status"`, 5 s, one at a time (a new toast replaces the old). Optional **Undo** button 44 px. Respect `prefers-reduced-motion` (no slide).
- **Touch targets.** Every new button `min-height: 44px`. Fix the 38 px `.row-btns` buttons on Documents/Library/Today too: add `.row-btns .btn { min-height: 44px }` (fits at 360 in the inbox mock with the icon-only Outlook button).

## B8. Documents open inside the app and always have Close

**Problem.** In the installed iPhone app, `target=_blank` to our own domain loads the file in the app's own web view with no back or close. Every same-origin `target=_blank` has the trap: `docRow` (974), `docCard` (981), deal sheet (847), deals list (867), Library uploads (1008, when `f.url` starts with `/`), brand kit page (1172), brand files (1204). Cross-origin links (Stripe, Outlook web, Google Maps, Follow Up Boss, OneDrive) are left alone: iOS opens them in a Safari sheet that has Done (Tech confirms once on an iPhone).

**Recommendation: (a) PDF.js in a full-screen viewer, with Share as the second action.** Reasons: Close is ours on every platform; all pages scroll (an iframe/`<object>` shows page 1 only on iOS); no server rasterizer exists in a Worker (option b needs a wasm PDF renderer, too heavy for CPU limits); `navigator.share` (option c) opens the share sheet, not a full-page preview, so it is a way to send or save, not to read. Fallbacks: if PDF.js fails or is too slow on a large CMA → the error state offers Share or save (c); option (b) only if device testing shows PDF.js unusable.

**Behaviour.**
- All the links above keep their `href` (long-press, desktop middle-click) but `onclick` → `preventDefault(); openDoc({ url, download, title, format, size })`.
- `openDoc` by format: `pdf` → PDF.js; `html` → `<iframe sandbox src=url title=…>` (the file route's CSP already blocks scripts); `png/jpg/svg` → `<img>` fit to width; `docx`/`pptx`/other → info card (mock `#word`).
- PDF.js: **pdf.js 3.11.174 from cdnjs** (`pdf.min.js` + `pdf.worker.min.js`, UMD, works in our non-module script), injected on first open only. Fetch the file once (`credentials: same-origin`) → `getDocument({ data })`; keep the Blob for Share. Render pages lazily with an `IntersectionObserver` (visible ±1), canvas at container width × `min(devicePixelRatio, 2)` × zoom; free off-screen canvases (iOS canvas memory). `.vbody { touch-action: pan-x pan-y }` so a pinch can't zoom the app chrome; zoom is the − / + pill (100 → 150 → 200 %) and double-tap toggles 100/200 %.
- Top bar (mock): **Close** (× icon, 44×44, top-left, `aria-label="Close"`), centred title (ellipsis) + mono sub-line (`PDF · 4 pages`, `Word · 84 KB`, `Web page`), **Share or save** (iOS share glyph, 44×44, top-right). Share: `navigator.canShare({ files: [file] })` → `navigator.share({ files: [file], title })`, the file is pre-fetched so the tap keeps user activation; otherwise fall back to `<a href=d.download download>`. `AbortError` (she cancelled) is silent.
- History: one `pushState` per open; Back / Android back / Escape / Close all close the viewer and land on the screen she came from, scroll position intact.

**States and copy (verbatim).**
- Loading: skeleton page + `role=status` "Opening the PDF…", then "Page 1 of 4" as pages draw. 20 s timeout → error.
- Error: **"Couldn't show this PDF here."** / "You can still share it or save it to Files." / [Share or save] [Try again]. Offline: "You're offline. Open it again when you have a connection."
- Word / PowerPoint: **"Word files open in your phone's apps."** (or "PowerPoint files…") / "Tap Share or save, then pick Word, Files or Mail." / [Share or save] [Make a PDF version] (calls the existing `/api/documents/<id>/convert` with `pdf`, then opens it).
- Zoom pill label: "Page 2 of 4 · 150%" (`aria-live=polite`).

**A11y.** `role=dialog aria-modal=true aria-labelledby` title; focus to Close on open, back to the opener on close; each page canvas `role=img aria-label="Page n of N"`; buttons labelled; content behind is `inert`.

**Supersedes** the forms spec (2026-11-20 §3 Screen 5) line "the native viewer via `target=_blank` is the right phone experience": Narges's report shows it traps her. Review page "Open PDF" uses `openDoc` too.

**Acceptance (390 px; final check on an installed iPhone app).** 1) Documents → Open a 2+ page PDF: viewer covers the screen, all pages scroll, Close top-left returns to Documents at the same scroll. 2) Browser back (or Android back) closes the viewer, does not leave the app. 3) Escape closes on desktop. 4) Share or save opens the share sheet with the PDF (iPhone) or downloads (desktop). 5) A Word doc shows the info card; Make a PDF version opens the PDF. 6) An HTML doc renders in the iframe with Close. 7) Airplane mode → Open shows the offline line, Close works. 8) Brand kit page and a Library upload open in the viewer. 9) VoiceOver: focus lands on Close; Close is announced as "Close, button".

## B9. The app stays fresh without closing it

**Behaviour.**
1. **Refresh on return.** `visibilitychange` → `visible` and window `focus` → `quietRefresh()` for the active screen, at most once per **20 s** per screen. Chat: reload history only if not `state.busy` and the composer is empty.
2. **Light poll while visible.** Today every **60 s**, Clients list every **120 s**; detail pages, Chat, More, Set up: none. One `setInterval` (15 s tick) that checks the screen and the timers; nothing runs while `document.visibilityState !== "visible"`.
3. **Quiet refresh.** Split each list renderer into fetch + draw (`renderToday(view, data)`). Fetch; if the JSON equals the last one, only update "Updated 9:41"; if it differs, draw into a detached view and swap it in, restoring `scrollTop`; open detail (`clientId`, `dealId`) is kept. "Loading…" only on the first load of a screen. **Skip** (try again next tick) while: a text field has focus, a sheet/viewer is open, select mode is on, a swipe is in progress, or an action button shows "Sending…/Checking…".
4. **Push while open.** Service worker `push` → after `showNotification` (iOS requires it) → `clients.matchAll({ type: "window" })` → `postMessage({ type: "nrg:push", url })`. Page listener → `quietRefresh({ force: true })` + Today badge. `notificationclick`: if a window exists, `focus()` it and `postMessage({ type: "nrg:open", url })` (page parses `tab`/`deal` like the boot code and goes there); else `openWindow(url)`.
5. **Pull to refresh** on Today and the Clients list only (not Chat, detail pages or forms). Touch only: starts when `view.scrollTop <= 0` and the finger moves down; non-passive `touchmove` calls `preventDefault()` only after 8 px of downward pull at the top (so normal scroll and iOS bounce elsewhere are untouched). `.ptr` indicator above the content follows the finger at half speed (max 72 px); release past 56 px → spinner + "Refreshing…", then "Updated just now"; under 56 px springs back. Reduced motion: no spring, the indicator just appears/disappears.
6. **Tap alternative (always present).** Under the Today summary and under the Clients search: `.note` line "Updated 9:41" + text button **Refresh** (44 px tall), same pattern as "Check mail". While running: "Refreshing…". The line has `aria-live="polite"`.
7. **New build.** Server prepends the build to `/app.js` (`var AG_APP_BUILD = "<AG_BUILD>";`, `cache-control: no-cache`). Client checks `/api/health` `build` on return-to-visible (max once per 10 min) and every 10 min while visible. If different → `.updbar` (`role=status`) pinned above the tab bar: **"NRG Agent was updated."** [**Reload**] [**Later**]. Never auto-reloads. Reload saves the composer draft to `sessionStorage` and restores it after load. Later hides it until the next return to the app.

**Acceptance (390 px).** 1) Insert a task server-side (local SQL) while Today is open: it appears within 60 s, scroll position unchanged. 2) Background the app 30 s, change data, return: updated on return. 3) Type in the chat box: no redraw while typing. 4) Pull down at the top of Today: spinner, then "Updated just now"; pulling mid-list just scrolls. 5) Refresh button works with a keyboard and VoiceOver announces "Refreshing…". 6) Bump `AG_BUILD` locally: the update bar appears within 10 min or on return; Reload keeps a half-typed message. 7) A push while open refreshes Today without a tap; tapping a notification while the app is open goes to the right screen instead of opening a second window. 8) No network requests while the tab is hidden (Network panel).

## B10. Archive from the Inbox without opening each email

**Words.** **Done** = "I handled it" (unchanged). **Archive** = "no action needed, put it away". One-time hint above the list (until her first archive, `localStorage agArchiveHint`): **"Done means you handled it. Archive means no action needed; it leaves this list."**

**Semantics (Tech confirms with Rome).** Archive sets `ag_mail.status = 'archived'` (add to the allowed list in `/api/mail/<id>/status`; Today already shows only `new`) **and** moves the message to Outlook's Archive folder when the connection allows mail write: the app already requests `Mail.ReadWrite` (b0_agent_app.js:1469), so this is on by default; connections granted before that scope fail gracefully. Graph: `POST /me/messages/{id}/move { destinationId: "archive" }`; the id changes on move, so store the new id for Undo. Endpoints: `POST /api/mail/<id>/archive` → `{ ok, outlook: true|false }`; `POST /api/mail/archive { ids }` → `{ ok, archived, outlook }`; `POST /api/mail/<id>/unarchive` (status `new`, move back to `inbox`). Archive commits at once; Undo reverses (survives an app close, unlike a delayed commit).

**Row (mock `#rows`).** Buttons: [**Reply**] (primary) [**Done**] [**Archive**] and an icon-only Outlook button pushed right (`aria-label="Open in Outlook"`, external-link glyph, 44×44). Fits one line at 360 px. The chat `mail` card gets Archive too (no swipe, no select).

**Swipe left to archive** (touch only, never the only way): direction locks after 10 px when `|dx| > 1.5 × |dy|` (vertical scroll wins otherwise); the row slides over a teal panel with the archive glyph + "Archive"; release past 96 px or 35 % of the width → archive and collapse the row; otherwise spring back. Ignore swipes that start within 24 px of the left edge (iOS back gesture). No swipe in select mode.

**Select mode (mock `#select`).** Inbox header actions: **Select** (shown when 2+ rows) and **Check mail**. In select mode the header shows **Select all** and **Cancel**; each row gets a 24 px check box in a 44 px hit area; tapping anywhere on the row toggles (`role=checkbox aria-checked`); row buttons hide. A `.selbar` (`position: sticky; bottom: 0` inside `.view`) shows "**2 selected**" (`role=status`) and [**Archive 2**] (disabled at 0). After archive, select mode ends. Polling pauses while selecting.

**Toasts (verbatim, 5 s, Undo).** "Archived in Outlook too." · "Archived in NRG Agent. It's still in your Outlook inbox." · bulk: "3 archived in Outlook too." · "3 archived in NRG Agent. They're still in your Outlook inbox." · mixed: "3 archived. 1 is still in your Outlook inbox." · Done: "Marked done." · failure (no toast, row stays, `.note` in the row): "Couldn't archive: <error>." Undo restores the row(s) in place.

**Empty state.** "All clear. Nothing new needs you." (Select hidden.)

**Acceptance (390 and 360 px).** 1) Each unread row shows Reply / Done / Archive / Outlook icon on one line, all ≥ 44 px. 2) Archive: row leaves, toast says which archive happened; with the local Graph mock the message moved (`ag_mail.status='archived'`). 3) Undo within 5 s brings it back in the same place. 4) Swipe left past the threshold archives; a short swipe springs back; vertical scrolling over rows still scrolls. 5) Select → pick 2 → Archive 2 → one toast with count. 6) Select hidden with one row. 7) VoiceOver can do everything without swiping.

## Q2. Assign a client to a team member (hand over)

**Model (Roozbeh, 2026-11-24): hand over.** The client moves to the member's list and Today; the account owner sees every member's clients through an owner-only **Mine / Team** filter and can reassign from there. No shared co-ownership. Shown only when the tenant has 2+ people.

**Client detail.** Under the pills: one `.list` row, `.t` "**Owner**", `.sub` "Narges Shahsavarani" (or "You"); owner sees a [**Change**] button; a member sees no button and the sub reads "**Assigned to you by Narges, 23 Nov**". Change → bottom sheet (§0):
```
Hand Priya Shah to…                               (sheet title)
( ) You · Narges Shahsavarani · Owner            ← me first, current owner pre-selected
( ) Sam Member · Member · active today
( ) Lee Park · Member · invited, not signed in    ← disabled, sub "Can be assigned after they sign in"
.note  Priya moves to Sam's list with her notes, to-dos and drafts. You still see her under Clients → Team.
[Hand to Sam]   (primary, label follows the pick; disabled until a different person is picked)
[Cancel]
```
Radio rows are 56 px `role=radio` in a `role=radiogroup`. Tap Hand to → `POST /api/clients/<id>/assign { user_id }` → sheet closes, Owner row updates, toast **"Priya Shah is now with Sam."** (no Undo; she can change it back). Nothing goes to the client. The member gets an internal push: **"New client: Priya Shah"** / "Narges handed Priya to you. Open to see the history."

**Today (member).** Section `h2.sec` **Assigned to you**, above Overdue, rows `button.item` → client detail: `.t` "**Assigned to you: Priya Shah, from Narges**", `.sub` "Buyer · Orleans · 2 h ago". A row leaves after she opens it or after 7 days.

**Clients list (owner only).** Second chip row under the search: [**Mine · 12**] [**Team · 9**], default Mine, choice remembered in `localStorage`. Team rows carry the owner's first name as a trailing `.due` ("Sam"). `GET /api/clients?scope=mine|team`; Team rows open the same detail page with Change.

**Server notes for Tech.** Which rows move with the client (open tasks, pending approvals, mail links) is Tech's call; the sheet `.note` must match it. A removed member's clients return to the owner (Q1).

**Acceptance (390).** 1) Owner: Change → sheet → pick Sam → Hand to Sam → toast; client gone from Mine, present in Team with "Sam". 2) Sam (second local account): Today shows "Assigned to you: Priya Shah, from Narges"; the client is in his list; no Change button. 3) Invited-not-signed-in member is disabled in the sheet. 4) Back gesture closes the sheet without changing anything. 5) Solo tenant: no Owner row, no chips.

## Q1. Team gets its own page under More

**Entry.** More: a new entry row after Library (same markup as Documents/Library), owners only and only when `seats.max > 1`: `.t` "**Team**", `.sub` "2 of 5 seats · invite, rename, remove", trailing "Open". Remove the inline Team card at the bottom of More; the Set up step "Invite your team" opens this page. `state.tab = "team"`, top-bar title "Team", back "‹ More".

**Page.**
```
.hello    Team
.summary  2 of 5 seats used. Each teammate signs in with their own email and connects their own calendar.
.prog     ▮▮▯▯▯
.list     .item: status-dot · .t "Narges Shahsavarani (you)"  .sub "narges@… · Owner · active now"      [Manage]
          .item: status-dot · .t "Sam Member"                  .sub "sam@… · Member · last seen today 9:14" [Manage]
          .item: status-dot · .t "Lee Park"                    .sub "lee@… · Member · invited, not signed in yet" [Manage]
.btn.block.pri   Invite a teammate          → reveals the invite card in place (focus to Name)
.card  Name (autocomplete=name) · Email (type=email, autocomplete=off)
       .note  They get an email with sign-in steps. They sign in at app.nrgtech.ca with this email and a 6-digit code; there is no password.
       [Send invite]  .note[role=status]
```
Last seen: "active now" (< 5 min), "today 9:14", "Mon", "12 Nov". **Manage** → sheet: Name field + [**Save name**] (`POST /api/setup/team/rename { user_id, name }`, new); for members also [**Send the invite again**] (re-posts the invite) and [**Remove from team**] (red text) → `confirm("Remove Sam Member from your team? They're signed out now. Their clients come back to you.")`. Your own row: rename only. Seats full: Invite disabled, `.note` above it "All 5 seats are in use. Email info@nrgtech.ca for more." (Content to confirm the extra-seat wording against the plan.)

**Copy from the server stays** for success/failure ("Added Sam and emailed them their sign-in steps." etc.). The invite email goes to a teammate, not a client.

**Acceptance (390).** 1) Owner: More → Team opens the page; a member doesn't see the row. 2) Invite with a new @nrgtech.ca test address → row appears as "invited, not signed in yet"; seat count goes up. 3) Rename updates the row and the Q2 sheet. 4) Remove → confirm → row gone, count down, that user's session ends. 5) Full plan → Invite disabled with the note. 6) No horizontal scroll at 360.

---

## Decisions made here (for Rome)
1. **B8 viewer = PDF.js 3.11.174 (cdnjs, lazy) in a full-screen sheet with Close top-left; Share or save is the second action, not the viewer.** Server page images rejected for now (no rasterizer in a Worker).
2. **B10 Archive moves the mail in Outlook too by default** (the app already asks for `Mail.ReadWrite`), commits at once and offers Undo; the toast says which archive happened.
3. **B9 refresh is quiet and polite:** fetch, compare, redraw only on change, keep scroll, and never redraw while she is typing, selecting or viewing; new builds ask with a Reload bar, never reload by themselves.

Also decided: the Outlook row button becomes icon-only so four actions fit at 360 px; Q2 default filter for owners is Mine.

**Needs Content:** tone pass on the strings above (meaning fixed), the extra-seat line. **Needs Design:** none. **Needs Tech/QA on a real iPhone:** PDF.js memory on a 20+ page CMA, `navigator.share` with files, swipe vs. the iOS back gesture, cross-origin links showing Done.
