// OIH admin redesign phase J (2026-11-30): checks for _checks/patch_admin_redesign_j_inbox.py (one-tap Archive / Close /
// Move to Test with Undo on every Inbox card, Follow Up Boss filing in D1, unmatched email Archive + Undo, QA lows E2 F1 F2).
// Runs only when J is applied. Offline: D1, KV, Follow Up Boss and the DOM are mocked; nothing is fetched or sent.
'use strict';
module.exports = async function adminInboxJSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('ADMIN-REDESIGN-J:BEGIN') === -1) {
    console.log('  SKIP  Inbox quick actions (phase J): not applied to this worker.js (see _checks/patch_admin_redesign_j_inbox.py)');
    return;
  }
  const NAMES = ['handleAdminInquiryFile', 'handleAdminInquiryFubState', 'handleAdminMailSyncUnignore', 'jxApplyFubState', 'handleAdminInquiries', 'JX_ADMIN_JS', 'renderAdminDashboardPage', 'FALLBACK_CHROME'];
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, Intl,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} },
    fetch: async () => { throw new Error('no network in smoke'); } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;
  const block = (name) => { const b = src.indexOf('ADMIN-REDESIGN-J:BEGIN ' + name); const e = src.indexOf('ADMIN-REDESIGN-J:END ' + name); return b === -1 || e === -1 ? '' : src.slice(b, e); };

  const LOGIN = 'narges@ottawaidealhomes.ca';
  let kvWrites = 0; const fubState = new Map(), sql = [], rows = new Map(), activity = [];
  const kv = { async get(k) { if (k === 'admin:session:tok') return LOGIN; if (k === 'admin:user:' + LOGIN) return JSON.stringify({ name: 'Narges', email: LOGIN }); return null; }, async put() { kvWrites++; }, async delete() { kvWrites++; } };
  const db = { prepare(q) { let a = []; const st = {
    bind(...b) { a = b; return st; },
    async run() { sql.push([q, a]);
      if (/^INSERT INTO inquiry_fub_state/.test(q)) fubState.set(a[0], { fub_event_id: a[0], status: a[1], folder: a[2], prev_status: a[3] });
      if (/^UPDATE inquiries SET status = \? WHERE id = \?/.test(q) && rows.has(a[1])) rows.get(a[1]).status = a[0];
      if (/^UPDATE inquiries SET folder = \? WHERE id IN/.test(q)) a.slice(1).forEach((id) => { if (rows.has(id)) rows.get(id).folder = a[0] === 'test' ? 'test' : null; });
      if (/^DELETE FROM inquiry_fub_state/.test(q)) fubState.delete(a[0]);
      return { meta: { changes: 1 } }; },
    async first() { sql.push([q, a]);
      if (/FROM inquiry_fub_state WHERE fub_event_id = \?/.test(q)) return fubState.get(a[0]) || null;
      if (/FROM inquiries WHERE id = \?/.test(q)) return rows.has(a[0]) ? Object.assign({ email: 'x@nrgtech.ca' }, rows.get(a[0])) : null;
      return null; },
    async all() { sql.push([q, a]);
      if (/FROM inquiry_activity WHERE inquiry_id = \? AND type = 'status_change'/.test(q)) return { results: activity.filter((x) => x.id === a[0]).map((x) => ({ detail: x.detail })) };
      if (/SELECT id, email FROM inquiries WHERE id IN/.test(q)) return { results: a.filter((id) => rows.has(id)).map((id) => ({ id, email: 'x@nrgtech.ca' })) };
      if (/FROM inquiry_fub_state WHERE fub_event_id IN/.test(q)) return { results: a.map((id) => fubState.get(id)).filter(Boolean) }; return { results: [] }; } }; return st; } };
  const env = { BLOG_KV: kv, OIH_DB: db, FUB_API_KEY: 'x' };
  const req = (path, body) => new Request('https://ottawaidealhomes.ca' + path, body ? { method: 'POST', headers: { cookie: 'admin_session=tok', 'content-type': 'application/json' }, body: JSON.stringify(body) } : { headers: { cookie: 'admin_session=tok' } });
  const anon = (path, body) => new Request('https://ottawaidealhomes.ca' + path, { method: 'POST', body: JSON.stringify(body || {}) });
  const fub = (id, name) => ({ id: 'fub-' + id, readonly: true, category: 'followupboss', status: 'new', name, email: name.toLowerCase().replace(' ', '.') + '@nrgtech.ca', created_at: '2026-11-2' + id + 'T10:00:00Z' });

  await check('Inbox J: blocks, routes and swaps in place; dashboard inline scripts parse; page code template-safe; old desktop Archive/Move to Test replaced by the row; Ignore is Archive; Contacts wording (F1); Ask HAIPA hit area (E2)', () => {
    for (const n of ['server', 'fub-merge', 'admin-js', 'css', 'routes']) assert(block(n), 'block missing: ' + n);
    const html = T.renderAdminDashboardPage(T.FALLBACK_CHROME, { name: 'Narges' });
    assert(inlineScriptsParse(html, 'admin dashboard (J)') >= 2);
    for (const t of [T.JX_ADMIN_JS, block('css')]) assert(t.indexOf('\\') === -1 && t.indexOf('`') === -1 && t.indexOf('${') === -1, 'template-literal rule broken');
    assert(html.indexOf("+ '</div>' + jxRowHtml(it) + '</div>';") !== -1, 'row on every card');
    assert(block('css').indexOf('#inbox-list .item-actions [data-action], #inbox-list .item-actions .folder-btn { display:none !important; }') !== -1);
    assert(html.indexOf('font-family:inherit;">Archive</button>') !== -1 && html.indexOf('">Ignore</button>') === -1 && html.indexOf('or archive it.') !== -1, 'unmatched email Archive');
    assert(html.indexOf('+ Add Contact</button>') !== -1 && html.indexOf('>Add a contact</h3>') !== -1 && html.indexOf('>Import contacts from a file</h3>') !== -1 && html.indexOf('Add Contact</button>') !== -1);
    assert(!/>\+? ?Add Subscriber<|'Add Subscriber'|>Add a subscriber<|>Import subscribers/.test(html), 'old Subscriber wording left (visible text)');
    assert(/@media \(min-width: 861px\)[\s\S]*\.jx-btn \{ flex:0 0 auto; min-height:32px;[^}]*font-weight:400; \}/.test(block('css')), 'desktop pills: small, quiet, at least 32 px');
    assert(block('css').indexOf('.m-top-haipa::after { content:""; position:absolute; left:-4px; right:-4px; top:-7px; bottom:-7px; }') !== -1, 'E2 hit area');
    assert(!/<[a-z][^<>]*<!-- ADMIN-REDESIGN-/.test(html), 'a marker comment inside an HTML tag');
  });

  await check('Inbox J: FUB filing API is admin-only, validated, D1 only (no KV, no Follow Up Boss call); clear un-files; unmatched-email Undo puts only an archived email back', async () => {
    assert.equal((await T.handleAdminInquiryFubState(anon('/api/admin/inquiries/fub-state', { eventId: '1', status: 'archived' }), env)).status, 401);
    assert.equal((await T.handleAdminMailSyncUnignore(anon('/api/admin/mail-sync/unignore', { id: 1 }), env)).status, 401);
    for (const bad of [{ eventId: 'abc', status: 'archived' }, { eventId: '7', status: 'deleted' }, { eventId: '7', folder: 'trash' }]) assert.equal((await T.handleAdminInquiryFubState(req('/api/admin/inquiries/fub-state', bad), env)).status, 400, JSON.stringify(bad));
    let j = await (await T.handleAdminInquiryFubState(req('/api/admin/inquiries/fub-state', { eventId: 'fub-7', status: 'archived', folder: 'inbox' }), env)).json();
    assert.deepEqual([j.eventId, j.status, j.folder], ['7', 'archived', null]); assert.equal(fubState.get('7').status, 'archived');
    j = await (await T.handleAdminInquiryFubState(req('/api/admin/inquiries/fub-state', { eventId: '7', clear: true }), env)).json(); assert(!fubState.has('7'));
    sql.length = 0; assert.equal((await T.handleAdminMailSyncUnignore(req('/api/admin/mail-sync/unignore', { id: 12 }), env)).status, 200);
    assert(sql.some(([q, a]) => /UPDATE mailbox_messages SET matched = 0 WHERE id = \? AND matched = -1/.test(q) && a[0] === 12));
    assert.equal(kvWrites, 0);
  });

  await check('Inbox J: FUB state applied per tab — filed cards leave the Inbox and show under Archived / Closed / Test; a new message from the same person still shows; the Inbox route reads FUB for those tabs too', async () => {
    fubState.clear();
    fubState.set('2', { fub_event_id: '2', status: 'archived', folder: null }); fubState.set('3', { fub_event_id: '3', status: 'closed', folder: null }); fubState.set('4', { fub_event_id: '4', status: 'new', folder: 'test' });
    const items = [fub(1, 'Client One'), fub(2, 'Client Two'), fub(3, 'Client Three'), fub(4, 'Client Four'), fub(5, 'Client Two')];
    const ids = async (status) => (await T.jxApplyFubState(env, items, status)).map((x) => x.id).join(',');
    assert.equal(await ids('active'), 'fub-1,fub-5', 'Inbox (fub-5 = new message from the archived person)');
    assert.equal(await ids('archived'), 'fub-2'); assert.equal(await ids('closed'), 'fub-3'); assert.equal(await ids('test'), 'fub-4'); assert.equal(await ids('all'), 'fub-1,fub-2,fub-3,fub-4,fub-5', 'All includes the Test folder, as for website inquiries');
    const two = (await T.jxApplyFubState(env, items, 'archived'))[0]; assert(two.fub_filed && two.status === 'archived');
    ctx.fetchFubInquiries = async () => items.map((x) => Object.assign({}, x)); ctx.fetchLocalInquiryEmails = async () => new Set(); ctx.fetchFubAccountDomain = async () => null;
    const arch = await (await T.handleAdminInquiries(req('/api/admin/inquiries?category=all&status=archived'), env)).json();
    assert.deepEqual(arch.inquiries.map((x) => x.id), ['fub-2'], 'Archived tab: ' + JSON.stringify(arch.inquiries.map((x) => x.id)));
    const act = await (await T.handleAdminInquiries(req('/api/admin/inquiries?category=all&status=active'), env)).json();
    assert.deepEqual(act.inquiries.map((x) => x.id).sort(), ['fub-1', 'fub-5']);
  });

  await check('Inbox J QA J1: rendered /admin shows no ADMIN-REDESIGN text, every inline JS marker sits outside a string literal, and the card buttons carry no stray attributes', () => {
    const html = T.renderAdminDashboardPage(T.FALLBACK_CHROME, { name: 'Narges' });
    const visible = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
    assert(visible.indexOf('ADMIN-REDESIGN') === -1, 'marker text in visible HTML');
    const bad = [];
    const re = /\/\* ADMIN-REDESIGN-[A-Z]:(BEGIN|END) [a-z0-9-]+ \*\//g; let m;
    while ((m = re.exec(src))) {
      const lineStart = src.lastIndexOf('\n', m.index) + 1, before = src.slice(lineStart, m.index).replace(/\/\* ADMIN-REDESIGN-[^*]*\*\//g, '');
      const quotes = (before.match(/(?<!\\)'/g) || []).length;
      if (quotes % 2) bad.push(m[0] + ' @' + src.slice(0, m.index).split('\n').length);
    }
    assert.deepEqual(bad, [], 'markers inside a string literal');
    assert(src.indexOf('data-haipa-inquiry-id="\' + it.id + \'">HAIPA</button>\'') !== -1, 'HAIPA button string intact');
    const at = src.indexOf("openReportView('Unmatched emails'"), fn = src.slice(at, src.indexOf("+ html);", at));
    assert(fn.indexOf('or archive it.</p>') !== -1 && fn.indexOf('ADMIN-REDESIGN') === -1, 'unmatched sheet line clean');
  });

  await check('Inbox J QA J2/J3/J4b (server): one quick action = one call that answers with the state from just before; Archive/Close from Test also leave Test; Back to Inbox restores the earlier status (Viewed only when unknown); FUB the same', async () => {
    rows.set(31, { id: 31, status: 'new', folder: 'test' }); rows.set(32, { id: 32, status: 'archived', folder: null }); rows.set(33, { id: 33, status: 'closed', folder: null });
    activity.push({ id: 32, detail: 'Status changed from "Archived" to "Archived"' }, { id: 32, detail: 'Status changed from "Client Replied" to "Archived"' });
    assert.equal((await T.handleAdminInquiryFile(anon('/api/admin/inquiries/file', { id: 31, status: 'archived' }), env)).status, 401);
    let j = await (await T.handleAdminInquiryFile(req('/api/admin/inquiries/file', { id: 31, status: 'archived', folder: 'inbox' }), env)).json();
    assert.deepEqual(JSON.parse(JSON.stringify(j.prev)), { status: 'new', folder: 'test' }); assert.deepEqual([rows.get(31).status, rows.get(31).folder], ['archived', null], 'left Test, under Archived');
    j = await (await T.handleAdminInquiryFile(req('/api/admin/inquiries/file', { id: 32, status: 'restore', folder: 'inbox' }), env)).json();
    assert.equal(rows.get(32).status, 'client_replied', 'restored from the activity log'); assert.equal(j.prev.status, 'archived');
    await T.handleAdminInquiryFile(req('/api/admin/inquiries/file', { id: 33, status: 'restore', folder: 'inbox' }), env);
    assert.equal(rows.get(33).status, 'read', 'Viewed when unknown');
    assert.equal((await T.handleAdminInquiryFile(req('/api/admin/inquiries/file', { id: 31, status: 'gone' }), env)).status, 400);
    assert.equal((await T.handleAdminInquiryFile(req('/api/admin/inquiries/file', { id: 999, status: 'closed' }), env)).status, 404);
    fubState.clear();
    j = await (await T.handleAdminInquiryFubState(req('/api/admin/inquiries/fub-state', { eventId: '40', folder: 'test' }), env)).json();
    assert.equal(j.prev.filed, false); assert.equal(fubState.get('40').folder, 'test');
    j = await (await T.handleAdminInquiryFubState(req('/api/admin/inquiries/fub-state', { eventId: '40', status: 'closed', folder: 'inbox' }), env)).json();
    assert.deepEqual([fubState.get('40').status, fubState.get('40').folder], ['closed', null], 'FUB card left Test, under Closed'); assert.equal(j.prev.folder, 'test');
    j = await (await T.handleAdminInquiryFubState(req('/api/admin/inquiries/fub-state', { eventId: '40', status: 'restore', folder: 'inbox' }), env)).json();
    assert.equal(fubState.get('40').status, 'new', 'FUB Back to Inbox = status before Closed'); assert.equal(j.prev.status, 'closed');
    assert.equal(kvWrites, 0);
  });

  await check('Inbox J (client): row per tab with aria-labels; Archive/Close from Test send folder inbox (J2); Undo sends the server-reported previous state (J4b); two quick actions keep two undos (J4a); unmatched email toast only after success (J4c)', async () => {
    const calls = []; let reply = {};
    const mk = () => ({ attrs: {}, style: {}, children: [], innerHTML: '', parentNode: null, setAttribute(k, v) { this.attrs[k] = v; }, addEventListener() {}, appendChild(c) { c.parentNode = this; this.children.push(c); return c; }, removeChild(c) { this.children.splice(this.children.indexOf(c), 1); c.parentNode = null; } });
    const doc = { _els: {}, getElementById(id) { return this._els[id] || null; }, createElement: mk, body: { appendChild(e) { doc._els[e.id] = e; } }, addEventListener() {} };
    const p = { console: { log() {}, error() {} }, document: doc, setTimeout: () => 0, clearTimeout() {}, Promise, JSON, String, Object, Array, Math, Date, parseInt,
      escHtmlAdmin: (x) => String(x == null ? '' : x).split('&').join('&amp;').split('<').join('&lt;').split('"').join('&quot;'),
      currentInboxStatus: 'active', inboxItemsCache: [], loadInbox() {}, refreshInboxBadge() {}, openUnmatchedEmails() {}, loadMailboxStatus() {},
      fetch: (url, o) => { calls.push(url + ' ' + o.body); return Promise.resolve({ ok: true, json: () => Promise.resolve(Object.assign({ ok: true }, reply)) }); } };
    p.globalThis = p; vm.createContext(p);
    new vm.Script(T.JX_ADMIN_JS, { filename: 'jx.js' }).runInContext(p);
    const labels = (tab) => { p.currentInboxStatus = tab; return (p.jxRowHtml({ id: 1, name: 'Client A' }).match(/>([^<]+)<\/button>/g) || []).map((x) => x.slice(1, -9)).join(' · '); };
    assert.equal(labels('active'), 'Archive · Close · Move to Test'); assert.equal(labels('test'), 'Back to Inbox · Archive · Close');
    p.currentInboxStatus = 'active'; assert(p.jxRowHtml({ id: 1, name: 'Client A' }).indexOf('aria-label="Archive inquiry from Client A"') !== -1);
    const card = (id) => ({ getAttribute: () => String(id), classList: { add() {} }, parentNode: null });
    const flush = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => setImmediate(r)); };
    const api = () => calls.filter((c) => c.indexOf('/api/') === 0);
    // J2 from Test
    p.currentInboxStatus = 'test'; p.inboxItemsCache = [{ id: 21, name: 'Client T', status: 'new', folder: 'test' }, Object.assign(fub(22, 'Client F'), { folder: 'test', fub_filed: true })];
    reply = { prev: { status: 'new', folder: 'test' } }; calls.length = 0;
    p.jxDo(card(21), 'archived'); p.jxDo(card('fub-22'), 'closed'); await flush();
    assert.deepEqual(api(), ['/api/admin/inquiries/file {"id":21,"status":"archived","folder":"inbox"}', '/api/admin/inquiries/fub-state {"eventId":"fub-22","status":"closed","folder":"inbox"}']);
    // J4a: both toasts keep their own Undo; J4b: Undo sends the server's previous state (not the list snapshot)
    const undoable = p.jxToasts.filter((t) => t.undo);
    assert.equal(undoable.length, 2, 'two quick actions, two undos');
    calls.length = 0; await p.jxRunUndo(undoable[0]); await p.jxRunUndo(undoable[1]); await flush();
    assert.deepEqual(api(), ['/api/admin/inquiries/file {"id":21,"status":"new","folder":"test"}', '/api/admin/inquiries/fub-state {"eventId":"fub-22","status":"new","folder":"test"}']);
    p.currentInboxStatus = 'active'; p.inboxItemsCache = [{ id: 23, name: 'Client R', status: 'replied', folder: null }];
    reply = { prev: { status: 'client_replied', folder: null } }; calls.length = 0; p.jxDo(card(23), 'closed'); await flush();
    calls.length = 0; await p.jxRunUndo(p.jxToasts.filter((t) => t.undo).pop()); await flush();
    assert.deepEqual(api(), ['/api/admin/inquiries/file {"id":23,"status":"client_replied","folder":"inbox"}'], 'Undo uses the server-reported status');
    assert.equal(p.jxLastToast.el.innerHTML.indexOf('Undone') !== -1, true);
    // Back to Inbox from Archived asks the server to restore; FUB unfiled undo clears
    p.currentInboxStatus = 'archived'; p.inboxItemsCache = [{ id: 24, name: 'Client B', status: 'archived', folder: null }]; calls.length = 0; reply = { prev: { status: 'archived', folder: null } };
    p.jxDo(card(24), 'inbox'); await flush();
    assert.deepEqual(api(), ['/api/admin/inquiries/file {"id":24,"status":"restore","folder":"inbox"}']);
    p.currentInboxStatus = 'active'; p.inboxItemsCache = [Object.assign(fub(8, 'Charaf Sample'), { fub_filed: false })]; reply = { prev: { status: 'new', folder: null, filed: false } }; calls.length = 0;
    p.jxDo(card('fub-8'), 'archived'); await flush(); calls.length = 0; await p.jxRunUndo(p.jxToasts.filter((t) => t.undo).pop()); await flush();
    assert.deepEqual(api(), ['/api/admin/inquiries/fub-state {"eventId":"fub-8","clear":true}']);
    assert.equal(p.jxToasts.length <= 3, true, 'at most three toasts');
    // names and mail
    assert.equal(p.jxName({ email: 'client9@nrgtech.ca' }), 'client9@nrgtech.ca'); assert.equal(p.jxName({}), 'No name');
    p.jxMailArchived('5', ''); assert(p.jxLastToast.el.innerHTML.indexOf('>Email archived<') !== -1 && p.jxLastToast.undoErr === 'Couldn’t undo. Nothing was deleted.');
    const t = p.jxToasts.filter((x) => x.undoErr.indexOf('tab') !== -1)[0]; assert(t === undefined || /It’s in the (Archived|Closed|Test|Inbox) tab\./.test(t.undoErr));
    assert(src.indexOf("if (r && r.ok) jxMailArchived(btn.getAttribute('data-ignore'), btn.getAttribute('data-ignore-label')); else jxToast(jxT('jx.err'), null);") !== -1, 'mail toast only after success');
    assert(T.JX_ADMIN_JS.indexOf("'jx.restored': 'Undone'") !== -1 && T.JX_ADMIN_JS.indexOf('PLACEHOLDER') === -1);
  });
};
