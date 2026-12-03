#!/usr/bin/env python3
"""VOW Q1 "any email counts" (Roozbeh, 2026-11-30), with the safeguards he approved the same day.

Background: QA OIH/Admin-Redesign/qa/2026-11-30-vow-q1-inbound-signoff.md (verdict "fix first": F1 portal + email
history to anyone who signs up with a mailed address, F2 the owner's click no longer locks the intruder out, F3/F4 any
stored row counts). This add-on turns Q1 on and closes F1, F2 and the F3/F4 row rules.

Build order: any build carrying _checks/patch_vow_hygiene.py (c5d2ce03, Q1 off): step3 1859c544, or live 0ba0115d
(step3 + /fa cb67d012), with or without _checks/patch_vow_terms_privacy.py; every order gives the same bytes. The path
argument is required. A build made by an earlier version of this script is refused (its hunks differ): start again
from the build without Q1.

Usage:
  python3 _checks/patch_vow_q1_inbound.py <path/to/worker.js>            apply (idempotent; every run starts from the original)
  python3 _checks/patch_vow_q1_inbound.py <path/to/worker.js> --remove   take it back out (byte-exact original)
  python3 _checks/patch_vow_q1_inbound.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial/changed
  A refused apply/remove (missing or duplicate anchor, edited hunk, no hygiene) changes nothing and exits 3.

What it does:
  1. VOW_INBOUND_EMAIL_PROVES_ADDRESS = true. An email the client sent to Narges's mailbox confirms the address for
     sold data (sold search, listing popup + photos, HAI sold tool, home history) and the Home Evaluation reveal.
  2. Only real Inbox mail counts: mailbox_messages rows with direction = 'inbound' AND folder = 'inbox' (the value
     the Graph sync stores, MSGRAPH_FOLDERS id) AND matched = 1 (matched to an inquiry/contact, by the sync or by
     Narges in the admin; -1 = dismissed and 0 = unmatched do not count). Exact, case-insensitive address as before.
  3. Portal vs sold proof, stored in the same D1 app_state row `vow:verified:<email>`:
       {at, via: "inbound_email", portal: false}       email to Narges only: sold data yes, client portal no
       {at, via: "link" | "home_eval_link" | "password_reset", portal: true}   portal too
       upgrade: {at, via: <link|home_eval_link|password_reset>, portal: true, firstVia: "inbound_email", firstAt}
     vowRecordOpensPortal(rec) = rec exists AND via != "inbound_email" AND portal != false. Records written before
     this add-on ({at, via} with via link/home_eval_link/password_reset/unknown) open the portal exactly as today.
  4. /api/client/dashboard answers an inbound-only account exactly like an unconfirmed one ({name, emailVerified:false,
     maskedEmail} plus soldUnlocked:true so the page can word the banner). /api/vow/session adds portalVerified; the
     verify widget mounted with portal:true waits for portalVerified (no reload loop), and /api/vow/verify/send sends
     a real link to an inbound-only account instead of answering "already".
  5. The owner's click locks everyone else out: for an inbound-only address a valid generic link (handleVowVerify) or
     Home Evaluation confirm runs the full vowConfirmAddress path (sessionsValidAfter; another browser ->
     passwordResetRequired + set-password), then the record is upgraded (vowMarkVerified) and the portal opens.
     An emailed password reset upgrades it the same way.
  6. Anyone already confirmed by a link or a reset: no change.
  7. The rest of the portal sits behind the same rule (QA follow-up 2026-11-30): /api/client/favourites and
     /api/client/saved-searches answer a locked account (unconfirmed, or confirmed only by an email to Narges) with
     the empty shape plus portalLocked:true on GET ({signedIn:true, favourites:[], mls:[]} / {ok:true, searches:[]})
     and 403 {error:"portal_locked", portalLocked, maskedEmail, sendUrl} on POST/DELETE (nothing written, nothing of
     the address's owner echoed back). The locked portal page no longer calls loadRecurringSearches(), shows the
     locked note in the searches list and hides the request form; the site-wide heart script says so instead of
     saving. Every /api/client/* route: dashboard, favourites, saved-searches (the only three) now checks the portal.

Interaction with _checks/patch_vow_hygiene.py: the hunks listed in INSIDE sit INSIDE a VOW-HYGIENE block (server,
session, portal-early, he-confirm, portal-banner, client-consts; none of them is a "subst" block, so the hygiene
script's --remove still works on a Q1 build). Re-running patch_vow_hygiene.py rebuilds those blocks from its own source
and silently drops them (back to Q1 off). The other hunks (stamp, the two client routes, the heart script) sit outside
the hygiene blocks and survive, so --check then reports "partial" (exit 2) with a hint: re-run this script after the
hygiene script. Note that in that state the client routes would still call vowPortalVerified, which the hygiene re-run
removed, so the build would not run: --check exit 2 is a hard stop.
"""
import json
import sys

TAG = "VOW-Q1"

# ---- strings: Content, OIH/Admin-Redesign/copy/2026-11-30-vow-q1-portal-microcopy.md (v.* keys in the comments) -------
COPY = {
    "portal_so_title": "Confirm your email to open your reports",  # v.portal.so.title
    "portal_so_body": "Sold prices are already unlocked. To keep your reports and messages private, we’ll send a link to {maskedEmail}. Open it to unlock them.",  # v.portal.so.body
    "inbox_body_portal": "We sent a link to {maskedEmail}. Open it on any device to unlock your reports and messages. It works once, within 48 hours.",  # v.inbox.body_portal
    "inbox_done_portal": "Email confirmed. Your reports are open.",  # v.inbox.done_portal
    "log_sold_only": "Sold prices unlocked, because this client has emailed Narges from this address. Their Client Portal opens after they tap the confirmation link.",  # v.log.sold_only
    "log_portal_open_link": "Client Portal opened. The client confirmed this address with the confirmation link.",  # v.log.portal_open.link
    "log_portal_open_home_eval_link": "Client Portal opened. The client confirmed this address with the Home Evaluation link.",  # v.log.portal_open.home_eval_link
    "log_portal_open_password_reset": "Client Portal opened. The client confirmed this address by resetting their password from an emailed link.",  # v.log.portal_open.password_reset
    "change_err_sold_only": "This address can’t be changed here. If it isn’t your email, please contact Narges.",  # v.change.err_sold_only
    "mail_subject_portal": "Confirm your email to open your reports",  # v.mail.subject_portal
    "mail_preheader_portal": "Confirm once and your reports on ottawaidealhomes.ca are ready.",  # v.mail.preheader_portal
    "mail_body_portal": "Tap the button below to confirm this is your email address. Your reports and messages on ottawaidealhomes.ca open as soon as you do.",  # v.mail.body_portal
    "mail_ignore_portal": "Didn’t create an account? Please tap the button anyway. It signs out anyone else using this address and lets you choose your own password.",  # QA 2026-11-30 F3 (lead wording)
    "verify_confirm_lead_portal": "One more tap to confirm your email and open your reports.",  # v.verify.confirm_lead_portal
    "verify_ok_body_portal": "You’re signed in and your reports are open. Taking you back…",  # v.verify.ok_body_portal
    # Not in Content's doc (the heart on a listing card, signed in but the portal locked): Tech wording, for Content.
    "fav_locked_toast": "Confirm your email to save homes. <a href=\"/client-portal\">Open your portal</a> to get the link.",
}
INLINE_JSON_KEYS = ("change_err_sold_only", "verify_confirm_lead_portal", "verify_ok_body_portal")  # land inside JS string lines
PLACEHOLDER_KEYS = [k for k, v in COPY.items() if v.startswith("PLACEHOLDER ")]
for _k, _v in COPY.items():
    # Every string is also written into single-quoted page-script literals and JSON-string lines.
    assert _k not in INLINE_JSON_KEYS or '"' not in _v, _k
    assert "'" not in _v and "\\" not in _v and "`" not in _v and "${" not in _v, _k


def jq(key):
    """A page-script literal: single quotes, the PLACEHOLDER tag dropped (it is counted and reported instead)."""
    return "'" + COPY[key].replace("PLACEHOLDER ", "", 1) + "'"


def server_copy():
    return "const VOW_Q1_COPY = " + json.dumps({k: v.replace("PLACEHOLDER ", "", 1) for k, v in COPY.items() if k.startswith(("log_", "mail_"))}, ensure_ascii=False) + ";\n"

NEEDS = "VOW-HYGIENE:BEGIN server"

# ---- hunks --------------------------------------------------------------------------------------------------------
# (name, kind, style, anchor, content)
#   kind "replace": anchor (exact text, found exactly once) becomes BEGIN + content + END; --remove puts anchor back.
#   kind "before":  BEGIN + content + END is inserted right before the anchor (found exactly once); anchor untouched.
#   style "line":   anchor/content are whole lines; markers are "// VOW-Q1:BEGIN name" lines with the anchor's indent.
#   style "inline": markers are "/* VOW-Q1:BEGIN name */" with no newline (used inside the client-module JSON string).

STAMP = """// VOW Q1 "any email counts" (2026-11-30) is applied by _checks/patch_vow_q1_inbound.py inside the VOW-HYGIENE
// blocks below. Re-running _checks/patch_vow_hygiene.py rebuilds those blocks and drops Q1; re-run the Q1 script after.
"""

SWITCH_OLD = """// Q1 (Roozbeh): does an email the client sent to Narges's mailbox prove the address? false until he answers.
const VOW_INBOUND_EMAIL_PROVES_ADDRESS = false;
"""
SWITCH_NEW = """// Q1 (Roozbeh, 2026-11-30): yes, "any email counts". An email the client sent to Narges's Inbox (matched to an inquiry)
// confirms the address for sold data and the Home Evaluation estimate. It never opens the client portal: that needs
// the emailed link, the Home Evaluation link or an emailed reset (vowRecordOpensPortal). QA 2026-11-30 F1-F4.
const VOW_INBOUND_EMAIL_PROVES_ADDRESS = true;
"""

QUERY_OLD = """      const mail = await env.OIH_DB.prepare("SELECT id FROM mailbox_messages WHERE direction = 'inbound' AND lower(counterpart_email) = ? LIMIT 1").bind(e).first();
"""
QUERY_NEW = """      // Only real Inbox mail counts (QA F3/F4): the Inbox folder as the Graph sync stores it, matched to an inquiry.
      const mail = await env.OIH_DB.prepare("SELECT id FROM mailbox_messages WHERE direction = 'inbound' AND folder = 'inbox' AND matched = 1 AND lower(counterpart_email) = ? LIMIT 1").bind(e).first();
"""

HELPERS_HEAD = """// VOW Q1: which proofs open the client portal. An email to Narges ({via:"inbound_email", portal:false}) unlocks sold
// data only; a link, a Home Evaluation link or an emailed reset (portal:true, or any record made before Q1) opens it.
function vowRecordOpensPortal(rec) {
  return !!rec && rec.via !== "inbound_email" && rec.portal !== false;
}
async function vowVerifiedRecordSafe(env, email) {
  try { return await vowVerifiedRecord(env, email); } catch (err) { return null; }
}
async function vowPortalVerified(env, email) {
  return vowRecordOpensPortal(await vowVerifiedRecordSafe(env, email));
}
// A client-portal write (favourite, recurring search) from a locked account: nothing is written or echoed back.
function vowPortalLockedResponse(vowUser) {
  return jsonResponse({ error: "portal_locked", portalLocked: true, maskedEmail: vowMaskEmail(vowUser.email), sendUrl: "/api/vow/verify/send" }, 403, { "cache-control": "no-store" });
}
// Content 2026-11-30 (OIH/Admin-Redesign/copy/2026-11-30-vow-q1-portal-microcopy.md): activity lines and the sold-only email.
"""
HELPERS = HELPERS_HEAD + server_copy()

MARK_OLD = """  if (await appStateGet(env, "vow:verified:" + e)) return true;
  const ok = await appStateSet(env, "vow:verified:" + e, JSON.stringify({ at: Date.now(), via }));
  if (ok) {
    try { await logInquiryActivity(env, { email: e, type: "vow_email_verified", detail: "Email confirmed for sold-price access " + (VOW_VERIFIED_VIA_TEXT[via] || "(" + via + ")") + ".", actor: "Website" }); } catch (err) { /* best-effort */ }
  }
"""
MARK_NEW = """  // VOW Q1: a sold-only record (an email to Narges) is upgraded by a link, a Home Evaluation link or an emailed reset;
  // every other existing record stays as it is.
  const vowQ1Cur = await appStateGet(env, "vow:verified:" + e);
  let vowQ1Prev = null;
  if (vowQ1Cur) {
    try { vowQ1Prev = JSON.parse(vowQ1Cur); } catch (err) { vowQ1Prev = null; }
    if (via === "inbound_email" || vowRecordOpensPortal(vowQ1Prev || { via: "unknown" })) return true;
  }
  const ok = await appStateSet(env, "vow:verified:" + e, JSON.stringify(vowQ1Prev ? { at: Date.now(), via, portal: true, firstVia: vowQ1Prev.via, firstAt: vowQ1Prev.at || null } : { at: Date.now(), via, portal: via !== "inbound_email" }));
  if (ok) {
    // One line per event for Narges: sold-only, portal opened (an upgrade), or the usual confirmation line.
    const vowQ1Detail = via === "inbound_email" ? VOW_Q1_COPY.log_sold_only
      : vowQ1Prev ? (VOW_Q1_COPY["log_portal_open_" + via] || VOW_Q1_COPY.log_portal_open_link)
      : "Email confirmed for sold-price access " + (VOW_VERIFIED_VIA_TEXT[via] || "(" + via + ")") + ".";
    try { await logInquiryActivity(env, { email: e, type: "vow_email_verified", detail: vowQ1Detail, actor: "Website" }); } catch (err) { /* best-effort */ }
  }
"""

SEND_OLD = """  if (await vowEmailVerified(env, user.email)) return jsonResponse({ ok: true, already: true, verified: true });
"""
SEND_NEW = """  // VOW Q1: "already" only when the portal is open too; an address confirmed by an email to Narges still gets the link.
  if (await vowPortalVerified(env, user.email)) return jsonResponse({ ok: true, already: true, verified: true });
"""

VERIFY_OLD = """  if (await vowEmailVerified(env, rec.email)) {
"""
VERIFY_NEW = """  // VOW Q1 (QA F2): confirmed only by an email to Narges -> not "already": the link runs the full vowConfirmAddress path
  // below (every other session ends; another browser must choose a password), then the portal opens.
  const vowQ1Rec = await vowVerifiedRecordSafe(env, rec.email);
  const vowQ1SoldOnly = !!vowQ1Rec && !vowRecordOpensPortal(vowQ1Rec);
  if (vowRecordOpensPortal(vowQ1Rec)) {
"""
VERIFY_OK_OLD = 'JSON.stringify({ state: "ok", redirect, signedIn: !!conf.cookie })'
VERIFY_OK_NEW = 'JSON.stringify({ state: "ok", redirect, signedIn: !!conf.cookie, ...(vowQ1SoldOnly ? { portal: true } : {}) })'
CHANGE_OLD = """  if (await vowEmailVerified(env, oldEmail)) return jsonResponse({ error: "verified" }, 409);
"""
CHANGE_NEW = """  // VOW Q1: a sold-only address (an email to Narges) can't be changed here either; its own answer (Content: err_sold_only).
  const vowQ1Chg = await vowVerifiedRecordSafe(env, oldEmail);
  if (vowQ1Chg) return jsonResponse({ error: vowRecordOpensPortal(vowQ1Chg) ? "verified" : "sold_only" }, 409);
"""
# The confirmation email: sold-only wording (Content section 5) + a p=1 hint so the verify page words its lead.
MAIL_SIG_OLD = """async function sendVowVerifyEmail(env, { to, name, token }) {
  const link = SITE_URL + "/vow-access/verify?token=" + token;
"""
MAIL_SIG_NEW = """async function sendVowVerifyEmail(env, { to, name, token, soldOnly }) {
  const link = SITE_URL + "/vow-access/verify?token=" + token + (soldOnly ? "&p=1" : "");
"""
MAIL_HEAD_OLD = """    subject: M.subject,
    heading: M.heading,
    preheader: M.preheader,
"""
MAIL_HEAD_NEW = """    subject: soldOnly ? VOW_Q1_COPY.mail_subject_portal : M.subject,
    heading: M.heading,
    preheader: soldOnly ? VOW_Q1_COPY.mail_preheader_portal : M.preheader,
"""
MAIL_BODY_OLD = """      + '<p style="margin:0 0 12px 0;">' + escapeHtml(M.body) + "</p>"
"""
MAIL_BODY_NEW = """      + '<p style="margin:0 0 12px 0;">' + escapeHtml(soldOnly ? VOW_Q1_COPY.mail_body_portal : M.body) + "</p>"
"""
MAIL_IGNORE_OLD = """      + '<p style="margin:0 0 12px 0;">' + escapeHtml(M.expiry) + " " + escapeHtml(M.ignore) + "</p>"
"""
MAIL_IGNORE_NEW = """      + '<p style="margin:0 0 12px 0;">' + escapeHtml(M.expiry) + " " + escapeHtml(soldOnly ? VOW_Q1_COPY.mail_ignore_portal : M.ignore) + "</p>"
"""
MAIL_CALL_OLD = """  const sent = await sendVowVerifyEmail(env, { to: email, name, token });
"""
MAIL_CALL_NEW = """  const vowQ1Mail = await vowVerifiedRecordSafe(env, email);
  const sent = await sendVowVerifyEmail(env, { to: email, name, token, soldOnly: !!vowQ1Mail && !vowRecordOpensPortal(vowQ1Mail) });
"""

SESSION_OLD = """  return jsonResponse(user ? { loggedIn: true, name: user.name, email: user.email, emailVerified: await vowEmailVerified(env, user.email), maskedEmail: vowMaskEmail(user.email) } : { loggedIn: false, ...((await vowSessionWasRevoked(request, env)) ? { signedOut: "password_changed" } : {}) }, 200, { "cache-control": "no-store" });
"""
SESSION_NEW = """  // VOW Q1: emailVerified = sold data unlocked (an email to Narges counts); portalVerified = the client portal is open.
  const vowQ1Rec = user ? await vowVerifiedRecordSafe(env, user.email) : null;
  return jsonResponse(user ? { loggedIn: true, name: user.name, email: user.email, emailVerified: !!vowQ1Rec, portalVerified: vowRecordOpensPortal(vowQ1Rec), maskedEmail: vowMaskEmail(user.email) } : { loggedIn: false, ...((await vowSessionWasRevoked(request, env)) ? { signedOut: "password_changed" } : {}) }, 200, { "cache-control": "no-store" });
"""

PORTAL_OLD = """  if (!(await vowEmailVerified(env, vowUser.email))) return jsonResponse({ name: vowUser.name, emailVerified: false, maskedEmail: vowMaskEmail(vowUser.email) }, 200, { "cache-control": "no-store" });
"""
PORTAL_NEW = """  // VOW Q1 (QA F1): confirmed only by an email to Narges = sold data, not the portal; same answer as unconfirmed, plus
  // soldUnlocked so the banner can say why.
  const vowQ1Rec = await vowVerifiedRecordSafe(env, vowUser.email);
  if (!vowRecordOpensPortal(vowQ1Rec)) return jsonResponse({ name: vowUser.name, emailVerified: false, maskedEmail: vowMaskEmail(vowUser.email), ...(vowQ1Rec ? { soldUnlocked: true } : {}) }, 200, { "cache-control": "no-store" });
"""

HE_OLD = """      const heVerified = await vowEmailVerified(env, heEmail);
"""
HE_NEW = """      // VOW Q1 (QA F2): an address confirmed only by an email to Narges counts as unconfirmed here, so the tap runs
      // vowConfirmAddress (other sessions end) and the portal opens.
      const heVerified = await vowPortalVerified(env, heEmail);
"""

# Page script (inside renderClientPortalPage's template literal): no backslashes, backticks or dollar-brace.
BANNER_OLD = """        if (vb && window.__oihVerify) { vb.style.display = ''; window.__oihVerify.mount(vb, { mode: 'gate', title: window.__oihVerify.copy.portal_banner, maskedEmail: data.maskedEmail || '', redirect: '/client-portal', onVerified: function () { window.location.reload(); } }); }
"""
BANNER_NEW = """        // VOW Q1: the portal waits for portalVerified (an email to Narges unlocks sold prices, not this page).
        var vQ1 = data.soldUnlocked ? { title: """ + jq("portal_so_title") + """, body: """ + jq("portal_so_body") + """, inboxBody: """ + jq("inbox_body_portal") + """, doneText: """ + jq("inbox_done_portal") + """ } : {};
        if (vb && window.__oihVerify) { vb.style.display = ''; window.__oihVerify.mount(vb, { mode: 'gate', portal: true, title: vQ1.title || window.__oihVerify.copy.portal_banner, body: vQ1.body || '', inboxBody: vQ1.inboxBody || '', doneText: vQ1.doneText || '', maskedEmail: data.maskedEmail || '', redirect: '/client-portal', onVerified: function () { window.location.reload(); } }); }
"""

# Inside VOW_VERIFY_CLIENT_JS (a JSON string on one line): no double quotes, no backslashes.
POLL_OLD = "if (d && d.emailVerified) { done(); return; }"
POLL_NEW = "if (d && (o.portal ? d.portalVerified : d.emailVerified)) { done(); return; }"
BODY_OLD = "esc(t('gate_body', { maskedEmail: st.masked }))"
BODY_NEW = "esc(o.body ? String(o.body).split('{maskedEmail}').join(st.masked) : t('gate_body', { maskedEmail: st.masked }))"
INBOX_OLD = "esc(t('inbox_body', { maskedEmail: st.masked }))"
INBOX_NEW = "esc(o.inboxBody ? String(o.inboxBody).split('{maskedEmail}').join(st.masked) : t('inbox_body', { maskedEmail: st.masked }))"
DONE_OLD = "esc(C.inbox_done)"
DONE_NEW = "esc(o.doneText || C.inbox_done)"
CHG_ERR_OLD = "esc(e === 'verified' ? C.change_err_verified"
CHG_ERR_NEW = "esc(e === 'sold_only' ? " + jq("change_err_sold_only") + " : e === 'verified' ? C.change_err_verified"
# Inside VOW_VERIFY_PAGE_JS (one double-quoted JS string line): the verify page.
LEAD_OLD = "esc(C.verify_confirm_lead)"
LEAD_NEW = "esc(qs.get('p') === '1' ? " + jq("verify_confirm_lead_portal") + " : C.verify_confirm_lead)"
OKBODY_OLD = "esc(C.verify_ok_body)"
OKBODY_NEW = "esc(data && data.portal ? " + jq("verify_ok_body_portal") + " : C.verify_ok_body)"

# ---- the rest of the portal (outside the hygiene blocks) -----------------------------------------------------------
FAV_GET_OLD = """    if (!vowUser || !env.OIH_DB) return jsonResponse({ signedIn: !!vowUser, favourites: [], mls: [] });
"""
FAV_GET_NEW = """    if (!vowUser || !env.OIH_DB) return jsonResponse({ signedIn: !!vowUser, favourites: [], mls: [] });
    // VOW Q1: the saved homes at this address belong to whoever confirmed it; a locked account sees an empty list.
    if (!(await vowPortalVerified(env, vowUser.email))) return jsonResponse({ signedIn: true, favourites: [], mls: [], portalLocked: true }, 200, { "cache-control": "no-store" });
"""
FAV_WRITE_ANCHOR = """  const mls = String((body && body.mls) || "").trim().slice(0, 40);
"""
FAV_WRITE = """  // VOW Q1: no save or remove (and no list echoed back) until the portal is open.
  if (!(await vowPortalVerified(env, vowUser.email))) return vowPortalLockedResponse(vowUser);
"""
SS_OLD = """  const email = vowUser.email.toLowerCase();
  await ensureSavedSearchesTable(env);
"""
SS_NEW = """  // VOW Q1: recurring searches at this address are portal data: empty list / 403 until the portal is open.
  if (!(await vowPortalVerified(env, vowUser.email))) return request.method === "GET" ? jsonResponse({ ok: true, searches: [], portalLocked: true }, 200, { "cache-control": "no-store" }) : vowPortalLockedResponse(vowUser);
  const email = vowUser.email.toLowerCase();
  await ensureSavedSearchesTable(env);
"""
# Portal page script (template literal): the locked branch stops loading recurring searches. Existing copy only.
LOCKED_LISTS_OLD = """        loadRecurringSearches();
        return;
"""
LOCKED_LISTS_NEW = """        var vSs = document.getElementById('searches-list'); if (vSs) vSs.innerHTML = '<p class="empty-note">' + esc(vLocked) + '</p>';
        var vSr = document.getElementById('search-request'); if (vSr) vSr.style.display = 'none';
        return;
"""
# Site-wide heart script (FAVOURITES_SCRIPT_HTML template literal). PLACEHOLDER toast wording for Content.
HEART_VAR = """  var lockedFav = false; // VOW Q1: signed in but the portal is not open yet (portalLocked from GET /api/client/favourites)
"""
HEART_START_OLD = """        signedIn = !!(d && d.signedIn);
"""
HEART_START_NEW = """        signedIn = !!(d && d.signedIn);
        lockedFav = !!(d && d.portalLocked);
"""
HEART_CLICK = """      if (lockedFav) {
        toast(""" + jq("fav_locked_toast") + """);
        return;
      }
"""

HUNKS = [
    ("stamp", "before", "line", "// VOW-HYGIENE:BEGIN server\n", STAMP),
    ("q1-switch", "replace", "line", SWITCH_OLD, SWITCH_NEW),
    ("inbox-only", "replace", "line", QUERY_OLD, QUERY_NEW),
    ("helpers", "before", "line", "const VOW_VERIFIED_VIA_TEXT = ", HELPERS),
    ("mark-upgrade", "replace", "line", MARK_OLD, MARK_NEW),
    ("send-portal", "replace", "line", SEND_OLD, SEND_NEW),
    ("verify-portal", "replace", "line", VERIFY_OLD, VERIFY_NEW),
    ("verify-ok-portal", "replace", "inline", VERIFY_OK_OLD, VERIFY_OK_NEW),
    ("change-sold-only", "replace", "line", CHANGE_OLD, CHANGE_NEW),
    ("mail-sig", "replace", "line", MAIL_SIG_OLD, MAIL_SIG_NEW),
    ("mail-head", "replace", "line", MAIL_HEAD_OLD, MAIL_HEAD_NEW),
    ("mail-body", "replace", "line", MAIL_BODY_OLD, MAIL_BODY_NEW),
    ("mail-ignore", "replace", "line", MAIL_IGNORE_OLD, MAIL_IGNORE_NEW),
    ("mail-call", "replace", "line", MAIL_CALL_OLD, MAIL_CALL_NEW),
    ("session", "replace", "line", SESSION_OLD, SESSION_NEW),
    ("portal-early", "replace", "line", PORTAL_OLD, PORTAL_NEW),
    ("he-confirm", "replace", "line", HE_OLD, HE_NEW),
    ("portal-banner", "replace", "line", BANNER_OLD, BANNER_NEW),
    ("widget-poll", "replace", "inline", POLL_OLD, POLL_NEW),
    ("widget-body", "replace", "inline", BODY_OLD, BODY_NEW),
    ("widget-inbox", "replace", "inline", INBOX_OLD, INBOX_NEW),
    ("widget-done", "replace", "inline", DONE_OLD, DONE_NEW),
    ("widget-change-err", "replace", "inline", CHG_ERR_OLD, CHG_ERR_NEW),
    ("verify-page-lead", "replace", "inline", LEAD_OLD, LEAD_NEW),
    ("verify-page-ok", "replace", "inline", OKBODY_OLD, OKBODY_NEW),
    ("portal-locked-lists", "replace", "line", LOCKED_LISTS_OLD, LOCKED_LISTS_NEW),
    ("fav-get", "replace", "line", FAV_GET_OLD, FAV_GET_NEW),
    ("fav-write", "before", "line", FAV_WRITE_ANCHOR, FAV_WRITE),
    ("saved-searches", "replace", "line", SS_OLD, SS_NEW),
    ("heart-var", "before", "line", "  function onClick(btn, getSnapshot) {\n", HEART_VAR),
    ("heart-start", "replace", "line", HEART_START_OLD, HEART_START_NEW),
    ("heart-click", "before", "line", "      var wasOn = !!SAVED[mls];\n", HEART_CLICK),
]
# Which hygiene block each hunk lives in (stamp, fav-*, saved-searches and heart-* sit outside them).
INSIDE = {"q1-switch": "server", "inbox-only": "server", "helpers": "server", "mark-upgrade": "server", "send-portal": "server",
          "verify-portal": "server", "session": "session", "portal-early": "portal-early", "he-confirm": "he-confirm",
          "portal-banner": "portal-banner", "widget-poll": "client-consts", "widget-body": "client-consts",
          "portal-locked-lists": "portal-banner", "verify-ok-portal": "server", "change-sold-only": "server", "mail-sig": "server",
          "mail-head": "server", "mail-body": "server", "mail-ignore": "server", "mail-call": "server", "widget-inbox": "client-consts",
          "widget-done": "client-consts", "widget-change-err": "client-consts", "verify-page-lead": "client-consts",
          "verify-page-ok": "client-consts"}


class Refuse(Exception):
    pass


def indent_of(text):
    return text[: len(text) - len(text.lstrip(" "))]


def markers(h):
    name, kind, style, anchor, content = h
    if style == "inline":
        return f"/* {TAG}:BEGIN {name} */", f"/* {TAG}:END {name} */"
    ind = indent_of(anchor if kind == "replace" else content)
    return f"{ind}// {TAG}:BEGIN {name}\n", f"{ind}// {TAG}:END {name}\n"


def applied_text(h):
    b, e = markers(h)
    return b + h[4] + e


def begin_key(h):
    return f"{TAG}:BEGIN {h[0]} */" if h[2] == "inline" else f"// {TAG}:BEGIN {h[0]}\n"


def find(s, h):
    """(start, end) of the applied region, or None. Raises if the markers are broken or doubled."""
    key = begin_key(h)
    n = s.count(key)
    if n == 0:
        return None
    if n > 1:
        raise Refuse(f"{TAG}: marker for {h[0]} found {n} times; fix by hand")
    b, e = markers(h)
    start = s.find(b)
    if start == -1:
        raise Refuse(f"{TAG}: {h[0]}: BEGIN marker changed (indent?)")
    end = s.find(e, start)
    if end == -1:
        raise Refuse(f"{TAG}: {h[0]}: BEGIN without END")
    return start, end + len(e)


def region_ok(s, h, loc):
    return s[loc[0]:loc[1]] == applied_text(h)


def remove(s):
    for h in reversed(HUNKS):
        loc = find(s, h)
        if not loc:
            continue
        if not region_ok(s, h, loc):
            raise Refuse(f"{TAG}: {h[0]} was edited after it was applied; refusing to remove it (byte-exact restore impossible)")
        s = s[: loc[0]] + (h[3] if h[1] == "replace" else "") + s[loc[1]:]
    return s


def anchor_hits(s, h):
    name, kind, style, anchor, content = h
    out, i = [], s.find(anchor)
    while i != -1:
        if style == "inline" or i == 0 or s[i - 1] == "\n":
            out.append(i)
        i = s.find(anchor, i + 1)
    return out


def apply(s):
    if NEEDS not in s:
        raise Refuse(f"{TAG}: apply _checks/patch_vow_hygiene.py first (no '{NEEDS}')")
    s = remove(s)
    # Every anchor must be there exactly once before anything changes.
    for h in HUNKS:
        n = s.count(h[3]) if h[2] == "inline" else len(anchor_hits(s, h))
        if n != 1:
            raise Refuse(f"{TAG}: anchor for {h[0]} found {n} times (expected 1): {h[3][:100]!r}")
    for h in HUNKS:
        at = anchor_hits(s, h)[0] if h[2] == "line" else s.find(h[3])
        if h[1] == "replace":
            s = s[:at] + applied_text(h) + s[at + len(h[3]):]
        else:
            s = s[:at] + applied_text(h) + s[at:]
    return s


def status(s):
    found = {}
    for h in HUNKS:
        loc = find(s, h)
        found[h[0]] = "absent" if not loc else ("ok" if region_ok(s, h, loc) else "changed")
    vals = set(found.values())
    if vals == {"ok"}:
        return "applied", ""
    if vals == {"absent"}:
        return "absent", ""
    if all(found[k] == "ok" for k in found if k not in INSIDE) and all(found[k] == "absent" for k in INSIDE):
        return "partial", "the hunks outside the hygiene blocks are there but every hunk inside the VOW-HYGIENE blocks is gone: patch_vow_hygiene.py was re-run (or removed) after Q1, so Q1 is OFF and the client routes call a helper that is gone (the build would not run). Re-run this script."
    return "partial", ", ".join(f"{k}={v}" for k, v in found.items() if v != "ok")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) != 1 or any(f not in ("--check", "--remove") for f in flags):
        print(__doc__)
        sys.exit(64)
    path = args[0]
    s = open(path, encoding="utf-8").read()
    if "--check" in flags:
        try:
            st, why = status(s)
        except Refuse as err:
            st, why = "partial", str(err)
        print(f"{TAG} {st}: {path}" + (f" ({why})" if why else ""))
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    try:
        out = remove(s) if "--remove" in flags else apply(s)
    except Refuse as err:
        print(f"refused: {err}")
        sys.exit(3)
    if out == s:
        print(f"{TAG} {'remove' if '--remove' in flags else 'apply'}: no change ({status(s)[0]}): {path}")
        return
    open(path, "w", encoding="utf-8").write(out)
    print(f"{TAG} {'removed from' if '--remove' in flags else 'applied to'} {path} ({status(out)[0]}); PLACEHOLDER strings: {len(PLACEHOLDER_KEYS)} {PLACEHOLDER_KEYS}")


if __name__ == "__main__":
    main()
