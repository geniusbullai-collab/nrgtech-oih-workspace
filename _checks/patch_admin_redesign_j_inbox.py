#!/usr/bin/env python3
"""OIH admin redesign, phase J (2026-11-30): one-tap Archive / Close / Move to Test on every Inbox card, with Undo.

PLAN.md section 4.1 and the UX spec section J (J1, J2, J4, J5, J6), with Narges's answer that "remove" means filing,
never deleting. Every Inbox card (phone and desktop, every source: website forms, Home Evaluation, HAI, VOW, M365-matched
mail and Follow Up Boss) gets one row of three outline buttons that never open the item and never mark it read:
  Inbox tab     Archive · Close · Move to Test
  Archived tab  Back to Inbox · Close · Move to Test        Closed tab  Back to Inbox · Archive · Move to Test
  Test tab      Back to Inbox · Archive · Close
"Back to Inbox" from Archived or Closed sets Viewed (not New, so the badge is not inflated); from Test it moves the
folder back. Each tap removes the card at once and shows an 8-second Undo toast (role=status) that puts back the exact
previous status and folder (paused while hovered or focused). On desktop the older Archive / Restore / Move to Test
buttons are hidden because the row replaces them; the status menu stays.
Follow Up Boss cards: filing writes D1 inquiry_fub_state (fub_event_id PRIMARY KEY, status, folder, updated_at); the
Inbox applies it, so filed FUB items leave the Inbox and show under Archived / Closed / Test. Keyed by event id, so a
new FUB message from the same person still shows. Nothing is written to Follow Up Boss. No KV.
Unmatched M365 emails: "Ignore" becomes "Archive" (same endpoint) with Undo (new /api/admin/mail-sync/unignore).
Select mode (UX J3) is not in this phase.
QA lows folded in: E2 the phone "Ask HAIPA" button gets a 46 px hit area; F1 "+ Add Contact", "Add a contact",
"Import contacts from a file"; F2 sidebar/drawer groups get role="group" + aria-labelledby.

Stacked on phase F; refuses without F. Earlier phases (B-F) refuse --remove while J is applied.

Usage:
  python3 _checks/patch_admin_redesign_j_inbox.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_admin_redesign_j_inbox.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_admin_redesign_j_inbox.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
Smoke: _checks/smoke_admin_inbox_j.cjs. Copy: there are no J keys in the microcopy deck yet; every string is in JX_T
(neutral wording, from the UX spec where it gives one) and listed for Content.
"""
import sys

TAG = "ADMIN-REDESIGN-J"
LATER_PHASES = ['ADMIN-REDESIGN-G:BEGIN']  # marker prefixes of phases stacked on this one (refuse --remove while present)

SERVER = r'''// --- Inbox quick actions (OIH admin redesign phase J, 2026-11-30) --------------------------------------------------
// Follow Up Boss inquiries are read live from FUB's events feed and have no local row, so their filing lives in
// D1 inquiry_fub_state, keyed by the FUB event id. Nothing is written to Follow Up Boss; nothing goes to KV.
const JX_FUB_STATUSES = ["new", "read", "replied", "archived", "closed"];
const JX_EVENT_ID_RE = /^[0-9]{1,20}$/;
let jxFubTableReady = false;
async function ensureJxFubTable(env) {
  if (jxFubTableReady || !env.OIH_DB) return;
  await env.OIH_DB.prepare("CREATE TABLE IF NOT EXISTS inquiry_fub_state (fub_event_id TEXT PRIMARY KEY, status TEXT, folder TEXT, prev_status TEXT, updated_at INTEGER NOT NULL, updated_by TEXT)").run();
  jxFubTableReady = true;
}
// Applies the stored filing to the FUB items and keeps the ones that belong to the open tab.
async function jxApplyFubState(env, items, status) {
  if (!items.length || !env.OIH_DB) return status && status !== "active" && status !== "all" ? [] : items;
  let map = {};
  try {
    await ensureJxFubTable(env);
    const ids = items.map((it) => String(it.id).replace(/^fub-/, "")).filter((x) => JX_EVENT_ID_RE.test(x));
    for (let i = 0; i < ids.length; i += 90) {
      const part = ids.slice(i, i + 90);
      const r = await env.OIH_DB.prepare("SELECT fub_event_id, status, folder FROM inquiry_fub_state WHERE fub_event_id IN (" + part.map(() => "?").join(", ") + ")").bind(...part).all();
      for (const x of r.results || []) map[x.fub_event_id] = x;
    }
  } catch (err) { map = {}; }
  const out = [];
  for (const it of items) {
    const st = map[String(it.id).replace(/^fub-/, "")];
    const row = Object.assign({}, it, { status: (st && st.status) || it.status || "new", folder: (st && st.folder) || null, fub_filed: !!st });
    const inTest = row.folder === "test";
    if (status === "test") { if (inTest) out.push(row); continue; }
    if (inTest && status !== "all") continue;
    if (status === "archived" || status === "closed") { if (row.status === status) out.push(row); continue; }
    if ((!status || status === "active") && (row.status === "archived" || row.status === "closed")) continue;
    out.push(row);
  }
  return out;
}
// POST /api/admin/inquiries/fub-state {eventId, status?, folder?} files one FUB card; {eventId, clear: true} un-files it.
async function handleAdminInquiryFubState(request, env) {
  const admin = await getAdminSessionUser(request, env);
  if (!admin) return jsonResponse({ error: "unauthorized" }, 401);
  if (!env.OIH_DB) return jsonResponse({ error: "not_configured" }, 503);
  let body; try { body = await request.json(); } catch (err) { return jsonResponse({ error: "bad_request" }, 400); }
  const eventId = String((body && body.eventId) || "").replace(/^fub-/, "");
  if (!JX_EVENT_ID_RE.test(eventId)) return jsonResponse({ error: "bad_request" }, 400);
  await ensureJxFubTable(env);
  const row = await env.OIH_DB.prepare("SELECT status, folder, prev_status FROM inquiry_fub_state WHERE fub_event_id = ?").bind(eventId).first();
  // The state just before this call, for Undo (QA J4b); an unfiled card comes back as filed: false.
  const prev = row ? { status: row.status || "new", folder: row.folder || null, filed: true } : { status: "new", folder: null, filed: false };
  if (body.clear === true) {
    await env.OIH_DB.prepare("DELETE FROM inquiry_fub_state WHERE fub_event_id = ?").bind(eventId).run();
    return jsonResponse({ ok: true, eventId, status: "new", folder: null, prev });
  }
  let status = body.status == null ? (row ? row.status : null) : String(body.status);
  // Back to Inbox puts back the status from before the card was archived or closed; Viewed when unknown (QA J3).
  if (status === "restore") status = (row && row.prev_status) || "read";
  const folder = body.folder == null ? null : String(body.folder);
  if (status !== null && JX_FUB_STATUSES.indexOf(status) === -1) return jsonResponse({ error: "bad_request" }, 400);
  if (folder !== null && folder !== "test" && folder !== "inbox") return jsonResponse({ error: "bad_request" }, 400);
  const settled = (x) => x === "archived" || x === "closed";
  const prevStatus = row && !settled(row.status) ? row.status : ((row && row.prev_status) || (row ? null : "new"));
  const newFolder = folder === null ? (row ? row.folder : null) : (folder === "inbox" ? null : folder);
  await env.OIH_DB.prepare("INSERT INTO inquiry_fub_state (fub_event_id, status, folder, prev_status, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(fub_event_id) DO UPDATE SET status = excluded.status, folder = excluded.folder, prev_status = excluded.prev_status, updated_at = excluded.updated_at, updated_by = excluded.updated_by")
    .bind(eventId, status || "new", newFolder, prevStatus, Date.now(), admin.email).run();
  return jsonResponse({ ok: true, eventId, status: status || "new", folder: newFolder, prev });
}
// Back to Inbox for a D1 inquiry: the newest status in its activity log that it moved away from and that is not
// Archived or Closed (UX J2); Viewed when the log has none (QA J3).
async function jxPreviousStatus(env, id) {
  try {
    const r = await env.OIH_DB.prepare("SELECT detail FROM inquiry_activity WHERE inquiry_id = ? AND type = 'status_change' ORDER BY created_at DESC LIMIT 25").bind(id).all();
    const byLabel = {};
    for (const k of Object.keys(INQUIRY_STATUS_META)) byLabel[INQUIRY_STATUS_META[k].label] = k;
    for (const x of r.results || []) {
      const m = /^Status changed from "([^"]+)" to "/.exec(String(x.detail || ""));
      const st = m && byLabel[m[1]];
      if (st && st !== "archived" && st !== "closed") return st;
    }
  } catch (err) { /* fall back below */ }
  return "read";
}
// POST /api/admin/inquiries/file {id, status?: <status> | "restore", folder?: "inbox" | "test"}: one quick action on a
// D1 inquiry. Status and folder go through the existing handlers (same validation, same activity log, same Today cache
// clear); the answer carries the state from just before, which Undo sends back (QA J4b).
async function handleAdminInquiryFile(request, env) {
  const admin = await getAdminSessionUser(request, env);
  if (!admin) return jsonResponse({ error: "unauthorized" }, 401);
  if (!env.OIH_DB) return jsonResponse({ error: "not_configured" }, 503);
  let body; try { body = await request.json(); } catch (err) { return jsonResponse({ error: "bad_request" }, 400); }
  const id = parseInt(body && body.id, 10);
  const folder = body && body.folder != null ? String(body.folder) : null;
  if (!id || (folder !== null && folder !== "inbox" && folder !== "test")) return jsonResponse({ error: "bad_request" }, 400);
  await ensureInquiryFolderColumn(env);
  const row = await env.OIH_DB.prepare("SELECT id, status, folder FROM inquiries WHERE id = ?").bind(id).first();
  if (!row) return jsonResponse({ error: "not_found" }, 404);
  const prev = { status: row.status || "new", folder: row.folder === "test" ? "test" : null };
  let status = body.status == null ? null : String(body.status);
  if (status === "restore") status = await jxPreviousStatus(env, id);
  if (status !== null && !isValidInquiryStatus(status)) return jsonResponse({ error: "bad_request" }, 400);
  const sub = (path, payload) => new Request(new URL(path, request.url).toString(), { method: "POST", headers: { cookie: request.headers.get("cookie") || "", "content-type": "application/json" }, body: JSON.stringify(payload) });
  if (status !== null && status !== prev.status) {
    const r = await handleAdminInquiryStatus(sub("/api/admin/inquiries/status", { id, status }), env);
    if (!r.ok) return jsonResponse({ error: "status_failed" }, 500);
  }
  if (folder !== null && folder !== (prev.folder || "inbox")) {
    const r = await handleAdminInquiryFolder(sub("/api/admin/inquiries/folder", { ids: [id], folder }), env);
    if (!r.ok) return jsonResponse({ error: "folder_failed" }, 500);
  }
  return jsonResponse({ ok: true, id, status: status || prev.status, folder: folder === null ? prev.folder : (folder === "test" ? "test" : null), prev });
}
// POST /api/admin/mail-sync/unignore {id}: Undo for "Archive" on an unmatched email (puts it back in the list).
async function handleAdminMailSyncUnignore(request, env) {
  const admin = await getAdminSessionUser(request, env);
  if (!admin) return jsonResponse({ error: "unauthorized" }, 401);
  if (!env.OIH_DB) return jsonResponse({ error: "no_database" }, 500);
  let body; try { body = await request.json(); } catch (err) { return jsonResponse({ error: "bad_request" }, 400); }
  const id = parseInt(body && body.id, 10);
  if (!id) return jsonResponse({ error: "bad_request" }, 400);
  await ensureMailboxMessagesTable(env);
  await env.OIH_DB.prepare("UPDATE mailbox_messages SET matched = 0 WHERE id = ? AND matched = -1").bind(id).run();
  return jsonResponse({ ok: true });
}

// Page script for the quick actions, below phase D's (same IIFE). Uses the dashboard's inboxItemsCache,
// currentInboxStatus, loadInbox, refreshInboxBadge, escHtmlAdmin. Template-literal rules apply.
const JX_ADMIN_JS = `
  // ---- Inbox quick actions (OIH admin redesign phase J) ----
  // Word for word from OIH/Admin-Redesign/copy/2026-11-29-microcopy.md, "Phase J strings (2026-11-30)". jx.tab.* are the
  // Inbox tab labels as they read on screen, for {tab} in jx.err.undo.
  var JX_T = {
    'jx.archived': 'Archive', 'jx.closed': 'Close', 'jx.test': 'Move to Test', 'jx.inbox': 'Back to Inbox',
    'jx.aria.archived': 'Archive inquiry from {name}', 'jx.aria.closed': 'Close inquiry from {name}',
    'jx.aria.test': 'Move inquiry from {name} to Test', 'jx.aria.inbox': 'Move inquiry from {name} back to Inbox',
    'jx.toast.archived': 'Archived · {name}', 'jx.toast.closed': 'Closed · {name}', 'jx.toast.test': 'Moved to Test · {name}', 'jx.toast.inbox': 'Back in Inbox · {name}',
    'jx.toast.mail': 'Email archived · {name}', 'jx.toast.mail.noname': 'Email archived', 'jx.undo': 'Undo', 'jx.restored': 'Undone',
    'jx.err': 'Couldn’t save. Try again.', 'jx.err.undo': 'Couldn’t undo. It’s in the {tab} tab.', 'jx.err.undo.mail': 'Couldn’t undo. Nothing was deleted.', 'jx.unknown': 'No name',
    'jx.tab.archived': 'Archived', 'jx.tab.closed': 'Closed', 'jx.tab.test': 'Test', 'jx.tab.inbox': 'Inbox'
  };
  var JX_UNDO_MS = 8000;
  function jxName(it) { return (it && (it.name || it.email)) || jxT('jx.unknown'); }
  function jxT(key, vars) {
    var s = JX_T[key];
    if (s == null) return '';
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(String(vars[k] == null ? '' : vars[k])); });
    return s;
  }
  // The three buttons for the open tab (UX J1).
  function jxActions(tab) {
    if (tab === 'archived') return ['inbox', 'closed', 'test'];
    if (tab === 'closed') return ['inbox', 'archived', 'test'];
    if (tab === 'test') return ['inbox', 'archived', 'closed'];
    return ['archived', 'closed', 'test'];
  }
  function jxRowHtml(it) {
    var name = jxName(it);
    return '<div class="jx-row">' + jxActions(currentInboxStatus).map(function (a) {
      return '<button type="button" class="jx-btn" data-jx="' + a + '" aria-label="' + escHtmlAdmin(jxT('jx.aria.' + a, { name: name })) + '">' + escHtmlAdmin(jxT('jx.' + a)) + '</button>';
    }).join('') + '</div>';
  }
  function jxIsFub(it) { return String(it.id).indexOf('fub-') === 0; }
  function jxPost(url, body) {
    return fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });
  }
  // One request files the item; the server answers with the state it had just before (QA J4b), which Undo sends back.
  function jxSend(it, next) {
    if (jxIsFub(it)) return jxPost('/api/admin/inquiries/fub-state', Object.assign({ eventId: String(it.id) }, next));
    return jxPost('/api/admin/inquiries/file', Object.assign({ id: parseInt(it.id, 10) }, next));
  }
  function jxUndoBody(it, prev) {
    if (jxIsFub(it) && prev && prev.filed === false) return { clear: true };
    return { status: prev.status, folder: prev.folder || 'inbox' };
  }
  // Archive and Close always leave Test too (QA J2); Back to Inbox puts back the status from before the filing,
  // Viewed only when it is not known (QA J3); from Test it only moves the folder back.
  function jxTarget(action, it) {
    if (action === 'archived' || action === 'closed') return { status: action, folder: 'inbox' };
    if (action === 'test') return { folder: 'test' };
    if ((it.folder || 'inbox') === 'test') return { folder: 'inbox' };
    return { status: 'restore', folder: 'inbox' };
  }
  function jxDo(card, action) {
    var id = card.getAttribute('data-id');
    var it = inboxItemsCache.filter(function (x) { return String(x.id) === id; })[0];
    if (!it) return;
    var name = jxName(it);
    inboxItemsCache = inboxItemsCache.filter(function (x) { return x !== it; });
    card.classList.add('jx-gone');
    setTimeout(function () { if (card.parentNode) card.parentNode.removeChild(card); }, 220);
    jxSend(it, jxTarget(action, it)).then(function (res) {
      refreshInboxBadge();
      var prev = (res && res.prev) || { status: it.status || 'new', folder: it.folder || null, filed: !!it.fub_filed };
      jxToast(jxT('jx.toast.' + action, { name: name }), function () {
        return jxSend(it, jxUndoBody(it, prev)).then(function () { refreshInboxBadge(); loadInbox(); });
      }, 0, jxT('jx.err.undo', { tab: jxT('jx.tab.' + action) }));
    }).catch(function () { jxToast(jxT('jx.err'), null); loadInbox(); });
  }
  // Undo toasts (UX J2): one per action, each with its own 8-second timer and Undo (QA J4a), newest at the bottom,
  // at most three. role=status, never takes focus, a toast's timer pauses while it is hovered or focused.
  var jxToasts = [], jxToastSeq = 0, jxLastToast = null;
  function jxToastBox() {
    var box = document.getElementById('jx-toasts');
    if (box) return box;
    box = document.createElement('div'); box.id = 'jx-toasts'; box.className = 'jx-toasts';
    document.body.appendChild(box);
    box.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-jx-undo]') : null;
      if (!b) return;
      var t = jxToasts.filter(function (x) { return String(x.id) === b.getAttribute('data-jx-undo'); })[0];
      if (t) jxRunUndo(t);
    });
    return box;
  }
  function jxRunUndo(t) {
    if (!t.undo) return null;
    var u = t.undo; t.undo = null; jxDrop(t);
    return u().then(function () { jxToast(jxT('jx.restored'), null, 2000); }).catch(function () { jxToast(t.undoErr || jxT('jx.err.undo.mail'), null); });
  }
  function jxDrop(t) {
    clearTimeout(t.timer);
    jxToasts = jxToasts.filter(function (x) { return x !== t; });
    if (t.el && t.el.parentNode) t.el.parentNode.removeChild(t.el);
  }
  function jxToast(text, undo, ms, undoErr) {
    var box = jxToastBox();
    var t = { id: ++jxToastSeq, undo: undo || null, undoErr: undoErr || '', left: ms || JX_UNDO_MS, started: Date.now(), timer: null, el: document.createElement('div') };
    t.el.className = 'jx-toast'; t.el.setAttribute('role', 'status'); t.el.setAttribute('aria-live', 'polite');
    t.el.innerHTML = '<span class="jx-toast-t">' + escHtmlAdmin(text) + '</span>' + (undo ? '<button type="button" class="jx-undo" data-jx-undo="' + t.id + '">' + escHtmlAdmin(jxT('jx.undo')) + '</button>' : '');
    t.el.addEventListener('mouseenter', function () { jxPause(t); }); t.el.addEventListener('focusin', function () { jxPause(t); });
    t.el.addEventListener('mouseleave', function () { jxResume(t); }); t.el.addEventListener('focusout', function () { jxResume(t); });
    box.appendChild(t.el);
    jxToasts.push(t);
    while (jxToasts.length > 3) jxDrop(jxToasts[0]);
    t.timer = setTimeout(function () { jxDrop(t); }, t.left);
    jxLastToast = t;
    return t;
  }
  function jxPause(t) { if (!t.timer) return; clearTimeout(t.timer); t.timer = null; t.left = Math.max(1000, t.left - (Date.now() - t.started)); }
  function jxResume(t) { if (t.timer) return; t.started = Date.now(); t.timer = setTimeout(function () { jxDrop(t); }, t.left); }
  // Unmatched M365 email: "Archive" (was Ignore); the toast and its Undo only after the server said yes (QA J4c).
  function jxMailArchived(id, label) {
    jxToast(label ? jxT('jx.toast.mail', { name: label }) : jxT('jx.toast.mail.noname'), function () {
      return jxPost('/api/admin/mail-sync/unignore', { id: parseInt(id, 10) }).then(function () { openUnmatchedEmails(); loadMailboxStatus(); });
    }, 0, jxT('jx.err.undo.mail'));
  }
  // Capture phase: the row's buttons act before the card's own click (which would open the item).
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('#inbox-list .jx-btn') : null;
    if (!b) return;
    e.stopPropagation(); e.preventDefault();
    var card = b.closest('.item-card');
    if (card) jxDo(card, b.getAttribute('data-jx'));
  }, true);
`;
'''

ADMIN_JS = "${JX_ADMIN_JS}\n"
ROUTES = ('    if (url.pathname === "/api/admin/inquiries/fub-state" && request.method === "POST") return handleAdminInquiryFubState(request, env);\n'
          '    if (url.pathname === "/api/admin/inquiries/file" && request.method === "POST") return handleAdminInquiryFile(request, env);\n'
          '    if (url.pathname === "/api/admin/mail-sync/unignore" && request.method === "POST") return handleAdminMailSyncUnignore(request, env);\n')
FUB_MERGE = "  fubInquiries = await jxApplyFubState(env, fubInquiries, status);\n"

CSS = """  .jx-row { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8px; margin-top:10px; padding-top:10px; border-top:1px solid #ebebed; }
  .jx-btn { min-height:40px; border:1px solid #d2d2d7; border-radius:980px; background:#ffffff; color:#1d1d1f; font-family:inherit; font-size:13px; font-weight:500; padding:0 8px; cursor:pointer; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .jx-btn:hover { background:#f5f5f7; }
  .item-card.jx-gone { opacity:0; max-height:0; overflow:hidden; margin:0; padding-top:0; padding-bottom:0; border-width:0; transition:opacity 0.2s ease, max-height 0.2s ease; }
  #inbox-list .item-actions [data-action], #inbox-list .item-actions .folder-btn { display:none !important; }
  .jx-toasts { position:fixed; left:50%; transform:translateX(-50%); bottom:24px; z-index:960; width:min(560px, calc(100vw - 32px)); display:flex; flex-direction:column; gap:8px; pointer-events:none; }
  .jx-toast { display:flex; pointer-events:auto; align-items:center; justify-content:space-between; gap:12px; background:#1d1d1f; color:#ffffff; border-radius:980px; padding:6px 8px 6px 20px; font-size:14px; box-shadow:0 6px 24px rgba(0,0,0,0.18); }
  .jx-toast-t { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .jx-undo { flex:0 0 auto; min-width:44px; min-height:44px; border:none; background:none; color:#ffffff; font-family:inherit; font-size:14px; font-weight:600; text-decoration:underline; text-underline-offset:3px; cursor:pointer; padding:0 12px; }
  .admin-nav-group { display:flex; flex-direction:column; gap:2px; }
  .m-top-haipa { position:relative; }
  .m-top-haipa::after { content:""; position:absolute; left:-4px; right:-4px; top:-7px; bottom:-7px; }
  @media (prefers-reduced-motion: reduce) { .item-card.jx-gone { transition:none; } }
  @media (min-width: 861px) {
    /* Desktop (Roozbeh 2026-11-30, "Smaller on desktop"): small quiet pills, right-aligned under the card's actions. */
    .jx-row { display:flex; justify-content:flex-end; flex-wrap:wrap; gap:6px; margin-top:8px; padding-top:0; border-top:none; }
    .jx-btn { flex:0 0 auto; min-height:32px; padding:0 12px; border-color:#e5e5ea; color:#6e6e73; font-size:12.5px; font-weight:400; }
    .jx-btn:hover { color:#1d1d1f; }
  }
  @media (max-width: 860px) {
    .jx-btn { min-height:44px; font-size:14px; }
    .jx-toasts { bottom:calc(76px + env(safe-area-inset-bottom)); }
    .jx-toast { border-radius:16px; }
    button[data-attach], button[data-ignore] { min-height:44px; }
  }
"""

BLOCKS = [
    ("server", "below", "js", "// ADMIN-REDESIGN-D:END server\n", SERVER),
    ("fub-merge", "above", "js", "  const merged = localInquiries.concat(fubInquiries)\n", FUB_MERGE),
    ("admin-js", "below", "js", "// ADMIN-REDESIGN-D:END admin-js\n", ADMIN_JS),
    ("css", "above", "css", "  @media (max-width: 370px) {\n    .m-tab { font-size:10px; }\n", CSS),
    ("routes", "below", "js", "    // ADMIN-REDESIGN-D:END routes\n", ROUTES),
]

# (name, original, replacement, marker style)
INLINE = [
    ("fub-tabs", '  if ((category === "all" || category === "followupboss") && (!status || status === "active" || status === "all")) {',
     '  if ((category === "all" || category === "followupboss") && (!status || ["active", "all", "archived", "closed", "test"].indexOf(status) !== -1)) {', "js"),
    # Anchored on whole JS expressions, so the /* */ markers sit outside every string literal (QA J1).
    ("card-row", "'<button type=\"button\" class=\"haipa-item-btn\" data-stop=\"1\" data-haipa-inquiry-id=\"' + it.id + '\">HAIPA</button>'\n        + '</div></div>';",
     "'<button type=\"button\" class=\"haipa-item-btn\" data-stop=\"1\" data-haipa-inquiry-id=\"' + it.id + '\">HAIPA</button>'\n        + '</div>' + jxRowHtml(it) + '</div>';", "js"),
    ("mail-archive-btn",
     """          + '<button type="button" data-ignore="' + m.id + '" style="border:1px solid #d2d2d7;background:#fff;border-radius:980px;padding:6px 12px;font-size:12px;cursor:pointer;font-family:inherit;">Ignore</button>'""",
     """          + '<button type="button" data-ignore="' + m.id + '" data-ignore-label="' + escHtmlAdmin(m.counterpart_name || m.counterpart_email || '') + '" style="border:1px solid #d2d2d7;background:#fff;border-radius:980px;padding:6px 12px;font-size:12px;cursor:pointer;font-family:inherit;">Archive</button>'""", "js"),
    ("mail-archive-undo",
     """          fetch('/api/admin/mail-sync/ignore', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: parseInt(btn.getAttribute('data-ignore'), 10) }) })
            .then(function () { openUnmatchedEmails(); loadMailboxStatus(); });""",
     """          fetch('/api/admin/mail-sync/ignore', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: parseInt(btn.getAttribute('data-ignore'), 10) }) })
            .then(function (r) { openUnmatchedEmails(); loadMailboxStatus(); if (r && r.ok) jxMailArchived(btn.getAttribute('data-ignore'), btn.getAttribute('data-ignore-label')); else jxToast(jxT('jx.err'), null); })
            .catch(function () { jxToast(jxT('jx.err'), null); });""", "js"),
    ("mail-archive-note", """openReportView('Unmatched emails', '<p style="font-size:12.5px;color:#6e6e73;margin:0 0 12px 0;">Messages received in the mailbox from senders with no inquiry on file. Attach one to an existing inquiry by its email address, or ignore it.</p>' + html);""",
     """openReportView('Unmatched emails', '<p style="font-size:12.5px;color:#6e6e73;margin:0 0 12px 0;">Messages received in the mailbox from senders with no inquiry on file. Attach one to an existing inquiry by its email address, or archive it.</p>' + html);""", "js"),
    ("nav-group-head", "          if (g[0]) { var h = document.createElement('p'); h.className = 'admin-nav-head'; h.textContent = NAV_T[g[0]]; nav.appendChild(h); }",
     "          var box = nav;\n          if (g[0]) { box = document.createElement('div'); box.className = 'admin-nav-group'; box.setAttribute('role', 'group'); var h = document.createElement('p'); h.className = 'admin-nav-head'; h.id = 'admin-nav-h-' + g[0].split('.').pop(); h.textContent = NAV_T[g[0]]; box.setAttribute('aria-labelledby', h.id); box.appendChild(h); nav.appendChild(box); }", "js"),
    ("nav-group-item", "            if (b) { nav.appendChild(b); placed[p] = true; }", "            if (b) { box.appendChild(b); placed[p] = true; }", "js"),
    ("contacts-add-btn", "+ Add Subscriber</button>", "+ Add Contact</button>", "html"),
    ("contacts-add-h", '<h3 style="font-size:16px;font-weight:600;margin:0;">Add a subscriber</h3>', '<h3 style="font-size:16px;font-weight:600;margin:0;">Add a contact</h3>', "html"),
    ("contacts-import-h", '<h3 style="font-size:16px;font-weight:600;margin:0;">Import subscribers from a file</h3>', '<h3 style="font-size:16px;font-weight:600;margin:0;">Import contacts from a file</h3>', "html"),
    ("contacts-save-1", "btn.textContent = 'Add Subscriber';\n", "btn.textContent = 'Add Contact';\n", "js"),
    ("contacts-save-2", "btn.textContent = 'Add Subscriber'; };", "btn.textContent = 'Add Contact'; };", "js"),
    ("contacts-save-3", "Add Subscriber</button>", "Add Contact</button>", "html"),
]

REQUIRES = ["ADMIN-REDESIGN-F:BEGIN nav-groups", "// ADMIN-REDESIGN-D:BEGIN server\n"]


def client_side_text():
    js = SERVER[SERVER.index("const JX_ADMIN_JS = `") + len("const JX_ADMIN_JS = `"):SERVER.rindex("`;")]
    out = {"admin js": js, "css": CSS}
    for name, _, new, _s in INLINE:
        if name != "fub-tabs":
            out[name] = new
    return out


def assert_template_safe():
    for name, text in client_side_text().items():
        for bad in ("\\", "`", "${"):
            assert bad not in text, f"{name}: contains {bad!r} (worker.js template-literal rule)"


def markers(name, style, indent):
    if style == "html":
        return f"{indent}<!-- {TAG}:BEGIN {name} -->\n", f"{indent}<!-- {TAG}:END {name} -->\n"
    if style == "css":
        return f"{indent}/* {TAG}:BEGIN {name} */\n", f"{indent}/* {TAG}:END {name} */\n"
    return f"{indent}// {TAG}:BEGIN {name}\n", f"{indent}// {TAG}:END {name}\n"


def inline_markers(name, style="js"):
    if style == "html":
        return f"<!-- {TAG}:BEGIN {name} -->", f"<!-- {TAG}:END {name} -->"
    return f"/* {TAG}:BEGIN {name} */", f"/* {TAG}:END {name} */"


def find_block(s, name):
    for b_mark, e_mark in ((f"// {TAG}:BEGIN {name}\n", f"// {TAG}:END {name}\n"),
                           (f"<!-- {TAG}:BEGIN {name} -->\n", f"<!-- {TAG}:END {name} -->\n"),
                           (f"/* {TAG}:BEGIN {name} */\n", f"/* {TAG}:END {name} */\n")):
        b = s.find(b_mark)
        if b != -1:
            assert s.find(b_mark, b + 1) == -1, f"{name}: two BEGIN markers"
            e = s.find(e_mark, b)
            assert e != -1, f"{name}: BEGIN without END"
            return s.rfind("\n", 0, b) + 1, e + len(e_mark)
    return None


def find_inline(s, name):
    for style in ("js", "html"):
        b_mark, e_mark = inline_markers(name, style)
        b = s.find(b_mark)
        if b != -1:
            break
    if b == -1:
        return None
    assert s.find(b_mark, b + 1) == -1, f"{name}: two BEGIN markers"
    e = s.find(e_mark, b)
    assert e != -1, f"{name}: BEGIN without END"
    return b, e + len(e_mark)


def anchor_span(s, key):
    n = s.count(key)
    assert n == 1, f"anchor found {n} times (expected 1): {key[:100]!r}"
    at = s.index(key)
    start = s.rfind("\n", 0, at) + 1
    assert not key.endswith("\n") or start == at, f"anchor does not start a line: {key[:100]!r}"
    end = s.find("\n", at + len(key) - 1) + 1
    return start, end


def indent_of(line):
    return line[: len(line) - len(line.lstrip())]


def apply_one(s, block):
    name, kind, style, key, content = block
    content = content if content.endswith("\n") else content + "\n"
    start, end = anchor_span(s, key)
    b, e = markers(name, style, indent_of(content.split("\n", 1)[0]))
    at = end if kind == "below" else start
    return s[:at] + b + content + e + s[at:]


def apply_inline(s, item):
    name, old, new, style = item
    n = s.count(old)
    assert n == 1, f"{name}: text found {n} times (expected 1): {old[:80]!r}"
    b, e = inline_markers(name, style)
    return s.replace(old, b + new + e, 1)


def remove(s):
    for item in reversed(INLINE):
        loc = find_inline(s, item[0])
        if loc:
            s = s[: loc[0]] + item[1] + s[loc[1]:]
    for block in reversed(BLOCKS):
        loc = find_block(s, block[0])
        if loc:
            s = s[: loc[0]] + s[loc[1]:]
    return s


def apply(s):
    for r in REQUIRES:
        assert r in s, f"refusing: {r.strip()!r} is not in this file (apply phase F first)"
    s = remove(s)
    for block in BLOCKS:
        s = apply_one(s, block)
    for item in INLINE:
        s = apply_inline(s, item)
    return s


def status(s):
    found = [find_block(s, b[0]) is not None for b in BLOCKS] + [find_inline(s, i[0]) is not None for i in INLINE]
    return "applied" if all(found) else ("absent" if not any(found) else "partial")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) != 1:
        print(__doc__)
        sys.exit(64)
    assert_template_safe()
    path = args[0]
    s = open(path, encoding="utf-8").read()
    # Phases stack (B, then C, then D) and the later ones edit lines inside the earlier ones' blocks: removing or
    # re-applying an earlier phase under a later one would leave the later phase broken (QA D1). Refuse with exit 3.
    on_top = [t.split(":")[0] for t in LATER_PHASES if t in s]
    if on_top and "--check" not in flags:
        if "--remove" in flags or status(s) != "applied":
            print(f"{TAG} refusing: {', '.join(on_top)} is applied on top of this phase; remove it first: {path}")
            sys.exit(3)
        print(f"{TAG} apply: no change (applied, {', '.join(on_top)} on top): {path}")
        return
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
