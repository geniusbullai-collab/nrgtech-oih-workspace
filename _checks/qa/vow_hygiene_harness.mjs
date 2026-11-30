// QA (2026-11-29): independent attack harness for the VOW hygiene package (email verification before sold data).
// Real fetch handler, D1 = real in-memory SQLite (node:sqlite), KV = Map. Every outbound call is stubbed and recorded;
// nothing leaves the machine. Run: node _checks/qa/vow_hygiene_harness.mjs <worker.js>
import fs from 'node:fs'; import vm from 'node:vm'; import { webcrypto, createHash } from 'node:crypto'; import { DatabaseSync } from 'node:sqlite';
const FILE = process.argv[2];
let pass = 0, fail = 0; const fails = []; const notes = [];
const ok = (c, n, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; fails.push(n); console.log('  FAIL  ' + n + (d ? ' :: ' + d : '')); } };
const note = (s) => { notes.push(s); console.log('  NOTE  ' + s); };

// ---------- world ----------
const W = { mails: [], formsubmit: [], fub: [], resendFail: false, d1Fail: null, kv: new Map(), db: null, feed: {}, aiText: null };
function resetWorld() {
  W.mails = []; W.formsubmit = []; W.fub = []; W.resendFail = false; W.d1Fail = null; W.kv = new Map();
  // Keep one database: the worker caches "table already created" flags at module level, so a fresh database would
  // leave those tables missing. Clear every row instead.
  if (!W.db) {
    W.db = new DatabaseSync(':memory:');
    // Production D1 already has this table (recordInquiry never creates it); same columns the worker reads and writes.
    W.db.exec("CREATE TABLE IF NOT EXISTS inquiries (id INTEGER PRIMARY KEY AUTOINCREMENT, category TEXT, name TEXT, email TEXT, phone TEXT, message TEXT, details_json TEXT, status TEXT, created_at INTEGER, fub_synced INTEGER, fub_sync_error TEXT, mailchimp_synced INTEGER, mailchimp_sync_error TEXT, source TEXT, address TEXT)");
  }
  for (const t of W.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all()) W.db.exec('DELETE FROM "' + t.name + '"');
}
const CLOSED = { mlsId: 249855138, listingId: 'X14141344', listPrice: 849900, address: { full: '5607 Trudeau Avenue', city: 'Orleans' }, property: { type: 'RES', bedrooms: 4, bathsFull: 3 }, photos: ['https://p.example/1.jpg'], mls: { status: 'Closed', statusText: 'Sold', daysOnMarket: 22 }, sales: { closePrice: 822000, closeDate: '2027-03-01T00:00:00Z', contractDate: '2026-11-02T00:00:00Z' }, agent: { id: 'OTHER' }, geo: { lat: 45.47, lng: -75.48 } };
W.feed[249855138] = CLOSED;
const AI_ESTIMATE = JSON.stringify({ estimateLow: 790000, estimateHigh: 845000, confidence: 'medium', rationale: 'QA stub.', keyFactors: ['stub'], propertySummary: 'stub' });
async function stubFetch(input, init) {
  const u = String(input && input.url ? input.url : input);
  if (u.startsWith('https://api.resend.com/')) { const b = JSON.parse((init && init.body) || '{}'); if (W.resendFail) return new Response('{"message":"down"}', { status: 500 }); W.mails.push({ to: [].concat(b.to || []).join(','), subject: b.subject || '', html: b.html || '' }); return new Response('{"id":"e1"}'); }
  if (u.startsWith('https://formsubmit.co/')) { W.formsubmit.push(String(init && init.body || '')); return new Response('{"success":"true"}'); }
  if (/followupboss\.com/.test(u)) { W.fub.push(u); return new Response('{"id":1}'); }
  if (/mailchimp|list-manage/.test(u)) return new Response('{}');
  if (u.startsWith('https://api.anthropic.com/')) return new Response(JSON.stringify({ id: 'm', role: 'assistant', stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: W.aiText || AI_ESTIMATE }] }));
  const m = u.match(/^https:\/\/api\.simplyrets\.com\/properties\/(\d+)/); if (m) return W.feed[m[1]] ? new Response(JSON.stringify(W.feed[m[1]])) : new Response('{}', { status: 404 });
  if (u.startsWith('https://api.simplyrets.com/properties?')) { const st = new URL(u).searchParams.getAll('status').join(','); return new Response(JSON.stringify(/Closed/.test(st) ? [CLOSED] : [])); }
  if (u.startsWith('https://api.simplyrets.com/')) return new Response('{}');
  if (/googleapis|maps\.google/.test(u)) return new Response('{"status":"ZERO_RESULTS","results":[],"predictions":[]}');
  return new Response('<html><body></body></html>');
}
function d1() {
  const wrap = (sql) => { const fail = W.d1Fail && W.d1Fail(sql); if (fail) throw new Error('D1_ERROR: injected'); return W.db.prepare(sql); };
  const norm = (a) => a.map((x) => (x === undefined ? null : typeof x === 'boolean' ? (x ? 1 : 0) : x));
  return {
    prepare(sql) { let args = []; const st = { bind(...a) { args = norm(a); return st; },
      async first(col) { const r = wrap(sql).get(...args); const o = r ? { ...r } : null; return col && o ? o[col] : o; },
      async all() { return { results: wrap(sql).all(...args).map((r) => ({ ...r })), success: true }; },
      async run() { const s = wrap(sql); if (/\bRETURNING\b/i.test(sql)) { const r = s.all(...args); return { results: r, meta: { changes: r.length } }; } const r = s.run(...args); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) }, success: true }; },
      async raw() { return wrap(sql).all(...args).map((r) => Object.values(r)); } }; return st; },
    async batch(stmts) { const out = []; for (const s of stmts) out.push(await s.run()); return out; },
    async exec(sql) { W.db.exec(sql); return {}; },
  };
}
function env(extra = {}) {
  const KV = { get: async (k, t) => { const v = W.kv.has(k) ? W.kv.get(k) : null; return t === 'json' && v ? JSON.parse(v) : v; }, put: async (k, v) => { W.kv.set(k, String(v)); }, delete: async (k) => { W.kv.delete(k); },
    list: async ({ prefix = '' } = {}) => ({ keys: [...W.kv.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }), getWithMetadata: async (k) => ({ value: W.kv.get(k) ?? null, metadata: null }) };
  return Object.assign({ BLOG_KV: KV, OIH_DB: d1(), RESEND_API_KEY: 're_qa', ANTHROPIC_API_KEY: 'k', SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's', FUB_API_KEY: 'fub' }, extra);
}
const src = fs.readFileSync(FILE, 'utf8');
const ctx = { console: { log() {}, warn() {}, error: (...a) => { if (process.env.QA_DEBUG) process.stderr.write('[worker] ' + a.join(' ').slice(0, 300) + '\n'); }, info() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, fetch: stubFetch, crypto: webcrypto, structuredClone,
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: { match: async () => undefined, put: async () => {}, delete: async () => false } } };
ctx.globalThis = ctx; vm.createContext(ctx);
new vm.Script(src.replace('export default {', 'globalThis.__wk = {'), { filename: FILE }).runInContext(ctx);
const wk = ctx.__wk;
const waits = [];
async function call(path, { method = 'GET', body, cookie, ip = '198.51.100.7', headers = {}, envExtra } = {}) {
  const h = new Headers(headers); h.set('CF-Connecting-IP', ip); if (cookie) h.set('Cookie', cookie); if (body !== undefined && !h.has('content-type')) h.set('content-type', 'application/json'); /* Tech 2026-11-29: a caller may set its own type (QA fix 5 cases) */
  const res = await wk.fetch(new Request('https://ottawaidealhomes.ca' + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined }), env(envExtra), { waitUntil: (p) => waits.push(Promise.resolve(p).catch(() => {})), passThroughOnException() {} });
  await Promise.all(waits.splice(0));
  const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch (e) {}
  const sc = res.headers.get('set-cookie') || ''; const m = sc.match(/vow_session=([^;]+)/);
  return { status: res.status, text, json, cookie: m ? 'vow_session=' + m[1] : null, headers: res.headers };
}
const tokenIn = (mail, path) => { const m = mail && mail.html.match(new RegExp(path.replace(/[?]/g, '\\?') + '=([0-9A-Za-z-]{16,})')); return m ? m[1] : null; };
const lastMailTo = (to) => [...W.mails].reverse().find((m) => m.to.toLowerCase() === to.toLowerCase());
async function register(email, { ip = '198.51.100.7', context, password = 'Passw0rd!aa' } = {}) {
  return call('/api/vow/register', { method: 'POST', ip, body: { name: 'QA Test', email, phone: '', password, agreedTerms: true, ...(context ? { context } : {}) } });
}

// Tech 2026-11-29 (QA 7 tap step): a JS-running scanner fetches the page and runs its scripts, but never taps.
async function scanPage(url) {
  const pg = await call(url);
  const scripts = [...pg.text.matchAll(/<script(?![^>]*(?:src|ld\+json))[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const posts = [];
  const el = () => { const e = { innerHTML: '', textContent: '', style: {}, attrs: {}, handlers: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, setAttribute(k, v) { e.attrs[k] = v; }, getAttribute(k) { return e.attrs[k] || null; }, removeAttribute() {}, addEventListener(t, f) { e.handlers[t] = f; }, appendChild() {}, insertBefore() {}, removeChild() {}, focus() {}, querySelector() { return el(); }, querySelectorAll() { return []; }, closest() { return null; }, getBoundingClientRect() { return { top: 0 }; }, parentNode: null }; e.parentNode = { insertBefore() {}, removeChild() {} }; return e; };
  const els = {};
  const w = { console: { log() {}, warn() {}, error() {} }, URLSearchParams, URL, JSON, Promise, Error, encodeURIComponent, decodeURIComponent, Math, Date, Array, Object, String, Number, setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {}, requestAnimationFrame: () => 1,
    location: { href: 'https://ottawaidealhomes.ca' + url, search: url.slice(url.indexOf('?')), pathname: url.slice(0, url.indexOf('?')) }, history: { replaceState() {} }, navigator: { userAgent: 'scanner' }, scrollTo() {}, addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }),
    localStorage: { getItem() { return null; }, setItem() {} }, sessionStorage: { getItem() { return null; }, setItem() {} },
    document: { readyState: 'complete', body: el(), documentElement: el(), getElementById: (id) => (els[id] = els[id] || el()), querySelector: () => el(), querySelectorAll: () => [], createElement: () => el(), addEventListener() {}, cookie: '' },
    fetch: async (u, o) => { const m = (o && o.method) || 'GET'; if (m !== 'GET') posts.push(String(u)); const r = await call(String(u), { method: m, body: o && o.body ? JSON.parse(o.body) : undefined }); return new Response(r.text, { status: r.status, headers: { 'content-type': 'application/json' } }); } };
  w.window = w; w.self = w; vm.createContext(w);
  for (const code of scripts) { try { new vm.Script(code).runInContext(w); } catch (er) { /* a scanner ignores page errors */ } }
  for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r));
  return { posts, cookie: pg.cookie };
}
const inquiries = () => { try { return W.db.prepare('SELECT id, category, email, message FROM inquiries').all(); } catch (e) { return []; } };
const verifiedRow = (e) => { try { return W.db.prepare("SELECT value FROM app_state WHERE key = ?").get('vow:verified:' + e); } catch (er) { return null; } };
const soldPaths = (cookie) => Promise.all([
  call('/search/api/results?transactionType=sold', { cookie }), call('/search/api/listing?mlsId=249855138', { cookie }), call('/search/api/listing-photos?mlsId=249855138', { cookie })]);

console.log('build:', FILE, createHash('sha256').update(src).digest('hex'));
// =====================================================================================================
console.log('\n== 1. Sign-up: account, verification email, Narges notified, no client "VOW access request received" ==');
resetWorld();
let r = await register('Alice@NRGtech.ca');
ok(r.status === 200 && r.json.verified === false && r.json.verificationEmail === 'sent' && r.cookie, 'register: 200, session cookie, verified:false, link sent', r.status + ' ' + r.text.slice(0, 160));
const alice = r.cookie;
ok(W.kv.has('vow:user:alice@nrgtech.ca'), 'account stored under the lower-cased address', [...W.kv.keys()].join(','));
const vmail = lastMailTo('alice@nrgtech.ca');
ok(vmail && /Confirm your email/.test(vmail.subject) && tokenIn(vmail, '/vow-access/verify?token'), 'verification email to the account address carries a 64-hex /vow-access/verify link', vmail && vmail.subject);
ok(!W.mails.some((m) => /VOW access request received/i.test(m.subject)), 'retired: no "VOW access request received" email to the client', W.mails.map((m) => m.subject).join(' | '));
ok(W.formsubmit.some((b) => /VOW/.test(decodeURIComponent(b)) && /alice@nrgtech\.ca/i.test(decodeURIComponent(b))), 'Narges still notified: FormSubmit "New VOW (sold-data) registration" sent', W.formsubmit.length + ' formsubmit posts');
ok(inquiries().some((i) => i.category === 'vow_registration' && i.email === 'alice@nrgtech.ca'), 'Narges still notified: vow_registration inquiry in the admin inbox (D1)', JSON.stringify(inquiries()));
ok(W.fub.length > 0, 'Narges still notified: Follow Up Boss call made', 'fub calls ' + W.fub.length);
const aliceTok = tokenIn(vmail, '/vow-access/verify?token');
ok(!W.db.prepare("SELECT key FROM app_state WHERE key LIKE 'vow:verify:%'").all().some((x) => x.key.includes(aliceTok)) && W.db.prepare("SELECT count(*) n FROM app_state WHERE key = ?").get('vow:verify:' + createHash('sha256').update(aliceTok).digest('hex')).n === 1, 'only the SHA-256 of the token is stored (raw token absent from D1)', '');
ok(![...W.kv.values()].some((v) => v.includes(aliceTok)), 'token not stored in KV', '');

// =====================================================================================================
console.log('\n== 2. Unconfirmed user: no sold data on any path ==');
let [s1, s2, s3] = await soldPaths(alice);
ok(s1.status === 403 && s1.json.error === 'email_unverified' && !s1.text.includes('822000'), 'sold search: 403 email_unverified, no sold data', s1.status + ' ' + s1.text.slice(0, 120));
ok(s2.status === 403 && s2.json.error === 'email_unverified' && !s2.text.includes('822000') && s2.json.maskedEmail === 'a•••@nrgtech.ca', 'by-ID popup lookup: 403 email_unverified with masked email, no sold data', s2.status + ' ' + s2.text.slice(0, 160));
ok(s3.status >= 400 && !s3.text.includes('p.example'), 'photos of a Closed record: refused, no photos', s3.status + ' ' + s3.text.slice(0, 120));
ok((s1.headers.get('cache-control') || '').includes('no-store') && (s2.headers.get('cache-control') || '').includes('no-store'), 'refusals are no-store', s1.headers.get('cache-control') + ' / ' + s2.headers.get('cache-control'));
const pd = await call('/api/client/dashboard', { cookie: alice });
ok(pd.status === 200 && pd.json && pd.json.emailVerified === false, 'portal: answers with emailVerified:false', pd.status + ' ' + pd.text.slice(0, 120));
const sess = await call('/api/vow/session', { cookie: alice });
ok(sess.json && sess.json.loggedIn && sess.json.emailVerified === false, '/api/vow/session reports emailVerified:false', sess.text);

// =====================================================================================================
console.log('\n== 3. Verify link: GET prefetch does not spend it; POST confirms once; reuse / forged / short / expired ==');
const page = await call('/vow-access/verify?token=' + aliceTok);
ok(page.status === 200 && /noindex/.test(page.text) && (page.headers.get('cache-control') || '').includes('no-store') && (page.headers.get('referrer-policy') || '') === 'no-referrer', 'GET /vow-access/verify: 200 page, noindex, no-store, no-referrer', page.status + ' ' + page.headers.get('referrer-policy'));
ok(!verifiedRow('alice@nrgtech.ca') && !page.cookie, 'GET prefetch (mail scanner) does NOT verify and sets no cookie', JSON.stringify(verifiedRow('alice@nrgtech.ca')));
const head = await call('/vow-access/verify?token=' + aliceTok, { method: 'HEAD' });
ok(!verifiedRow('alice@nrgtech.ca'), 'HEAD prefetch does not verify either', head.status);
// Tech 2026-11-29 (QA fix 1): opening the link counts as "this device" only in the browser that asked for it, so carry alice's cookie.
const v1 = await call('/api/vow/verify', { method: 'POST', body: { token: aliceTok }, ip: '203.0.113.9', cookie: alice });
ok(v1.status === 200 && v1.json.state === 'ok' && v1.cookie && verifiedRow('alice@nrgtech.ca'), 'POST /api/vow/verify: state ok, signed in on this device, address verified', v1.status + ' ' + v1.text);
const v2 = await call('/api/vow/verify', { method: 'POST', body: { token: aliceTok }, ip: '203.0.113.9' });
ok(v2.status === 200 && v2.json.state === 'already' && !v2.cookie, 'reused token: "already", NO new session cookie (cannot be replayed to sign in)', v2.status + ' ' + v2.text + ' cookie=' + v2.cookie);
[s1, s2, s3] = await soldPaths(v1.cookie);
ok(s1.status === 200 && s1.text.includes('822000') && s2.status === 200 && s2.text.includes('822000') && s3.status === 200, 'after confirming: sold search, popup and photos open', [s1.status, s2.status, s3.status].join('/'));
// Tech 2026-11-29 (QA fix 1): a confirmation ends every session issued before it; the browser that asked took the new cookie (v1).
[s1] = await soldPaths(alice);
ok(s1.status === 401, 'the original (pre-verify) token is over once the address is confirmed (the browser carries the new session)', s1.status);
const arr = await call('/api/vow/verify', { method: 'POST', body: { token: [aliceTok] }, ip: '203.0.113.10' });
ok(!arr.cookie && arr.json.state !== 'ok', 'array-wrapped token: String([t]) === t, so it is just the same (already used) token: no new session', arr.text);
for (const [label, tok] of [['forged 64-hex', 'f'.repeat(64)], ['short', 'abc123'], ['uppercase hex', aliceTok.toUpperCase()], ['with junk', aliceTok + 'x'], ['empty', ''], ['object', { $ne: '' }]]) {
  const x = await call('/api/vow/verify', { method: 'POST', body: { token: tok }, ip: '203.0.113.10' });
  ok(x.status === 400 && x.json && x.json.state === 'invalid' && !x.cookie, `${label} token: 400 invalid, no cookie`, x.status + ' ' + x.text);
}
const xbad = await call('/api/vow/verify', { method: 'POST', body: 'not json', ip: '203.0.113.10' });
ok(xbad.status === 400 && !xbad.cookie, 'non-JSON body: 400, no cookie', xbad.status + ' ' + xbad.text);
// expired: register bob, then age his token record
await register('bob@nrgtech.ca', { ip: '198.51.100.8' });
const bobTok = tokenIn(lastMailTo('bob@nrgtech.ca'), '/vow-access/verify?token');
const bobKey = 'vow:verify:' + createHash('sha256').update(bobTok).digest('hex');
const bobRec = JSON.parse(W.db.prepare('SELECT value FROM app_state WHERE key = ?').get(bobKey).value);
ok(bobRec.exp - bobRec.createdAt === 48 * 3600 * 1000, 'link lifetime is 48 h', String(bobRec.exp - bobRec.createdAt));
W.db.prepare('UPDATE app_state SET value = ? WHERE key = ?').run(JSON.stringify({ ...bobRec, exp: Date.now() - 1000 }), bobKey);
const vexp = await call('/api/vow/verify', { method: 'POST', body: { token: bobTok }, ip: '203.0.113.11' });
ok(vexp.status === 410 && vexp.json.state === 'expired' && !vexp.cookie && !verifiedRow('bob@nrgtech.ca'), 'expired token: 410 expired, not verified, no cookie', vexp.status + ' ' + vexp.text);
// token for another account: carol's token opened while signed in as dave signs the device in as carol only (bound to its own address)
const carol = (await register('carol@nrgtech.ca', { ip: '198.51.100.9' })).cookie; const dave = (await register('dave@nrgtech.ca', { ip: '198.51.100.10' })).cookie;
const carolTok = tokenIn(lastMailTo('carol@nrgtech.ca'), '/vow-access/verify?token');
const vx = await call('/api/vow/verify', { method: 'POST', body: { token: carolTok }, cookie: dave, ip: '203.0.113.12' });
// Tech 2026-11-29 (QA fix 1): dave's browser is not the one that asked for carol's link: carol is confirmed, nobody is signed in, carol chooses a password.
ok(vx.json.state === 'set_password' && !vx.cookie && verifiedRow('carol@nrgtech.ca') && !verifiedRow('dave@nrgtech.ca'), "carol's token used from dave's browser verifies carol only, never dave, and signs no one in", JSON.stringify([vx.json.state, !!verifiedRow('carol@nrgtech.ca'), !!verifiedRow('dave@nrgtech.ca')]));
const carolOld = await call('/api/vow/login', { method: 'POST', body: { email: 'carol@nrgtech.ca', password: 'Passw0rd!aa' } });
ok(carolOld.status === 401 && carolOld.json.error === 'password_reset_required' && !carolOld.cookie, "carol's sign-up password stops working until a new one is chosen", carolOld.status + ' ' + carolOld.text);
ok((await soldPaths(carol))[0].status === 401, "carol's pre-click session is over", '');
const carolSet = await call('/api/vow/set-password', { method: 'POST', body: { token: vx.json.setToken, password: 'Carol new pass 1' } });
ok(carolSet.status === 200 && carolSet.cookie && (await soldPaths(carolSet.cookie))[0].status === 200, 'set-password: signed in, sold data', carolSet.status + ' ' + carolSet.text);
// Tech 2026-11-29 (QA fix 5): JSON from this site only.
const csrf1 = await call('/api/vow/verify', { method: 'POST', body: { token: 'e'.repeat(64) }, headers: { 'content-type': 'text/plain' } });
const csrf2 = await call('/api/vow/login', { method: 'POST', body: { email: 'carol@nrgtech.ca', password: 'Carol new pass 1' }, headers: { Origin: 'https://evil.example' } });
const csrf3 = await call('/api/vow/register', { method: 'POST', body: { name: 'X', email: 'csrf@nrgtech.ca', phone: '', password: 'Passw0rd!aa', agreedTerms: true }, headers: { 'Sec-Fetch-Site': 'cross-site' } });
ok(csrf1.status === 403 && csrf2.status === 403 && !csrf2.cookie && csrf3.status === 403 && !W.kv.has('vow:user:csrf@nrgtech.ca'), 'cross-site verify / login / register refused (403, no cookie, no account)', [csrf1.status, csrf2.status, csrf3.status].join('/'));
const daveSold = await call('/search/api/results?transactionType=sold', { cookie: dave });
ok(daveSold.status === 403, "dave's own session stays unconfirmed (403)", daveSold.status);
// timing: a bad token and a well-formed unknown token take the same code path (lookup by hash); measure anyway
const tm = async (tok) => { const t0 = process.hrtime.bigint(); for (let i = 0; i < 20; i++) await call('/api/vow/verify', { method: 'POST', body: { token: tok }, ip: '203.0.113.' + (50 + i) }); return Number(process.hrtime.bigint() - t0) / 20e6; };
const tUnknown = await tm('e'.repeat(64)), tPrefix = await tm(carolTok.slice(0, 60) + '0000');
note(`timing (offline, 20 calls each): unknown token ${tUnknown.toFixed(2)} ms vs near-miss of a real token ${tPrefix.toFixed(2)} ms; lookup is by SHA-256 key, no secret string compare`);
// per-IP bad-token limit
for (let i = 0; i < 31; i++) await call('/api/vow/verify', { method: 'POST', body: { token: 'a'.repeat(63) + (i % 10) }, ip: '192.0.2.77' });
const eveTokRes = await register('eve@nrgtech.ca', { ip: '198.51.100.11' }); const eveTok = tokenIn(lastMailTo('eve@nrgtech.ca'), '/vow-access/verify?token');
// Tech 2026-11-29 (QA fix 6): the counter only slows bad tokens; a valid token from the same IP is accepted.
const slowed = await call('/api/vow/verify', { method: 'POST', body: { token: 'b'.repeat(64) }, ip: '192.0.2.77' });
ok(slowed.status === 429 && slowed.json.state === 'invalid', 'after 30 bad tokens from one IP, further bad tokens get 429', slowed.status + ' ' + slowed.text);
const blocked = await call('/api/vow/verify', { method: 'POST', body: { token: eveTok }, ip: '192.0.2.77', cookie: eveTokRes.cookie });
ok(blocked.json.state === 'ok' && verifiedRow('eve@nrgtech.ca'), 'a valid token from that same IP is still accepted (shared NAT is not locked out)', blocked.text);
const fromElsewhere = await call('/api/vow/verify', { method: 'POST', body: { token: eveTok }, ip: '192.0.2.78' });
ok(fromElsewhere.json.state === 'already' && !fromElsewhere.cookie, 'reuse from another IP: "already", no session', fromElsewhere.text);

// Tech 2026-11-29 (QA 7 tap step): the verify page with its scripts run, but no tap.
{
  const zed = await register('zed@nrgtech.ca', { ip: '198.51.100.55' });
  const zedTok = tokenIn(lastMailTo('zed@nrgtech.ca'), '/vow-access/verify?token');
  const sc = await scanPage('/vow-access/verify?token=' + zedTok);
  const zs = await call('/api/vow/session', { cookie: zed.cookie });
  ok(sc.posts.length === 0 && !verifiedRow('zed@nrgtech.ca') && !sc.cookie && zs.json.loggedIn === true, 'verify page opened and its script run with no tap (JS mail scanner): no POST, nothing confirmed, no session, the sign-up session still alive', JSON.stringify(sc.posts));
  const zt = await call('/api/vow/verify', { method: 'POST', body: { token: zedTok }, cookie: zed.cookie });
  ok(zt.json.state === 'ok' && zt.cookie, 'then the tap from the same browser: smooth flow (confirmed, signed in)', zt.text);
}

// =====================================================================================================
console.log('\n== 4. Admin cookie edge cases ==');
const ADM = 'admin_session=ADMTOKEN';
W.kv.set('admin:session:ADMTOKEN', 'narges@nrgtech.ca'); W.kv.set('admin:user:narges@nrgtech.ca', JSON.stringify({ name: 'N', email: 'narges@nrgtech.ca' }));
const a1 = await call('/search/api/results?transactionType=sold', { cookie: ADM });
ok(a1.status === 200 && a1.text.includes('822000'), 'admin session alone: sold search 200 (site path)', a1.status + ' ' + a1.text.slice(0, 100));
const a2 = await call('/search/api/listing?mlsId=249855138', { cookie: ADM });
ok(a2.status === 200 && a2.text.includes('822000'), 'admin session alone: popup lookup 200', a2.status);
const a3 = await call('/search/api/results?transactionType=sold', { cookie: dave + '; ' + ADM });
ok(a3.status === 200, 'admin + an unconfirmed VOW session: site path passes on the admin session', a3.status);
for (const [label, c] of [['forged admin token', 'admin_session=' + 'z'.repeat(72)], ['empty admin token', 'admin_session='], ['malformed %-escape', 'admin_session=%E0%A4%A'], ['admin token whose user record is gone', 'admin_session=ORPHAN'], ['name-prefix trick', 'xadmin_session=ADMTOKEN']]) {
  if (label.includes('gone')) W.kv.set('admin:session:ORPHAN', 'ghost@nrgtech.ca');
  const x = await call('/search/api/results?transactionType=sold', { cookie: c + '; ' + dave });
  ok(x.status === 403 && !x.text.includes('822000'), `${label} + unconfirmed VOW: 403 email_unverified, no sold data`, x.status + ' ' + x.text.slice(0, 80));
}
// HAI: admin cookie must not unlock search_sold_listings in the public chat
async function haiSold(cookie, tool = 'search_sold_listings', input = {}) {
  let n = 0; const orig = W.aiText; const bodies = [];
  const ctxFetch = ctx.fetch;
  ctx.fetch = async (u, init) => { if (String(u).startsWith('https://api.anthropic.com/')) { bodies.push(init.body); n++; const content = n === 1 ? [{ type: 'tool_use', id: 'tu', name: tool, input }] : [{ type: 'text', text: 'ok' }]; return new Response(JSON.stringify({ id: 'm', role: 'assistant', stop_reason: n === 1 ? 'tool_use' : 'end_turn', usage: { input_tokens: 1, output_tokens: 1 }, content })); } return stubFetch(u, init); };
  const x = await call('/api/chat', { method: 'POST', body: { messages: [{ role: 'user', content: 'sold prices near me' }] }, cookie });
  ctx.fetch = ctxFetch; W.aiText = orig;
  return { x, model: bodies.slice(1).join('') };
}
const h1 = await haiSold(ADM);
ok(!h1.x.text.includes('822000') && !/822,?000/.test(h1.model), 'HAI search_sold_listings with an admin cookie only: no sold data (admin does not pass in the public chat)', h1.x.text.slice(0, 100));
const h2 = await haiSold(dave);
ok(!h2.x.text.includes('822000') && !/822,?000/.test(h2.model) && /email_unverified/.test(h2.model), 'HAI search_sold_listings, unconfirmed VOW: refused with reason email_unverified', h2.model.slice(-200));
const h3 = await haiSold(v1.cookie);
ok(/822,?000/.test(h3.x.text + h3.model), 'HAI search_sold_listings, confirmed VOW: sold data returned', '');
const h4 = await haiSold(dave, 'get_home_history', { address: '5607 Trudeau Avenue, Orleans' });
ok(!/822,?000/.test(h4.x.text + h4.model), 'HAI get_home_history, unconfirmed VOW: no sold price', h4.model.slice(-200));

// =====================================================================================================
console.log('\n== 5. Change email (unconfirmed only): no takeover, limit follows the account ==');
resetWorld();
const fay = (await register('fay@nrgtech.ca', { ip: '198.51.100.20' })).cookie;
const fayTok = tokenIn(lastMailTo('fay@nrgtech.ca'), '/vow-access/verify?token');
await register('taken@nrgtech.ca', { ip: '198.51.100.21' });
let c = await call('/api/vow/change-email', { method: 'POST', body: { newEmail: 'TAKEN@nrgtech.ca' }, cookie: fay });
ok(c.status === 409 && c.json.error === 'taken' && W.kv.has('vow:user:fay@nrgtech.ca'), "change to another account's address (any case): 409 taken, nothing moved", c.status + ' ' + c.text);
c = await call('/api/vow/change-email', { method: 'POST', body: { newEmail: 'fay2@nrgtech.ca' } });
ok(c.status === 401, 'change-email signed out: 401', c.status);
c = await call('/api/vow/change-email', { method: 'POST', body: { newEmail: 'not-an-email' }, cookie: fay });
ok(c.status === 400, 'invalid address: 400', c.status);
c = await call('/api/vow/change-email', { method: 'POST', body: { newEmail: 'Fay.New+tag@NRGtech.ca' }, cookie: fay, ip: '198.51.100.22' });
ok(c.status === 200 && c.json.ok && W.kv.has('vow:user:fay.new+tag@nrgtech.ca') && !W.kv.has('vow:user:fay@nrgtech.ca'), 'change while unconfirmed: account moved to the lower-cased new address, old record gone', c.status + ' ' + c.text);
const oldLink = await call('/api/vow/verify', { method: 'POST', body: { token: fayTok }, ip: '203.0.113.30' });
ok(oldLink.json.state === 'invalid' && !verifiedRow('fay@nrgtech.ca') && !verifiedRow('fay.new+tag@nrgtech.ca'), 'the old address link no longer verifies anything', oldLink.text);
const sessAfter = await call('/api/vow/session', { cookie: fay });
ok(sessAfter.json.email === 'fay.new+tag@nrgtech.ca', 'this session follows the account to the new address', sessAfter.text);
const newTok = tokenIn(lastMailTo('fay.new+tag@nrgtech.ca'), '/vow-access/verify?token');
ok(!!newTok, 'a new link went to the new address', W.mails.map((m) => m.to).join(','));
c = await call('/api/vow/change-email', { method: 'POST', body: { newEmail: 'fay3@nrgtech.ca' }, cookie: fay, ip: '198.51.100.22' });
c = await call('/api/vow/change-email', { method: 'POST', body: { newEmail: 'fay4@nrgtech.ca' }, cookie: fay, ip: '198.51.100.22' });
const c4 = await call('/api/vow/change-email', { method: 'POST', body: { newEmail: 'fay5@nrgtech.ca' }, cookie: fay, ip: '198.51.100.22' });
ok(c4.status === 429 && W.kv.has('vow:user:fay4@nrgtech.ca'), '4th change in 24 h: 429, even though each change moved the address (limit follows the account)', c4.status + ' ' + c4.text);
// Tech 2026-11-29 (QA fix 1): fay opens the link in her own browser (her cookie) and gets a fresh session.
const fayV = await call('/api/vow/verify', { method: 'POST', body: { token: tokenIn(lastMailTo('fay4@nrgtech.ca'), '/vow-access/verify?token') }, ip: '203.0.113.31', cookie: fay });
const c5 = await call('/api/vow/change-email', { method: 'POST', body: { newEmail: 'fay6@nrgtech.ca' }, cookie: fayV.cookie, ip: '198.51.100.23' });
ok(c5.status === 409 && c5.json.error === 'verified', 'once confirmed, the address cannot be changed by the client (409 verified)', c5.status + ' ' + c5.text);
// another user's session is never moved
const gus = (await register('gus@nrgtech.ca', { ip: '198.51.100.24' })).cookie;
const gusSess = await call('/api/vow/session', { cookie: gus });
ok(gusSess.json.email === 'gus@nrgtech.ca', "another account's session is untouched by fay's changes", gusSess.text);

// =====================================================================================================
console.log('\n== 6. Same password refused (change and reset-with-token), token not spent ==');
const pw1 = await call('/api/vow/reset-password', { method: 'POST', body: { email: 'gus@nrgtech.ca', oldPassword: 'Passw0rd!aa', newPassword: 'Passw0rd!aa' } });
ok(pw1.status === 400 && pw1.json.error === 'same_password', 'voluntary/expired change to the same password: 400 same_password', pw1.status + ' ' + pw1.text);
const fg = await call('/api/vow/forgot', { method: 'POST', body: { email: 'gus@nrgtech.ca' }, ip: '198.51.100.25' });
const resetMail = lastMailTo('gus@nrgtech.ca'); const rtok = resetMail && (resetMail.html.match(/reset\?token=([0-9a-f]+)/) || [])[1];
if (rtok) {
  const r1 = await call('/api/vow/reset-with-token', { method: 'POST', body: { token: rtok, password: 'Passw0rd!aa', newPassword: 'Passw0rd!aa' }, ip: '198.51.100.25' });
  ok(r1.status === 400 && /same_password/.test(r1.text), 'reset-with-token to the same password: refused', r1.status + ' ' + r1.text);
  const r2 = await call('/api/vow/reset-with-token', { method: 'POST', body: { token: rtok, password: 'N3w-Passw0rd!', newPassword: 'N3w-Passw0rd!' }, ip: '198.51.100.25' });
  ok(r2.status === 200, 'the same reset token still works afterwards with a new password (not spent by the refusal)', r2.status + ' ' + r2.text.slice(0, 100));
  ok(!!verifiedRow('gus@nrgtech.ca'), 'a completed emailed reset confirms the address', JSON.stringify(verifiedRow('gus@nrgtech.ca')));
} else note('reset email not captured (forgot status ' + fg.status + '); reset-with-token checks skipped');

// =====================================================================================================
console.log('\n== 7. Backfill: an existing account with a completed emailed reset is confirmed lazily; Q1 off ==');
W.kv.set('vow:user:old@nrgtech.ca', JSON.stringify({ name: 'Old', email: 'old@nrgtech.ca', passwordSetAt: Date.now() - 86400000, passwordHash: 'x', passwordSalt: 'y' }));
W.kv.set('vow:session:OLDSESS', 'old@nrgtech.ca');
W.kv.set('vow:user:old2@nrgtech.ca', JSON.stringify({ name: 'Old2', email: 'old2@nrgtech.ca', passwordSetAt: Date.now() - 86400000, passwordHash: 'x', passwordSalt: 'y' }));
W.kv.set('vow:session:OLD2SESS', 'old2@nrgtech.ca');
await call('/api/client/dashboard', { cookie: 'vow_session=OLDSESS' }); // creates tables
try { W.db.prepare("INSERT INTO inquiry_activity (email, type, detail, created_at, actor) VALUES ('old@nrgtech.ca', 'vow_password_reset', 'x', ?, 'Website')").run(Date.now() - 86400000); } catch (e) { note('inquiry_activity insert failed: ' + e.message); }
const ob = await call('/search/api/results?transactionType=sold', { cookie: 'vow_session=OLDSESS' });
ok(ob.status === 200, 'old account with a completed emailed reset: sold search 200 (backfilled)', ob.status + ' ' + ob.text.slice(0, 80));
const ob2 = await call('/search/api/results?transactionType=sold', { cookie: 'vow_session=OLD2SESS' });
ok(ob2.status === 403, 'old account without proof: 403 email_unverified (must confirm once)', ob2.status);

// =====================================================================================================
console.log('\n== 8. Rate limits: case and plus-addressing; sign-up limit keeps the lead ==');
resetWorld();
const hal = (await register('hal@nrgtech.ca', { ip: '198.51.100.40' })).cookie;
const rs1 = await call('/api/vow/verify/send', { method: 'POST', body: {}, cookie: hal, ip: '198.51.100.40' });
ok(rs1.status === 429, 'resend within 60 s of the sign-up email: 429 (per-account cooldown)', rs1.status + ' ' + rs1.text);
// same account, different case in the session? the account key is lower-case; try a case-variant sign-up
const dup = await register('HAL@NRGTECH.CA', { ip: '198.51.100.41' });
ok(dup.status === 409, 'case-variant sign-up of an existing address: 409 account_exists (no second account, no extra send)', dup.status + ' ' + dup.text);
const before = W.mails.length;
for (let i = 1; i <= 6; i++) await register(`ivy+${i}@nrgtech.ca`, { ip: '198.51.100.50' });
const regLimited = await register('ivy+7@nrgtech.ca', { ip: '198.51.100.50' });
ok(regLimited.status === 429 && !W.kv.has('vow:user:ivy+7@nrgtech.ca'), 'plus-addressed sign-ups from one IP: the 6th+ in an hour is 429 and creates no account', regLimited.status + ' accounts=' + [...W.kv.keys()].filter((k) => k.startsWith('vow:user:ivy')).length);
ok(inquiries().some((i) => i.email === 'ivy+7@nrgtech.ca' && i.category === 'vow_registration'), 'the rate-limited sign-up is still recorded as a lead', JSON.stringify(inquiries().filter((i) => i.email.startsWith('ivy'))));
ok(W.mails.length - before <= 5, `plus-addressing cannot multiply sends past the per-IP sign-up limit (${W.mails.length - before} links sent for 7 attempts)`, '');
// D1 down -> counters fail closed for sends; registration and lead?
W.d1Fail = (sql) => /app_state/.test(sql);
const jo = await register('jo@nrgtech.ca', { ip: '198.51.100.60' });
W.d1Fail = null;
note(`sign-up while D1 app_state fails: HTTP ${jo.status}, account ${W.kv.has('vow:user:jo@nrgtech.ca') ? 'created' : 'not created'}, lead ${inquiries().some((i) => i.email === 'jo@nrgtech.ca') ? 'recorded' : 'NOT recorded'}, link ${lastMailTo('jo@nrgtech.ca') ? 'sent' : 'not sent'}`);

// =====================================================================================================
console.log('\n== 9. Home Evaluation: lead saved first; unconfirmed never sees the estimate; Resend / D1 / rate-limit failures ==');
const evalBody = { address: '12 QA Street, Ottawa, ON', propertyType: 'single-family', beds: 3, baths: 2, bathsFull: 2, bathsHalf: 0, storeys: '2', condition: 'Good', basement: 'Finished', upgrades: [] };
async function he(label, { prep, cookie } = {}) {
  resetWorld();
  const reg = await register('kim@nrgtech.ca', { ip: '198.51.100.70', context: 'home_evaluation' });
  const ck = cookie || reg.cookie;
  const sentBefore = W.mails.length;
  if (prep) prep();
  const x = await call('/api/home-evaluation', { method: 'POST', body: evalBody, cookie: ck, ip: '198.51.100.70' });
  W.resendFail = false; W.d1Fail = null;
  const leads = inquiries().filter((i) => i.category === 'home_evaluation');
  return { x, ck, leads, newMails: W.mails.slice(sentBefore), regMails: W.mails.slice(0, sentBefore) };
}
let e = await he('normal');
ok(e.regMails.length === 0, 'Home Evaluation sign-up (context home_evaluation) sends no separate generic link', e.regMails.map((m) => m.subject).join('|'));
ok(e.x.status === 200 && e.x.json.pendingVerification === true && !('estimate' in e.x.json) && !/790,?000|845,?000|822,?000/.test(e.x.text), 'unconfirmed: pending screen, no estimate, no sold figures in the answer', e.x.status + ' ' + e.x.text.slice(0, 200));
ok(e.leads.length === 1 && e.x.json.leadSaved === true, 'the Home Evaluation lead is saved', JSON.stringify(e.leads));
const heTok = tokenIn(e.newMails.find((m) => /home-evaluation\/confirm/.test(m.html)), '/home-evaluation/confirm?token');
ok(!!heTok && e.newMails.length === 1, 'one combined "Confirm & see my home\'s value" email', e.newMails.map((m) => m.subject).join('|'));
// Tech 2026-11-29 (QA fix 1): first open from the browser that asked for the evaluation.
// Tech 2026-11-29 (QA 7 tap step): opening the link (GET) confirms nothing; the page's button POSTs the token.
const cf0 = await call('/api/home-evaluation/confirm?token=' + heTok, { cookie: e.ck });
ok(cf0.status === 200 && cf0.json && cf0.json.confirmRequired === true && !('estimate' in cf0.json) && !cf0.cookie && !verifiedRow('kim@nrgtech.ca'), 'opening the HE link (GET) before the tap: confirmRequired only, nothing confirmed, no cookie, no estimate', cf0.status + ' ' + cf0.text.slice(0, 120));
const cf1 = await call('/api/home-evaluation/confirm', { method: 'POST', body: { token: heTok }, cookie: e.ck });
ok(cf1.status === 200 && cf1.cookie && verifiedRow('kim@nrgtech.ca') && cf1.json && !('email' in cf1.json) && cf1.json.estimate, 'the tap on the HE link (same browser): confirms the address, signs in, shows the estimate, never echoes the email', cf1.status + ' cookie=' + !!cf1.cookie);
const cf2 = await call('/api/home-evaluation/confirm?token=' + heTok);
// Tech 2026-11-29 (QA 7 tap step): the HE confirm page with its scripts run and no tap confirms nothing (fresh evaluation).
{
  const e2 = await he('scanner');
  const t2 = tokenIn(e2.newMails.find((m) => /home-evaluation\/confirm/.test(m.html)), '/home-evaluation/confirm?token');
  const sc = await scanPage('/home-evaluation/confirm?token=' + t2);
  const ks = await call('/api/vow/session', { cookie: e2.ck });
  ok(sc.posts.length === 0 && !verifiedRow('kim@nrgtech.ca') && ks.json.loggedIn === true, 'HE confirm page opened and its script run with no tap: no POST, nothing confirmed, the sign-up session still alive', JSON.stringify(sc.posts));
  const other = await call('/api/home-evaluation/confirm', { method: 'POST', body: { token: t2 } });
  ok(other.status === 200 && !other.cookie && verifiedRow('kim@nrgtech.ca') && /^\/vow-access\/verify\?set=[0-9a-f]{64}$/.test(other.json.setPasswordUrl || ''), 'HE tap from another browser: confirmed, nobody signed in, set-password offered', other.text.slice(0, 160));
  const ksAfter = await call('/api/vow/session', { cookie: e2.ck });
  ok(ksAfter.json.loggedIn === false, 'HE tap from another browser: the sign-up session is over', ksAfter.text);
}
ok(cf2.status === 200 && !cf2.cookie, 'second open: report only, no new session (first open only)', cf2.status + ' cookie=' + !!cf2.cookie);
e = await he('resend down', { prep: () => { W.resendFail = true; } });
ok(e.x.status === 200 && e.x.json.pendingVerification && e.x.json.emailSent === false && e.leads.length === 1 && !/790,?000|845,?000/.test(e.x.text), 'Resend failure: lead saved, no estimate (no_estimate mode), emailSent:false', e.x.status + ' ' + e.x.text.slice(0, 200));
e = await he('rate limited', { prep: () => { const now = Date.now(); W.db.prepare("INSERT OR REPLACE INTO app_state (key, value, expires_at, updated_at) VALUES ('vow:vrl:to:kim@nrgtech.ca', '99', ?, ?)").run(now + 3600000, now); } });
ok(e.x.status === 200 && e.x.json.pendingVerification && e.x.json.emailError === 'rate_limited' && e.leads.length === 1, 'send limit hit: lead saved, pending, emailError rate_limited', e.x.status + ' ' + e.x.text.slice(0, 200));
e = await he('D1 app_state down', { prep: () => { W.d1Fail = (sql) => /app_state/.test(sql); } });
ok(e.leads.length === 1 && !/790,?000|845,?000/.test(e.x.text), 'D1 app_state failing: lead still saved, no estimate leaks', e.x.status + ' ' + e.x.text.slice(0, 200));
e = await he('D1 fully down', { prep: () => { W.d1Fail = () => true; } });
note(`D1 fully down during Home Evaluation: HTTP ${e.x.status}, D1 lead rows ${e.leads.length} (D1 is down), FormSubmit posts ${W.formsubmit.length}, FUB calls ${W.fub.length}, estimate on screen: ${/790,?000|845,?000/.test(e.x.text)}`);
ok(!/790,?000|845,?000/.test(e.x.text), 'D1 fully down: the unconfirmed visitor still does not get the estimate', e.x.text.slice(0, 160));
// a confirmed visitor gets the estimate directly
resetWorld();
const lee = await register('lee@nrgtech.ca', { ip: '198.51.100.80' });
// Tech 2026-11-29 (QA fix 1): lee confirms in his own browser and carries the fresh session.
const leeV = await call('/api/vow/verify', { method: 'POST', body: { token: tokenIn(lastMailTo('lee@nrgtech.ca'), '/vow-access/verify?token') }, ip: '198.51.100.80', cookie: lee.cookie });
const direct = await call('/api/home-evaluation', { method: 'POST', body: evalBody, cookie: leeV.cookie, ip: '198.51.100.80' });
ok(direct.status === 200 && !direct.json.pendingVerification && direct.json.estimate, 'a confirmed visitor gets the estimate directly', direct.status + ' ' + direct.text.slice(0, 120));

// =====================================================================================================
console.log('\n== 10. Portal for an unconfirmed account (address owner\'s data) ==');
resetWorld();
const ins = (cat, msg, det) => { try { W.db.prepare('INSERT INTO inquiries (category, name, email, phone, message, details_json, source, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(cat, 'Victim', 'victim@nrgtech.ca', '613-555-0100', msg, JSON.stringify(det), 'qa', 'new', Date.now() - 86400000); } catch (er) { note('seed inquiry failed: ' + er.message); } };
ins('home_evaluation', 'Home evaluation for 9 Private Way', { address: '9 Private Way', reportUrl: '/downloads/cma-11111111-2222-3333-4444-555555555555.pdf', estimateSummary: '$812,000' });
ins('pre_approval_estimate', 'Pre-approval', { result: { maxPrice: 612000, income: 145000 } });
ins('contact', 'My divorce closes in March; I need to sell quietly.', {});
const squat = await register('victim@nrgtech.ca', { ip: '198.51.100.90' }); // someone else registers the victim's address (no account existed)
const pv = await call('/api/client/dashboard', { cookie: squat.cookie });
const rep = (pv.json && pv.json.reports) || [];
ok(rep.filter((x) => x.type === 'home_evaluation').every((x) => x.locked && !x.reportUrl && !x.estimate), 'unconfirmed: Home Evaluation report row locked (no link, no estimate)', JSON.stringify(rep));
ok(!pv.text.includes('/downloads/cma-'), 'unconfirmed: no /downloads/cma-*.pdf link anywhere in the portal answer', '');
const leaks = [];
if (pv.text.includes('612000') || pv.text.includes('145000')) leaks.push('pre-approval result (max price / income)');
if (pv.text.includes('divorce')) leaks.push('inquiry message text');
if (pv.text.includes('9 Private Way')) leaks.push('evaluated home address');
note('unconfirmed portal answer, for an address someone else registered: ' + (leaks.length ? 'EXPOSES ' + leaks.join(', ') : 'nothing private'));
// Tech 2026-11-29 (QA fix 2): now asserted.
ok(leaks.length === 0 && pv.json && Object.keys(pv.json).sort().join(',') === 'emailVerified,maskedEmail,name', 'unconfirmed portal answer is only { name, emailVerified, maskedEmail }', pv.text.slice(0, 200));

// =====================================================================================================
console.log('\n== 11. Pre-hijack: an attacker registers a victim\'s address (no account yet); the victim clicks the link they never asked for ==');
// (victim@ already has inquiries from section 10, and the squatter account from section 10 exists with the default password)
const victimTok = tokenIn(lastMailTo('victim@nrgtech.ca'), '/vow-access/verify?token');
ok(!!victimTok, 'the squatter sign-up emailed a confirmation link to the victim address', '');
const victimClick = await call('/api/vow/verify', { method: 'POST', body: { token: victimTok }, ip: '203.0.113.200' });
const attackerLogin = await call('/api/vow/login', { method: 'POST', body: { email: 'victim@nrgtech.ca', password: 'Passw0rd!aa' }, ip: '198.51.100.90' });
const after = await call('/api/client/dashboard', { cookie: attackerLogin.cookie || squat.cookie });
const unlocked = ((after.json && after.json.reports) || []).some((x) => x.type === 'home_evaluation' && x.reportUrl);
note(`after the victim confirms (state ${victimClick.json && victimClick.json.state}), the attacker's password still signs in (HTTP ${attackerLogin.status}) and the portal ${unlocked ? 'UNLOCKS the victim\'s Home Evaluation report link /downloads/cma-*.pdf and estimate' : 'stays locked'}; the attacker's original session ${after.status === 200 ? 'is still valid' : 'was ended'}`);
const soldAfter = await call('/search/api/results?transactionType=sold', { cookie: squat.cookie });
note(`the attacker's pre-click session now gets sold data: HTTP ${soldAfter.status}`);
// Tech 2026-11-29 (QA fix 1): now asserted.
ok(victimClick.json && victimClick.json.state === 'set_password' && !victimClick.cookie, "the victim's click confirms the address and asks for a new password; nobody is signed in", victimClick.text);
ok(attackerLogin.status === 401 && !attackerLogin.cookie, "the attacker's password gets 401", attackerLogin.status + ' ' + attackerLogin.text);
ok(after.status === 401 && !unlocked, "the attacker's pre-click session is dead (portal 401)", after.status + ' ' + after.text.slice(0, 120));
ok(soldAfter.status === 401, "the attacker's pre-click session gets no sold data", soldAfter.status);

// =====================================================================================================
console.log('\n== 12. Home Evaluation sign-ups from one connection (open-house tablet / office NAT) ==');
resetWorld();
const kiosk = [];
for (let i = 1; i <= 6; i++) kiosk.push(await register(`visitor${i}@nrgtech.ca`, { ip: '198.51.100.99', context: 'home_evaluation' }));
const sixth = kiosk[5];
const sixthLead = inquiries().filter((x) => x.email === 'visitor6@nrgtech.ca');
note(`6th Home Evaluation sign-up in an hour from one IP: HTTP ${sixth.status} ${sixth.json && sixth.json.error || ''}; account ${W.kv.has('vow:user:visitor6@nrgtech.ca') ? 'created' : 'NOT created'}; leads recorded: ${JSON.stringify(sixthLead.map((x) => x.category))}; the Home Evaluation itself (address) cannot run without the account`);
ok(sixthLead.length >= 1, 'the 6th visitor is still recorded as a lead (contact details)', JSON.stringify(sixthLead));
// Tech 2026-11-29 (QA fix 3): Home Evaluation sign-ups have their own cap of 30/h; over it, the evaluation is still saved.
ok(sixth.status === 200 && W.kv.has('vow:user:visitor6@nrgtech.ca'), 'the 6th Home Evaluation sign-up gets an account (cap 30/h for this context)', sixth.status + ' ' + sixth.text);
for (let i = 7; i <= 30; i++) kiosk.push(await register(`visitor${i}@nrgtech.ca`, { ip: '198.51.100.99', context: 'home_evaluation' }));
ok(kiosk.every((k) => k.status === 200), '30 Home Evaluation sign-ups in an hour from one IP all get accounts', kiosk.map((k) => k.status).join(','));
const v31 = await register('visitor31@nrgtech.ca', { ip: '198.51.100.99', context: 'home_evaluation' });
ok(v31.status === 429 && v31.json.leadToken && !v31.cookie && !W.kv.has('vow:user:visitor31@nrgtech.ca'), '31st: no account, a lead token instead', v31.status + ' ' + v31.text.slice(0, 120));
const v31eval = await call('/api/home-evaluation', { method: 'POST', body: evalBody, ip: '198.51.100.99', headers: { 'x-oih-lead-token': v31.json.leadToken } });
const v31lead = inquiries().filter((x) => x.email === 'visitor31@nrgtech.ca' && x.category === 'home_evaluation');
ok(v31eval.status === 200 && v31eval.json.pendingVerification && v31eval.json.noAccount && !/790,?000|845,?000/.test(v31eval.text) && v31lead.length === 1 && /12 QA Street/.test(v31lead[0].message), 'the 31st visitor\'s evaluation is saved as a full lead (address) and they see the pending screen, no estimate', v31eval.status + ' ' + v31eval.text.slice(0, 160) + ' ' + JSON.stringify(v31lead));

// =====================================================================================================
// QA 2026-11-29 (final pass): set-password token, HE GET while locked, lead token misuse, CSRF on the remaining endpoints.
console.log('\n== 13. Set-password token, locked accounts, lead-token misuse, CSRF ==');
resetWorld();
const pam = await register('pam@nrgtech.ca', { ip: '198.51.100.120' });
const pamTok = tokenIn(lastMailTo('pam@nrgtech.ca'), '/vow-access/verify?token');
const pamClick = await call('/api/vow/verify', { method: 'POST', body: { token: pamTok }, ip: '203.0.113.120' }); // another browser
ok(pamClick.json.state === 'set_password' && /^[0-9a-f]{64}$/.test(pamClick.json.setToken || ''), 'cross-device tap: set_password with a 64-hex token', pamClick.text);
const setTok = pamClick.json.setToken;
for (const [label, tok] of [['forged', 'c'.repeat(64)], ['short', 'abc'], ['upper', setTok.toUpperCase()]]) {
  const x = await call('/api/vow/set-password', { method: 'POST', body: { token: tok, password: 'Totally new 123' }, ip: '203.0.113.121' });
  ok(x.status === 400 && !x.cookie, `set-password with a ${label} token: 400, no cookie`, x.status + ' ' + x.text);
}
const xs = await call('/api/vow/set-password', { method: 'POST', body: { token: setTok, password: 'Totally new 123' }, headers: { Origin: 'https://evil.example' } });
ok(xs.status === 403 && !xs.cookie, 'set-password from another origin: 403', xs.status);
const xs2 = await call('/api/vow/set-password', { method: 'POST', body: { token: setTok, password: 'Totally new 123' }, headers: { 'content-type': 'text/plain' } });
ok(xs2.status === 403, 'set-password with a text/plain body: 403', xs2.status);
const weak = await call('/api/vow/set-password', { method: 'POST', body: { token: setTok, password: 'short' } });
ok(weak.status === 400 && /weak/.test(weak.text), 'set-password with a 5-character password: 400 weak_password (token not spent)', weak.status + ' ' + weak.text);
const samePw = await call('/api/vow/set-password', { method: 'POST', body: { token: setTok, password: 'Passw0rd!aa' } });
ok(samePw.status === 400 && /same_password/.test(samePw.text), 'set-password to the sign-up password: 400 same_password (token not spent)', samePw.status + ' ' + samePw.text);
const lockedLogin = await call('/api/vow/login', { method: 'POST', body: { email: 'pam@nrgtech.ca', password: 'Passw0rd!aa' } });
ok(lockedLogin.status === 401 && lockedLogin.json.error === 'password_reset_required', 'locked account: password sign-in 401 password_reset_required', lockedLogin.status + ' ' + lockedLogin.text);
const setOk = await call('/api/vow/set-password', { method: 'POST', body: { token: setTok, password: 'Pam chose this 1' } });
ok(setOk.status === 200 && setOk.cookie, 'set-password: 200 and a fresh session', setOk.status + ' ' + setOk.text);
const setAgain = await call('/api/vow/set-password', { method: 'POST', body: { token: setTok, password: 'Another one 123' } });
ok(setAgain.status === 400 && !setAgain.cookie, 'the same set-password token a second time: 400 (single use)', setAgain.status + ' ' + setAgain.text);
ok((await soldPaths(pam.cookie))[0].status === 401, "pam's sign-up session stays ended", '');
const pamLogin = await call('/api/vow/login', { method: 'POST', body: { email: 'pam@nrgtech.ca', password: 'Pam chose this 1' } });
ok(pamLogin.status === 200 && pamLogin.cookie, 'the chosen password signs in', pamLogin.status);
const pamVerifyAgain = await call('/api/vow/verify', { method: 'POST', body: { token: pamTok }, ip: '203.0.113.122' });
ok(pamVerifyAgain.json.state === 'already' && !pamVerifyAgain.json.setToken && !pamVerifyAgain.cookie, 'the verify link after the password is chosen: "already", no set-password offer, no session', pamVerifyAgain.text);
// expired set-password token
const quinn = await register('quinn@nrgtech.ca', { ip: '198.51.100.121' });
const qClick = await call('/api/vow/verify', { method: 'POST', body: { token: tokenIn(lastMailTo('quinn@nrgtech.ca'), '/vow-access/verify?token') }, ip: '203.0.113.123' });
const qKey = 'vow:setpw:' + createHash('sha256').update(qClick.json.setToken).digest('hex');
const qRec = JSON.parse(W.db.prepare('SELECT value FROM app_state WHERE key = ?').get(qKey).value);
ok(qRec.exp - qRec.createdAt === 3600 * 1000, 'set-password token lifetime is 1 h', String(qRec.exp - qRec.createdAt));
W.db.prepare('UPDATE app_state SET value = ? WHERE key = ?').run(JSON.stringify({ ...qRec, exp: Date.now() - 1 }), qKey);
const qExp = await call('/api/vow/set-password', { method: 'POST', body: { token: qClick.json.setToken, password: 'Quinn new pass 1' } });
ok(qExp.status === 410 && !qExp.cookie, 'expired set-password token: 410', qExp.status + ' ' + qExp.text);
// the locked owner can always recover with Forgot password
await call('/api/vow/forgot', { method: 'POST', body: { email: 'quinn@nrgtech.ca' }, ip: '198.51.100.122' });
const qMail = lastMailTo('quinn@nrgtech.ca'); const qReset = qMail && (qMail.html.match(/reset\?token=([0-9a-f]+)/) || [])[1];
if (qReset) {
  const qr = await call('/api/vow/reset-with-token', { method: 'POST', body: { token: qReset, password: 'Quinn reset 123', newPassword: 'Quinn reset 123' }, ip: '198.51.100.122' });
  const ql = await call('/api/vow/login', { method: 'POST', body: { email: 'quinn@nrgtech.ca', password: 'Quinn reset 123' } });
  ok(qr.status === 200 && ql.status === 200, 'a locked account recovers through Forgot password (emailed reset), then signs in', qr.status + '/' + ql.status + ' ' + ql.text.slice(0, 80));
} else note('forgot-password email not captured for quinn; recovery path not exercised');
// HE link while the account is confirmed-but-locked: does a plain GET (no tap, no same-origin JSON) hand out a set-password link?
resetWorld();
const rae = await register('rae@nrgtech.ca', { ip: '198.51.100.130', context: 'home_evaluation' });
await call('/api/home-evaluation', { method: 'POST', body: evalBody, cookie: rae.cookie, ip: '198.51.100.130' });
const raeHe = tokenIn([...W.mails].reverse().find((m) => /home-evaluation\/confirm/.test(m.html)), '/home-evaluation/confirm?token');
const raeTap = await call('/api/home-evaluation/confirm', { method: 'POST', body: { token: raeHe }, ip: '203.0.113.130' }); // tapped on her phone (other browser)
ok(!!raeTap.json.setPasswordUrl && !raeTap.cookie, 'HE tap from another browser: setPasswordUrl, no session', raeTap.text.slice(0, 120));
// QA 2026-11-29 (re-sign): asserted. No GET may mint a set-password or session token, in any state.
for (const [label, hdrs, ck] of [['cross-site GET', { 'Sec-Fetch-Site': 'cross-site' }, null], ['same-origin GET', { 'Sec-Fetch-Site': 'same-origin' }, null], ['GET with the old sign-up cookie', {}, rae.cookie]]) {
  const g = await call('/api/home-evaluation/confirm?token=' + raeHe, { ip: '203.0.113.131', headers: hdrs, cookie: ck });
  ok(!(g.json && g.json.setPasswordUrl) && !g.cookie && !/[0-9a-f]{64}/.test(g.text), `while locked, ${label} of the HE link API: no setPasswordUrl, no session, no 64-hex token`, g.status + ' ' + g.text.slice(0, 160));
}
const raeTap2 = await call('/api/home-evaluation/confirm', { method: 'POST', body: { token: raeHe }, ip: '203.0.113.133' });
ok(!raeTap2.cookie, 'while locked, a second POST tap: no session (it may offer set-password again, same-origin only)', raeTap2.text.slice(0, 120));
const raeX = await call('/api/home-evaluation/confirm', { method: 'POST', body: { token: raeHe }, ip: '203.0.113.134', headers: { Origin: 'https://evil.example' } });
ok(raeX.status === 403 && !/setPassword/.test(raeX.text), 'while locked, a cross-site POST tap: 403, no set-password', raeX.status + ' ' + raeX.text.slice(0, 80));
// before anyone taps: GET never confirms or mints anything
resetWorld();
const ula = await register('ula@nrgtech.ca', { ip: '198.51.100.135', context: 'home_evaluation' });
await call('/api/home-evaluation', { method: 'POST', body: evalBody, cookie: ula.cookie, ip: '198.51.100.135' });
const ulaHe = tokenIn([...W.mails].reverse().find((m) => /home-evaluation\/confirm/.test(m.html)), '/home-evaluation/confirm?token');
for (const ck of [null, ula.cookie]) {
  const g = await call('/api/home-evaluation/confirm?token=' + ulaHe, { cookie: ck, headers: { 'Sec-Fetch-Site': 'cross-site' } });
  ok(g.json && g.json.confirmRequired === true && Object.keys(g.json).length === 1 && !g.cookie && !verifiedRow('ula@nrgtech.ca'), `unconfirmed, GET ${ck ? 'with' : 'without'} the asking cookie: only { confirmRequired:true }, nothing confirmed, no session`, g.text.slice(0, 120));
}
// GET /vow-access/verify?token= and ?set= never mint anything either
const pg1 = await call('/vow-access/verify?token=' + 'a'.repeat(64)); const pg2 = await call('/vow-access/verify?set=' + 'b'.repeat(64));
const minted = (pg1.text + pg2.text).split('a'.repeat(64)).join('').split('b'.repeat(64)).join('').match(/\b[0-9a-f]{64}\b/g);
ok(!pg1.cookie && !pg2.cookie && !minted && !pg1.headers.get('set-cookie') && !pg2.headers.get('set-cookie'), 'GET /vow-access/verify (?token= / ?set=) sets no cookie and contains no minted 64-hex token (the page script only names a setToken variable)', [pg1.status, pg2.status, JSON.stringify(minted)].join('/'));
// lead token misuse
resetWorld();
for (let i = 1; i <= 30; i++) await register(`k${i}@nrgtech.ca`, { ip: '198.51.100.140', context: 'home_evaluation' });
const k31 = await register('k31@nrgtech.ca', { ip: '198.51.100.140', context: 'home_evaluation' });
const lt = k31.json && k31.json.leadToken;
const ltSold = await call('/search/api/results?transactionType=sold', { headers: { 'x-oih-lead-token': lt } });
const ltDash = await call('/api/client/dashboard', { headers: { 'x-oih-lead-token': lt } });
const ltForged = await call('/api/home-evaluation', { method: 'POST', body: evalBody, headers: { 'x-oih-lead-token': 'd'.repeat(64) } });
ok(ltSold.status === 401 && ltDash.status !== 200 && ltForged.status === 401, 'lead token unlocks nothing else (sold search 401, portal refused); a forged lead token: 401', [ltSold.status, ltDash.status, ltForged.status].join('/'));
const nonHe = await register('k32@nrgtech.ca', { ip: '198.51.100.140' });
ok(!(nonHe.json && nonHe.json.leadToken), 'a non-Home-Evaluation sign-up over the cap gets no lead token', nonHe.status + ' ' + nonHe.text.slice(0, 100));
// CSRF on send / change-email
const sig = await register('sig@nrgtech.ca', { ip: '198.51.100.141' });
const xsend = await call('/api/vow/verify/send', { method: 'POST', body: {}, cookie: sig.cookie, headers: { 'Sec-Fetch-Site': 'cross-site' } });
const xchg = await call('/api/vow/change-email', { method: 'POST', body: { newEmail: 'evil@nrgtech.ca' }, cookie: sig.cookie, headers: { Origin: 'https://evil.example' } });
const xheTap = await call('/api/home-evaluation/confirm', { method: 'POST', body: { token: 'x' }, headers: { Origin: 'https://evil.example' } });
ok(xsend.status === 403 && xchg.status === 403 && W.kv.has('vow:user:sig@nrgtech.ca') && xheTap.status === 403, 'cross-site resend / change-email / HE tap: 403, nothing changed', [xsend.status, xchg.status, xheTap.status].join('/'));

// QA 2026-11-29 (final pass): the over-cap lead token under Resend and D1 failures.
console.log('\n== 14. Over-cap Home Evaluation lead under failures ==');
for (const [label, prep] of [['Resend down', () => { W.resendFail = true; }], ['D1 app_state down at the evaluation', () => { W.d1Fail = (sql) => /app_state/.test(sql); }]]) {
  resetWorld();
  for (let i = 1; i <= 30; i++) await register(`m${i}@nrgtech.ca`, { ip: '198.51.100.150', context: 'home_evaluation' });
  const m31 = await register('m31@nrgtech.ca', { ip: '198.51.100.150', context: 'home_evaluation' });
  prep();
  const ev = await call('/api/home-evaluation', { method: 'POST', body: evalBody, ip: '198.51.100.150', headers: { 'x-oih-lead-token': m31.json.leadToken } });
  W.resendFail = false; W.d1Fail = null;
  const lead = inquiries().filter((x) => x.email === 'm31@nrgtech.ca');
  ok(lead.some((x) => x.category === 'home_evaluation' && /12 QA Street/.test(x.message)) && !/790,?000|845,?000/.test(ev.text), `over-cap visitor, ${label}: the full Home Evaluation lead is saved, no estimate`, ev.status + ' ' + JSON.stringify(lead.map((x) => x.category)) + ' ' + ev.text.slice(0, 120));
}
resetWorld();
for (let i = 1; i <= 30; i++) await register(`n${i}@nrgtech.ca`, { ip: '198.51.100.151', context: 'home_evaluation' });
W.d1Fail = (sql) => /app_state/.test(sql);
const n31 = await register('n31@nrgtech.ca', { ip: '198.51.100.151', context: 'home_evaluation' });
W.d1Fail = null;
note(`over-cap sign-up while D1 app_state is down: HTTP ${n31.status}, lead token ${n31.json && n31.json.leadToken ? 'issued' : 'NOT issued'}, contact lead ${inquiries().some((x) => x.email === 'n31@nrgtech.ca') ? 'recorded' : 'NOT recorded'}`);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) console.log('FAILED: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
