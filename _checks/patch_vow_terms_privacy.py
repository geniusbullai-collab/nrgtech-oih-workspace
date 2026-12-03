#!/usr/bin/env python3
"""VOW terms + privacy add-on (2026-11-30): activity log (para 19), Terms of Use on the Home Evaluation sign-up step
(P5), Privacy Policy link + consent at every sign-up (P3), terms version + dormant re-accept, Privacy Policy fixes (P7),
"Gatineau" out of the OIH email footer.

Background: _team/reports/2026-11-29-vow-terms-review-pack/ 03 (checklist; para 7(c), 7(c)(ix), 19) and 04 (P3, P5, P7,
the site-change list). Wording: OIH/Admin-Redesign/copy/2026-11-30-vow-terms-privacy-microcopy.md (Content), with Rome's
picks of 2026-11-30: Privacy Policy 4.1 LONG adapted to live Q1 (QA F6: an email to Narges unlocks sold prices only;
the Client Portal still needs the link), 4.2-4.6 and 4.8, NOT 4.7 and not
the optional cross-border sentence; footer "Serving Ottawa, including Kanata, Nepean, Barrhaven and Orléans." in email
footers only; on Home Evaluation the box can't be ticked until the terms panel was opened; re-accept order = terms
sheet first, then the confirm-email card.

Build order: on top of _checks/build/worker.step3.js (live + hai_sold_street + admin_redesign_a_cma_links +
admin_redesign_k_nrg_tab). Applies with VOW_INBOUND_EMAIL_PROVES_ADDRESS (Q1) either true or false: no anchor touches
that line. Needs the VOW hygiene, listing gate and contract-date add-ons (all live).

HAI_REACCEPT, he_withheld and reaccept_err_save are Content's wording and fire only once VOW_TERMS_FINAL_VERSION is set,
so the AI Model review of HAI_REACCEPT can wait until the broker approves the final terms.

Usage:
  python3 _checks/patch_vow_terms_privacy.py <path/to/worker.js>            apply (idempotent; every run starts from the original)
  python3 _checks/patch_vow_terms_privacy.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_vow_terms_privacy.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial

What it does:
  (a) D1 table vow_activity_log (id, at, email, action, detail, ip_hash), created lazily like app_state. One row per
      signed-in VOW sold search (/search/api/results?transactionType=sold), sold listing by ID (/search/api/listing
      answering sold:true) and Closed-record photos (/search/api/listing-photos) served to a VOW session, and per HAI
      search_sold_listings call. ADMIN SESSIONS ARE SKIPPED (not consumers; an admin's sold views write nothing).
      Signed-out, unconfirmed, stale-password and re-accept-pending requests write nothing. Best-effort: written
      through ctx.waitUntil when the request came through fetch(), else awaited inside try/catch; a failure never
      changes the answer. Pruned once a day (08:00-08:09 UTC tick of the existing 5-minute cron) to
      VOW_ACTIVITY_RETENTION_DAYS. Admin read: GET /api/admin/vow-activity?email=&from=&to= (JSON; &format=csv).
      ip_hash = HMAC-SHA-256 of the IP (same key as the unsubscribe tokens), 16 hex.
  (b) Home Evaluation step 7 (BOTH copies: homeEvalWidgetMarkup and renderHomeEvaluationPage): the /vow-access terms
      body in an expandable panel (one shared source, vowTermsBodyHtml) + the P5 consent checkbox with the Privacy
      Policy link. Ticking before the panel was opened keeps it unticked, opens the panel and says so.
  (c) /vow-access: terms body from the same source, P3 checkbox + Privacy Policy note. Sign-up stores
      termsAcceptedVersion / termsAcceptedAt (VOW_TERMS_VERSION) and logs vow_terms_accepted. Dormant re-accept:
      VOW_TERMS_FINAL_VERSION = "" (off). When set and different from the account's version: every sold path answers
      403 terms_reaccept_required BEFORE the confirm-email check; the search page and the listing popup show the sheet;
      /vow-access shows it right after sign-in; HAI refuses sold data; Home Evaluation withholds sold comps. Accept ->
      D1 app_state vow:terms:<email> + activity line; "Not now" -> still signed in, active listings only.
  (d) Privacy Policy P7 fixes + the activity-log paragraph (5.1/5.2).
  (e) brandedEmailShell footer: "Gatineau" out. Nothing else (website pages, HAI prompt, search areas, hub untouched).
"""
import json
import re
import sys

TAG = "VOW-TERMS-PRIVACY"
NEEDS = ("VOW-HYGIENE:BEGIN server", "VOW-LISTING-GATE:BEGIN server", "VOW-CONTRACT-DATE:BEGIN listing-classes")

# ---- strings (Content 2026-11-30 unless listed in PLACEHOLDER_KEYS) ------------------------------------------------
COPY = {
    # 1. Home Evaluation sign-up step (P5)
    "toggle_closed": "Read the Terms of Use",
    "toggle_open": "Hide the Terms of Use",
    "he_check": "I have read and agree to the Terms of Use, and I consent to the collection and use of my information as described in the Privacy Policy.",
    "err_unopened": "Please open and read the Terms of Use first.",
    "err_unticked": "Please accept the Terms of Use to continue.",
    # 2. /vow-access (P3)
    "p3_check": "I have read and agree to the Terms of Use above, and I consent to the collection and use of my information as described in the Privacy Policy.",
    "p3_privacy_note": "Our Privacy Policy explains how we collect, use and protect your information.",
    # 3. Re-accept (dormant until VOW_TERMS_FINAL_VERSION is set)
    "reaccept_title": "Please review our updated terms",
    "reaccept_body": "We’ve updated our Terms of Use, and real estate board rules ask you to accept the new version before you see sold prices again.",
    "reaccept_updated": "Updated {date}",
    "reaccept_check": "I have read and agree to the updated Terms of Use, and I consent to the collection and use of my information as described in the Privacy Policy.",
    "reaccept_accept": "Accept and continue",
    "reaccept_later": "Not now",
    "reaccept_declined": "That’s fine. You can keep browsing active listings. Sold prices stay hidden until you accept the updated terms.",
    "gate_body": "Accept the updated Terms of Use to see sold prices.",
    "gate_btn": "Review the terms",
    "log_accepted_signin": "Accepted Terms of Use v{version} at sign-in.",
    "log_accepted_signup": "Accepted Terms of Use v{version} at sign-up.",
    "log_declined": "Did not accept Terms of Use v{version} yet. Sold prices are hidden for this account.",
    # Content, "Placeholders (Tech), 2026-11-30" (used only once VOW_TERMS_FINAL_VERSION is set).
    "reaccept_err_save": "We couldn’t save your acceptance just now. Please try again.",
    # Plain text on purpose: the withheld rationale is shown as text in both widget copies, history and the CMA PDF.
    "he_withheld": "We’ve updated our Terms of Use, and an estimate needs sold prices. Sign in again at ottawaidealhomes.ca/vow-access to accept them, then run your evaluation again.",
}
# Ask: ai-model owns this (HAI tool result when the account has not accepted the new terms).
# Content P.1 (2026-11-30). Only fires once VOW_TERMS_FINAL_VERSION is set: the AI Model review / eval can wait until the
# broker approves the final terms (noted in the plan).
HAI_REACCEPT = ("The visitor is signed in, but they haven’t accepted the updated Terms of Use for sold data yet, and real estate board "
                "rules require that before sold data can be shown. Do not give, guess, hint at, estimate or round any sold or leased "
                "price, and do not say whether a specific home has sold. Reply warmly and briefly, in one or two sentences: the Terms of "
                "Use were updated, they need to accept them once, and they can do that by signing in again at /vow-access, where the "
                "updated terms open right after sign-in. Sold prices unlock as soon as they accept. Then offer to help with something you "
                "can show now, such as active listings in the same area. Don’t summarise or interpret the terms yourself; the visitor "
                "reads them on that page.")
# Copy placeholders: none left. PRIVACY_LAST_UPDATED is the deploy date, set by Rome at hand-off.
PLACEHOLDER_KEYS = []

# Activity log retention: VOW_ACTIVITY_RETENTION_DAYS and the Privacy Policy wording must agree (checked below).
RETENTION_DAYS = 730
RETENTION_TEXT = "2 years"
# "Who sees it" (Content call 2; Roozbeh to answer). Change here only.
ACTIVITY_WHO = ("We may show it to the real estate board (PropTx) when it checks that this website follows its rules for "
                "password-protected sold data. We don't sell this record or use it for marketing.")
PRIVACY_LAST_UPDATED = "November 30, 2026"   # Content 4.8: the deploy date. Set it on the day this ships.

PRIVACY = [
    # (block name, line key, [(before, after), ...]) - exact substrings of live PRIVACY_SECTIONS.
    ("pp-vow-bullet", "This unlocks closed/sold sale prices, which local board rules require to sit behind a password-protected, consent-based portal.", [
        ("This unlocks closed/sold sale prices, which local board rules require to sit behind a password-protected, consent-based portal.",
         "Once you confirm your email address, this unlocks sold and leased prices, which real estate board rules allow only behind a password-protected, consent-based account.")]),
    ("pp-records", "Maintain records required by Royal LePage, RECO (the Real Estate Council of Ontario), and CREA for real estate transactions and MLS&reg; data", [
        ("Maintain records required by Royal LePage, RECO (the Real Estate Council of Ontario), and CREA for real estate transactions and MLS&reg; data",
         "Maintain records required by Royal LePage, RECO (the Real Estate Council of Ontario) and the real estate board (PropTx) for real estate transactions and MLS&reg; data")]),
    ("pp-7-title", 'title: "7. MLS&reg;, CREA &amp; REALTOR&reg; Data",', [
        ('title: "7. MLS&reg;, CREA &amp; REALTOR&reg; Data",', 'title: "7. MLS&reg; Data &amp; Sold Prices",')]),
    ("pp-7-body", "is owned by the Canadian Real Estate Association (CREA) and its member boards.", [
        ("Listing and market data shown on this site is sourced from the Multiple Listing Service&reg; (MLS&reg;) via SimplyRETS, an authorized data provider, and is owned by the Canadian Real Estate Association (CREA) and its member boards.",
         "Listing and market data on this site comes from the PropTx MLS&reg; System through SimplyRETS, an authorized data provider. PropTx owns the MLS&reg; database, the MLS&reg; data and the listing information, and holds the copyright in them."),
        ("Sold-price data is made available only to visitors who register for and confirm a password-protected account, in line with CREA and local board rules for displaying closed sale data.",
         "Sold and leased prices are shown only to visitors who have a password-protected account and have confirmed their email address, as the real estate board's rules for displaying sold data require. You confirm your address by opening a confirmation link we email you, or by resetting your password with an emailed link; either one also opens your Client Portal. "
         "If you have emailed Narges from that address and your email is in her inbox, matched to your inquiry, that unlocks sold prices too. Your Client Portal still opens only after you tap the confirmation link or reset your password with an emailed link."),
        ("Multiple Listing Service&reg;, and REALTOR&reg;.</p>`,",
         "Multiple Listing Service&reg;, and REALTOR&reg;.</p>"
         + '<p id="vow-activity"><strong>We keep a record of your sold-data activity.</strong> Real estate board rules require us to record how signed-in account holders use sold data. When you are signed in, we record each search for sold or leased homes you run and each sold or leased listing you open: your account email address, what you searched for or opened, the date and time, and a scrambled (one-way hashed) form of your IP address. We keep this record for '
         + RETENTION_TEXT + ", then delete it. " + ACTIVITY_WHO + "</p>`,"),
    ]),
    ("pp-retention", "we securely delete or anonymize it.</p>`,", [
        ("we securely delete or anonymize it.</p>`,",
         "we securely delete or anonymize it. Records of sold-data activity on password-protected accounts are kept for " + RETENTION_TEXT + ", then deleted.</p>`,")]),
    ("pp-updated", 'const PRIVACY_LAST_UPDATED = "August 18, 2026";', [
        ('"August 18, 2026"', json.dumps(PRIVACY_LAST_UPDATED))]),
    ("email-footer", "Serving Ottawa, Kanata, Nepean, Barrhaven, Orleans &amp; Gatineau.<br />", [
        ("Serving Ottawa, Kanata, Nepean, Barrhaven, Orleans &amp; Gatineau.<br />",
         "Serving Ottawa, including Kanata, Nepean, Barrhaven and Orl&eacute;ans.<br />")]),
]
PP_FORMSUBMIT_ANCHOR = "      <li><strong>Resend</strong> &mdash; our transactional email provider, used to deliver confirmation and account-related emails</li>\n"
PP_FORMSUBMIT = "      <li><strong>FormSubmit.co</strong> &mdash; a form-to-email service that sends Narges a copy of what you submit on our forms, such as account sign-ups, contact and inquiry messages, and guide requests, so she can reply</li>\n"

assert RETENTION_DAYS == 730 and RETENTION_TEXT == "2 years", "retention constant and Privacy Policy wording disagree"


def js_json(obj):
    out = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    assert "\\" not in out and "`" not in out and "${" not in out and "$" not in out, "strings must not need escapes inside a template literal"
    return out


# ---- the /vow-access terms body, moved verbatim into ONE function -------------------------------------------------
TERMS_OLD = (
    '      <span class="terms-draft-tag">DRAFT — PENDING BROKERAGE REVIEW</span>\n'
    "      <p>By creating this account, you confirm you are a genuine prospective buyer or seller and are establishing a client relationship with Narges Shahsavarani / ${SITE_NAME} in order to view sold (closed) property listing data, in accordance with the applicable real estate board's Virtual Office Website (VOW) policy.</p>\n"
    '      <p>Sold price data shown through this account is for your personal, non-commercial use only. You agree not to copy, redistribute, scrape, resell, or otherwise share this data with any third party or system.</p>\n'
    '      <p>Only historic sold prices are shown &mdash; never pending or in-progress sale prices. Data is believed accurate but not warranted and should not be relied on as a substitute for a formal appraisal.</p>\n'
    '      <p>Your account access and password will expire periodically per board rules, and Narges (as the supervising brokerage) retains oversight and accountability for this access as required by the VOW policy.</p>\n'
)
TERMS_BODY = "\n".join(l[6:] for l in TERMS_OLD.rstrip("\n").split("\n"))

# ---- client: the terms panel ("open first") and the re-accept sheet. ES5, no regex, no backslashes. -----------------
PANEL_JS = '''(function () {
  if (window.__oihTermsPanel) return;
  window.__oihTermsPanel = true;
  var C = __PANEL_COPY__;
  function wrapOf(n) {
    while (n && n !== document) { if (n.hasAttribute && n.hasAttribute('data-vow-terms-wrap')) return n; n = n.parentNode; }
    return null;
  }
  function sync(d) {
    var s = d.querySelector('[data-vow-terms-label]'); if (s) s.textContent = d.open ? C.open : C.closed;
    var c = d.querySelector('[data-vow-terms-chev]'); if (c) c.style.transform = d.open ? 'rotate(180deg)' : '';
  }
  function openPanel(w, noScroll) {
    var d = w.querySelector('details[data-vow-terms]'); if (!d) return null;
    d.setAttribute('data-opened', '1'); d.open = true; sync(d);
    if (!noScroll) { try { d.scrollIntoView({ block: 'nearest' }); } catch (x) { /* old browsers */ } }
    return d;
  }
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (!d || !d.hasAttribute || !d.hasAttribute('data-vow-terms')) return;
    if (d.open) d.setAttribute('data-opened', '1');
    sync(d);
  }, true);
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.hasAttribute) return;
    var w = wrapOf(t); if (!w) return;
    var sm = t.closest ? t.closest('summary') : null;
    if (sm && sm.parentNode && sm.parentNode.hasAttribute('data-vow-terms')) { sm.parentNode.setAttribute('data-opened', '1'); return; }
    var er = w.querySelector('[data-vow-terms-err]');
    if (t.hasAttribute('data-vow-terms-open')) { e.preventDefault(); openPanel(w); if (er) er.style.display = 'none'; return; }
    if (!t.hasAttribute('data-vow-terms-check')) return;
    var d = w.querySelector('details[data-vow-terms]');
    if (d && d.getAttribute('data-opened') !== '1') {
      e.preventDefault(); t.checked = false; openPanel(w, true);
      if (er) { er.textContent = C.err; er.style.display = ''; }
      // QA F4: on a phone the opened panel pushes the box below the fold; bring the error (and box) into view.
      setTimeout(function () { try { (er || t).scrollIntoView({ block: 'center' }); } catch (x) { /* old browsers */ } }, 80);
    } else if (er) { er.style.display = 'none'; }
  }, true);
})();'''

CLIENT_JS = '''(function () {
  if (window.__oihTerms) return;
  var C = __COPY__;
  var T = { on: true, cleared: false };
  window.__oihTerms = T;
  var FONT = 'font-family:Inter,-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif;';
  var PILL = 'display:inline-flex;align-items:center;justify-content:center;min-height:48px;border:none;border-radius:980px;background:#1d1d1f;color:#ffffff;padding:0 28px;font-size:16px;font-weight:500;cursor:pointer;' + FONT;
  function el(tag, style, text) { var e = document.createElement(tag); if (style) e.setAttribute('style', style); if (text) e.textContent = text; return e; }
  function post(decision, version) {
    return fetch('/api/vow/terms/accept', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ decision: decision, version: version || '' }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, data: d || {} }; }); });
  }
  T.sheet = function (info, done) {
    info = info || {};
    var old = document.getElementById('oih-terms-sheet'); if (old && old.parentNode) old.parentNode.removeChild(old);
    var wide = false; try { wide = window.matchMedia('(min-width: 640px)').matches; } catch (x) { wide = false; }
    var wrap = el('div', 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483000;background:rgba(0,0,0,0.45);display:flex;justify-content:center;align-items:' + (wide ? 'center' : 'flex-end') + ';');
    wrap.id = 'oih-terms-sheet';
    wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-labelledby', 'oih-terms-title');
    var card = el('div', 'background:#ffffff;color:#1d1d1f;width:100%;max-width:560px;max-height:92vh;overflow-y:auto;box-sizing:border-box;padding:24px 20px 20px 20px;border-radius:' + (wide ? '20px' : '20px 20px 0 0') + ';' + FONT);
    var h = el('h2', 'margin:0 0 10px 0;font-size:21px;font-weight:600;letter-spacing:-0.01em;line-height:1.3;', C.reaccept_title); h.id = 'oih-terms-title'; h.tabIndex = -1;
    card.appendChild(h);
    card.appendChild(el('p', 'margin:0 0 6px 0;font-size:15px;line-height:1.6;color:#3a3a3c;', C.reaccept_body));
    if (info.updated) card.appendChild(el('p', 'margin:0 0 6px 0;font-size:13px;color:#6e6e73;', C.reaccept_updated.split('{date}').join(info.updated)));
    var panel = el('div', 'margin:16px 0 0 0;'); panel.innerHTML = info.panelHtml || ''; card.appendChild(panel);
    var err = el('p', 'display:none;margin:0 0 10px 0;color:#c0392b;font-size:13px;line-height:1.5;'); err.setAttribute('role', 'alert'); card.appendChild(err);
    var accept = el('button', PILL + 'width:100%;margin:6px 0 0 0;', C.reaccept_accept); accept.type = 'button'; card.appendChild(accept);
    var later = el('button', 'display:block;width:100%;min-height:44px;margin:6px 0 0 0;border:none;background:none;color:#1d1d1f;font-size:15px;text-decoration:underline;cursor:pointer;' + FONT, C.reaccept_later); later.type = 'button'; card.appendChild(later);
    wrap.appendChild(card);
    var prevOverflow = document.body.style.overflow;
    function close(outcome) {
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey, true);
      T.cleared = true;
      if (done) done(outcome);
    }
    function onKey(e) { if (e.key === 'Escape') close('dismissed'); }
    accept.addEventListener('click', function () {
      var cb = card.querySelector('[data-vow-terms-check]');
      if (!cb || !cb.checked) { err.textContent = C.err_unticked; err.style.display = ''; return; }
      accept.disabled = true; err.style.display = 'none';
      post('accept', info.version).then(function (res) {
        if (res.ok) { close('accepted'); return; }
        accept.disabled = false; err.textContent = C.reaccept_err_save; err.style.display = '';
      }).catch(function () { accept.disabled = false; err.textContent = C.reaccept_err_save; err.style.display = ''; });
    });
    later.addEventListener('click', function () { post('decline', info.version).catch(function () { return null; }); close('declined'); });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(wrap);
    document.body.style.overflow = 'hidden';
    try { h.focus(); } catch (x) { /* no focus */ }
  };
  T.beforeContinue = function (cb) {
    if (T.cleared) { cb(); return; }
    fetch('/api/vow/terms/status', { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (s) { if (s && s.required) T.sheet(s, function () { cb(); }); else { T.cleared = true; cb(); } })
      .catch(function () { T.cleared = true; cb(); });
  };
  T.gateCard = function (box, info, done) {
    if (!box) return;
    box.innerHTML = '';
    var card = el('div', 'max-width:520px;margin:0 auto;padding:28px 16px;text-align:center;' + FONT);
    card.appendChild(el('p', 'font-size:16px;font-weight:600;margin:0 0 16px 0;line-height:1.5;color:#1d1d1f;', C.gate_body));
    var note = el('p', 'display:none;font-size:14px;color:#6e6e73;line-height:1.6;margin:0 0 16px 0;'); note.setAttribute('role', 'status');
    card.appendChild(note);
    var b = el('button', PILL, C.gate_btn); b.type = 'button'; card.appendChild(b);
    box.appendChild(card);
    function after(o) { if (o === 'accepted') { if (done) done('accepted'); } else { note.textContent = C.reaccept_declined; note.style.display = ''; } }
    b.addEventListener('click', function () { T.sheet(info, after); });
    T.sheet(info, after);
  };
  // Signed in already and on /vow-access (where HAI and Home Evaluation send people to accept): the sheet opens on
  // load; accepting returns to ?redirect= (same-site paths only). Signed out: nothing here; the sheet follows sign-in.
  T.onAccessPage = function () {
    fetch('/api/vow/terms/status', { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (s) {
        if (!s || !s.required) return;
        T.sheet(s, function (o) {
          if (o !== 'accepted') return;
          var to = ''; try { to = new URLSearchParams(window.location.search).get('redirect') || ''; } catch (x) { to = ''; }
          if (!to) return;
          // QA F2: resolve like the browser does and go only to this site (no '/%5Cevil.com', '/%09/evil.com', '//x').
          var u = null; try { u = new URL(to, window.location.href); } catch (x) { u = null; }
          if (u && u.origin === window.location.origin) window.location.href = u.pathname + u.search + u.hash;
        });
      })
      .catch(function () { return null; });
  };
  if (window.location && window.location.pathname === '/vow-access') T.onAccessPage();
})();
'''


def panel_js():
    return PANEL_JS.replace("__PANEL_COPY__", js_json({"open": COPY["toggle_open"], "closed": COPY["toggle_closed"], "err": COPY["err_unopened"]}))


def client_js():
    c = {k: COPY[k] for k in ("reaccept_title", "reaccept_body", "reaccept_updated", "reaccept_accept", "reaccept_later", "reaccept_declined", "gate_body", "gate_btn", "err_unticked", "reaccept_err_save")}
    return CLIENT_JS.replace("__COPY__", js_json(c)) + panel_js() + "\n"


for _js in (PANEL_JS, CLIENT_JS):
    assert "\\" not in _js and "`" not in _js and "${" not in _js and "</script" not in _js.lower(), "page-script rules"

SERVER = r'''// --- VOW terms + privacy + activity log (2026-11-30; _checks/patch_vow_terms_privacy.py) --------------------------
// PropTx VOW Policy (Article 8): para 7(c) terms opened and accepted, 7(c)(ix) privacy consent, 19 audit trail. Review
// pack _team/reports/2026-11-29-vow-terms-review-pack/ (03, 04 P3/P5/P7). New state is D1 only: vow_activity_log and
// app_state vow:terms:<email> / vow:terms:declined:<email>. The account record (KV) is written only where it already
// was (sign-up), never by a cron or a poller.
const VOW_TERMS_VERSION = "draft-2026-08-17";
// The broker-approved version. "" = the re-accept flow is OFF. When set and different from an account's accepted
// version, every sold path waits behind the re-accept sheet (terms first, then the confirm-email card); new sign-ups
// record it directly. Change the terms text (vowTermsBodyHtml) in the same deploy.
const VOW_TERMS_FINAL_VERSION = "";
const VOW_TERMS_FINAL_UPDATED = "";   // optional "Updated {date}" line on the sheet, e.g. "January 15, 2027"
// Para 19 audit trail. Keep in step with the Privacy Policy wording (patch script RETENTION_TEXT).
const VOW_ACTIVITY_RETENTION_DAYS = __RETENTION__;
const VOW_ACTIVITY_EXPORT_MAX = 10000;
const VOW_ACTIVITY_DEDUPE_MS = 10 * 60 * 1000;   // QA F7: an identical row inside 10 minutes is not written again
const VOW_ACTIVITY_DAILY_CAP = 500;              // QA F7: rows per email per 24 h
// Admin sessions are not consumers: a sold view unlocked by the admin session writes no row. Logged actions:
// sold_search, sold_listing, sold_listing_photos, hai_sold_search, hai_home_history, home_eval_sold_comps.
const VOW_ACTIVITY_PATHS = ["/search/api/results", "/search/api/listing", "/search/api/listing-photos"];
const VOW_TERMS_COPY = __COPY__;
const VOW_TERMS_HAI_REACCEPT = __HAI__;
const VOW_TERMS_PANEL_JS = __PANEL_JS__;
const VOW_TERMS_CLIENT_JS = __CLIENT_JS__;
function vowTermsCurrentVersion() { return VOW_TERMS_FINAL_VERSION || VOW_TERMS_VERSION; }
function vowTermsFill(text, version) { return String(text).split("{version}").join(String(version || "")); }
// The Terms of Use body: ONE source for /vow-access, both Home Evaluation sign-up steps and the re-accept sheet.
function vowTermsBodyHtml() {
  return `__TERMS_BODY__`;
}
// "Terms of Use" in a checkbox line opens the panel (no new tab); "Privacy Policy" opens /privacy-policy in a new tab
// so the Home Evaluation wizard is not lost.
function vowTermsCheckLabelHtml(text) {
  return escapeHtml(text)
    .replace(/Terms of Use([,.]?)/, '<span style="white-space:nowrap;"><button type="button" data-vow-terms-open style="display:inline;border:none;background:none;padding:0;margin:0;font:inherit;color:#1d1d1f;text-decoration:underline;cursor:pointer;">Terms of Use</button>$1</span>')
    .replace(/Privacy Policy([,.]?)/, '<span style="white-space:nowrap;"><a href="/privacy-policy" target="_blank" rel="noopener" style="color:#1d1d1f;text-decoration:underline;">Privacy Policy</a>$1</span>');
}
// The expandable terms panel + the consent box + its error line. The box cannot be ticked until the panel was opened
// (VOW_TERMS_PANEL_JS); script:true adds that script inline (server-rendered pages; the Home Evaluation widget is
// built with innerHTML, so its copy of the script rides in HOME_EVAL_WIDGET_JS instead).
function vowTermsPanelHtml({ checkAttrs, checkText, labelClass, script }) {
  const label = labelClass ? ` class="${labelClass}"` : ' style="display:flex;align-items:flex-start;gap:10px;font-size:13.5px;line-height:1.5;color:#1d1d1f;margin:0 0 8px 0;cursor:pointer;"';
  return `<div data-vow-terms-wrap class="vow-terms-wrap" style="margin:0 0 14px 0;min-width:0;">
<style>.vow-terms-panel summary{list-style:none}.vow-terms-panel summary::-webkit-details-marker{display:none}.vow-terms-panel summary:focus-visible{outline:2px solid #1d1d1f;outline-offset:2px;border-radius:10px}.vow-terms-body .terms-draft-tag{display:inline-block;background:#fff3cd;color:#8a6100;font-size:11px;font-weight:700;letter-spacing:0.04em;border-radius:6px;padding:3px 8px;margin-bottom:10px}.vow-terms-wrap .vow-terms-body p{margin:0 0 10px 0;font-size:12.5px;line-height:1.6;color:#6e6e73}.vow-terms-wrap .vow-terms-body p:last-child{margin-bottom:0}.vow-terms-wrap button[data-vow-terms-open]{display:inline;width:auto;min-height:0;border:none;background:none;padding:0;margin:0;font:inherit;color:#1d1d1f;text-decoration:underline;cursor:pointer;border-radius:0;box-shadow:none}</style>
<details data-vow-terms class="vow-terms-panel" style="border:1px solid #d2d2d7;border-radius:12px;background:#ffffff;margin:0 0 12px 0;">
<summary style="display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px;padding:0 14px;cursor:pointer;font-size:14px;font-weight:600;color:#1d1d1f;"><span data-vow-terms-label>${escapeHtml(VOW_TERMS_COPY.toggle_closed)}</span><span data-vow-terms-chev aria-hidden="true" style="display:inline-flex;flex-shrink:0;transition:transform .2s;"><svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M3 5l4 4 4-4" stroke="#1d1d1f" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span></summary>
<div class="vow-terms-body" style="max-height:240px;overflow-y:auto;padding:2px 14px 14px 14px;font-size:12.5px;line-height:1.6;color:#6e6e73;overflow-wrap:anywhere;text-align:left;">${vowTermsBodyHtml()}</div>
</details>
<label${label}><input type="checkbox" ${checkAttrs} data-vow-terms-check /> <span>${vowTermsCheckLabelHtml(checkText)}</span></label>
<p data-vow-terms-err role="status" aria-live="polite" style="display:none;margin:0 0 4px 0;color:#c0392b;font-size:12.5px;line-height:1.5;"></p>
</div>${script ? "<script>" + VOW_TERMS_PANEL_JS + "</script>" : ""}`;
}

// ---- dormant re-accept ---------------------------------------------------------------------------------------------
// true = this account must accept VOW_TERMS_FINAL_VERSION before sold data. Off (no I/O) while the final is "".
// D1 first (a re-acceptance), then the account's own version (sign-up). No account (a Home Evaluation lead token):
// nothing to re-accept. A read failure fails closed (sold data waits for the sheet).
async function vowTermsNeedReaccept(env, email) {
  if (!VOW_TERMS_FINAL_VERSION) return false;
  const e = String(email || "").trim().toLowerCase();
  if (!e) return false;
  try {
    const d1 = await appStateGet(env, "vow:terms:" + e);
    if (d1) { try { if (JSON.parse(d1).version === VOW_TERMS_FINAL_VERSION) return false; } catch (err) { /* re-read the account */ } }
    const raw = env.BLOG_KV ? await env.BLOG_KV.get("vow:user:" + e) : null;
    if (!raw) return false;
    const u = JSON.parse(raw);
    return String(u.termsAcceptedVersion || u.termsVersion || "") !== VOW_TERMS_FINAL_VERSION;
  } catch (err) {
    return true;
  }
}
function vowTermsReacceptPayload() {
  return {
    error: "terms_reaccept_required", required: true, sold: true, version: VOW_TERMS_FINAL_VERSION, updated: VOW_TERMS_FINAL_UPDATED,
    panelHtml: vowTermsPanelHtml({ checkAttrs: 'id="oih-terms-reaccept-check"', checkText: VOW_TERMS_COPY.reaccept_check, labelClass: "" }),
  };
}
function vowTermsReacceptResponse(path) {
  const body = vowTermsReacceptPayload();
  if (path === "/search/api/listing-photos") body.photos = [];
  return new Response(JSON.stringify(body), { status: 403, headers: { "content-type": "application/json; charset=utf-8", "x-oih-terms": "reaccept", ...VOW_SOLD_NO_STORE } });
}
// GET /api/vow/terms/status: { required:false } | the re-accept payload. Used right after sign-in on /vow-access.
async function handleVowTermsStatus(request, env) {
  const noStore = { "cache-control": "no-store" };
  if (!VOW_TERMS_FINAL_VERSION) return jsonResponse({ required: false }, 200, noStore);
  const user = await getVowSessionUser(request, env);
  if (!user) return jsonResponse({ required: false, signedIn: false }, 200, noStore);
  if (!(await vowTermsNeedReaccept(env, user.email))) return jsonResponse({ required: false, version: VOW_TERMS_FINAL_VERSION }, 200, noStore);
  return jsonResponse(vowTermsReacceptPayload(), 200, noStore);
}
// POST /api/vow/terms/accept {version, decision:"accept"|"decline"}. Accept records the version in D1 and logs it;
// "Not now" logs once per version and changes nothing else (still signed in, active listings only).
async function handleVowTermsAccept(request, env) {
  if (!vowSameOriginJson(request)) return jsonResponse({ error: "bad_request" }, 403);
  const user = await getVowSessionUser(request, env);
  if (!user) return jsonResponse({ error: "sign_in_required" }, 401);
  if (!VOW_TERMS_FINAL_VERSION) return jsonResponse({ error: "not_required" }, 409);
  let body = {};
  try { body = await request.json(); } catch (err) { body = {}; }
  if (String((body && body.version) || "") !== VOW_TERMS_FINAL_VERSION) return jsonResponse({ error: "version_mismatch", version: VOW_TERMS_FINAL_VERSION }, 409);
  const email = String(user.email || "").toLowerCase();
  if (body.decision === "decline") {
    const key = "vow:terms:declined:" + email;
    if ((await appStateGet(env, key)) !== VOW_TERMS_FINAL_VERSION) {
      await appStateSet(env, key, VOW_TERMS_FINAL_VERSION);
      await logInquiryActivity(env, { email, type: "vow_terms_declined", detail: vowTermsFill(VOW_TERMS_COPY.log_declined, VOW_TERMS_FINAL_VERSION), actor: "Website" });
    }
    return jsonResponse({ ok: true, declined: true });
  }
  if (body.decision !== "accept") return jsonResponse({ error: "bad_request" }, 400);
  const ok = await appStateSet(env, "vow:terms:" + email, JSON.stringify({ version: VOW_TERMS_FINAL_VERSION, at: Date.now() }));
  if (!ok) return jsonResponse({ error: "unavailable" }, 503);
  await logInquiryActivity(env, { email, type: "vow_terms_accepted", detail: vowTermsFill(VOW_TERMS_COPY.log_accepted_signin, VOW_TERMS_FINAL_VERSION), actor: "Website" });
  return jsonResponse({ ok: true, version: VOW_TERMS_FINAL_VERSION });
}

// ---- VOW activity log (para 19) -------------------------------------------------------------------------------------
let vowActivityTableReady = false;
async function ensureVowActivityTable(env) {
  if (vowActivityTableReady || !env.OIH_DB) return;
  await env.OIH_DB.prepare("CREATE TABLE IF NOT EXISTS vow_activity_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, email TEXT NOT NULL, action TEXT NOT NULL, detail TEXT, ip_hash TEXT)").run();
  await env.OIH_DB.prepare("CREATE INDEX IF NOT EXISTS vow_activity_log_at ON vow_activity_log (at)").run();
  await env.OIH_DB.prepare("CREATE INDEX IF NOT EXISTS vow_activity_log_email_at ON vow_activity_log (email, at)").run();
  vowActivityTableReady = true;
}
// request -> ctx (for waitUntil) and request -> the sold gate's answer for a VOW session. WeakMaps keyed by the
// request object, so concurrent requests in one isolate never see each other's entries.
const VOW_ACTIVITY_CTX = new WeakMap();
const VOW_ACTIVITY_ACCESS = new WeakMap();
const VOW_ACTIVITY_PEEK = new WeakMap();   // request -> the Home Evaluation link token of a confirm tap (POST body)
// Before routing: the confirm tap carries its token in the JSON body, which the handler reads; keep a copy.
async function vowActivityPeek(request) {
  try {
    if (request.method !== "POST" || new URL(request.url).pathname !== "/api/home-evaluation/confirm") return;
    const b = await request.clone().json();
    if (b && typeof b.token === "string") VOW_ACTIVITY_PEEK.set(request, b.token.slice(0, 200));
  } catch (err) { /* the handler answers the bad body itself */ }
}
// The emailed Home Evaluation link revealed an evaluation with sold comps (tap, or a later open): one row for the
// account the evaluation belongs to (the pending record keeps the email; the answer does not echo it).
async function vowActivityHomeEvalConfirm(request, env, url, response) {
  if (!response || response.status !== 200 || !env.BLOG_KV) return;
  let j = null;
  try { j = await response.clone().json(); } catch (err) { j = null; }
  if (!j || j.vowAuthenticated !== true || !Array.isArray(j.soldComps) || !j.soldComps.length) return;
  const token = request.method === "POST" ? VOW_ACTIVITY_PEEK.get(request) : url.searchParams.get("token");
  if (!token) return;
  let rec = null;
  try { rec = JSON.parse((await env.BLOG_KV.get("home_eval_pending:" + token)) || "null"); } catch (err) { rec = null; }
  if (!rec || !rec.email) return;
  await vowActivityRecord(request, env, { email: rec.email, action: "home_eval_sold_comps", detail: vowActivityDetail({ address: String(j.address || rec.address || "").slice(0, 120) }, "soldComps=" + j.soldComps.length + "; via=emailed link") });
}
function vowActivityNote(request, access) {
  try { if (request && typeof request === "object") VOW_ACTIVITY_ACCESS.set(request, access); } catch (err) { /* never blocks the gate */ }
  return access;
}
async function vowActivityIpHash(env, ip) {
  if (!ip) return null;
  const secret = env.UNSUBSCRIBE_SECRET || env.RESEND_API_KEY || "oih-vow-activity";
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("vow-ip:" + String(ip))));
  return Array.from(sig.slice(0, 8)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function vowActivityWrite(env, request, { email, action, detail }) {
  if (!env.OIH_DB || !email) return false;
  try {
    await ensureVowActivityTable(env);
    const e = String(email).trim().toLowerCase();
    const d = String(detail || "").slice(0, 300);
    const now = Date.now();
    // QA F7: no row identical to one written in the last 10 minutes (same email, action, detail), and at most
    // VOW_ACTIVITY_DAILY_CAP rows per email in 24 h. One indexed read; if it fails, the row is written anyway.
    try {
      const c = await env.OIH_DB.prepare("SELECT COUNT(*) AS n, SUM(CASE WHEN action = ? AND detail = ? AND at >= ? THEN 1 ELSE 0 END) AS dup FROM vow_activity_log WHERE email = ? AND at >= ?")
        .bind(action, d, now - VOW_ACTIVITY_DEDUPE_MS, e, now - 86400000).first();
      if (c && Number(c.dup) > 0) return "duplicate";
      if (c && Number(c.n) >= VOW_ACTIVITY_DAILY_CAP) { if (Number(c.n) === VOW_ACTIVITY_DAILY_CAP) console.error("[vow-activity] daily cap reached for one account"); return "capped"; }
    } catch (err) { /* best-effort: write the row */ }
    const ipHash = await vowActivityIpHash(env, request && request.headers ? request.headers.get("CF-Connecting-IP") : null);
    await env.OIH_DB.prepare("INSERT INTO vow_activity_log (at, email, action, detail, ip_hash) VALUES (?, ?, ?, ?, ?)")
      .bind(now, e, action, d, ipHash).run();
    return true;
  } catch (err) {
    console.error("[vow-activity] not written: " + String((err && err.message) || err));
    return false;
  }
}
// Best-effort: through ctx.waitUntil when fetch() registered one for this request, else awaited. Never throws.
async function vowActivityRecord(request, env, row) {
  let p = null;
  try { p = vowActivityWrite(env, request, row); } catch (err) { return; }
  let c = null;
  try { c = request ? VOW_ACTIVITY_CTX.get(request) : null; } catch (err) { c = null; }
  if (c && typeof c.waitUntil === "function") {
    try { c.waitUntil(p.catch(() => false)); return; } catch (err) { /* fall back to awaiting */ }
  }
  try { await p; } catch (err) { /* best-effort */ }
}
function vowActivityDetail(obj, extra) {
  const parts = [];
  for (const k of Object.keys(obj || {})) {
    const v = obj[k];
    if (v === undefined || v === null || v === "" || typeof v === "object") continue;
    parts.push(k + "=" + String(v).slice(0, 80));
    if (parts.length >= 14) break;
  }
  if (extra) parts.push(extra);
  return parts.join("; ").slice(0, 300) || "(no criteria)";
}
const VOW_ACTIVITY_SEARCH_KEYS = ["area", "propertyType", "minPrice", "maxPrice", "beds", "baths", "near", "radiusKm", "sortBy", "basement", "garage", "fireplace", "minLotSqft", "maxCondoFee", "greenSpace", "waterfront", "parking"];
function vowActivitySearchDetail(url) {
  const o = {};
  for (const k of VOW_ACTIVITY_SEARCH_KEYS) { const v = url.searchParams.get(k); if (v) o[k] = v; }
  return vowActivityDetail(o);
}
// Runs after every fetch() answer: the re-accept client on /search and /vow-access (only while the final version is
// set), the re-accept answer on the three sold paths, and one log row when the gate passed a VOW session (not admin)
// and the answer carried sold data. Never throws; a log failure never changes the answer.
async function vowTermsAfterResponse(request, env, ctx, response) {
  try {
    const url = new URL(request.url);
    const path = url.pathname;
    if (VOW_TERMS_FINAL_VERSION && (path === "/search" || path === "/vow-access")) return await vowTermsInjectClient(response);
    if (path === "/api/home-evaluation/confirm") { await vowActivityHomeEvalConfirm(request, env, url, response); return response; }
    if (!VOW_ACTIVITY_PATHS.includes(path)) return response;
    const note = VOW_ACTIVITY_ACCESS.get(request);
    if (!note) return response;
    if (note.reason === "terms_reaccept_required") return vowTermsReacceptResponse(path);
    if (!note.ok || note.via !== "vow" || !note.email || !response || response.status !== 200) return response;
    if (path === "/search/api/results") {
      if (url.searchParams.get("transactionType") !== "sold") return response;
      await vowActivityRecord(request, env, { email: note.email, action: "sold_search", detail: vowActivitySearchDetail(url) });
    } else if (path === "/search/api/listing") {
      let j = null;
      try { j = await response.clone().json(); } catch (err) { j = null; }
      if (!j || j.sold !== true || !j.listing) return response;
      await vowActivityRecord(request, env, { email: note.email, action: "sold_listing", detail: vowActivityDetail({ mlsId: url.searchParams.get("mlsId"), mls: j.listing.id || "" }) });
    } else {
      await vowActivityRecord(request, env, { email: note.email, action: "sold_listing_photos", detail: vowActivityDetail({ mlsId: url.searchParams.get("mlsId") }) });
    }
  } catch (err) {
    console.error("[vow-activity] after-response: " + String((err && err.message) || err));
  }
  return response;
}
async function vowTermsInjectClient(response) {
  try {
    const ct = (response && response.headers.get("content-type")) || "";
    if (!response || response.status !== 200 || !ct.includes("text/html")) return response;
    const html = await response.text();
    const tag = "<script>" + VOW_TERMS_CLIENT_JS + "</script>";
    const at = html.lastIndexOf("</body>");
    const out = at === -1 ? html + tag : html.slice(0, at) + tag + html.slice(at);
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.delete("content-encoding");
    return new Response(out, { status: response.status, headers });
  } catch (err) {
    return response;
  }
}
// Retention: once a day (the 08:00-08:09 UTC ticks of the 5-minute cron, about 3 am in Ottawa). No state needed; a
// missed day is caught up the next day.
async function vowActivityPrune(env, now) {
  if (!env.OIH_DB) return 0;
  await ensureVowActivityTable(env);
  const r = await env.OIH_DB.prepare("DELETE FROM vow_activity_log WHERE at < ?").bind((now || Date.now()) - VOW_ACTIVITY_RETENTION_DAYS * 86400000).run();
  return (r && r.meta && r.meta.changes) || 0;
}
async function vowActivityPruneTick(env, now) {
  const d = new Date(now || Date.now());
  if (d.getUTCHours() !== 8 || d.getUTCMinutes() >= 10) return null;
  try { return await vowActivityPrune(env, now); } catch (err) { console.error("[vow-activity] prune failed: " + String((err && err.message) || err)); return null; }
}
// GET /api/admin/vow-activity?email=&from=&to=[&format=csv] (admin only). from/to: YYYY-MM-DD (UTC days, to is
// inclusive) or epoch milliseconds. Oldest first, at most VOW_ACTIVITY_EXPORT_MAX rows (truncated:true past that).
function vowActivityTime(v, endOfDay) {
  const s = String(v || "").trim();
  if (!s) return null;
  if (/^\d{10,13}$/.test(s)) return Number(s);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) { const t = Date.parse(s + "T00:00:00Z"); return Number.isNaN(t) ? NaN : t + (endOfDay ? 86400000 - 1 : 0); }
  return NaN;
}
function vowActivityCsvCell(v) {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;   // spreadsheet formula injection
  return '"' + s.split('"').join('""') + '"';
}
async function handleAdminVowActivity(request, env) {
  const noStore = { "cache-control": "no-store" };
  const admin = await getAdminSessionUser(request, env);
  if (!admin) return jsonResponse({ error: "unauthorized" }, 401, noStore);
  if (!env.OIH_DB) return jsonResponse({ error: "not_configured" }, 503, noStore);
  const url = new URL(request.url);
  const email = (url.searchParams.get("email") || "").trim().toLowerCase();
  const from = vowActivityTime(url.searchParams.get("from"), false);
  const to = vowActivityTime(url.searchParams.get("to"), true);
  if (Number.isNaN(from) || Number.isNaN(to)) return jsonResponse({ error: "bad_request", reason: "from and to take YYYY-MM-DD or epoch milliseconds" }, 400, noStore);
  const where = [];
  const binds = [];
  if (email) { where.push("email = ?"); binds.push(email); }
  if (from != null) { where.push("at >= ?"); binds.push(from); }
  if (to != null) { where.push("at <= ?"); binds.push(to); }
  let rows = [];
  try {
    await ensureVowActivityTable(env);
    const r = await env.OIH_DB.prepare("SELECT id, at, email, action, detail, ip_hash FROM vow_activity_log" + (where.length ? " WHERE " + where.join(" AND ") : "") + " ORDER BY at ASC, id ASC LIMIT ?").bind(...binds, VOW_ACTIVITY_EXPORT_MAX + 1).all();
    rows = (r && r.results) || [];
  } catch (err) {
    return jsonResponse({ error: "unavailable" }, 503, noStore);
  }
  const truncated = rows.length > VOW_ACTIVITY_EXPORT_MAX;
  const out = rows.slice(0, VOW_ACTIVITY_EXPORT_MAX).map((r) => ({ id: r.id, at: Number(r.at), time: new Date(Number(r.at)).toISOString(), email: r.email, action: r.action, detail: r.detail || "", ipHash: r.ip_hash || "" }));
  if (url.searchParams.get("format") === "csv") {
    const lines = ["time_utc,email,action,detail,ip_hash"].concat(out.map((r) => [r.time, r.email, r.action, r.detail, r.ipHash].map(vowActivityCsvCell).join(",")));
    return new Response(lines.join("\r\n") + "\r\n", { status: 200, headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="vow-activity-' + new Date().toISOString().slice(0, 10) + '.csv"', ...noStore } });
  }
  return jsonResponse({ rows: out, count: out.length, truncated, retentionDays: VOW_ACTIVITY_RETENTION_DAYS, filters: { email: email || null, from, to } }, 200, noStore);
}
'''

# ---- hunks ------------------------------------------------------------------------------------------------------
REG_OLD = '    termsVersion: "draft-2026-08-17",\n    termsAgreedAt: now,\n  };\n  await env.BLOG_KV.put(`vow:user:${email}`, JSON.stringify(user));\n'
REG_NEW = ('    termsVersion: vowTermsCurrentVersion(),\n    termsAgreedAt: now,\n    termsAcceptedVersion: vowTermsCurrentVersion(),\n    termsAcceptedAt: now,\n  };\n'
           '  await env.BLOG_KV.put(`vow:user:${email}`, JSON.stringify(user));\n'
           '  // VOW terms (P6): the version this person accepted (and the Privacy Policy consent on the same box), dated.\n'
           '  await logInquiryActivity(env, { email, type: "vow_terms_accepted", detail: vowTermsFill(VOW_TERMS_COPY.log_accepted_signup, vowTermsCurrentVersion()), actor: "Website" });\n')

GATE_ANCHOR = ('  const admin = await getAdminSessionUser(request, env);\n  if (admin) return { ok: true, via: "admin" };\n'
               '  const vowUser = await getVowSessionUser(request, env);\n  if (!vowUser) return { ok: false, reason: "sign_in_required" };\n')
GATE_REACCEPT = ('  // VOW terms: an outdated terms version comes first (before the confirm-email card). Off while the final is "".\n'
                 '  if (await vowTermsNeedReaccept(env, vowUser.email)) return vowActivityNote(request, { ok: false, reason: "terms_reaccept_required", email: vowUser.email });\n')
GATE_OK_OLD = '  return { ok: true, via: "vow" };\n'
GATE_OK_NEW = '  return vowActivityNote(request, { ok: true, via: "vow", email: vowUser.email });\n'

FETCH_OLD = '    const response = await handleRequest(request, env, ctx);\n    return maybeInjectLiveChatWidget(response, request);\n'
FETCH_NEW = ('    // VOW terms + privacy: ctx for best-effort activity writes; then the sold-path log and the re-accept answer.\n'
             '    VOW_ACTIVITY_CTX.set(request, ctx);\n'
             '    await vowActivityPeek(request);\n'
             '    const response = await vowTermsAfterResponse(request, env, ctx, await handleRequest(request, env, ctx));\n'
             '    return maybeInjectLiveChatWidget(response, request);\n')

ROUTES = ('    if (url.pathname === "/api/admin/vow-activity" && request.method === "GET") return handleAdminVowActivity(request, env);\n'
          '    if (url.pathname === "/api/vow/terms/status" && request.method === "GET") return handleVowTermsStatus(request, env);\n'
          '    if (url.pathname === "/api/vow/terms/accept" && request.method === "POST") return handleVowTermsAccept(request, env);\n')

SEARCH_HOOK = '''        if (r.status === 403 && r.headers.get('x-oih-terms') === 'reaccept' && window.__oihTerms) {
          return r.json().then(function (d) {
            window.__oihTerms.gateCard(document.getElementById('list-pane'), d, function () { runSearchFetch(); });
            return new Promise(function () {});
          });
        }
'''
POPUP_HOOK = "        if (res.status === 403 && res.data.error === 'terms_reaccept_required' && window.__oihTerms) { lmClose(); window.__oihTerms.sheet(res.data, function (o) { if (o === 'accepted') openListingByMlsId(id, shown); }); return; }\n"
VOW_LOGIN_HOOK = "        if (window.__oihTerms && window.__oihTerms.on && !window.__oihTerms.cleared) { window.__oihTerms.beforeContinue(vowAfterSignIn); return; }\n"
VOW_EXPIRED_HOOK = "          if (window.__oihTerms && window.__oihTerms.on && !window.__oihTerms.cleared) { window.__oihTerms.beforeContinue(showSuccess); return; }\n"

P3_OLD = '    <label class="terms-check"><input type="checkbox" id="reg-agree" /> I have read and agree to the terms above.</label>\n'


def p3_label():
    t = COPY["p3_check"]
    assert t.count("Privacy Policy") == 1
    import html as _h
    esc = _h.escape(t, quote=False)
    return ('    <label class="terms-check"><input type="checkbox" id="reg-agree" /> <span>'
            + esc.replace("Privacy Policy", '<a href="/privacy-policy" target="_blank" rel="noopener" style="color:#1d1d1f;">Privacy Policy</a>') + "</span></label>\n")


P3_NOTE = ('    <p class="field-hint" style="text-align:center;margin:12px 0 0 0;">'
           + COPY["p3_privacy_note"].replace("Privacy Policy", '<a href="/privacy-policy" style="color:#1d1d1f;">Privacy Policy</a>') + "</p>\n")

HE_W_OLD = '        <label class="consent-check"><input type="checkbox" data-hew="reg-agree" /> I agree to the <a href="/vow-access" target="_blank" rel="noopener">account terms</a> for verified sold-price access.</label>\n'
HE_W_NEW = '        ${vowTermsPanelHtml({ checkAttrs: \'data-hew="reg-agree"\', checkText: VOW_TERMS_COPY.he_check, labelClass: "consent-check" })}\n'
HE_P_OLD = '        <label class="consent-check"><input type="checkbox" id="reg-agree" /> I agree to the <a href="/vow-access" target="_blank" rel="noopener">account terms</a> for verified sold-price access.</label>\n'
HE_P_NEW = '        ${vowTermsPanelHtml({ checkAttrs: \'id="reg-agree"\', checkText: VOW_TERMS_COPY.he_check, labelClass: "consent-check", script: true })}\n'
HE_ERR_OLD = "    if (!agreed) { authErr.textContent = 'Please agree to the account terms to continue.'; authErr.style.display = ''; return; }\n"
HE_ERR_NEW = "    if (!agreed) { authErr.textContent = " + json.dumps(COPY["err_unticked"], ensure_ascii=False).replace('"', "'") + "; authErr.style.display = ''; return; }\n"

HE_RETURN = '    return new Response(JSON.stringify({ estimate, comps, soldComps, isLand, cmaReportUrl, vowAuthenticated: soldDataActive, portalUrl: "/client-portal" }), { headers: { "content-type": "application/json" } });\n'
HE_LOG = ('    // VOW activity (para 19): sold comps shown to the VOW account on the direct reveal (the emailed-link reveal is\n'
          '    // logged in vowActivityHomeEvalConfirm). Best-effort; never blocks the answer.\n'
          '    if (soldDataActive && Array.isArray(soldComps) && soldComps.length && vowUser && vowUser.email) await vowActivityRecord(request, env, { email: vowUser.email, action: "home_eval_sold_comps", detail: vowActivityDetail({ address: String(address || "").slice(0, 120) }, "soldComps=" + soldComps.length) });\n')
HAI_HISTORY_LOG = '            if (soldAllowed && !vowHaiReaccept && visible.some((e) => e.outcome !== "active")) await vowActivityRecord(request, env, { email: vowUser.email, action: "hai_home_history", detail: vowActivityDetail({ address: addr.slice(0, 120) }, "episodes=" + visible.length) });\n'

# QA 2026-11-30 F1: these PRIVACY entries sit in served HTML (privacy page bullets, branded email footer), so their
# markers must be HTML comments, not // lines that render as visible text.
HTML_CONTEXT_PRIVACY = {"pp-vow-bullet", "pp-records", "email-footer"}

BLOCKS = [
    ("server", "before", "js", ("async function handleVowRegister(request, env) {\n", (1,)), None),   # content filled below
    ("register-version", "replace", "js", (REG_OLD, (1,)), REG_NEW),
    ("gate-reaccept", "after", "js", (GATE_ANCHOR, (1,)), GATE_REACCEPT),
    ("gate-note", "replace", "js", (GATE_OK_OLD, (1,)), GATE_OK_NEW),
    ("fetch-hook", "replace", "js", (FETCH_OLD, (1,)), FETCH_NEW),
    ("routes", "before", "js", ('    if (url.pathname === "/search/api/results") {\n', (1,)), ROUTES),
    ("cron-prune", "after", "js", ("async function handleScheduledHealthCheck(env) {\n", (1,)), "  try { await vowActivityPruneTick(env); } catch (err) { /* best-effort: never blocks the health check */ }\n"),
    # HAI: re-accept first, then the existing chain (sign-in, confirm email, 90-day password); one log row per sold search.
    ("hai-reaccept-flag", "after", "js", ("    const vowUser = await getVowSessionUser(request, env);\n", (1,)), "    const vowHaiReaccept = vowUser ? await vowTermsNeedReaccept(env, vowUser.email) : false;\n"),
    ("hai-reaccept", "before", "js", ("            if (!vowUser) {\n              toolResultBlocks.push({\n", (1,)),
     '            if (vowHaiReaccept) {\n              toolResultBlocks.push({ type: "tool_result", tool_use_id: block.id, content: JSON.stringify({ authenticated: false, reason: "terms_reaccept_required", message: VOW_TERMS_HAI_REACCEPT }) });\n            } else\n'),
    ("hai-log", "after", "js", ("              const soldForClient = soldListings.map((l) => ({ ...l, price: l.closePrice }));\n", (1,)),
     '              await vowActivityRecord(request, env, { email: vowUser.email, action: "hai_sold_search", detail: vowActivityDetail(block.input, "results=" + soldListings.length) });\n'),
    ("hai-history-visible", "subst", "js", ('            const visible = eps.filter((e) => soldAllowed || e.outcome === "active");', "soldAllowed ||", "(soldAllowed && !vowHaiReaccept) ||"), None),
    ("hai-history-note", "subst", "js", ("...(soldAllowed ? {} : { soldHistory:", "...(soldAllowed ? {} : {", "...(soldAllowed && !vowHaiReaccept ? {} : vowHaiReaccept ? { soldHistory: VOW_TERMS_HAI_REACCEPT } : {"), None),
    # Para 19, two more consumer paths (Rome 2026-11-30): sold comps on the direct Home Evaluation reveal, HAI sale history.
    ("he-log", "before", "js", (HE_RETURN, (1,)), HE_LOG),
    ("hai-history-log", "before", "js", ('            const current = feed.find((l) => !l.closePrice && l.listingType !== "RNT") || null;\n', (1,)), HAI_HISTORY_LOG),
    # Home Evaluation: sold comps wait for the re-accept too (the estimate is withheld with the gate line).
    ("he-sold-active", "subst", "js", ("  const soldDataActive = !vowPasswordStaleForSoldData(vowUser);", "const soldDataActive = !vowPasswordStaleForSoldData(vowUser);",
                                         "const vowHeReaccept = await vowTermsNeedReaccept(env, vowUser && vowUser.email); const soldDataActive = !vowPasswordStaleForSoldData(vowUser) && !vowHeReaccept;"), None),
    ("he-withheld", "subst", "js", ("      const reasonMsg = !soldDataActive", "= !soldDataActive", "= vowHeReaccept ? VOW_TERMS_COPY.he_withheld : !soldDataActive"), None),
    # /vow-access: one terms source, P3 consent with the Privacy Policy link, the note under the button, sheet after sign-in.
    ("vow-terms-body", "replace", "html", (TERMS_OLD, (1,)), "      ${vowTermsBodyHtml()}\n"),
    ("vow-p3-check", "replace", "html", (P3_OLD, (1,)), None),   # filled below
    ("vow-p3-note", "after", "html", ('    <button class="btn-submit" type="button" id="register-submit">Create Account &amp; Continue</button>\n', (1,)), P3_NOTE),
    ("vow-login-reaccept", "before", "js", ("        // VOW-HYGIENE:BEGIN vow-after-login\n", (1,)), VOW_LOGIN_HOOK),
    ("vow-expired-reaccept", "before", "js", ("          showSuccess();\n", (1,)), VOW_EXPIRED_HOOK),
    # Search page: sold search + listing popup.
    ("search-reaccept", "after", "js", ("    fetch('/search/api/results?' + qs.toString())\n      .then(function (r) {\n", (1,)), SEARCH_HOOK),
    # QA F3 (existing bug): the 401 sign-in card and the 403 confirm card were wiped by runSearchFetch's catch.
    ("search-401-keep", "subst", "js", ("            throw new Error('sign in');", "throw new Error('sign in');", "return new Promise(function () {});"), None),
    ("search-403-keep", "subst", "js", ("            throw new Error('verify');", "throw new Error('verify');", "return new Promise(function () {});"), None),
    ("popup-reaccept", "before", "js", ("        if (res.status === 401) openListingGate(res.data.error === 'password_refresh_required' ? 'refresh' : 'sign_in', res.data);\n", (1,)), POPUP_HOOK),
    # Home Evaluation step 7, both copies (widget first, then the page), and the unticked-box message.
    ("he-terms-widget", "replace", "html", (HE_W_OLD, (1,)), HE_W_NEW),
    ("he-terms-page", "replace", "html", (HE_P_OLD, (1,)), HE_P_NEW),
    ("he-terms-widget-js", "after", "js", ("window.__homeEvalWidgetMarkup = ${JSON.stringify(homeEvalWidgetMarkup())};\n", (1,)), "${VOW_TERMS_PANEL_JS}\n"),
    ("he-err-widget", "replace", "js", (HE_ERR_OLD, (2,)), HE_ERR_NEW),
    ("he-err-page", "replace", "js", (HE_ERR_OLD, (1,)), HE_ERR_NEW),
    # Privacy Policy (P7 + the activity paragraph) and the email footer.
    ("pp-formsubmit", "after", "html", (PP_FORMSUBMIT_ANCHOR, (1,)), PP_FORMSUBMIT),
] + [(name, "multi", "html" if name in HTML_CONTEXT_PRIVACY else "js", (key, pairs), None) for name, key, pairs in PRIVACY]


def _fill():
    server = (SERVER.replace("__RETENTION__", str(RETENTION_DAYS))
              .replace("__COPY__", js_json(COPY))
              .replace("__HAI__", js_json(HAI_REACCEPT))
              .replace("__PANEL_JS__", json.dumps(panel_js(), ensure_ascii=False))
              .replace("__CLIENT_JS__", json.dumps(client_js(), ensure_ascii=False))
              .replace("__TERMS_BODY__", TERMS_BODY))
    for i, b in enumerate(BLOCKS):
        if b[0] == "server":
            BLOCKS[i] = (b[0], b[1], b[2], b[3], server)
        if b[0] == "vow-p3-check":
            BLOCKS[i] = (b[0], b[1], b[2], b[3], p3_label())


_fill()


def placeholder_count():
    return len(PLACEHOLDER_KEYS)


def markers(name, style, indent):
    if style == "html":
        return f"{indent}<!-- {TAG}:BEGIN {name} -->\n", f"{indent}<!-- {TAG}:END {name} -->\n"
    return f"{indent}// {TAG}:BEGIN {name}\n", f"{indent}// {TAG}:END {name}\n"


def find_block(s, name):
    for b_mark, e_mark in ((f"// {TAG}:BEGIN {name}\n", f"// {TAG}:END {name}\n"), (f"<!-- {TAG}:BEGIN {name} -->\n", f"<!-- {TAG}:END {name} -->\n")):
        b = s.find(b_mark)
        if b != -1:
            e = s.find(e_mark, b)
            assert e != -1, f"{name}: BEGIN without END"
            assert s.find(b_mark, b + 1) == -1, f"{name}: marker found twice"
            return s.rfind("\n", 0, b) + 1, e + len(e_mark)
    return None


def inner(s, loc):
    start, end = loc
    return s.find("\n", start) + 1, s.rfind("\n", start, end - 1) + 1


def indent_of(text):
    return text[: len(text) - len(text.lstrip())]


def line_start_hits(s, anchor):
    out, i = [], s.find(anchor)
    while i != -1:
        if i == 0 or s[i - 1] == "\n":
            out.append(i)
        i = s.find(anchor, i + 1)
    return out


def original_of(block, body):
    name, kind, style, spec, content = block
    if kind == "subst":
        key, old, new = spec
        assert body.count(new) == 1, f"{name}: changed text not found once inside its markers"
        return body.replace(new, old, 1)
    if kind == "multi":
        key, pairs = spec
        for old, new in reversed(pairs):
            assert body.count(new) == 1, f"{name}: changed text not found once inside its markers"
            body = body.replace(new, old, 1)
        return body
    if kind == "replace":
        return spec[0]
    return ""


def remove(s):
    for block in reversed(BLOCKS):
        loc = find_block(s, block[0])
        if loc:
            bs, be = inner(s, loc)
            s = s[: loc[0]] + original_of(block, s[bs:be]) + s[loc[1]:]
    return s


def apply_one(s, block):
    name, kind, style, spec, content = block
    if kind in ("subst", "multi"):
        key = spec[0]
        pairs = [(spec[1], spec[2])] if kind == "subst" else spec[1]
        lines = s.split("\n")
        hits = [i for i, l in enumerate(lines) if key in l]
        assert len(hits) == 1, f"{name}: line key found on {len(hits)} lines (expected 1): {key[:90]!r}"
        i = hits[0]
        line = lines[i]
        for old, new in pairs:
            assert line.count(old) == 1, f"{name}: text to replace found {line.count(old)} times on its line: {old[:60]!r}"
            line = line.replace(old, new, 1)
        b, e = markers(name, style, indent_of(lines[i]))
        lines[i] = b + line + "\n" + e.rstrip("\n")
        return "\n".join(lines)
    anchor, allowed = spec
    hits = line_start_hits(s, anchor)
    assert len(hits) in allowed, f"{name}: anchor found at {len(hits)} line starts (expected {allowed}): {anchor[:100]!r}"
    at = hits[0]
    content = content if content.endswith("\n") else content + "\n"
    if kind == "after":
        assert anchor.endswith("\n"), f"{name}: an after-anchor must end a line"
        b, e = markers(name, style, indent_of(content))
        at += len(anchor)
        return s[:at] + b + content + e + s[at:]
    if kind == "before":
        b, e = markers(name, style, indent_of(content))
        return s[:at] + b + content + e + s[at:]
    assert anchor.endswith("\n"), f"{name}: a replace-anchor must be whole lines"
    b, e = markers(name, style, indent_of(anchor))
    return s[:at] + b + content + e + s[at + len(anchor):]


def apply(s):
    for need in NEEDS:
        assert need in s, f"needs {need!r} (the VOW hygiene / listing gate / contract-date add-ons)"
    s = remove(s)
    for block in BLOCKS:
        s = apply_one(s, block)
    return s


def status(s):
    found = [find_block(s, b[0]) is not None for b in BLOCKS]
    return "applied" if all(found) else ("absent" if not any(found) else "partial")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) != 1:
        print(__doc__)
        sys.exit(64)
    path = args[0]
    s = open(path, encoding="utf-8").read()
    if "--check" in flags:
        st = status(s)
        print(f"{TAG} {st}: {path}")
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    out = remove(s) if "--remove" in flags else apply(s)
    if "--remove" not in flags:
        print(f"{TAG}: {len(BLOCKS)} blocks, PLACEHOLDER strings: {placeholder_count()}; PRIVACY_LAST_UPDATED = {PRIVACY_LAST_UPDATED!r} (set at hand-off)")
    if out == s:
        print(f"{TAG} {'remove' if '--remove' in flags else 'apply'}: no change ({status(s)}): {path}")
        return
    open(path, "w", encoding="utf-8").write(out)
    print(f"{TAG} {'removed from' if '--remove' in flags else 'applied to'} {path} ({status(out)})")


if __name__ == "__main__":
    main()
