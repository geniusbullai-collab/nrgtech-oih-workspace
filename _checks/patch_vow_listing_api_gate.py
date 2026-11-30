#!/usr/bin/env python3
"""VOW gate for single-listing lookups (2026-11-29): sold records stay behind the free sign-in.

Why: GET /search/api/listing?mlsId=<id> (handleGetListing) returned simplifyListing() for ANY mlsId with no
session check, and that output carries sales.closePrice / closeDate / contractDate. Verified read-only on live
d145b45b, signed out, no cookies: mlsId 249855138 (5607 Trudeau Avenue, MLS X14141344) -> HTTP 200 with
status "Closed", closePrice 822000, closeDate 2027-03-01, contractDate 2026-11-02. The /search sold filter has been
VOW-gated since 2026-10-29; this lookup and /search/api/listing-photos were not. The /search?mlsId= popup also
drew a Closed record as "For Sale" at its old list price, with Schedule a Showing, Request Information and the
mortgage calculator.

Decision 1 (Roozbeh/Rome, 2026-11-29): the whole Closed record waits behind the free sign-in. A visitor with
neither a VOW session (password inside the 90-day window) nor an admin session gets a sign-in card in the popup that
returns to the same listing. VOW_CLOSED_LISTING_MODE flips this to "facts without price" in one place.

Standalone: applies to the working-tree worker.js on its own, or after _checks/patch_b5b_owner_docs.py; the phase A
script (_checks/patch_admin_redesign_a_cma_links.py) applies on top. Never run it against root worker.js by
accident: the path argument is required.

Usage:
  python3 _checks/patch_vow_listing_api_gate.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_vow_listing_api_gate.py <path/to/worker.js> --remove   take it back out (restores the original bytes)
  python3 _checks/patch_vow_listing_api_gate.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial

Every block sits between "VOW-LISTING-GATE:BEGIN <name>" / "VOW-LISTING-GATE:END <name>" markers. "above"/"below"
blocks are insert-only; "replace" blocks swap one exact anchor (kept in this file, so --remove restores it).

What it changes:
  server  helpers above handleGetListing: VOW_CLOSED_LISTING_MODE, listingIsClosedRecord, vowOwnListing (Narges's own
          sales stay public: NARGES_AGENT_ID match, MY_LISTINGS, or an agent_sold_listings row), vowSoldListingAccess
          (admin session, else VOW session with a fresh password), vowSoldGateInfo, vowGatedListingResponse,
          fetchListingPhotosGated. Session KV reads happen only for a Closed record; KV is never written.
  api-listing   /search/api/listing: an Active record is returned exactly as before; a Closed one is 200 with sold
          fields only for an admin or fresh VOW session, else 401 {error: sign_in_required | password_refresh_required,
          signInUrl, returnTo} (or, in facts mode, 200 with every price/date field removed and soldHidden: true).
          404 not_found / 400 bad_request / 502 upstream_error stay as they were. Closed answers carry
          cache-control: private, no-store and vary: Cookie.
  cookie-decode getCookie: a cookie with a malformed %-escape is treated as absent (was a thrown 502).
  api-upstream  handleGetListing: SimplyRETS 404/400 -> 404 not_found; any other non-OK (429, 5xx) -> 502
                upstream_error, so an outage shows "Try again", not "no longer available".
  api-photos    /search/api/listing-photos: same rule for a Closed record's gallery (401, photos []).
  modal-css / modal-html / modal-open / modal-js   the shared listing popup (LISTING_MODAL_*), uiux spec A7 states:
          loading (skeleton), active (unchanged), sold signed out (sign-in card: Sign in = /vow-access?tab=signin,
          Create = tab=register, both redirect to the same listing), sold signed in (sold header "Sold $X", sub-line
          listed price . sold or closing date . days on market; no For Sale, no Schedule a Showing / Request
          Information / WhatsApp row, no mortgage calculator), password refresh, not in the feed ("no longer
          available", MLS(R) number when the link carries &mls=), upstream error (Try again re-runs the lookup).
          Closing a deep-linked popup drops mlsId from the address bar (history.replaceState).
  deeplink      /search?mlsId=: opens the popup in its loading state once every script has run; before, every non-200
          was swallowed and the visitor saw the bare wizard.
  vow-route / vow-sig / vow-login / vow-context   /vow-access?tab=signin opens on Sign In (default unchanged), and
          a one-line context note shows when the redirect is a listing (/search?mlsId=...).
"""
import json
import sys

TAG = "VOW-LISTING-GATE"

# ---- User-facing strings -------------------------------------------------------------------------------------
# From Content's OIH/Admin-Redesign/copy/2026-11-29-microcopy.md (keys a.gate.*, a.gone.*) where it has them;
# PLACEHOLDER marks the few the copy file does not cover yet. Curly apostrophes on purpose (no quotes to escape).
COPY = {
    "loading": {"title": "Loading this home…"},  # PLACEHOLDER (uiux A7.1)
    "sign_in": {
        "eyebrow": "SOLD LISTING",                                   # a.gate.eyebrow
        "title": "Sign in to see this sale",                         # a.gate.title
        "body": "Sold prices are available to clients with a free account. It takes a minute and it is free.",  # a.gate.body
        "primary": "Sign in",                                        # a.gate.btn_primary
        "secondary": "Create a free account",                        # a.gate.btn_secondary
        "note": "You’ll come right back to this home.",              # a.gate.return_note
        "link": "Search homes for sale",                             # a.gone.btn (uiux A7.2 text link)
    },
    "refresh": {
        "eyebrow": "SOLD LISTING",
        "title": "Refresh your password to see this sale",           # a.gate.expired_title
        "body": "Sold prices need a password set within the last 90 days.",  # a.gate.expired_body
        "primary": "Refresh password",                               # a.gate.expired_btn
        "note": "You’ll come right back to this home.",
        "link": "Search homes for sale",
    },
    "gone": {
        "title": "No longer available in the MLS® feed",             # a.gone.title
        "body": "This listing has left the MLS® feed, so its details can’t be shown here anymore.",  # a.gone.body
        "body_with_id": "MLS® {listingId} has left the feed, so its details can’t be shown here anymore.",  # a.gone.body_with_id
        "primary": "Search homes for sale",                          # a.gone.btn
        "link": "Ask Narges",                                        # uiux A7.6
    },
    "error": {
        "title": "This home couldn’t load right now",                # uiux A7.7 (Content to confirm)
        "body": "Check your connection and try again.",              # PLACEHOLDER
        "primary": "Try again",                                      # t.retry
        "secondary": "Close",                                        # PLACEHOLDER
    },
    "sold": "Sold",
    "leased": "Leased",
    "listed": "Listed {price}",                                      # PLACEHOLDER (uiux A7.4 sub-line)
    "sold_on": "Sold {date}",                                        # PLACEHOLDER
    "closes_on": "Closes {date}",                                    # PLACEHOLDER: closeDate still in the future
    "leased_on": "Leased {date}",                                    # PLACEHOLDER (QA 2026-11-29: leases said "Sold")
    "dom": "{n} days on market",                                     # PLACEHOLDER
    "facts_only_price": "Sold price: sign in to see it",             # a.gate.facts_only_price
    "vow_context": "Sign in to see the sold home you opened. You’ll come right back to it.",  # uiux A8.2 (Content slot)
    "api_reason": "Sold prices are available to clients with a free account.",
    "api_reason_refresh": "Sold prices need a password set within the last 90 days.",
}


def js_copy():
    out = json.dumps(COPY, ensure_ascii=False, separators=(",", ":"))
    # The popup script sits inside a worker.js template literal: no backslashes, backticks or "${".
    assert "\\" not in out and "`" not in out and "${" not in out, "COPY must not need escapes inside a template literal"
    return out


SERVER = r'''// --- VOW gate for single-listing lookups (2026-11-29) ---------------------------------------------
// /search/api/listing and /search/api/listing-photos answered for any mlsId with no session check, so a Closed
// record's sold price and dates were readable signed out (live d145b45b: mlsId 249855138 -> closePrice 822000).
// A Closed record now needs an admin session (admin_session is Path=/, so Narges's admin login counts here) or a
// VOW session whose password is inside the 90-day window, the same rule as the /search sold filter. Active records
// are untouched and cost no extra KV reads. Answers: 200 listing | 401 sign_in_required | 401
// password_refresh_required | 404 not_found | 400 bad_request | 502 upstream_error.
// "sign_in" (decision 1, 2026-11-29): the whole Closed record waits behind the free sign-in.
// "facts_without_price": signed-out visitors get the facts and photos with every price and date removed.
const VOW_CLOSED_LISTING_MODE = "sign_in";
const VOW_SOLD_NO_STORE = { "cache-control": "private, no-store", vary: "Cookie" };
const VOW_SOLD_HIDDEN_FIELDS = ["closePrice", "closeDate", "contractDate", "price", "originalListPrice", "daysOnMarket"];
function listingIsClosedRecord(l) {
  if (!l) return false;
  const st = String(l.statusText || "").toLowerCase();
  return l.status === "Closed" || st === "sold" || st === "leased" || (l.closePrice != null && l.closePrice !== 0) || l.closeDate != null;
}
async function vowSoldListingAccess(request, env) {
  const admin = await getAdminSessionUser(request, env);
  if (admin) return { ok: true, via: "admin" };
  const vowUser = await getVowSessionUser(request, env);
  if (!vowUser) return { ok: false, reason: "sign_in_required" };
  if (vowPasswordStaleForSoldData(vowUser)) return { ok: false, reason: "password_refresh_required" };
  return { ok: true, via: "vow" };
}
function vowSoldGateInfo(reason, mlsId) {
  const returnTo = "/search?mlsId=" + encodeURIComponent(String(mlsId || ""));
  const signInUrl = "/vow-access?" + (reason === "password_refresh_required" ? "expired=1" : "tab=signin") + "&redirect=" + encodeURIComponent(returnTo);
  return { returnTo, signInUrl };
}
async function vowGatedListingResponse(request, env, listing, mlsId) {
  const access = await vowSoldListingAccess(request, env);
  if (access.ok) return jsonResponse({ listing, sold: true }, 200, VOW_SOLD_NO_STORE);
  const gate = vowSoldGateInfo(access.reason, mlsId);
  if (VOW_CLOSED_LISTING_MODE === "facts_without_price") {
    const facts = Object.assign({}, listing, { soldHidden: true, signInUrl: gate.signInUrl });
    for (const k of VOW_SOLD_HIDDEN_FIELDS) facts[k] = null;
    return jsonResponse({ listing: facts, sold: true, gate: access.reason }, 200, VOW_SOLD_NO_STORE);
  }
  const reason = access.reason === "password_refresh_required" ? __VOW_REASON_REFRESH__ : __VOW_REASON__;
  return jsonResponse({ error: access.reason, sold: true, signInUrl: gate.signInUrl, returnTo: gate.returnTo, reason }, 401, VOW_SOLD_NO_STORE);
}
// Narges's own sales stay public, as on /listings (Rome, 2026-11-29, until Roozbeh decides): a Closed record is hers
// when the feed's listing agent is NARGES_AGENT_ID (empty today, so this never matches yet), when it is one of
// MY_LISTINGS (curated, by numeric mlsId or MLS number), or when it is a row of agent_sold_listings (the sales she
// adds in the admin, by mls_id or MLS number). Server-side only; nothing from the request decides it. One D1 read.
async function vowOwnListing(env, listing) {
  if (!listing) return false;
  const mlsId = String(listing.mlsId == null ? "" : listing.mlsId);
  const mlsNo = String(listing.id || "").toUpperCase();
  if (NARGES_AGENT_ID && listing.agentId != null && String(listing.agentId) === String(NARGES_AGENT_ID)) return true;
  if (MY_LISTINGS.some((m) => (mlsId && String(m.mlsId) === mlsId) || (mlsNo && String(m.listingId || "").toUpperCase() === mlsNo))) return true;
  if (!env.OIH_DB || (!mlsId && !mlsNo)) return false;
  try {
    const row = await env.OIH_DB.prepare("SELECT id FROM agent_sold_listings WHERE (mls_id = ? AND mls_id <> '') OR (upper(mls) = ? AND mls <> '') LIMIT 1").bind(mlsId || "-", mlsNo || "-").first();
    return !!row;
  } catch (err) {
    return false;
  }
}
// Same SimplyRETS call as fetchListingPhotos; null = a Closed record this visitor may not see.
async function fetchListingPhotosGated(request, env, mlsId) {
  const auth = "Basic " + btoa(`${env.SIMPLYRETS_API_KEY}:${env.SIMPLYRETS_API_SECRET}`);
  const res = await fetch(`https://api.simplyrets.com/properties/${encodeURIComponent(mlsId)}?include=compliance`, { headers: { Authorization: auth } });
  if (!res.ok) throw new Error(`SimplyRETS ${res.status}`);
  const data = await res.json();
  const rec = simplifyListingFields(data || {});
  if (VOW_CLOSED_LISTING_MODE === "sign_in" && listingIsClosedRecord(rec) && !(await vowOwnListing(env, rec))) {
    const access = await vowSoldListingAccess(request, env);
    if (!access.ok) return null;
  }
  return (data && data.photos) || [];
}
'''.replace("__VOW_REASON_REFRESH__", json.dumps(COPY["api_reason_refresh"], ensure_ascii=False)).replace("__VOW_REASON__", json.dumps(COPY["api_reason"], ensure_ascii=False))

API_LISTING_OLD = "    return jsonResponse({ listing: simplifyListing(data) });\n"
API_LISTING_NEW = '''    const listing = simplifyListing(data);
    if (!listingIsClosedRecord(listing) || (await vowOwnListing(env, listing))) return jsonResponse({ listing });
    return await vowGatedListingResponse(request, env, listing, mlsId);
'''

API_UPSTREAM_OLD = '    if (!res.ok) return jsonResponse({ error: "not_found" }, 404);\n'
# QA 2026-11-29: an outage (429, 5xx) used to read as "not_found" and the popup showed "no longer available".
API_UPSTREAM_NEW = '''    if (res.status === 404 || res.status === 400) return jsonResponse({ error: "not_found" }, 404);
    if (!res.ok) return jsonResponse({ error: "upstream_error" }, 502);
'''

# QA 2026-11-29: a malformed %-escape in any cookie made decodeURIComponent throw, so a Closed record answered 502
# instead of 401. A cookie that cannot be decoded is treated as absent.
COOKIE_OLD = "  return match ? decodeURIComponent(match[1]) : null;\n"
COOKIE_NEW = '''  if (!match) return null;
  try { return decodeURIComponent(match[1]); } catch (err) { return null; }
'''

API_PHOTOS_OLD = "    const photos = await fetchListingPhotos(env, mlsId);\n"
API_PHOTOS_NEW = '''    const photos = await fetchListingPhotosGated(request, env, mlsId);
    if (photos === null) return jsonResponse({ error: "sign_in_required", photos: [] }, 401, VOW_SOLD_NO_STORE);
'''

MODAL_CSS = '''  .lm-panel.lm-gate-only .lm-gallery-main, .lm-panel.lm-gate-only .lm-thumbs, .lm-panel.lm-gate-only .lm-body > *:not(.lm-sold-gate) { display: none !important; }
  .lm-panel.lm-gate-only .lm-body { padding-top: 64px; }
  .lm-panel.lm-gate-only .lm-sold-gate { border: none; background: transparent; padding: 0; margin: 0; }
  .lm-sold-gate { border: 1px solid #e5e5ea; background: #f5f5f7; border-radius: 18px; padding: 22px 20px; margin: 16px 0 4px 0; }
  .lm-sold-gate[hidden] { display: none; }
  .lm-gate-eyebrow { font-size: 12px; font-weight: 600; letter-spacing: 0.08em; color: #6e6e73; margin: 0 0 8px 0; }
  .lm-sold-gate h3 { margin: 0 0 8px 0; font-size: 22px; font-weight: 600; color: #1d1d1f; letter-spacing: -0.01em; outline: none; }
  .lm-sold-gate p { margin: 0 0 18px 0; font-size: 15px; line-height: 1.55; color: #6e6e73; }
  .lm-sold-gate .lm-gate-note { margin: 14px 0 0 0; font-size: 13px; }
  .lm-sold-gate-actions { display: flex; flex-wrap: wrap; gap: 10px; }
  .lm-sold-gate-actions a, .lm-sold-gate-actions button { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 22px; border-radius: 980px; font: inherit; font-size: 15px; font-weight: 500; text-decoration: none; cursor: pointer; box-sizing: border-box; }
  .lm-sold-gate-primary { background: #1d1d1f; color: #ffffff; border: 1px solid #1d1d1f; }
  .lm-sold-gate-secondary { background: #ffffff; color: #1d1d1f; border: 1px solid #d2d2d7; }
  .lm-sold-gate .lm-gate-text { display: inline-flex; align-items: center; min-height: 44px; margin-top: 6px; padding: 0; border: none; background: none; font: inherit; font-size: 15px; color: #1d1d1f; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  .lm-gate-icon { width: 44px; height: 44px; color: #6e6e73; margin: 0 0 12px 0; display: block; }
  .lm-skel { height: 14px; border-radius: 7px; background: #f0f0f2; margin: 0 0 12px 0; width: 70%; }
  .lm-skel-photo { height: 180px; border-radius: 14px; width: 100%; margin-bottom: 20px; }
  .lm-skel-short { width: 42%; }
  .lm-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .lm-sold-line { font-size: 15px; color: #6e6e73; margin: 6px 0 0 0; }
  .lm-sold-line[hidden] { display: none; }
'''

MODAL_HTML = '''        <div class="lm-sold-line" id="lm-sold-line" hidden></div>
        <div class="lm-sold-gate" id="lm-sold-gate" role="region" aria-live="polite" aria-labelledby="lm-sold-gate-title" hidden></div>
'''

MODAL_OPEN = '''    lmApplySoldState(current);
'''

MODAL_JS = '''  // Listing popup states (VOW gate, 2026-11-29; uiux spec A7): loading, active, sold signed out (sign-in card),
  // sold signed in (sold header, sold price and date; no For Sale, showing, inquiry or mortgage calculator),
  // password refresh, not in the feed, upstream error with Try again. __openListingByMlsId(mlsId, mls) is the
  // /search?mlsId= deep link; __openListingGate(kind, info) opens the popup as one card.
  var LM_GATE_COPY = __COPY__;
  var lmPanel = overlay.querySelector('.lm-panel');
  var lmDeepLinked = false;
  var lmLast = { mlsId: '', mls: '' };
  var lmSeq = 0;
  function lmIsClosed(l) {
    if (!l) return false;
    var st = String(l.statusText || '').toLowerCase();
    return l.status === 'Closed' || st === 'sold' || st === 'leased' || !!l.soldHidden || (l.closePrice != null && l.closePrice !== 0) || l.closeDate != null;
  }
  function lmSoldWord(l) {
    var st = String(l.statusText || '').toLowerCase();
    return (st === 'leased' || l.listingType === 'RNT' || l.listingType === 'CLE') ? LM_GATE_COPY.leased : LM_GATE_COPY.sold;
  }
  function lmDay(d) {
    var dt = new Date(d);
    if (!d || isNaN(dt.getTime())) return '';
    // Feed dates are calendar dates at 00:00Z; read them in UTC or Ottawa shows the day before.
    return dt.toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  }
  function lmLocal(u) { return (typeof u === 'string' && u.charAt(0) === '/' && u.charAt(1) !== '/') ? u : ''; }
  function lmReturnPath(l) {
    if (l && l.mlsId) return '/search?mlsId=' + encodeURIComponent(l.mlsId);
    if (lmLast.mlsId) return '/search?mlsId=' + encodeURIComponent(lmLast.mlsId);
    return window.location.pathname + window.location.search;
  }
  function lmSignInUrl(kind, info) {
    var u = lmLocal(info && info.signInUrl);
    if (!u) u = '/vow-access?' + (kind === 'refresh' ? 'expired=1' : 'tab=signin') + '&redirect=' + encodeURIComponent(lmReturnPath(info && info.listing));
    return u;
  }
  function lmCardHtml(kind, info) {
    var c = LM_GATE_COPY[kind] || LM_GATE_COPY.error;
    if (kind === 'loading') {
      return '<div class="lm-skel lm-skel-photo"></div><div class="lm-skel"></div><div class="lm-skel lm-skel-short"></div><div class="lm-skel lm-skel-short"></div><p class="lm-sr" id="lm-sold-gate-title">' + escHtml(c.title) + '</p>';
    }
    var h = '';
    if (kind === 'gone') h += '<svg class="lm-gate-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M8 22 L24 9 L40 22"/><path d="M12 19 V39 H36 V19"/><path d="M21 39 V29 H27 V39"/></svg>';
    if (c.eyebrow) h += '<div class="lm-gate-eyebrow">' + escHtml(c.eyebrow) + '</div>';
    h += '<h3 id="lm-sold-gate-title" tabindex="-1">' + escHtml(c.title) + '</h3>';
    var body = c.body;
    if (kind === 'gone' && info && info.mls) body = c.body_with_id.split('{listingId}').join(info.mls);
    h += '<p>' + escHtml(body) + '</p><div class="lm-sold-gate-actions">';
    if (kind === 'sign_in') {
      var signIn = lmSignInUrl('sign_in', info);
      h += '<a class="lm-sold-gate-primary" id="lm-sold-gate-primary" href="' + escHtml(signIn) + '">' + escHtml(c.primary) + '</a>';
      h += '<a class="lm-sold-gate-secondary" id="lm-sold-gate-secondary" href="' + escHtml(signIn.split('tab=signin').join('tab=register')) + '">' + escHtml(c.secondary) + '</a>';
    } else if (kind === 'refresh') {
      h += '<a class="lm-sold-gate-primary" id="lm-sold-gate-primary" href="' + escHtml(lmSignInUrl('refresh', info)) + '">' + escHtml(c.primary) + '</a>';
    } else if (kind === 'gone') {
      h += '<a class="lm-sold-gate-primary" id="lm-sold-gate-primary" href="/search" data-lm-act="close">' + escHtml(c.primary) + '</a>';
    } else {
      h += '<button class="lm-sold-gate-primary" id="lm-sold-gate-primary" type="button" data-lm-act="retry">' + escHtml(c.primary) + '</button>';
      h += '<button class="lm-sold-gate-secondary" id="lm-sold-gate-secondary" type="button" data-lm-act="close">' + escHtml(c.secondary) + '</button>';
    }
    h += '</div>';
    if (c.note) h += '<p class="lm-gate-note">' + escHtml(c.note) + '</p>';
    if (kind === 'sign_in' || kind === 'refresh') h += '<button class="lm-gate-text" id="lm-sold-gate-link" type="button" data-lm-act="close">' + escHtml(c.link) + '</button>';
    if (kind === 'gone') h += '<a class="lm-gate-text" id="lm-sold-gate-link" href="/contact">' + escHtml(c.link) + '</a>';
    return h;
  }
  function lmShowGate(kind, info) {
    var box = document.getElementById('lm-sold-gate');
    if (!box) return;
    box.innerHTML = lmCardHtml(kind, info || {});
    box.setAttribute('data-state', kind);
    box.setAttribute('aria-busy', kind === 'loading' ? 'true' : 'false');
    box.hidden = false;
    var t = document.getElementById('lm-sold-gate-title');
    if (t && kind !== 'loading' && t.focus) { try { t.focus({ preventScroll: true }); } catch (e) { /* older browsers */ } }
  }
  function lmHideGate() {
    var box = document.getElementById('lm-sold-gate');
    if (box) { box.hidden = true; box.innerHTML = ''; box.setAttribute('data-state', ''); }
  }
  function lmApplySoldState(l) {
    if (lmPanel) lmPanel.classList.remove('lm-gate-only');
    var cta = overlay.querySelector('.lm-cta-row');
    var line = document.getElementById('lm-sold-line');
    if (line) { line.hidden = true; line.textContent = ''; }
    if (!lmIsClosed(l)) {
      if (cta) cta.style.display = '';
      lmHideGate();
      return;
    }
    if (cta) cta.style.display = 'none';
    var mortgage = document.getElementById('lm-mortgage-section');
    var formSection = document.getElementById('lm-form-section');
    if (mortgage) mortgage.style.display = 'none';
    if (formSection) formSection.style.display = 'none';
    var word = lmSoldWord(l);
    var per = (l.listingType === 'RNT' || l.listingType === 'CLE') ? '/mo' : '';
    document.getElementById('lm-status').textContent = word;
    if (l.closePrice != null && l.closePrice > 0) {
      document.getElementById('lm-price').textContent = word + ' ' + fmtMoney(l.closePrice) + per;
      var bits = [];
      var listed = l.originalListPrice || l.price;
      if (listed && listed !== l.closePrice) bits.push(LM_GATE_COPY.listed.split('{price}').join(fmtMoney(listed) + per));
      var d = l.closeDate || l.contractDate;
      var day = lmDay(d);
      if (day) bits.push((word === LM_GATE_COPY.leased ? LM_GATE_COPY.leased_on : new Date(d).getTime() > Date.now() ? LM_GATE_COPY.closes_on : LM_GATE_COPY.sold_on).split('{date}').join(day));
      if (l.daysOnMarket) bits.push(LM_GATE_COPY.dom.split('{n}').join(String(l.daysOnMarket)));
      if (line && bits.length) { line.textContent = bits.join(' · '); line.hidden = false; }
      lmHideGate();
    } else {
      document.getElementById('lm-price').textContent = l.soldHidden ? LM_GATE_COPY.facts_only_price : word;
      lmShowGate('sign_in', { signInUrl: l.signInUrl, listing: l });
    }
  }
  function openListingGate(kind, info) {
    current = {};
    if (lmPanel) lmPanel.classList.add('lm-gate-only');
    lmShowGate(kind, info || {});
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
  function lmForgetDeepLink() {
    if (!lmDeepLinked) return;
    lmDeepLinked = false;
    lmSeq++;
    try {
      var qs = new URLSearchParams(window.location.search);
      qs.delete('mlsId');
      qs.delete('mls');
      var rest = qs.toString();
      if (window.history && window.history.replaceState) window.history.replaceState(null, '', window.location.pathname + (rest ? '?' + rest : '') + (window.location.hash || ''));
    } catch (e) { /* the page still works with the id in the address */ }
  }
  function lmClose() { closeModal(); lmForgetDeepLink(); }
  function openListingByMlsId(mlsId, mls) {
    var id = String(mlsId || '');
    var shown = String(mls || '');
    if (shown.length > 20 || !/^[A-Za-z0-9]*$/.test(shown)) shown = '';
    lmDeepLinked = true;
    lmLast = { mlsId: id, mls: shown };
    var seq = ++lmSeq;
    openListingGate('loading', {});
    fetch('/search/api/listing?mlsId=' + encodeURIComponent(id), { credentials: 'same-origin' })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (data) { return { status: r.status, data: data || {} }; });
      })
      .then(function (res) {
        if (seq !== lmSeq || !overlay.classList.contains('active')) return;
        if (res.status === 200 && res.data.listing) { openModal(res.data.listing); return; }
        if (res.status === 401) openListingGate(res.data.error === 'password_refresh_required' ? 'refresh' : 'sign_in', res.data);
        else if (res.status === 404 || res.status === 400) openListingGate('gone', { mls: shown });
        else openListingGate('error', {});
      })
      .catch(function () { if (seq === lmSeq && overlay.classList.contains('active')) openListingGate('error', {}); });
  }
  (function () {
    var box = document.getElementById('lm-sold-gate');
    if (box) box.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-lm-act]') : null;
      if (!t) return;
      var act = t.getAttribute('data-lm-act');
      if (act === 'close') { e.preventDefault(); lmClose(); }
      else if (act === 'retry') { e.preventDefault(); openListingByMlsId(lmLast.mlsId, lmLast.mls); }
    });
    var x = document.getElementById('lm-close');
    if (x) x.addEventListener('click', lmForgetDeepLink);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) lmForgetDeepLink(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') lmForgetDeepLink(); });
  })();
  window.__openListingGate = openListingGate;
  window.__openListingByMlsId = openListingByMlsId;
'''

DEEPLINK_OLD = '''    fetch('/search/api/listing?mlsId=' + encodeURIComponent(deepLinkMlsId))
      .then(function (r) { if (!r.ok) throw new Error('not found'); return r.json(); })
      .then(function (data) { if (data.listing && window.__openListingModal) window.__openListingModal(data.listing); })
      .catch(function () {});
'''
DEEPLINK_NEW = '''    // The popup script loads later on this page, so open once every script has run; the popup shows a state
    // for every answer (loading, listing, sign-in, refresh, gone, error), never the bare wizard.
    var deepLinkMls = new URLSearchParams(window.location.search).get('mls') || '';
    var openDeepLink = function () { if (window.__openListingByMlsId) window.__openListingByMlsId(deepLinkMlsId, deepLinkMls); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', openDeepLink);
    else openDeepLink();
'''

# /vow-access?tab=signin opens on Sign In (uiux A8.2); default stays Create account. A context line shows only when
# the visitor is on the way back to a listing (/search?mlsId=...).
VOW_ROUTE_OLD = '      return new Response(renderVowAccessPage(chrome, { redirect: url.searchParams.get("redirect"), expired: url.searchParams.get("expired"), forgot: url.searchParams.get("forgot") }), { headers: { "content-type": "text/html; charset=utf-8" } });\n'
VOW_ROUTE_NEW = '      return new Response(renderVowAccessPage(chrome, { redirect: url.searchParams.get("redirect"), expired: url.searchParams.get("expired"), forgot: url.searchParams.get("forgot"), tab: url.searchParams.get("tab") }), { headers: { "content-type": "text/html; charset=utf-8" } });\n'
VOW_SIG_OLD = "function renderVowAccessPage(chrome, { redirect, expired, forgot } = {}) {\n"
VOW_SIG_NEW = "function renderVowAccessPage(chrome, { redirect, expired, forgot, tab } = {}) {\n"
VOW_LOGIN_OLD = "  const loginFirst = expiredHint || forgotOpen;\n"
VOW_LOGIN_NEW = '''  const loginFirst = expiredHint || forgotOpen || tab === "signin";
  const listingContext = redirectSafe.indexOf("/search?mlsId=") === 0;
'''
VOW_CONTEXT_ANCHOR = '  <div class="tabs">\n    <button class="tab-btn${loginFirst ? "" : " active"}" type="button" data-tab="register">Create Free Account</button>\n'
VOW_CONTEXT = '''  ${listingContext ? `<p class="vow-listing-context" style="margin:-20px 0 22px 0;padding:12px 16px;border-radius:14px;background:#f5f5f7;color:#1d1d1f;font-size:15px;line-height:1.5;">${escapeHtml(__VOW_CONTEXT__)}</p>` : ""}
'''.replace("__VOW_CONTEXT__", json.dumps(COPY["vow_context"], ensure_ascii=False))

# The popup script sits inside a template literal, so the middle dot is the literal character, never an escape.
MODAL_JS = MODAL_JS.replace("__COPY__", js_copy())

# (name, kind, style, anchor, content). above: insert above the anchor (which starts a line); below: insert below
# it (it ends a line); replace: swap the anchor (whole lines) for content. Anchors must occur exactly once.
BLOCKS = [
    ("server", "above", "js", "// Single-listing lookup (2026-08-18) — backs the \"View Listing\" deep link from the admin Inbox\n", SERVER),
    ("cookie-decode", "replace", "js", COOKIE_OLD, COOKIE_NEW),
    ("api-upstream", "replace", "js", API_UPSTREAM_OLD, API_UPSTREAM_NEW),
    ("api-listing", "replace", "js", API_LISTING_OLD, API_LISTING_NEW),
    ("api-photos", "replace", "js", API_PHOTOS_OLD, API_PHOTOS_NEW),
    ("modal-css", "below", "css", "  .lm-overlay.active { display: flex; }\n", MODAL_CSS),
    ("modal-html", "above", "html", '        <div class="lm-stats" id="lm-stats"></div>\n', MODAL_HTML),
    ("modal-open", "above", "js", "    overlay.classList.add('active');\n    document.body.style.overflow = 'hidden';\n  }\n\n  function closeModal() {\n", MODAL_OPEN),
    ("modal-js", "above", "js", "  window.__openListingModal = openModal;\n", MODAL_JS),
    ("deeplink", "replace", "js", DEEPLINK_OLD, DEEPLINK_NEW),
    ("vow-route", "replace", "js", VOW_ROUTE_OLD, VOW_ROUTE_NEW),
    ("vow-sig", "replace", "js", VOW_SIG_OLD, VOW_SIG_NEW),
    ("vow-login", "replace", "js", VOW_LOGIN_OLD, VOW_LOGIN_NEW),
    ("vow-context", "above", "html", VOW_CONTEXT_ANCHOR, VOW_CONTEXT),
]


def markers(name, style, indent):
    if style == "html":
        return f"{indent}<!-- {TAG}:BEGIN {name} -->\n", f"{indent}<!-- {TAG}:END {name} -->\n"
    if style == "css":
        return f"{indent}/* {TAG}:BEGIN {name} */\n", f"{indent}/* {TAG}:END {name} */\n"
    return f"{indent}// {TAG}:BEGIN {name}\n", f"{indent}// {TAG}:END {name}\n"


def find_block(s, name):
    for pre in ("// ", "<!-- ", "/* "):
        b = s.find(f"{pre}{TAG}:BEGIN {name}")
        if b != -1:
            e = s.find(f"{pre}{TAG}:END {name}", b)
            assert e != -1, f"{name}: BEGIN without END"
            return s.rfind("\n", 0, b) + 1, s.find("\n", e) + 1
    return None


def indent_of(line):
    return line[: len(line) - len(line.lstrip())]


def apply(s):
    for name, kind, style, anchor, content in BLOCKS:
        content = content if content.endswith("\n") else content + "\n"
        loc = find_block(s, name)
        if loc:
            start, end = loc
            first = s[start:s.find("\n", start) + 1]
            b, e = markers(name, style, indent_of(first))
            s = s[:start] + b + content + e + s[end:]
            continue
        n = s.count(anchor)
        assert n == 1, f"{name}: anchor found {n} times (expected 1): {anchor[:100]!r}"
        at = s.index(anchor)
        assert s.rfind("\n", 0, at) + 1 == at, f"{name}: anchor does not start a line"
        if kind == "below":
            assert anchor.endswith("\n"), f"{name}: a below-anchor must end a line"
            last = anchor.rstrip("\n").split("\n")[-1]
            b, e = markers(name, style, indent_of(last))
            at += len(anchor)
            s = s[:at] + b + content + e + s[at:]
        elif kind == "above":
            b, e = markers(name, style, indent_of(anchor))
            s = s[:at] + b + content + e + s[at:]
        else:
            assert anchor.endswith("\n"), f"{name}: a replace-anchor must be whole lines"
            b, e = markers(name, style, indent_of(anchor))
            s = s[:at] + b + content + e + s[at + len(anchor):]
    return s


def remove(s):
    for name, kind, _, anchor, _ in BLOCKS:
        loc = find_block(s, name)
        if loc:
            s = s[: loc[0]] + (anchor if kind == "replace" else "") + s[loc[1]:]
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
    if out == s:
        print(f"{TAG} {'remove' if '--remove' in flags else 'apply'}: no change ({status(s)}): {path}")
        return
    open(path, "w", encoding="utf-8").write(out)
    print(f"{TAG} {'removed from' if '--remove' in flags else 'applied to'} {path} ({status(out)})")


if __name__ == "__main__":
    main()
