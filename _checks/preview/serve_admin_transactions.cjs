// PREVIEW ONLY (phase L, 2026-12-02): serves the REAL patched admin dashboard from worker.js and answers
// /api/admin/today and /api/admin/closings with the REAL server code against an in-memory SQLite D1 fixture
// (SAMPLE DATA, OIH test names only, no sign-in, nothing live, nothing sent). Every other /api/ call answers {"ok":true}.
// Run: node _checks/preview/serve_admin_transactions.cjs [worker.js] [port]   (default ./worker.js, 8795)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), http = require('http');
const { DatabaseSync } = require('node:sqlite');
const ROOT = path.resolve(__dirname, '..', '..');
const file = path.resolve(ROOT, process.argv[2] || 'worker.js'), PORT = Number(process.argv[3] || 8795);
const src = fs.readFileSync(file, 'utf8');
const ctx = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, Intl,
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} },
  fetch: async () => new Response('{}', { status: 500 }) };
ctx.globalThis = ctx; vm.createContext(ctx);
new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = { renderAdminDashboardPage, FALLBACK_CHROME, handleAdminToday, handleAdminTransactions };\n', { filename: 'worker.js' }).runInContext(ctx);
const T = ctx.__T;
Object.assign(ctx, { fetchCalendlyEvents: async () => [], fubUpcomingOccasions: async () => ({ occasions: [] }), fetchMyListingLive: async () => null,
  handleAdminBlogPosts: async () => new Response('{"posts":[]}'), googleAdsQuery: async () => [], metaGraph: async () => ({ data: [] }), metaConfigured: () => false, loadMarketUpdate: async () => ({ isDefault: true }) });

const sqlite = new DatabaseSync(':memory:');
const conv = (v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v);
const db = { prepare(sql) { let a = []; const st = {
  bind(...b) { a = b.map(conv); return st; },
  async run() { const r = sqlite.prepare(sql).run(...a); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; },
  async all() { return { results: sqlite.prepare(sql).all(...a).map((o) => Object.assign({}, o)) }; },
  async first() { const r = sqlite.prepare(sql).get(...a); return r ? Object.assign({}, r) : null; } }; return st; } };
const LOGIN = 'narges@ottawaidealhomes.ca';
const env = { OIH_DB: db, BLOG_KV: { async get(k) { if (k === 'admin:session:tok') return LOGIN; if (k === 'admin:user:' + LOGIN) return JSON.stringify({ name: 'Narges', email: LOGIN }); return null; }, async put() {}, async delete() {} } };

// Fixture: phase D's table with legacy rows of the four status words, then phase L deals, a few inquiries.
const ymd = (off) => { const p = {}; new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(Date.now() + off * 86400000)).forEach((x) => { p[x.type] = x.value; }); return p.year + '-' + p.month + '-' + p.day; };
sqlite.exec("CREATE TABLE oih_closings (id INTEGER PRIMARY KEY AUTOINCREMENT, client_name TEXT NOT NULL, address TEXT, close_date TEXT NOT NULL, status TEXT NOT NULL, inquiry_id INTEGER, outcome TEXT, removed_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, created_by TEXT, updated_by TEXT)");
sqlite.exec("CREATE TABLE inquiries (id INTEGER PRIMARY KEY, category TEXT, name TEXT, email TEXT, phone TEXT, status TEXT, created_at INTEGER, message TEXT, details_json TEXT, folder TEXT, fub_synced INTEGER)");
const ins = sqlite.prepare("INSERT INTO oih_closings (client_name, address, close_date, status, outcome, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?)");
ins.run('Client 7', '12 Sample Cres, Kanata', ymd(13), 'lawyer', null, Date.now());
ins.run('Client 6', '3 Placeholder Crt, Orléans', ymd(21), 'inspection', null, Date.now());
ins.run('Client 4', '9 Sample Pl, Stittsville', ymd(-170), 'firm', 'closed', Date.now());
ins.run('Client 10', '40 Example Rd, Nepean', ymd(-20), 'conditional', 'fell_through', Date.now() - 20 * 86400000);
(async () => {
  const req = (body) => new Request('http://localhost/api/admin/closings', { method: 'POST', headers: { cookie: 'admin_session=tok', 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const save = async (b) => (await (await T.handleAdminTransactions(req(Object.assign({ action: 'save' }, b)), env)).json());
  await save({ client: 'Client 5', side: 'seller', address: '88 Example Ave, Westboro', acceptedDate: ymd(-6), closeDate: ymd(16), conditions: [{ type: 'status_certificate', due: ymd(0), state: 'open' }], salePrice: 412000, commissionMode: 'pct', commissionPct: '2.5' });
  await save({ client: 'Client 9', side: 'buyer', address: '7 Sample Cres, Kanata', acceptedDate: ymd(-2), closeDate: ymd(62), conditions: [{ type: 'sale_of_property', due: ymd(10), state: 'open' }] });
  await save({ client: 'Client 8', side: 'buyer', address: '31 Example Row, Orléans', acceptedDate: ymd(-12), closeDate: ymd(37), firmOffer: true, conditions: [], salePrice: 535000, commissionMode: 'pct', commissionPct: '2' });
  await save({ client: 'Client 2', side: 'buyer', address: '5 Sample Way, Nepean', acceptedDate: ymd(-40), closeDate: ymd(-6), firmOffer: true, conditions: [], salePrice: 610000, commissionMode: 'pct', commissionPct: '2.5' });
  const c2 = sqlite.prepare("SELECT id FROM oih_closings WHERE client_name = 'Client 2'").get();
  await T.handleAdminTransactions(req({ action: 'outcome', id: c2.id, outcome: 'closed' }), env);
  const now = Date.now();
  sqlite.prepare("INSERT INTO inquiries (id, category, name, email, status, created_at) VALUES (1, 'contact', 'Client A', 'client.a@nrgtech.ca', 'new', ?)").run(now - 2 * 86400000);
  sqlite.prepare("INSERT INTO inquiries (id, category, name, email, status, created_at) VALUES (2, 'pre_approval_estimate', 'Client B', 'client.b@nrgtech.ca', 'client_replied', ?)").run(now - 3600000);
  sqlite.prepare("INSERT INTO inquiries (id, category, name, email, status, created_at) VALUES (3, 'home_evaluation', 'Client C', 'client.c@nrgtech.ca', 'meeting_booked', ?)").run(now - 5 * 86400000);
  sqlite.prepare("INSERT INTO inquiries (id, category, name, email, status, created_at) VALUES (4, 'contact', 'Client D', 'client.d@nrgtech.ca', 'closed', ?)").run(now - 30 * 86400000);
})();

const page = T.renderAdminDashboardPage(T.FALLBACK_CHROME, { name: 'Narges' }).replace('<head>', '<head>\n<!-- PREVIEW ONLY: SAMPLE DATA, real phase L server code on a SQLite fixture, nothing live -->');
http.createServer(async (rq, rs) => {
  try {
    const url = new URL(rq.url, 'http://localhost:' + PORT);
    if (url.pathname === '/' || url.pathname === '/admin') { rs.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); rs.end(page); return; }
    if (url.pathname === '/api/admin/today' || url.pathname === '/api/admin/closings') {
      const chunks = []; for await (const c of rq) chunks.push(c);
      const init = { method: rq.method, headers: { cookie: 'admin_session=tok', 'content-type': 'application/json' } };
      if (rq.method === 'POST') init.body = Buffer.concat(chunks).toString('utf8');
      const r = new Request('http://localhost' + rq.url, init);
      const res = url.pathname === '/api/admin/today' ? await T.handleAdminToday(r, env, {}, {}) : await T.handleAdminTransactions(r, env);
      rs.writeHead(res.status, { 'content-type': 'application/json' }); rs.end(await res.text()); return;
    }
    if (url.pathname.indexOf('/api/') === 0) { rs.writeHead(200, { 'content-type': 'application/json' }); rs.end('{"ok":true}'); return; }
    rs.writeHead(404); rs.end('not found');
  } catch (e) { rs.writeHead(500); rs.end(String(e && e.stack)); }
}).listen(PORT, '127.0.0.1', () => console.log('phase L preview on http://127.0.0.1:' + PORT + '/admin (' + path.relative(ROOT, file) + ')'));
