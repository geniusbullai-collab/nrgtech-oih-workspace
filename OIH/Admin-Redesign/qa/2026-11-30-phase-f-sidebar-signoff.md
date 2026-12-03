# QA sign-off: OIH admin phase F, sidebar headings and rename (2026-11-30)

**Verdict: SHIP (after E).** No blocking or medium defects. Two low findings follow, plus the guard gap shared with E (E1).

## Shas (reproduced by QA)
| File | sha256 (prefix) |
|---|---|
| Base: E build | 223805d07522623c |
| `_checks/patch_admin_redesign_f_sidebar.py` | 8320e7f892df32a2 |
| `_checks/build/worker.f-sidebar.js` | cd86a344683b02f0 |

```
apply on the E build  -> cd86a344683b02f0 (matches); apply again -> "no change (applied)"
F --remove            -> byte-identical to the E build; then E --remove -> byte-identical to live a79918aa
smoke on the F build  -> 335 passed, 0 failed; admin inline scripts 3/0 (F adds one); NAV_SCRIPT: 0 backslashes, 0 backticks, 0 "${"
```

## Remove-order guard across B–F (on the F build)
```
B --remove -> refusing (C, D, E, F applied), unchanged     C --remove -> refusing (D applied), unchanged
D --remove -> SUCCEEDS (LATER_PHASES = []), leaving E+F on a stack without D (see E sign-off, E1)
E --remove -> refusing (F applied), unchanged              ordered F, E, D, C, B -> back to the original bytes at each step
```
Fix as in E1: C → [D, E, F] and D → [E, F].

## Findings (ranked)
**F1. Low (copy). "Subscriber" still shows inside the renamed panel.** The sidebar, drawer, phone title and panel H1 read "Contacts & Occasions". In the panel, the visible "+ Add Subscriber" button and the hidden modal headings "Add a subscriber" and "Import subscribers from a file" keep the old word. The brief scoped the rename to sidebar, drawer, phone title and panel title, so this is consistent with the spec, but Narges will see both words on one screen. Ask Content whether "Add contact" is wanted.

**F2. Low (a11y).** The four headings are plain `<p>` elements with CSS uppercase. Their groups have no `role="group"` or `aria-labelledby`, so screen readers do not announce "Clients", "Business" and so on as group names. DOM order does equal visual order, so keyboard order is right. Suggest `role="group"` with `aria-labelledby` on each group.

## Checks that passed
- Sidebar and drawer order: Today, HAIPA | **CLIENTS** Inbox, NRG Agent (badge `#nrgk-nav-badge` inside it), Live Chat, Contacts & Occasions, Calendar | **BUSINESS** Sold Listings | **MARKETING** Blog, Market Update, Video Studio, Google Ads, Meta Ads, Google Business, Analytics | **SETTINGS** Integrations, Account. Badges came along with the moved buttons (Inbox 4, NRG Agent 2, Video Studio 1, Google Business 2).
- **Every panel reachable exactly once:** 17 nav buttons and 17 panels. No duplicate data-panel, no panel without a nav item, no nav item without a panel. I clicked all 17: each activated exactly its own panel, with no overflow and no page errors.
- **390:** the drawer was opened with a real tap; every item is at least 44 px. The drawer (`.admin-sidebar`) scrolls, and Account was reachable and hit-tested.
- **360:** no overflow; tabs are 72×54.
- **1280×700:** no overflow. The sidebar has `overflow-y:auto` (content 934 px in a 700 px window), and Account and Sign Out are reachable by scrolling.

## Live-only checks (after deploy)
1. On Narges's phone, the drawer shows the four headings, and NRG Agent's badge matches the tab count.
2. Keyboard Tab order in the desktop sidebar follows the groups.

## Cleanup
No test records. The temporary preview files have been deleted. The smoke runs rewrote `_checks/SMOKE_OK.other`, as designed.
