# QA sign-off: OIH /fa Persian page + Persian FAQ, re-stacked on live 1859c544 (2026-11-30)

**Verdict: FIX FIRST (one small fix), otherwise ready to ship.** The add-on rebuilds byte for byte to the lead's sha. It applies, checks, re-applies and removes cleanly on the live root. Smoke is 263/0. It changes only /fa, /narges (hreflang), /faq and the sitemap. Every other route I probed returns the same bytes as live. That covers the VOW gate and hygiene, the admin NRG Agent tab, the 404 catch-all and the trailing-slash 301, and the HAI and HAIPA prompts are unchanged too. One defect is visible on the page: on /faq, the Persian question with English in it (fa-9, Ideal Buyer Program) renders as three separate pieces spread across the row. You can see it at 360, 390 and 1280 (F1). The fix is a one-line change in the patch source. Everything else is a note.

Reviewer: QA (independent). The review ran offline against scratch copies. No deploy, no Cloudflare writes, no secrets were echoed, no forms or sign-ups. Live access was read-only: GET/HEAD on public URLs, plus `_checks/live_hash.sh`, which is a read-only comparison.

## Shas reproduced (sha256)

| File | Expected | Reproduced |
|---|---|---|
| root `worker.js` (live, untouched) | 1859c544466bbfdb… | 1859c544466bbfdb98f639a559db03c027f87dd6d1f5d588757a9b553eef4f5f |
| `_checks/patch_oih_fa_page.py` | 64660881… | 64660881283e1ae2d694358ea3495247a73f44b9ec9f8fc44fe3add6a197d775 |
| `_checks/fa_page_source.html` | b59af976… | b59af976beb1ffbdbb7560f161e4cf5ea64f104d360f9166a3a67bb84a13d771 |
| `_checks/fa_faq_source.html` | 54c836df… | 54c836df832ccfa55feb46b1a280fa70f7df13e181ad3bd1947e83bed83a659a |
| `_checks/smoke_fa.cjs` | 1fdee7fa… | 1fdee7faff725f264a43a03115e64627b0c9099a29692b18fdc165e059074239 |
| `_checks/build/worker.step3-fa.js` | 46249263e1c29023… | 46249263e1c2902388a56ed0192a9fc1dfe43e6d3dc207502d5ccd623ebcc440 |
| live Worker vs local `worker.js` (`live_hash.sh`) | match | `live 1859c544466bbfdb \| local 1859c544466bbfdb \| MATCH True` |

The add-on, applied to a scratch copy of live `worker.js`, gives 46249263…, and `cmp` says it is identical to `worker.step3-fa.js`.

## Patch mechanics (reproduced)

- `--check` on live: exit 1 (all 12 units absent). After apply: exit 0 (all 12 applied).
- Second apply: "no change", `cmp` identical (no-op).
- `--remove`: exit 0, `cmp` byte-exact with live `worker.js`.
- Partial copy (sitemap block deleted): `--check` exit 2. Re-apply restores 46249263… exactly.
- Stale anchor (live with the FAQ hero count changed to 157): apply refuses with exit 1 and leaves the file untouched (`cmp` equal). `--check` gives exit 2.
- `node --check` on the patched copy: OK.

## Smoke

- Patched copy (`node _checks/smoke.cjs <scratch>/w.js`): **263 passed, 0 failed**, 0 SKIP. That includes the 12 FA checks, 20 VOW gate, 33 hygiene, 3 contract-date, 13 phase K, 13 CMA links/phase A, 17 HAI street and the catch-all checks.
- Base (the patch removed again, which equals live): **251 passed, 0 failed**. The only extra output line is `SKIP OIH /fa Persian page: not applied`.
- Both runs wrote `_checks/SMOKE_OK.other` (the harness writes that for non-root files). `_checks/SMOKE_OK` was not touched.

## Brief items

1. **/fa renders.** Checks:
   - GET is 200 text/html. The page starts `<html lang="fa" dir="rtl">`.
   - Vazirmatn is loaded: Google Fonts link present, `document.fonts` reports Vazirmatn 400–700 loaded, and `fonts.check` is true.
   - Header and footer are the shared chrome, each wrapped in `<div class="fa-chrome" dir="ltr" lang="en">`. Computed direction is ltr/rtl/ltr.
   - Exactly one `.fa-btn`, pointing to the plain `https://calendly.com/ottawaidealhomes/consultation`.
   - No `<script>` inside `<main>`. The page's 5 inline scripts all come from the shared chrome, and all parse.
   - JSON-LD parses: ProfilePage `/fa#profile` (inLanguage fa), Person `/#narges`, FAQPage `/fa#faq` (inLanguage fa, 9 questions, the incentive entry left out). There is no birthPlace or nationality anywhere in the JSON-LD.
   - `/fa/` → 301 `/fa`. `/fa/?a=1` → 301 `/fa?a=1`. HEAD /fa → 200.
2. **/narges** carries `hreflang en → /narges` and `fa → /fa`, and so does /fa. The sitemap lists `/fa` once, with no duplicates.
3. **/faq.** Checks:
   - The old languages answer is gone and the new one is present.
   - All five new English entries are present.
   - `<div class="faq-fa" id="about-fa" lang="fa" dir="rtl">` sits inside `<section id="about">`, with fa-1…fa-10 in order.
   - The hero line and og:description both say 161, and no "156" is left.
   - FAQPage has 171 questions, 10 of them inLanguage fa.
   - Both JSON-LD blocks parse, and all 5 inline scripts parse (`new Function`).
   - Phone (390 and 360): scrollWidth equals the viewport and nothing in `#about` overflows. Rendered with `render_pages.cjs`, `OIH_PREVIEW_SUFFIX=-qa-fa1130`.
4. **No interference.** I ran a route diff, live `worker.js` vs the patched copy, through the real `fetch` entry with a mock BLOG_KV, comparing status, location, content-type, length and body sha:
   - **Identical:** `/fa/x`, `/far`, `/no-such-page-qa` (404), `/faq/`, `/services/`, `/privacy-policy/`, `/vow-access/` (301), `/privacy-policy`, `/vow-access`, `/vow-access/verify`, `/vow-access/reset`, `/api/vow/session`, POST `/api/vow/login`, `/api/admin/nrg-agent/documents|badge|seen` and `/api/admin/nrg-agent-documents` (all 401 signed out), `/admin`, `/home-evaluation`, `/hai`, `/search`, `/listings`, `/`, `/about`, `/contact`, `/robots.txt`, `/api/listings/sold/123456`, `/listing/123456`, `/sold/123456`.
   - **The only differences:** `/fa` (404 → 200), HEAD `/fa`, `/narges` (+234 bytes, the hreflang pair), `/faq` and `/sitemap.xml`.
   - HAI `SYSTEM_PROMPT` sha 2832737fd10bdba3 and `HAIPA_SYSTEM_PROMPT` sha c9ca6ee00a104b89 are the same in both builds.
   - The diff touches no VOW, hygiene, phase A/K or HAI street lines (17 hunks, all inside FA-PAGE markers except the two FAQ count literals).
5. **Phone layout.** /fa at 390, 360 and 1280: no horizontal overflow, Persian text right-aligned (text-align start, direction rtl), arrows on the left, chrome LTR. /faq Persian block: same, apart from F1. Screenshots are listed below.
6. **Collision with `_checks/patch_vow_terms_privacy.py`.** The file **did not exist** when I checked at 09:45, at ~09:55, or just before writing this. So there is no order test. The anchor list is below.

## Findings

### F1 (Medium, confirmed): /faq Persian question fa-9 splits into three columns
- **Where:** `faFaqBlock` → `<summary>${item.q}<span class="faq-arrow"></span></summary>`. That is `_checks/patch_oih_fa_page.py:176`, which becomes `_checks/build/worker.step3-fa.js:40767`. The existing `.faq-item summary` rule is `display:flex; justify-content:space-between; gap:16px`. fa-9's question is `برنامه‌ی <bdi>Ideal Buyer Program</bdi> چیست؟`, so the text, the `<bdi>` and the trailing text become three separate flex items, spread across the row.
- **Repro:** render /faq from step3-fa and open `/faq#fa-9` at 360, 390 or 1280. Measured at 390: the text runs sit at x=318–366, the bdi at 136–293 and the last text at 59–111. At 360 the bdi wraps on its own into a two-line column ("Ideal Buyer / Program").
- **Expected:** one question line that wraps naturally. **Actual:** "برنامه‌ی ··· Ideal Buyer Program ··· چیست؟" with large gaps (huge at 1280).
- **Evidence:** `2026-11-30-fa-shots/faq-390-02-fa9-summary-split.jpg`, `faq-360-fa9-summary-split.jpg`, `faq-1280-02-fa9-summary-split.jpg`, `faq-390-fa9-zoom.png`.
- **Suggested fix (for Tech):** wrap the question in one inline element, `<summary><span>${item.q}</span><span class="faq-arrow"></span></summary>`. Make the same change in `renderFaPage` (patch line 218, `.fa-q summary` is also flex). /fa is not affected today, because fa-9 is skipped there and no other /fa question has inline markup, but the next question with a `<bdi>` would break it the same way. No smoke assertion depends on the bare `<summary>${q}` form for Persian items. The /fa smoke strips tags from the visible question, so the wrapper keeps 263/0. Re-run smoke and re-hash after the fix.

### F2 (Low, copy, for Content/Rome): answers that open with "Yes" to a "how" question
- The new English entry "We're first-time buyers. How can you help?" opens with "Yes, gladly.", and Persian fa-7 "چه کمکی می‌کنید؟" opens with "بله، با کمال میل." Both are in `_checks/fa_faq_source.html:14` and `:23`. A "how" question does not take a yes. Dropping "Yes," keeps the warmth ("Gladly. We start by…").

### F3 (Low, for Rome to confirm intent): /fa links into the Ideal Buyer Program page
- The docstring says /fa "carries no incentive or program offer", and the page text holds to that. But fa-7 on /fa links `<a href="/buyers#ibp-guide">` (the First-Time Buyer Guide section), and /buyers is the IBP landing page with the $2,000 Welcome Home Gift. Smoke's `/\/buyers"/` guard misses it because the href carries a fragment. That is acceptable if the intent is only "no offer text on /fa". If the intent is "no route into the offer from /fa", the link needs a different target.

### F4 (Info): build-marker comments ship in public HTML
- `<!-- FA-PAGE:BEGIN faq-render -->` appears 16 times on /faq (once per category, because it sits inside the per-category template). `faq-head` appears once on /faq and `narges-hreflang` once on /narges. This is harmless and matches the existing VIS-AB markers on /narges. It is noted only because /faq now carries 16 extra pairs.

### F5 (Info, SEO)
- No `hreflang="x-default"`. Google recommends one; it could point at /narges.
- `og:locale` is `fa_IR`. That is a common choice for Persian, but this is a Canadian page.
- The person node `#narges` appears twice on /fa (page graph and shared chrome) with slightly different jobTitle and alternateName shapes. Parsers merge nodes by @id, so this is not an error. /narges has the same pattern.

### F6 (Info, documentation drift in the patch docstring)
- The docstring says "Base: live d145b45b", but the add-on is now re-stacked on 1859c544.
- Its unit list names 10 blocks, while `--check` reports 12: `faq-ld` and `faq-head` are separate units, not part of `faq-render`.

### Not caused by this add-on (pre-existing, same on live)
- POST to an unknown path (including POST /fa) returns the HAI page with 200.
- `/hai/` and `/buyers/` return 200 instead of 301.
- HEAD on `/media/*.jpg` returns `text/html` with an empty body, while GET returns `image/jpeg`.
- The local preview shows the footer's "Rate Us on Google" block twice on every page. That is a preview chrome artifact: live /narges has it once.

## Collision anchors for `patch_vow_terms_privacy.py` (script not yet written)

None of the /fa blocks anchors in the Privacy Policy page, the Home Evaluation sign-up step, `renderVowAccessPage`, `getSharedChrome`/footer or the email footers. /fa uses `chrome.header` and `chrome.footer` verbatim, so any footer or Privacy-link change in the VOW package shows up on /fa automatically, inside the LTR wrapper. The places where the two packages could touch:

| FA unit | Anchor (exact text the FA patch needs once) | Risk with the VOW package |
|---|---|---|
| `route` | the whole `/narges` route block (`if (request.method === "GET" && (url.pathname === "/narges" \|\| url.pathname === "/narges/")) { … }`), insert after it | **Highest.** The very next statement is `if (url.pathname === "/vow-access") {`. If the VOW patch anchors on the junction (the /narges closing `}` + blank line + `/vow-access`), applying FA first makes the VOW anchor stale. If the VOW patch inserts after the /narges route too, both pass but the byte result depends on order. Ask Tech to anchor on `if (url.pathname === "/vow-access") {\n      // VOW-LISTING-GATE:BEGIN vow-route\n` only. |
| `sitemap` | `"/buyers", "/buyers/terms", "/buyer-guide",\n];\n` | If the VOW patch adds a path by editing the array tail, FA goes stale. Using `SITEMAP_STATIC_PATHS.push(...)` avoids it. |
| `faq-count-sub` / `faq-count-desc` | literal `Straight answers to 156 of` and `description: "Answers to 156 common questions` | If the VOW package adds or edits FAQ entries (for example a privacy or VOW-account Q&A) and bumps the count, FA refuses (proven above with 157). If it adds entries without bumping, FA's "161" will be wrong. |
| `faq-languages`, `faq-en`, `faq-fa` | About-category entries: the languages answer, `q: "How do I get started with Ottawa Ideal Homes?"`, and the seminar answer closing the About list | Only if the VOW package edits the About FAQ. |
| `faq-render`, `faq-ld`, `faq-head` | `renderFAQPage` internals: section close + `const faqJsonLd`, the mainEntity map end, the FAQPage `<script>` tag | Only if the VOW package edits `renderFAQPage`. |
| `page`, `narges-hreflang` | `function renderNargesPage(chrome) {`, `${VIS_PROFILE_PAGE_JSONLD}\n<!-- VIS-AB:END narges-head -->` | Low; the VOW package has no reason to touch /narges. |
| (not a patch unit) `_checks/smoke.cjs` | the `require('./smoke_fa.cjs')` wiring at lines 1383–1384, at the end of the add-on list | Both packages will probably add a `require` line at the same spot in this hand-edited file. Merge by hand. |

When the script exists: apply FA then VOW, and VOW then FA, on two scratch copies of 1859c544. Compare with `cmp`, run `--check` for both, run smoke on both, and run `--remove` of each from each.

## Screenshots

These are browser-pane captures of the rendered HTML (`_checks/preview/*-qa-fa1130.html`). Media were swapped to the live `/media/` URLs in-browser, because `_checks/preview/media/` has no `narges-square-1200.jpg`. Folder: `OIH/Admin-Redesign/qa/2026-11-30-fa-shots/`
- /fa 390: `fa-390-01-top.jpg`, `fa-390-02-body.jpg`, `fa-390-03-faq.jpg`, `fa-390-04-cta-card.jpg`
- /fa 1280: `fa-1280-01-top.jpg`, `fa-1280-02-faq.jpg`, `fa-1280-03-cta-card.jpg`, `fa-1280-04-footer.jpg`
- /faq Persian block: `faq-390-01-persian-block.jpg`, `faq-1280-01-persian-block.jpg`
- F1: `faq-390-02-fa9-summary-split.jpg`, `faq-360-fa9-summary-split.jpg`, `faq-1280-02-fa9-summary-split.jpg`, `faq-390-fa9-zoom.png`

Light theme only. The OIH pages define no dark-mode styles (`prefers-color-scheme` appears 0 times on /fa, /narges and /faq), which is consistent with the rest of the site.

## Only checkable live (after Roozbeh's deploy)

- `https://ottawaidealhomes.ca/fa` returns 200 (today 404). `/fa/` → 301 `/fa` (today it already 301s via the catch-all, to a 404). HEAD /fa returns 200.
- Real Cloudflare and WordPress chrome on /fa: header and footer LTR inside the RTL page, the live-chat widget and the RLP badge positioned correctly, Vazirmatn served from Google Fonts on a real phone (iOS Safari especially).
- The /narges hreflang pair and `/sitemap.xml` containing `/fa` on the live response.
- `check_live_page.py`-style parse of every inline script on live /fa and /faq.
- Rich Results Test / Schema validator on live /fa (ProfilePage + FAQPage) and /faq (171 questions, mixed inLanguage).
- Google Search Console: /fa indexed, hreflang reciprocity recognised.

## Commands run (abridged output)

```
$ shasum -a 256 worker.js _checks/patch_oih_fa_page.py _checks/fa_page_source.html _checks/fa_faq_source.html _checks/smoke_fa.cjs _checks/build/worker.step3-fa.js
1859c544…  64660881…  b59af976…  54c836df…  1fdee7fa…  46249263…   (full values in the table)
$ cp worker.js S/w.js; python3 _checks/patch_oih_fa_page.py S/w.js --check   -> 12 units absent, exit 1
$ python3 _checks/patch_oih_fa_page.py S/w.js                                -> applied, exit 0; sha 46249263…; IDENTICAL_TO_STEP3FA
$ python3 _checks/patch_oih_fa_page.py S/w.js --check                        -> 12 units applied, exit 0
$ (second apply on a copy)                                                    -> "no change", SECOND_RUN_NOOP
$ python3 _checks/patch_oih_fa_page.py S/wr.js --remove                      -> exit 0, REMOVE_BYTE_EXACT
$ node --check S/w.js                                                         -> NODE_CHECK_OK
$ node _checks/smoke.cjs S/w.js                                               -> 263 passed, 0 failed (exit 0)
$ node _checks/smoke.cjs S/wr.js                                              -> 251 passed, 0 failed; SKIP OIH /fa
$ partial (sitemap block removed) --check                                     -> exit 2; re-apply -> 46249263…
$ stale (hero count 157) apply / --check                                      -> "refusing to apply: faq-count-sub", exit 1 / exit 2, file untouched
$ zsh _checks/live_hash.sh                                                    -> live 1859c544466bbfdb | local 1859c544466bbfdb | MATCH True
$ curl -I https://ottawaidealhomes.ca/{fa,fa/,narges,faq}                     -> 404, 301, 200, 200
$ curl https://ottawaidealhomes.ca/media/narges-square-1200.jpg              -> 200 image/jpeg 251189
$ OIH_WORKER=S/w.js OIH_PREVIEW_SUFFIX=-qa-fa1130 node _checks/preview/render_pages.cjs faq narges
wrote faq-qa-fa1130.html 259372 bytes / narges-qa-fa1130.html 120554 bytes
$ (scratch copy of render_pages.cjs with a `fa: ['renderFaPage']` entry, same suffix) -> wrote fa-qa-fa1130.html 136421 bytes
$ node S/routes.cjs worker.js vs S/w.js (41 paths) -> differences only on GET/HEAD /fa, /narges, /narges/, /faq, /sitemap.xml
```

## Cleanup list

- `_checks/preview/fa-qa-fa1130.html`, `_checks/preview/faq-qa-fa1130.html`, `_checks/preview/narges-qa-fa1130.html` (QA renders; delete when done).
- `_checks/SMOKE_OK.other` (rewritten by my smoke runs against scratch copies; same as any non-root run).
- `OIH/Admin-Redesign/qa/2026-11-30-fa-shots/` (keep with this sign-off).
- Scratch files only in the session scratchpad. No test records and no live data were created.

## Re-check 2026-11-30 (after the F1 fix)

**Re-check verdict: PASS, ready to ship.** F1 is fixed at 360, 390 and 1280. English /faq and /fa show no regression. The new build reproduces byte for byte. F2 (copy) and F3 (intent) go to Rome for a decision; no code change is needed from QA. F6 is half done: the base note is updated, but the unit list still folds `faq-ld` and `faq-head` into `faq-render`. That is info only. The VOW terms/privacy script now exists, and I ran the order test: the two add-ons are **order-independent**.

### Shas reproduced

| File | Reported | Reproduced |
|---|---|---|
| root `worker.js` (live, untouched) | 1859c544… | 1859c544466bbfdb98f639a559db03c027f87dd6d1f5d588757a9b553eef4f5f |
| `_checks/patch_oih_fa_page.py` | cb67d012… | cb67d0124d91c8b6d694b1c04197a4efbd4f40a27a3250ce183e45bf4b4480cb |
| `_checks/fa_page_source.html` (unchanged) | b59af976… | b59af976beb1ffbdbb7560f161e4cf5ea64f104d360f9166a3a67bb84a13d771 |
| `_checks/fa_faq_source.html` (unchanged) | 54c836df… | 54c836df832ccfa55feb46b1a280fa70f7df13e181ad3bd1947e83bed83a659a |
| `_checks/smoke_fa.cjs` (unchanged) | 1fdee7fa… | 1fdee7faff725f264a43a03115e64627b0c9099a29692b18fdc165e059074239 |
| `_checks/build/worker.step3-fa.js` | e7a49704… | e7a49704754a630b18b2ab2356a3890a3dfe1bb2987f07c1ab7b938d3be3745d (a fresh apply on live is `cmp`-identical) |

### Mechanics and smoke

- `--check`: exit 1 on live, exit 0 after apply.
- Second apply: "no change", `cmp` identical.
- `--remove`: byte-exact with live. `node --check`: OK.
- `diff` between the earlier build (46249263) and the new one: **exactly two lines** change, 40767 (`faFaqBlock`) and 40809 (`renderFaPage`). Both now read `<summary><span>${q}</span><span class="…arrow"…></span></summary>`. So the earlier route diff (no change outside /fa, /narges, /faq and the sitemap) still holds.
- `node _checks/smoke.cjs <scratch>/w.js` → **263 passed, 0 failed**, 0 SKIP.

### Browser (rendered HTML, `-qa-fa1130` previews re-rendered from e7a49704)

- **/faq fa-9 at 390:** summary children are `SPAN 102..366 h29` and `faq-arrow 22..35`. That is one text block with the arrow on its left. At 360: `72..336` and `22..35`. At 1280: `732..996` and `282..295`. In every case the question reads as one line ("برنامه‌ی Ideal Buyer Program چیست؟"). scrollWidth equals the viewport at every width.
- **/faq Persian block:** all 10 summaries are `<span>` plus the arrow.
- **English /faq:** 161 summaries, all unchanged in shape (bare text plus `faq-arrow`; for example `Who is Ottawa Ideal Homes?<span class="faq-arrow"></span>`). They look the same at 360 and 1280.
- **/fa:** all 9 summaries are wrapped. Text is on the right and the arrow on the left at 390 (`49..366 / 22..35`) and 1280 (`635..996 / 282..295`). Long questions wrap inside their span. No overflow in `<main>` at 390.
- **Screenshots (same folder):** `recheck-faq-390-fa9-fixed.jpg`, `recheck-faq-360-fa9-fixed.jpg`, `recheck-faq-1280-fa9-fixed.jpg`, `recheck-fa-390-faq.jpg`, `recheck-fa-1280-faq.jpg`.

### Collision test with `_checks/patch_vow_terms_privacy.py` (now present; 78854f7a9320c288…, 09:53, still has 4 PLACEHOLDER strings)

- Its base, `_checks/build/worker.step3.js`, is `cmp`-identical to live 1859c544.
- **Order A, FA then VOW:** both exit 0, result 0d461829e65f3d6fad40e7a2ca2aa80c9e0a5da7c6d5b3e3448d053f158ede8a.
- **Order B, VOW then FA:** both exit 0, result **0d461829… (identical, `cmp` equal): order-independent.**
- `--check` on both results: FA 0, VOW 0.
- Removing FA from the combined file gives exactly VOW-only. Removing VOW from it gives exactly `worker.step3-fa.js` (e7a49704).
- `node --check` on the combined file: OK. `node _checks/smoke.cjs` on it: **263 passed, 0 failed**.
- **Caveat:** the VOW package has no smoke file yet (there is no `_checks/smoke_vow_terms*`), so its own behaviour is not covered by this run. The test only proves the two add-ons coexist and the existing 263 checks still pass. Re-run the order test when the VOW script's sha changes.

### Cleanup (additions)

- `_checks/preview/fa-qa-fa1130.html` and `_checks/preview/faq-qa-fa1130.html` were re-rendered from e7a49704. The cleanup list above still applies, and `_checks/SMOKE_OK.other` was rewritten again.

## Re-check 2 (F2/F3), 2026-11-30

**Verdict: PASS, ready to ship: build 0ba0115db9aadea2d75caff5db0dc12eef31339b3e0ebd03765c03e4806533e9.** F2 and F3 are fixed exactly as Rome asked. Against the previous build (e7a49704), only those two answers change. The route diff against live is unchanged in shape. The new smoke guards catch the old link.

### Shas reproduced

| File | Reported | Reproduced |
|---|---|---|
| root `worker.js` (live) | 1859c544… | 1859c544466bbfdb98f639a559db03c027f87dd6d1f5d588757a9b553eef4f5f |
| `_checks/patch_oih_fa_page.py` (unchanged) | cb67d012… | cb67d0124d91c8b6d694b1c04197a4efbd4f40a27a3250ce183e45bf4b4480cb |
| `_checks/fa_page_source.html` (unchanged) | b59af976… | b59af976beb1ffbdbb7560f161e4cf5ea64f104d360f9166a3a67bb84a13d771 |
| `_checks/fa_faq_source.html` | 484f842e… | 484f842eb5cf46e9a952091d8b50a86ef55bdc7c2e4b2fb99e16f2f850c96f47 |
| `_checks/smoke_fa.cjs` | 52bbd671… | 52bbd67188ce19630292fa92728990b3681497dd5b8546eafce0b6201322182c |
| `_checks/build/worker.step3-fa.js` | 0ba0115d… | 0ba0115db9aadea2d75caff5db0dc12eef31339b3e0ebd03765c03e4806533e9 (a fresh apply on live is `cmp`-identical) |

### Mechanics and smoke

- Apply exits 0 and `--check` exits 0. A second apply says "no change" (`cmp` identical). `--remove` is byte-exact with live. `node --check` passes.
- `node _checks/smoke.cjs <scratch>/w.js` → **263 passed, 0 failed**.
  - There are two SKIP lines now: "VOW Q1 any-email-counts: not applied" and "VOW terms + privacy: not applied".
  - Those come from add-on wiring that is now in `smoke.cjs`. Both add-ons are absent from this build, so the skips are expected.
- **Mutation, reproduced.** I put fa-7's link back to `/buyers#ibp-guide` in a scratch copy. The run gives **261 passed, 2 failed**:
  - `FA page: one CTA … :: incentive on /fa: /\/buyers["#]/`
  - `FAQ: Persian/English links resolve … :: fa-7 links /buyer-guide`

### Diff from e7a49704: exactly 2 lines (4 diff lines)

- `worker.step3-fa.js:45155`: the English "We're first-time buyers. How can you help?" answer drops the leading "Yes, gladly. ". The rest is identical, including `<a href="/buyers#ibp-guide">First-Time Buyer Guide</a>`, which the English answer keeps.
- `:45226`: Persian fa-7 drops the leading «بله، با کمال میل. ». Its guide link is now `href="/buyer-guide"`.
- Nothing else changed.

### Route diff vs live (42 paths: the 41 from before plus GET /buyer-guide)

- The only differences are GET/HEAD `/fa` (404 → 200), `/narges` and `/narges/` (the hreflang pair), `/faq` and `/sitemap.xml`.
- These are byte-identical to live:
  - Redirects: `/fa/` 301 → /fa.
  - 404s: `/fa/x`, `/far`, `/no-such-page-qa`, `/listing/…`, `/sold/…`.
  - Trailing-slash 301s: `/faq/`, `/services/`, `/privacy-policy/`, `/vow-access/`.
  - VOW pages and API: `/vow-access` (with `verify` and `reset`), `/api/vow/session` and `/login`.
  - Admin NRG Agent routes: all 401 signed out.
  - Main pages: /admin, /home-evaluation, /hai, /search, /listings, /, /about, /contact, robots.txt.
  - `/buyer-guide`: 200.
- The HAI and HAIPA prompt shas are unchanged (2832737fd10bdba3 and c9ca6ee00a104b89).

### Visual at 390 (rendered from 0ba0115d)

- **/fa, fa-7:** the answer opens «از همان ابتدا…», with direction rtl and right-aligned text. Its only link is `/buyer-guide` («راهنمای رایگان خریداران خانه‌ی اول»). No `/buyers` link is left anywhere in /fa's `<main>` (count 0).
- **/faq, fa-7:** same text and same `/buyer-guide` link, RTL.
- **/faq, English entry 7:** opens "We start by setting…" and keeps the `/buyers#ibp-guide` link. The text "Yes, gladly" appears nowhere on the page.
- Screenshots: `2026-11-30-fa-shots/recheck2-fa-390-fa7.png`, `recheck2-faq-390-fa7.png`, `recheck2-faq-390-en7.png`.
  - These are headless Chrome renders inside a 390px iframe. The shared browser pane was being driven by another agent during this pass: my tab was navigated to `vow-terms-*` previews mid-check.
  - The /fa DOM check (rtl, `/buyer-guide`, 0 `/buyers` links) ran in the pane before that happened.
- **Info only:** at 390 the Latin glosses inside the Persian text wrap mid-gloss, for example "(pre-" / "approval)" and "(First-Time" / "Buyer Guide)". That is normal line-breaking at a hyphen or space, and it reads correctly. No change needed.

### Cleanup (additions)

- `_checks/preview/fa-qa-fa1130.html` and `faq-qa-fa1130.html` were re-rendered from 0ba0115d.
- `_checks/SMOKE_OK.other` was rewritten again.
