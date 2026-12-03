# QA sign-off: OIH bundle (Needs you, Blog 30 days, FUB "Active buyer" tag, Contact tags)

2026-12-02, QA (offline only: nothing deployed, root worker.js untouched, no email, FUB, Mailchimp or live D1 call).

## Verdict: FIX FIRST

One blocking defect, in patch 4 (contact tags): tag names are not escaped for HTML attributes. Patches 1, 2 and 3 are fine to ship. Patch 3 keeps Narges's "off wins" rule. Smoke passes 387/0 and every apply/remove/re-apply is byte-identical.

**The candidate moved while I was testing.** At 10:13 today someone edited `_checks/patch_admin_inbox_needs_you.py` (phone chip `min-height` 42px changed to 44px) and re-applied it to root. Root worker.js is now **a56d4c59**, not c1aff289. Patch 4 applied to the current root gives **2545c141**, not 5e367d5e. That one CSS line is the only difference (`diff` below), and smoke on 2545c141 also passes 387/0. Re-confirm the hash before handing over the deploy.

## Blocking

1. **Stored attribute injection / broken markup from tag names (patch 4, client).**
   - **Where.** `escHtmlAdmin` (cand.js 31349) escapes through `textContent` and then `innerHTML`. That escapes `& < >` but **not `"`**. Patch 4 puts tag names inside double-quoted attributes in:
     - `ctChip` title (34302)
     - `ctOptGroup` `value`/`data-name` (34352)
     - pending-chip `aria-label` (34458)
     - suggestions `data-ct-sugg` (34491)
     - `ctDrawPick` `data-ct-pick` (34546)
     - Remove dialog checkbox `value` (34580)
     - View Details `data-ct-detail-rm`/`aria-label` (34622)
   - **Where the names come from.** The server allows any character except a comma (`contactTagNormalize`, 11526). Mailchimp and FUB tags are not filtered at all, and FUB tags can be set by lead-provider integrations.
   - **Reproduced in the preview** (`_checks/preview/admin-contact-tags-qa1202.html`, 390 px):
     1. Add tag to the 3 selected contacts with the name `q" data-pwn="1`.
     2. The DOM now holds `<span class="ctag" title="q" data-pwn="1">` and `<option value="q" data-pwn="1" data-name="q">`.
     3. A name such as `"onmouseover="alert(1)` (21 chars, under the 30 limit) would run script in the admin origin.
   - **Functional failure with a legitimate name.** Remove dialog: tick that tag, press Remove. The dialog closes as if it worked (no error), but the POST sent `q`, nothing matched, and the tag is still on all 3 contacts. The tag cannot be removed from the UI. The filter option value is also `q`, so filtering by it shows nothing.
   - **Fix (template-safe, no backslashes).**
     - Add `function ctAttr(s) { return escHtmlAdmin(s).split('"').join('&quot;').split("'").join('&#39;'); }` and use it in every attribute position listed above.
     - Optionally, the server also rejects `" < > ` and control characters in new tag names.
     - Add a smoke case with a quote in an admin tag and in a FUB tag.

## Non-blocking (ranked)

2. **Bulk size versus the D1 per-invocation query cap** (suspicion, not reproduced live). 500 emails × 2 tags = 1,000 INSERT statements, plus the CREATE and 2 SELECTs, in one request. Fake-D1 run: 10 batches of 100, 1,000 statements. Workers Paid allows 1,000 D1 queries per invocation, and batched statements are believed to count individually. Near the cap a later batch can fail: the request returns 502 after partly applying, and the UI says "Could not save". A retry is safe (INSERT OR IGNORE). Suggest capping `emails × add.length` (for example ≤ 900) or using a single `INSERT … SELECT FROM json_each(?)`. Separately, more than 500 selected returns 400 and only the generic "Could not save the tag" message. Say "Select up to 500".
3. **The "Needs you" chip is sticky (patch 1).** Tap the red Inbox badge, go to Today, then press the Inbox nav item. Still only 6 of 13 cards are shown, with the chip pressed (verified at 1280). The docstring says the Inbox nav is unchanged. Reset `nxState.chip = false` on a plain Inbox nav or panel activation. On phone, the badge sits on the Inbox tab icon, so the same tap target opens two different views depending on a few pixels.
4. **Mailchimp tags missing just after deploy (patch 4).** The `cache:contacts:mailchimp:v1` entries were cached without `tags`. Mailchimp tags appear only after a refresh, which is 15 minutes fresh, then a stale read, then a background refresh. Bump the key to `v2` (one KV write) or tell Narges to press "Refresh now" once.
5. **Remove-order guards are incomplete** (rollback hygiene; nothing is broken in the candidate):
   - `patch_admin_redesign_j_inbox.py` LATER_PHASES lacks `INBOX-NEEDS-YOU`, but patch 1 REQUIRES J's card-row. Removing G and then J succeeds and leaves patch 1 "applied" with no J.
   - `patch_admin_redesign_k_nrg_tab.py` has no LATER_PHASES at all, and patch 4's `css` block anchors on `ADMIN-REDESIGN-K:BEGIN css`. Removing K succeeds; then removing and re-applying tags fails with `anchor found 0 times`.
   - Patch 4 itself has no REQUIRES or LATER_PHASES.
6. `ensureContactTagsTable` runs `CREATE TABLE IF NOT EXISTS` on every GET and POST. It is idempotent and safe on live D1 (no rows written, no KV), and only runs when the Contacts tab loads, not on every page view. It could be memoised per isolate.
7. Patch 3: `bxFubTaggedBuyers` JSON-parses the whole FUB contact cache (allFields, up to 5,000 people). Today's own "Stay in touch" loader parses the same cache on the same request, and the switch GET parses it again. This is CPU only, with no writes and no FUB call. Reuse the parsed copy if CPU time ever shows up.
8. **UI details.**
   - At 1280 the new Tags column (min 150 px) makes Phone wrap to 3 lines and "View Details" to 2.
   - On the Website tab the tag filter still offers FUB and Mailchimp tags, which always give "No matches".
   - The phone "+ Add tag" button in View Details is 42 px high (other targets are 44 px).
   - When tags fail to load, the summary reads "Refresh now. · Tags could not be loaded".
9. **Charset.** Control characters, zero-width characters and bidi overrides are accepted in admin tags, and email strings have no length cap. Both are admin-only. Fold them into the fix for item 1.

## Checked and OK

- **Builds and hashes.** Live f304ab92 + patches 1, 2, 3 gives c1aff289; + 4 gives 5e367d5e. The reverse also holds: 5e367d5e minus 4, 3, 2, 1 gives f304ab92.
- **Patch scripts.** Each script's `--check` returns 0 on the candidate. Removing any one script alone and re-applying it gives back 5e367d5e. Patches 1–3 re-apply as "no change". Patch 4 refuses to re-apply (exit 3, by design). A second `--remove` is a no-op. B refuses `--remove` while INBOX-NEEDS-YOU or TODAY-BLOG-30D is present, and C refuses while BUYERS-FUB-TAG is present.
- **Auth.** GET and POST `/api/admin/contact-tags` return 401 signed out. Bad JSON, a null body, empty emails, 501 emails and a 31-character tag all return 400. 30 characters is OK. A 21st tag goes to `tooMany`; that contact is untouched and the others are updated (`error: too_many` only when nothing was updated). Commas become spaces.
- **No injection on the server.** All SQL is bound parameters. Patches 1–4 add no KV writes; patch 4 asserts there is no `.put(` and makes no Mailchimp or FUB call.
- **Template-literal rule.** An independent scan of every client hunk of patches 4 and 1, plus `NX_ADMIN_JS`, found 0 backslashes, backticks or `${`. The dashboard's 3 JS inline scripts parse (`new Function`); the 4th is JSON-LD.
- **Patch 3 against PLAN §4.3.** The toggles loop runs after the FUB-tag signal and `people.delete`s on "off", so off still hides a tagged contact (code read, and covered by smoke). Contact data is read from KV only.
- **Patch 2.** Today shows "5 published in 30 days" in the preview. The window starts at `dayStart − 29 days` (it can be off by about an hour across a DST change; harmless).
- **Patch 1.** Today "Open Inbox" (single new inquiry) opens Inbox → All with 6 flagged cards pinned first (`5* 4* 3* 6* 13* 1*F …`). The card is scrolled into view, focused and highlighted for 8 s. The badge opens chip-only (6/6 flagged). FUB cards are never flagged.
- **Phone layout (390), contact tags.** No horizontal overflow on any tab, in the Add or Remove overlays, or in View Details. The phone overrides win over the later base CSS: the select-bar buttons and filter are 44 px, the chip × is 36×36, and cell chips are max 140 px. The Tags `<th>` and `<td>` line up on the All, FUB, Mailchimp and Website tabs. Mailchimp `t.name` and FUB string tags reach their tabs and the merged All row.
- **Escape key.** With the suggestions open, the 1st Escape closes the list (the dialog stays open, the input keeps "B"). The 2nd Escape closes the dialog and returns focus to the "Add tag" button.

## Commands and output (abridged to the result lines)

```
cp worker.js $S/cand.js; python3 _checks/patch_admin_contact_tags.py $S/cand.js
ADMIN-TAGS applied to …/cand.js (applied): sha256 c1aff289 -> 5e367d5e
(remove 4,3,2,1 from candidate) -> f304ab92
(live + 1,2,3,4) -> 5d390d39, 0e72b137, c1aff289, 5e367d5e
re-apply: INBOX-NEEDS-YOU/TODAY-BLOG-30D/BUYERS-FUB-TAG "no change"; ADMIN-TAGS "refusing, already applied" exit 3
single remove+reapply: each -> 5e367d5e
node _checks/smoke.cjs $S/cand.js   -> 387 passed, 0 failed (exit 0)
node _checks/smoke.cjs $S/cand2.js  -> 387 passed, 0 failed (exit 0)   [cand2 = current root a56d4c59 + tags = 2545c141]
diff cand.js cand2.js: 39529 min-height:42px -> 44px (#inbox-status-tabs .nx-chip)
fake-D1 POST: 500x2 tags -> 200, 10 batches, max 100, 1000 stmts, ddl 1; 501 emails -> 400 emails; 31 chars -> 400 tag;
  21st tag -> tooMany [qa0@…]; signed out POST/GET -> 401; quote tag accepted -> ["q\" onmouseover=\"x"]
J removed (after G) while INBOX-NEEDS-YOU applied -> succeeds, patch 1 still "applied"
K removed while ADMIN-TAGS applied -> succeeds; tags remove+reapply -> AssertionError anchor found 0 times
```

Browser pane, Chromium, light: 390×844 and 1280×800. The only console errors are the cloudflareinsights CORS failures, which come from the preview server (no app errors).

**Out of reach:** the live D1 round trip, a real Mailchimp or FUB payload (the shapes were read from the fetch code and preview mocks), and dark mode (the admin has no dark theme).

## Cleanup

- Test records: none in any live system.
- Files written: `_checks/preview/admin-contact-tags-qa1202.html`, `_checks/preview/admin-needs-you-qa1202.html`, and `_checks/SMOKE_OK.other` (timestamp rewritten by the smoke runs). Scratch builds are in the session scratchpad.

## 2026-12-02 re-check (patch 4 fix; root a56d4c59 = live with patches 1-3)

**Verdict: SHIP** patch 4 as **99b8a000** (a56d4c59 + `_checks/patch_admin_contact_tags.py`). Blocker 1 is fixed. Offline only: no deploy, no live calls.

1. **Attribute escaping: fixed.**
   - `ctAttr` (escHtmlAdmin, then `"` becomes `&quot;` and `'` becomes `&#39;`) is used at 10 sites. A scan of every ADMIN-TAGS block found no `="' + escHtmlAdmin(` or raw variable in an attribute. The one hit is the numeric `data-ct-pend` index, which is safe.
   - Preview `_checks/preview/admin-contact-tags-qa1202b.html` at 390 px, run in this order:
     1. Add `q" data-pwn="1` to 3 contacts. Result: 0 elements with `data-pwn`. The chip title and the option value/data-name hold the full name.
     2. Filter by that tag. It lists the tagged rows.
     3. Remove that tag. The dialog closes, and the tag is gone from every table cell and from the filter.
   - The "added to / removed from" summary note goes through escHtmlAdmin, in text context.
   - Mailchimp and FUB tags go through the same `ctChip` and `ctOptGroup` functions, so they are covered by the same escaping.
2. **Bulk split: OK.**
   - Server (fake D1):

     | Request | Result |
     |---|---|
     | 400 × 2 = 800 | 200, one batch of 800 |
     | 401 × 2 = 802 | 400 `too_large` (max 800), 0 batches |
     | 300 × (1 add + 2 remove) | 400 `too_large` |
     | 500 × 1 | 200, one batch |
     | batch throws | 502, 0 rows written (atomic) |

   - Client (`ctChunks`/`ctPost` run in node with a stubbed fetch):
     - 1,200 × 3 is split into sequential parts of 266,266,266,266,136 (798 statements max per call), with progress 1/5 … 5/5.
     - When part 2 fails, the other parts still apply and the message reads "Saved for 934 of 1200 contacts; 266 could not be updated. Please try again."
     - When the only part fails, the message reads "Could not remove the tag. Please try again."
   - Edge (non-blocking): if a single email carries more than 800 pending tags, the chunk size is 1 but the request is still over 800, so the server returns `too_large` and the UI shows the generic error. This is unrealistic with 20 tags per contact.
3. **mc-cache-v2: OK.** It is an inline swap of `"cache:contacts:mailchimp:v1"` to `v2` (cand 10695). `--remove` gives back a56d4c59 byte-for-byte, and re-apply gives 99b8a000 again. `--check` returns 0. No other `mailchimp:v1` reference exists. The old v1 KV entry simply expires (7-day TTL).
4. **Template rule and parsing: OK.** The independent scan of client hunks found 0 backslashes, backticks or `${`. The rendered dashboard's 5 JS inline scripts all parse (JSON-LD excluded). `node _checks/smoke.cjs <99b8a000 copy>` gives 390 passed, 0 failed, including the 3 new checks (attribute escaping, 800 cap / one batch, sequential split).

Still open (non-blocking, from the first pass):
- The sticky "Needs you" chip (patch 1, now live).
- The J and K remove guards.
- The Tags column wrapping Phone at 1280.

**Cleanup:**
- Remove `_checks/preview/admin-contact-tags-qa1202b.html` (in addition to the earlier qa1202 files).
- `_checks/SMOKE_OK.other` was rewritten by the smoke run.
