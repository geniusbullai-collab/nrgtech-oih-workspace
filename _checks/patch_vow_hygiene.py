#!/usr/bin/env python3
"""VOW hygiene (2026-11-29): email verification before sold data, same-password refusal, admin sold search.

Spec: OIH/Admin-Redesign/ux/2026-11-29-vow-hygiene-spec.md (uiux decisions 1-10). QA findings 3, 8, 9 of
OIH/Admin-Redesign/qa/2026-11-29-contract-date-signoff.md. PropTx VOW Policy para 7(a): a verified email before any
VOW data.

Build order: root worker.js (a16295bb) -> patch_vow_contract_date.py -> THIS (also on top of phase A + contract-date).
It refuses to run without the contract-date add-on. The path argument is required.

Usage:
  python3 _checks/patch_vow_hygiene.py <path/to/worker.js>            apply (idempotent; every run starts from the original)
  python3 _checks/patch_vow_hygiene.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_vow_hygiene.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial

What it does (spec section in brackets):
  - One shared check for every sold path, in order: signed in -> email confirmed -> password under 90 days; an admin
    session passes all three on the site (sold search, listing popup, photos) but NOT in HAI's public chat [1, 5].
    Answers: 401 sign_in_required | 403 email_unverified {maskedEmail} | 401 password_refresh_required.
  - The confirmed-email flag lives in D1 app_state `vow:verified:<email>` = {at, via}; never in KV. Older accounts are
    backfilled lazily, on their next sold view, from a completed emailed password reset (inquiry_activity
    `vow_password_reset`), and, only if VOW_INBOUND_EMAIL_PROVES_ADDRESS (Q1, default false), from an email they sent
    to Narges's mailbox (mailbox_messages inbound). No bulk email, no one-off script to run [3].
  - Verification link: /vow-access/verify?token=<64 hex>, 48 h, single use, several may be live; only the SHA-256 is
    stored (D1 app_state `vow:verify:<hash>`). The page confirms with a POST from its script (so mail scanners that
    prefetch the link don't spend it), signs the visitor in on that device, logs `vow_email_verified` [V5].
  - Sign-up sends the link (not from inside Home Evaluation, which sends its own combined email) and shows "Check your
    inbox" instead of the 1.4 s redirect [V1, V2]. Resend, change-email while unconfirmed, auto-advance polling [V2, V6].
  - Home Evaluation: the lead is saved first, unchanged. The reveal keys on a confirmed email, not account age; an
    unconfirmed visitor always gets the pending screen, and the emailed "Confirm & see my home's value" link confirms
    the address and signs them in (first open only). If that email cannot be sent, HOME_EVAL_EMAIL_FAIL_MODE (Q2,
    default "no_estimate") keeps the estimate hidden and says Narges has the request [V4].
  - Rate limits (D1 counters, fail closed, never on lead capture): 60 s cooldown and 5/24 h per account, 5/h per
    address, 20/h per IP for sends; 5 new accounts/h per IP (the lead is still recorded); 3 email changes/24 h;
    30 bad verify tokens/h per IP (bad ones only) [V7].
  - Same-password refusal on the voluntary/expired change and on reset-with-token (before the token is spent) [4].
  - Client Portal: until confirmed, /api/client/dashboard answers only {name, emailVerified:false, maskedEmail}; the
    page shows the confirm banner and "shows after you confirm" in each section [V3, QA 2].
  - QA 2026-11-29 fixes: (1) pre-hijack: session tokens carry their issue time; a confirming link ends every other
    session (user.sessionsValidAfter). Opened in the browser that asked for it -> signed in again; anywhere else ->
    nobody is signed in, password sign-in is refused (user.passwordResetRequired) until the opener chooses a password
    (/api/vow/set-password, one-hour D1 token). An emailed reset also ends other sessions and clears the lock.
    (3) Home Evaluation sign-ups: own cap 30/h per IP; over it, a 30-minute lead token (D1) lets the evaluation
    itself be saved as a lead and the visitor sees the pending screen. (4) a counter failure is labelled "limit check
    unavailable"; Home Evaluation sign-ups go ahead then. (5) JSON + same-origin on verify, set-password, verify/send,
    change-email, login and register. (6) a well-formed token is always looked up; the bad-token counter only slows
    bad ones.
  - "Signed in as admin" pill on sold results and the popup when only the admin session unlocked them [5].

Strings: VOW_HYGIENE_COPY / MAIL / HAI_UNVERIFIED below, keyed like the spec's v.* slots; all final wording from Content
(OIH/Admin-Redesign/copy/2026-11-29-vow-hygiene-microcopy.md, sections 1-6).
"""
import json
import sys

TAG = "VOW-HYGIENE"
NEEDS = "VOW-CONTRACT-DATE:BEGIN listing-classes"

# ---- v.* strings (Content's final wording) ------------------------------------------------------------------------
COPY = {
    # Content, OIH/Admin-Redesign/copy/2026-11-29-vow-hygiene-microcopy.md (v.* keys).
    "gate_eyebrow": "ONE MORE STEP",
    "gate_title": "Confirm your email to see sold prices",
    "gate_body": "Real estate board rules ask us to confirm your email once before showing sold prices. We’ll send a link to {maskedEmail}.",
    "gate_send": "Send the link",
    "gate_change": "Not your email? Change it",
    "inbox_title": "Check your inbox",
    "inbox_body": "We sent a link to {maskedEmail}. Open it on any device to unlock sold prices. It works once, within 48 hours.",
    "inbox_junk": "Not there after a few minutes? Check your junk or spam folder.",
    "inbox_resend": "Send it again",
    "inbox_resend_wait": "Send again in {s}s",
    "inbox_resend_wait_sr": "You can send another link in {s} seconds",
    "inbox_sent_again": "Sent. It can take a minute to arrive.",
    "inbox_change": "Wrong email? Change it",
    "inbox_continue": "Continue browsing",
    "inbox_failed": "We couldn’t send the email just now. Tap Send it again in a minute.",
    "inbox_limited_min_one": "You’ve asked for several links. Try again in 1 minute.",
    "inbox_limited_min_other": "You’ve asked for several links. Try again in {n} minutes.",
    "inbox_limited_hours_one": "You’ve asked for several links. Try again in 1 hour.",
    "inbox_limited_hours_other": "You’ve asked for several links. Try again in {n} hours.",
    "inbox_done": "Email confirmed. Sold prices are unlocked.",
    "change_question": "Is {email} right?",
    "change_label": "Correct email address",
    "change_btn": "Send the link to this address",
    "change_cancel": "Cancel",
    "change_err_invalid": "Check the email address and try again.",
    "change_err_taken": "That email already has an account. Sign in with it instead.",
    "change_err_taken_link": "Sign in",
    "change_err_same": "That’s the address we already have. Fix the typo, or tap Cancel.",
    "change_err_verified": "Your email is already confirmed. To change it, contact Narges.",
    "change_err_limited": "You’ve changed your email several times today. Try again tomorrow.",
    "verify_working": "Confirming your email…",
    "verify_ok_title": "Email confirmed",
    "verify_ok_body": "You’re signed in and sold prices are unlocked. Taking you back…",
    "verify_continue": "Continue",
    "verify_already": "Your email is already confirmed.",
    "verify_expired_title": "This link has expired",
    "verify_expired_body": "Links work for 48 hours. We can send you a new one.",
    "verify_expired_btn": "Send a new link",
    "verify_signin_first": "You’ll sign in first, then we’ll send it.",
    "verify_invalid_title": "This link doesn’t work anymore",
    "verify_invalid_body": "Each link works only once. We can send you a new one.",
    "verify_error": "We couldn’t confirm your email just now. Open the link again in a minute.",
    "he_pending_title": "Check your email to see your estimate",
    "he_pending_body": "We’ve sent a link to {email}. Tap it to see your home’s estimated value. It works for 48 hours.",
    "he_email_failed": "We couldn’t email your link. Narges has your request and will follow up. You can also send the link again.",
    "he_resend": "Send the link again",
    "he_change": "Wrong email? Change it",
    "portal_banner": "Confirm your email to unlock sold prices and open your reports.",
    "portal_report_locked": "Opens after you confirm your email",
    "admin_pill": "Signed in as admin",
    "admin_pill_title": "You see sold data through your admin sign-in. Clients see it only after they sign in and confirm their email.",
    "pw_err_same": "Choose a new password. It can’t be the same as your current one.",
    "reg_limited": "Too many sign-ups from this connection right now. Please try again in an hour.",
    # v.setpw.* (Content section 5): the confirm link opened in a browser other than the one that signed up.
    "setpw_title": "Choose a password to finish",
    "setpw_why": "For your security, choose a new password to finish confirming your email on this device.",
    "setpw_label": "New password",
    "setpw_hint": "At least 8 characters.",
    "setpw_show": "Show",
    "setpw_hide": "Hide",
    "setpw_btn": "Save and continue",
    "setpw_working": "Saving…",
    "setpw_err_short": "Use at least 8 characters.",
    "setpw_err_same": "Choose a new password. It can’t be the same as your current one.",
    "setpw_err_save": "We couldn’t save your password just now. Try again in a minute.",
    "setpw_ok": "Password saved. Your email is confirmed and sold prices are unlocked.",
    "setpw_signed_out": "Your password was changed, so you’ve been signed out here. Sign in with your new password.",
    # Content section 6 (final): QA 2026-11-29 fixes 1-3 and the tap step.
    "setpw_err_link": "This link has expired or was already used. You can still choose a password: tap Forgot password on the sign-in page and we’ll email you a new link.",
    "setpw_err_link_btn": "Reset my password",
    # Content's alternative line: this flow does reopen the set-password step from the (in-date) confirmation link.
    "login_reset_required": "This account needs a new password before you can sign in. Open the confirmation link we emailed you, or tap Forgot password.",
    "he_set_password": "Your email is confirmed. Choose a password to finish setting up your account, so you can come back to this report anytime.",
    "he_set_password_btn": "Choose a password",
    "portal_locked_section": "Shows here once you confirm your email.",
    "he_saved_no_account": "Narges has your request and will follow up by email or phone.",
    "verify_confirm_title": "Confirm your email",   # = v.mail.heading (Content section 2)
    "verify_confirm_lead": "One more tap to confirm your email and unlock sold prices.",
    "verify_confirm_btn": "Confirm my email",
    "he_confirm_lead": "One more tap to confirm your email and see your estimate.",
    "he_confirm_btn": "Confirm and see my home’s value",
    "he_tap_again": "That didn’t go through. Tap the button again.",
}
MAIL = {
    "subject": "Confirm your email to see sold prices",
    "preheader": "One tap and sold prices on ottawaidealhomes.ca are unlocked.",
    "heading": "Confirm your email",
    "body": "Thanks for creating your account. Tap the button below to confirm this is your email address. Sold prices on ottawaidealhomes.ca unlock as soon as you do.",
    "cta": "Confirm my email",
    "expiry": "This link works once and expires in 48 hours.",
    "ignore": "Didn’t create an account? You can ignore this email. Nothing changes unless you tap the button.",
    "fallback": "If the button doesn’t work, copy this link into your browser:",
    "he_subject": "Confirm your email to see your home’s value",
    "he_heading": "Your estimate is ready",
    "he_preheader": "Confirm your email to see the estimated value of {address}.",
    "he_body": "We’ve prepared an estimated value for {addressStrong}. To keep it private, please confirm your email address to view it.",
    "he_unlocks": "Confirming also unlocks sold prices across ottawaidealhomes.ca for your account.",
    "he_expiry": "This link works for 48 hours.",
    "he_cta": "Confirm and see my home’s value",
}
HAI_UNVERIFIED = ("The visitor is signed in, but they haven’t confirmed their email address yet, and real estate board rules require that "
                  "before sold data can be shown. Do not give, hint at, estimate or round any sold or leased price, and do not say whether a "
                  "specific home has sold. Reply warmly and briefly: one or two sentences saying that sold prices unlock as soon as they "
                  "confirm their email, and that they can get the confirmation link at /vow-access?verify=1 (it takes a minute). If the chat "
                  "shows the confirm card below your reply, you may say they can also tap Send the link there. Then offer to help with "
                  "something you can show now, such as active listings in the same area. Never ask for their email address in the chat; "
                  "the link goes to the address already on their account.")   # v.hai.unverified (Content draft; ai-model owns it)


def js_json(obj):
    out = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    assert "\\" not in out and "`" not in out and "${" not in out, "strings must not need escapes inside a template literal"
    return out


SERVER = r'''// --- VOW hygiene (2026-11-29; spec OIH/Admin-Redesign/ux/2026-11-29-vow-hygiene-spec.md) ------------------
// PropTx VOW Policy para 7(a): an email must be verified before any VOW (sold) data is shown. One shared check for
// every sold path: signed in -> email confirmed -> password under 90 days. The confirmed flag, the link tokens and the
// rate counters all live in D1 app_state; nothing here writes KV except the account record when a client corrects a
// mistyped address (the account itself lives in KV).
// Q1 (Roozbeh): does an email the client sent to Narges's mailbox prove the address? false until he answers.
const VOW_INBOUND_EMAIL_PROVES_ADDRESS = false;
// Q2 (Roozbeh): Home Evaluation confirm email could not be sent -> "no_estimate" (uiux: show nothing until confirmed;
// the visitor is told Narges has the request) or "reveal" (the old fall-through: estimate on screen).
const HOME_EVAL_EMAIL_FAIL_MODE = "no_estimate";
const VOW_VERIFY_LINK_TTL_MS = 48 * 60 * 60 * 1000;
const VOW_VERIFY_RECORD_TTL_SECONDS = 7 * 24 * 60 * 60;
const VOW_HYGIENE_MAIL = __MAIL__;
const VOW_HAI_UNVERIFIED = __HAI__;
function vowMaskEmail(email) {
  const e = String(email || "");
  const at = e.indexOf("@");
  return at < 1 ? "" : e.charAt(0) + "•••" + e.slice(at);
}
// Fixed window per key (same single-statement upsert as vowForgotOverLimit, any window): "ok" | "over" | "error".
// Callers fail closed on "error" (a D1 failure) unless they say otherwise. Without D1 configured there is nothing to
// count, so it allows.
async function vowCountState(env, key, max, windowMs) {
  if (!env.OIH_DB) return "ok";
  const now = Date.now();
  try {
    await ensureAppStateTable(env);
    const cur = await env.OIH_DB.prepare("SELECT value, expires_at FROM app_state WHERE key = ?").bind(key).first();
    if (cur && cur.expires_at && Number(cur.expires_at) >= now && (parseInt(cur.value, 10) || 0) >= max) return "over";
    const row = await env.OIH_DB.prepare(
      "INSERT INTO app_state (key, value, expires_at, updated_at) VALUES (?, '1', ?, ?) ON CONFLICT(key) DO UPDATE SET "
      + "value = CASE WHEN app_state.expires_at IS NULL OR app_state.expires_at < excluded.updated_at THEN '1' ELSE CAST(COALESCE(CAST(app_state.value AS INTEGER), 0) + 1 AS TEXT) END, "
      + "expires_at = CASE WHEN app_state.expires_at IS NULL OR app_state.expires_at < excluded.updated_at THEN excluded.expires_at ELSE app_state.expires_at END, "
      + "updated_at = excluded.updated_at RETURNING value"
    ).bind(key, now + windowMs, now).first();
    const n = row ? parseInt(row.value, 10) : NaN;
    if (!(n >= 1)) return "error";
    return n > max ? "over" : "ok";
  } catch (err) {
    console.error("[vow-hygiene] rate counter failed: " + String((err && err.message) || err));
    return "error";
  }
}
// true = refuse (over the limit, or the counter could not be read: fail closed).
async function vowCountOver(env, key, max, windowMs) {
  return (await vowCountState(env, key, max, windowMs)) !== "ok";
}
async function vowCounterSecondsLeft(env, key) {
  try {
    const row = env.OIH_DB ? await env.OIH_DB.prepare("SELECT expires_at FROM app_state WHERE key = ?").bind(key).first() : null;
    return row && row.expires_at ? Math.max(1, Math.ceil((Number(row.expires_at) - Date.now()) / 1000)) : 60;
  } catch (err) { return 60; }
}
// { at, via } or null. An older account is backfilled here, once, from proof we already hold: a completed emailed
// password reset, or (Q1) an email the client sent to Narges's mailbox. D1 reads only until a signal is found.
async function vowVerifiedRecord(env, email) {
  const e = String(email || "").trim().toLowerCase();
  if (!e || !env.OIH_DB) return null;
  const raw = await appStateGet(env, "vow:verified:" + e);
  if (raw) { try { return JSON.parse(raw); } catch (err) { return { at: null, via: "unknown" }; } }
  try {
    const reset = await env.OIH_DB.prepare("SELECT created_at FROM inquiry_activity WHERE lower(email) = ? AND type = 'vow_password_reset' ORDER BY created_at DESC LIMIT 1").bind(e).first();
    if (reset) return await vowMarkVerified(env, e, "password_reset") ? { at: Date.now(), via: "password_reset" } : null;
  } catch (err) { /* no activity table yet */ }
  if (VOW_INBOUND_EMAIL_PROVES_ADDRESS) {
    try {
      const mail = await env.OIH_DB.prepare("SELECT id FROM mailbox_messages WHERE direction = 'inbound' AND lower(counterpart_email) = ? LIMIT 1").bind(e).first();
      if (mail) return await vowMarkVerified(env, e, "inbound_email") ? { at: Date.now(), via: "inbound_email" } : null;
    } catch (err) { /* no mailbox table */ }
  }
  return null;
}
async function vowEmailVerified(env, email) {
  try { return !!(await vowVerifiedRecord(env, email)); } catch (err) { return false; }
}
const VOW_VERIFIED_VIA_TEXT = { link: "with the emailed confirmation link", home_eval_link: "with the Home Evaluation confirmation link", password_reset: "earlier, by resetting the password with an emailed link", inbound_email: "earlier, by emailing Narges from this address" };
async function vowMarkVerified(env, email, via) {
  const e = String(email || "").trim().toLowerCase();
  if (!e) return false;
  if (await appStateGet(env, "vow:verified:" + e)) return true;
  const ok = await appStateSet(env, "vow:verified:" + e, JSON.stringify({ at: Date.now(), via }));
  if (ok) {
    try { await logInquiryActivity(env, { email: e, type: "vow_email_verified", detail: "Email confirmed for sold-price access " + (VOW_VERIFIED_VIA_TEXT[via] || "(" + via + ")") + ".", actor: "Website" }); } catch (err) { /* best-effort */ }
  }
  return ok;
}
// QA 2026-11-29 finding 1 (account pre-hijack). Session tokens now carry their issue time ("t<ms>.<random>"); an
// account record may hold sessionsValidAfter (every session issued before it is over) and passwordResetRequired (no
// password sign-in and no session until the address's owner chooses a password). Both are set only when an emailed
// link confirms the address, so one account-record write per account, by a person, never by a poller.
function vowSessionIssuedAt(token) {
  const s = String(token || "");
  const dot = s.indexOf(".");
  if (s.charAt(0) !== "t" || dot < 2) return 0;
  const n = parseInt(s.slice(1, dot), 10);
  return n > 0 ? n : 0;
}
function vowSessionRevoked(user, token) {
  if (!user) return true;
  if (user.passwordResetRequired) return true;
  return !!(user.sessionsValidAfter && vowSessionIssuedAt(token) < Number(user.sessionsValidAfter));
}
// The id a link remembers for "the browser that asked for it": a hash of the session token, never the token.
async function vowSessionSid(token) {
  return token ? (await sha256Hex(new TextEncoder().encode("vow-sid:" + String(token)))).slice(0, 32) : "";
}
// A cookie that names a real session which a confirmation ended (for the "you've been signed out here" line).
async function vowSessionWasRevoked(request, env) {
  const token = getCookie(request, "vow_session");
  if (!token || !env.BLOG_KV) return false;
  try {
    const email = await env.BLOG_KV.get("vow:session:" + token);
    const raw = email ? await env.BLOG_KV.get("vow:user:" + email) : null;
    const user = raw ? JSON.parse(raw) : null;
    // Only when a password change (or the lock before one) ended it; a same-browser confirmation also ends the
    // account's other sessions, but nothing about the password changed then.
    return !!user && vowSessionRevoked(user, token) && (!!user.passwordResetRequired || user.sessionsEndedBy === "password");
  } catch (err) { return false; }
}
// QA finding 5 (login CSRF): a JSON body, and when the browser says where the request came from, this site. A cross-site
// form cannot send application/json without a CORS preflight, which this Worker never answers.
function vowSameOriginJson(request) {
  const ct = String(request.headers.get("content-type") || "").toLowerCase();
  if (ct.indexOf("application/json") !== 0) return false;
  const sfs = String(request.headers.get("Sec-Fetch-Site") || "").toLowerCase();
  if (sfs && sfs !== "same-origin" && sfs !== "none") return false;
  let own = "";
  try { own = new URL(request.url).origin; } catch (err) { own = ""; }
  const ok = (u) => { try { const o = new URL(u).origin; return o === own || o === SITE_URL; } catch (err) { return false; } };
  const origin = request.headers.get("Origin");
  if (origin) return ok(origin);
  const referer = request.headers.get("Referer");
  if (referer) return ok(referer);
  return true;
}
const VOW_SETPW_TTL_MS = 60 * 60 * 1000;
// A one-hour, single-use "choose a password" token (only its hash is stored, D1). Returns the raw token or null.
async function vowIssueSetPassword(env, email, redirect) {
  const token = vowRandomHex(32);
  const now = Date.now();
  const ok = await appStateSet(env, "vow:setpw:" + (await sha256Hex(new TextEncoder().encode(token))), JSON.stringify({ email: String(email).toLowerCase(), redirect: vowSafeRedirect(redirect, "/search"), createdAt: now, exp: now + VOW_SETPW_TTL_MS }), { expirationTtl: 24 * 3600 });
  return ok ? token : null;
}
// An emailed link (generic or Home Evaluation) was opened: the address is proven. Every other session for the account
// ends. Opened in the browser that asked for the link (same session) -> signed in again on a fresh session. Anywhere
// else -> nobody is signed in and the password stops working until the person who opened it chooses a new one.
// The account record is written first, so a failure there confirms nothing. { ok, same, cookie, setToken, locked }.
async function vowConfirmAddress(request, env, { email, sid, via, redirect }) {
  const e = String(email || "").trim().toLowerCase();
  let raw = null;
  try { raw = env.BLOG_KV ? await env.BLOG_KV.get("vow:user:" + e) : null; } catch (err) { return { ok: false, reason: "error" }; }
  if (!raw) return { ok: false, reason: "no_account" };
  let user = null;
  try { user = JSON.parse(raw); } catch (err) { return { ok: false, reason: "error" }; }
  const clickToken = getCookie(request, "vow_session");
  let same = false;
  if (sid && clickToken && (await vowSessionSid(clickToken)) === sid && !vowSessionRevoked(user, clickToken)) {
    try { same = String((await env.BLOG_KV.get("vow:session:" + clickToken)) || "").toLowerCase() === e; } catch (err) { same = false; }
  }
  user.sessionsValidAfter = Date.now();
  user.sessionsEndedBy = same ? "confirm" : "password";
  if (!same) user.passwordResetRequired = true;
  try { await env.BLOG_KV.put("vow:user:" + e, JSON.stringify(user)); } catch (err) { return { ok: false, reason: "error" }; }
  if (!(await vowMarkVerified(env, e, via))) {
    // Nothing confirmed: put the account back as it was, so a retry from the same browser still counts as the same.
    try { await env.BLOG_KV.put("vow:user:" + e, raw); } catch (err) { /* the sessions stay ended; safe side */ }
    return { ok: false, reason: "error" };
  }
  if (!same) {
    try { await logInquiryActivity(env, { email: e, type: "vow_password_required", detail: "The confirmation link was opened in a different browser from the one that signed up, so every other sign-in was ended and a new password is needed before the account can be used.", actor: "Website" }); } catch (err) { /* best-effort */ }
    return { ok: true, same: false, locked: true, cookie: null, setToken: await vowIssueSetPassword(env, e, redirect) };
  }
  let cookie = null;
  try { cookie = vowSessionCookieHeader(await createVowSession(env, e), VOW_SESSION_TTL_SECONDS); } catch (err) { cookie = null; }
  return { ok: true, same: true, locked: false, cookie, setToken: null };
}
// POST /api/vow/set-password {token, password}: finishes a confirmation opened in another browser (QA finding 1).
async function handleVowSetPassword(request, env) {
  if (!vowSameOriginJson(request)) return jsonResponse({ error: "bad_request" }, 403);
  if (!env.OIH_DB || !env.BLOG_KV) return jsonResponse({ error: "unavailable" }, 503);
  let body = {};
  try { body = await request.json(); } catch (err) { body = {}; }
  const t = String((body && body.token) || "").trim();
  const password = typeof (body && body.password) === "string" ? body.password : "";
  const badKey = "vow:vrl:bad:" + (request.headers.get("CF-Connecting-IP") || "unknown");
  const invalid = async () => { const over = (await vowCountState(env, badKey, 30, 3600 * 1000)) === "over"; return jsonResponse({ error: "invalid" }, over ? 429 : 400); };
  if (!/^[0-9a-f]{64}$/.test(t)) return invalid();
  const key = "vow:setpw:" + (await sha256Hex(new TextEncoder().encode(t)));
  let raw = null;
  try {
    await ensureAppStateTable(env);
    const row = await env.OIH_DB.prepare("SELECT value FROM app_state WHERE key = ?").bind(key).first();
    raw = row ? row.value : null;
  } catch (err) { return jsonResponse({ error: "unavailable" }, 503); }
  let rec = null;
  try { rec = JSON.parse(raw || "null"); } catch (err) { rec = null; }
  if (!rec || !rec.email || rec.usedAt) return invalid();
  if (!rec.exp || Date.now() > rec.exp) return jsonResponse({ error: "expired" }, 410);
  if (password.length < 8) return jsonResponse({ error: "weak_password" }, 400);
  let user = null;
  try { user = JSON.parse((await env.BLOG_KV.get("vow:user:" + rec.email)) || "null"); } catch (err) { return jsonResponse({ error: "unavailable" }, 503); }
  if (!user) return invalid();
  if (await verifyPassword(password, user.passwordSalt, user.passwordHash)) return jsonResponse({ error: "same_password" }, 400);
  const claimed = JSON.stringify({ ...rec, usedAt: Date.now() });
  try {
    const r = await env.OIH_DB.prepare("UPDATE app_state SET value = ?, updated_at = ? WHERE key = ? AND value = ?").bind(claimed, Date.now(), key, raw).run();
    if (!r || !r.meta || r.meta.changes !== 1) return invalid();
  } catch (err) { return jsonResponse({ error: "unavailable" }, 503); }
  const { hash, salt } = await hashPassword(password);
  user.passwordHash = hash;
  user.passwordSalt = salt;
  user.passwordSetAt = Date.now();
  user.sessionsValidAfter = Date.now();
  user.sessionsEndedBy = "password";
  delete user.passwordResetRequired;
  try {
    await env.BLOG_KV.put("vow:user:" + rec.email, JSON.stringify(user));
  } catch (err) {
    try { await env.OIH_DB.prepare("UPDATE app_state SET value = ?, updated_at = ? WHERE key = ? AND value = ?").bind(raw, Date.now(), key, claimed).run(); } catch (e) { /* best-effort */ }
    return jsonResponse({ error: "unavailable" }, 503);
  }
  try { await logInquiryActivity(env, { email: rec.email, type: "vow_password_set", detail: "New password chosen after confirming the email in a different browser.", actor: "Website" }); } catch (err) { /* best-effort */ }
  let cookie = null;
  try { cookie = vowSessionCookieHeader(await createVowSession(env, rec.email), VOW_SESSION_TTL_SECONDS); } catch (err) { cookie = null; }
  return new Response(JSON.stringify({ ok: true, redirect: vowSafeRedirect(rec.redirect, "/search"), signedIn: !!cookie }), { status: 200, headers: { "content-type": "application/json", "cache-control": "no-store", ...(cookie ? { "Set-Cookie": cookie } : {}) } });
}
// QA finding 3: a Home Evaluation sign-up refused by the per-connection account cap gets a 30-minute lead token, so the
// evaluation itself (address, details) is still recorded as a lead. It unlocks nothing else: no estimate, no account.
const VOW_HE_LEAD_TTL_MS = 30 * 60 * 1000;
async function vowIssueHomeEvalLead(env, { name, email, phone }) {
  const token = vowRandomHex(32);
  const ok = await appStateSet(env, "vow:helead:" + (await sha256Hex(new TextEncoder().encode(token))), JSON.stringify({ name, email: String(email).toLowerCase(), phone: phone || "", exp: Date.now() + VOW_HE_LEAD_TTL_MS }), { expirationTtl: 3600 });
  return ok ? token : null;
}
async function vowHomeEvalLeadUser(request, env) {
  const t = String(request.headers.get("x-oih-lead-token") || "").trim();
  if (!/^[0-9a-f]{64}$/.test(t)) return null;
  try {
    const rec = JSON.parse((await appStateGet(env, "vow:helead:" + (await sha256Hex(new TextEncoder().encode(t))))) || "null");
    if (!rec || !rec.email || !rec.exp || Date.now() > rec.exp) return null;
    return { name: rec.name || "", email: rec.email, phone: rec.phone || "", createdAt: null, passwordSetAt: null };
  } catch (err) { return null; }
}
// The shared check (spec section 1). allowAdmin:false for HAI's public chat (spec section 5).
async function vowSoldAccess(request, env, { allowAdmin = true } = {}) {
  if (allowAdmin) return vowSoldListingAccess(request, env);
  const vowUser = await getVowSessionUser(request, env);
  if (!vowUser) return { ok: false, reason: "sign_in_required" };
  if (!(await vowEmailVerified(env, vowUser.email))) return { ok: false, reason: "email_unverified", email: vowUser.email };
  return vowPasswordStaleForSoldData(vowUser) ? { ok: false, reason: "password_refresh_required" } : { ok: true, via: "vow" };
}
function vowSoldRefusal(access, redirect) {
  const back = vowSafeRedirect(redirect, "/search");
  if (access.reason === "email_unverified") return jsonResponse({ error: "email_unverified", maskedEmail: vowMaskEmail(access.email), sendUrl: "/api/vow/verify/send" }, 403, VOW_SOLD_NO_STORE);
  if (access.reason === "password_refresh_required") return jsonResponse({ error: "password_refresh_required", signInUrl: "/vow-access?expired=1&redirect=" + encodeURIComponent(back), reason: "Sold prices need a password set within the last 90 days — please refresh yours." }, 401, VOW_SOLD_NO_STORE);
  return jsonResponse({ error: "sign_in_required", signInUrl: "/vow-access?tab=signin&redirect=" + encodeURIComponent(back), reason: "Sold prices are available to clients with a free account." }, 401, VOW_SOLD_NO_STORE);
}
async function vowVerifyKey(token) {
  return "vow:verify:" + (await sha256Hex(new TextEncoder().encode(String(token))));
}
async function sendVowVerifyEmail(env, { to, name, token }) {
  const link = SITE_URL + "/vow-access/verify?token=" + token;
  const first = String(name || "").trim().split(" ")[0];
  const M = VOW_HYGIENE_MAIL;
  return sendBrandedEmail(env, {
    to,
    subject: M.subject,
    heading: M.heading,
    preheader: M.preheader,
    bodyHtml: '<p style="margin:0 0 12px 0;">' + (first ? "Hi " + escapeHtml(first) + "," : "Hi,") + "</p>"
      + '<p style="margin:0 0 12px 0;">' + escapeHtml(M.body) + "</p>"
      + '<p style="margin:0 0 12px 0;">' + escapeHtml(M.expiry) + " " + escapeHtml(M.ignore) + "</p>"
      + '<p style="margin:0;font-size:13px;color:#6e6e73;word-break:break-all;">' + escapeHtml(M.fallback) + '<br /><a href="' + link + '" style="color:#1d1d1f;">' + link + "</a></p>",
    ctaText: M.cta,
    ctaUrl: link,
  });
}
async function vowSendHomeEvalEmail(env, { email, address, token }) {
  const M = VOW_HYGIENE_MAIL;
  const parts = M.he_body.split("{addressStrong}");
  return await sendBrandedEmail(env, {
    to: email,
    subject: M.he_subject,
    heading: M.he_heading,
    preheader: M.he_preheader.split("{address}").join(String(address || "")),
    bodyHtml: '<p style="margin:0 0 12px 0;">' + escapeHtml(parts[0]) + "<strong>" + escapeHtml(address) + "</strong>" + escapeHtml(parts.slice(1).join("")) + "</p>"
      + '<p style="margin:0 0 12px 0;">' + escapeHtml(M.he_unlocks) + "</p>"
      + '<p style="margin:0;">' + escapeHtml(M.he_expiry) + "</p>",
    ctaText: M.he_cta,
    ctaUrl: SITE_URL + "/home-evaluation/confirm?token=" + token,
  });
}
// Limits for one send (spec V7). account:true adds the per-account cooldown and daily cap. { ok } or
// { ok:false, reason:"rate_limited", retryAfter }.
async function vowSendAllowed(request, env, email, { account = true } = {}) {
  const e = String(email || "").toLowerCase();
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  if (account) {
    if (await vowCountOver(env, "vow:vrl:cool:" + e, 1, 60 * 1000)) return { ok: false, reason: "rate_limited", retryAfter: await vowCounterSecondsLeft(env, "vow:vrl:cool:" + e) };
    if (await vowCountOver(env, "vow:vrl:day:" + e, 5, 24 * 3600 * 1000)) return { ok: false, reason: "rate_limited", retryAfter: await vowCounterSecondsLeft(env, "vow:vrl:day:" + e) };
  }
  if (await vowCountOver(env, "vow:vrl:to:" + e, 5, 3600 * 1000)) return { ok: false, reason: "rate_limited", retryAfter: await vowCounterSecondsLeft(env, "vow:vrl:to:" + e) };
  if (await vowCountOver(env, "vow:vrl:ip:" + ip, 20, 3600 * 1000)) return { ok: false, reason: "rate_limited", retryAfter: await vowCounterSecondsLeft(env, "vow:vrl:ip:" + ip) };
  return { ok: true };
}
// A new generic verification link: limits, token (D1), email. { ok, reason, retryAfter }.
async function vowIssueVerifyLink(request, env, { email, name, redirect, account = true, sid = "" }) {
  const lim = await vowSendAllowed(request, env, email, { account });
  if (!lim.ok) return lim;
  const token = vowRandomHex(32);
  const now = Date.now();
  const stored = await appStateSet(env, await vowVerifyKey(token), JSON.stringify({ email: String(email).toLowerCase(), redirect: vowSafeRedirect(redirect, "/search"), sid: sid || "", createdAt: now, exp: now + VOW_VERIFY_LINK_TTL_MS }), { expirationTtl: VOW_VERIFY_RECORD_TTL_SECONDS });
  if (!stored) return { ok: false, reason: "send_failed" };
  const sent = await sendVowVerifyEmail(env, { to: email, name, token });
  if (!sent.ok) console.error("[vow-hygiene] verification email not sent: " + sent.error);
  return sent.ok ? { ok: true } : { ok: false, reason: "send_failed" };
}
// Resend for a signed-in account: the Home Evaluation link when a pending evaluation exists, else the generic one.
async function vowResendForAccount(request, env, user, { redirect, context } = {}) {
  const email = String(user.email || "").toLowerCase();
  if (context === "home_evaluation") {
    const heToken = await appStateGet(env, "vow:he:" + email);
    let pending = null;
    try { pending = heToken && env.BLOG_KV ? JSON.parse((await env.BLOG_KV.get("home_eval_pending:" + heToken)) || "null") : null; } catch (err) { pending = null; }
    if (pending) {
      const lim = await vowSendAllowed(request, env, email, { account: true });
      if (!lim.ok) return lim;
      const sent = await vowSendHomeEvalEmail(env, { email, address: pending.address || "your home", token: heToken });
      return sent && sent.ok ? { ok: true } : { ok: false, reason: "send_failed" };
    }
  }
  return vowIssueVerifyLink(request, env, { email, name: user.name, redirect, account: true, sid: await vowSessionSid(getCookie(request, "vow_session")) });
}
// POST /api/vow/verify/send {redirect?, context?}: a signed-in, unconfirmed visitor asks for the link (again).
async function handleVowVerifySend(request, env) {
  if (!vowSameOriginJson(request)) return jsonResponse({ error: "bad_request" }, 403);
  const user = await getVowSessionUser(request, env);
  if (!user) return jsonResponse({ error: "sign_in_required" }, 401);
  let body = {};
  try { body = await request.json(); } catch (err) { body = {}; }
  if (await vowEmailVerified(env, user.email)) return jsonResponse({ ok: true, already: true, verified: true });
  const r = await vowResendForAccount(request, env, user, { redirect: body && body.redirect, context: body && body.context });
  if (r.ok) return jsonResponse({ ok: true, sent: true, maskedEmail: vowMaskEmail(user.email), cooldown: 60 });
  if (r.reason === "rate_limited") return jsonResponse({ error: "rate_limited", retryAfter: r.retryAfter || 60, retryAfterMinutes: Math.max(1, Math.ceil((r.retryAfter || 60) / 60)) }, 429);
  return jsonResponse({ error: "send_failed" }, 502);
}
// POST /api/vow/verify {token}: the verification page confirms with this (spec V5). JSON from this site only (QA 5).
// A well-formed token is always looked up; the per-IP counter only counts and slows bad ones (QA 6). Confirming
// follows vowConfirmAddress (QA 1): same browser -> signed in; another browser -> "choose a password to finish".
async function handleVowVerify(request, env) {
  if (!vowSameOriginJson(request)) return jsonResponse({ state: "invalid", error: "bad_request" }, 403);
  if (!env.OIH_DB) return jsonResponse({ state: "error" }, 503);
  let body = {};
  try { body = await request.json(); } catch (err) { body = {}; }
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const badKey = "vow:vrl:bad:" + ip;
  const t = String((body && body.token) || "").trim();
  const invalid = async () => {
    const over = (await vowCountState(env, badKey, 30, 3600 * 1000)) === "over";
    if (over) console.error("[vow-hygiene] bad verify tokens over the per-IP limit: " + ip);
    return jsonResponse({ state: "invalid" }, over ? 429 : 400);
  };
  if (!/^[0-9a-f]{64}$/.test(t)) return invalid();
  const key = await vowVerifyKey(t);
  let raw = null;
  try {
    await ensureAppStateTable(env);
    const row = await env.OIH_DB.prepare("SELECT value FROM app_state WHERE key = ?").bind(key).first();
    raw = row ? row.value : null;
  } catch (err) { return jsonResponse({ state: "error" }, 503); }
  let rec = null;
  try { rec = JSON.parse(raw || "null"); } catch (err) { rec = null; }
  if (!rec || !rec.email) return invalid();
  const redirect = vowSafeRedirect(rec.redirect, "/search");
  const noStore = { "cache-control": "no-store" };
  if (await vowEmailVerified(env, rec.email)) {
    // Already confirmed. If the owner opened it elsewhere and has not chosen a password yet, the link (still in date)
    // offers that step again; it never signs anyone in.
    let setToken = null;
    if (rec.exp && Date.now() <= rec.exp && env.BLOG_KV) {
      try {
        const u = JSON.parse((await env.BLOG_KV.get("vow:user:" + rec.email)) || "null");
        if (u && u.passwordResetRequired) setToken = await vowIssueSetPassword(env, rec.email, redirect);
      } catch (err) { setToken = null; }
    }
    return jsonResponse(setToken ? { state: "set_password", setToken, redirect } : { state: "already", redirect }, 200, noStore);
  }
  if (rec.usedAt) return invalid();
  if (!rec.exp || Date.now() > rec.exp) return jsonResponse({ state: "expired", redirect }, 410, noStore);
  const conf = await vowConfirmAddress(request, env, { email: rec.email, sid: rec.sid, via: "link", redirect });
  if (!conf.ok) return conf.reason === "no_account" ? invalid() : jsonResponse({ state: "error" }, 503);
  try { await env.OIH_DB.prepare("UPDATE app_state SET value = ?, updated_at = ? WHERE key = ? AND value = ?").bind(JSON.stringify({ ...rec, usedAt: Date.now() }), Date.now(), key, raw).run(); } catch (err) { /* confirmed already; the token simply stays unspent */ }
  if (conf.locked) return jsonResponse({ state: "set_password", setToken: conf.setToken || null, redirect }, 200, noStore);
  return new Response(JSON.stringify({ state: "ok", redirect, signedIn: !!conf.cookie }), { status: 200, headers: { "content-type": "application/json", "cache-control": "no-store", ...(conf.cookie ? { "Set-Cookie": conf.cookie } : {}) } });
}
// POST /api/vow/change-email {newEmail}: only while unconfirmed (spec V6). Moves the account and this session,
// spends the old links, moves a pending Home Evaluation, updates the account's leads from the last 24 h, logs why,
// sends a new link.
async function handleVowChangeEmail(request, env) {
  if (!vowSameOriginJson(request)) return jsonResponse({ error: "bad_request" }, 403);
  const user = await getVowSessionUser(request, env);
  if (!user) return jsonResponse({ error: "sign_in_required" }, 401);
  if (!env.BLOG_KV || !env.OIH_DB) return jsonResponse({ error: "unavailable" }, 503);
  let body = {};
  try { body = await request.json(); } catch (err) { body = {}; }
  const oldEmail = String(user.email || "").toLowerCase();
  const newEmail = String((body && body.newEmail) || "").trim().toLowerCase();
  if (await vowEmailVerified(env, oldEmail)) return jsonResponse({ error: "verified" }, 409);
  if (newEmail && newEmail === oldEmail) return jsonResponse({ error: "same" }, 400);
  if (!newEmail || newEmail.length > 200 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(newEmail)) return jsonResponse({ error: "invalid" }, 400);
  if (await env.BLOG_KV.get("vow:user:" + newEmail)) return jsonResponse({ error: "taken", signInUrl: "/vow-access?tab=signin" }, 409);
  const raw = await env.BLOG_KV.get("vow:user:" + oldEmail);
  if (!raw) return jsonResponse({ error: "sign_in_required" }, 401);
  const rec = JSON.parse(raw);
  // The limit follows the account, not its current address (each change moves the address).
  if (await vowCountOver(env, "vow:vrl:chg:" + (rec.originalEmail || oldEmail), 3, 24 * 3600 * 1000)) return jsonResponse({ error: "rate_limited" }, 429);
  rec.originalEmail = rec.originalEmail || oldEmail;
  rec.email = newEmail;
  rec.emailChangedFrom = oldEmail;
  rec.emailChangedAt = Date.now();
  await env.BLOG_KV.put("vow:user:" + newEmail, JSON.stringify(rec));
  const sessionToken = getCookie(request, "vow_session");
  if (sessionToken) await env.BLOG_KV.put("vow:session:" + sessionToken, newEmail, { expirationTtl: VOW_SESSION_TTL_SECONDS });
  await env.BLOG_KV.delete("vow:user:" + oldEmail);
  try { await env.OIH_DB.prepare("DELETE FROM app_state WHERE key LIKE 'vow:verify:%' AND json_extract(value, '$.email') = ?").bind(oldEmail).run(); } catch (err) { /* best-effort */ }
  const heToken = await appStateGet(env, "vow:he:" + oldEmail);
  if (heToken) {
    try {
      const p = JSON.parse((await env.BLOG_KV.get("home_eval_pending:" + heToken)) || "null");
      if (p) { p.email = newEmail; await env.BLOG_KV.put("home_eval_pending:" + heToken, JSON.stringify(p), { expirationTtl: 172800 }); }
    } catch (err) { /* best-effort */ }
    await appStateSet(env, "vow:he:" + newEmail, heToken, { expirationTtl: 172800 });
    await appStateDelete(env, "vow:he:" + oldEmail);
  }
  try { await env.OIH_DB.prepare("UPDATE inquiries SET email = ? WHERE lower(email) = ? AND category IN ('vow_registration', 'home_evaluation') AND created_at >= ?").bind(newEmail, oldEmail, Date.now() - 24 * 3600 * 1000).run(); } catch (err) { /* best-effort */ }
  try { await logInquiryActivity(env, { email: newEmail, type: "vow_email_changed", detail: "Email corrected by the client from " + oldEmail + " to " + newEmail + " before confirming it. Follow Up Boss still has the old address (write-back is off): update it there by hand.", actor: "Website" }); } catch (err) { /* best-effort */ }
  const sent = await vowResendForAccount(request, env, { ...user, email: newEmail }, { redirect: body && body.redirect, context: heToken ? "home_evaluation" : body && body.context });
  return jsonResponse({ ok: true, maskedEmail: vowMaskEmail(newEmail), sent: !!sent.ok, sendError: sent.ok ? null : sent.reason || "send_failed" });
}
function renderVowVerifyPage(chrome) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<meta name="referrer" content="no-referrer" />
<title>Confirm your email &mdash; ${SITE_NAME}</title>
${chrome.headExtra}
<style>
${VOW_ACCESS_PAGE_CSS}</style>
</head>
<body>
${chrome.header}
<div style="height:68px" aria-hidden="true"></div>
<div class="wrap" style="max-width:520px;">
  <div id="vv-box" role="status" aria-live="polite"><p class="sub" style="text-align:center;">${escapeHtml(VOW_HYGIENE_PAGE_COPY.verify_working)}</p></div>
</div>
${chrome.footer}
<script>${VOW_VERIFY_PAGE_JS}</script>
</body>
</html>`;
}
'''.replace("__MAIL__", json.dumps(MAIL, ensure_ascii=False)).replace("__HAI__", json.dumps(HAI_UNVERIFIED, ensure_ascii=False))

# The shared client module: the V3 card, the V2 inbox state, the V6 change sheet, polling, the admin pill.
CLIENT_JS = '''(function () {
  if (window.__oihVerify) return;
  var C = __COPY__;
  function esc(s) { return String(s == null ? '' : s).split('&').join('&amp;').split('<').join('&lt;').split('>').join('&gt;').split('"').join('&quot;'); }
  function t(k, v) { var s = C[k] || ''; if (v) for (var n in v) s = s.split('{' + n + '}').join(v[n]); return s; }
  function post(url, body) {
    return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { status: r.status, data: d || {} }; }); });
  }
  function session() { return fetch('/api/vow/session', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.json(); }); }
  // v.inbox.limited: minutes under an hour, else hours; one / other.
  function limitedText(sec) {
    var s = Math.max(1, sec || 60);
    if (s < 3600) { var m = Math.ceil(s / 60); return m === 1 ? C.inbox_limited_min_one : t('inbox_limited_min_other', { n: String(m) }); }
    var hr = Math.ceil(s / 3600);
    return hr === 1 ? C.inbox_limited_hours_one : t('inbox_limited_hours_other', { n: String(hr) });
  }
  var PILL = 'display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;border-radius:980px;font:inherit;font-size:15px;font-weight:500;cursor:pointer;box-sizing:border-box;';
  var PRIMARY = PILL + 'background:#1d1d1f;color:#ffffff;border:1px solid #1d1d1f;';
  var SECOND = PILL + 'background:#ffffff;color:#1d1d1f;border:1px solid #d2d2d7;';
  var TEXTBTN = 'display:inline-flex;align-items:center;min-height:44px;padding:0;border:none;background:none;font:inherit;font-size:15px;color:#1d1d1f;text-decoration:underline;text-underline-offset:3px;cursor:pointer;';
  var H = 'margin:0 0 8px 0;font-size:21px;font-weight:600;color:#1d1d1f;letter-spacing:-0.01em;';
  var P = 'margin:0 0 14px 0;font-size:15px;line-height:1.55;color:#6e6e73;';
  function mount(box, o) {
    if (!box) return null;
    o = o || {};
    var st = { mode: o.mode || 'gate', masked: o.maskedEmail || '', send: o.sendState || '', wait: 0, retry: 0, email: '', err: '', context: o.context || '', he: !!o.homeEval, noAccount: !!o.noAccount };
    var timer = null, poll = null, pollUntil = 0, doneAt = 0;
    function go() { if (o.onVerified) o.onVerified(); else if (o.redirect) window.location.href = o.redirect; }
    function render() {
      var h = '<div class="oih-verify" data-mode="' + st.mode + '" style="text-align:left;">';
      if (st.mode === 'done') {
        h += '<p style="' + H + '">' + esc(C.inbox_done) + '</p>';
      } else if (st.mode === 'signedout') {
        h += '<p role="status" style="' + P + 'color:#1d1d1f;">' + esc(C.setpw_signed_out) + '</p>';
        h += '<a href="/vow-access?tab=signin&amp;redirect=' + esc(encodeURIComponent(o.redirect || '/search')) + '" style="' + PRIMARY + 'text-decoration:none;">' + esc(C.change_err_taken_link) + '</a>';
      } else if (st.mode === 'noaccount') {
        h += '<p style="' + P + 'color:#1d1d1f;">' + esc(C.he_saved_no_account) + '</p>';
        h += '<p style="' + P + '">' + esc(C.reg_limited) + '</p>';
      } else if (st.mode === 'change') {
        h += '<p style="' + H + '">' + esc(t('change_question', { email: st.email || st.masked })) + '</p>';
        h += '<label for="oih-v-new" style="display:block;font-size:12px;font-weight:600;letter-spacing:0.04em;color:#6e6e73;margin:0 0 6px 0;">' + esc(C.change_label) + '</label>';
        h += '<input id="oih-v-new" type="email" autocomplete="email" value="' + esc(st.email) + '" style="width:100%;box-sizing:border-box;min-height:48px;font-size:16px;padding:10px 14px;border:1px solid #d2d2d7;border-radius:12px;margin:0 0 12px 0;" />';
        if (st.err) h += '<p role="alert" style="' + P + 'color:#b3261e;">' + st.err + '</p>';
        h += '<div style="display:flex;flex-wrap:wrap;gap:10px;"><button type="button" data-v="change-send" style="' + PRIMARY + '">' + esc(C.change_btn) + '</button><button type="button" data-v="change-cancel" style="' + SECOND + '">' + esc(C.change_cancel) + '</button></div>';
      } else if (st.mode === 'gate') {
        h += '<p style="font-size:12px;font-weight:600;letter-spacing:0.08em;color:#6e6e73;margin:0 0 8px 0;">' + esc(C.gate_eyebrow) + '</p>';
        h += '<p style="' + H + '">' + esc(o.title || C.gate_title) + '</p>';
        h += '<p style="' + P + '">' + esc(t('gate_body', { maskedEmail: st.masked })) + '</p>';
        h += '<button type="button" data-v="send" style="' + PRIMARY + '">' + esc(C.gate_send) + '</button>';
        h += '<div><button type="button" data-v="change" style="' + TEXTBTN + 'margin-top:6px;">' + esc(C.gate_change) + '</button></div>';
      } else {
        var failed = st.send === 'failed', limited = st.send === 'limited';
        if (st.he && failed) h += '<p style="' + P + 'color:#1d1d1f;">' + esc(C.he_email_failed) + '</p>';
        else {
          h += '<p style="' + H + '">' + esc(C.inbox_title) + '</p>';
          h += '<p style="' + P + '">' + esc(t('inbox_body', { maskedEmail: st.masked })) + '</p>';
          h += '<p style="' + P + '">' + esc(C.inbox_junk) + '</p>';
        }
        if (failed && !st.he) h += '<p role="alert" style="' + P + 'color:#1d1d1f;">' + esc(C.inbox_failed) + '</p>';
        if (limited) h += '<p role="alert" style="' + P + 'color:#1d1d1f;">' + esc(limitedText(st.retry || st.wait)) + '</p>';
        if (st.send === 'again') h += '<p role="status" style="' + P + 'color:#1d1d1f;">' + esc(C.inbox_sent_again) + '</p>';
        var label = st.wait > 0 ? t('inbox_resend_wait', { s: String(st.wait) }) : (st.he ? C.he_resend : C.inbox_resend);
        h += '<div aria-live="off" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;"><button type="button" data-v="send" style="' + (st.he && failed ? PRIMARY : SECOND) + '"' + (st.wait > 0 ? ' disabled aria-disabled="true" aria-label="' + esc(t('inbox_resend_wait_sr', { s: String(st.wait) })) + '"' : '') + '>' + esc(label) + '</button></div>';
        h += '<div><button type="button" data-v="change" style="' + TEXTBTN + 'margin-top:6px;">' + esc(st.he ? C.he_change : C.inbox_change) + '</button></div>';
        if (!st.he) h += '<div><a href="' + esc(o.continueUrl || o.redirect || '/search') + '" style="' + TEXTBTN + '">' + esc(C.inbox_continue) + '</a></div>';
      }
      h += '</div>';
      box.innerHTML = h;
      var inp = box.querySelector('#oih-v-new');
      if (inp && inp.select) { try { inp.focus(); inp.select(); } catch (e) { /* focus is optional */ } }
    }
    function tick() {
      if (timer) clearInterval(timer);
      if (st.wait <= 0) return;
      // Only the button label changes each second (no re-render: focus and screen readers are left alone).
      timer = setInterval(function () {
        st.wait -= 1;
        if (st.wait <= 0) { st.wait = 0; clearInterval(timer); timer = null; }
        var b = st.mode === 'inbox' && box.querySelector ? box.querySelector('[data-v="send"]') : null;
        if (!b) return;
        // The visible count changes every second; the spoken label (v.inbox.resend_wait_sr) every 10 seconds.
        if (st.wait > 0) { b.textContent = t('inbox_resend_wait', { s: String(st.wait) }); if (st.wait % 10 === 0) b.setAttribute('aria-label', t('inbox_resend_wait_sr', { s: String(st.wait) })); }
        else { b.textContent = st.he ? C.he_resend : C.inbox_resend; b.disabled = false; b.removeAttribute('aria-disabled'); b.removeAttribute('aria-label'); }
      }, 1000);
    }
    function done() {
      if (doneAt) return;
      doneAt = Date.now();
      if (timer) clearInterval(timer);
      if (poll) clearInterval(poll);
      st.mode = 'done';
      render();
      setTimeout(go, 1400);
    }
    function check() {
      if (doneAt) return;
      if (Date.now() > pollUntil) { if (poll) clearInterval(poll); return; }
      session().then(function (d) {
        if (d && d.emailVerified) { done(); return; }
        // Confirmed in another browser (QA 1): this one was signed out; say so, stop polling.
        if (d && d.signedOut) { if (poll) clearInterval(poll); if (timer) clearInterval(timer); st.mode = 'signedout'; render(); }
      }).catch(function () { /* try again later */ });
    }
    function startPoll() {
      pollUntil = Date.now() + 15 * 60 * 1000;
      if (poll) clearInterval(poll);
      poll = setInterval(check, 10000);
    }
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && st.mode === 'inbox') check(); });
    function send() {
      var again = st.mode === 'inbox';
      post('/api/vow/verify/send', { redirect: o.redirect || '', context: st.context }).then(function (res) {
        if (res.data && (res.data.already || res.data.verified)) { done(); return; }
        if (res.status === 429) { st.send = 'limited'; st.retry = res.data.retryAfter || 60; st.wait = Math.min(st.retry, 3600); }
        else if (res.data && res.data.ok) { st.send = again ? 'again' : 'sent'; if (res.data.maskedEmail) st.masked = res.data.maskedEmail; st.wait = res.data.cooldown || 60; }
        else st.send = 'failed';
        st.mode = 'inbox';
        tick(); startPoll(); render();
      }).catch(function () { st.send = 'failed'; st.mode = 'inbox'; render(); });
    }
    function openChange() {
      session().then(function (d) { st.email = (d && d.email) || ''; st.err = ''; st.prev = st.mode; st.mode = 'change'; render(); }).catch(function () { st.mode = 'change'; render(); });
    }
    function sendChange() {
      var inp = box.querySelector('#oih-v-new');
      var v = inp ? String(inp.value || '').trim() : '';
      post('/api/vow/change-email', { newEmail: v, redirect: o.redirect || '', context: st.context }).then(function (res) {
        var e = res.data && res.data.error;
        if (res.data && res.data.ok) { st.masked = res.data.maskedEmail || st.masked; st.send = res.data.sent ? 'sent' : 'failed'; st.wait = res.data.sent ? 60 : 0; st.mode = 'inbox'; tick(); startPoll(); render(); return; }
        st.email = v;
        st.err = e === 'taken' ? esc(C.change_err_taken) + ' <a href="/vow-access?tab=signin" style="color:#1d1d1f;">' + esc(C.change_err_taken_link) + '</a>' : esc(e === 'verified' ? C.change_err_verified : e === 'rate_limited' ? C.change_err_limited : e === 'same' ? C.change_err_same : C.change_err_invalid);
        render();
      }).catch(function () { st.err = esc(C.change_err_invalid); render(); });
    }
    box.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('[data-v]') : null;
      if (!b || b.disabled) return;
      var a = b.getAttribute('data-v');
      if (a === 'send') send();
      else if (a === 'change') openChange();
      else if (a === 'change-send') sendChange();
      else if (a === 'change-cancel') { st.mode = st.prev || 'gate'; st.err = ''; render(); }
    });
    if (st.mode === 'inbox') { if (st.send === 'sent') st.wait = 60; tick(); startPoll(); }
    if (st.mode === 'signedout' || st.mode === 'noaccount') { render(); return { send: send, state: st }; }
    render();
    return { send: send, state: st };
  }
  // Home Evaluation pending screen (spec V4): the combined link went out (or not).
  function homeEval(container, pendingRoot, data) {
    if (!container) return null;
    var failed = data && data.emailSent === false;
    // QA 3: sign-up refused by the per-connection cap; the evaluation was still saved as a lead.
    if (data && data.noAccount) {
      if (pendingRoot) Array.prototype.slice.call(pendingRoot.querySelectorAll('p')).forEach(function (p) { if (!container.contains(p)) p.style.display = 'none'; });
      return mount(container, { mode: 'noaccount', homeEval: true });
    }
    if (failed && pendingRoot) Array.prototype.slice.call(pendingRoot.querySelectorAll('p')).forEach(function (p) { if (!container.contains(p)) p.style.display = 'none'; });
    return mount(container, { mode: 'inbox', homeEval: true, context: 'home_evaluation', maskedEmail: (data && data.maskedEmail) || '', sendState: failed ? (data.emailError === 'rate_limited' ? 'limited' : 'failed') : 'sent', onVerified: function () { window.location.href = '/client-portal'; } });
  }
  // "Signed in as admin" (spec section 5): sold data shown by an admin session with no VOW session.
  function adminPill(container) {
    if (!container) return;
    session().then(function (d) {
      if (d && d.loggedIn) return;
      if (container.querySelector && container.querySelector('.oih-admin-pill')) return;
      var s = document.createElement('span');
      s.className = 'oih-admin-pill';
      s.setAttribute('style', 'display:inline-block;margin:6px 0 10px 0;padding:2px 10px;border-radius:980px;background:#f5f5f7;color:#6e6e73;font-size:12px;font-weight:600;letter-spacing:0.02em;');
      s.textContent = C.admin_pill;
      s.setAttribute('title', C.admin_pill_title);
      if (container.firstChild) container.insertBefore(s, container.firstChild); else container.appendChild(s);
    }).catch(function () { /* no pill */ });
  }
  window.__oihVerify = { mount: mount, homeEval: homeEval, adminPill: adminPill, copy: C, esc: esc };
})();
'''.replace("__COPY__", js_json(COPY))
assert "\\" not in CLIENT_JS and "`" not in CLIENT_JS and "${" not in CLIENT_JS

PAGE_JS = '''(function () {
  var C = window.__oihVerifyCopy || {};
  var box = document.getElementById('vv-box');
  var qs = new URLSearchParams(window.location.search);
  var token = qs.get('token') || '';
  var setToken = qs.get('set') || '';
  try { if (window.history && window.history.replaceState) window.history.replaceState(null, '', '/vow-access/verify'); } catch (e) { /* keep going */ }
  function esc(s) { return String(s == null ? '' : s).split('&').join('&amp;').split('<').join('&lt;').split('>').join('&gt;').split('"').join('&quot;'); }
  var H = 'margin:0 0 10px 0;font-size:24px;font-weight:600;color:#1d1d1f;text-align:center;';
  var P = 'margin:0 0 18px 0;font-size:15px;line-height:1.55;color:#6e6e73;text-align:center;';
  var PILL = 'display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;border-radius:980px;font:inherit;font-size:15px;font-weight:500;cursor:pointer;background:#1d1d1f;color:#ffffff;border:1px solid #1d1d1f;text-decoration:none;';
  var LINK = 'display:inline-flex;align-items:center;min-height:44px;padding:0 6px;border:none;background:none;font:inherit;font-size:15px;color:#1d1d1f;text-decoration:underline;text-underline-offset:3px;cursor:pointer;';
  function safe(u) { return typeof u === 'string' && u.charAt(0) === '/' && u.charAt(1) !== '/' ? u : '/search'; }
  // QA 1: the link was opened in a browser other than the one that signed up; the owner chooses a password here.
  function showSetPassword(st, dest) {
    if (!st) {
      box.innerHTML = '<p style="' + H + '">' + esc(C.setpw_title) + '</p><p style="' + P + '">' + esc(C.setpw_err_link) + '</p><p style="text-align:center;"><a href="/vow-access?tab=signin&amp;forgot=1" style="' + PILL + '">' + esc(C.setpw_err_link_btn) + '</a></p>';
      return;
    }
    var h = '<form id="vv-set" novalidate style="text-align:left;">';
    h += '<p style="' + H + '">' + esc(C.setpw_title) + '</p><p style="' + P + '">' + esc(C.setpw_why) + '</p>';
    h += '<label for="vv-pw" style="display:block;font-size:12px;font-weight:600;letter-spacing:0.04em;color:#6e6e73;margin:0 0 6px 0;">' + esc(C.setpw_label) + '</label>';
    h += '<div style="display:flex;gap:8px;align-items:center;"><input id="vv-pw" type="password" autocomplete="new-password" minlength="8" aria-describedby="vv-pw-hint vv-pw-err" style="flex:1;min-width:0;box-sizing:border-box;min-height:48px;font-size:16px;padding:10px 14px;border:1px solid #d2d2d7;border-radius:12px;" />';
    h += '<button type="button" id="vv-pw-toggle" aria-controls="vv-pw" aria-pressed="false" style="' + LINK + '">' + esc(C.setpw_show) + '</button></div>';
    h += '<p id="vv-pw-hint" style="margin:6px 0 0 0;font-size:13px;color:#6e6e73;">' + esc(C.setpw_hint) + '</p>';
    h += '<p id="vv-pw-err" role="alert" style="margin:8px 0 0 0;font-size:14px;color:#b3261e;"></p>';
    h += '<p style="margin:18px 0 0 0;"><button type="submit" id="vv-pw-save" style="' + PILL + 'width:100%;">' + esc(C.setpw_btn) + '</button></p></form>';
    box.innerHTML = h;
    var inp = document.getElementById('vv-pw'), err = document.getElementById('vv-pw-err'), btn = document.getElementById('vv-pw-save'), tog = document.getElementById('vv-pw-toggle');
    tog.addEventListener('click', function () {
      var showing = inp.getAttribute('type') === 'text';
      inp.setAttribute('type', showing ? 'password' : 'text');
      tog.textContent = showing ? C.setpw_show : C.setpw_hide;
      tog.setAttribute('aria-pressed', showing ? 'false' : 'true');
    });
    document.getElementById('vv-set').addEventListener('submit', function (ev) {
      ev.preventDefault();
      err.textContent = '';
      var pw = String(inp.value || '');
      if (pw.length < 8) { err.textContent = C.setpw_err_short; inp.focus(); return; }
      btn.disabled = true; btn.textContent = C.setpw_working;
      fetch('/api/vow/set-password', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: st, password: pw }) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { status: r.status, data: d || {} }; }); })
        .then(function (res) {
          if (res.data && res.data.ok) {
            var to = safe(res.data.redirect || dest);
            box.innerHTML = '<p role="status" style="' + H + '">' + esc(C.setpw_ok) + '</p><p style="text-align:center;"><a href="' + esc(to) + '" style="' + PILL + '">' + esc(C.verify_continue) + '</a></p>';
            setTimeout(function () { window.location.href = to; }, 1400);
            return;
          }
          var e = res.data && res.data.error;
          btn.disabled = false; btn.textContent = C.setpw_btn;
          if (e === 'weak_password') err.textContent = C.setpw_err_short;
          else if (e === 'same_password') err.textContent = C.setpw_err_same;
          else if (e === 'invalid' || e === 'expired') showSetPassword('', dest);
          else err.textContent = C.setpw_err_save;
        })
        .catch(function () { btn.disabled = false; btn.textContent = C.setpw_btn; err.textContent = C.setpw_err_save; });
    });
    try { inp.focus(); } catch (e) { /* focus is optional */ }
  }
  function show(state, data) {
    var dest = safe(data && data.redirect);
    var h = '';
    if (state === 'set_password') { showSetPassword((data && data.setToken) || '', dest); return; }
    if (state === 'ok' || state === 'already') {
      h += '<p style="' + H + '">' + esc(state === 'ok' ? C.verify_ok_title : C.verify_already) + '</p>';
      if (state === 'ok') h += '<p style="' + P + '">' + esc(C.verify_ok_body) + '</p>';
      h += '<p style="text-align:center;"><a href="' + esc(dest) + '" style="' + PILL + '">' + esc(C.verify_continue) + '</a></p>';
      box.innerHTML = h;
      if (state === 'ok') setTimeout(function () { window.location.href = dest; }, 1400);
      return;
    }
    if (state === 'expired' || state === 'invalid') {
      h += '<p style="' + H + '">' + esc(state === 'expired' ? C.verify_expired_title : C.verify_invalid_title) + '</p>';
      h += '<p style="' + P + '">' + esc(state === 'expired' ? C.verify_expired_body : C.verify_invalid_body) + '</p>';
      h += '<p style="text-align:center;"><button type="button" id="vv-new" style="' + PILL + '">' + esc(C.verify_expired_btn) + '</button></p><p id="vv-hint" style="' + P + 'display:none;"></p><div id="vv-mount"></div>';
      box.innerHTML = h;
      fetch('/api/vow/session', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (s) {
        var hint = document.getElementById('vv-hint');
        if (hint && (!s || !s.loggedIn)) { hint.textContent = C.verify_signin_first; hint.style.display = ''; }
      }).catch(function () { /* no hint */ });
      document.getElementById('vv-new').addEventListener('click', function () {
        fetch('/api/vow/session', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (s) {
          if (!s || !s.loggedIn) { window.location.href = '/vow-access?tab=signin&redirect=' + encodeURIComponent('/vow-access?verify=1'); return; }
          if (s.emailVerified) { show('already', { redirect: dest }); return; }
          document.getElementById('vv-new').style.display = 'none';
          var m = window.__oihVerify && window.__oihVerify.mount(document.getElementById('vv-mount'), { mode: 'gate', maskedEmail: s.maskedEmail || '', redirect: dest });
          if (m) m.send();
        }).catch(function () { show('error'); });
      });
      return;
    }
    box.innerHTML = '<p style="' + H + '">' + esc(C.verify_error) + '</p>';
  }
  if (setToken) { showSetPassword(/^[0-9a-f]{64}$/.test(setToken) ? setToken : '', '/client-portal'); return; }
  if (!/^[0-9a-f]{64}$/.test(token)) { show('invalid'); return; }
  // QA 7 + fix 1: opening the link confirms nothing. Only a tap on the button posts the token, so a mail scanner that
  // runs this script never confirms the address, never locks the password and never ends a session.
  box.innerHTML = '<p style="' + H + '">' + esc(C.verify_confirm_title) + '</p><p style="' + P + '">' + esc(C.verify_confirm_lead) + '</p>'
    + '<p style="text-align:center;margin:0;"><button type="button" id="vv-confirm" style="' + PILL + 'min-width:220px;">' + esc(C.verify_confirm_btn) + '</button></p>';
  var cb = document.getElementById('vv-confirm');
  cb.addEventListener('click', function () {
    if (cb.disabled) return;
    cb.disabled = true; cb.setAttribute('aria-busy', 'true'); cb.textContent = C.verify_working;
    fetch('/api/vow/verify', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: token }) })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (d) { show(d && d.state ? d.state : 'error', d); })
      .catch(function () { show('error'); });
  });
  try { cb.focus(); } catch (e) { /* focus is optional */ }
})();
'''
assert "\\" not in PAGE_JS and "`" not in PAGE_JS and "${" not in PAGE_JS

CONSTS = (
    "// VOW hygiene client module (spec V2/V3/V6), injected on every public page with the other site extras.\n"
    "const VOW_HYGIENE_PAGE_COPY = " + js_json(COPY) + ";\n"
    "const VOW_VERIFY_CLIENT_JS = " + json.dumps(CLIENT_JS, ensure_ascii=False) + ";\n"
    "const VOW_VERIFY_PAGE_JS = 'window.__oihVerifyCopy = ' + JSON.stringify(VOW_HYGIENE_PAGE_COPY) + ';' + " + json.dumps(PAGE_JS, ensure_ascii=False) + ";\n"
    "const VOW_VERIFY_SCRIPT_HTML = '<script>' + VOW_VERIFY_CLIENT_JS + '</script>';\n"
)

# ---- Hunks ------------------------------------------------------------------------------------------------------
SEARCH_OLD = '  if (criteria.transactionType === "sold") {\n    const vowUser = await getVowSessionUser(request, env);\n    if (!vowUser) {\n      return new Response(JSON.stringify({ error: "sign_in_required", signInUrl: "/vow-access?redirect=/search", reason: "Sold prices are available to clients with a free account." }), { status: 401, headers: { "content-type": "application/json" } });\n    }\n    if (vowPasswordStaleForSoldData(vowUser)) {\n      return new Response(JSON.stringify({ error: "password_refresh_required", signInUrl: "/vow-access?redirect=/search", reason: "Sold prices need a password set within the last 90 days — please refresh yours." }), { status: 401, headers: { "content-type": "application/json" } });\n    }\n'
SEARCH_NEW = '''  if (criteria.transactionType === "sold") {
    // VOW hygiene: one shared check (signed in -> email confirmed -> password fresh); an admin session passes.
    const vowAccess = await vowSoldAccess(request, env);
    if (!vowAccess.ok) return vowSoldRefusal(vowAccess, "/search");
'''

HE_OLD = '    const isFreshSignup = !!(vowUser.createdAt && Date.now() - vowUser.createdAt < 15 * 60 * 1000);\n    if (isFreshSignup && env.BLOG_KV && env.RESEND_API_KEY) {\n      try {\n        await env.BLOG_KV.put(\n          `home_eval_pending:${token}`,\n          JSON.stringify({ estimate, comps, soldComps, address, isLand, vowAuthenticated: soldDataActive, cmaReportUrl, createdAt: Date.now() }),\n          { expirationTtl: 172800 } // 48 hours\n        );\n        await sendBrandedEmail(env, {\n          to: email,\n          subject: "Confirm your email to see your home\'s value — Ottawa Ideal Homes",\n          heading: "Your estimate is ready",\n          preheader: `Confirm your email to see the estimated value of ${address}.`,\n          bodyHtml: `<p style="margin:0 0 12px 0;">We\'ve prepared an estimated value for <strong>${escapeHtml(address)}</strong>. To protect your privacy and keep this estimate just for you, please confirm your email address to view it.</p><p style="margin:0;">This link is valid for 48 hours.</p>`,\n          ctaText: "Confirm & See My Home\'s Value",\n          ctaUrl: `${SITE_URL}/home-evaluation/confirm?token=${token}`,\n        });\n        return new Response(JSON.stringify({ pendingVerification: true, email }), { headers: { "content-type": "application/json" } });\n      } catch (err) {\n        // fall through to the direct-reveal path below if the gate itself couldn\'t be set up —\n        // a visitor who already gave real contact info should still get SOME result.\n      }\n    }\n'
HE_NEW = '''    // VOW hygiene (spec V4): the reveal keys on a confirmed email, not on the account's age. The lead was saved above.
    // An unconfirmed visitor always gets the pending screen; the emailed "Confirm & see my home's value" link is the
    // verification link. If it cannot be sent, HOME_EVAL_EMAIL_FAIL_MODE decides (Q2).
    if (!(await vowEmailVerified(env, email))) {
      let heStored = false;
      let heSent = { ok: false, error: "not_stored" };
      if (env.BLOG_KV) {
        try {
          await env.BLOG_KV.put(`home_eval_pending:${token}`, JSON.stringify({ estimate, comps, soldComps, address, isLand, vowAuthenticated: soldDataActive, cmaReportUrl, email, sid: await vowSessionSid(getCookie(request, "vow_session")), createdAt: Date.now() }), { expirationTtl: 172800 });
          heStored = true;
        } catch (err) { heStored = false; }
      }
      if (heStored) {
        await appStateSet(env, "vow:he:" + String(email).toLowerCase(), token, { expirationTtl: 172800 });
        const lim = await vowSendAllowed(request, env, email, { account: false });
        heSent = lim.ok ? await vowSendHomeEvalEmail(env, { email, address, token }) : { ok: false, error: "rate_limited" };
        if (!heSent || !heSent.ok) console.error("[home-eval] confirm email not sent: " + (heSent && heSent.error));
      }
      if ((heSent && heSent.ok) || HOME_EVAL_EMAIL_FAIL_MODE !== "reveal") {
        return new Response(JSON.stringify({ pendingVerification: true, email, maskedEmail: vowMaskEmail(email), emailSent: !!(heSent && heSent.ok), emailError: heSent && heSent.ok ? null : heSent && heSent.error === "rate_limited" ? "rate_limited" : "failed", leadSaved: !!inquiryRowId }), { headers: { "content-type": "application/json" } });
      }
    }
'''

CONFIRM_OLD = 'async function handleHomeEvaluationConfirm(request, env) {\n  const url = new URL(request.url);\n  const token = url.searchParams.get("token");\n  if (!token || !env.BLOG_KV) return jsonResponse({ error: "invalid_or_expired" }, 404);\n  const raw = await env.BLOG_KV.get(`home_eval_pending:${token}`);\n  if (!raw) return jsonResponse({ error: "invalid_or_expired" }, 404);\n  const data = JSON.parse(raw);\n  return jsonResponse(data);\n}\n'
CONFIRM_NEW = '''async function handleHomeEvaluationConfirm(request, env) {
  const url = new URL(request.url);
  // VOW hygiene (spec V4, QA 1 + 7 + final): the link went only to the account's address. Opening it (GET) changes
  // nothing and never creates or returns a set-password link: while the address is unconfirmed, or confirmed but still
  // owing a password, the page gets { confirmRequired } and shows a button. Only the tap (POST, JSON, this site only)
  // confirms, or re-offers "choose a password". Tapped in the browser that asked for the evaluation: signed in on a
  // fresh session. Anywhere else: every session ends and the report offers "choose a password". Confirmed with a
  // password: opening the link shows the report as before (no sign-in).
  const isTap = request.method === "POST";
  if (isTap && !vowSameOriginJson(request)) return jsonResponse({ error: "bad_request" }, 403);
  let token = url.searchParams.get("token");
  if (isTap) {
    let b = {};
    try { b = await request.json(); } catch (err) { b = {}; }
    token = typeof (b && b.token) === "string" ? b.token : "";
  }
  if (!token || !env.BLOG_KV) return jsonResponse({ error: "invalid_or_expired" }, 404);
  const raw = await env.BLOG_KV.get(`home_eval_pending:${token}`);
  if (!raw) return jsonResponse({ error: "invalid_or_expired" }, 404);
  const data = JSON.parse(raw);
  const noStore = { "cache-control": "no-store" };
  let heCookie = null;
  let heSetToken = null;
  if (data.email) {
    const heEmail = String(data.email).toLowerCase();
    let heUser = null;
    try { heUser = JSON.parse((await env.BLOG_KV.get("vow:user:" + heEmail)) || "null"); } catch (err) { heUser = null; }
    if (heUser) {
      const heVerified = await vowEmailVerified(env, heEmail);
      if (!isTap && (!heVerified || heUser.passwordResetRequired)) return jsonResponse({ confirmRequired: true }, 200, noStore);
      if (!heVerified) {
        const conf = await vowConfirmAddress(request, env, { email: heEmail, sid: data.sid, via: "home_eval_link", redirect: "/client-portal" });
        if (!conf.ok) return jsonResponse({ error: "confirm_failed" }, 503, noStore);
        heCookie = conf.cookie;
        heSetToken = conf.setToken;
      } else if (isTap && heUser.passwordResetRequired) {
        heSetToken = await vowIssueSetPassword(env, heEmail, "/client-portal");
      }
    }
    delete data.email;
  }
  delete data.sid;
  if (heSetToken) data.setPasswordUrl = "/vow-access/verify?set=" + heSetToken;
  return new Response(JSON.stringify(data), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...(heCookie ? { "Set-Cookie": heCookie } : {}) } });
}
'''

REG_LIMIT = '''  // VOW hygiene (spec V7 + QA 3/4): 5 new accounts per connection per hour; a Home Evaluation sign-up has its own cap of
  // 30 (open-house tablet, show booth). The lead is always recorded; only the account is not created. Over the Home
  // Evaluation cap the answer carries a lead token, so the evaluation itself is still captured as a lead. If the counter
  // cannot be read: a Home Evaluation sign-up goes ahead (lead capture first); any other sign-up is refused.
  const vowRegIp = request.headers.get("CF-Connecting-IP") || "unknown";
  const vowRegHe = !!(body && body.context === "home_evaluation");
  const vowRegState = await vowCountState(env, (vowRegHe ? "vow:vrl:reg-he:" : "vow:vrl:reg:") + vowRegIp, vowRegHe ? 30 : 5, 3600 * 1000);
  if (vowRegState === "error") console.error("[vow-hygiene] sign-up limit check unavailable (" + (vowRegHe ? "home evaluation, allowed" : "refused") + ")");
  if (vowRegState === "over" || (vowRegState === "error" && !vowRegHe)) {
    const why = vowRegState === "over" ? "the sign-ups-per-connection limit was reached" : "the sign-up limit check was unavailable (a temporary database problem)";
    try {
      await recordInquiry(env, { category: "vow_registration", name, email, phone, message: "Tried to register for sold-price (VOW) access" + (vowRegHe ? " from the Home Evaluation" : "") + ", but " + why + ", so no account was created.", source: "OIH Website — VOW Registration", fubType: "Registration", consentMarketing });
    } catch (err) { /* best-effort, as for every registration */ }
    const leadToken = vowRegHe ? await vowIssueHomeEvalLead(env, { name, email, phone }) : null;
    return jsonResponse({ error: "rate_limited", ...(vowRegHe ? { homeEvaluation: true, leadToken } : {}) }, 429);
  }
'''
REG_SEND = '''  // VOW hygiene (spec V1): the account and the lead are saved; now the verification link (never blocks the above).
  // Inside Home Evaluation the combined "Confirm & see my home's value" email does this job instead.
  let vowRegSend = "skipped";
  if (!(body && body.context === "home_evaluation")) {
    try {
      const sent = await vowIssueVerifyLink(request, env, { email, name, redirect: body && body.redirect, account: true, sid: await vowSessionSid(token) });
      vowRegSend = sent.ok ? "sent" : sent.reason === "rate_limited" ? "rate_limited" : "failed";
    } catch (err) { vowRegSend = "failed"; }
  }
'''

ROUTES = '''    if (url.pathname === "/api/vow/verify/send" && request.method === "POST") return handleVowVerifySend(request, env);
    if (url.pathname === "/api/vow/verify" && request.method === "POST") return handleVowVerify(request, env);
    if (url.pathname === "/api/vow/change-email" && request.method === "POST") return handleVowChangeEmail(request, env);
    if (url.pathname === "/api/vow/set-password" && request.method === "POST") return handleVowSetPassword(request, env);
    if (url.pathname === "/api/home-evaluation/confirm" && request.method === "POST") return handleHomeEvaluationConfirm(request, env);
'''
PAGE_ROUTE = '''    if (url.pathname === "/vow-access/verify") {
      return new Response(renderVowVerifyPage(chrome), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" } });
    }
'''

VOW_PANEL = '''  <div class="panel" id="panel-verify">
    <div id="verify-mount" style="padding:8px 0 24px 0;"></div>
  </div>
'''
VOW_PAGE_JS = '''  // VOW hygiene (spec V1/V2/V3): after sign-up "Check your inbox" stays on screen (no auto-redirect); after sign-in an
  // unconfirmed visitor on the way to sold data meets the confirm card; ?verify=1 opens it directly.
  function vowDestNow() { try { var a = document.querySelector && document.querySelector('#panel-success a'); return (a && a.getAttribute('href')) || '/search'; } catch (e) { return '/search'; } }
  function vowIsSoldDest(p) { return p.indexOf('/search?mlsId=') === 0 || p.indexOf('transactionType=sold') !== -1 || p.indexOf('/home-evaluation/confirm') === 0; }
  function showVerify(info) {
    Object.keys(panels).forEach(function (k) { panels[k].classList.remove('active'); });
    tabs.forEach(function (x) { x.classList.remove('active'); });
    document.getElementById('panel-verify').classList.add('active');
    Array.prototype.slice.call(document.querySelectorAll ? document.querySelectorAll('.tabs, .vow-' + 'listing-context') : []).forEach(function (el) { el.style.display = 'none'; });
    var vowDest = vowDestNow();
    if (window.__oihVerify) window.__oihVerify.mount(document.getElementById('verify-mount'), { mode: info.mode || 'gate', maskedEmail: info.maskedEmail || '', sendState: info.sendState || '', redirect: vowDest, continueUrl: vowDest });
  }
  function vowAfterSignIn() {
    fetch('/api/vow/session', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (s) {
      if (s && s.loggedIn && s.emailVerified === false && vowIsSoldDest(vowDestNow())) showVerify({ mode: 'gate', maskedEmail: s.maskedEmail });
      else showSuccess();
    }).catch(function () { showSuccess(); });
  }
'''
VOW_PAGE_TAIL = '''  var vowWantsVerify = false;
  try { vowWantsVerify = new URLSearchParams(window.location.search).get('verify') === '1'; } catch (e) { vowWantsVerify = false; }
  fetch('/api/vow/session', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (s) {
    if (vowWantsVerify && s && s.loggedIn && s.emailVerified === false) { showVerify({ mode: 'gate', maskedEmail: s.maskedEmail }); return; }
    // QA 1 / v.setpw.signed_out: this browser's session was ended when the address was confirmed elsewhere.
    if (s && s.signedOut && panels.login && !document.getElementById('vow-signed-out')) {
      tabs.forEach(function (x) { if (x.getAttribute('data-tab') === 'login' && !x.classList.contains('active')) x.click(); });
      var so = document.createElement('p');
      so.id = 'vow-signed-out';
      so.setAttribute('role', 'status');
      so.setAttribute('style', 'margin:0 0 16px 0;padding:12px 14px;border-radius:12px;background:#f5f5f7;color:#1d1d1f;font-size:14px;line-height:1.5;');
      so.textContent = window.__oihVerify ? window.__oihVerify.copy.setpw_signed_out : '';
      panels.login.insertBefore(so, panels.login.firstChild);
    }
  }).catch(function () { /* the normal page stays */ });
'''

POPUP_VERIFY = '''        if (res.status === 403 && res.data.error === 'email_unverified') { lmOpenVerifyGate(res.data, id, shown); return; }
'''
POPUP_FUNCS = '''  // VOW hygiene (spec V3): a signed-in visitor whose email is unconfirmed gets the confirm card in the popup, no record.
  function lmOpenVerifyGate(info, id, shown) {
    openListingGate('loading', {});
    var box = document.getElementById('lm-sold-gate');
    box.setAttribute('data-state', 'verify');
    box.setAttribute('aria-busy', 'false');
    box.innerHTML = '';
    if (window.__oihVerify) window.__oihVerify.mount(box, { mode: 'gate', maskedEmail: (info && info.maskedEmail) || '', redirect: '/search?mlsId=' + encodeURIComponent(id), onVerified: function () { openListingByMlsId(id, shown); } });
  }
'''
POPUP_PILL = '''        if (res.status === 200 && res.data.listing && res.data.sold && window.__oihVerify) setTimeout(function () { window.__oihVerify.adminPill(document.getElementById('lm-mls')); }, 0);
'''

SEARCH_403 = '''        if (r.status === 403) {
          return r.json().then(function (d) {
            document.getElementById('list-pane').innerHTML = '<div id="oih-sold-verify" style="max-width:520px;margin:0 auto;padding:16px 0;"></div>';
            if (window.__oihVerify) window.__oihVerify.mount(document.getElementById('oih-sold-verify'), { mode: 'gate', maskedEmail: (d && d.maskedEmail) || '', redirect: '/search', onVerified: function () { runSearchFetch(); } });
            throw new Error('verify');
          });
        }
'''

PORTAL_EARLY = '''  // VOW hygiene (QA 2): until the address is confirmed, the dashboard says nothing about the address's owner (their
  // inquiries, reports, activity and meetings may predate this account). The banner explains why.
  if (!(await vowEmailVerified(env, vowUser.email))) return jsonResponse({ name: vowUser.name, emailVerified: false, maskedEmail: vowMaskEmail(vowUser.email) }, 200, { "cache-control": "no-store" });
'''
PORTAL_BANNER = '''      if (data.emailVerified === false) {
        var vb = document.getElementById('oih-portal-verify');
        var vLocked = window.__oihVerify ? window.__oihVerify.copy.portal_locked_section : '';
        if (vb && window.__oihVerify) { vb.style.display = ''; window.__oihVerify.mount(vb, { mode: 'gate', title: window.__oihVerify.copy.portal_banner, maskedEmail: data.maskedEmail || '', redirect: '/client-portal', onVerified: function () { window.location.reload(); } }); }
        ['saved-list', 'reports-list', 'activity-list', 'inquiries-list', 'meetings-list'].forEach(function (id) { var el = document.getElementById(id); if (el) el.innerHTML = '<p class="empty-note">' + esc(vLocked) + '</p>'; });
        loadRecurringSearches();
        return;
      }
'''

HE_GATE_OLD = '  const vowUser = await getVowSessionUser(request, env);\n  if (!vowUser) {\n    return new Response(JSON.stringify({ error: "not_authenticated" }), { status: 401, headers: { "content-type": "application/json" } });\n  }\n  const { name, email, phone } = vowUser;\n'
HE_GATE_NEW = '''  let vowUser = await getVowSessionUser(request, env);
  // VOW hygiene (QA 3): a Home Evaluation sign-up refused by the account cap sends a lead token instead of a session;
  // the evaluation is recorded as a lead below and the visitor gets the pending screen. No estimate, no account.
  let vowLeadOnly = false;
  if (!vowUser) {
    const leadUser = await vowHomeEvalLeadUser(request, env);
    if (leadUser) { vowUser = leadUser; vowLeadOnly = true; }
  }
  if (!vowUser) {
    return new Response(JSON.stringify({ error: "not_authenticated" }), { status: 401, headers: { "content-type": "application/json" } });
  }
  const { name, email, phone } = vowUser;
'''
HE_LEAD_ONLY = '''  // VOW hygiene (QA 3): lead token only. The lead above is saved; nothing is valued or shown.
  if (vowLeadOnly) return jsonResponse({ pendingVerification: true, noAccount: true, email, maskedEmail: vowMaskEmail(email), emailSent: false, leadSaved: !!inquiryRowId });
'''
HE_REG_LIMITED = '''        if (!res.ok && res.data && res.data.error === 'rate_limited') {
          if (res.data.leadToken && state.mode !== 'compare') { state.leadToken = res.data.leadToken; runEvaluation(); return; }
          authErr.textContent = window.__oihVerify ? window.__oihVerify.copy.reg_limited : 'Something went wrong — please try again.';
          authErr.style.display = '';
          return;
        }
'''
HE_REG_ERR_OLD = "        if (!res.ok) {\n          authErr.textContent = res.data.error === 'account_exists' ? 'An account already exists for this email — try Sign In instead.' : 'Something went wrong — please try again.';\n"
HE_FETCH_OLD = "    fetch('/api/home-evaluation', {\n      method: 'POST',\n      headers: { 'content-type': 'application/json' },\n"
HE_FETCH_NEW = "    fetch('/api/home-evaluation', {\n      method: 'POST',\n      headers: state.leadToken ? { 'content-type': 'application/json', 'x-oih-lead-token': state.leadToken } : { 'content-type': 'application/json' },\n"
LOGIN_RESET_OLD = "        if (!res.ok) { authErr.textContent = 'Email or password is incorrect.'; authErr.style.display = ''; return; }\n"
LOGIN_RESET_NEW = "        if (!res.ok) { authErr.textContent = res.data && res.data.error === 'password_reset_required' && window.__oihVerify ? window.__oihVerify.copy.login_reset_required : 'Email or password is incorrect.'; authErr.style.display = ''; return; }\n"
HE_CONFIRM_BANNER = '''      if (data.setPasswordUrl && window.__oihVerify) {
        var spw = document.createElement('div');
        spw.setAttribute('style', 'max-width:640px;margin:0 auto 18px auto;padding:16px 18px;border-radius:14px;background:#f5f5f7;color:#1d1d1f;font-size:15px;line-height:1.5;text-align:left;');
        spw.innerHTML = '<p style="margin:0 0 10px 0;">' + window.__oihVerify.esc(window.__oihVerify.copy.he_set_password) + '</p><a href="' + window.__oihVerify.esc(data.setPasswordUrl) + '" style="display:inline-flex;align-items:center;min-height:48px;padding:0 22px;border-radius:980px;background:#1d1d1f;color:#ffffff;text-decoration:none;font-weight:500;">' + window.__oihVerify.esc(window.__oihVerify.copy.he_set_password_btn) + '</a>';
        var spwAt = document.getElementById('eval-result');
        if (spwAt && spwAt.parentNode) spwAt.parentNode.insertBefore(spw, spwAt);
      }
'''

# v.he.pending_body (Content 1.5): the live sentence on both Home Evaluation pending screens, and its replacement.
HE_PENDING_LIVE = "We've sent a confirmation link to {strong}. Click it to reveal your home's estimated value.</p>"
HE_PENDING_NEW = COPY["he_pending_body"].replace("{email}", "{strong}") + "</p>"

# Home Evaluation confirm page (QA 7 + fix 1): opening shows a button; only the tap confirms (POST).
HE_PAGE_FETCH_OLD = "  fetch('/api/home-evaluation/confirm?token=' + encodeURIComponent(token))\n    .then(function (r) { if (!r.ok) throw new Error('not ok'); return r.json(); })\n"
HE_PAGE_FETCH_NEW = '''  // VOW hygiene (QA final, a): the token leaves the address bar (history, synced history, screenshots); it stays in
  // page memory for the tap.
  try { if (window.history && window.history.replaceState) window.history.replaceState(null, '', '/home-evaluation/confirm'); } catch (e) { /* keep going */ }
  // VOW hygiene (QA 7 + fix 1): opening the link confirms nothing; while the address is unconfirmed (or a password is
  // still owed) the visitor taps the button and only that tap confirms (a mail scanner running this script never does).
  function heAwaitTap() {
    return new Promise(function (resolve, reject) {
      var ld = document.getElementById('eval-loading');
      var orig = ld.innerHTML;
      var box = document.createElement('div');
      box.id = 'eval-confirm-tap';
      box.setAttribute('style', 'text-align:center;padding:24px 0 40px 0;');
      box.innerHTML = '<p style="margin:0 0 16px 0;font-size:16px;line-height:1.55;color:#6e6e73;">' + __HE_LEAD__ + '</p>'
        + '<button type="button" id="eval-confirm-btn" style="display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 24px;border-radius:980px;background:#1d1d1f;color:#ffffff;border:1px solid #1d1d1f;font:inherit;font-size:16px;font-weight:500;cursor:pointer;">' + __HE_BTN__ + '</button>'
        + '<p id="eval-confirm-err" role="alert" style="margin:14px 0 0 0;font-size:14px;color:#b3261e;"></p>';
      ld.style.display = 'none';
      ld.parentNode.insertBefore(box, ld);
      var btn = document.getElementById('eval-confirm-btn');
      btn.addEventListener('click', function () {
        if (btn.disabled) return;
        btn.disabled = true; btn.setAttribute('aria-busy', 'true');
        document.getElementById('eval-confirm-err').textContent = '';
        fetch('/api/home-evaluation/confirm', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: token }) })
          .then(function (r) {
            if (r.status === 503) { btn.disabled = false; btn.removeAttribute('aria-busy'); document.getElementById('eval-confirm-err').textContent = __HE_ERR__; return null; }
            if (!r.ok) throw new Error('not ok');
            return r.json();
          })
          .then(function (d) { if (!d) return; box.parentNode.removeChild(box); ld.innerHTML = orig; ld.style.display = ''; resolve(d); })
          .catch(reject);
      });
      try { btn.focus(); } catch (e) { /* focus is optional */ }
    });
  }
  fetch('/api/home-evaluation/confirm?token=' + encodeURIComponent(token), { credentials: 'same-origin' })
    .then(function (r) { if (!r.ok) throw new Error('not ok'); return r.json(); })
    .then(function (data) { return data && data.confirmRequired ? heAwaitTap() : data; })
'''.replace("__HE_LEAD__", json.dumps(COPY["he_confirm_lead"], ensure_ascii=False).replace('"', "'")).replace("__HE_BTN__", json.dumps(COPY["he_confirm_btn"], ensure_ascii=False).replace('"', "'")).replace("__HE_ERR__", json.dumps(COPY["he_tap_again"], ensure_ascii=False).replace('"', "'"))
assert "\\" not in HE_PAGE_FETCH_NEW and "`" not in HE_PAGE_FETCH_NEW and "${" not in HE_PAGE_FETCH_NEW

BLOCKS = [
    # (name, kind, style, spec, content)
    ("server", "before", "js", ("async function handleVowRegister(request, env) {\n", (1,)), SERVER),
    ("client-consts", "before", "js", ("async function maybeInjectLiveChatWidget(response, request) {\n", (1,)), CONSTS),
    # One email per sign-up (spec section 0): the verification email replaces the generic "VOW access request
    # received" acknowledgement that recordInquiry sent for vow_registration (same precedent as home_evaluation).
    ("retire-vow-ack", "subst", "js", ("  vow_registration: () => ({", "  vow_registration: () => ({", "  vow_registration_ack_retired_by_vow_hygiene: () => ({"), None),
    ("inject", "subst", "js", ("  const extra = badge + FAVOURITES_SCRIPT_HTML + LIVE_CHAT_WIDGET_HTML;", "LIVE_CHAT_WIDGET_HTML;", "LIVE_CHAT_WIDGET_HTML + VOW_VERIFY_SCRIPT_HTML;"), None),
    ("gate-verified", "subst", "js", ('  if (vowPasswordStaleForSoldData(vowUser)) return { ok: false, reason: "password_refresh_required" };', '  if (vowPasswordStaleForSoldData', '  if (!(await vowEmailVerified(env, vowUser.email))) return { ok: false, reason: "email_unverified", email: vowUser.email };\n  if (vowPasswordStaleForSoldData'), None),
    ("gate-403", "subst", "js", ("  return jsonResponse({ error: access.reason, sold: true, signInUrl: gate.signInUrl, returnTo: gate.returnTo, reason }, 401, VOW_SOLD_NO_STORE);", "returnTo: gate.returnTo, reason }, 401,", 'returnTo: gate.returnTo, reason, ...(access.reason === "email_unverified" ? { maskedEmail: vowMaskEmail(access.email) } : {}) }, access.reason === "email_unverified" ? 403 : 401,'), None),
    ("search-gate", "replace", "js", (SEARCH_OLD, (1,)), SEARCH_NEW),
    ("he-branch", "replace", "js", (HE_OLD, (1,)), HE_NEW),
    ("he-confirm", "replace", "js", (CONFIRM_OLD, (1,)), CONFIRM_NEW),
    ("reg-limit", "after", "js", ('  if (existing) return jsonResponse({ error: "account_exists" }, 409);\n', (2,)), REG_LIMIT),
    ("reg-send", "before", "js", ("  return new Response(JSON.stringify({ ok: true, name, email }), {\n", (2,)), REG_SEND),
    ("reg-answer", "replace", "js", ("  return new Response(JSON.stringify({ ok: true, name, email }), {\n", (2,)), "  return new Response(JSON.stringify({ ok: true, name, email, verified: false, maskedEmail: vowMaskEmail(email), verificationEmail: vowRegSend }), {\n"),
    ("pw-same", "replace", "js", ('  if (!valid) return jsonResponse({ error: "invalid_credentials" }, 401);\n\n  const { hash, salt } = await hashPassword(newPassword);\n', (2,)), '  if (!valid) return jsonResponse({ error: "invalid_credentials" }, 401);\n  // VOW hygiene (spec section 4): the 90-day refresh must change the password.\n  if (await verifyPassword(newPassword, user.passwordSalt, user.passwordHash)) return jsonResponse({ error: "same_password" }, 400);\n\n  const { hash, salt } = await hashPassword(newPassword);\n'),
    ("reset-same", "before", "js", ("  // Claim the token before touching the account: only the request whose UPDATE changes the row wins.\n", (1,)), "  // VOW hygiene (spec section 4): refuse the current password before the token is spent.\n  if (await verifyPassword(newPassword, user.passwordSalt, user.passwordHash)) return jsonResponse({ error: \"same_password\" }, 400);\n"),
    ("reset-verifies", "after", "js", ('  await logInquiryActivity(env, { email, type: "vow_password_reset", detail: `Password reset with an emailed link on the website (IP ${ip}).`, actor: "Website" });\n', (1,)), "  await vowMarkVerified(env, email, \"password_reset\");\n"),
    ("session", "replace", "js", ("  return jsonResponse(user ? { loggedIn: true, name: user.name, email: user.email } : { loggedIn: false });\n", (2,)), "  return jsonResponse(user ? { loggedIn: true, name: user.name, email: user.email, emailVerified: await vowEmailVerified(env, user.email), maskedEmail: vowMaskEmail(user.email) } : { loggedIn: false, ...((await vowSessionWasRevoked(request, env)) ? { signedOut: \"password_changed\" } : {}) }, 200, { \"cache-control\": \"no-store\" });\n"),
    ("routes", "before", "js", ('    if (url.pathname === "/api/vow/session") {\n', (1,)), ROUTES),
    ("page-route", "before", "js", ('    if (url.pathname === "/vow-access/reset") {\n', (1,)), PAGE_ROUTE),
    ("hai-sold", "subst", "js", ("            } else if (vowPasswordStaleForSoldData(vowUser)) {", "} else if (vowPasswordStaleForSoldData(vowUser)) {", "} else if (!(await vowEmailVerified(env, vowUser.email))) {\n              toolResultBlocks.push({ type: \"tool_result\", tool_use_id: block.id, content: JSON.stringify({ authenticated: false, reason: \"email_unverified\", message: VOW_HAI_UNVERIFIED }) });\n            } else if (vowPasswordStaleForSoldData(vowUser)) {"), None),
    ("hai-history", "subst", "js", ("            const soldAllowed = !!vowUser && !vowPasswordStaleForSoldData(vowUser);", "!vowPasswordStaleForSoldData(vowUser);", "!vowPasswordStaleForSoldData(vowUser) && (await vowEmailVerified(env, vowUser.email));"), None),
    ("vow-panel", "before", "html", ('  <div class="panel" id="panel-success">\n', (1,)), VOW_PANEL),
    ("vow-js", "before", "js", ("  var regErr = document.getElementById('register-err');\n", (1,)), VOW_PAGE_JS),
    ("vow-after-register", "replace", "js", ("        showSuccess();\n", (2,)), "        showVerify({ mode: 'inbox', maskedEmail: res.data.maskedEmail || '', sendState: res.data.verificationEmail === 'rate_limited' ? 'limited' : res.data.verificationEmail === 'failed' ? 'failed' : 'sent' });\n"),
    ("vow-after-login", "replace", "js", ("        showSuccess();\n", (1,)), "        vowAfterSignIn();\n"),
    ("vow-tail", "before", "js", ('  if (${forgotOpen ? "true" : "false"}) setForgotMode(true);\n', (1,)), VOW_PAGE_TAIL),
    ("vow-same-expired", "subst", "js", ("          if (!res.ok) { loginErr.textContent = 'Current password is incorrect.'; loginErr.style.display = 'block'; return; }", "loginErr.textContent = 'Current password is incorrect.';", "loginErr.textContent = res.data && res.data.error === 'same_password' ? " + json.dumps(COPY["pw_err_same"], ensure_ascii=False).replace('"', "'") + " : res.data && res.data.error === 'password_reset_required' ? " + json.dumps(COPY["login_reset_required"], ensure_ascii=False).replace('"', "'") + " : 'Current password is incorrect.';"), None),
    ("reset-page-same", "subst", "js", ("          if (code === 'weak_password') { fail('Your new password needs at least 8 characters.'); return; }", "return; }", "return; }\n          if (code === 'same_password') { fail(" + json.dumps(COPY["pw_err_same"], ensure_ascii=False).replace('"', "'") + "); return; }"), None),
    ("popup-verify", "before", "js", ("        if (res.status === 401) openListingGate(res.data.error === 'password_refresh_required' ? 'refresh' : 'sign_in', res.data);\n", (1,)), POPUP_VERIFY),
    ("popup-pill", "before", "js", ("        if (res.status === 200 && res.data.listing) { openModal(res.data.listing); return; }\n", (1,)), POPUP_PILL),
    ("popup-funcs", "after", "js", ("  window.__openListingByMlsId = openListingByMlsId;\n", (1,)), POPUP_FUNCS),
    ("search-403", "before", "js", ("        if (r.status === 401) {\n          return r.json().then(function (d) {\n            var reason = (d && d.reason) || 'Sold prices are available to clients with a free account.';\n", (1,)), SEARCH_403),
    ("search-pill", "subst", "js", ("        renderListings(data.listings);", "renderListings(data.listings);", "renderListings(data.listings); if (qs.get('transactionType') === 'sold' && window.__oihVerify) window.__oihVerify.adminPill(document.getElementById('list-pane'));"), None),
    ("he-register-widget", "replace", "js", ("      body: JSON.stringify({ name: name, email: email, phone: phone, password: password, agreedTerms: true, consentMarketing: state.consentMarketing })\n", (2,)), "      body: JSON.stringify({ name: name, email: email, phone: phone, password: password, agreedTerms: true, consentMarketing: state.consentMarketing, context: 'home_evaluation' })\n"),
    ("he-register-page", "replace", "js", ("      body: JSON.stringify({ name: name, email: email, phone: phone, password: password, agreedTerms: true, consentMarketing: state.consentMarketing })\n", (1,)), "      body: JSON.stringify({ name: name, email: email, phone: phone, password: password, agreedTerms: true, consentMarketing: state.consentMarketing, context: 'home_evaluation' })\n"),
    ("he-pending-widget-box", "subst", "html", ('data-hew="pending-email"></strong>', HE_PENDING_LIVE.replace("{strong}", '<strong data-hew="pending-email"></strong>'), HE_PENDING_NEW.replace("{strong}", '<strong data-hew="pending-email"></strong>') + '<div data-hew="pending-verify" style="margin-top:16px;text-align:left;"></div>'), None),
    ("he-pending-page-box", "subst", "html", ('id="eval-pending-email"></strong>', HE_PENDING_LIVE.replace("{strong}", '<strong id="eval-pending-email"></strong>'), HE_PENDING_NEW.replace("{strong}", '<strong id="eval-pending-email"></strong>') + '<div id="eval-pending-verify" style="margin-top:16px;text-align:left;"></div>'), None),
    ("he-pending-widget-js", "subst", "js", ("          q('[data-hew=\"pending\"]').style.display = '';", "style.display = '';", "style.display = ''; if (window.__oihVerify) window.__oihVerify.homeEval(q('[data-hew=\"pending-verify\"]'), q('[data-hew=\"pending\"]'), data);"), None),
    ("he-pending-page-js", "subst", "js", ("          document.getElementById('eval-pending').style.display = '';", "style.display = '';", "style.display = ''; if (window.__oihVerify) window.__oihVerify.homeEval(document.getElementById('eval-pending-verify'), document.getElementById('eval-pending'), data);"), None),
    ("portal-early", "after", "js", ('  if (!vowUser) return jsonResponse({ error: "unauthorized" }, 401);\n', (1,)), PORTAL_EARLY),
    ("portal-answer", "subst", "js", ("    favourites,", "    favourites,", "    favourites,\n    emailVerified: true,\n    maskedEmail: vowMaskEmail(vowUser.email),"), None),
    ("portal-box", "before", "html", ('  <div class="card">\n    <h2>Homes You Saved</h2>', (1,)), '  <div class="card" id="oih-portal-verify" style="display:none;"></div>\n'),
    ("portal-banner", "after", "js", ("    .then(function (data) {\n      if (!data) return;\n", (1,)), PORTAL_BANNER),
    # QA 1 (pre-hijack): session issue time, revocation, the lock on password sign-in, and CSRF on sign-in points (QA 5).
    ("session-issued", "replace", "js", ("  const token = crypto.randomUUID() + crypto.randomUUID();\n  await env.BLOG_KV.put(`vow:session:${token}`, email, { expirationTtl: VOW_SESSION_TTL_SECONDS });\n", (1,)), "  // VOW hygiene (QA 1): the token carries its issue time, so a confirmation can end every session issued before it.\n  const token = \"t\" + Date.now() + \".\" + crypto.randomUUID() + crypto.randomUUID();\n  await env.BLOG_KV.put(`vow:session:${token}`, email, { expirationTtl: VOW_SESSION_TTL_SECONDS });\n"),
    ("session-revoked", "subst", "js", ('    return { name: user.name, email: user.email, phone: user.phone || "", createdAt', "    return { name:", "    if (vowSessionRevoked(user, token)) return null;\n    return { name:"), None),
    ("register-csrf", "after", "js", ("async function handleVowRegister(request, env) {\n", (1,)), '  if (!vowSameOriginJson(request)) return jsonResponse({ error: "bad_request" }, 403);\n'),
    ("login-csrf", "after", "js", ("async function handleVowLogin(request, env) {\n", (1,)), '  if (!vowSameOriginJson(request)) return jsonResponse({ error: "bad_request" }, 403);\n'),
    ("login-locked", "before", "js", ("  const valid = await verifyPassword(password, user.passwordSalt, user.passwordHash);\n", (1,)), '  // VOW hygiene (QA 1): confirmed from another browser; the old password stops working until a new one is chosen.\n  if (user.passwordResetRequired) return jsonResponse({ error: "password_reset_required" }, 401);\n'),
    ("change-pw-locked", "before", "js", ("  const valid = await verifyPassword(oldPassword, user.passwordSalt, user.passwordHash);\n", (1,)), '  if (user.passwordResetRequired) return jsonResponse({ error: "password_reset_required" }, 401);\n'),
    ("reset-ends-sessions", "before", "js", ("  user.passwordSetAt = Date.now();\n  try {\n    await env.BLOG_KV.put(`vow:user:${email}`, JSON.stringify(user));\n", (1,)), "  // VOW hygiene (QA 1): an emailed reset proves the address: every other session ends and a set-password lock clears.\n  user.sessionsValidAfter = Date.now();\n  user.sessionsEndedBy = \"password\";\n  delete user.passwordResetRequired;\n"),
    ("vow-login-locked", "subst", "js", ("        if (!res.ok) { loginErr.textContent = 'Email or password is incorrect.'; loginErr.style.display = 'block'; return; }", "loginErr.textContent = 'Email or password is incorrect.';", "loginErr.textContent = res.data && res.data.error === 'password_reset_required' ? " + json.dumps(COPY["login_reset_required"], ensure_ascii=False).replace('"', "'") + " : 'Email or password is incorrect.';"), None),
    ("vow-reg-limited", "subst", "js", ("          regErr.textContent = res.data.error === 'account_exists' ? 'An account already exists for this email — try signing in instead.' : 'Something went wrong — please try again.';", "'Something went wrong — please try again.';", "res.data.error === 'rate_limited' ? " + json.dumps(COPY["reg_limited"], ensure_ascii=False).replace('"', "'") + " : 'Something went wrong — please try again.';"), None),
    ("he-login-locked-widget", "replace", "js", (LOGIN_RESET_OLD, (2,)), LOGIN_RESET_NEW),
    ("he-login-locked-page", "replace", "js", (LOGIN_RESET_OLD, (1,)), LOGIN_RESET_NEW),
    # QA 3: Home Evaluation sign-ups over the cap still get their evaluation captured (lead token).
    ("he-gate", "replace", "js", (HE_GATE_OLD, (1,)), HE_GATE_NEW),
    ("he-lead-only", "before", "js", ("  // Home path (2026-09-04): the valuation engine replaces the old bed/bath-tiered comps fetch.\n", (1,)), HE_LEAD_ONLY),
    ("he-reg-limited-widget", "replace", "js", (HE_REG_ERR_OLD, (2,)), HE_REG_LIMITED + HE_REG_ERR_OLD.replace("        if (!res.ok) {", "        else if (!res.ok) {", 1)),
    ("he-reg-limited-page", "replace", "js", (HE_REG_ERR_OLD, (1,)), HE_REG_LIMITED + HE_REG_ERR_OLD.replace("        if (!res.ok) {", "        else if (!res.ok) {", 1)),
    ("he-fetch-widget", "replace", "js", (HE_FETCH_OLD, (2,)), HE_FETCH_NEW),
    ("he-fetch-page", "replace", "js", (HE_FETCH_OLD, (1,)), HE_FETCH_NEW),
    ("he-confirm-tap", "replace", "js", (HE_PAGE_FETCH_OLD, (1,)), HE_PAGE_FETCH_NEW),
    ("he-confirm-banner", "before", "js", ("      if (data.comparison) {\n", (1,)), HE_CONFIRM_BANNER),
]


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
    if kind == "subst":
        key, old, new = spec
        lines = s.split("\n")
        hits = [i for i, l in enumerate(lines) if key in l]
        assert len(hits) == 1, f"{name}: line key found on {len(hits)} lines (expected 1): {key[:90]!r}"
        i = hits[0]
        assert lines[i].count(old) == 1, f"{name}: text to replace found {lines[i].count(old)} times on its line"
        b, e = markers(name, style, indent_of(lines[i]))
        lines[i] = b + lines[i].replace(old, new, 1) + "\n" + e.rstrip("\n")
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
    assert NEEDS in s, "apply _checks/patch_vow_contract_date.py first (the hygiene gate builds on its listing classes)"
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
    if out == s:
        print(f"{TAG} {'remove' if '--remove' in flags else 'apply'}: no change ({status(s)}): {path}")
        return
    open(path, "w", encoding="utf-8").write(out)
    print(f"{TAG} {'removed from' if '--remove' in flags else 'applied to'} {path} ({status(out)})")


if __name__ == "__main__":
    main()
