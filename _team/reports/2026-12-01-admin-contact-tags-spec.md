# OIH admin: Contact tags — UX spec for Tech (v1)

Date 2026-12-01 · Author UI/UX (briefed by Lux) · Project OIH · Panel `subscribers` ("Contacts & Occasions") in root `worker.js` (HTML ~39029, JS ~34400–35125, detail modal `openSubscriberDetail` ~34036, `renderSubscriberAllFields` ~34854, FUB shaper `fubShapePeople` ~10600, Mailchimp fetcher `fetchMailchimpContacts` ~11110).
Status: spec only. No code, no deploy. Decisions already made by Roozbeh: source tags (Mailchimp, FUB) read-only, admin tags in OIH D1, no write-back.

## 0. What exists today (verified in code + preview at 375 px)
- FUB contacts already arrive with `tags: string[]` (`fubShapePeople`); the "All" merge (`byKey`) drops them. Mailchimp fetcher maps name/email/phone/status only; the Mailchimp API member object carries `tags: [{id,name}]` which is not mapped yet.
- The detail modal's "Everything on file" already prints FUB tags as `.badge` spans (uppercase, radius 6). That row goes away; section 4 replaces it.
- Identity in "All" = lowercase email (`email:` key); contacts with no email get a synthetic `nomail:N` key and a disabled checkbox.
- Phone (`@media (max-width:640px)`): tables stack into cards, each `td` gets `data-label` = column header, first `td` (checkbox) is full-width. `#sub-select-bar` has no `flex-wrap`; at 375 px "Book & Note" already wraps to three lines. A fourth button needs the wrap rule in section 3.
- Reusable styles: `.filter-tab` pills (980 px radius, #d2d2d7 border, active = #1d1d1f fill), `#sub-sort` native select (radius 10, #d2d2d7), overlay modals (`sub-compose-overlay` pattern: fixed overlay rgba(0,0,0,.4), white card radius 16, padding 28, margin 16, max-height 86vh), `.item-actions` pill buttons, `.panel-sub` slate text.

## 1. Tags in the list
Column **Tags** inserted after Phone, before Subscription Date, in the All, Follow Up Boss and Mailchimp tabs (Occasions tab unchanged; Website tab gets it too since website people can carry admin tags).

Chip (new class `.ctag`, one rule set, both widths): `display:inline-flex; align-items:center; max-width:160px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:11.5px; font-weight:500; line-height:1; padding:4px 9px; border-radius:980px; margin:0 4px 4px 0;`
- Admin tag: filled fog. `background:#f5f5f7; color:#1d1d1f; border:1px solid #f5f5f7;`
- Source tag (Mailchimp or FUB): outline. `background:#fff; color:#6e6e73; border:1px solid #d2d2d7;` plus `title="From Mailchimp"` / `"From Follow Up Boss"`. No text prefix in the list (space); the source is spelled out in View Details.
- Order inside a cell: admin tags, then FUB, then Mailchimp; alphabetical within each group.
- Truncation: show at most 2 chips, then one overflow chip `+3` styled as a source chip (outline) with `title` listing the hidden tags. Clicking the row's View Details is the only expansion (the `+N` chip is not a button; the cell is not interactive, so the checkbox/row behaviour is unchanged).
- Empty: a slate em dash `—` (same as empty Phone today). Phone width: the cell is a normal card row labelled TAGS; chips right-align like other values; `flex-wrap:wrap` is inherited from the existing `td` rule, so 2 chips + `+N` never overflow at 360.
- Desktop column width: `min-width:150px; max-width:220px`.

## 2. Tag filter
One native `<select id="sub-filter-tag">` placed in the filter row right after `#sub-sort`, same inline style as `#sub-sort` (radius 10, border #d2d2d7, 13 px). Not a new pill in `.filter-tabs` (those are source tabs; a tag is a different axis, and a native select gives the OS picker on the phone with no new component).
- Options: `Any tag` (default) · optgroup **Your tags** (admin tags, with counts: `Agent (12)`) · optgroup **Mailchimp tags** · optgroup **Follow Up Boss tags`. Counts come from the loaded caches (client-side), admin counts from the tag map (section 7). Groups with zero tags are omitted.
- Single-select in v1. Combines with the source tab, search, Has Phone/Email and dates as AND (add one check to `applySubscriberFiltersAndSort`: record has a tag whose `key` equals the selected key, in either admin or source lists).
- Selected state: when a tag is chosen the summary line reads `37 of 1,783 unique people across all sources · tagged "Agent"` and the select keeps its value across tab changes; `Clear Selection` does not touch it. Reset to `Any tag` when the list reloads with `fresh=1`.
- Phone: the select is `flex:1 1 100%` under 640 px like the other filter inputs (they already wrap).

## 3. Bulk actions in the selection bar
Add two pill buttons after `Book & Note`, same inline style as it (outline pill, 12.5 px): **Add tag** (`id="sub-tag-add-btn"`) and **Remove tag** (`id="sub-tag-remove-btn"`). Order: Send Email (filled) · Book & Note · Add tag · Remove tag · Clear Selection.
Bar fix required for the phone: add `flex-wrap:wrap;` to `#sub-select-bar`, and in the ≤640 block: `#sub-select-bar { gap:8px; } #sub-select-count { flex:1 1 100%; } #sub-select-bar button { flex:1 1 calc(50% - 4px); min-height:44px; padding:8px 10px; white-space:nowrap; }` → count on its own line, buttons two per row, no three-line labels (today's "Book & Note" wrap at 375 px disappears as a side effect).

**Add tag modal** (reuse the `sub-compose-overlay` pattern, card `max-width:420px`): title `Add a tag` · line `To 9 selected contacts` (`.panel-sub`) · the tag input (section 5) · optional existing-tag chips row `Your tags` (admin tags only, tap a chip to add it to the input's pending list) · actions `Apply` (`.primary`) / `Cancel`. Apply posts `{emails, add:[...]}`; while pending the button reads `Applying…` and is disabled; on success the modal closes, chips appear in the rows immediately (update the local map, re-render), selection is kept (she may want Send Email next). Error: inline red line `Could not save the tag. Please try again.` (same `#sub-compose-err` style).

**Remove tag modal**: title `Remove a tag` · lists only admin tags present on the selected contacts, each as a 44 px row `Agent · on 7 of 9` with a checkbox; source tags are not listed (a one-line note `Mailchimp and Follow Up Boss tags can only be changed there.`). Actions `Remove` (`.primary`) / `Cancel`. No second confirmation (undo = add again). Disabled `Remove tag` button when no selected contact has an admin tag.

## 4. Per-contact editing in View Details
New block directly under `#sub-detail-meta`, above `#sub-detail-consent`: heading `Tags` in the modal's existing h4 style (13 px, uppercase, slate).
- Row **Your tags**: admin chips (filled) each with an `×` button inside the chip (36×36 hit area on phone, `aria-label="Remove Agent"`), then an inline `+ Add tag` pill (`.item-actions` style) that reveals the tag input (section 5) in place; Enter or Apply saves immediately (single-email POST) and the chip appears. Empty state text: `No tags yet.`
- Row **From Mailchimp** / **From Follow Up Boss** (each only when that source has tags): outline chips, read-only, followed by one slate line `From Mailchimp; edit there.` / `From Follow Up Boss; edit there.` The existing `Tags` pair inside "Everything on file" is removed to avoid showing them twice. When the contact has a `fubId`, the existing "View in FollowUp Boss" action is where she edits those.
- No email: rows hidden and one line `Add an email to tag this contact.` (section 6).

## 5. Tag input behaviour
One shared component (`.ctag-input`): a 44 px text field (same border/radius as `#sub-search`) with `placeholder="Type a tag…"`, `autocomplete=off`, `enterkeyhint=done`, and a suggestions list beneath it (white card, radius 12, border #ebebed, max 6 rows, 44 px each).
- Suggestions = (admin tags) ∪ (source tags from loaded caches) ∪ (starter list) filtered by prefix, case-insensitive; each row shows the name and a slate hint `your tag` / `Mailchimp` / `Follow Up Boss` / `suggested`. Choosing a source tag name creates an admin tag with that name (it does not touch the source).
- Enter, comma or tapping a row adds the pending tag as a filled chip inside the field (multi-add in one go); Backspace on an empty field removes the last pending chip; Apply saves all pending.
- Normalisation (client and server): trim, collapse inner whitespace, strip commas, max 30 characters (counter appears at 24+), dedupe by `key = name.toLowerCase()`; the display name keeps the casing first saved for that key. Max 20 admin tags per contact (server returns `too_many`; UI shows `This contact already has 20 tags.`).
- Starter list: `Agent, Lender, Past client, Buyer, Seller, Investor`. Recommendation: do NOT seed D1 rows (a tag with 0 contacts would clutter the filter); ship them as a client-side constant shown only as `suggested` in the input, and only while no admin tag with that key exists.

## 6. Empty and edge states
- Identity: tags are keyed by lowercase email, matching the list's `email:` merge key, so one tag shows on the merged person regardless of which source they came from. A contact without an email (`nomail:` key) cannot be tagged in v1: checkbox stays disabled (already), View Details shows the one-line note. This matches Send Email, which also needs an email.
- Website-only people and hand-added contacts: tag normally (they have an email).
- Many tags: list cell caps at 2 + `+N`; View Details wraps all chips; a chip over 160 px ellipsises with the full name in `title`.
- Caches loading: tags column renders `—` until the tag map and the sources arrive; the filter's optgroups fill in as each source lands (same "Still loading Mailchimp…" summary as today).
- Tag map fetch failure: list still renders; a slate line in the summary `Tags could not be loaded · Retry` (link, same as `Refresh now`), Add/Remove buttons disabled.
- Phone widths 390/360: no horizontal overflow (chip `max-width` + wrap; selection bar wrap rule).

## 7. API shape (minimal)
D1 table `contact_tags (email TEXT NOT NULL, tag_key TEXT NOT NULL, tag TEXT NOT NULL, created_at TEXT, added_by TEXT, PRIMARY KEY (email, tag_key))`, `email` stored lowercase.
- `GET /api/admin/contact-tags` → `{ tags:[{ name, key, count }], byEmail:{ "a@b.com":["Agent","Past client"] } }` — one call, loaded in `loadSubscribers` next to the three sources (1,783 people is a few KB). Serves both the column and the filter.
- `POST /api/admin/contact-tags` body `{ emails:[...], add:["Agent"], remove:["Buyer"] }` → `{ updated:<n emails>, tags:[...recount] }`. Used by bulk (N emails) and by View Details (1 email). Server normalises and dedupes; `add`/`remove` optional; 400 on empty emails; `too_many` per email as above. Admin session required like every `/api/admin/*` route.
- Mailchimp: map `tags: (m.tags||[]).map(t=>t.name)` in `fetchMailchimpContacts`; FUB already carries `tags`. The "All" merge must carry `fubTags` and `mcTags` onto the merged record (union when the same email appears in both).
- Nothing writes to Mailchimp or FUB. HAIPA can read tags later via the same GET; out of scope now.

## 8. Acceptance checklist (QA, 390 px and 1280 px)
1. All tab: a FUB contact with FUB tags shows outline chips; an admin-tagged contact shows filled chips; a contact with both shows admin first.
2. A contact with 5 tags shows 2 chips + `+3`; `+3` has a title listing the three hidden names; View Details shows all five.
3. 390 px: Tags card row labelled TAGS, chips wrap, `document.documentElement.scrollWidth === 390`.
4. Tag filter lists Your tags / Mailchimp tags / Follow Up Boss tags with counts; picking `Agent` filters to tagged people only and the summary says `tagged "Agent"`; switching source tab keeps the filter; `Any tag` restores the count.
5. Select 3 contacts → Add tag → type `agent` → Enter → Apply: chips appear on all three without a page reload; selection count still `3 selected`; `GET /api/admin/contact-tags` returns `Agent` with count 3 (and casing `Agent` if that was first saved).
6. Typing `AGENT` on another contact adds the same tag (no duplicate `AGENT` appears in the filter).
7. Remove tag modal lists only admin tags with `on x of y` counts; removing clears the chips; source tags are not offered.
8. 390 px selection bar: count on its own line, four buttons two per row, every button ≥44 px tall, no label wrapping to three lines.
9. View Details: `×` on an admin chip removes it immediately; `+ Add tag` reveals the input; Enter saves; Mailchimp/FUB rows show the "edit there" line and have no `×`.
10. A contact with no email: checkbox disabled, View Details shows `Add an email to tag this contact.`, Add tag never offered for it.
11. 31-character tag is refused with a visible message; 20-tag contact refuses the 21st.
12. Tag map request blocked (devtools offline for that URL): list renders, `Tags could not be loaded · Retry` shows, Add/Remove disabled, Retry recovers.
13. Mailchimp tab and Follow Up Boss tab show the same Tags column; Occasions tab is unchanged.
14. Keyboard: Tab reaches the tag input, suggestion rows, Apply and Cancel; Escape closes the modal; focus returns to the Add tag button.
15. `check_live_page.py` passes after deploy (no backticks, `${` or regex escapes in the new inline script).

## Needs from other disciplines
- Content: confirm button/label copy (`Add tag`, `Remove tag`, `Your tags`, `From Mailchimp; edit there.`, `Add an email to tag this contact.`, error lines). Placeholders above are written to fit; swap in place.
- Design: nothing; no new visual language, only the existing pills, fog fill and slate text.
