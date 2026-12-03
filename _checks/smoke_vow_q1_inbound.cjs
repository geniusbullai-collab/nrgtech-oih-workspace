// VOW Q1 "any email counts" (2026-11-30): checks for _checks/patch_vow_q1_inbound.py. Run only when the add-on is
// applied; otherwise one SKIP line. Covers QA's scenarios A-E (OIH/Admin-Redesign/qa/2026-11-30-vow-q1-inbound-
// signoff.md) as assertions, through the real fetch handler. Offline: D1 = in-memory SQLite (node:sqlite, so the
// mailbox filters are real SQL), KV = Map, Resend / SimplyRETS / Anthropic / FormSubmit / FUB stubbed and recorded;
// nothing leaves the machine. Test addresses @nrgtech.ca.
'use strict';
module.exports = async function vowQ1InboundSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('VOW-Q1:BEGIN q1-switch') === -1) {
    // QA 2026-11-30 F1: other Q1 hunks without the switch (e.g. patch_vow_hygiene.py re-run on a Q1 build) leave
    // calls to vowPortalVerified with no definition; fail the deploy gate instead of skipping.
    if (src.indexOf('VOW-Q1:BEGIN') !== -1) {
      await check('VOW Q1: no partial add-on (Q1 hunks present without q1-switch; re-run _checks/patch_vow_q1_inbound.py)', async () => { throw new Error('partial VOW-Q1 build'); });
      return;
    }
    console.log('  SKIP  VOW Q1 any-email-counts: not applied to this worker.js (see _checks/patch_vow_q1_inbound.py)');
    return;
  }
  let DatabaseSync;
  try { ({ DatabaseSync } = require('node:sqlite')); } catch (e) {
    await check('VOW Q1: node:sqlite is available for the Q1 checks (Node 22.5+)', async () => { throw new Error('node:sqlite missing: ' + e.message); });
    return;
  }
  const { webcrypto } = require('crypto');
  const NAMES = ['vowEmailVerified', 'vowPortalVerified', 'vowRecordOpensPortal', 'vowSoldAccess', 'renderClientPortalPage', 'FALLBACK_CHROME', 'VOW_VERIFY_CLIENT_JS',
    'VOW_VERIFY_PAGE_JS', 'FAVOURITES_SCRIPT_HTML', 'ensureFavouritesTable', 'ensureSavedSearchesTable'];
  // Content 2026-11-30 (OIH/Admin-Redesign/copy/2026-11-30-vow-q1-portal-microcopy.md), typed here on purpose so a
  // drift in the patch script shows up.
  const Q = {
    so_title: 'Confirm your email to open your reports',
    so_body: 'Sold prices are already unlocked. To keep your reports and messages private, we’ll send a link to {maskedEmail}. Open it to unlock them.',
    inbox_body: 'We sent a link to {maskedEmail}. Open it on any device to unlock your reports and messages. It works once, within 48 hours.',
    inbox_done: 'Email confirmed. Your reports are open.',
    log_sold_only: 'Sold prices unlocked, because this client has emailed Narges from this address. Their Client Portal opens after they tap the confirmation link.',
    log_link: 'Client Portal opened. The client confirmed this address with the confirmation link.',
    log_he: 'Client Portal opened. The client confirmed this address with the Home Evaluation link.',
    log_reset: 'Client Portal opened. The client confirmed this address by resetting their password from an emailed link.',
    change_sold_only: 'This address can’t be changed here. If it isn’t your email, please contact Narges.',
    mail_subject: 'Confirm your email to open your reports',
    mail_preheader: 'Confirm once and your reports on ottawaidealhomes.ca are ready.',
    mail_body: 'Tap the button below to confirm this is your email address. Your reports and messages on ottawaidealhomes.ca open as soon as you do.',
    verify_lead: 'One more tap to confirm your email and open your reports.',
    verify_ok: 'You’re signed in and your reports are open. Taking you back…',
  };

  // ---- world: SQLite D1 + Map KV + recorded outbound calls ----
  const W = { mails: [], kv: new Map(), kvPuts: [], db: new DatabaseSync(':memory:') };
  W.db.exec('CREATE TABLE IF NOT EXISTS inquiries (id INTEGER PRIMARY KEY AUTOINCREMENT, category TEXT, name TEXT, email TEXT, phone TEXT, message TEXT, details_json TEXT, status TEXT, created_at INTEGER, fub_synced INTEGER, fub_sync_error TEXT, mailchimp_synced INTEGER, mailchimp_sync_error TEXT, source TEXT, address TEXT)');
  W.db.exec('CREATE TABLE IF NOT EXISTS mailbox_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, graph_id TEXT UNIQUE, internet_message_id TEXT, folder TEXT, direction TEXT, counterpart_email TEXT, counterpart_name TEXT, subject TEXT, body_text TEXT, received_at INTEGER, matched INTEGER NOT NULL DEFAULT 0, inquiry_email TEXT, activity_logged INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)');
  W.db.exec('CREATE TABLE IF NOT EXISTS inquiry_activity (id INTEGER PRIMARY KEY AUTOINCREMENT, inquiry_id INTEGER, email TEXT, type TEXT NOT NULL, detail TEXT NOT NULL, actor TEXT, created_at INTEGER NOT NULL, ref_id TEXT)');
  const CLOSED = { mlsId: 249855138, listingId: 'X14141344', listPrice: 849900, address: { full: '5607 Trudeau Avenue', city: 'Orleans' }, property: { type: 'RES', bedrooms: 4, bathsFull: 3 }, photos: ['https://p.example/1.jpg'], mls: { status: 'Closed', statusText: 'Sold', daysOnMarket: 22 }, sales: { closePrice: 822000, closeDate: '2027-03-01T00:00:00Z', contractDate: '2026-11-02T00:00:00Z' }, agent: { id: 'OTHER' }, geo: { lat: 45.47, lng: -75.48 } };
  const AI = JSON.stringify({ estimateLow: 790000, estimateHigh: 845000, confidence: 'medium', rationale: 'smoke stub', keyFactors: ['stub'], propertySummary: 'stub' });
  async function stubFetch(input, init) {
    const u = String(input && input.url ? input.url : input);
    if (u.indexOf('https://api.resend.com/') === 0) { const b = JSON.parse((init && init.body) || '{}'); W.mails.push({ to: [].concat(b.to || []).join(','), subject: b.subject || '', html: b.html || '' }); return new Response('{"id":"e1"}'); }
    if (u.indexOf('https://api.anthropic.com/') === 0) return new Response(JSON.stringify({ id: 'm', role: 'assistant', stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: AI }] }));
    if (u.indexOf('https://api.simplyrets.com/properties/') === 0) return new Response(JSON.stringify(CLOSED));
    if (u.indexOf('https://api.simplyrets.com/properties?') === 0) return new Response(JSON.stringify(new URL(u).searchParams.getAll('status').join(',').indexOf('Closed') !== -1 ? [CLOSED] : []));
    if (u.indexOf('googleapis') !== -1) return new Response('{"status":"ZERO_RESULTS","results":[],"predictions":[]}');
    return new Response('{}');
  }
  const d1 = {
    prepare(sql) { let args = []; const st = { bind(...a) { args = a.map((x) => (x === undefined ? null : typeof x === 'boolean' ? (x ? 1 : 0) : x)); return st; },
      async first(col) { const r = W.db.prepare(sql).get(...args); const o = r ? Object.assign({}, r) : null; return col && o ? o[col] : o; },
      async all() { return { results: W.db.prepare(sql).all(...args).map((r) => Object.assign({}, r)), success: true }; },
      async run() { const s = W.db.prepare(sql); if (/\bRETURNING\b/i.test(sql)) { const r = s.all(...args); return { results: r, meta: { changes: r.length } }; } const r = s.run(...args); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) }, success: true }; },
      async raw() { return W.db.prepare(sql).all(...args).map((r) => Object.values(r)); } }; return st; },
    async batch(stmts) { const out = []; for (const s of stmts) out.push(await s.run()); return out; },
    async exec(sql) { W.db.exec(sql); return {}; },
  };
  const KV = { get: async (k, t) => { const v = W.kv.has(k) ? W.kv.get(k) : null; return t === 'json' && v ? JSON.parse(v) : v; }, put: async (k, v) => { W.kvPuts.push(k); W.kv.set(k, String(v)); }, delete: async (k) => { W.kv.delete(k); },
    list: async () => ({ keys: [], list_complete: true }), getWithMetadata: async (k) => ({ value: W.kv.has(k) ? W.kv.get(k) : null, metadata: null }) };
  const env = { BLOG_KV: KV, OIH_DB: d1, RESEND_API_KEY: 're_smoke', ANTHROPIC_API_KEY: 'k', SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's' };
  const c = { console: { log() {}, warn() {}, error() {}, info() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, fetch: stubFetch, crypto: webcrypto, structuredClone,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: { match: async () => undefined, put: async () => {}, delete: async () => false } } };
  c.globalThis = c; vm.createContext(c);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => n + ': typeof ' + n + ' === "undefined" ? undefined : ' + n).join(',') + '};\n', { filename: 'worker.js' }).runInContext(c);
  const wk = c.__wk; const T = c.__T;
  const waits = [];
  async function call(path, { method = 'GET', body, cookie, ip = '198.51.100.7', headers = {} } = {}) {
    const h = new Headers(headers); h.set('CF-Connecting-IP', ip); if (cookie) h.set('Cookie', cookie); if (body !== undefined) h.set('content-type', 'application/json');
    const res = await wk.fetch(new Request('https://ottawaidealhomes.ca' + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined }), env, { waitUntil: (p) => waits.push(Promise.resolve(p).catch(() => {})), passThroughOnException() {} });
    await Promise.all(waits.splice(0));
    const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch (e) { json = null; }
    const m = /vow_session=([^;]+)/.exec(res.headers.get('set-cookie') || '');
    return { status: res.status, text, json, cookie: m ? 'vow_session=' + m[1] : null };
  }
  let ipN = 0; const ip = () => '203.0.113.' + ((++ipN % 250) + 1);
  const register = (email, extra) => call('/api/vow/register', { method: 'POST', ip: ip(), body: Object.assign({ name: 'Smoke Q1', email, phone: '', password: 'Passw0rd!aa', agreedTerms: true }, extra || {}) });
  const lastMailTo = (to) => W.mails.slice().reverse().find((m) => m.to.toLowerCase() === to.toLowerCase());
  const linkToken = (to) => { const m = W.mails.slice().reverse().find((x) => x.to.toLowerCase() === to.toLowerCase() && x.html.indexOf('/vow-access/verify?token=') !== -1); const r = m && /\/vow-access\/verify\?token=([0-9a-f]{64})/.exec(m.html); return r ? r[1] : null; };
  let gid = 0;
  const mbxRow = (email, direction, folder, matched) => W.db.prepare('INSERT INTO mailbox_messages (graph_id, folder, direction, counterpart_email, subject, body_text, received_at, matched, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run('g' + (++gid), folder, direction, email, 's', 'b', Date.now() - 86400000, matched, Date.now());
  // Every mailed address is also a client Narges knew before the account (a 30-day-old contact inquiry), so these
  // checks mean the same with or without _checks/patch_vow_q1_known_before.py (its own smoke tests that rule).
  const mbx = (email, direction, folder, matched) => { W.db.prepare("INSERT INTO inquiries (category, name, email, message, status, created_at) VALUES ('contact', 'Prior', ?, 'prior', 'archived', ?)").run(email, Date.now() - 30 * 86400000); return mbxRow(email, direction, folder, matched); };
  const record = (e) => { try { const r = W.db.prepare('SELECT value FROM app_state WHERE key = ?').get('vow:verified:' + e); return r ? JSON.parse(r.value) : null; } catch (er) { return null; } };
  const coolDown = (e) => W.db.prepare('DELETE FROM app_state WHERE key = ?').run('vow:vrl:cool:' + e); // "a minute later"
  const later = () => new Promise((r) => setTimeout(r, 3)); // a click is never in the same millisecond as the sign-up
  const session = async (cookie) => (await call('/api/vow/session', { cookie })).json;
  const sold = (cookie) => call('/search/api/results?transactionType=sold', { cookie });
  const dash = (cookie) => call('/api/client/dashboard', { cookie });
  const LOCKED_KEYS = ['emailVerified', 'maskedEmail', 'name'];
  // warm up the lazily-created tables (app_state, favourites, haipa_drafts ...)
  await call('/api/vow/session'); await dash('vow_session=none');

  // A client with history who emailed Narges (Inbox, matched) and never made an account.
  const V = 'smoke-q1-victim@nrgtech.ca';
  W.db.prepare("INSERT INTO inquiries (category, name, email, phone, message, details_json, status, created_at) VALUES ('home_evaluation', 'Victim', ?, '613-555-0100', 'Valuing 12 Private Lane', ?, 'new', ?)").run(V, JSON.stringify({ address: '12 Private Lane', reportUrl: '/downloads/cma-q1secret.pdf', estimateSummary: '$812k-$860k' }), Date.now() - 5 * 86400000);
  W.db.prepare("INSERT INTO inquiry_activity (email, type, detail, created_at) VALUES (?, 'inbound_reply', 'Email received. Subject: re offer. Q1-PRIVATE-BODY', ?)").run(V, Date.now() - 86400000);
  mbx(V, 'inbound', 'inbox', 1);
  let atk = null; let atkS = null; let B_SET = null; let OWNER = null;
  const logs = (e) => W.db.prepare("SELECT detail FROM inquiry_activity WHERE email = ? AND type = 'vow_email_verified' ORDER BY id").all(e).map((r) => r.detail);

  await check('VOW Q1 A (QA F1): an intruder who signs up with a mailed address gets sold data (search, popup, photos, HAI tool) but the portal answers exactly as for an unconfirmed account (no inquiries, reports, activity, meetings, favourites)', async () => {
    atk = await register(V);
    assert.equal(atk.status, 200); assert(atk.cookie, 'session');
    atkS = await session(atk.cookie);
    assert.equal(atkS.emailVerified, true, 'sold-confirmed by the email to Narges'); assert.equal(atkS.portalVerified, false, 'portal not open');
    assert.deepEqual(record(V) && { via: record(V).via, portal: record(V).portal }, { via: 'inbound_email', portal: false }, 'stored as sold-only');
    const s = await sold(atk.cookie); assert.equal(s.status, 200); assert(s.text.indexOf('822000') !== -1, 'close price');
    const l = await call('/search/api/listing?mlsId=249855138', { cookie: atk.cookie }); assert.equal(l.status, 200); assert(l.text.indexOf('822000') !== -1, 'popup close price');
    assert.equal((await call('/search/api/listing-photos?mlsId=249855138', { cookie: atk.cookie })).status, 200, 'photos');
    const hai = await T.vowSoldAccess(new Request('https://ottawaidealhomes.ca/', { headers: { Cookie: atk.cookie } }), env, { allowAdmin: false });
    assert.equal(hai.ok, true, 'HAI sold tool check passes');
    const d = await dash(atk.cookie);
    assert.equal(d.status, 200); assert.deepEqual(Object.keys(d.json).sort(), LOCKED_KEYS.concat(['soldUnlocked']).sort()); assert.equal(d.json.emailVerified, false); assert.equal(d.json.soldUnlocked, true);
    assert(d.text.indexOf('q1secret') === -1 && d.text.indexOf('Q1-PRIVATE-BODY') === -1 && d.text.indexOf('Private Lane') === -1, 'nothing owner-specific');
    const before = W.mails.length; coolDown(V);
    const send = await call('/api/vow/verify/send', { method: 'POST', cookie: atk.cookie, body: { redirect: '/client-portal' } });
    assert.equal(send.status, 200); assert.equal(send.json.already, undefined, 'not "already"'); assert.equal(send.json.sent, true, 'the portal banner\'s Send works');
    assert.equal(W.mails.length, before + 1); assert.equal(W.mails[W.mails.length - 1].to, V, 'the link goes to the address, never to the intruder');
    assert.deepEqual(logs(V), [Q.log_sold_only], 'one sold-only line for Narges (Content v.log.sold_only)');
    for (const m of W.mails.filter((x) => x.to === V)) {
      assert.equal(m.subject, Q.mail_subject, 'sold-only email subject'); assert(m.html.indexOf(Q.mail_body) !== -1 && m.html.indexOf(Q.mail_preheader) !== -1, 'sold-only body + preview');
      assert(m.html.indexOf('Thanks for creating your account') === -1); assert(/\/vow-access\/verify\?token=[0-9a-f]{64}&(amp;)?p=1/.test(m.html), 'p=1 hint on the link');
    }
  });

  await check('VOW Q1 A2 (portal routes): while the portal is locked (sold-only or unconfirmed), GET /api/client/favourites and /api/client/saved-searches answer the empty shape + portalLocked; POST/DELETE answer 403 portal_locked and change nothing; nothing of the address\'s owner is echoed', async () => {
    await T.ensureFavouritesTable(env); await T.ensureSavedSearchesTable(env);
    const now = Date.now();
    const U = 'smoke-q1-unconf@nrgtech.ca'; const u = await register(U);
    for (const e of [V, U]) W.db.prepare('INSERT INTO favourites (email, mls, mls_id, snapshot_json, created_at) VALUES (?, ?, ?, ?, ?)').run(e, 'X1Q1FAV', null, '{"address":"Q1-PRIVATE-FAV"}', now);
    const ssId = Number(W.db.prepare("INSERT INTO saved_searches (email, name, criteria_json, frequency, status, note, seen_json, created_at, updated_at) VALUES (?, 'Victim', ?, 'weekly', 'active', 'Q1-PRIVATE-SEARCH', '[]', ?, ?)").run(V, '{"transactionType":"buy","propertyType":"any","areas":["Kanata"]}', now, now).lastInsertRowid);
    const favRows = () => W.db.prepare('SELECT COUNT(*) AS n FROM favourites WHERE email = ?').get(V).n;
    const ssRows = () => W.db.prepare("SELECT COUNT(*) AS n FROM saved_searches WHERE email = ? AND status != 'cancelled'").get(V).n;
    const inqRows = () => W.db.prepare('SELECT COUNT(*) AS n FROM inquiries WHERE lower(email) = ?').get(V).n;
    const f0 = favRows(), s0 = ssRows(), i0 = inqRows();
    for (const [label, ck] of [['sold-only', atk.cookie], ['unconfirmed', u.cookie]]) {
      const fg = await call('/api/client/favourites', { cookie: ck });
      assert.deepEqual(fg.json, { signedIn: true, favourites: [], mls: [], portalLocked: true }, label + ' favourites GET'); assert(fg.text.indexOf('X1Q1FAV') === -1);
      const sg = await call('/api/client/saved-searches', { cookie: ck });
      assert.deepEqual(sg.json, { ok: true, searches: [], portalLocked: true }, label + ' saved-searches GET'); assert(sg.text.indexOf('Q1-PRIVATE-SEARCH') === -1);
      for (const [path, method, body] of [['/api/client/favourites', 'POST', { mls: 'X2Q1NEW', snapshot: {} }], ['/api/client/favourites', 'DELETE', { mls: 'X1Q1FAV' }],
        ['/api/client/saved-searches', 'POST', { criteria: {}, frequency: 'weekly' }], ['/api/client/saved-searches', 'DELETE', { id: ssId }]]) {
        const w = await call(path, { method, cookie: ck, body });
        assert.equal(w.status, 403, label + ' ' + method + ' ' + path); assert.equal(w.json.error, 'portal_locked'); assert.equal(w.json.portalLocked, true);
        assert(w.text.indexOf('X1Q1FAV') === -1 && w.text.indexOf('"mls"') === -1, 'no list echoed');
      }
    }
    assert.equal(favRows(), f0, 'no favourite saved or removed'); assert.equal(ssRows(), s0, 'no search added or cancelled'); assert.equal(inqRows(), i0, 'no inquiry written under the address');
    assert.deepEqual((await call('/api/client/favourites')).json, { signedIn: false, favourites: [], mls: [] }, 'signed out unchanged');
    assert.equal((await call('/api/client/saved-searches')).status, 401, 'signed out unchanged');
  });

  await check('VOW Q1 B (QA F2): the owner opens the link in their own browser -> set_password (not "already"); the intruder\'s sessions end, the old password gets 401 password_reset_required, no sold data, no portal', async () => {
    const tok = linkToken(V); assert(tok, 'link token');
    await later();
    const click = await call('/api/vow/verify', { method: 'POST', ip: '192.0.2.10', body: { token: tok } });
    assert.equal(click.status, 200); assert.equal(click.json.state, 'set_password'); assert(/^[0-9a-f]{64}$/.test(click.json.setToken), 'set-password token'); assert.equal(click.cookie, null);
    const s = await session(atk.cookie); assert.equal(s.loggedIn, false); assert.equal(s.signedOut, 'password_changed');
    assert.equal((await sold(atk.cookie)).status, 401); assert.equal((await dash(atk.cookie)).status, 401);
    const relog = await call('/api/vow/login', { method: 'POST', ip: '203.0.113.66', body: { email: V, password: 'Passw0rd!aa' } });
    assert.equal(relog.status, 401); assert.equal(relog.json.error, 'password_reset_required');
    const r = record(V); assert.equal(r.via, 'link'); assert.equal(r.portal, true); assert.equal(r.firstVia, 'inbound_email', 'upgraded, first proof kept');
    assert.deepEqual(logs(V), [Q.log_sold_only, Q.log_link], 'one line per event: sold-only, then portal opened');
    B_SET = click.json.setToken;
  });

  await check('VOW Q1 C: the owner chooses a password -> signed in, portalVerified, and the portal shows their reports and email history', async () => {
    const sp = await call('/api/vow/set-password', { method: 'POST', ip: '192.0.2.10', body: { token: B_SET, password: 'Owner!pw1234' } });
    assert.equal(sp.status, 200); assert(sp.cookie, 'signed in');
    const s = await session(sp.cookie); assert.equal(s.emailVerified, true); assert.equal(s.portalVerified, true);
    const d = await dash(sp.cookie); assert.equal(d.json.emailVerified, true);
    assert(d.json.reports.some((x) => x.reportUrl === '/downloads/cma-q1secret.pdf'), 'reports'); assert(d.json.activity.some((x) => String(x.detail).indexOf('Q1-PRIVATE-BODY') !== -1), 'email history');
    assert.equal((await call('/api/vow/verify', { method: 'POST', body: { token: linkToken(V) } })).json.state, 'already', 'the used link now answers "already"');
    OWNER = sp.cookie;
    const fg = await call('/api/client/favourites', { cookie: OWNER }); assert.deepEqual(fg.json.mls, ['X1Q1FAV'], 'owner sees the saved home'); assert.equal(fg.json.portalLocked, undefined);
    const sg = await call('/api/client/saved-searches', { cookie: OWNER }); assert.equal(sg.json.searches.length, 1, 'owner sees the recurring search'); assert.equal(sg.json.portalLocked, undefined);
    const fp = await call('/api/client/favourites', { method: 'POST', cookie: OWNER, body: { mls: 'X3Q1OWN', snapshot: {} } }); assert.equal(fp.status, 200); assert.equal(fp.json.count, 2, 'owner can save');
    assert.equal(d.json.favourites.length, 1, 'dashboard favourites for the owner');
  });

  await check('VOW Q1 C2: same-browser link, Home Evaluation link and emailed reset each upgrade a sold-only address and open the portal; a Home Evaluation link opened (GET) changes nothing', async () => {
    // (a) the owner signed up themself and taps the link in that browser
    const E1 = 'smoke-q1-own@nrgtech.ca'; mbx(E1, 'inbound', 'inbox', 1);
    const a = await register(E1); assert.equal((await session(a.cookie)).portalVerified, false);
    await later();
    const v = await call('/api/vow/verify', { method: 'POST', cookie: a.cookie, body: { token: linkToken(E1) } });
    assert.equal(v.json.state, 'ok'); assert(v.cookie && v.cookie !== a.cookie, 'fresh session'); assert.equal(v.json.portal, true, 'verify page gets the portal wording');
    assert.deepEqual(logs(E1), [Q.log_sold_only, Q.log_link]);
    const ch1 = await call('/api/vow/change-email', { method: 'POST', cookie: v.cookie, body: { newEmail: 'smoke-q1-own2@nrgtech.ca' } }); assert.equal(ch1.status, 409); assert.equal(ch1.json.error, 'verified', 'portal-confirmed: the usual answer');
    assert.equal((await session(v.cookie)).portalVerified, true); assert.equal((await dash(v.cookie)).json.emailVerified, true);
    assert.equal((await session(a.cookie)).loggedIn, false, 'the pre-click session is over (sessionsValidAfter)');
    // (b) Home Evaluation confirm
    const E2 = 'smoke-q1-he@nrgtech.ca'; mbx(E2, 'inbound', 'inbox', 1);
    const b = await register(E2, { context: 'home_evaluation' });
    assert.equal((await session(b.cookie)).portalVerified, false);
    W.kv.set('home_eval_pending:heq1tok', JSON.stringify({ estimate: { estimateLow: 1 }, address: '1 Smoke St', email: E2, sid: '', createdAt: Date.now() }));
    const g = await call('/api/home-evaluation/confirm?token=heq1tok'); assert.equal(g.json.confirmRequired, true, 'GET: confirm button, nothing confirmed'); assert.equal(record(E2).via, 'inbound_email');
    await later();
    const tap = await call('/api/home-evaluation/confirm', { method: 'POST', body: { token: 'heq1tok' }, ip: '192.0.2.11' });
    assert.equal(tap.status, 200); assert(tap.json.setPasswordUrl, 'another browser: choose a password'); assert.equal(record(E2).via, 'home_eval_link'); assert.equal(record(E2).portal, true);
    assert.equal((await session(b.cookie)).loggedIn, false, 'the sign-up session ended');
    assert.deepEqual(logs(E2), [Q.log_sold_only, Q.log_he]);
    // (c) emailed reset
    const E3 = 'smoke-q1-reset@nrgtech.ca'; mbx(E3, 'inbound', 'inbox', 1);
    const r0 = await register(E3); assert.equal((await session(r0.cookie)).portalVerified, false);
    await call('/api/vow/forgot', { method: 'POST', body: { email: E3 }, ip: '192.0.2.12' });
    const rm = lastMailTo(E3); const rt = rm && (/reset\?token=([0-9a-f]{16,})/.exec(rm.html) || [])[1]; assert(rt, 'reset mail');
    await later();
    const rw = await call('/api/vow/reset-with-token', { method: 'POST', body: { token: rt, newPassword: 'Reset!pw1234' }, ip: '192.0.2.12' });
    assert.equal(rw.status, 200); assert.equal(record(E3).via, 'password_reset'); assert.equal(record(E3).portal, true);
    assert.equal((await dash(rw.cookie)).json.emailVerified, true, 'portal open after the reset');
    assert.deepEqual(logs(E3), [Q.log_sold_only, Q.log_reset]);
  });

  await check('VOW Q1 D (QA F3/F4/F6): only an Inbox row matched to an inquiry counts: outbound, Junk/other folder, unmatched (0) and dismissed (-1) rows do not; case-insensitive exact address, no prefix', async () => {
    const cases = [['smoke-q1-out@nrgtech.ca', 'outbound', 'sentitems', 1, false], ['smoke-q1-outin@nrgtech.ca', 'outbound', 'inbox', 1, false], ['smoke-q1-junk@nrgtech.ca', 'inbound', 'junkemail', 1, false],
      ['smoke-q1-sub@nrgtech.ca', 'inbound', 'Inbox/Clients', 1, false], ['smoke-q1-unm@nrgtech.ca', 'inbound', 'inbox', 0, false], ['smoke-q1-dis@nrgtech.ca', 'inbound', 'inbox', -1, false],
      ['SMOKE-Q1-Mixed@NRGTech.ca', 'inbound', 'inbox', 1, true], ['asmoke-q1-pre@nrgtech.ca', 'inbound', 'inbox', 1, false]];
    for (const [e, dir, folder, matched] of cases) mbx(e, dir, folder, matched);
    for (const [e, , , , want] of cases) {
      const acct = e === 'asmoke-q1-pre@nrgtech.ca' ? 'smoke-q1-pre@nrgtech.ca' : e.toLowerCase();
      const a = await register(acct);
      const s = await session(a.cookie);
      assert.equal(s.emailVerified, want, acct + ' sold=' + want); assert.equal(s.portalVerified, false, acct + ' portal stays shut');
      assert.equal((await sold(a.cookie)).status, want ? 200 : 403, acct + ' sold search');
    }
  });

  await check('VOW Q1 E (QA F5): change-email from an unconfirmed account to a mailed address -> sold data only; the portal stays locked', async () => {
    const T2 = 'smoke-q1-target2@nrgtech.ca'; mbx(T2, 'inbound', 'inbox', 1);
    const a = await register('smoke-q1-typo@nrgtech.ca');
    assert.equal((await sold(a.cookie)).status, 403);
    const ch = await call('/api/vow/change-email', { method: 'POST', cookie: a.cookie, body: { newEmail: T2 } });
    assert.equal(ch.status, 200);
    const s = await session(a.cookie); assert.equal(s.emailVerified, true); assert.equal(s.portalVerified, false);
    assert.equal((await sold(a.cookie)).status, 200);
    const d = await dash(a.cookie); assert.equal(d.json.emailVerified, false); assert.equal(d.json.soldUnlocked, true);
    const again = await call('/api/vow/change-email', { method: 'POST', cookie: a.cookie, body: { newEmail: 'smoke-q1-elsewhere@nrgtech.ca' } });
    assert.equal(again.status, 409); assert.equal(again.json.error, 'sold_only', 'sold-only: its own answer (v.change.err_sold_only)');
  });

  await check('VOW Q1 gates unchanged: signed out -> 401 sign_in_required; unconfirmed (no mail) -> 403 email_unverified and a portal of exactly {name, emailVerified:false, maskedEmail}; the Home Evaluation reveals for a sold-confirmed address and keeps the pending screen for an unconfirmed one', async () => {
    const out = await sold(null); assert.equal(out.status, 401); assert.equal(out.json.error, 'sign_in_required');
    const a = await register('smoke-q1-nomail@nrgtech.ca');
    const s = await sold(a.cookie); assert.equal(s.status, 403); assert.equal(s.json.error, 'email_unverified');
    const ses = await session(a.cookie); assert.equal(ses.emailVerified, false); assert.equal(ses.portalVerified, false);
    const d = await dash(a.cookie); assert.deepEqual(Object.keys(d.json).sort(), LOCKED_KEYS); assert.equal(d.json.emailVerified, false);
    const before = W.mails.length; coolDown('smoke-q1-nomail@nrgtech.ca');
    const send = await call('/api/vow/verify/send', { method: 'POST', cookie: a.cookie, body: {} }); assert.equal(send.json.sent, true); assert.equal(W.mails.length, before + 1);
    const lm = lastMailTo('smoke-q1-nomail@nrgtech.ca'); assert.equal(lm.subject, 'Confirm your email to see sold prices', 'live email for an unconfirmed account'); assert(lm.html.indexOf('p=1') === -1);
    assert.equal((await call('/api/vow/change-email', { method: 'POST', cookie: a.cookie, body: { newEmail: 'smoke-q1-nomail@nrgtech.ca' } })).json.error, 'same', 'change-email unchanged for an unconfirmed account');
    const evalBody = { address: '12 Smoke Street, Ottawa, ON', propertyType: 'single-family', beds: 3, baths: 2, bathsFull: 2, bathsHalf: 0, storeys: '2', condition: 'Good', basement: 'Finished', upgrades: [] };
    const pend = await call('/api/home-evaluation', { method: 'POST', body: evalBody, cookie: a.cookie, ip: ip() });
    assert.equal(pend.json && pend.json.pendingVerification, true, 'unconfirmed: pending screen ' + pend.text.slice(0, 120));
    const E = 'smoke-q1-hereveal@nrgtech.ca'; mbx(E, 'inbound', 'inbox', 1);
    const b = await register(E, { context: 'home_evaluation' });
    const rev = await call('/api/home-evaluation', { method: 'POST', body: evalBody, cookie: b.cookie, ip: ip() });
    assert.equal(rev.status, 200, rev.text.slice(0, 160)); assert.equal(rev.json.pendingVerification, undefined, 'sold-confirmed: direct reveal'); assert(rev.json.estimate, 'estimate shown');
    await later();
    const gv = await call('/api/vow/verify', { method: 'POST', cookie: a.cookie, body: { token: linkToken('smoke-q1-nomail@nrgtech.ca') } });
    assert.equal(gv.json.state, 'ok'); assert.equal(gv.json.portal, undefined, 'a plain confirmation keeps the live verify-page wording');
    assert.deepEqual(logs('smoke-q1-nomail@nrgtech.ca'), ['Email confirmed for sold-price access with the emailed confirmation link.'], 'the usual line, once');
  });

  await check('VOW Q1: anyone confirmed before Q1 keeps the portal ({at, via} records without a portal field: link, home_eval_link, password_reset, unreadable); their link still answers "already"; sold-only records never downgrade them', async () => {
    for (const via of ['link', 'home_eval_link', 'password_reset']) {
      const e = 'smoke-q1-old-' + via.replace(/_/g, '') + '@nrgtech.ca';
      const a = await register(e);
      W.db.prepare('UPDATE app_state SET value = ? WHERE key = ?').run(JSON.stringify({ at: 1, via }), 'vow:verified:' + e);
      if (!record(e)) W.db.prepare('INSERT INTO app_state (key, value, expires_at, updated_at) VALUES (?, ?, NULL, ?)').run('vow:verified:' + e, JSON.stringify({ at: 1, via }), Date.now());
      mbx(e, 'inbound', 'inbox', 1);
      const s = await session(a.cookie); assert.equal(s.emailVerified, true); assert.equal(s.portalVerified, true, via);
      assert.equal((await dash(a.cookie)).json.emailVerified, true, via + ' portal');
      assert.equal((await call('/api/vow/verify', { method: 'POST', cookie: a.cookie, body: { token: linkToken(e) } })).json.state, 'already', via + ' link');
      assert.deepEqual(record(e), { at: 1, via }, via + ' record untouched');
    }
    assert.equal(T.vowRecordOpensPortal({ at: null, via: 'unknown' }), true, 'unreadable record (parsed as via unknown) keeps the portal');
    assert.equal(T.vowRecordOpensPortal(null), false); assert.equal(T.vowRecordOpensPortal({ via: 'inbound_email' }), false); assert.equal(T.vowRecordOpensPortal({ via: 'link', portal: false }), false);
  });

  // ---- page scripts in a fake DOM ----
  const fakeDom = (opts) => {
    const els = {}; const docH = {}; const fetched = []; const created = [];
    const mk = (id) => { const e = { id, innerHTML: '', textContent: '', style: {}, attrs: {}, handlers: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, disabled: false, value: '', open: false, selectedOptions: [], parentNode: null,
      setAttribute(k, v) { e.attrs[k] = v; }, getAttribute(k) { return e.attrs[k] == null ? null : e.attrs[k]; }, removeAttribute(k) { delete e.attrs[k]; }, addEventListener(t, f) { e.handlers[t] = f; }, appendChild(c) { (e.children = e.children || []).push(c); c.parentNode = e; return c; },
      removeChild() {}, insertBefore() {}, querySelector(q) { return opts.querySelector ? opts.querySelector(e, q, mk) : null; }, querySelectorAll() { return []; }, contains() { return true; }, focus() {}, closest() { return null; }, reset() {} };
      let txt = ''; Object.defineProperty(e, 'textContent', { get() { return txt; }, set(v) { txt = String(v); e.innerHTML = txt.split('&').join('&amp;').split('<').join('&lt;').split('>').join('&gt;'); } });
      return e; };
    const document = { readyState: 'complete', visibilityState: 'visible', body: mk('body'), documentElement: mk('html'), cookie: '', addEventListener(t, f) { docH[t] = f; },
      getElementById: (id) => (opts.missing && opts.missing.indexOf(id) !== -1 ? null : (els[id] = els[id] || mk(id))), querySelector: (q) => (opts.docQuery ? opts.docQuery(q, mk) : null), querySelectorAll: (q) => (opts.docQueryAll ? opts.docQueryAll(q, mk) : []),
      createElement: () => { const e = mk(); created.push(e); return e; }, contains: () => true };
    const w = { document, console: { log() {}, warn() {}, error() {} }, location: { href: '', search: opts.search || '', pathname: opts.pathname || '/' }, history: { replaceState() {} }, navigator: { userAgent: 'smoke' },
      URLSearchParams, JSON, Math, Date, Promise, encodeURIComponent, decodeURIComponent, setTimeout: (f) => { w.later = f; return 1; }, clearTimeout() {}, setInterval: () => 1, clearInterval() {}, requestAnimationFrame: () => 1,
      getComputedStyle: () => ({ position: 'relative' }), MutationObserver: function () { this.observe = () => {}; }, FormData: function () { this.get = () => ''; }, addEventListener() {}, scrollTo() {}, matchMedia: () => ({ matches: false, addEventListener() {} }),
      localStorage: { getItem() { return null; }, setItem() {} }, sessionStorage: { getItem() { return null; }, setItem() {} },
      fetch: (u, o) => { fetched.push([String(u), (o && o.method) || 'GET']); const b = opts.answer(String(u), o); return Promise.resolve({ status: b.__status || 200, ok: true, json: () => Promise.resolve(b) }); } };
    w.window = w; w.self = w; Object.assign(w, opts.globals || {}); vm.createContext(w);
    return { w, els, docH, fetched, created };
  };
  const flush = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setImmediate(r)); };
  const scriptsOf = (html) => { const out = []; let i = 0; const lower = html.toLowerCase(); while ((i = lower.indexOf('<script', i)) !== -1) { const gt = lower.indexOf('>', i); const end = lower.indexOf('</script', gt); const head = html.slice(i, gt); if (!/\ssrc=/.test(head) && !/json/.test(head)) out.push(html.slice(gt + 1, end)); i = end + 8; } return out; };

  await check('VOW Q1 portal page: locked (sold-only or unconfirmed) -> the page calls only /api/client/dashboard (no saved-searches or favourites), shows the locked note in the searches list, hides the request form and mounts the card with portal:true and Content\'s sold-only wording; open -> it loads the searches', async () => {
    const html = T.renderClientPortalPage(T.FALLBACK_CHROME, { name: 'Smoke', email: 'smoke@nrgtech.ca' });
    const code = scriptsOf(html).find((c) => c.indexOf("fetch('/api/client/dashboard')") !== -1); assert(code, 'portal script');
    const run = (dashBody) => {
      let mounted = null;
      const d = fakeDom({ pathname: '/client-portal', answer: (u) => (u === '/api/client/dashboard' ? dashBody : u === '/api/client/saved-searches' ? { ok: true, searches: [] } : {}),
        globals: { __oihVerify: { copy: { portal_locked_section: 'LOCKED-NOTE', portal_banner: 'LIVE-BANNER' }, mount: (box, o) => { mounted = o; return {}; } } } });
      new vm.Script(code).runInContext(d.w);
      return { d, get mounted() { return mounted; } };
    };
    for (const [label, body, so] of [['sold-only', { name: 'S', emailVerified: false, maskedEmail: 's•••@nrgtech.ca', soldUnlocked: true }, true], ['unconfirmed', { name: 'S', emailVerified: false, maskedEmail: 's•••@nrgtech.ca' }, false]]) {
      const r = run(body); await flush();
      assert.deepEqual(r.d.fetched.map((f) => f[0]), ['/api/client/dashboard'], label + ': only the dashboard is called');
      assert(r.d.els['searches-list'].innerHTML.indexOf('LOCKED-NOTE') !== -1, label + ': locked note in the searches list'); assert.equal(r.d.els['search-request'].style.display, 'none', label + ': request form hidden');
      assert.equal(r.mounted.portal, true);
      if (so) { assert.equal(r.mounted.title, Q.so_title); assert.equal(r.mounted.body, Q.so_body); assert.equal(r.mounted.inboxBody, Q.inbox_body); assert.equal(r.mounted.doneText, Q.inbox_done); }
      else { assert.equal(r.mounted.title, 'LIVE-BANNER'); assert.equal(r.mounted.body, ''); assert.equal(r.mounted.inboxBody, ''); }
    }
    const open = run({ name: 'S', email: 's@nrgtech.ca', emailVerified: true, inquiries: [], reports: [], activity: [], meetings: [], favourites: [] }); await flush();
    assert(open.d.fetched.some((f) => f[0] === '/api/client/saved-searches'), 'open portal still loads the recurring searches (positive control)');
  });

  await check('VOW Q1 heart script: a locked account (portalLocked from GET /api/client/favourites) gets a toast and no save request; an open account saves as before', async () => {
    const code = scriptsOf(T.FAVOURITES_SCRIPT_HTML)[0]; assert(code && code.indexOf('lockedFav') !== -1, 'heart script');
    const run = (getBody) => {
      let heart = null;
      const card = { attrs: {}, getAttribute(k) { return this.attrs[k] || null; }, setAttribute(k, v) { this.attrs[k] = v; }, querySelector: (q) => (q === '.lc-mls' ? { textContent: 'MLS X1Q1HEART' } : q === '.lc-photo-wrap' ? { style: {}, appendChild(b) { heart = b; } } : null) };
      const d = fakeDom({ answer: (u, o) => (o && o.method === 'POST' ? { ok: true, saved: true, count: 1, mls: ['X1Q1HEART'] } : getBody), docQueryAll: (q) => (q === '.listing-card' ? [card] : q === '[data-oih-fav]' && heart ? [heart] : []), missing: ['lm-mls'] });
      new vm.Script(code).runInContext(d.w);
      return { d, get heart() { return heart; } };
    };
    const locked = run({ signedIn: true, favourites: [], mls: [], portalLocked: true }); await flush();
    assert(locked.heart && locked.heart.handlers.click, 'heart added');
    locked.heart.handlers.click({ preventDefault() {}, stopPropagation() {} }); await flush();
    assert(!locked.d.fetched.some((f) => f[1] === 'POST'), 'no save request while locked');
    const t = locked.d.created.find((e) => /client-portal/.test(e.innerHTML)); assert(t, 'locked toast shown');
    const open = run({ signedIn: true, favourites: [], mls: [] }); await flush();
    open.heart.handlers.click({ preventDefault() {}, stopPropagation() {} }); await flush();
    assert(open.d.fetched.some((f) => f[1] === 'POST'), 'an open account saves (positive control)');
  });

  await check('VOW Q1 verify page: a link carrying p=1 (sold-only email) leads with Content\'s portal line and, when the answer says portal:true, ends with the portal line; a plain link keeps the live lines', async () => {
    const tok = 'a'.repeat(64);
    const run = (search, answer) => {
      const d = fakeDom({ search, pathname: '/vow-access/verify', answer: () => answer });
      new vm.Script(T.VOW_VERIFY_PAGE_JS).runInContext(d.w);
      return d;
    };
    const so = run('?token=' + tok + '&p=1', { state: 'ok', redirect: '/client-portal', portal: true });
    assert(so.els['vv-box'].innerHTML.indexOf(Q.verify_lead) !== -1, 'portal lead');
    so.els['vv-confirm'].handlers.click(); await flush();
    assert(so.els['vv-box'].innerHTML.indexOf(Q.verify_ok) !== -1, 'portal ok line');
    const plain = run('?token=' + tok, { state: 'ok', redirect: '/search' });
    assert(plain.els['vv-box'].innerHTML.indexOf('One more tap to confirm your email and unlock sold prices.') !== -1, 'live lead');
    plain.els['vv-confirm'].handlers.click(); await flush();
    assert(plain.els['vv-box'].innerHTML.indexOf('sold prices are unlocked') !== -1 && plain.els['vv-box'].innerHTML.indexOf(Q.verify_ok) === -1, 'live ok line');
  });

  await check('VOW Q1 widget + page: the portal mount waits for portalVerified (no reload loop for a sold-only account); sold gates still use emailVerified; the banner wording for sold-only; portal page scripts parse; no template-literal hazards in the page hunk; no KV writes beyond accounts/sessions/pending evaluations', async () => {
    const run = (sessionBody) => {
      const docH = {}; const mk = () => { const e = { innerHTML: '', style: {}, attrs: {}, handlers: {}, setAttribute(k, v) { e.attrs[k] = v; }, getAttribute(k) { return e.attrs[k]; }, removeAttribute() {}, addEventListener(t, f) { e.handlers[t] = f; }, querySelector() { return null; }, querySelectorAll() { return []; }, contains() { return false; }, insertBefore() {}, appendChild() {} }; return e; };
      const w = { document: { readyState: 'complete', addEventListener(t, f) { docH[t] = f; }, getElementById: () => mk(), createElement: () => mk(), visibilityState: 'visible' }, console, setInterval: () => 1, clearInterval() {}, setTimeout: (f) => { w.later = f; return 1; }, location: { href: '' },
        fetch: (u) => Promise.resolve({ status: u === '/api/vow/change-email' ? 409 : 200, json: () => Promise.resolve(u === '/api/vow/session' ? sessionBody() : u === '/api/vow/change-email' ? { error: 'sold_only' } : { ok: true, sent: true, maskedEmail: 's•••@nrgtech.ca', cooldown: 60 }) }) };
      w.window = w; vm.createContext(w); new vm.Script(T.VOW_VERIFY_CLIENT_JS).runInContext(w);
      return { w, docH, mk };
    };
    const tick = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => setImmediate(r)); };
    let portal = false;
    const p = run(() => ({ loggedIn: true, emailVerified: true, portalVerified: portal }));
    const box = p.mk(); let reached = 0;
    p.w.__oihVerify.mount(box, { mode: 'gate', portal: true, title: 'Confirm your email to open your reports', body: 'Link to {maskedEmail} please.', inboxBody: Q.inbox_body, doneText: Q.inbox_done, maskedEmail: 's•••@nrgtech.ca', redirect: '/client-portal', onVerified: () => { reached++; } });
    assert(box.innerHTML.indexOf('Confirm your email to open your reports') !== -1 && box.innerHTML.indexOf('Link to s•••@nrgtech.ca please.') !== -1, 'title + body override');
    box.handlers.click({ target: { closest: () => ({ getAttribute: () => 'send', disabled: false }) } }); await tick();
    assert(box.innerHTML.indexOf('Check your inbox') !== -1); assert(box.innerHTML.indexOf(Q.inbox_body.split('{maskedEmail}').join('s•••@nrgtech.ca')) !== -1, 'v.inbox.body_portal');
    p.docH.visibilitychange(); await tick();
    assert(box.innerHTML.indexOf('Email confirmed') === -1 && reached === 0, 'sold-only does not count as confirmed for the portal');
    portal = true; p.docH.visibilitychange(); await tick();
    assert(box.innerHTML.indexOf(Q.inbox_done) !== -1, 'v.inbox.done_portal'); p.w.later(); assert.equal(reached, 1, 'advances once the portal opens');
    const html0 = T.renderClientPortalPage(T.FALLBACK_CHROME, { name: 'S', email: 'smoke@nrgtech.ca' });
    const q = run(() => ({ loggedIn: true, emailVerified: true, portalVerified: false }));
    const box2 = q.mk(); let reached2 = 0;
    q.w.__oihVerify.mount(box2, { mode: 'gate', maskedEmail: 's•••@nrgtech.ca', redirect: '/search', onVerified: () => { reached2++; } });
    assert(box2.innerHTML.indexOf('Real estate board rules') !== -1, 'default gate body unchanged');
    box2.handlers.click({ target: { closest: () => ({ getAttribute: () => 'send', disabled: false }) } }); await tick();
    assert(box2.innerHTML.indexOf('We sent a link to s•••@nrgtech.ca. Open it on any device to unlock sold prices.') !== -1, 'live inbox line without the override');
    q.docH.visibilitychange(); await tick(); assert(box2.innerHTML.indexOf('Email confirmed. Sold prices are unlocked.') !== -1, 'live done line'); q.w.later(); assert.equal(reached2, 1, 'a sold gate still advances on emailVerified');
    const box3 = q.mk(); q.w.__oihVerify.mount(box3, { mode: 'gate', portal: true, maskedEmail: 's•••@nrgtech.ca', redirect: '/client-portal' });
    box3.handlers.click({ target: { closest: () => ({ getAttribute: () => 'change', disabled: false }) } }); await tick();
    box3.handlers.click({ target: { closest: () => ({ getAttribute: () => 'change-send', disabled: false }) } }); await tick();
    assert(box3.innerHTML.indexOf(Q.change_sold_only) !== -1, 'v.change.err_sold_only on the change sheet');
    assert(html0.indexOf(Q.so_title) !== -1 && html0.indexOf(Q.so_body) !== -1 && html0.indexOf(Q.inbox_body) !== -1 && html0.indexOf(Q.inbox_done) !== -1, 'portal page carries Content wording');
    const html = T.renderClientPortalPage(T.FALLBACK_CHROME, { name: 'S', email: 'smoke@nrgtech.ca' });
    assert(html.indexOf("portal: true") !== -1 && html.indexOf('data.soldUnlocked') !== -1); inlineScriptsParse(html, 'client portal (Q1)');
    for (const n of ['portal-banner', 'portal-locked-lists', 'heart-var', 'heart-start', 'heart-click']) {
      const hunk = src.slice(src.indexOf('// VOW-Q1:BEGIN ' + n), src.indexOf('// VOW-Q1:END ' + n));
      assert(hunk.length > 40 && hunk.indexOf('\\') === -1 && hunk.indexOf('`') === -1 && hunk.indexOf('${') === -1, 'template-literal hazard in the ' + n + ' hunk');
    }
    for (const n of ['stamp', 'q1-switch', 'inbox-only', 'helpers', 'mark-upgrade', 'send-portal', 'verify-portal', 'session', 'portal-early', 'he-confirm', 'portal-banner', 'widget-poll', 'widget-body',
      'verify-ok-portal', 'change-sold-only', 'mail-sig', 'mail-head', 'mail-body', 'mail-call', 'widget-inbox', 'widget-done', 'widget-change-err', 'verify-page-lead', 'verify-page-ok',
      'portal-locked-lists', 'fav-get', 'fav-write', 'saved-searches', 'heart-var', 'heart-start', 'heart-click']) assert(src.indexOf('VOW-Q1:BEGIN ' + n) !== -1 && src.indexOf('VOW-Q1:END ' + n) !== -1, 'hunk ' + n);
    const KV_OK = ['vow:user:', 'vow:session:', 'home_eval_pending:'];
    const kvOther = [...new Set(W.kvPuts)].filter((k) => !KV_OK.some((p) => k.indexOf(p) === 0));
    assert.deepEqual(kvOther, [], 'KV writes outside accounts/sessions/pending evaluations');
    assert(W.mails.every((m) => /@nrgtech\.ca$/.test(m.to)), 'mail only to @nrgtech.ca test addresses');
  });
};
