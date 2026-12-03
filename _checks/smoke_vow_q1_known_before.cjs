// VOW Q1 option (a) (2026-11-30): checks for _checks/patch_vow_q1_known_before.py. Inbound mail confirms an address
// for sold data only if the address was a known contact (non-VOW inquiry or subscriber row) before the account was
// created. QA F2 repro in OIH/Admin-Redesign/qa/2026-11-30-vow-q1-safeguard-signoff.md. Offline: SQLite D1, Map KV,
// stubbed Resend/SimplyRETS/Anthropic; nothing leaves the machine. Test addresses @nrgtech.ca.
'use strict';
module.exports = async function vowQ1KnownBeforeSmoke({ check, vm, assert, src }) {
  if (src.indexOf('VOW-Q1-KNOWN:BEGIN gate') === -1) {
    console.log('  SKIP  VOW Q1 known-before (option a): not applied to this worker.js (see _checks/patch_vow_q1_known_before.py)');
    return;
  }
  const { DatabaseSync } = require('node:sqlite');
  const { webcrypto } = require('crypto');
  const W = { mails: [], kv: new Map(), db: new DatabaseSync(':memory:') };
  W.db.exec('CREATE TABLE inquiries (id INTEGER PRIMARY KEY AUTOINCREMENT, category TEXT, name TEXT, email TEXT, phone TEXT, message TEXT, details_json TEXT, status TEXT, created_at INTEGER, fub_synced INTEGER, fub_sync_error TEXT, mailchimp_synced INTEGER, mailchimp_sync_error TEXT, source TEXT, address TEXT)');
  W.db.exec('CREATE TABLE mailbox_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, graph_id TEXT UNIQUE, internet_message_id TEXT, folder TEXT, direction TEXT, counterpart_email TEXT, counterpart_name TEXT, subject TEXT, body_text TEXT, received_at INTEGER, matched INTEGER NOT NULL DEFAULT 0, inquiry_email TEXT, activity_logged INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)');
  W.db.exec('CREATE TABLE inquiry_activity (id INTEGER PRIMARY KEY AUTOINCREMENT, inquiry_id INTEGER, email TEXT, type TEXT NOT NULL, detail TEXT NOT NULL, actor TEXT, created_at INTEGER NOT NULL, ref_id TEXT)');
  W.db.exec('CREATE TABLE subscribers (email TEXT PRIMARY KEY, name TEXT, phone TEXT, source TEXT, mailchimp_synced INTEGER, created_at INTEGER, unsubscribed_at INTEGER, unsubscribe_source TEXT, consent_method TEXT, consent_note TEXT, consent_at INTEGER, added_by TEXT)');
  const CLOSED = { mlsId: 249855138, listingId: 'X14141344', listPrice: 849900, address: { full: '5607 Trudeau Avenue', city: 'Orleans' }, property: { type: 'RES', bedrooms: 4 }, photos: [], mls: { status: 'Closed', statusText: 'Sold' }, sales: { closePrice: 822000, closeDate: '2027-03-01T00:00:00Z' }, agent: { id: 'OTHER' }, geo: { lat: 45.4, lng: -75.5 } };
  async function stubFetch(input, init) {
    const u = String(input && input.url ? input.url : input);
    if (u.indexOf('https://api.resend.com/') === 0) { const b = JSON.parse((init && init.body) || '{}'); W.mails.push({ to: [].concat(b.to || []).join(','), html: b.html || '' }); return new Response('{"id":"e1"}'); }
    if (u.indexOf('https://api.simplyrets.com/properties?') === 0) return new Response(JSON.stringify(new URL(u).searchParams.getAll('status').join(',').indexOf('Closed') !== -1 ? [CLOSED] : []));
    return new Response('{}');
  }
  const d1 = { prepare(sql) { let args = []; const st = { bind(...a) { args = a.map((x) => (x === undefined ? null : typeof x === 'boolean' ? (x ? 1 : 0) : x)); return st; },
    async first(col) { const r = W.db.prepare(sql).get(...args); const o = r ? Object.assign({}, r) : null; return col && o ? o[col] : o; },
    async all() { return { results: W.db.prepare(sql).all(...args).map((r) => Object.assign({}, r)) }; },
    async run() { const s = W.db.prepare(sql); if (/\bRETURNING\b/i.test(sql)) { const r = s.all(...args); return { results: r, meta: { changes: r.length } }; } const r = s.run(...args); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; } }; return st; },
    async batch(x) { const o = []; for (const s of x) o.push(await s.run()); return o; }, async exec(q) { W.db.exec(q); return {}; } };
  const KV = { get: async (k) => (W.kv.has(k) ? W.kv.get(k) : null), put: async (k, v) => { W.kv.set(k, String(v)); }, delete: async (k) => { W.kv.delete(k); }, list: async () => ({ keys: [], list_complete: true }) };
  const env = { BLOG_KV: KV, OIH_DB: d1, RESEND_API_KEY: 're_smoke', SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's' };
  const c = { console: { log() {}, warn() {}, error() {}, info() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, fetch: stubFetch, crypto: webcrypto, structuredClone,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: { match: async () => undefined, put: async () => {}, delete: async () => false } } };
  c.globalThis = c; vm.createContext(c);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {'), { filename: 'worker.js' }).runInContext(c);
  const waits = [];
  async function call(path, { method = 'GET', body, cookie, ip = '198.51.100.9' } = {}) {
    const h = new Headers(); h.set('CF-Connecting-IP', ip); if (cookie) h.set('Cookie', cookie); if (body !== undefined) h.set('content-type', 'application/json');
    const res = await c.__wk.fetch(new Request('https://ottawaidealhomes.ca' + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined }), env, { waitUntil: (p) => waits.push(Promise.resolve(p).catch(() => {})), passThroughOnException() {} });
    await Promise.all(waits.splice(0));
    const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch (e) { json = null; }
    const m = /vow_session=([^;]+)/.exec(res.headers.get('set-cookie') || '');
    return { status: res.status, json, text, cookie: m ? 'vow_session=' + m[1] : null };
  }
  let n = 0; const ip = () => '203.0.113.' + ((++n % 250) + 1);
  const register = (email) => call('/api/vow/register', { method: 'POST', ip: ip(), body: { name: 'Smoke KB', email, phone: '', password: 'Passw0rd!aa', agreedTerms: true } });
  const session = async (ck) => (await call('/api/vow/session', { cookie: ck })).json;
  const sold = (ck) => call('/search/api/results?transactionType=sold', { cookie: ck });
  let gid = 0;
  const mail = (e, matched, at) => W.db.prepare("INSERT INTO mailbox_messages (graph_id, folder, direction, counterpart_email, subject, body_text, received_at, matched, created_at) VALUES (?, 'inbox', 'inbound', ?, 's', 'b', ?, ?, ?)").run('k' + (++gid), e, at || Date.now() - 20 * 86400000, matched, Date.now());
  const inquiry = (e, category, ageMs, at) => W.db.prepare('INSERT INTO inquiries (category, name, email, message, status, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(category, 'KB', e, 'm', 'new', at || Date.now() - ageMs);
  // What the hourly rematch in syncMailboxToInquiries does once the address is a known contact (the sign-up's
  // vow_registration inquiry makes it one); the real loop needs Microsoft Graph, so the same UPDATE is run here.
  const rematch = (e) => W.db.prepare("UPDATE mailbox_messages SET matched = 1, inquiry_email = ?, activity_logged = 1 WHERE matched = 0 AND direction = 'inbound' AND counterpart_email = ?").run(e, e);
  const later = () => new Promise((r) => setTimeout(r, 3));
  await call('/api/vow/session');
  const DAY = 86400000;

  await check('VOW Q1 known-before: QA F2 repro: old unmatched Inbox mail, sign-up (vow_registration), rematch sets matched = 1 -> still no sold data; nothing stored', async () => {
    const e = 'smoke-kb-repro@nrgtech.ca'; mail(e, 0);
    const a = await register(e);
    assert(W.db.prepare("SELECT COUNT(*) AS n FROM inquiries WHERE email = ? AND category = 'vow_registration'").get(e).n >= 1, 'sign-up wrote vow_registration');
    rematch(e); assert.equal(W.db.prepare('SELECT matched FROM mailbox_messages WHERE counterpart_email = ?').get(e).matched, 1, 'rematched');
    const s = await session(a.cookie); assert.equal(s.emailVerified, false); assert.equal((await sold(a.cookie)).status, 403);
    assert.equal(W.db.prepare('SELECT COUNT(*) AS n FROM app_state WHERE key = ?').get('vow:verified:' + e).n, 0, 'no verified record');
    // The sign-up also adds a subscribers row (recordInquiry); it is created after the account, so it does not count.
    assert(W.db.prepare('SELECT created_at FROM subscribers WHERE email = ?').get(e), 'subscriber row from the sign-up');
  });

  await check('VOW Q1 known-before: a real prior client (non-VOW inquiry before the account, or a subscriber row before it) still gets sold data, sold-only', async () => {
    const e1 = 'smoke-kb-client@nrgtech.ca'; inquiry(e1, 'home_evaluation', 40 * DAY); mail(e1, 1);
    const a = await register(e1); const s = await session(a.cookie);
    assert.equal(s.emailVerified, true); assert.equal(s.portalVerified, false); assert.equal((await sold(a.cookie)).status, 200);
    const e2 = 'smoke-kb-sub@nrgtech.ca'; W.db.prepare("INSERT INTO subscribers (email, source, mailchimp_synced, created_at) VALUES (?, 'Newsletter', 1, ?)").run(e2, Date.now() - 90 * DAY); mail(e2, 1);
    const b = await register(e2); assert.equal((await session(b.cookie)).emailVerified, true, 'subscriber before the account counts');
  });

  await check('VOW Q1 known-before: an inquiry or subscriber row created after the account, a vow_registration before it, or an account without createdAt do not count', async () => {
    const e1 = 'smoke-kb-after@nrgtech.ca'; mail(e1, 1);
    const a = await register(e1); await later(); inquiry(e1, 'contact', 0);
    assert.equal((await session(a.cookie)).emailVerified, false, 'inquiry after the account');
    const e2 = 'smoke-kb-oldvow@nrgtech.ca'; inquiry(e2, 'vow_registration', 30 * DAY); mail(e2, 1);
    const b = await register(e2); assert.equal((await session(b.cookie)).emailVerified, false, 'an earlier vow_registration is not a client');
    const e3 = 'smoke-kb-nocreated@nrgtech.ca'; inquiry(e3, 'contact', 30 * DAY); mail(e3, 1);
    // An old account record without createdAt (written directly: sign-up would already have checked the address).
    W.kv.set('vow:user:' + e3, JSON.stringify({ name: 'Old', email: e3, passwordSetAt: Date.now() })); const tk = 't' + Date.now() + '.smokekb'; W.kv.set('vow:session:' + tk, e3);
    assert.equal((await session('vow_session=' + tk)).emailVerified, false, 'no createdAt: fails closed');
    const e4 = 'smoke-kb-unmatched@nrgtech.ca'; inquiry(e4, 'contact', 30 * DAY); mail(e4, 0);
    const f = await register(e4); assert.equal((await session(f.cookie)).emailVerified, false, 'known before, but the mail itself is unmatched');
  });

  await check('VOW Q1 known-before (a+): the deliberate path (a public contact form for a mailed address, the rematch, then sign-up) gets nothing; a client who emailed before their first form counts only from a later email; a contact made exactly at received_at counts', async () => {
    const e1 = 'smoke-kb-form@nrgtech.ca'; mail(e1, 0);
    const f = await call('/api/inquiry', { method: 'POST', ip: ip(), body: { category: 'contact', name: 'Someone', email: e1, phone: '', message: 'hello' } });
    const row = W.db.prepare("SELECT created_at FROM inquiries WHERE email = ? AND category != 'vow_registration'").get(e1);
    assert(row, 'the public contact form wrote an inquiry (HTTP ' + f.status + ')');
    rematch(e1); await later();
    const a = await register(e1); assert.equal((await session(a.cookie)).emailVerified, false, 'form + rematch + sign-up: nothing counts'); assert.equal((await sold(a.cookie)).status, 403);
    const e2 = 'smoke-kb-first@nrgtech.ca'; const t0 = Date.now() - 30 * DAY;
    mail(e2, 1, t0); inquiry(e2, 'contact', 0, t0 + DAY);
    const b0 = await register(e2); assert.equal((await session(b0.cookie)).emailVerified, false, 'the email before the first contact does not count');
    mail(e2, 1, t0 + 2 * DAY);
    assert.equal((await session(b0.cookie)).emailVerified, true, 'the next email after the contact counts');
    const e3 = 'smoke-kb-equal@nrgtech.ca'; const t1 = Date.now() - 10 * DAY;
    inquiry(e3, 'contact', 0, t1); mail(e3, 1, t1);
    const c0 = await register(e3); assert.equal((await session(c0.cookie)).emailVerified, true, 'contact at exactly received_at counts');
    const e4 = 'smoke-kb-justafter@nrgtech.ca';
    inquiry(e4, 'contact', 0, t1 + 1); mail(e4, 1, t1);
    const d0 = await register(e4); assert.equal((await session(d0.cookie)).emailVerified, false, 'contact one ms after the email does not');
    // After the account: a form inquiry or a subscriber row, then a matched email that arrives later still does not count.
    const e5 = 'smoke-kb-postacct@nrgtech.ca'; const g0 = await register(e5); await later();
    inquiry(e5, 'contact', 0, Date.now()); W.db.prepare("INSERT OR REPLACE INTO subscribers (email, source, mailchimp_synced, created_at) VALUES (?, 'Newsletter', 1, ?)").run(e5, Date.now());
    await later(); mail(e5, 1, Date.now());
    assert.equal((await session(g0.cookie)).emailVerified, false, 'contacts made after the account never qualify, even before a later email');
    // The qualifying email must itself be matched: a matched email before the contact plus an unmatched one after it is not enough.
    const e6 = 'smoke-kb-mixmatch@nrgtech.ca'; const t2 = Date.now() - 20 * DAY;
    mail(e6, 1, t2 - DAY); inquiry(e6, 'contact', 0, t2); mail(e6, 0, t2 + DAY);
    const h0 = await register(e6); assert.equal((await session(h0.cookie)).emailVerified, false, 'the later email is unmatched');
  });

  await check('VOW Q1 known-before: gates unchanged: signed out 401, unconfirmed 403, the link still confirms (portal opens), an emailed reset still backfills', async () => {
    assert.equal((await sold(null)).status, 401);
    const e = 'smoke-kb-link@nrgtech.ca'; const a = await register(e);
    assert.equal((await sold(a.cookie)).status, 403);
    const m = W.mails.slice().reverse().find((x) => x.to === e); const tok = (/\/vow-access\/verify\?token=([0-9a-f]{64})/.exec(m.html) || [])[1];
    await later();
    const v = await call('/api/vow/verify', { method: 'POST', cookie: a.cookie, body: { token: tok } });
    assert.equal(v.json.state, 'ok'); const s = await session(v.cookie); assert.equal(s.emailVerified, true); assert.equal(s.portalVerified, true);
    const r = 'smoke-kb-reset@nrgtech.ca'; const b = await register(r);
    W.db.prepare("INSERT INTO inquiry_activity (email, type, detail, created_at) VALUES (?, 'vow_password_reset', 'x', ?)").run(r, Date.now());
    assert.equal((await session(b.cookie)).portalVerified, true, 'reset backfill unaffected');
  });
};
