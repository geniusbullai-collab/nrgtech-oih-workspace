// PREVIEW ONLY (Social Media Calendar, 2026-12-08): serves the REAL patched Worker router from a build copy
// against an in-memory SQLite D1 + in-memory KV (SAMPLE DATA, nothing live, no email, no social API calls).
// /__admin sets a preview cookie that signs you in as the admin "Narges"; /__exec clears it (executive view).
// Run: node _checks/preview/serve_social_calendar.cjs [_checks/build/worker.social.js] [port]   (default port 8796)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), http = require('http');
const { DatabaseSync } = require('node:sqlite');
const ROOT = path.resolve(__dirname, '..', '..');
const file = path.resolve(ROOT, process.argv[2] || '_checks/build/worker.social.js'), PORT = Number(process.argv[3] || 8796);
const src = fs.readFileSync(file, 'utf8');
const ctx = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, FormData, Blob, crypto: require('crypto').webcrypto, Intl,
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} },
  fetch: async (u) => { console.log('  [blocked outbound fetch]', String(u).slice(0, 80)); return new Response('{"error":"preview: no outbound calls"}', { status: 500 }); } };
ctx.globalThis = ctx; vm.createContext(ctx);
new vm.Script(src.replace('export default {', 'globalThis.__wk = {'), { filename: 'worker.js' }).runInContext(ctx);
Object.assign(ctx, {
  sendBrandedEmail: async (env, m) => { console.log('  [email NOT sent, preview] to', m.to, '|', m.subject, '| link:', String(m.ctaUrl || '').replace('https://ottawaidealhomes.ca', 'http://127.0.0.1:' + PORT)); return { ok: true, id: 'preview' }; },
  metaConfigured: () => true, vsIgConfigured: () => true, gbpConfigured: () => true,
});
const sqlite = new DatabaseSync(':memory:');
const conv = (v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v);
const db = { prepare(sql) { let a = []; const st = {
  bind(...b) { a = b.map(conv); return st; },
  async run() { const r = sqlite.prepare(sql).run(...a); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; },
  async all() { return { results: sqlite.prepare(sql).all(...a).map((o) => Object.assign({}, o)) }; },
  async first() { const r = sqlite.prepare(sql).get(...a); return r ? Object.assign({}, r) : null; } }; return st; } };
const LOGIN = 'narges@ottawaidealhomes.ca', kv = new Map();
const env = { OIH_DB: db, UNSUBSCRIBE_SECRET: 'preview-only-secret', BLOG_KV: {
  async get(k, opt) { if (k === 'admin:session:tok') return LOGIN; if (k === 'admin:user:' + LOGIN) return JSON.stringify({ name: 'Narges', email: LOGIN }); const v = kv.get(k); if (v === undefined) return null; return opt === 'arrayBuffer' || (opt && opt.type === 'arrayBuffer') ? v : (typeof v === 'string' ? v : Buffer.from(v).toString('utf8')); },
  async put(k, v) { kv.set(k, typeof v === 'string' ? v : new Uint8Array(v instanceof ArrayBuffer ? v : v.buffer || v)); }, async delete(k) { kv.delete(k); }, async list() { return { keys: [] }; } } };
http.createServer(async (rq, rs) => {
  try {
    const chunks = []; for await (const c of rq) chunks.push(c);
    const u = new URL(rq.url, 'https://ottawaidealhomes.ca');
    if (u.pathname === '/__admin' || u.pathname === '/__exec') { rs.writeHead(302, { 'set-cookie': 'preview_admin=' + (u.pathname === '/__admin' ? '1' : '; Max-Age=0') + '; Path=/', location: '/social-media-calendar' }); rs.end(); return; }
    if (u.pathname === '/__fakepublish') { const id = u.searchParams.get('id'); const post = await ctx.socialGetPost(env, id); await ctx.socialUpdatePost(env, post, { status: 'published', publish: { instagram: { id: '17900000000000000', at: Date.now() } } }, null, { bump: false }); rs.writeHead(200); rs.end('faked published ' + id); return; }
    if (u.pathname === '/__tick') { const r = await ctx.runSocialPublishTick(env); rs.writeHead(200, { 'content-type': 'application/json' }); rs.end(JSON.stringify(r)); return; }
    const headers = {}; for (const [k, v] of Object.entries(rq.headers)) if (!['host', 'connection', 'content-length', 'transfer-encoding'].includes(k)) headers[k] = v;
    if (/preview_admin=1/.test(rq.headers.cookie || '')) headers.cookie = (rq.headers.cookie || '') + '; admin_session=tok';
    const init = { method: rq.method, headers };
    if (rq.method !== 'GET' && rq.method !== 'HEAD') init.body = Buffer.concat(chunks);
    const res = await ctx.__wk.fetch(new Request(u.toString(), init), env, { waitUntil: (p) => p && p.catch((e) => console.log('  [waitUntil]', e && e.message)) });
    const out = {}; res.headers.forEach((v, k) => { if (k === 'set-cookie') { out[k] = (out[k] || []).concat(v.replace(/; ?Secure/i, '')); } else out[k] = v; });
    if (res.headers.has('location')) out.location = res.headers.get('location').replace('https://ottawaidealhomes.ca', '');
    rs.writeHead(res.status, out); rs.end(Buffer.from(await res.arrayBuffer()));
  } catch (e) { rs.writeHead(500); rs.end(String(e && e.stack)); }
}).listen(PORT, '127.0.0.1', () => console.log('social calendar preview on http://127.0.0.1:' + PORT + '/__admin (' + path.relative(ROOT, file) + ')'));
