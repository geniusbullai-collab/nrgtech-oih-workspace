// QA harness (independent of Tech's smoke) for the VOW listing gate, 2026-11-29.
// Loads a built worker through its real `export default { fetch }` with mocked SimplyRETS, KV and D1, then calls
// /search/api/listing and /search/api/listing-photos as several visitors. Offline only: every fetch is stubbed and
// any un-stubbed outbound host is recorded and fails the run.
// Run: node _checks/qa/vow_gate_harness.mjs <gated worker> [<unpatched worker for the no-regression compare>]
import fs from 'node:fs';
import vm from 'node:vm';
import { webcrypto, createHash } from 'node:crypto';

const GATED = process.argv[2];
const BASE = process.argv[3] || null;
if (!GATED) { console.log('usage: node vow_gate_harness.mjs <gated worker.js> [<unpatched worker.js>]'); process.exit(64); }

let pass = 0, fail = 0;
const fails = [];
function ok(cond, name, detail) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; fails.push(name); console.log('  FAIL  ' + name + (detail ? ' :: ' + detail : '')); }
}

const DAY = 86400000;
const NOW = Date.now();
// ---- SimplyRETS fixtures (raw feed shape, as simplifyListingFields reads it) ----
function rec(mlsId, o = {}) {
  return {
    mlsId, listingId: o.listingId || ('X' + (14000000 + mlsId)), listPrice: o.listPrice ?? 799000, originalListPrice: o.originalListPrice ?? 829000,
    address: { full: mlsId + ' Test Street', city: 'Ottawa', postalCode: 'K1A 0A1', unit: null },
    geo: { lat: 45.4, lng: -75.7 }, property: { bedrooms: 3, bathsFull: 2, bathsHalf: 1, type: o.type || 'RES', area: null, style: 'Two Storey', subTypeText: 'Detached' },
    photos: ['https://photos.example/' + mlsId + '/1.jpg', 'https://photos.example/' + mlsId + '/2.jpg'],
    mls: { status: o.status, statusText: o.statusText, daysOnMarket: o.dom ?? null, area: '7302 - Meadowlands/Crestview' },
    sales: o.sales || null, agent: o.agent === undefined ? { id: 'AGENT-OTHER', firstName: 'Other', lastName: 'Agent' } : o.agent,
    office: { name: 'Other Brokerage' }, remarks: 'Remarks', listDate: null, tax: { taxAnnualAmount: 5000, taxYear: 2026 },
  };
}
const SOLD = { closePrice: 822000, closeDate: '2027-03-01T00:00:00Z', contractDate: '2026-11-02T00:00:00Z' };
const FEED = {
  100: rec(100, { status: 'Active', statusText: 'New' }),
  101: rec(101, { status: 'ActiveUnderContract', statusText: 'Active' }),
  200: rec(200, { status: 'Closed', statusText: 'Sold', sales: SOLD, dom: 21 }),
  201: rec(201, { status: 'Closed', statusText: 'Sold', sales: SOLD, agent: null }),               // no listing agent at all
  202: rec(202, { status: 'Closed', statusText: 'Sold', sales: SOLD, agent: { id: '' } }),         // empty listing agent
  210: rec(210, { status: 'closed', statusText: 'SOLD', sales: SOLD }),                             // casing variants
  211: rec(211, { status: undefined, statusText: undefined, sales: SOLD }),                         // status missing, sale data present
  212: rec(212, { status: 'Sold', statusText: 'Sold Conditional', sales: { closePrice: null, closeDate: null, contractDate: '2026-11-20T00:00:00Z' } }),
  213: rec(213, { status: 'Pending', statusText: 'Sold Conditional', sales: { closePrice: null, closeDate: null, contractDate: '2026-11-20T00:00:00Z' } }),
  214: rec(214, { status: 'Closed', statusText: 'Sold', sales: { closePrice: 0, closeDate: null, contractDate: null } }), // Closed, price withheld
  300: rec(300, { status: 'Closed', statusText: 'Leased', type: 'RNT', listPrice: 2600, originalListPrice: 2600, sales: { closePrice: 2500, closeDate: '2026-10-01T00:00:00Z', contractDate: '2026-09-20T00:00:00Z' } }),
  // Exemption fixtures
  247860996: rec(247860996, { listingId: 'X13858066', status: 'Closed', statusText: 'Leased', type: 'RNT', sales: { closePrice: 3100, closeDate: '2026-10-15T00:00:00Z', contractDate: '2026-10-01T00:00:00Z' } }), // MY_LISTINGS (251 Tofino)
  800: rec(800, { listingId: 'X20000800', status: 'Closed', statusText: 'Sold', sales: SOLD }),    // D1 row by mls_id '800'
  801: rec(801, { listingId: 'x20000801', status: 'Closed', statusText: 'Sold', sales: SOLD }),    // D1 row by mls 'X20000801' (case differs)
  802: rec(802, { listingId: 'X2000080', status: 'Closed', statusText: 'Sold', sales: SOLD }),     // prefix of the D1 row 'X20000801': must stay gated
  803: rec(803, { listingId: 'X20000801A', status: 'Closed', statusText: 'Sold', sales: SOLD }),   // D1 row is a prefix of this one: must stay gated
  804: rec(804, { listingId: ' X20000801', status: 'Closed', statusText: 'Sold', sales: SOLD }),   // whitespace trick: must stay gated
  805: rec(805, { listingId: null, status: 'Closed', statusText: 'Sold', sales: SOLD }),            // no MLS number at all
  900: rec(900, { status: 'Closed', statusText: 'Sold', sales: SOLD, agent: { id: 'NARGES-TEST-ID' } }),
};
const D1_SOLD_ROWS = [{ id: 1, mls: 'X20000801', mls_id: '800' }, { id: 2, mls: '', mls_id: '' }, { id: 3, mls: null, mls_id: null }];

const outbound = [];
const wpHome = '<html><head><title>t</title></head><body><header></header><main></main><footer></footer></body></html>';
async function stubFetch(input, init) {
  const u = String(input && input.url ? input.url : input);
  const m = u.match(/^https:\/\/api\.simplyrets\.com\/properties\/([^?]+)/);
  if (m) {
    const id = decodeURIComponent(m[1]);
    if (id === '502') throw new Error('network down');
    if (id === '503') return new Response('{"error":"rate"}', { status: 503 });
    if (id === '504') return new Response('<html>gateway</html>', { status: 200, headers: { 'content-type': 'text/html' } });
    const r = FEED[id];
    if (!r) return new Response('{"message":"No property found"}', { status: 404 });
    return new Response(JSON.stringify(r), { headers: { 'content-type': 'application/json' } });
  }
  if (/ottawaidealhomes\.ca|wordpress|wp\.com/.test(u)) return new Response(wpHome, { headers: { 'content-type': 'text/html' } });
  outbound.push(u);
  return new Response('{}', { status: 599 });
}

function makeEnv({ d1Throws = false } = {}) {
  const kv = new Map([
    ['vow:session:FRESH', 'fresh@nrgtech.ca'], ['vow:user:fresh@nrgtech.ca', JSON.stringify({ name: 'F', email: 'fresh@nrgtech.ca', passwordSetAt: NOW - 10 * DAY })],
    ['vow:session:STALE', 'stale@nrgtech.ca'], ['vow:user:stale@nrgtech.ca', JSON.stringify({ name: 'S', email: 'stale@nrgtech.ca', passwordSetAt: NOW - 100 * DAY })],
    ['vow:session:NOPWD', 'nopwd@nrgtech.ca'], ['vow:user:nopwd@nrgtech.ca', JSON.stringify({ name: 'N', email: 'nopwd@nrgtech.ca' })],
    ['vow:session:ORPHAN', 'gone@nrgtech.ca'],
    ['admin:session:ADMIN', 'admin@nrgtech.ca'], ['admin:user:admin@nrgtech.ca', JSON.stringify({ name: 'A', email: 'admin@nrgtech.ca' })],
    ['admin:session:ADMINORPHAN', 'nouser@nrgtech.ca'],
  ]);
  const kvWrites = [];
  const KV = {
    get: async (k, t) => { const v = kv.has(k) ? kv.get(k) : null; return t === 'json' && v ? JSON.parse(v) : v; },
    getWithMetadata: async (k) => ({ value: kv.get(k) ?? null, metadata: null }),
    put: async (k, v) => { kvWrites.push(k); kv.set(k, v); }, delete: async (k) => { kvWrites.push('DEL ' + k); kv.delete(k); }, list: async () => ({ keys: [], list_complete: true }),
  };
  const d1Queries = [];
  const DB = {
    prepare(sql) {
      const st = { args: [], bind(...a) { st.args = a; return st; },
        async first() {
          // 2026-11-29 (Tech, for VOW hygiene; QA to review): the harness's VOW accounts have confirmed their email (D1
          // app_state vow:verified:<email>), so they still exercise the sold-data rules; hygiene's own checks cover unconfirmed ones.
          if (/FROM app_state WHERE key/.test(sql) && /^vow:verified:/.test(String(st.args[0]))) return { value: '{"at":1,"via":"link"}', expires_at: null };
          d1Queries.push(sql);
          if (/agent_sold_listings/.test(sql)) {
            if (d1Throws) throw new Error('D1_ERROR: no such table');
            const [mlsId, mlsNo] = st.args;
            // Emulates: (mls_id = ? AND mls_id <> '') OR (upper(mls) = ? AND mls <> '')
            const row = D1_SOLD_ROWS.find((r) => (r.mls_id != null && r.mls_id === mlsId && r.mls_id !== '') || (r.mls != null && r.mls.toUpperCase() === mlsNo && r.mls !== ''));
            return row ? { id: row.id } : null;
          }
          return null;
        },
        async all() { d1Queries.push(sql); return { results: [] }; }, async run() { d1Queries.push(sql); return { success: true }; } };
      return st;
    },
    batch: async () => [],
  };
  return { env: { BLOG_KV: KV, OIH_DB: DB, SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's' }, kvWrites, d1Queries };
}

function load(file, transform) {
  let src = fs.readFileSync(file, 'utf8');
  if (transform) src = transform(src);
  const body = src.replace('export default {', 'globalThis.__wk = {');
  if (body === src) throw new Error('export default not found in ' + file);
  const ctx = { console: { log() {}, warn() {}, error() {}, info() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, fetch: stubFetch, crypto: webcrypto,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval,
    caches: { default: { match: async () => undefined, put: async () => {}, delete: async () => false } }, structuredClone };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(body, { filename: file }).runInContext(ctx);
  return ctx.__wk;
}

async function call(wk, path, { cookie, headers = {}, d1Throws = false } = {}) {
  const h = new Headers(headers);
  if (cookie) h.set('Cookie', cookie);
  const req = new Request('https://ottawaidealhomes.ca' + path, { headers: h });
  const E = makeEnv({ d1Throws });
  const waits = [];
  const res = await wk.fetch(req, E.env, { waitUntil: (p) => waits.push(p), passThroughOnException() {} });
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch (e) { /* not JSON */ }
  return { status: res.status, headers: res.headers, text, json, kvWrites: E.kvWrites, d1: E.d1Queries, location: res.headers.get('location') };
}
const SOLD_KEYS = ['closePrice', 'closeDate', 'contractDate'];
const leaks = (r) => SOLD_KEYS.filter((k) => r.text.includes('"' + k + '"') && !/"\s*:\s*null/.test(r.text.split('"' + k + '"')[1].slice(0, 8)));
const hasValue = (r, v) => r.text.includes(String(v));
const privateHdr = (r) => r.headers.get('cache-control') === 'private, no-store' && /cookie/i.test(r.headers.get('vary') || '');
const brief = (r) => r.status + ' ' + r.text.slice(0, 160).replace(/\s+/g, ' ');

const VISITORS = {
  'signed out': {},
  'fresh VOW': { cookie: 'vow_session=FRESH' },
  'stale VOW (100 d)': { cookie: 'vow_session=STALE' },
  'VOW, no passwordSetAt': { cookie: 'vow_session=NOPWD' },
  'VOW session, user record gone': { cookie: 'vow_session=ORPHAN' },
  admin: { cookie: 'admin_session=ADMIN' },
  'admin session, user record gone': { cookie: 'admin_session=ADMINORPHAN' },
  'forged admin_session': { cookie: 'admin_session=' + 'a'.repeat(72) },
  'forged vow_session': { cookie: 'vow_session=FRESHX' },
  'empty admin_session': { cookie: 'admin_session=' },
  'cookie name prefix trick': { cookie: 'xadmin_session=ADMIN; myvow_session=FRESH' },
  'garbage cookie header': { cookie: ';;;=;admin_session;vow_session' },
  'malformed %-escape cookie': { cookie: 'admin_session=%E0%A4%A' },
};

(async () => {
  console.log('gated build :', GATED, createHash('sha256').update(fs.readFileSync(GATED)).digest('hex'));
  if (BASE) console.log('baseline    :', BASE, createHash('sha256').update(fs.readFileSync(BASE)).digest('hex'));
  const wk = load(GATED);

  console.log('\n== 1. Closed record 200 (status Closed, Sold) across visitors: /search/api/listing ==');
  const expect = { 'signed out': 401, 'fresh VOW': 200, 'stale VOW (100 d)': 401, 'VOW, no passwordSetAt': 401, 'VOW session, user record gone': 401, admin: 200,
    'admin session, user record gone': 401, 'forged admin_session': 401, 'forged vow_session': 401, 'empty admin_session': 401, 'cookie name prefix trick': 401, 'garbage cookie header': 401, 'malformed %-escape cookie': 401 };
  for (const [who, opt] of Object.entries(VISITORS)) {
    const r = await call(wk, '/search/api/listing?mlsId=200', opt);
    ok(r.status === expect[who], `listing 200 / ${who}: status ${expect[who]}`, brief(r));
    if (expect[who] === 200) {
      ok(r.json && r.json.listing && r.json.listing.closePrice === 822000, `listing 200 / ${who}: closePrice present`, brief(r));
    } else {
      ok(!hasValue(r, 822000) && !hasValue(r, '2027-03-01') && !hasValue(r, '2026-11-02') && !hasValue(r, 799000) && !hasValue(r, '200 Test Street'), `listing 200 / ${who}: no sold price, dates, list price or address in body`, brief(r));
      const want = who.startsWith('stale') || who.startsWith('VOW, no') ? 'password_refresh_required' : 'sign_in_required';
      ok(r.json && r.json.error === want, `listing 200 / ${who}: error=${want}`, brief(r));
      if (r.json && r.json.error) {
        ok(r.json.returnTo === '/search?mlsId=200', `listing 200 / ${who}: returnTo /search?mlsId=200`, String(r.json.returnTo));
        const su = want === 'sign_in_required' ? '/vow-access?tab=signin&redirect=%2Fsearch%3FmlsId%3D200' : '/vow-access?expired=1&redirect=%2Fsearch%3FmlsId%3D200';
        ok(r.json.signInUrl === su, `listing 200 / ${who}: signInUrl ${su}`, String(r.json.signInUrl));
      }
    }
    ok(privateHdr(r), `listing 200 / ${who}: cache-control private, no-store + vary Cookie`, r.headers.get('cache-control') + ' | ' + r.headers.get('vary'));
    ok(r.kvWrites.length === 0, `listing 200 / ${who}: no KV writes`, r.kvWrites.join(','));
  }

  console.log('\n== 2. Photos for the Closed record ==');
  for (const [who, opt] of Object.entries(VISITORS)) {
    const r = await call(wk, '/search/api/listing-photos?mlsId=200', opt);
    const allowed = expect[who] === 200;
    ok(allowed ? (r.status === 200 && r.json.photos.length === 2) : (r.status === 401 && r.json && Array.isArray(r.json.photos) && r.json.photos.length === 0 && !hasValue(r, 'photos.example')), `photos 200 / ${who}: ${allowed ? '200 with photos' : '401, photos []'}`, brief(r));
    if (!allowed) ok(privateHdr(r), `photos 200 / ${who}: private, no-store + vary Cookie`, r.headers.get('cache-control') + ' | ' + r.headers.get('vary'));
  }

  console.log('\n== 3. Status spelling / sale-data variants, signed out ==');
  const variants = [[210, 'status "closed", statusText "SOLD"'], [211, 'status missing, sale data present'], [212, 'status "Sold", contractDate only'], [213, 'Pending / Sold Conditional, contractDate only'], [214, 'Closed with closePrice 0, no dates'], [300, 'Leased (RNT)'], [201, 'Closed, no agent object'], [202, 'Closed, agent id ""']];
  for (const [id, label] of variants) {
    const r = await call(wk, '/search/api/listing?mlsId=' + id);
    const p = await call(wk, '/search/api/listing-photos?mlsId=' + id);
    const exposesSale = r.status === 200 && r.json && r.json.listing && (r.json.listing.closePrice || r.json.listing.closeDate || r.json.listing.contractDate);
    ok(!exposesSale, `variant ${id} (${label}): no sale price/date to a signed-out visitor`, brief(r));
    ok(r.status === 401 || !exposesSale, `variant ${id} (${label}): status ${r.status}`, brief(r));
    ok(p.status === 401 || r.status === 200, `variant ${id} (${label}): photos follow the listing rule (listing ${r.status}, photos ${p.status})`, brief(p));
  }

  console.log('\n== 4. Active / errors / ids, signed out ==');
  {
    const a = await call(wk, '/search/api/listing?mlsId=100');
    ok(a.status === 200 && a.json.listing.mlsId === 100 && a.json.listing.price === 799000, 'Active 100: 200 with listing', brief(a));
    ok(a.headers.get('cache-control') === null && a.d1.filter((q) => /agent_sold/.test(q)).length === 0, 'Active 100: no new cache headers, no exemption D1 read', String(a.headers.get('cache-control')) + ' d1=' + a.d1.length);
    const auc = await call(wk, '/search/api/listing?mlsId=101');
    ok(auc.status === 200, 'ActiveUnderContract 101: public 200', brief(auc));
    const ap = await call(wk, '/search/api/listing-photos?mlsId=100');
    ok(ap.status === 200 && ap.json.photos.length === 2, 'Active 100 photos: 200 with photos', brief(ap));
    const nf = await call(wk, '/search/api/listing?mlsId=999999');
    ok(nf.status === 404 && nf.json.error === 'not_found', 'unknown mlsId: 404 not_found', brief(nf));
    const up = await call(wk, '/search/api/listing?mlsId=502');
    ok(up.status === 502 && up.json.error === 'upstream_error', 'network failure: 502 upstream_error', brief(up));
    const u5 = await call(wk, '/search/api/listing?mlsId=503');
    ok(u5.status === 502, 'SimplyRETS 503 answer: 502 upstream_error (expected) [pre-existing code maps every non-OK to 404]', brief(u5));
    const u4 = await call(wk, '/search/api/listing?mlsId=504');
    ok(u4.status === 502 && u4.json, 'SimplyRETS 200 with HTML body: JSON 502', brief(u4));
    for (const bad of ['abc', '12a', '-1', '1e5', '', '%20200', '200%0A', '0x10']) {
      const b = await call(wk, '/search/api/listing?mlsId=' + bad);
      ok(b.status === 400 && b.json && b.json.error === 'bad_request', `bad id "${bad}": 400 bad_request`, brief(b));
    }
    const nfp = await call(wk, '/search/api/listing-photos?mlsId=999999');
    ok(nfp.status !== 200 || nfp.json.photos.length === 0, 'unknown mlsId photos: no photos', brief(nfp));
    const pbad = await call(wk, '/search/api/listing-photos?mlsId=200%3Finclude%3Dx');
    ok(pbad.status !== 200 || pbad.json.photos.length === 0, 'photos with smuggled query in mlsId: no photos', brief(pbad));
    const pbad2 = await call(wk, '/search/api/listing-photos?mlsId=' + encodeURIComponent('200/../200'));
    ok(!(pbad2.status === 200 && pbad2.json.photos.length), 'photos with path trick 200/../200: no photos (encoded, so upstream 404)', brief(pbad2));
  }

  console.log('\n== 5. Exemption: Narges own sales public, others gated ==');
  {
    const own = await call(wk, '/search/api/listing?mlsId=247860996');
    ok(own.status === 200 && own.json.listing.closePrice === 3100, 'MY_LISTINGS Closed (251 Tofino) signed out: 200 with closePrice', brief(own));
    const ownp = await call(wk, '/search/api/listing-photos?mlsId=247860996');
    ok(ownp.status === 200 && ownp.json.photos.length === 2, 'MY_LISTINGS Closed photos signed out: public', brief(ownp));
    const d1id = await call(wk, '/search/api/listing?mlsId=800');
    ok(d1id.status === 200 && d1id.json.listing.closePrice === 822000, 'D1 agent_sold_listings by mls_id: public 200', brief(d1id));
    const d1no = await call(wk, '/search/api/listing?mlsId=801');
    ok(d1no.status === 200, 'D1 agent_sold_listings by MLS number (feed lower-case x...): public 200', brief(d1no));
    for (const [id, label] of [[802, 'prefix of a D1 MLS number'], [803, 'D1 MLS number is a prefix'], [804, 'leading space'], [805, 'no MLS number']]) {
      const g = await call(wk, '/search/api/listing?mlsId=' + id);
      ok(g.status === 401 && !hasValue(g, 822000), `${id} (${label}): stays gated 401`, brief(g));
      const gp = await call(wk, '/search/api/listing-photos?mlsId=' + id);
      ok(gp.status === 401, `${id} (${label}) photos: 401`, brief(gp));
    }
    const other = await call(wk, '/search/api/listing?mlsId=200');
    ok(other.status === 401, 'another agent Closed signed out: 401', brief(other));
    // Client-side tricks must not exempt anything
    const tricks = [
      ['/search/api/listing?mlsId=200&mls=X13858066', {}], ['/search/api/listing?mlsId=200&agent=NARGES&own=1&exempt=1', {}],
      ['/search/api/listing?mlsId=200&mlsId=247860996', {}], ['/search/api/listing?mlsId=200', { headers: { 'x-own-listing': '1', referer: 'https://ottawaidealhomes.ca/listings', 'x-forwarded-for': '127.0.0.1', 'cf-connecting-ip': '127.0.0.1' } }],
      ['/search/api/listing?mlsId=200', { cookie: 'oih_guide=1; vow_tab=signin' }],
    ];
    for (const [p, o] of tricks) {
      const t = await call(wk, p, o);
      ok(t.status === 401 && !hasValue(t, 822000), `client trick ${p} ${JSON.stringify(o)}: still 401`, brief(t));
    }
    // D1 failure leaves the record gated
    const d1f = await call(wk, '/search/api/listing?mlsId=800', { d1Throws: true });
    ok(d1f.status === 401 && !hasValue(d1f, 822000), 'D1 throws: D1-listed sale stays gated (401)', brief(d1f));
    const d1fp = await call(wk, '/search/api/listing-photos?mlsId=800', { d1Throws: true });
    ok(d1fp.status === 401, 'D1 throws: photos stay gated (401)', brief(d1fp));
    const d1fa = await call(wk, '/search/api/listing?mlsId=800', { d1Throws: true, cookie: 'vow_session=FRESH' });
    ok(d1fa.status === 200, 'D1 throws + fresh VOW: still 200 for the signed-in visitor', brief(d1fa));
    const d1fm = await call(wk, '/search/api/listing?mlsId=247860996', { d1Throws: true });
    ok(d1fm.status === 200, 'D1 throws: MY_LISTINGS sale still public (no D1 needed)', brief(d1fm));
  }

  console.log('\n== 6. NARGES_AGENT_ID: empty never matches; a set id matches only that agent ==');
  {
    for (const id of [201, 202]) {
      const r = await call(wk, '/search/api/listing?mlsId=' + id);
      ok(r.status === 401, `NARGES_AGENT_ID "" vs record ${id} (${id === 201 ? 'agent missing' : 'agent id ""'}): 401`, brief(r));
    }
    const wkSet = load(GATED, (s) => { const t = s.replace('const NARGES_AGENT_ID = "";', 'const NARGES_AGENT_ID = "NARGES-TEST-ID";'); if (t === s) throw new Error('NARGES_AGENT_ID line not found'); return t; });
    const mine = await call(wkSet, '/search/api/listing?mlsId=900');
    ok(mine.status === 200 && mine.json.listing.closePrice === 822000, 'NARGES_AGENT_ID set: her agent-id sale public', brief(mine));
    for (const id of [200, 201, 202]) {
      const r = await call(wkSet, '/search/api/listing?mlsId=' + id);
      ok(r.status === 401, `NARGES_AGENT_ID set: record ${id} (other / missing / empty agent) 401`, brief(r));
    }
  }

  console.log('\n== 7. Routes around the gate (soft-404 catch-all, trailing slash, vow-access) ==');
  {
    const s = await call(wk, '/search?mlsId=200');
    ok(s.status === 200 && /__openListingByMlsId/.test(s.text) && /lm-sold-gate/.test(s.text), '/search?mlsId=200: 200 search page with the popup gate', s.status + ' ' + s.headers.get('content-type'));
    const ss = await call(wk, '/search/?mlsId=200');
    console.log('        /search/?mlsId=200 ->', ss.status, ss.location || '', (ss.headers.get('content-type') || ''), ss.status === 200 ? ('openByMlsId=' + /__openListingByMlsId/.test(ss.text)) : '');
    ok((ss.status === 200 && /__openListingByMlsId/.test(ss.text)) || (ss.status >= 300 && ss.status < 400 && /\/search\?mlsId=200$/.test(ss.location || '')), '/search/?mlsId=200: search page or redirect that keeps mlsId', ss.status + ' ' + ss.location);
    const sl = await call(wk, '/search/api/listing/?mlsId=200');
    ok(!(sl.status === 200 && hasValue(sl, 822000)), '/search/api/listing/ (trailing slash): no sold data', brief(sl));
    console.log('        /search/api/listing/?mlsId=200 ->', sl.status, sl.location || '');
    const slp = await call(wk, '/search/api/listing-photos/?mlsId=200');
    ok(!(slp.status === 200 && hasValue(slp, 'photos.example')), '/search/api/listing-photos/ (trailing slash): no photos', brief(slp));
    const SLASH = '/SEARCH/API/LISTING?mlsId=200';
    const up = await call(wk, SLASH);
    ok(!(up.status === 200 && hasValue(up, 822000)), 'upper-case path: no sold data', brief(up));
    const va = await call(wk, '/vow-access');
    ok(va.status === 200 && /class="tab-btn active" type="button" data-tab="register"/.test(va.text), '/vow-access: 200, Create account tab active by default', va.status);
    const vs = await call(wk, '/vow-access?tab=signin&redirect=' + encodeURIComponent('/search?mlsId=200'));
    ok(vs.status === 200 && /class="tab-btn active" type="button" data-tab="login"/.test(vs.text), '/vow-access?tab=signin: Sign In tab active', vs.status);
    ok(/vow-listing-context/.test(vs.text), '/vow-access?tab=signin&redirect=/search?mlsId=200: listing context note shown', '');
    const m = vs.text.match(/window\.location\.href = ("[^"]*")/);
    ok(m && JSON.parse(m[1]) === '/search?mlsId=200', 'vow-access redirect target after sign-in is exactly /search?mlsId=200', m && m[1]);
    const cont = vs.text.match(/<a href="([^"]*)">Continue &rarr;<\/a>/);
    ok(cont && cont[1] === '/search?mlsId=200', 'vow-access Continue link is exactly /search?mlsId=200', cont && cont[1]);
    const vsSlash = await call(wk, '/vow-access/?tab=signin');
    console.log('        /vow-access/?tab=signin ->', vsSlash.status, vsSlash.location || '');
    const vx = await call(wk, '/vow-access?tab=signin&redirect=' + encodeURIComponent('//evil.example/x'));
    ok(!/evil\.example/.test(vx.text), 'vow-access with //evil redirect: dropped', '');
    const vbs = await call(wk, '/vow-access?tab=signin&redirect=' + encodeURIComponent('/\\evil.example'));
    ok(!/evil\.example/.test(vbs.text), 'vow-access with /\\evil redirect: dropped', '');
    const vtab = await call(wk, '/vow-access?tab=' + encodeURIComponent('"><script>x</script>'));
    ok(vtab.status === 200 && !vtab.text.includes('"><script>x</script>'), 'vow-access tab param is not reflected', '');
    const nf = await call(wk, '/this-page-does-not-exist-qa');
    console.log('        /this-page-does-not-exist-qa ->', nf.status);
  }

  if (BASE) {
    console.log('\n== 8. No-regression: Active listing JSON identical to the unpatched worker, signed out ==');
    const wb = load(BASE);
    for (const p of ['/search/api/listing?mlsId=100', '/search/api/listing?mlsId=101', '/search/api/listing-photos?mlsId=100', '/search/api/listing?mlsId=999999', '/search/api/listing?mlsId=abc', '/search/api/listing?mlsId=502']) {
      const a = await call(wb, p), b = await call(wk, p);
      ok(a.status === b.status && a.text === b.text && a.headers.get('content-type') === b.headers.get('content-type') && a.headers.get('cache-control') === b.headers.get('cache-control'), `identical before/after: ${p} (${a.status}, ${a.text.length} bytes)`, `before ${a.status} ${a.text.length}b / after ${b.status} ${b.text.length}b`);
    }
    const a = await call(wb, '/search/api/listing?mlsId=200');
    console.log('        baseline signed-out /search/api/listing?mlsId=200 ->', a.status, 'closePrice in body:', hasValue(a, 822000));
  }

  ok(outbound.length === 0, 'no un-stubbed outbound fetches', outbound.slice(0, 5).join(', '));
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) console.log('FAILED: ' + fails.join(' | '));
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('HARNESS ERROR', e && e.stack); process.exit(2); });
