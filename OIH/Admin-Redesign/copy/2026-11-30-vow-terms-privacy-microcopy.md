# VOW terms and Privacy Policy: microcopy

_Content, 2026-11-30. DRAFT. Nothing here is live, published or sent. Source pack: `_team/reports/2026-11-29-vow-terms-review-pack/` (03 checklist, 04 proposed terms P1–P7). Live text checked in root `worker.js` on 2026-11-30 (live d56ee698 plus the queued step-2 notes in `OIH/Admin-Redesign/PLAN.md`)._

The Terms of Use body is **not** rewritten here; it waits for the broker. These are only the strings around it, the Privacy Policy fixes, and the email footer.

## Rules for Tech

- UI strings use curly apostrophes (’). No em dashes, backticks or `${` in any string. Inside the Privacy Policy template the existing copy uses straight apostrophes and HTML entities (`&reg;`, `&mdash;` as the list separator); the replacements below follow that file’s own style so they drop in cleanly.
- Reason lines say "real estate board rules", never "Ontario rules" (matches P1, P2, P4 and the VOW hygiene copy).
- `{braces}` are placeholders. `{version}` is the terms version string; 04 proposes the approval date, `YYYY-MM-DD`.
- **Max** is characters, placeholders filled at a typical value. Phone budget at 360 px: the Home Evaluation card leaves roughly a 290 px text column, about 38–42 characters a line at 14 px. Panel labels fit one line with a chevron; checkbox text fits four lines; error lines fit one to two lines at 12.5 px.

---

## 1. Home Evaluation sign-up step (P5)

Where: Home Evaluation step 7, "Create your free account", Sign Up panel. **Two copies** of the widget in `worker.js` (checkbox at about line 36511 and line 37716; submit errors at about 36770 and 37993). Both take the same strings.

| Key | Where | Text | Max |
|---|---|---|---|
| `p5.terms.toggle_closed` | Expandable panel header above the checkbox, closed state, with a down chevron | Read the Terms of Use | 28 |
| `p5.terms.toggle_open` | Same header, open state, with an up chevron | Hide the Terms of Use | 28 |
| `p5.terms.check` | Required checkbox under the panel. "Terms of Use" opens the panel (no new tab). "Privacy Policy" links to /privacy-policy in a new tab so the wizard isn’t lost | I have read and agree to the Terms of Use, and I consent to the collection and use of my information as described in the Privacy Policy. | 150 |
| `p5.terms.err_unopened` | Error line under the checkbox, `aria-live="polite"`, when the box is tapped before the panel was ever opened. The box stays unticked and the panel opens itself | Please open and read the Terms of Use first. | 48 |
| `p5.terms.err_unticked` | Replaces today’s "Please agree to the account terms to continue." in the step’s error slot when Create Account is tapped with the box unticked | Please accept the Terms of Use to continue. | 48 |

**Does the policy require opening the terms? Yes.** PropTx VOW Policy para 7(c), as read for the pack (03, row "7(c) intro"): the consumer must "affirmatively express agreement" to terms the consumer must "open and review". Para 7(c)(vii) then allows a click to accept once they have been opened. So the tick must not count until the panel has been opened at least once in this visit, and `p5.terms.err_unopened` is needed.
- "Opened" = the panel was expanded. I don’t recommend requiring a scroll to the end: the policy says open and review, and a forced scroll is hostile on a phone. That is the broker’s call (see Calls, 6).
- The panel shows the same terms body as /vow-access, rendered from one shared source, so the two can never drift. Until the broker approves, that includes the "DRAFT" tag.
- Content here is the same today as later: the checkbox wording is true now and stays true after the final terms ship.

**Why the checkbox differs slightly from 04.** 04’s P3/P5 wording is "…as described in them and in the Privacy Policy". The draft terms live today don’t describe how information is used (that is clause 11 of the proposed terms, not yet approved). Pointing only to the Privacy Policy keeps the sentence true on day one and after the final terms ship, so it never needs a second change. If the broker prefers 04’s wording once clause 11 is live, it is a one-word swap.

## 2. /vow-access sign-up (P3)

Where: /vow-access, "Create Free Account" tab, under the terms box (`renderVowAccessPage`, about line 24362).

| Key | Where | Text | Max |
|---|---|---|---|
| `p3.terms.check` | Replaces "I have read and agree to the terms above." "Privacy Policy" links to /privacy-policy | I have read and agree to the Terms of Use above, and I consent to the collection and use of my information as described in the Privacy Policy. | 150 |
| `p3.privacy.note` | Small grey line directly under the Create Account &amp; Continue button. "Privacy Policy" is the link | Our Privacy Policy explains how we collect, use and protect your information. | 80 |
| `p3.marketing.check` (optional) | Replaces the marketing opt-in, which today contains an em dash: "(optional — unchecked by default, unsubscribe anytime)". Stays unticked by default (CASL) | Also send me occasional Ottawa real estate market updates and tips by email. Optional; you can unsubscribe at any time. | 125 |

- On /vow-access the full terms are already shown above the box, so no "open first" error is needed there.
- `p3.privacy.note` can be reused under the Home Evaluation button if UX wants the same line there; it fits two lines at 360 px.

## 3. Re-accept at next sign-in (used only after the broker approves the final terms)

Where: a sheet shown right after a successful sign-in (and on the Home Evaluation Sign In panel) when the account’s `termsVersion` is not the current approved version. The terms panel inside it reuses the section 1 keys and the same "open first" rule.

| Key | Where | Text | Max |
|---|---|---|---|
| `terms.reaccept.title` | Sheet title | Please review our updated terms | 34 |
| `terms.reaccept.body` | One sentence under the title | We’ve updated our Terms of Use, and real estate board rules ask you to accept the new version before you see sold prices again. | 130 |
| `terms.reaccept.updated` (optional) | Small grey line under the body | Updated {Month D, YYYY} | 26 |
| (reuse) `p5.terms.toggle_closed` / `_open` | Panel header | Read the Terms of Use / Hide the Terms of Use | 28 |
| `terms.reaccept.check` | Required checkbox. Links as in section 1 | I have read and agree to the updated Terms of Use, and I consent to the collection and use of my information as described in the Privacy Policy. | 150 |
| (reuse) `p5.terms.err_unopened` | Tick before opening | Please open and read the Terms of Use first. | 48 |
| `terms.reaccept.accept` | Primary pill | Accept and continue | 20 |
| `terms.reaccept.later` | Text button under the pill | Not now | 10 |
| `terms.reaccept.declined` | Shown once after "Not now", where the visitor lands (search page notice) | That’s fine. You can keep browsing active listings. Sold prices stay hidden until you accept the updated terms. | 115 |
| `terms.reaccept.gate_body` | Card on any sold path while the new version isn’t accepted (same slot as the confirm-email card) | Accept the updated Terms of Use to see sold prices. | 55 |
| `terms.reaccept.gate_btn` | Button on that card, reopens the sheet | Review the terms | 18 |

**Admin-facing activity log** (inquiry activity timeline, actor "Website"):

| Key | Where | Text | Max |
|---|---|---|---|
| `terms.log.accepted` | Activity log entry when a new version is accepted (as briefed) | Accepted Terms of Use v{version} | 40 |
| `terms.log.accepted_signin` (optional) | Variant if Tech wants to show where | Accepted Terms of Use v{version} at sign-in. | 50 |
| `terms.log.accepted_signup` (optional) | Same entry at first sign-up, so every account has one | Accepted Terms of Use v{version} at sign-up. | 50 |
| `terms.log.declined` (optional) | Logged once per version when the client taps Not now | Did not accept Terms of Use v{version} yet. Sold prices are hidden for this account. | 90 |

## 4. Privacy Policy fixes (P7): exact before → after

Where: root `worker.js`, `PRIVACY_SECTIONS` (body copy above `renderPrivacyPolicyPage`, about lines 44137–44275). Each "before" is an exact substring of the live source today; replace it with the "after". These are independent: any can ship alone, except where noted.

| Key | Where | Text | Max |
|---|---|---|---|
| `pp.7.confirmed` | §7 "MLS®, CREA &amp; REALTOR® Data", 2nd sentence | Block 4.1 | body copy |
| `pp.2.vow_bullet` | §2 "Information We Collect", VOW bullet, last sentence | Block 4.2 | body copy |
| `pp.7.owner` | §7, 1st sentence | Block 4.3 | body copy |
| `pp.7.title` (optional) | §7 heading, also the TOC pill | Block 4.4 | 30 |
| `pp.3.records` (optional) | §3 "How We Use Your Information", records bullet | Block 4.5 | body copy |
| `pp.6.formsubmit` | §6 "How We Share Your Information", new list item after Resend | Block 4.6 | body copy |
| `pp.1.areas` | §1 "Who We Are", service-area list (Gatineau) | Block 4.7 | body copy |
| `pp.updated` | `PRIVACY_LAST_UPDATED` | Block 4.8 | 20 |

### 4.1 (i) "confirmed": say what the site really does

Before:
```
Sold-price data is made available only to visitors who register for and confirm a password-protected account, in line with CREA and local board rules for displaying closed sale data.
```
After (use **only once the Q1 switch is live**, so an email to Narges really counts):
```
Sold and leased prices are shown only to visitors who have a password-protected account and have confirmed their email address, as the real estate board's rules for displaying sold data require. You confirm your address by opening a confirmation link we email you, or by resetting your password with an emailed link. If you have emailed Narges from that address, that confirms it too.
```
After (if this ships **before** the Q1 switch; same text without the last sentence):
```
Sold and leased prices are shown only to visitors who have a password-protected account and have confirmed their email address, as the real estate board's rules for displaying sold data require. You confirm your address by opening a confirmation link we email you, or by resetting your password with an emailed link.
```
Facts: `vowEmailVerified` gates every sold path (live d56ee698). Confirmation routes in code: the generic link, the Home Evaluation link, a completed emailed password reset (`VOW_VERIFIED_VIA_TEXT`). The inbound-email route (`VOW_INBOUND_EMAIL_PROVES_ADDRESS`) is `false` on live; Roozbeh decided "any email counts" on 2026-11-30 and the switch rides with step 2 (PLAN.md).

### 4.2 (i, same theme) §2 VOW bullet

Before:
```
This unlocks closed/sold sale prices, which local board rules require to sit behind a password-protected, consent-based portal.
```
After:
```
Once you confirm your email address, this unlocks sold and leased prices, which real estate board rules allow only behind a password-protected, consent-based account.
```

### 4.3 (ii) PropTx, not CREA, owns the MLS® data

Before:
```
Listing and market data shown on this site is sourced from the Multiple Listing Service&reg; (MLS&reg;) via SimplyRETS, an authorized data provider, and is owned by the Canadian Real Estate Association (CREA) and its member boards.
```
After:
```
Listing and market data on this site comes from the PropTx MLS&reg; System through SimplyRETS, an authorized data provider. PropTx owns the MLS&reg; database, the MLS&reg; data and the listing information, and holds the copyright in them.
```
The next sentence stays as it is ("See the Disclaimer section in our website footer for the full trademark notice covering CREA&reg;, MLS&reg;, Multiple Listing Service&reg;, and REALTOR&reg;."): CREA keeps the trademark credit there, which is what 04 asks. Wording follows 04 clause 6 and para 7(c)(v).

### 4.4 (optional) §7 heading

Before: `title: "7. MLS&reg;, CREA &amp; REALTOR&reg; Data",`
After: `title: "7. MLS&reg; Data &amp; Sold Prices",`
The anchor `id: "mls-crea"` stays, so existing links keep working.

### 4.5 (optional) §3 records bullet

Before:
```
Maintain records required by Royal LePage, RECO (the Real Estate Council of Ontario), and CREA for real estate transactions and MLS&reg; data
```
After:
```
Maintain records required by Royal LePage, RECO (the Real Estate Council of Ontario) and the real estate board (PropTx) for real estate transactions and MLS&reg; data
```

### 4.6 (iii) FormSubmit.co in the providers list

Before (the Resend item, kept; the new item goes right after it):
```
      <li><strong>Resend</strong> &mdash; our transactional email provider, used to deliver confirmation and account-related emails</li>
```
After:
```
      <li><strong>Resend</strong> &mdash; our transactional email provider, used to deliver confirmation and account-related emails</li>
      <li><strong>FormSubmit.co</strong> &mdash; a form-to-email service that sends Narges a copy of what you submit on our forms, such as account sign-ups, contact and inquiry messages, and guide requests, so she can reply</li>
```
Facts: `formsubmit.co/${CONTACT_EMAIL}` is called for VOW registrations (about line 1222), the contact and listing inquiry forms (2648, 22771), guide and checklist forms (25777, 26058, 26491) and others. The single `&mdash;` matches every other item in this list.

### 4.7 §1 service area (Gatineau)

Before:
```
serving Ottawa, Kanata, Nepean, Barrhaven, Orleans, and Gatineau.
```
After:
```
serving Ottawa, including Kanata, Nepean, Barrhaven and Orl&eacute;ans.
```

### 4.8 Last updated

Before: `const PRIVACY_LAST_UPDATED = "August 18, 2026";`
After: `const PRIVACY_LAST_UPDATED = "{Month D, 2026}";` (the deploy date)

## 5. New Privacy Policy paragraph: VOW activity log (para 19)

**Publish only once the log exists.** No VOW activity log was found in `worker.js` (03, row 19; re-checked 2026-11-30). This text describes the planned log.

| Key | Where | Text | Max |
|---|---|---|---|
| `pp.7.activity_log` | §7, new paragraph after the existing one, wrapped in an element with `id="vow-activity"` so the terms can link to it | Block 5.1 | body copy |
| `pp.8.activity_retention` | §8 "Data Retention", appended to the paragraph | Block 5.2 | body copy |

### 5.1 §7 paragraph

```
<p id="vow-activity"><strong>We keep a record of your sold-data activity.</strong> Real estate board rules require us to record how signed-in account holders use sold data. When you are signed in, we record each search for sold or leased homes you run and each sold or leased listing you open: your account email address, what you searched for or opened, and the date and time. We keep this record for 2 years, then delete it. We may show it to the real estate board (PropTx) when it checks that this website follows its rules for password-protected sold data. We don't sell this record or use it for marketing.</p>
```

### 5.2 §8 sentence (append before `</p>`)

```
 Records of sold-data activity on password-protected accounts are kept for 2 years, then deleted.
```

## 6. Email footer line (Gatineau)

Where: `brandedEmailShell` footer in root `worker.js`, about line 2418. It goes on every branded OIH email (transactional, VOW confirmation and bulk mail).

| Key | Where | Text | Max |
|---|---|---|---|
| `email.footer.areas` | Grey service-area line above the unsubscribe / "you’re receiving this" line | Serving Ottawa, including Kanata, Nepean, Barrhaven and Orléans. | 70 |

Exact source:
- Before: `Serving Ottawa, Kanata, Nepean, Barrhaven, Orleans &amp; Gatineau.<br />`
- After: `Serving Ottawa, including Kanata, Nepean, Barrhaven and Orl&eacute;ans.<br />`

**Orléans with the accent: yes.** It is the City of Ottawa’s spelling, and the site’s /faq, /narges and the print kit already use it. `&eacute;` renders in every major mail client. "Including" makes clear these are parts of Ottawa, which matches the approved bio line ("She serves Ottawa, including Kanata, Barrhaven, Orléans…", `OIH/Marketing/AI-Visibility/bios-and-name-lines.md`).

**Other places that still name Gatineau as a service area** (not changed here):

| Where | Text today | Owner |
|---|---|---|
| Narges’s email signature (`emailSignatureHtml`) | No service-area line; clean | none |
| HAI system prompt, `worker.js` line 81 | "…a Royal LePage REALTOR® serving Ottawa, Kanata, Stittsville, Nepean, Barrhaven, Orleans, and Gatineau." HAI may repeat it to visitors | AI Model |
| Privacy Policy §1, line 44150 | Covered by 4.7 | this package |
| /narges page, line 25369 | "She represents buyers across Ottawa, Kanata, Nepean, Barrhaven, Orléans and Gatineau" | Content + Tech, next site copy pass |
| First-time buyer hub hero, line 46960 | "…in Ottawa, Kanata, Nepean, Barrhaven, Orleans, and Gatineau." | Content + Tech, next site copy pass |
| Print kit, `OIH/Print-Marketing/_source/build.py` line 31 (`AREAS`) and `_postcard.html` line 50 | "Ottawa · Kanata · Nepean · Barrhaven · Orléans · Gatineau" | Design, before any reprint |

Not flagged: Gatineau as geography (Ottawa Guide, community hub page, FAQ "Ottawa or Gatineau?", skyline), and the Google Ads location exclusion. These describe the region or exclude it; they don’t claim service.

## Placeholders (Tech), 2026-11-30

Final wording for the three Tech placeholders in `_checks/patch_vow_terms_privacy.py` (`COPY` and `HAI_REACCEPT`, listed in `PLACEHOLDER_KEYS`). Each one replaces Tech’s draft word for word. All three are used only once `VOW_TERMS_FINAL_VERSION` is set (after the broker approves).

| Key | Where | Text | Max |
|---|---|---|---|
| `reaccept_err_save` | Error line in the re-accept sheet when saving the acceptance fails (network or server). The Accept button is enabled again | We couldn’t save your acceptance just now. Please try again. | 64 |
| `he_withheld` | Home Evaluation result, the reason line shown instead of an estimate (`rationale` of a withheld estimate) when the signed-in account hasn’t accepted the updated terms | We’ve updated our Terms of Use, and an estimate needs sold prices. Sign in again at ottawaidealhomes.ca/vow-access to accept them, then run your evaluation again. | 170 |
| `HAI_REACCEPT` | Tool result message to HAI (sold search and home history) when the account hasn’t accepted the updated terms. An instruction to HAI, not shown to the visitor | Block P.1 | 760 |

### P.1 `HAI_REACCEPT`

```
The visitor is signed in, but they haven’t accepted the updated Terms of Use for sold data yet, and real estate board rules require that before sold data can be shown. Do not give, guess, hint at, estimate or round any sold or leased price, and do not say whether a specific home has sold. Reply warmly and briefly, in one or two sentences: the Terms of Use were updated, they need to accept them once, and they can do that by signing in again at /vow-access, where the updated terms open right after sign-in. Sold prices unlock as soon as they accept. Then offer to help with something you can show now, such as active listings in the same area. Don’t summarise or interpret the terms yourself; the visitor reads them on that page.
```

Notes:
- **Why /vow-access and "sign in again".** In the patch, the re-accept sheet opens on /vow-access only after a sign-in (`VOW_LOGIN_HOOK` → `beforeContinue`), and on /search only from the sold-search gate card. Tech’s draft sent people to "the sold search", which works only once they run a sold search. "Sign in again at /vow-access" always reaches the sheet. **Tech to confirm:** a visitor who is already signed in and opens /vow-access sees the sign-in form (or the sheet), not a dead end. If the page skips the form for signed-in visitors, either call `beforeContinue` on load there or change both strings to "open the sold search".
- **`he_withheld` as a link.** The reason line is plain text today, so the address is written out. If Tech can render a link, point "ottawaidealhomes.ca/vow-access" at `/vow-access?tab=signin&redirect=/home-evaluation` so they come back to the tool.
- **`he_withheld` scope.** In the patch, the whole estimate is withheld (no number), not only the sold comparables, so the line says "an estimate needs sold prices" rather than "sold comparables are hidden".
- **`HAI_REACCEPT`** follows the live `VOW_HAI_UNVERIFIED` pattern: same no-price rule, same "offer active listings" turn. It adds "guess" (as asked) and a rule that HAI doesn’t paraphrase the terms, since the broker approves only the text on the page. AI Model owns HAI behaviour and should run it through its eval.
- `reaccept_err_save` names what failed ("your acceptance") so the visitor knows the tick wasn’t lost for nothing.

---

## Calls for Roozbeh or the broker

1. **Activity log retention: 2 years (proposed).** Roozbeh and the broker to confirm. The policy text we extracted didn’t include any retention period in para 19, and para 7(b)’s 180-day rule covers account records, not activity. The broker should check para 19 in the original.
2. **Who sees the activity log.** If Narges will see it in the admin, or use it to follow up ("you looked at sold prices on Palsen St"), the paragraph must say so, because that is a use beyond compliance. As drafted it says only "compliance, shown to the board, not sold, not marketing". Roozbeh to decide before Tech builds the view.
3. **The log doesn’t exist yet.** Section 5 publishes only with the log, and 04 clause 9’s bracketed sentence goes live at the same time.
4. **4.1 timing.** The "emailed Narges" sentence is true only once the Q1 switch ships (step 2, 2c4e9303). Ship 4.1 with or after step 2, or use the shorter version now.
5. **The Association’s name (pack Q2).** Sections 4.5 and 5 say "the real estate board (PropTx)". If the broker answers OREB, PropTx or both, it’s a find-and-replace.
6. **What "open and review" means.** Drafted as "the panel was expanded". A forced scroll-to-end would be stricter but hostile on a phone. Broker’s call if they want more.
7. **Checkbox wording vs 04.** Points to the Privacy Policy only, so it is true before the final terms ship (reason in section 1). The broker may prefer 04’s "…described in them and in the Privacy Policy" once clause 11 is approved.
8. **Publishing P7 now or with the terms (pack Q14).** 4.1–4.8 are accuracy fixes that don’t need the broker. Recommended: ship them with step 2 so 4.1 can use the full version.
9. **Cross-border processing (PIPEDA, noticed in passing).** The policy never says that some providers (Cloudflare, Anthropic, Mailchimp, Resend, Calendly, FormSubmit.co, Google) may process data outside Canada. Privacy Commissioner guidance expects that to be disclosed. Optional sentence for §6, for the broker or counsel to approve: "Some of these providers store or process information outside Canada, where it may be subject to the laws of that country."

## For UX and Tech

- **Home Evaluation, two widget copies.** Same strings in both (lines about 36511/36770 and 37716/37993).
- **Terms panel.** Render the /vow-access terms body from one shared constant. "Terms of Use" in the checkbox opens the panel; it doesn’t open a new tab. Track "opened" per visit. Tapping the box before opening keeps it unticked, opens the panel and shows `p5.terms.err_unopened`.
- **Re-accept order (UX).** Decide whether the sheet comes before or after the confirm-email card. Recommended: terms first, since confirming an email for terms you then decline wastes a step.
- **Re-accept on Home Evaluation (UX).** Decide what a client who taps "Not now" sees on Home Evaluation, which needs sold data. Suggest the gate card `terms.reaccept.gate_body` in the same slot.
- **Version record.** Write `termsVersion` and `termsAgreedAt` again on re-accept, and log `terms.log.accepted`. Consider logging at sign-up too (`terms.log.accepted_signup`) so every account has a dated entry.
- **Already live elsewhere in the pack, not repeated here.** P1, P2 and P4 (board rules, not Ontario rules) are in 04 and still read "Ontario VOW rules" on live /vow-access.
