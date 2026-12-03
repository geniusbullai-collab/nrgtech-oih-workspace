#!/usr/bin/env python3
"""OIH admin: Contact tags (2026-12-01) in the "Contacts & Occasions" tab (panel `subscribers`).

Spec: _team/reports/2026-12-01-admin-contact-tags-spec.md (UI/UX, briefed by Lux). Decisions kept as written there:
email-keyed identity (lowercase email = the "All" tab's merge key), filled chips for Narges's tags and outline chips
for Mailchimp / Follow Up Boss tags, one native <select> as the tag filter, overlay modals for bulk Add / Remove,
no seeded starter tags (the starter list is a client-side constant shown only as "suggested" in the input).
Nothing here writes to Mailchimp or Follow Up Boss.

Usage:
  python3 _checks/patch_admin_contact_tags.py [path/to/worker.js]            apply (idempotent; default worker.js)
  python3 _checks/patch_admin_contact_tags.py [path/to/worker.js] --remove   take it back out (original bytes)
  python3 _checks/patch_admin_contact_tags.py [path/to/worker.js] --check    exit 0 applied, 1 absent, 2 partial
Every run prints the sha256 prefix of the file before and after, so the post-patch build can be named exactly.

Blocks sit between "ADMIN-TAGS:BEGIN <name>" / "ADMIN-TAGS:END <name>" markers (// in JS, <!-- --> in HTML, /* */
in CSS), each anchored on one existing line that must occur exactly once. Two inline swaps inside existing JS lines
use /* ADMIN-TAGS:BEGIN name */ ... /* ADMIN-TAGS:END name */ and keep the original phrase here, so --remove gives
back the original bytes. Applying twice is refused ("no change"): apply always starts from the removed state.

Hunks:
  server          D1 table contact_tags (CREATE TABLE IF NOT EXISTS on first use, like notes/haipa_drafts),
                  GET /api/admin/contact-tags -> { tags:[{name,key,count}], byEmail:{email:[names]} },
                  POST /api/admin/contact-tags { emails, add, remove } -> { ok, updated, tooMany, tags, byEmail }.
                  Admin session required (401), 400 on empty emails / bad tag / emails x tags over 800 ("too_large";
                  the admin splits big selections into sequential requests), 20 tags per contact, 30 chars per tag,
                  display casing = first saved for that key. Each request is one D1 batch (all or nothing). Nothing
                  is written to KV.
  mc-cache-v2     (inline) the Mailchimp contact cache key goes v1 -> v2, so the list re-fetches once after deploy
                  and Mailchimp tags show at once (v1 entries were cached without tags; they expire on their TTL).
  routes          the two route lines.
  mailchimp-tags  fetchMailchimpContacts maps the member's tags (names only); FUB contacts already carry tags.
  admin-js        the panel script: chips, filter, selection-bar buttons, Add / Remove modals, View Details block,
                  the shared tag input. Lives inside ADMIN_DASHBOARD_JS: no backslash, backtick or dollar-brace.
  load / filter / header-summary / render-refresh / select-bar-sync / row-* / fub-tags / mc-tags / merge-*-tags /
  detail-render   one-line hooks into the existing Contacts code (each a line insert next to a unique anchor).
  allfields-tags  (inline) the old "Tags" pair in "Everything on file" is switched off (section 4 replaces it).
  row-mailchimp   (inline) the Mailchimp tab's row gets the Tags cell after Phone.
  html-*          filter select, two buttons in the selection bar, Add / Remove overlays, the View Details block.
  css / css-phone chips, input, modals; the selection-bar wrap rule for phones (count on its own line, two buttons
                  per row, 44 px). Phone rules go in the existing 860 px block, where the admin tables stack.
Smoke: _checks/smoke_admin_contact_tags.cjs (wired from smoke.cjs; SKIPs when the add-on is absent).
Preview: node _checks/preview/render_admin_contact_tags.cjs (OIH_WORKER=<patched copy>; SAMPLE DATA).
"""
import hashlib
import sys

TAG = "ADMIN-TAGS"

SERVER = r'''// --- Contact tags (OIH admin, 2026-12-01) -----------------------------------------------------------------------
// Narges's own tags on contacts, keyed by lowercase email (the key the Contacts "All" tab merges on), stored in
// D1. Mailchimp and Follow Up Boss tags are shown read-only in the admin; nothing here writes to either.
const CONTACT_TAG_MAX_LEN = 30;
const CONTACT_TAGS_PER_CONTACT = 20;
const CONTACT_TAGS_MAX_EMAILS = 500;
// emails x tags per request: one D1 statement each, all in one batch. D1 counts every batched statement toward the
// 1,000 queries per invocation, so 800 (+ CREATE + 2 SELECTs) leaves headroom; the admin splits bigger jobs.
const CONTACT_TAGS_MAX_STATEMENTS = 800;
// Created on first use, like notes / haipa_drafts: no migration step.
async function ensureContactTagsTable(env) {
  await env.OIH_DB.prepare("CREATE TABLE IF NOT EXISTS contact_tags (email TEXT NOT NULL, tag_key TEXT NOT NULL, tag TEXT NOT NULL, created_at TEXT, added_by TEXT, PRIMARY KEY (email, tag_key))").run();
}
// Trim, collapse inner whitespace, strip commas; null when empty or over the limit. key = lowercase name.
function contactTagNormalize(raw) {
  const name = String(raw == null ? "" : raw).replace(/,/g, " ").replace(/\s+/g, " ").trim();
  if (!name || name.length > CONTACT_TAG_MAX_LEN) return null;
  return { name, key: name.toLowerCase() };
}
function contactTagEmails(list) {
  const out = [];
  const seen = new Set();
  for (const e of Array.isArray(list) ? list : []) {
    const email = String(e || "").trim().toLowerCase();
    if (!email || email.indexOf("@") === -1 || seen.has(email)) continue;
    seen.add(email);
    out.push(email);
  }
  return out;
}
// Rows (oldest first) -> { tags:[{name,key,count}], byEmail:{email:[names]} }. The display name of a key is the
// casing that was saved first; every later row of that key shows under it.
function contactTagsSummary(rows) {
  const byKey = {};
  const byEmail = {};
  for (const r of rows || []) {
    if (!byKey[r.tag_key]) byKey[r.tag_key] = { name: r.tag, key: r.tag_key, count: 0 };
    byKey[r.tag_key].count += 1;
    (byEmail[r.email] = byEmail[r.email] || []).push(byKey[r.tag_key].name);
  }
  const tags = Object.keys(byKey).map((k) => byKey[k]).sort((a, b) => a.name.localeCompare(b.name));
  for (const e of Object.keys(byEmail)) byEmail[e].sort((a, b) => a.localeCompare(b));
  return { tags, byEmail };
}
async function contactTagsAll(env) {
  const r = await env.OIH_DB.prepare("SELECT email, tag_key, tag FROM contact_tags ORDER BY created_at ASC, rowid ASC").all();
  return contactTagsSummary(r.results || []);
}
// GET /api/admin/contact-tags: the whole map in one call (a few KB for the full contact list).
async function handleAdminContactTagsGet(request, env) {
  const admin = await getAdminSessionUser(request, env);
  if (!admin) return jsonResponse({ error: "unauthorized" }, 401);
  if (!env.OIH_DB) return jsonResponse({ error: "not_configured" }, 500);
  try {
    await ensureContactTagsTable(env);
    const s = await contactTagsAll(env);
    return jsonResponse({ ok: true, tags: s.tags, byEmail: s.byEmail });
  } catch (err) {
    return jsonResponse({ error: "upstream_error" }, 502);
  }
}
// POST /api/admin/contact-tags { emails:[...], add:[...], remove:[...] } (bulk: N emails; View Details: 1 email).
// Adds skip tags the contact already has; a contact that would end above 20 tags is left untouched and listed in
// tooMany. Returns the recount and the tags of every email in the request.
async function handleAdminContactTagsPost(request, env) {
  const admin = await getAdminSessionUser(request, env);
  if (!admin) return jsonResponse({ error: "unauthorized" }, 401);
  if (!env.OIH_DB) return jsonResponse({ error: "not_configured" }, 500);
  let body;
  try { body = await request.json(); } catch (err) { return jsonResponse({ error: "bad_request", detail: "json" }, 400); }
  const emails = contactTagEmails(body && body.emails);
  if (!emails.length || emails.length > CONTACT_TAGS_MAX_EMAILS) return jsonResponse({ error: "bad_request", detail: "emails" }, 400);
  const add = [], remove = [], seenAdd = new Set(), seenRemove = new Set();
  for (const raw of Array.isArray(body.add) ? body.add : []) {
    const t = contactTagNormalize(raw);
    if (!t) return jsonResponse({ error: "bad_request", detail: "tag" }, 400);
    if (!seenAdd.has(t.key)) { seenAdd.add(t.key); add.push(t); }
  }
  for (const raw of Array.isArray(body.remove) ? body.remove : []) {
    const t = contactTagNormalize(raw);
    if (!t) return jsonResponse({ error: "bad_request", detail: "tag" }, 400);
    if (!seenRemove.has(t.key)) { seenRemove.add(t.key); remove.push(t); }
  }
  if (!add.length && !remove.length) return jsonResponse({ error: "bad_request", detail: "nothing_to_do" }, 400);
  if (emails.length * (add.length + remove.length) > CONTACT_TAGS_MAX_STATEMENTS) return jsonResponse({ error: "bad_request", detail: "too_large", max: CONTACT_TAGS_MAX_STATEMENTS }, 400);
  try {
    await ensureContactTagsTable(env);
    const before = await contactTagsAll(env);
    const nameOf = {};
    for (const t of before.tags) nameOf[t.key] = t.name;
    const now = new Date().toISOString();
    const removing = new Set(remove.map((t) => t.key));
    const stmts = [];
    const tooMany = [];
    let updated = 0;
    for (const email of emails) {
      const have = new Set((before.byEmail[email] || []).map((n) => n.toLowerCase()));
      const adding = add.filter((t) => !have.has(t.key) && !removing.has(t.key));
      const dropping = remove.filter((t) => have.has(t.key));
      if (have.size - dropping.length + adding.length > CONTACT_TAGS_PER_CONTACT) { tooMany.push(email); continue; }
      for (const t of adding) stmts.push(env.OIH_DB.prepare("INSERT OR IGNORE INTO contact_tags (email, tag_key, tag, created_at, added_by) VALUES (?, ?, ?, ?, ?)").bind(email, t.key, nameOf[t.key] || t.name, now, admin.email || null));
      for (const t of dropping) stmts.push(env.OIH_DB.prepare("DELETE FROM contact_tags WHERE email = ? AND tag_key = ?").bind(email, t.key));
      if (adding.length || dropping.length) updated += 1;
    }
    // One batch = one transaction: the request applies in full or not at all (a retry is safe either way).
    if (stmts.length) await env.OIH_DB.batch(stmts);
    const after = stmts.length ? await contactTagsAll(env) : before;
    const byEmail = {};
    for (const email of emails) byEmail[email] = after.byEmail[email] || [];
    const out = { ok: true, updated, tooMany, tags: after.tags, byEmail };
    if (tooMany.length && !updated) out.error = "too_many";
    return jsonResponse(out);
  } catch (err) {
    return jsonResponse({ error: "upstream_error" }, 502);
  }
}
'''

ROUTES = '''    if (url.pathname === "/api/admin/contact-tags" && request.method === "GET") {
      return handleAdminContactTagsGet(request, env);
    }
    if (url.pathname === "/api/admin/contact-tags" && request.method === "POST") {
      return handleAdminContactTagsPost(request, env);
    }
'''

MAILCHIMP_TAGS = '''    tags: (m.tags || []).map((t) => (t && t.name) || "").filter(Boolean),
'''

# ---- client (inside the ADMIN_DASHBOARD_JS template literal: no backslash, backtick or dollar-brace) -------------
ADMIN_JS = r'''  // ---- Contact tags (2026-12-01) --------------------------------------------------------------------------------
  // Narges's own tags live in D1 keyed by lowercase email (the "All" tab's merge key). Mailchimp and Follow Up
  // Boss tags are shown read-only next to them (outline chips) and are never written from here.
  var CT_STARTER = ['Agent', 'Lender', 'Past client', 'Buyer', 'Seller', 'Investor'];
  var CT_MAX_LEN = 30, CT_MAX_PER_CONTACT = 20, CT_LIST_CAP = 2, CT_SUGG_MAX = 6;
  var ctState = { byEmail: {}, tags: [], loaded: false, failed: false, loading: false, seq: 0, ver: 0, sig: '', source: { fub: {}, mc: {} }, filterKey: '', filterHtml: '', note: '' };
  var ctAddEmails = [], ctAddInput = null, ctRemoveEmails = [], ctDetailInput = null, ctReturnFocus = null;
  function ctKey(name) { return String(name == null ? '' : name).toLowerCase(); }
  // For tag names inside quoted attributes: escHtmlAdmin (textContent -> innerHTML) escapes & < > but not quotes.
  // getAttribute() and .value hand the original name back, so Remove and the filter still match it exactly.
  function ctAttr(s) { return escHtmlAdmin(s).split('"').join('&quot;').split("'").join('&#39;'); }
  // trim, collapse inner whitespace, strip commas; null when empty or over 30 characters
  function ctNorm(raw) {
    var name = String(raw == null ? '' : raw).split(',').join(' ').split(String.fromCharCode(9)).join(' ').split(String.fromCharCode(10)).join(' ').split(' ').filter(function (p) { return p; }).join(' ');
    if (!name || name.length > CT_MAX_LEN) return null;
    return { name: name, key: name.toLowerCase() };
  }
  function ctSortNames(list) { return (list || []).slice().sort(function (a, b) { return String(a).localeCompare(String(b)); }); }
  function ctUnion(a, b) { var out = (a || []).slice(); (b || []).forEach(function (t) { if (t && out.indexOf(t) === -1) out.push(t); }); return out; }
  function ctMergeSourceTags(rec, field, tags) { if (rec && tags && tags.length) rec[field] = ctUnion(rec[field], tags); }
  function ctAdminTags(email) { return email ? (ctState.byEmail[String(email).toLowerCase()] || []) : []; }
  // The three tag lists of one list record: hers (D1), Follow Up Boss's, Mailchimp's; alphabetical inside each.
  function ctForRecord(rec) {
    return { admin: ctSortNames(ctAdminTags(rec && rec.email)), fub: ctSortNames(rec && rec.fubTags), mc: ctSortNames(rec && rec.mcTags) };
  }
  function ctRecordHasKey(rec, key) {
    function has(list) { for (var i = 0; i < (list || []).length; i++) if (ctKey(list[i]) === key) return true; return false; }
    return has(ctAdminTags(rec && rec.email)) || has(rec && rec.fubTags) || has(rec && rec.mcTags);
  }
  function ctChip(name, cls, title) {
    return '<span class="ctag' + (cls ? ' ' + cls : '') + '"' + (title ? ' title="' + ctAttr(title) + '"' : '') + '><span>' + escHtmlAdmin(name) + '</span></span>';
  }
  // List cell: hers first, then Follow Up Boss, then Mailchimp; at most 2 chips, then one outline "+N" whose
  // title lists the hidden names. An em dash when there is nothing (and while the tag map is still loading).
  function ctTagsCell(rec) {
    var t = ctForRecord(rec);
    var all = t.admin.map(function (n) { return { n: n, cls: '', title: n }; })
      .concat(t.fub.map(function (n) { return { n: n, cls: 'ctag-src', title: 'From Follow Up Boss' }; }))
      .concat(t.mc.map(function (n) { return { n: n, cls: 'ctag-src', title: 'From Mailchimp' }; }));
    if (!all.length) return '<td class="ctag-cell"><span class="ctag-empty">—</span></td>';
    var shown = all.slice(0, CT_LIST_CAP), hidden = all.slice(CT_LIST_CAP);
    var html = shown.map(function (c) { return ctChip(c.n, c.cls, c.title); }).join('');
    if (hidden.length) html += ctChip('+' + hidden.length, 'ctag-src ctag-more', hidden.map(function (c) { return c.n; }).join(', '));
    return '<td class="ctag-cell">' + html + '</td>';
  }
  function ctHeaderWithTags(headerHtml) {
    var h = String(headerHtml || '');
    if (currentSubTab === 'occasions' || h.indexOf('<th>Phone</th>') === -1 || h.indexOf('<th>Tags</th>') !== -1) return headerHtml;
    return h.split('<th>Phone</th>').join('<th>Phone</th><th>Tags</th>');
  }
  function ctSelectedName() {
    var el = document.getElementById('sub-filter-tag');
    if (!el || !el.value) return '';
    var o = el.options[el.selectedIndex];
    return o ? (o.getAttribute('data-name') || o.textContent) : '';
  }
  function ctSummary(text) {
    if (currentSubTab === 'occasions') return text;
    var out = text || '';
    var name = ctSelectedName();
    if (name) out += ' &middot; tagged "' + escHtmlAdmin(name) + '"';
    if (ctState.note) out += ' <span class="ctag-sum-ok">&middot; ' + escHtmlAdmin(ctState.note) + '</span>';
    if (ctState.failed) out += ' <span class="ctag-sum-err">&middot; Tags could not be loaded &middot; <a href="#" data-ct-retry="1">Retry</a></span>';
    return out;
  }
  // Tag counts of the loaded Mailchimp / Follow Up Boss caches (for the filter and the suggestions), recomputed
  // only when a cache lands or the tag map changes.
  function ctSourceCounts() {
    var sig = (subscribersCache.fub ? 'f' : '-') + (subscribersCache.mailchimp ? 'm' : '-') + ':' + ctState.ver;
    if (sig === ctState.sig) return ctState.source;
    var fub = {}, mc = {};
    function count(into, list) {
      (list || []).forEach(function (c) { (c.tags || []).forEach(function (t) { var k = ctKey(t); if (!k) return; if (!into[k]) into[k] = { name: t, key: k, count: 0 }; into[k].count += 1; }); });
    }
    count(fub, subscribersCache.fub && subscribersCache.fub.contacts);
    count(mc, subscribersCache.mailchimp && subscribersCache.mailchimp.contacts);
    ctState.sig = sig;
    ctState.source = { fub: fub, mc: mc };
    return ctState.source;
  }
  function ctOptGroup(label, items) {
    var list = Object.keys(items || {}).map(function (k) { return items[k]; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    if (!list.length) return '';
    return '<optgroup label="' + ctAttr(label) + '">' + list.map(function (t) { return '<option value="' + ctAttr(t.key) + '" data-name="' + ctAttr(t.name) + '">' + escHtmlAdmin(t.name) + ' (' + t.count + ')</option>'; }).join('') + '</optgroup>';
  }
  // Rebuilds the filter's optgroups from what is loaded; keeps the chosen value across tab changes and reloads.
  function ctRefreshFilter() {
    var el = document.getElementById('sub-filter-tag');
    if (!el) return;
    var keep = el.value;
    var src = ctSourceCounts();
    var admin = {};
    ctState.tags.forEach(function (t) { admin[t.key] = t; });
    var html = '<option value="">Any tag</option>' + ctOptGroup('Your tags', admin) + ctOptGroup('Mailchimp tags', src.mc) + ctOptGroup('Follow Up Boss tags', src.fub);
    if (html !== ctState.filterHtml) {
      el.innerHTML = html;
      ctState.filterHtml = html;
      el.value = keep;
      if (el.value !== keep) el.value = '';
    }
    ctState.filterKey = el.value;
  }
  function ctLoad(fresh) {
    var seq = ++ctState.seq;
    ctState.loading = true;
    ctState.failed = false;
    ctState.note = '';
    if (fresh) { var sel = document.getElementById('sub-filter-tag'); if (sel) sel.value = ''; }
    ctSyncBulkButtons();
    fetch('/api/admin/contact-tags')
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (d) { if (seq !== ctState.seq) return; ctApply(d); })
      .catch(function () { if (seq !== ctState.seq) return; ctState.loading = false; ctState.failed = true; renderSubscribersTab(); ctSyncBulkButtons(); ctRedrawDetail(); });
  }
  function ctApply(d) {
    ctState.byEmail = (d && d.byEmail) || {};
    ctState.tags = (d && d.tags) || [];
    ctState.loaded = true;
    ctState.failed = false;
    ctState.loading = false;
    ctState.ver += 1;
    renderSubscribersTab();
    ctSyncBulkButtons();
    ctRedrawDetail();
  }
  function ctRedrawDetail() {
    var ov = document.getElementById('subscriber-detail-overlay');
    if (currentDetailRecord && ov && ov.style.display !== 'none') ctRenderDetail(currentDetailRecord);
  }
  function ctSelectedEmails() { return Object.keys(selectedEmails).map(function (k) { return selectedEmails[k]; }); }
  function ctSyncBulkButtons(keys) {
    var list = keys || Object.keys(selectedEmails);
    var add = document.getElementById('sub-tag-add-btn'), rm = document.getElementById('sub-tag-remove-btn');
    if (!add || !rm) return;
    var ready = ctState.loaded && !ctState.failed && list.length > 0;
    var any = false;
    if (ready) list.forEach(function (k) { if (ctAdminTags(k).length) any = true; });
    add.disabled = !ready;
    rm.disabled = !ready || !any;
    add.title = ctState.failed ? 'Tags could not be loaded' : '';
    rm.title = ctState.failed ? 'Tags could not be loaded' : (ready && !any ? 'None of the selected contacts has one of your tags' : '');
  }
  // The server takes at most 800 emails x tags (and 500 emails) per request, so a big selection is split into
  // sequential requests, each saved all-or-nothing on the server.
  var CT_REQ_MAX_STMTS = 800, CT_REQ_MAX_EMAILS = 500;
  function ctChunks(emails, perEmail) {
    var size = Math.max(1, Math.min(CT_REQ_MAX_EMAILS, Math.floor(CT_REQ_MAX_STMTS / Math.max(1, perEmail))));
    var out = [];
    for (var i = 0; i < emails.length; i += size) out.push(emails.slice(i, i + size));
    return out;
  }
  function ctPostOne(emails, add, remove) {
    return fetch('/api/admin/contact-tags', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ emails: emails, add: add, remove: remove }) })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, status: r.status, data: d || {} }; }, function () { return { ok: false, status: r.status, data: {} }; }); })
      .catch(function () { return { ok: false, status: 0, data: {} }; });
  }
  // One path for bulk and for View Details. Parts that succeed are kept in the local map (the server's answer for
  // their emails) and the list re-renders once at the end (selection untouched). The result adds the parts up:
  // ok / data.ok only when every part succeeded; saved / failed count emails.
  function ctPost(emails, add, remove, onProgress) {
    add = add || [];
    remove = remove || [];
    ctState.note = '';
    var parts = ctChunks(emails, add.length + remove.length);
    var out = { ok: true, status: 200, parts: parts.length, saved: 0, failed: 0, data: { ok: true, updated: 0, tooMany: [], byEmail: {}, tags: null } };
    var chain = Promise.resolve();
    parts.forEach(function (part, i) {
      chain = chain.then(function () {
        if (onProgress) onProgress(i + 1, parts.length);
        return ctPostOne(part, add, remove).then(function (res) {
          if (!res.ok || !res.data.ok) { out.failed += part.length; out.status = res.status; return; }
          out.saved += part.length;
          out.data.updated += res.data.updated || 0;
          out.data.tooMany = out.data.tooMany.concat(res.data.tooMany || []);
          if (res.data.error && !out.data.error) out.data.error = res.data.error;
          Object.keys(res.data.byEmail || {}).forEach(function (e) { ctState.byEmail[e] = res.data.byEmail[e]; out.data.byEmail[e] = res.data.byEmail[e]; });
          if (res.data.tags) { ctState.tags = res.data.tags; out.data.tags = res.data.tags; }
        });
      });
    });
    return chain.then(function () {
      if (out.failed) { out.ok = false; out.data.ok = false; }
      if (out.saved) { ctState.ver += 1; renderSubscribersTab(); ctSyncBulkButtons(); }
      return out;
    });
  }
  // The one message at the end of a bulk Add / Remove: '' when everything went through (the caller closes the
  // dialog and the list summary says what was done).
  function ctBulkMessage(res, total, removing) {
    var noun = function (n) { return n + ' contact' + (n === 1 ? '' : 's'); };
    if (!res.saved) return removing ? 'Could not remove the tag. Please try again.' : 'Could not save the tag. Please try again.';
    var msg = '';
    if (res.failed) msg = (removing ? 'Removed from ' : 'Saved for ') + res.saved + ' of ' + noun(total) + '; ' + res.failed + ' could not be updated. Please try again.';
    var tm = (res.data && res.data.tooMany) || [];
    if (!removing && tm.length) msg += (msg ? ' ' : '') + (total === 1 ? 'This contact already has ' + CT_MAX_PER_CONTACT + ' tags.' : tm.length + ' of the selected contacts already ' + (tm.length === 1 ? 'has ' : 'have ') + CT_MAX_PER_CONTACT + ' tags and ' + (tm.length === 1 ? 'was' : 'were') + ' skipped.');
    return msg;
  }
  function ctDoneNote(names, total, removing) {
    var what = names.length === 1 ? '"' + names[0] + '"' : names.length + ' tags';
    return what + (removing ? ' removed from ' : ' added to ') + total + ' contact' + (total === 1 ? '' : 's');
  }
  // Suggestions: her tags, then Mailchimp's and Follow Up Boss's (from the loaded caches), then the starter list
  // (only while no tag of hers has that key).
  function ctSuggestionPool() {
    var pool = {}, src = ctSourceCounts();
    ctState.tags.forEach(function (t) { pool[t.key] = { name: t.name, hint: 'your tag' }; });
    Object.keys(src.mc).forEach(function (k) { if (!pool[k]) pool[k] = { name: src.mc[k].name, hint: 'Mailchimp' }; });
    Object.keys(src.fub).forEach(function (k) { if (!pool[k]) pool[k] = { name: src.fub[k].name, hint: 'Follow Up Boss' }; });
    CT_STARTER.forEach(function (n) { var k = ctKey(n); if (!pool[k]) pool[k] = { name: n, hint: 'suggested' }; });
    return pool;
  }
  // The shared tag input (section 5 of the spec): a 44 px field holding the pending chips, suggestions beneath,
  // Enter / comma / tap adds, Backspace on an empty field removes the last chip, a counter from 24 characters.
  function ctMountInput(host, opts) {
    var o = opts || {};
    host.innerHTML = '<div class="ctag-input-wrap"><div class="ctag-field"><span class="ctag-pending"></span><input type="text" placeholder="Type a tag…" autocomplete="off" autocapitalize="words" enterkeyhint="done" aria-label="Type a tag" /></div><div class="ctag-count" aria-live="polite"></div><div class="ctag-sugg" role="listbox" aria-label="Suggested tags"></div></div>'
      + (o.actions ? '<div class="item-actions" style="margin-top:8px;"><button type="button" class="primary" data-ct-apply="1">Apply</button><button type="button" data-ct-cancel="1">Cancel</button></div>' : '');
    var wrap = host.querySelector('.ctag-input-wrap'), field = host.querySelector('.ctag-field'), input = host.querySelector('input'), pend = host.querySelector('.ctag-pending'), sugg = host.querySelector('.ctag-sugg'), count = host.querySelector('.ctag-count');
    var pending = [];
    var api = {};
    api.pending = function () { return pending.map(function (t) { return t.name; }); };
    api.focus = function () { input.focus(); };
    api.error = function (msg) { count.textContent = msg; count.className = 'ctag-count over'; };
    api.busy = function (on) {
      input.disabled = !!on;
      Array.prototype.slice.call(host.querySelectorAll('button')).forEach(function (b) { b.disabled = !!on; });
      var ap = host.querySelector('[data-ct-apply]');
      if (ap) ap.textContent = on ? 'Applying…' : 'Apply';
    };
    function excluded(k) { return (o.exclude || []).indexOf(k) !== -1 || pending.some(function (t) { return t.key === k; }); }
    function drawPending() {
      pend.innerHTML = pending.map(function (t, i) { return '<span class="ctag ctag-edit"><span>' + escHtmlAdmin(t.name) + '</span><button type="button" class="ctag-x" data-ct-pend="' + i + '" aria-label="Remove ' + ctAttr(t.name) + '">&times;</button></span>'; }).join('');
      Array.prototype.slice.call(pend.querySelectorAll('[data-ct-pend]')).forEach(function (b) {
        b.addEventListener('click', function () { pending.splice(parseInt(b.getAttribute('data-ct-pend'), 10), 1); drawPending(); drawSugg(); input.focus(); });
      });
      if (o.onChange) o.onChange(api);
    }
    api.add = function (raw) {
      var t = ctNorm(raw);
      if (!t) {
        if (String(raw || '').trim().length > CT_MAX_LEN) api.error('Tags can be up to ' + CT_MAX_LEN + ' characters.');
        return false;
      }
      if (excluded(t.key)) { input.value = ''; drawSugg(); return true; }
      var pool = ctSuggestionPool();
      if (pool[t.key] && pool[t.key].hint === 'your tag') t.name = pool[t.key].name;
      pending.push(t);
      input.value = '';
      drawPending();
      drawSugg();
      return true;
    };
    // Adds whatever is still typed; false when it was refused (the message is already showing).
    api.flush = function () { return input.value.trim() ? api.add(input.value) : true; };
    function suggRows() { return Array.prototype.slice.call(sugg.querySelectorAll('button')); }
    function drawSugg() {
      var raw = input.value, n = raw.trim().length, q = ctKey(raw.trim());
      if (n > CT_MAX_LEN) { count.textContent = 'Tags can be up to ' + CT_MAX_LEN + ' characters.'; count.className = 'ctag-count over'; }
      else { count.textContent = n >= 24 ? n + '/' + CT_MAX_LEN : ''; count.className = 'ctag-count'; }
      var pool = ctSuggestionPool();
      var rows = Object.keys(pool).filter(function (k) { return !excluded(k) && (!q || k.indexOf(q) === 0); })
        .map(function (k) { return pool[k]; }).sort(function (a, b) { return a.name.localeCompare(b.name); }).slice(0, CT_SUGG_MAX);
      var focused = document.activeElement === input || sugg.contains(document.activeElement);
      if (!rows.length || !focused) { sugg.style.display = 'none'; sugg.innerHTML = ''; return; }
      sugg.innerHTML = rows.map(function (r) { return '<button type="button" role="option" data-ct-sugg="' + ctAttr(r.name) + '">' + escHtmlAdmin(r.name) + '<span>' + escHtmlAdmin(r.hint) + '</span></button>'; }).join('');
      sugg.style.display = 'block';
      suggRows().forEach(function (b, i, all) {
        b.addEventListener('click', function () { api.add(b.getAttribute('data-ct-sugg')); input.focus(); });
        b.addEventListener('keydown', function (e) {
          if (e.key === 'ArrowDown' && all[i + 1]) { e.preventDefault(); all[i + 1].focus(); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); if (all[i - 1]) all[i - 1].focus(); else input.focus(); }
          else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); input.focus(); sugg.style.display = 'none'; }
        });
      });
    }
    field.addEventListener('click', function (e) { if (e.target === field || e.target === pend) input.focus(); });
    input.addEventListener('focus', drawSugg);
    input.addEventListener('input', function () {
      if (input.value.indexOf(',') !== -1) {
        var parts = input.value.split(',');
        var last = parts.pop();
        parts.forEach(function (p) { if (p.trim()) api.add(p); });
        input.value = last;
      }
      drawSugg();
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (input.value.trim()) { if (!api.add(input.value)) return; }
        if (o.onEnter) o.onEnter(api);
      } else if (e.key === 'Backspace' && !input.value && pending.length) {
        e.preventDefault();
        pending.pop();
        drawPending();
        drawSugg();
      } else if (e.key === 'ArrowDown') {
        var rows = suggRows();
        if (rows.length) { e.preventDefault(); rows[0].focus(); }
      } else if (e.key === 'Escape' && sugg.style.display !== 'none' && sugg.innerHTML) {
        e.preventDefault();
        e.stopPropagation();
        sugg.style.display = 'none';
      }
    });
    wrap.addEventListener('focusout', function () {
      setTimeout(function () { if (!wrap.contains(document.activeElement)) { sugg.style.display = 'none'; } }, 0);
    });
    var ap = host.querySelector('[data-ct-apply]'), cn = host.querySelector('[data-ct-cancel]');
    if (ap) ap.addEventListener('click', function () { if (o.onEnter) o.onEnter(api); });
    if (cn) cn.addEventListener('click', function () { if (o.onCancel) o.onCancel(api); });
    return api;
  }
  // ---- bulk: Add tag ----
  function ctDrawPick() {
    var host = document.getElementById('sub-tag-add-pick');
    if (!host) return;
    var pend = ctAddInput ? ctAddInput.pending().map(ctKey) : [];
    var tags = ctState.tags.filter(function (t) { return pend.indexOf(t.key) === -1; });
    host.innerHTML = tags.length ? '<p class="ctag-row-label" style="margin:14px 0 0 0;">Your tags</p><div class="ctag-pick">' + tags.map(function (t) { return '<button type="button" data-ct-pick="' + ctAttr(t.name) + '">' + escHtmlAdmin(t.name) + '</button>'; }).join('') + '</div>' : '';
    Array.prototype.slice.call(host.querySelectorAll('[data-ct-pick]')).forEach(function (b) {
      b.addEventListener('click', function () { if (ctAddInput) { ctAddInput.add(b.getAttribute('data-ct-pick')); ctAddInput.focus(); } });
    });
  }
  function ctOpenAdd(emails, returnTo) {
    ctAddEmails = emails;
    ctReturnFocus = returnTo || document.getElementById('sub-tag-add-btn');
    document.getElementById('sub-tag-add-to').textContent = 'To ' + emails.length + ' selected contact' + (emails.length === 1 ? '' : 's');
    var err = document.getElementById('sub-tag-add-err');
    err.style.display = 'none';
    var apply = document.getElementById('sub-tag-add-apply');
    apply.disabled = false;
    apply.textContent = 'Apply';
    ctAddInput = ctMountInput(document.getElementById('sub-tag-add-input'), { onChange: ctDrawPick });
    ctDrawPick();
    document.getElementById('sub-tag-add-overlay').style.display = 'flex';
    setTimeout(function () { ctAddInput.focus(); }, 30);
  }
  function ctCloseOverlay(id) {
    var ov = document.getElementById(id);
    if (!ov || ov.style.display === 'none') return;
    ov.style.display = 'none';
    if (ctReturnFocus && ctReturnFocus.focus) { try { ctReturnFocus.focus(); } catch (e) {} }
  }
  // ---- bulk: Remove tag (only her tags; source tags are not offered) ----
  function ctOpenRemove(emails, returnTo) {
    ctRemoveEmails = emails;
    ctReturnFocus = returnTo || document.getElementById('sub-tag-remove-btn');
    var counts = {}, names = {};
    emails.forEach(function (e) { ctAdminTags(e).forEach(function (n) { var k = ctKey(n); counts[k] = (counts[k] || 0) + 1; names[k] = n; }); });
    var keys = Object.keys(counts).sort(function (a, b) { return names[a].localeCompare(names[b]); });
    document.getElementById('sub-tag-remove-to').textContent = 'From ' + emails.length + ' selected contact' + (emails.length === 1 ? '' : 's');
    document.getElementById('sub-tag-remove-list').innerHTML = keys.length
      ? keys.map(function (k) { return '<label class="ctag-rm-row"><input type="checkbox" value="' + ctAttr(names[k]) + '" /><b style="font-weight:500;">' + escHtmlAdmin(names[k]) + '</b><span>&middot; on ' + counts[k] + ' of ' + emails.length + '</span></label>'; }).join('')
      : '<p class="panel-sub" style="margin:0;">None of the selected contacts has one of your tags.</p>';
    var err = document.getElementById('sub-tag-remove-err');
    err.style.display = 'none';
    var apply = document.getElementById('sub-tag-remove-apply');
    apply.disabled = !keys.length;
    apply.textContent = 'Remove';
    document.getElementById('sub-tag-remove-overlay').style.display = 'flex';
    var first = document.querySelector('#sub-tag-remove-list input');
    setTimeout(function () { (first || document.getElementById('sub-tag-remove-cancel')).focus(); }, 30);
  }
  // ---- View Details block (section 4) ----
  function ctDetailError(msg) {
    var el = document.getElementById('sub-detail-tag-err');
    if (!el) return;
    el.textContent = msg || '';
    el.style.display = msg ? '' : 'none';
  }
  function ctDetailSave() {
    if (!ctDetailInput || !currentDetailRecord || !currentDetailRecord.email) return;
    if (!ctDetailInput.flush()) return;
    var names = ctDetailInput.pending();
    if (!names.length) { ctDetailInput.focus(); return; }
    var rec = currentDetailRecord;
    ctDetailInput.busy(true);
    ctPost([rec.email], names, []).then(function (res) {
      if (!res.ok || !res.data.ok) { ctDetailInput.busy(false); ctDetailInput.error('Could not save the tag. Please try again.'); return; }
      if ((res.data.tooMany || []).length) { ctDetailInput.busy(false); ctDetailInput.error('This contact already has ' + CT_MAX_PER_CONTACT + ' tags.'); return; }
      ctRenderDetail(rec);
    }).catch(function () { ctDetailInput.busy(false); ctDetailInput.error('Could not save the tag. Please try again.'); });
  }
  function ctRenderDetail(record) {
    var el = document.getElementById('sub-detail-tags');
    if (!el) return;
    ctDetailInput = null;
    var h = '<h4 style="font-size:13px;font-weight:600;color:#6e6e73;text-transform:uppercase;letter-spacing:0.04em;margin:0 0 10px 0;">Tags</h4>';
    if (!record || !record.email) { el.innerHTML = h + '<p class="panel-sub" style="margin:0;">Add an email to tag this contact.</p>'; return; }
    var t = ctForRecord(record);
    var mine = '<div class="ctag-row"><p class="ctag-row-label">Your tags</p>';
    if (ctState.failed) mine += '<span class="ctag-note" style="margin:0 0 4px 0;">Tags could not be loaded &middot; <a href="#" data-ct-retry="1">Retry</a></span>';
    else if (!ctState.loaded) mine += '<span class="ctag-note" style="margin:0 0 4px 0;">Loading…</span>';
    else {
      mine += t.admin.map(function (n) { return '<span class="ctag ctag-edit"><span>' + escHtmlAdmin(n) + '</span><button type="button" class="ctag-x" data-ct-detail-rm="' + ctAttr(n) + '" aria-label="Remove ' + ctAttr(n) + '">&times;</button></span>'; }).join('');
      if (!t.admin.length) mine += '<span class="ctag-note" style="flex:0 1 auto;margin:0 8px 4px 0;">No tags yet.</span>';
      mine += '<span class="item-actions" style="display:inline-flex;margin:0 0 4px 0;"><button type="button" id="sub-detail-tag-add">+ Add tag</button></span>';
    }
    mine += '</div><div id="sub-detail-tag-input" style="display:none;margin:0 0 12px 0;"></div><p class="err-msg" id="sub-detail-tag-err" style="display:none;color:#c0392b;font-size:13px;margin:0 0 10px 0;"></p>';
    var src = '';
    if (t.fub.length) src += '<div class="ctag-row"><p class="ctag-row-label">From Follow Up Boss</p>' + t.fub.map(function (n) { return ctChip(n, 'ctag-src', 'From Follow Up Boss'); }).join('') + '<span class="ctag-note">From Follow Up Boss; edit there.</span></div>';
    if (t.mc.length) src += '<div class="ctag-row"><p class="ctag-row-label">From Mailchimp</p>' + t.mc.map(function (n) { return ctChip(n, 'ctag-src', 'From Mailchimp'); }).join('') + '<span class="ctag-note">From Mailchimp; edit there.</span></div>';
    el.innerHTML = h + mine + src;
    Array.prototype.slice.call(el.querySelectorAll('[data-ct-detail-rm]')).forEach(function (b) {
      b.addEventListener('click', function () {
        b.disabled = true;
        ctDetailError('');
        ctPost([record.email], [], [b.getAttribute('data-ct-detail-rm')])
          .then(function (res) { if (!res.ok || !res.data.ok) { b.disabled = false; ctDetailError('Could not remove the tag. Please try again.'); return; } ctRenderDetail(record); var ab = document.getElementById('sub-detail-tag-add'); if (ab) ab.focus(); })
          .catch(function () { b.disabled = false; ctDetailError('Could not remove the tag. Please try again.'); });
      });
    });
    var addBtn = document.getElementById('sub-detail-tag-add');
    if (addBtn) addBtn.addEventListener('click', function () {
      var host = document.getElementById('sub-detail-tag-input');
      host.style.display = '';
      addBtn.style.display = 'none';
      ctDetailInput = ctMountInput(host, { exclude: t.admin.map(ctKey), actions: true, onEnter: ctDetailSave, onCancel: function () { ctRenderDetail(record); var ab = document.getElementById('sub-detail-tag-add'); if (ab) ab.focus(); } });
      ctDetailInput.focus();
    });
  }
  // ---- wiring ----
  document.getElementById('sub-tag-add-btn').addEventListener('click', function () {
    var emails = ctSelectedEmails();
    if (emails.length && ctState.loaded) ctOpenAdd(emails, this);
  });
  document.getElementById('sub-tag-remove-btn').addEventListener('click', function () {
    var emails = ctSelectedEmails();
    if (emails.length && ctState.loaded) ctOpenRemove(emails, this);
  });
  document.getElementById('sub-tag-add-apply').addEventListener('click', function () {
    if (!ctAddInput) return;
    var btn = this, err = document.getElementById('sub-tag-add-err');
    err.style.display = 'none';
    if (!ctAddInput.flush()) return;
    var names = ctAddInput.pending();
    if (!names.length) { err.textContent = 'Type a tag first.'; err.style.display = ''; ctAddInput.focus(); return; }
    btn.disabled = true;
    btn.textContent = 'Applying…';
    var total = ctAddEmails.length;
    ctPost(ctAddEmails, names, [], function (i, n) { if (n > 1) btn.textContent = 'Applying… ' + i + ' of ' + n; }).then(function (res) {
      btn.disabled = false;
      btn.textContent = 'Apply';
      var msg = ctBulkMessage(res, total, false);
      if (msg) { err.textContent = msg; err.style.display = ''; return; }
      ctState.note = ctDoneNote(names, total, false);
      renderSubscribersTab();
      ctCloseOverlay('sub-tag-add-overlay');
    }).catch(function () { btn.disabled = false; btn.textContent = 'Apply'; err.textContent = 'Could not save the tag. Please try again.'; err.style.display = ''; });
  });
  document.getElementById('sub-tag-add-cancel').addEventListener('click', function () { ctCloseOverlay('sub-tag-add-overlay'); });
  document.getElementById('sub-tag-remove-apply').addEventListener('click', function () {
    var btn = this, err = document.getElementById('sub-tag-remove-err');
    var names = Array.prototype.slice.call(document.querySelectorAll('#sub-tag-remove-list input:checked')).map(function (i) { return i.value; });
    err.style.display = 'none';
    if (!names.length) { err.textContent = 'Tick the tag to remove.'; err.style.display = ''; return; }
    btn.disabled = true;
    btn.textContent = 'Removing…';
    var total = ctRemoveEmails.length;
    ctPost(ctRemoveEmails, [], names, function (i, n) { if (n > 1) btn.textContent = 'Removing… ' + i + ' of ' + n; }).then(function (res) {
      btn.disabled = false;
      btn.textContent = 'Remove';
      var msg = ctBulkMessage(res, total, true);
      if (msg) { err.textContent = msg; err.style.display = ''; return; }
      ctState.note = ctDoneNote(names, total, true);
      renderSubscribersTab();
      ctCloseOverlay('sub-tag-remove-overlay');
    }).catch(function () { btn.disabled = false; btn.textContent = 'Remove'; err.textContent = 'Could not remove the tag. Please try again.'; err.style.display = ''; });
  });
  document.getElementById('sub-tag-remove-cancel').addEventListener('click', function () { ctCloseOverlay('sub-tag-remove-overlay'); });
  ['sub-tag-add-overlay', 'sub-tag-remove-overlay'].forEach(function (id) {
    var ov = document.getElementById(id);
    ov.addEventListener('click', function (e) { if (e.target === e.currentTarget) ctCloseOverlay(id); });
    ov.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); ctCloseOverlay(id); } });
  });
  document.getElementById('sub-filter-tag').addEventListener('change', function () { subVisibleCount = SUB_PAGE_SIZE; renderSubscribersTab(); });
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('[data-ct-retry]') : null;
    if (!a) return;
    e.preventDefault();
    ctLoad(false);
  });
'''

LOAD = "    ctLoad(fresh);\n"
FILTER = "      if (ctState.filterKey && !ctRecordHasKey(s, ctState.filterKey)) return false;\n"
HEADER_SUMMARY = "    headerHtml = ctHeaderWithTags(headerHtml);\n    summaryText = ctSummary(summaryText);\n"
RENDER_REFRESH = "    ctRefreshFilter();\n"
SELECT_BAR_SYNC = "    ctSyncBulkButtons(emails);\n"
ROW_WEBSITE = "          + ctTagsCell(s)\n"
ROW_FUB = "          + ctTagsCell(c)\n"
ROW_ALL = "        + ctTagsCell(s)\n"
FUB_TAGS = "      fubRecords.forEach(function (r) { r.fubTags = r.tags || []; });\n"
MC_TAGS = "      mcRecords.forEach(function (r, i) { r.mcTags = ((mc.contacts || [])[i] || {}).tags || []; });\n"
MERGE_FUB = "      ctMergeSourceTags(byKey[key], 'fubTags', c.tags);\n"
MERGE_MC = "      ctMergeSourceTags(byKey[key], 'mcTags', c.tags);\n"
DETAIL_RENDER = "    ctRenderDetail(record);\n"

HTML_FILTER = '''          <select id="sub-filter-tag" aria-label="Filter by tag" title="Filter by tag" style="border:1px solid #d2d2d7;border-radius:10px;padding:10px 12px;font-size:13px;font-family:inherit;background:#fff;">
            <option value="">Any tag</option>
          </select>
'''
HTML_SELECT_BAR = '''          <button type="button" id="sub-tag-add-btn" disabled style="border:1px solid #d2d2d7;background:#fff;border-radius:980px;padding:8px 16px;font-size:12.5px;cursor:pointer;font-family:inherit;">Add tag</button>
          <button type="button" id="sub-tag-remove-btn" disabled style="border:1px solid #d2d2d7;background:#fff;border-radius:980px;padding:8px 16px;font-size:12.5px;cursor:pointer;font-family:inherit;">Remove tag</button>
'''
HTML_MODALS = '''      <div id="sub-tag-add-overlay" role="dialog" aria-modal="true" aria-labelledby="sub-tag-add-title" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.4);z-index:100;align-items:center;justify-content:center;">
        <div style="background:#fff;border-radius:16px;padding:28px;width:100%;max-width:420px;margin:16px;max-height:86vh;overflow-y:auto;">
          <h3 id="sub-tag-add-title" style="font-size:16px;font-weight:600;margin:0 0 4px 0;">Add a tag</h3>
          <p class="panel-sub" id="sub-tag-add-to" style="margin:0 0 14px 0;"></p>
          <div id="sub-tag-add-input"></div>
          <div id="sub-tag-add-pick"></div>
          <p class="err-msg" id="sub-tag-add-err" style="display:none;color:#c0392b;font-size:13px;margin-top:10px;"></p>
          <div class="item-actions" style="margin-top:18px;">
            <button type="button" id="sub-tag-add-apply" class="primary">Apply</button>
            <button type="button" id="sub-tag-add-cancel">Cancel</button>
          </div>
        </div>
      </div>
      <div id="sub-tag-remove-overlay" role="dialog" aria-modal="true" aria-labelledby="sub-tag-remove-title" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.4);z-index:100;align-items:center;justify-content:center;">
        <div style="background:#fff;border-radius:16px;padding:28px;width:100%;max-width:420px;margin:16px;max-height:86vh;overflow-y:auto;">
          <h3 id="sub-tag-remove-title" style="font-size:16px;font-weight:600;margin:0 0 4px 0;">Remove a tag</h3>
          <p class="panel-sub" id="sub-tag-remove-to" style="margin:0 0 10px 0;"></p>
          <div id="sub-tag-remove-list"></div>
          <p class="panel-sub" style="margin:12px 0 0 0;font-size:12.5px;">Mailchimp and Follow Up Boss tags can only be changed there.</p>
          <p class="err-msg" id="sub-tag-remove-err" style="display:none;color:#c0392b;font-size:13px;margin-top:10px;"></p>
          <div class="item-actions" style="margin-top:18px;">
            <button type="button" id="sub-tag-remove-apply" class="primary">Remove</button>
            <button type="button" id="sub-tag-remove-cancel">Cancel</button>
          </div>
        </div>
      </div>
'''
HTML_DETAIL = '''          <div id="sub-detail-tags" style="margin:0 0 18px 0;"></div>
'''

CSS = '''  /* contact tags (2026-12-01): filled = hers, outline = Mailchimp / Follow Up Boss */
  .ctag { display:inline-flex; align-items:center; max-width:160px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:11.5px; font-weight:500; line-height:1; padding:4px 9px; border-radius:980px; margin:0 4px 4px 0; background:#f5f5f7; color:#1d1d1f; border:1px solid #f5f5f7; vertical-align:middle; }
  .ctag > span { overflow:hidden; text-overflow:ellipsis; }
  .ctag-src { background:#fff; color:#6e6e73; border-color:#d2d2d7; }
  .ctag-edit { overflow:visible; padding-right:4px; }
  .ctag-x { border:none; background:none; color:#6e6e73; font-size:15px; line-height:1; padding:0; margin:-4px 0; cursor:pointer; font-family:inherit; display:inline-flex; align-items:center; justify-content:center; min-width:24px; min-height:24px; border-radius:980px; }
  .ctag-x:hover, .ctag-x:focus { color:#1d1d1f; background:#e8e8ed; outline:none; }
  td.ctag-cell { min-width:150px; max-width:220px; }
  .ctag-empty { color:#6e6e73; }
  #sub-select-bar { flex-wrap:wrap; }
  #sub-tag-add-btn:disabled, #sub-tag-remove-btn:disabled { opacity:0.45; cursor:default; }
  #sub-filter-tag { max-width:240px; }
  .ctag-input-wrap { position:relative; }
  .ctag-field { display:flex; flex-wrap:wrap; align-items:center; gap:4px; min-height:44px; border:1px solid #d2d2d7; border-radius:10px; padding:5px 10px; background:#fff; cursor:text; }
  .ctag-field:focus-within { border-color:#1d1d1f; }
  .ctag-field input { flex:1 1 120px; min-width:80px; border:none; outline:none; font-size:14px; font-family:inherit; padding:5px 2px; background:transparent; min-height:30px; }
  .ctag-field .ctag { margin:0; }
  .ctag-count { font-size:11.5px; color:#6e6e73; margin:4px 0 0 2px; min-height:14px; }
  .ctag-count.over { color:#c0392b; }
  .ctag-sugg { display:none; position:absolute; left:0; right:0; top:calc(100% + 4px); background:#fff; border:1px solid #ebebed; border-radius:12px; box-shadow:0 8px 24px rgba(0,0,0,0.08); z-index:5; overflow:hidden; }
  .ctag-sugg button { display:flex; align-items:center; justify-content:space-between; gap:12px; width:100%; min-height:44px; padding:10px 14px; border:none; border-bottom:1px solid #f2f2f3; background:#fff; font-family:inherit; font-size:14px; color:#1d1d1f; cursor:pointer; text-align:left; }
  .ctag-sugg button:last-child { border-bottom:none; }
  .ctag-sugg button:hover, .ctag-sugg button:focus { background:#f5f5f7; outline:none; }
  .ctag-sugg button span { font-size:12px; color:#6e6e73; white-space:nowrap; }
  .ctag-row { display:flex; flex-wrap:wrap; align-items:center; margin:0 0 10px 0; }
  .ctag-row-label { flex:0 0 100%; font-size:12.5px; color:#6e6e73; margin:0 0 6px 0; }
  .ctag-row .item-actions button { padding:5px 12px; font-size:12px; }
  .ctag-note { font-size:12.5px; color:#6e6e73; margin:2px 0 0 0; flex:0 0 100%; }
  .ctag-pick { display:flex; flex-wrap:wrap; gap:6px; margin:8px 0 0 0; }
  .ctag-pick button { border:1px solid #d2d2d7; background:#fff; border-radius:980px; padding:6px 12px; font-size:12.5px; font-family:inherit; cursor:pointer; color:#1d1d1f; }
  .ctag-pick button:hover { background:#f5f5f7; }
  .ctag-rm-row { display:flex; align-items:center; gap:12px; min-height:44px; padding:6px 0; border-bottom:1px solid #f2f2f3; font-size:14px; cursor:pointer; }
  .ctag-rm-row:last-child { border-bottom:none; }
  .ctag-rm-row input { width:18px; height:18px; margin:0; flex:0 0 auto; }
  .ctag-rm-row span { color:#6e6e73; font-size:12.5px; }
  .ctag-sum-err { color:#6e6e73; }
  .ctag-sum-ok { color:#1d1d1f; }
  /* desktop: the Tags column must not squeeze Phone (the cell right before it) onto extra lines. View Details may
     still wrap, so long tag names never push the table past the panel. */
  @media (min-width: 861px) {
    #subscribers-table-wrap td:has(+ td.ctag-cell) { white-space:nowrap; }
  }
'''
CSS_PHONE = '''    /* contact tags: count on its own line, buttons two per row at 44 px; the tag filter spans the row */
    #sub-select-bar { gap:8px; }
    #sub-select-count { flex:1 1 100%; }
    #sub-select-bar button { flex:1 1 40%; max-width:calc(50% - 4px); box-sizing:border-box; min-height:44px; padding:8px 10px; white-space:nowrap; }
    /* (the base .ctag rules come later in the stylesheet, so these carry one more level of specificity) */
    select#sub-filter-tag { flex:1 1 100%; max-width:none; min-height:44px; }
    .ctag .ctag-x { min-width:36px; min-height:36px; margin:-10px -8px -10px 0; }
    .ctag-cell .ctag { max-width:140px; }
    .ctag-pick > button { min-height:44px; padding:8px 14px; }
    #sub-tag-add-overlay, #sub-tag-remove-overlay { padding:0 !important; align-items:flex-start !important; justify-content:stretch !important; z-index:600 !important; overflow-y:auto !important; -webkit-overflow-scrolling:touch; }
    #sub-tag-add-overlay > div, #sub-tag-remove-overlay > div { max-width:none !important; width:100% !important; margin:0 !important; border-radius:0 !important; min-height:100%; max-height:none !important; overflow:visible !important; padding:calc(18px + env(safe-area-inset-top)) 16px calc(24px + env(safe-area-inset-bottom)) !important; }
'''

# (name, "below" | "above", style, anchor line (must occur exactly once), content)
BLOCKS = [
    ("server", "above", "js", "async function handleAdminNotesList(request, env) {\n", SERVER),
    ("routes", "above", "js", '    if (url.pathname === "/api/admin/notes" && request.method === "GET") {\n', ROUTES),
    ("mailchimp-tags", "below", "js", "    createdAt: m.timestamp_opt || m.timestamp_signup,\n", MAILCHIMP_TAGS),
    ("admin-js", "above", "js", "  // --- Subscriber detail modal ---\n", ADMIN_JS),
    ("load", "below", "js", "    take('mailchimp', '/api/admin/subscribers/mailchimp' + q, { contacts: [], error: 'upstream_error' });\n", LOAD),
    ("filter", "below", "js", "      if (hasEmail && !s.email) return false;\n", FILTER),
    ("header-summary", "below", "js", "  function renderPagedTable(wrap, summaryText, headerHtml, allRowsHtml) {\n", HEADER_SUMMARY),
    ("render-refresh", "below", "js", "  function renderSubscribersTab() {\n", RENDER_REFRESH),
    ("select-bar-sync", "below", "js", "    document.getElementById('sub-select-count').textContent = emails.length + ' selected';\n", SELECT_BAR_SYNC),
    ("row-website", "above", "js", "          + '<td>' + escHtmlAdmin(s.source || '—') + '</td><td>' + (s.mailchimp_synced ? '<span class=\"badge badge-sync-ok\">Mailchimp</span>' : '') + '</td>'\n", ROW_WEBSITE),
    ("row-fub", "above", "js", "          + '<td>' + escHtmlAdmin(c.source || '—') + '</td><td>' + escHtmlAdmin(c.stage || '—') + '</td><td style=\"font-size:12.5px;\">' + occCell + '</td>' + viewDetailsCell(i) + '</tr>';\n", ROW_FUB),
    ("row-all", "above", "js", "        + '<td>' + fmtDate(s.subscribedAtDate) + '</td><td>' + escHtmlAdmin(s.subscribedAtLabel) + '</td>' + viewDetailsCell(i) + '</tr>';\n", ROW_ALL),
    ("fub-tags", "above", "js", "      var filteredFub = applySubscriberFiltersAndSort(fubRecords, function (s) { return s.subscribedAtDate ? new Date(s.subscribedAtDate).getTime() : null; });\n", FUB_TAGS),
    ("mc-tags", "above", "js", "      var filteredMc = applySubscriberFiltersAndSort(mcRecords, function (s) { return s.subscribedAtDate ? new Date(s.subscribedAtDate).getTime() : null; });\n", MC_TAGS),
    ("merge-fub-tags", "below", "js", "      else byKey[key] = { name: c.name, email: c.email, phone: c.phone, sources: [{ label: 'Follow Up Boss', at: c.createdAt }], fubId: c.id };\n", MERGE_FUB),
    ("merge-mc-tags", "below", "js", "      else byKey[key] = { name: c.name, email: c.email, phone: c.phone, sources: [{ label: 'Mailchimp', at: c.createdAt }], fubId: null };\n", MERGE_MC),
    ("detail-render", "below", "js", "    renderSubscriberAllFields(record);\n", DETAIL_RENDER),
    ("html-filter", "above", "html", '          <label style="display:flex;align-items:center;gap:5px;font-size:12.5px;color:#6e6e73;white-space:nowrap;"><input type="checkbox" id="sub-filter-has-phone" /> Has Phone</label>\n', HTML_FILTER),
    ("html-select-bar", "below", "html", '          <button type="button" id="sub-book-note-btn" style="border:1px solid #d2d2d7;background:#fff;border-radius:980px;padding:8px 16px;font-size:12.5px;cursor:pointer;font-family:inherit;">Book &amp; Note</button>\n', HTML_SELECT_BAR),
    ("html-modals", "above", "html", '      <div id="sub-book-note-overlay" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.4);z-index:100;align-items:center;justify-content:center;">\n', HTML_MODALS),
    ("html-detail", "below", "html", '          <p class="panel-sub" id="sub-detail-meta" style="margin:0 0 18px 0;"></p>\n', HTML_DETAIL),
    ("css", "above", "css", "  /* ADMIN-REDESIGN-K:BEGIN css */\n", CSS),
    ("css-phone", "below", "css", "    .field-row input, .field-row textarea, .field-row select { width:100% !important; }\n", CSS_PHONE),
]

# Inline swaps inside existing JS lines: (name, original phrase, replacement). The replacement is wrapped in
# /* ADMIN-TAGS:BEGIN name */ ... /* ADMIN-TAGS:END name */ and --remove puts the original back byte for byte.
ALLFIELDS_OLD = "if ((record.tags || []).length) pairs.push(['Tags',"
ALLFIELDS_NEW = "if (false) pairs.push(['Tags',"  # the Tags block under the meta line shows them instead (spec section 4)
ROW_MC_OLD = "'</td><td>' + escHtmlAdmin(c.status || '—') + '</td>'"
ROW_MC_NEW = "'</td>' + ctTagsCell(c) + '<td>' + escHtmlAdmin(c.status || '—') + '</td>'"
# The Mailchimp contact cache was filled without tags; a new key makes the first visit after deploy re-fetch them.
MC_CACHE_OLD = '"cache:contacts:mailchimp:v1"'
MC_CACHE_NEW = '"cache:contacts:mailchimp:v2"'
INLINE = [("allfields-tags", ALLFIELDS_OLD, ALLFIELDS_NEW), ("row-mailchimp", ROW_MC_OLD, ROW_MC_NEW), ("mc-cache-v2", MC_CACHE_OLD, MC_CACHE_NEW)]


def client_side_text():
    return {"admin-js": ADMIN_JS, "hooks": LOAD + FILTER + HEADER_SUMMARY + RENDER_REFRESH + SELECT_BAR_SYNC + ROW_WEBSITE + ROW_FUB + ROW_ALL + FUB_TAGS + MC_TAGS + MERGE_FUB + MERGE_MC + DETAIL_RENDER,
            "inline": ALLFIELDS_NEW + ROW_MC_NEW, "html": HTML_FILTER + HTML_SELECT_BAR + HTML_MODALS + HTML_DETAIL, "css": CSS + CSS_PHONE}


def assert_template_safe():
    # Everything except the server hunks lives inside backtick templates: no backslash, backtick or dollar-brace.
    for name, text in client_side_text().items():
        for bad in ("\\", "`", "${"):
            assert bad not in text, f"{name}: contains {bad!r} (worker.js template-literal rule)"
    for text in (SERVER, ROUTES, MAILCHIMP_TAGS, ADMIN_JS):
        assert "mailchimp.com" not in text.lower() and "followupboss" not in text.lower(), "contact tags must not call Mailchimp or Follow Up Boss"
        assert ".put(" not in text, "contact tags must not write KV"


def markers(name, style, indent):
    if style == "html":
        return f"{indent}<!-- {TAG}:BEGIN {name} -->\n", f"{indent}<!-- {TAG}:END {name} -->\n"
    if style == "css":
        return f"{indent}/* {TAG}:BEGIN {name} */\n", f"{indent}/* {TAG}:END {name} */\n"
    return f"{indent}// {TAG}:BEGIN {name}\n", f"{indent}// {TAG}:END {name}\n"


def inline_markers(name):
    return f"/* {TAG}:BEGIN {name} */ ", f" /* {TAG}:END {name} */"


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
    b_mark, e_mark = inline_markers(name)
    b = s.find(b_mark)
    if b == -1:
        return None
    assert s.find(b_mark, b + 1) == -1, f"{name}: two BEGIN markers"
    e = s.find(e_mark, b)
    assert e != -1, f"{name}: BEGIN without END"
    return b, e + len(e_mark)


def anchor_span(s, key):
    """(line_start, line_end) of the one line holding `key`; refuses a missing or duplicated anchor."""
    n = s.count(key)
    assert n == 1, f"anchor found {n} times (expected 1): {key[:100]!r}"
    at = s.index(key)
    start = s.rfind("\n", 0, at) + 1
    assert start == at, f"anchor does not start a line: {key[:100]!r}"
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
    name, old, new = item
    n = s.count(old)
    assert n == 1, f"{name}: phrase found {n} times (expected 1): {old!r}"
    b, e = inline_markers(name)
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
    s = remove(s)  # every run starts from the original bytes, so a re-run is exact
    for block in BLOCKS:
        s = apply_one(s, block)
    for item in INLINE:
        s = apply_inline(s, item)
    return s


def status(s):
    found = [find_block(s, b[0]) is not None for b in BLOCKS] + [find_inline(s, i[0]) is not None for i in INLINE]
    return "applied" if all(found) else ("absent" if not any(found) else "partial")


def sha(s):
    return hashlib.sha256(s.encode("utf-8")).hexdigest()[:8]


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) > 1 or any(f not in ("--check", "--remove") for f in flags):
        print(__doc__)
        sys.exit(64)
    assert_template_safe()
    path = args[0] if args else "worker.js"
    s = open(path, encoding="utf-8").read()
    st = status(s)
    if "--check" in flags:
        # Also proves a clean apply is possible when absent (anchors present exactly once) without writing anything.
        note = ""
        if st == "absent":
            try:
                out = apply(s)
                note = f"; applies cleanly -> sha256 {sha(out)}"
            except AssertionError as err:
                note = f"; would NOT apply: {err}"
        print(f"{TAG} {st}: {path} (sha256 {sha(s)}{note})")
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    if "--remove" in flags:
        out = remove(s)
    else:
        if st == "applied":
            print(f"{TAG} apply: refusing, already applied to {path} (sha256 {sha(s)}); use --remove first")
            sys.exit(3)
        out = apply(s)
    if out == s:
        print(f"{TAG} {'remove' if '--remove' in flags else 'apply'}: no change ({st}): {path} (sha256 {sha(s)})")
        return
    open(path, "w", encoding="utf-8").write(out)
    print(f"{TAG} {'removed from' if '--remove' in flags else 'applied to'} {path} ({status(out)}): sha256 {sha(s)} -> {sha(out)}")


if __name__ == "__main__":
    main()
