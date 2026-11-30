// QA (2026-11-29): independent harness for phase K (NRG Agent tab in the OIH admin). Real fetch handler, D1 = real
// in-memory SQLite, KV = Map, NRG Agent stubbed with switchable modes, and a controllable clock for the 60 s cache and
// the 429 hold. Nothing leaves the machine. Run: node --no-warnings _checks/qa/phase_k_harness.mjs <worker.js>
import fs from 'node:fs'; import vm from 'node:vm'; import { webcrypto, createHash } from 'node:crypto'; import { DatabaseSync } from 'node:sqlite';
const FILE = process.argv[2];
let pass = 0, fail = 0; const fails = [];
const ok = (c, n, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; fails.push(n); console.log('  FAIL  ' + n + (d ? ' :: ' + d : '')); } };
const note = (s) => console.log('  NOTE  ' + s);

// ---------- clock ----------
let NOW = Date.UTC(2026, 10, 29, 18, 0, 0);
const RealDate = Date;
class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }

// ---------- NRG Agent stub ----------
const NRG = { mode: 'live', calls: [], retryAfter: '300', docs: [] };
function doc(id, o = {}) { return Object.assign({ id: String(id), title: 'Doc ' + id, kind: 'cma', createdAt: NOW - (5000 - id) * 60000, contentType: 'application/pdf', bytes: 1000 }, o); }
async function nrgFetch(u) {
  const url = new URL(u); NRG.calls.push(url.pathname + url.search);
  const all = url.searchParams.get('all') === '1';
  if (NRG.mode === '401') return new Response('{"error":"unauthorized"}', { status: 401 });
  if (NRG.mode === '429') return new Response('{"error":"rate"}', { status: 429, headers: { 'retry-after': NRG.retryAfter } });
  if (NRG.mode === '500') return new Response('oops', { status: 500 });
  if (NRG.mode === 'notlive' && all) return new Response('{"ok":false,"error":"Give email or address"}', { status: 400 });
  const before = url.searchParams.get('before');
  let list = NRG.docs.slice();
  if (before) list = list.filter((d) => Number(d.id) < Number(before));
  const page = list.slice(0, 50);
  return new Response(JSON.stringify({ ok: true, documents: page, next_before: list.length > 50 ? page[page.length - 1].id : null }), { headers: { 'content-type': 'application/json' } });
}
const other = [];
async function stubFetch(input, init) {
  const u = String(input && input.url ? input.url : input);
  if (u.startsWith('https://app.nrgtech.ca/')) return nrgFetch(u);
  other.push(u);
  return new Response('<html><body></body></html>');
}

// ---------- D1 / KV ----------
const db = new DatabaseSync(':memory:');
db.exec("CREATE TABLE inquiries (id INTEGER PRIMARY KEY AUTOINCREMENT, category TEXT, name TEXT, email TEXT, phone TEXT, message TEXT, details_json TEXT, status TEXT, folder TEXT, created_at INTEGER, fub_synced INTEGER, fub_sync_error TEXT, mailchimp_synced INTEGER, mailchimp_sync_error TEXT)");
db.exec("CREATE TABLE subscribers (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT, name TEXT, phone TEXT, source TEXT, created_at INTEGER, mailchimp_sync_error TEXT)");
const D1LOG = { reads: 0, writes: [] };
function d1() {
  const norm = (a) => a.map((x) => (x === undefined ? null : typeof x === 'boolean' ? (x ? 1 : 0) : x));
  return { prepare(sql) { let args = []; const st = { bind(...a) { args = norm(a); return st; },
    async first() { D1LOG.reads++; const r = db.prepare(sql).get(...args); return r ? { ...r } : null; },
    async all() { D1LOG.reads++; return { results: db.prepare(sql).all(...args).map((r) => ({ ...r })) }; },
    async run() { if (!/^\s*(CREATE|ALTER)\b/i.test(sql)) D1LOG.writes.push(sql.slice(0, 60)); const s = db.prepare(sql); if (/RETURNING/i.test(sql)) { const r = s.all(...args); return { results: r, meta: { changes: r.length } }; } const r = s.run(...args); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; } }; return st; },
    async batch(s) { return Promise.all(s.map((x) => x.run())); } };
}
const kv = new Map([['admin:session:ADM', 'narges@ottawaidealhomes.ca'], ['admin:user:narges@ottawaidealhomes.ca', JSON.stringify({ name: 'Narges', email: 'narges@ottawaidealhomes.ca' })],
  ['admin:session:ADM2', 'roozbeh@nrgtech.ca'], ['admin:user:roozbeh@nrgtech.ca', JSON.stringify({ name: 'Roozbeh', email: 'roozbeh@nrgtech.ca' })],
  ['vow:session:VOW', 'client@nrgtech.ca'], ['vow:user:client@nrgtech.ca', JSON.stringify({ name: 'C', email: 'client@nrgtech.ca', passwordSetAt: NOW })]]);
const KVW = [];
const KV = { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { KVW.push(k); kv.set(k, v); }, delete: async (k) => { KVW.push('DEL ' + k); }, list: async () => ({ keys: [] }), getWithMetadata: async (k) => ({ value: kv.get(k) ?? null }) };
const env = () => ({ BLOG_KV: KV, OIH_DB: d1(), NRG_AGENT_LEAD_KEY: 'lead-key-qa' });

// ---------- load worker (fresh module = fresh isolate) ----------
const src = fs.readFileSync(FILE, 'utf8');
function load() {
  const ctx = { console: { log() {}, warn() {}, error() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, fetch: stubFetch, crypto: webcrypto, structuredClone, Date: FakeDate, AbortSignal: undefined,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: { match: async () => undefined, put: async () => {} } } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = { NRGK_ADMIN_JS: typeof NRGK_ADMIN_JS === "undefined" ? null : NRGK_ADMIN_JS };', { filename: FILE }).runInContext(ctx);
  return ctx;
}
let ctx = load();
async function call(path, { method = 'GET', cookie = 'admin_session=ADM', w = ctx } = {}) {
  const h = new Headers(); if (cookie) h.set('Cookie', cookie);
  const res = await w.__wk.fetch(new Request('https://ottawaidealhomes.ca' + path, { method, headers: h }), env(), { waitUntil() {}, passThroughOnException() {} });
  const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch (e) {}
  return { status: res.status, text, json };
}
console.log('build:', FILE, createHash('sha256').update(src).digest('hex'));

// =====================================================================================================
console.log('\n== 1. Signed out / non-admin: 401, zero upstream calls, zero D1 reads, no KV writes ==');
NRG.docs = [doc(5), doc(4)];
for (const [route, method] of [['/api/admin/nrg-agent/documents', 'GET'], ['/api/admin/nrg-agent/documents?before=3', 'GET'], ['/api/admin/nrg-agent/badge', 'GET'], ['/api/admin/nrg-agent/seen', 'POST'], ['/api/admin/nrg-agent-documents/file?id=5', 'GET']]) {
  for (const [who, cookie] of [['signed out', null], ['VOW client session', 'vow_session=VOW'], ['forged admin', 'admin_session=' + 'z'.repeat(60)], ['malformed', 'admin_session=%E0%A4%A']]) {
    const c0 = NRG.calls.length, r0 = D1LOG.reads, w0 = D1LOG.writes.length, k0 = KVW.length;
    const r = await call(route, { method, cookie });
    ok(r.status === 401 && NRG.calls.length === c0 && D1LOG.writes.length === w0 && KVW.length === k0, `${method} ${route}, ${who}: 401, no upstream call, no D1 write, no KV write`, r.status + ' upstream+' + (NRG.calls.length - c0));
    // D1 reads: the admin session lookup reads app_state first (adminKvGet); no inquiry/subscriber/seen reads
  }
}
// wrong methods
for (const [route, method] of [['/api/admin/nrg-agent/seen', 'GET'], ['/api/admin/nrg-agent/documents', 'POST'], ['/api/admin/nrg-agent/badge', 'POST']]) {
  const c0 = NRG.calls.length; const r = await call(route, { method });
  ok(!r.json || !('documents' in r.json || 'count' in r.json || 'lastViewedAt' in r.json), `${method} ${route} (wrong method): no K data (falls through to the site's generic page or 404)`, r.status + ' ' + r.text.slice(0, 40));
  ok(NRG.calls.length === c0, `${method} ${route} (wrong method): no upstream call`, String(NRG.calls.length - c0));
}

// =====================================================================================================
console.log('\n== 2. Live mode, cache sharing, paging, ids ==');
ctx = load(); NRG.calls = []; NRG.mode = 'live';
NRG.docs = Array.from({ length: 120 }, (_, i) => doc(1000 - i));
let r = await call('/api/admin/nrg-agent/documents');
ok(r.status === 200 && r.json.mode === 'all' && r.json.documents.length === 50 && r.json.nextBefore === '951', 'live: first page of 50, newest first, nextBefore cursor', r.json && [r.json.mode, r.json.documents.length, r.json.nextBefore].join('/'));
const b1 = await call('/api/admin/nrg-agent/badge');
ok(b1.status === 200 && NRG.calls.length === 1, 'badge right after the list: answered from the same cached upstream call (1 call total)', NRG.calls.join(' | '));
const p2 = await call('/api/admin/nrg-agent/documents?before=951');
ok(p2.json.documents.length === 50 && p2.json.documents[0].id === '950' && NRG.calls.length === 2, 'Load more: next page by the before cursor (1 more upstream call)', p2.json.documents[0] && p2.json.documents[0].id);
for (const bad of ['../x', '1;2', 'a'.repeat(101), '%00', '1 OR 1=1']) {
  const c0 = NRG.calls.length; const x = await call('/api/admin/nrg-agent/documents?before=' + encodeURIComponent(bad));
  ok(x.status === 400 && NRG.calls.length === c0, `before="${bad.slice(0, 12)}": 400, no upstream call`, x.status);
}
// a hostile upstream id is dropped (cannot steer the file proxy)
ctx = load(); NRG.calls = []; NRG.docs = [doc(7), { ...doc(8), id: '../../leads/documents/99' }, { ...doc(9), id: '9?x=1' }, { ...doc(10), id: '10', parent_id: '../x' }];
r = await call('/api/admin/nrg-agent/documents');
ok(r.json.documents.map((d) => d.id).join(',') === '10,7' && r.json.documents.find((d) => d.id === '10').parentId === null, 'upstream ids with path or query characters are dropped; a bad parent_id is ignored', r.json.documents.map((d) => d.id + ':' + d.parentId).join(','));
// file proxy scoping (B5): only /api/leads/documents/<id>/file with the OIH key; id validated
NRG.calls = [];
for (const bad of ['../../x', '5/../../6', '5%2F..%2F6', '']) { const x = await call('/api/admin/nrg-agent-documents/file?id=' + encodeURIComponent(bad)); ok(x.status === 404 && NRG.calls.length === 0, `file proxy id "${bad}": 404, no upstream call`, x.status); }
await call('/api/admin/nrg-agent-documents/file?id=7');
ok(NRG.calls.length === 1 && NRG.calls[0] === '/api/leads/documents/7/file', 'file proxy: the only upstream path is /api/leads/documents/<id>/file (tenant scoping is NRG Agent\'s, by the OIH lead key)', NRG.calls.join(','));

// =====================================================================================================
console.log('\n== 3. Degrade: not live (400 -> owner path), 401, 429 hold, 500, empty ==');
ctx = load(); NRG.calls = []; NRG.mode = 'notlive'; NRG.docs = [doc(3), doc(2)];
r = await call('/api/admin/nrg-agent/documents');
ok(r.json.mode === 'owner' && r.json.documents.length === 2 && NRG.calls.length === 2 && /email=narges%40ottawaidealhomes.ca/.test(NRG.calls[1]), 'not live: falls back to the owner path (2 upstream calls), mode owner', NRG.calls.join(' | '));
const pOwner = await call('/api/admin/nrg-agent/documents?before=2');
ok(pOwner.json.mode === 'owner' && pOwner.json.documents.length === 0 && NRG.calls.length === 2 + 1, 'owner mode Load more: empty page (the all=1 probe for that cursor is the only call)', NRG.calls.length);
ctx = load(); NRG.calls = []; NRG.mode = '401';
r = await call('/api/admin/nrg-agent/documents');
ok(r.json.mode === 'error' && r.json.reason === 'unauthorized' && r.json.ok === false, '401 upstream: mode error, reason unauthorized', r.text.slice(0, 100));
for (let i = 0; i < 20; i++) { await call('/api/admin/nrg-agent/documents'); await call('/api/admin/nrg-agent/badge'); }
ok(NRG.calls.length === 1, '401: 40 more list/badge requests within the minute cause no further upstream calls', NRG.calls.length);
NOW += 61000; await call('/api/admin/nrg-agent/badge');
ok(NRG.calls.length === 2, '401: after 60 s one more probe, not a loop', NRG.calls.length);
ctx = load(); NRG.calls = []; NRG.mode = '429'; NRG.retryAfter = '300';
r = await call('/api/admin/nrg-agent/documents');
ok(r.json.reason === 'busy', '429: reason busy', r.text.slice(0, 80));
for (let t = 0; t < 290; t += 10) { NOW += 10000; await call('/api/admin/nrg-agent/documents'); await call('/api/admin/nrg-agent/badge'); }
ok(NRG.calls.length === 1, '429 retry-after 300: ~58 list/badge requests over 290 s cause no further upstream call', NRG.calls.length);
NOW += 20000; await call('/api/admin/nrg-agent/badge');
ok(NRG.calls.length === 2, '429: one call again after retry-after', NRG.calls.length);
NRG.retryAfter = '99999'; ctx = load(); NRG.calls = [];
await call('/api/admin/nrg-agent/badge'); NOW += 590000; await call('/api/admin/nrg-agent/badge'); NOW += 20000; await call('/api/admin/nrg-agent/badge');
ok(NRG.calls.length === 2, '429 with a huge retry-after is held at most 600 s', NRG.calls.length);
NRG.retryAfter = 'abc'; ctx = load(); NRG.calls = [];
await call('/api/admin/nrg-agent/badge'); NOW += 500000; await call('/api/admin/nrg-agent/badge');
ok(NRG.calls.length === 1, '429 with a junk retry-after is held 600 s', NRG.calls.length);
ctx = load(); NRG.calls = []; NRG.mode = '500';
r = await call('/api/admin/nrg-agent/documents');
ok(r.json.mode === 'error' && r.json.reason === 'unavailable', '500 upstream: error unavailable (retry offered in the UI)', r.text.slice(0, 80));
ctx = load(); NRG.calls = []; NRG.mode = 'live'; NRG.docs = [];
r = await call('/api/admin/nrg-agent/documents');
ok(r.json.mode === 'all' && r.json.documents.length === 0 && r.json.ok === true, 'empty: mode all, no documents', r.text.slice(0, 80));
const noKey = await ctx.__wk.fetch(new Request('https://ottawaidealhomes.ca/api/admin/nrg-agent/documents', { headers: { Cookie: 'admin_session=ADM' } }), { BLOG_KV: KV, OIH_DB: d1() }, { waitUntil() {} });
const nk = await noKey.json();
ok(nk.reason === 'not_configured' && NRG.calls.length === 1, 'no lead key: not_configured, no upstream call', JSON.stringify(nk).slice(0, 80));

// =====================================================================================================
console.log('\n== 4. Rate: a busy admin on two devices for 10 minutes ==');
function simulate({ freshIsolatePerRequest, mode }) {
  return (async () => {
    NRG.mode = mode; NRG.docs = [doc(5), doc(4)]; NRG.calls = []; let w = load();
    const start = NOW;
    // Device A: tab reopened every 61 s (client reloads only when its copy is > 60 s old); badge every 10 min; a wake
    // refresh every 5 min. Device B: the same, offset by 30 s.
    const events = [];
    for (const off of [0, 30000]) {
      for (let t = off; t < 600000; t += 61000) events.push([t, '/api/admin/nrg-agent/documents', 'GET'], [t + 1, '/api/admin/nrg-agent/seen', 'POST']);
      events.push([off + 2500, '/api/admin/nrg-agent/badge', 'GET'], [off + 300000, '/api/admin/nrg-agent/badge', 'GET'], [off + 599000, '/api/admin/nrg-agent/badge', 'GET']);
    }
    events.sort((a, b) => a[0] - b[0]);
    for (const [t, p, m] of events) { NOW = start + t; if (freshIsolatePerRequest) w = load(); await call(p, { method: m, w }); }
    NOW = start + 600000;
    return NRG.calls.length;
  })();
}
const shared = await simulate({ freshIsolatePerRequest: false, mode: 'live' });
const sharedNL = await simulate({ freshIsolatePerRequest: false, mode: 'notlive' });
const worst = await simulate({ freshIsolatePerRequest: true, mode: 'live' });
const worstNL = await simulate({ freshIsolatePerRequest: true, mode: 'notlive' });
note(`upstream list calls in 10 min, two devices, tab reopened every 61 s + badges: one isolate live ${shared}, not-live ${sharedNL}; worst case (new isolate for every request, no cache at all) live ${worst}, not-live ${worstNL}. NRG Agent limit: 60 per 10 min.`);
ok(shared <= 30 && sharedNL <= 30, 'typical (shared isolate): at most half the 60/10 min budget, live and not-live', `${shared}/${sharedNL}`);
ok(worst < 60, 'worst case (no cache) live: under 60', String(worst));

// =====================================================================================================
console.log('\n== 5. Matching: read-only, email first, then exact address key (unit-aware) ==');
ctx = load(); NRG.mode = 'live'; NRG.calls = []; D1LOG.writes = [];
const ins = (o) => db.prepare('INSERT INTO inquiries (category, name, email, message, details_json, status, folder, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(o.category || 'home_evaluation', o.name || 'N', o.email || null, 'm', JSON.stringify(o.details || {}), o.status || 'new', o.folder || null, o.created_at || NOW - 86400000).lastInsertRowid;
const iJane = ins({ email: 'Jane.Doe@nrgtech.ca', name: 'Jane', details: { address: '12 Maple Street, Ottawa, ON' } });
const iJaneTest = ins({ email: 'jane.doe@nrgtech.ca', name: 'Jane test', folder: 'test', created_at: NOW - 1000 });
db.prepare("INSERT INTO subscribers (email, name, phone) VALUES ('sub@nrgtech.ca', 'Sub Scriber', '613')").run();
const iUnit504 = ins({ email: 'u504@nrgtech.ca', details: { address: '88 Richmond Road #504, Ottawa' } });
const iNoUnit = ins({ email: 'bld@nrgtech.ca', details: { address: '88 Richmond Road, Ottawa' } });
const iManotick = ins({ email: 'manotick@nrgtech.ca', name: 'Manotick owner', details: { address: '1150 Main Street, Manotick, ON' } });
const iRd = ins({ email: 'rd@nrgtech.ca', details: { address: '45 Baseline Rd, Ottawa' } });
const iOldEast = ins({ email: 'oe@nrgtech.ca', name: 'Old Ottawa East owner', details: { address: '200 Main Street, Ottawa' } });
NRG.docs = [
  doc(101, { clientEmail: 'JANE.DOE@NRGTECH.CA', address: '1 Elsewhere Ave' }),             // email (case) -> Jane (not the test-folder one)
  doc(102, { clientEmail: 'sub@nrgtech.ca' }),                                               // subscriber contact
  doc(103, { address: '88 Richmond Road #1203, Ottawa' }),                                  // unit 1203: must NOT link to #504 nor to the no-unit row
  doc(104, { address: '88 Richmond Road, Ottawa' }),                                        // no unit: links to the no-unit row
  doc(105, { address: '1150 Main Street, Ottawa, ON' }),                                    // same number+street, different city (Ottawa vs Manotick)
  doc(106, { address: '45 Baseline Road, Ottawa' }),                                        // Rd vs Road
  doc(107, { address: '12, Maple Street' }),                                                // B5 comma join -> Jane by address
  doc(108, { clientEmail: 'nobody@nrgtech.ca', address: '999 Nowhere Cres' }),              // no match
  doc(109, { address: '200 Main Street, Kemptville, ON' }),                                 // cross-city the other way
  doc(110, { clientEmail: 'not-an-email', address: '' }),
];
r = await call('/api/admin/nrg-agent/documents');
const M = Object.fromEntries(r.json.documents.map((d) => [d.id, d.match]));
ok(M['101'] && M['101'].type === 'inquiry' && M['101'].by === 'email' && M['101'].id === Number(iJane), 'email match is case-insensitive and prefers the non-test inquiry', JSON.stringify(M['101']));
ok(M['102'] && M['102'].type === 'contact' && M['102'].email === 'sub@nrgtech.ca', 'email with no inquiry: subscriber contact', JSON.stringify(M['102']));
ok(!M['103'], 'CMA for unit #1203 does not link to unit #504 or to the building row', JSON.stringify(M['103']));
ok(M['104'] && M['104'].id === Number(iNoUnit), 'no-unit CMA links to the no-unit inquiry only', JSON.stringify(M['104']));
ok(!M['106'], '"Rd" vs "Road": no link (false negative, safe side)', JSON.stringify(M['106']));
ok(M['107'] && M['107'].id === Number(iJane) && M['107'].by === 'address', '"12, Maple Street" (comma form) links by address', JSON.stringify(M['107']));
ok(!M['108'] && !M['110'], 'no match: null (no guess)', JSON.stringify([M['108'], M['110']]));
// 2026-11-29 (Tech, finding 1 fixed): an address link now needs the towns / postal codes to agree when both sides name
// one (nrgkPlacesAgree in the patch). Was a NOTE (both pairs linked); now both must give no link.
ok(!M['105'], 'cross-city: CMA "1150 Main Street, Ottawa" does not link to the "1150 Main Street, Manotick" inquiry', JSON.stringify(M['105']));
ok(!M['109'], 'cross-city: CMA "200 Main Street, Kemptville" does not link to the "200 Main Street, Ottawa" inquiry', JSON.stringify(M['109']));
ok(D1LOG.writes.filter((w) => !/app_state/.test(w)).length === 0 && KVW.length === 0, 'matching is read-only: no D1 writes outside app_state, no KV writes', JSON.stringify(D1LOG.writes));
ok(r.json.inquiries && Object.keys(r.json.inquiries).every((k) => [iJane, iNoUnit].map(String).includes(k) || r.json.documents.some((d) => d.match && String(d.match.id) === k)), 'the answer carries only the matched inquiry rows', Object.keys(r.json.inquiries || {}).join(','));

// =====================================================================================================
db.exec("DELETE FROM app_state WHERE key LIKE 'nrg_agent_tab:seen:%'");
console.log('\n== 6. Seen / badge: one D1 app_state write per open, per admin; badge counts new since last open ==');
ctx = load(); D1LOG.writes = []; NRG.calls = []; NRG.docs = [doc(1, { createdAt: NOW - 3600000 }), doc(2, { createdAt: NOW - 10 * 86400000 })];
let bg = await call('/api/admin/nrg-agent/badge');
ok(bg.json.count === 1, 'first visit: new = last 7 days (1)', JSON.stringify(bg.json));
await call('/api/admin/nrg-agent/seen', { method: 'POST' });
ok(D1LOG.writes.length >= 1 && D1LOG.writes.every((w) => /app_state/.test(w)) && KVW.length === 0, 'seen: D1 app_state write only, no KV', JSON.stringify(D1LOG.writes));
bg = await call('/api/admin/nrg-agent/badge');
ok(bg.json.count === 0, 'after opening: badge 0', JSON.stringify(bg.json));
const bg2 = await call('/api/admin/nrg-agent/badge', { cookie: 'admin_session=ADM2' });
ok(bg2.json.count === 1, 'another admin keeps their own last-viewed time', JSON.stringify(bg2.json));
NOW += 120000; NRG.docs.unshift(doc(0, { createdAt: NOW - 1000 })); ctx = load();
bg = await call('/api/admin/nrg-agent/badge');
ok(bg.json.count === 1, 'a document made after the last open counts as new', JSON.stringify(bg.json));

// =====================================================================================================
console.log('\n== 7. Client script hygiene ==');
const js = ctx.__T.NRGK_ADMIN_JS || '';
ok(js.length > 0 && !/[`\\]/.test(js) && !js.includes('${'), 'NRGK_ADMIN_JS: no backtick, backslash or dollar-brace', '');
const raw = ['nrgDocEsc(d.title)', 'nrgDocEsc(d.address)', "nrgDocEsc(m.name ? m.name + ' (' + m.email + ')' : m.email)", "nrgDocEsc(parts.filter(Boolean).join(' · '))", "nrgDocEsc(nrgkFileUrl(d, false))", "data-nrgk-contact=\"' + nrgDocEsc(m.email)", "data-nrgk-inquiry=\"' + nrgDocEsc(m.id)"];
ok(raw.every((s) => js.includes(s)), 'every upstream field and every attribute in the cards goes through nrgDocEsc', raw.filter((s) => !js.includes(s)).join(' | '));
ok(other.filter((u) => !/ottawaidealhomes|wordpress|wp\.com/.test(u)).length === 0, 'no un-stubbed outbound calls', other.slice(0, 3).join(','));

// =====================================================================================================
// QA 2026-11-29 (re-sign of finding 1): my own place pairs, end to end through the tab route.
console.log('\n== 8. Address + place pairs (QA re-sign) ==');
ctx = load(); NRG.mode = 'live'; NRG.calls = [];
db.exec('DELETE FROM inquiries'); db.exec('DELETE FROM subscribers');
const PAIRS = [
  // [label, CMA address, inquiry address, expect link?]
  ['Google long form vs short form, same postal', '251, Tofino Private, Kanata, Ottawa, Ontario, K2M 0B1, Canada', '251 Tofino Private, Ottawa, ON K2M 0B1', true],
  ['Orléans (accent) vs Ottawa', "1234 Jeanne d'Arc Blvd, Orléans, ON", "1234 Jeanne d'Arc Blvd, Ottawa", true],
  ['Orléans (accent) vs Orleans (no accent)', '2000 Tenth Line Rd, Orléans', '2000 Tenth Line Rd, Orleans, Ontario', true],
  ['urban community vs another urban community (Kanata vs Stittsville)', '300 Terry Fox Dr, Kanata', '300 Terry Fox Dr, Stittsville', true],
  ['village, same full rural postal', '5500 Manotick Main St, Manotick, ON K4M 1A1', '5500 Manotick Main St, Manotick', true],
  ['CMA without a town (street only)', '77 Bank St', '77 Bank St, Ottawa, ON K1P 5N2', true],
  ['rural FSA only on one side, same village', '10 Church St, Carp, ON K0A', '10 Church St, Carp', true],
  ['urban, different FSA', '100 Elm St, Ottawa, ON K1S 1A1', '100 Elm St, Ottawa, ON K2P 1A1', false],
  ['rural K0A, different full codes (Richmond vs Kars)', '10 Mill St, Richmond, ON K0A 2Z0', '10 Mill St, Kars, ON K0A 2E0', false],
  ['rural K0A, one side FSA only, villages differ', '20 Mill St, Carp, K0A', '20 Mill St, Kinburn', false],
  ['village vs Ottawa', '5 Mill Ln, Manotick', '5 Mill Ln, Ottawa', false],
  ['two unknown towns', '7 King St, Smiths Falls', '7 King St, Perth', false],
  ['Google long form, Kemptville vs Ottawa', '200, Main Street, Kemptville, North Grenville, Ontario, K0G 1J0, Canada', '200 Main Street, Ottawa, ON K1S 1B9', false],
  ['Gatineau vs Ottawa', '100 Rue Principale, Gatineau, QC J9H 3L5', '100 Rue Principale, Ottawa', false],
  ['village named with Ottawa too (Manotick, Ottawa) vs Ottawa', '9 Bridge St, Manotick, Ottawa, ON', '9 Bridge St, Ottawa, ON', false],
  ['unit written as its own segment, different units', '88 Riverside Dr, Unit 1203, Ottawa', '88 Riverside Dr, Unit 504, Ottawa', false],
  ['unit in the street part, different units', '89 Riverside Dr #1203, Ottawa', '89 Riverside Dr #504, Ottawa', false],
  ['Ottawa dash form (1203-90 vs 504-90), different units', '1203-90 Riverside Dr, Ottawa', '504-90 Riverside Dr, Ottawa', false],
];
NRG.docs = PAIRS.map((p, i) => doc(600 + i, { address: p[1] }));
const ids = PAIRS.map((p, i) => ins({ email: 'pair' + i + '@nrgtech.ca', name: 'Pair ' + i, details: { address: p[2] } }));
r = await call('/api/admin/nrg-agent/documents');
const PM = Object.fromEntries(r.json.documents.map((d) => [d.id, d.match]));
PAIRS.forEach((p, i) => {
  const m = PM[String(600 + i)]; const linked = !!(m && m.id === Number(ids[i]));
  // 2026-11-29 (Tech, unit-segment note fixed): K's nrgkAddressKey now reads a unit from its own comma segment too, so the
  // "unit written as its own segment" pair is asserted like the others (was a NOTE that reported LINKED).
  ok(linked === p[3], `${p[3] ? 'links' : 'no link'}: ${p[0]}`, JSON.stringify(m));
});

// =====================================================================================================
// QA 2026-11-29 (re-sign of the unit-segment fix): my own unit pairs.
console.log('\n== 9. Unit pairs (QA re-sign) ==');
ctx = load(); NRG.mode = 'live'; NRG.calls = [];
db.exec('DELETE FROM inquiries');
const UPAIRS = [
  ['same unit: own segment vs #', '88 Riverside Dr, Unit 1203, Ottawa', '88 Riverside Dr #1203, Ottawa', true],
  ['same unit: dash form vs own segment', '1203-88 Riverside Dr, Ottawa', '88 Riverside Dr, Unit 1203, Ottawa', true],
  ['same unit: Google long form with unit vs segment form', '1203-88 Riverside Dr, Ottawa, ON K1S 1A1, Canada', '88 Riverside Dr, Unit 1203, Ottawa, ON K1S 1A1', true],
  ['PH in street part vs PH segment', '88 Riverside Dr PH3, Ottawa', '88 Riverside Dr, PH 3, Ottawa', true],
  ['PH dash form vs "Unit PH3"', 'PH3-88 Riverside Dr, Ottawa', '88 Riverside Dr, Unit PH3, Ottawa', true],
  ['Apt 4B segment vs #4B', '12 Elm St, Apt 4B, Ottawa', '12 Elm St #4B, Ottawa', true],
  ['4B dash form vs Apt 4B', '4B-12 Elm St, Ottawa', '12 Elm St, Apt 4B, Ottawa', true],
  ['Suite 200 segment vs #200', '500 Bank St, Suite 200, Ottawa', '500 Bank St #200, Ottawa', true],
  ['street name containing "ph" (Phillip St) is not a penthouse', '10 Phillip St, Ottawa', '10 Phillip St, Ottawa', true],
  ['"Eastern Ontario" is generic', '5 Mill St, Carp, Eastern Ontario', '5 Mill St, Carp, ON', true],
  ['PH 3 vs Unit 3', '88 Riverside Dr, PH 3, Ottawa', '88 Riverside Dr, Unit 3, Ottawa', false],
  ['Apt 4B vs Apt 4A', '12 Elm St, Apt 4B, Ottawa', '12 Elm St, Apt 4A, Ottawa', false],
  ['unit on one side only', '88 Riverside Dr, Unit 1203, Ottawa', '88 Riverside Dr, Ottawa', false],
  ['unreadable unit (Unit A) on both sides', '91 Riverside Dr, Unit A, Ottawa', '91 Riverside Dr, Unit A, Ottawa', false],
  ['two different units named', '92 Riverside Dr #504, Unit 1203, Ottawa', '92 Riverside Dr #504, Ottawa', false],
  ['"88-90 Riverside Dr" vs "90 Riverside Dr" (read as unit 88 at 90: missed link, never wrong)', '88-90 Riverside Dr, Ottawa', '90 Riverside Dr, Ottawa', false],
  ['Google long form, same unit, different town (Manotick vs Ottawa)', '1203-88 Main St, Manotick, ON K4M 1A1, Canada', '88 Main St, Unit 1203, Ottawa, ON K1S 1B9', false],
];
// Each pair alone (its own inquiry table and a fresh module, so the 60 s cache and other pairs cannot interfere).
for (const [i, p] of UPAIRS.entries()) {
  db.exec('DELETE FROM inquiries'); ctx = load();
  NRG.docs = [doc(700 + i, { address: p[1] })];
  const iid = ins({ email: 'unit' + i + '@nrgtech.ca', name: 'Unit ' + i, details: { address: p[2] } });
  const rr = await call('/api/admin/nrg-agent/documents');
  const m = rr.json.documents[0] && rr.json.documents[0].match;
  const linked = !!(m && m.id === Number(iid));
  ok(linked === p[3], `${p[3] ? 'links' : 'no link'}: ${p[0]}`, JSON.stringify(m));
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) console.log('FAILED: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
