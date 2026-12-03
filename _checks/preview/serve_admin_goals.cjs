// PREVIEW ONLY (phase N, 2026-12-02): serves the REAL patched admin dashboard from worker.js and answers
// /api/admin/today, /api/admin/closings and /api/admin/gci with the REAL server code against an in-memory SQLite D1
// fixture (SAMPLE DATA, OIH test names only, no sign-in, nothing live, nothing sent). Every other /api/ call answers {"ok":true}.
// Run: node _checks/preview/serve_admin_goals.cjs [worker.js] [port]   (default ./worker.js, 8796)
// Optional: PREVIEW_EMPTY=1 starts with no deals at all.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), http = require('http');
const { DatabaseSync } = require('node:sqlite');
const ROOT = path.resolve(__dirname, '..', '..');
const file = path.resolve(ROOT, process.argv[2] || 'worker.js'), PORT = Number(process.argv[3] || 8796);
const src = fs.readFileSync(file, 'utf8');
const ctx = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, Intl,
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} },
  fetch: async () => new Response('{}', { status: 500 }) };
ctx.globalThis = ctx; vm.createContext(ctx);
new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = { renderAdminDashboardPage, FALLBACK_CHROME, handleAdminToday, handleAdminTransactions, handleAdminGci };\n', { filename: 'worker.js' }).runInContext(ctx);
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

const ymd = (off) => { const p = {}; new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(Date.now() + off * 86400000)).forEach((x) => { p[x.type] = x.value; }); return p.year + '-' + p.month + '-' + p.day; };
const Y = Number(ymd(0).slice(0, 4));
sqlite.exec("CREATE TABLE oih_closings (id INTEGER PRIMARY KEY AUTOINCREMENT, client_name TEXT NOT NULL, address TEXT, close_date TEXT NOT NULL, status TEXT NOT NULL, inquiry_id INTEGER, outcome TEXT, removed_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, created_by TEXT, updated_by TEXT)");
sqlite.exec("CREATE TABLE inquiries (id INTEGER PRIMARY KEY, category TEXT, name TEXT, email TEXT, phone TEXT, status TEXT, created_at INTEGER, message TEXT, details_json TEXT, folder TEXT, fub_synced INTEGER)");
(async () => {
  await T.handleAdminTransactions(new Request('http://localhost/api/admin/closings', { headers: { cookie: 'admin_session=tok' } }), env); // adds L's columns
  if (process.env.PREVIEW_EMPTY === '1') return;
  const ins = sqlite.prepare("INSERT INTO oih_closings (client_name, address, close_date, status, outcome, side, conditions_json, firm_date, sale_price, commission_pct, commission_amount, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)");
  const now = Date.now();
  const closed = (c, a, d, side, price, pct, amt) => ins.run(c, a, d, 'firm', 'closed', side, '[]', d, price, pct, amt, now);
  closed('Client 2', '14 Sample Lane, Barrhaven', Y + '-10-24', 'buyer', 900000, 2.5, null);
  closed('Client 8', '301-40 Sample St, Centretown', Y + '-09-30', 'seller', 738400, null, 22152);
  closed('Client 4', '7 Placeholder Way, Orléans', Y + '-08-15', 'both', 1040000, null, 31200);
  closed('Client 6', '22 Example Cres, Kanata', Y + '-06-27', 'buyer', 610000, null, null);
  closed('Client 11', '5 Sample Ave, Nepean', Y + '-06-12', 'buyer', 750000, null, 18750);
  closed('Client 1', '9 Example Rd, Stittsville', Y + '-05-29', 'seller', 996000, null, 24900);
  closed('Client 12', '88 Example Ave, Westboro', Y + '-04-17', 'buyer', 500000, null, 12500);
  closed('Client 3', '40 Placeholder Pvt, Riverside South', Y + '-03-20', 'buyer', 649920, 2.5, null);
  closed('Client 14', '3 Sample Crt, Manotick', (Y - 1) + '-11-14', 'buyer', 700000, 2.5, null);
  closed('Client 15', '61 Example Dr, Barrhaven', (Y - 1) + '-07-02', 'seller', null, 2, null);
  closed('Client 16', '12 Sample Cres, Kanata', (Y - 1) + '-05-20', 'buyer', 820000, null, 20500);
  closed('Client 17', '2 Early Close Rd, Orléans', (Y + 1) + '-01-15', 'buyer', 500000, null, 12000);
  ins.run('Client 5', '88 Example Ave, Westboro', ymd(10), 'firm', null, 'seller', '[{"id":"c_fin00001","type":"financing","label":null,"due":"' + ymd(-5) + '","state":"fulfilled","state_at":1}]', ymd(-5), 448000, null, 11200, now);
  ins.run('Client 9', '3 Sample Ct, Manotick', ymd(17), 'firm', null, 'buyer', '[]', ymd(-3), 392000, 2.5, null, now);
  ins.run('Client 10', '61 Example Dr, Barrhaven', ymd(28), 'conditional', null, 'buyer', '[{"id":"c_fin00002","type":"financing","label":null,"due":"' + ymd(6) + '","state":"open","state_at":null}]', null, 425000, null, 8500, now);
  ins.run('Client 18', '9 Fell Way, Nepean', Y + '-07-30', 'firm', 'fell_through', 'buyer', '[]', null, 600000, null, 15000, now);
  await T.handleAdminGci(new Request('http://localhost/api/admin/gci', { method: 'POST', headers: { cookie: 'admin_session=tok', 'content-type': 'application/json' }, body: JSON.stringify({ action: 'goal', year: Y - 1, amount: 150000 }) }), env);
  sqlite.prepare("INSERT INTO inquiries (id, category, name, email, status, created_at) VALUES (1, 'contact', 'Client A', 'client.a@nrgtech.ca', 'new', ?)").run(now - 2 * 86400000);
})();

const page = T.renderAdminDashboardPage(T.FALLBACK_CHROME, { name: 'Narges' }).replace('<head>', '<head>\n<!-- PREVIEW ONLY: SAMPLE DATA, real phase N server code on a SQLite fixture, nothing live -->');
http.createServer(async (rq, rs) => {
  try {
    const url = new URL(rq.url, 'http://localhost:' + PORT);
    if (url.pathname === '/' || url.pathname === '/admin') { rs.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); rs.end(page); return; }
    const route = { '/api/admin/today': (r) => T.handleAdminToday(r, env, {}, {}), '/api/admin/closings': (r) => T.handleAdminTransactions(r, env), '/api/admin/gci': (r) => T.handleAdminGci(r, env) }[url.pathname];
    if (route) {
      const chunks = []; for await (const c of rq) chunks.push(c);
      const init = { method: rq.method, headers: { cookie: 'admin_session=tok', 'content-type': 'application/json' } };
      if (rq.method === 'POST') init.body = Buffer.concat(chunks).toString('utf8');
      const res = await route(new Request('http://localhost' + rq.url, init));
      rs.writeHead(res.status, { 'content-type': 'application/json' }); rs.end(await res.text()); return;
    }
    if (url.pathname.indexOf('/api/') === 0) { rs.writeHead(200, { 'content-type': 'application/json' }); rs.end('{"ok":true}'); return; }
    rs.writeHead(404); rs.end('not found');
  } catch (e) { rs.writeHead(500); rs.end(String(e && e.stack)); }
}).listen(PORT, '127.0.0.1', () => console.log('phase N preview on http://127.0.0.1:' + PORT + '/admin (' + path.relative(ROOT, file) + ')'));
