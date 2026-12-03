// HAI rate limit (2026-11-30, rev 2): checks for _checks/patch_hai_chat_rate_limit.py (/api/chat, /api/chat/report,
// /api/chat/report/deliver). Runs only when the add-on is applied; otherwise one SKIP line. Offline: D1 is a real
// in-memory SQLite (node:sqlite) behind a D1-shaped adapter that yields between statements (so parallel requests
// interleave like they do against real D1), KV is in memory, Anthropic / Resend are stubbed and counted, the chat UIs run
// in a small fake DOM. Nothing leaves the machine; test addresses are @nrgtech.ca.
'use strict';
module.exports = async function haiRateLimitSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('HAI-CHAT-RATE-LIMIT:BEGIN server') === -1) {
    console.log('  SKIP  HAI chat rate limit: not applied to this worker.js (see _checks/patch_hai_chat_rate_limit.py)');
    return;
  }
  const { DatabaseSync } = require('node:sqlite');
  const NAMES = ['handleChatApi', 'handleChatReport', 'handleChatReportDeliver', 'haiRateLimit', 'haiRateIpKey', 'haiRateOver', 'haiRatePlan', 'haiRateSql', 'haiRateWait', 'haiRateLimitedBody', 'haiTrimHistory', 'HAI_RL_COPY',
    'HAI_RL_BURST_MAX', 'HAI_RL_DAY_MAX', 'HAI_RL_CHATS_MAX', 'HAI_RL_SITE_MAX', 'HAI_RL_REPORT_MAX', 'HAI_RL_BURST_WINDOW_MS', 'HAI_RL_DAY_WINDOW_MS', 'HAI_RL_CHATS_WINDOW_MS', 'HAI_RL_SITE_WINDOW_MS', 'HAI_RL_REPORT_WINDOW_MS',
    'HAI_RL_DELIVER_HOUR_MAX', 'HAI_RL_DELIVER_DAY_MAX', 'HAI_RL_DELIVER_TO_MAX', 'HAI_RL_DELIVER_SITE_MAX', 'HAI_RL_DELIVER_MAX_B64', 'HAI_HISTORY_ASSISTANT_MAX_CHARS', 'HAI_HISTORY_MAX_CHARS',
    'OIH_CONSULTATION_URL', 'renderChatPage', 'renderResourceHubPage', 'FALLBACK_CHROME'];
  const calls = { ai: 0, aiBodies: [], resend: 0 };
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, Intl, structuredClone,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} },
    fetch: async (u, init) => {
      const url = String(u);
      if (url.indexOf('api.anthropic.com') !== -1) { calls.ai++; calls.aiBodies.push(JSON.parse(init.body)); const isReport = calls.aiBodies[calls.aiBodies.length - 1].max_tokens === 2000;
        return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: isReport ? '{"title":"Your Kanata Search","summary":"s","sections":[{"heading":"h","body":"b"}],"nextSteps":[]}' : 'Happy to help.' }] })); }
      if (url.indexOf('api.resend.com') !== -1) { calls.resend++; return new Response('{"id":"r1"}'); }
      return new Response('{}', { status: 404 });
    } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;
  const block = (name) => { const b = src.indexOf('HAI-CHAT-RATE-LIMIT:BEGIN ' + name); const e = src.indexOf('HAI-CHAT-RATE-LIMIT:END ' + name); return b === -1 || e === -1 ? '' : src.slice(b, e); };
  const ADMIN = 'smoke-hai-rate-admin@nrgtech.ca';
  const H = 3600000;
  const LIMITER = /^INSERT INTO app_state \(key, value, expires_at, updated_at\) VALUES \(\?, '1', \?, \?\)/;

  // ---- D1 = real SQLite, D1-shaped, yielding before each statement ----
  function world(opts) {
    opts = opts || {};
    const sdb = new DatabaseSync(':memory:');
    // app_state exists in production; the Worker's ensureAppStateTable() only creates it once per isolate.
    sdb.exec('CREATE TABLE app_state (key TEXT PRIMARY KEY, value TEXT, expires_at INTEGER, updated_at INTEGER NOT NULL)');
    sdb.exec('CREATE TABLE inquiries (id INTEGER PRIMARY KEY AUTOINCREMENT, category TEXT, name TEXT, email TEXT, phone TEXT, message TEXT, details_json TEXT, status TEXT, created_at INTEGER, fub_synced INTEGER, fub_sync_error TEXT)');
    const writes = [], errors = [], kvPuts = [], kvGets = [];
    const kv = { async get(k) { kvGets.push(k); if (k === 'admin:session:admintok') return ADMIN; if (k === 'admin:user:' + ADMIN) return JSON.stringify({ name: 'Admin', email: ADMIN }); return null; },
      async put(k) { kvPuts.push(k); }, async delete(k) { kvPuts.push('delete:' + k); } };
    const yieldNow = () => new Promise((r) => setImmediate(r));
    const db = { prepare(q) {
      if (opts.fail && opts.fail(q)) throw new Error('D1 down');
      let a = []; const isWrite = /^\s*(INSERT|UPDATE|DELETE|REPLACE)/i.test(q);
      const exec = async (mode) => {
        await yieldNow();
        if (opts.failExec && opts.failExec(q)) throw new Error('D1 statement failed');
        if (isWrite) writes.push(q);
        const st = sdb.prepare(q);
        if (mode === 'run') { const r = st.run(...a); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; }
        if (mode === 'first') { const r = st.get(...a); return r ? Object.assign({}, r) : null; }
        return { results: st.all(...a).map((r) => Object.assign({}, r)) };
      };
      const stmt = { bind(...b) { a = b; return stmt; }, run: () => exec('run'), first: () => exec('first'), all: () => exec('all') };
      return stmt; } };
    ctx.console = { log() {}, warn() {}, error: (...m) => errors.push(m.join(' ')) };
    const env = { BLOG_KV: kv, OIH_DB: db, ANTHROPIC_API_KEY: 'test-key', UNSUBSCRIBE_SECRET: 'smoke-secret', RESEND_API_KEY: 're_smoke' };
    const row = (k) => sdb.prepare('SELECT value, expires_at FROM app_state WHERE key = ?').get(k);
    const keys = (prefix) => sdb.prepare('SELECT key FROM app_state WHERE key LIKE ? ORDER BY key').all(prefix + '%').map((r) => r.key);
    const set = (k, value, expiresAt) => sdb.prepare('INSERT INTO app_state (key, value, expires_at, updated_at) VALUES (?, ?, ?, 0) ON CONFLICT(key) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at').run(k, String(value), expiresAt);
    const inquiries = () => sdb.prepare('SELECT COUNT(*) AS n FROM inquiries').get().n;
    return { env, sdb, writes, errors, kvPuts, kvGets, row, keys, set, inquiries, limiterWrites: () => writes.filter((q) => LIMITER.test(q)).length };
  }
  const turns = (n) => { const m = []; for (let i = 0; i < n; i++) { if (i) m.push({ role: 'assistant', content: 'a' + i }); m.push({ role: 'user', content: 'q' + i }); } return m; };
  const req = (path, body, { ip = '203.0.113.7', cookie } = {}) => new Request('https://ottawaidealhomes.ca' + path, { method: 'POST', headers: Object.assign({ 'content-type': 'application/json', 'CF-Connecting-IP': ip }, cookie ? { cookie } : {}), body: JSON.stringify(body) });
  const chat = (W, messages, o) => T.handleChatApi(req('/api/chat', { messages }, o), W.env);
  const report = (W, messages, o) => T.handleChatReport(req('/api/chat/report', { messages }, o), W.env);
  const deliver = (W, email, o, extra) => T.handleChatReportDeliver(req('/api/chat/report/deliver', Object.assign({ name: 'Smoke Test', email, phone: '', title: 'Your Kanata Search', pdfBase64: 'JVBERi0xLjQK' }, extra || {}), o), W.env);
  const visitorKey = (W, kind) => W.keys('hai_rl:' + kind + ':')[0];
  const haiCount = (W) => { const k = W.keys('hai_sessions:')[0]; return k ? parseInt(W.row(k).value, 10) : 0; };
  const hasG = src.indexOf('ADMIN-REDESIGN-G:BEGIN hai-count') !== -1;
  const openSite = (W) => W.set('hai_rl:site', 5, Date.now() + H); // steady state: the hourly site window is already open

  await check('HAI rate limit: blocks in place; each check runs before Claude / the HAI chats counter / the KV write, inquiry and email; page code template-safe; constants as documented', () => {
    for (const n of ['server', 'check', 'report-check', 'deliver-check', 'chat-page-js', 'gate-js', 'rh-js']) assert(block(n), 'block missing: ' + n);
    for (const n of ['chat-page-429', 'rh-429', 'gate-report-429', 'gate-deliver-429', 'gate-catch', 'deliver-size']) assert(src.indexOf('/* HAI-CHAT-RATE-LIMIT:BEGIN ' + n + ' */') !== -1, 'swap missing: ' + n);
    const fnOf = (name) => { const s = src.indexOf('async function ' + name + '(request, env) {'); return src.slice(s, src.indexOf('\n}\n', s)); };
    const c = fnOf('handleChatApi'), at = c.indexOf('await haiRateLimit(request, env, "chat"');
    assert(at > c.indexOf('error: "bad_request"') && at < c.indexOf('api.anthropic.com/v1/messages'), 'chat: after validation, before Claude');
    if (hasG) assert(at < c.indexOf('gCountHaiSession(env)'), 'chat: before the HAI chats counter');
    const r = fnOf('handleChatReport'), rat = r.indexOf('await haiRateLimit(request, env, "report")');
    assert(rat > r.indexOf('error: "bad_request"') && rat < r.indexOf('api.anthropic.com/v1/messages') && r.indexOf('haiTrimHistory(messages)') < r.indexOf('const transcriptText'), 'report: before Claude, trim before the transcript');
    const d = fnOf('handleChatReportDeliver'), dat = d.indexOf('await haiRateLimit(request, env, "deliver", { email })');
    assert(dat > d.indexOf('invalid_input') && dat < d.indexOf('BLOG_KV.put') && dat < d.indexOf('recordInquiry(') && dat < d.indexOf('sendBrandedEmail('), 'deliver: before KV, inquiry and email');
    for (const n of ['chat-page-js', 'gate-js', 'rh-js', 'chat-page-429', 'rh-429', 'gate-report-429', 'gate-deliver-429', 'gate-catch']) { const t = block(n); assert(t.indexOf('\\') === -1 && t.indexOf('`') === -1 && t.indexOf('${') === -1, 'template-literal rule broken in ' + n); }
    assert.deepEqual([T.HAI_RL_BURST_MAX, T.HAI_RL_BURST_WINDOW_MS, T.HAI_RL_DAY_MAX, T.HAI_RL_DAY_WINDOW_MS, T.HAI_RL_CHATS_MAX, T.HAI_RL_CHATS_WINDOW_MS, T.HAI_RL_SITE_MAX, T.HAI_RL_SITE_WINDOW_MS, T.HAI_RL_REPORT_MAX, T.HAI_RL_REPORT_WINDOW_MS],
      [20, 600000, 100, 86400000, 10, 3600000, 300, 3600000, 5, 3600000]);
    assert.deepEqual([T.HAI_RL_DELIVER_HOUR_MAX, T.HAI_RL_DELIVER_DAY_MAX, T.HAI_RL_DELIVER_TO_MAX, T.HAI_RL_DELIVER_SITE_MAX, T.HAI_RL_DELIVER_MAX_B64, T.HAI_HISTORY_ASSISTANT_MAX_CHARS, T.HAI_HISTORY_MAX_CHARS], [3, 10, 3, 50, 3000000, 2000, 24000]);
    assert(block('server').indexOf('BLOG_KV.put') === -1 && block('server').indexOf('appStateSet') === -1, 'no KV');
    assert(block('server').indexOf('QA finding 3') !== -1, 'new-chat dodge noted in a comment');
  });

  await check('HAI rate limit: HAI page and every Resource Hub page still render and every inline script parses', () => {
    const hai = T.renderChatPage(T.FALLBACK_CHROME);
    assert(inlineScriptsParse(hai, 'hai (rate limit)') >= 1);
    for (const slug of ['buyers-guide', 'first-time-buyers', 'ottawa-guide', 'newcomers', 'community-hub']) assert(inlineScriptsParse(T.renderResourceHubPage(T.FALLBACK_CHROME, slug), 'hub ' + slug + ' (rate limit)') >= 1);
    assert(hai.indexOf('function haiRateLimitedTurn(rl)') !== -1 && hai.indexOf('function haiGateJson(r)') !== -1 && hai.indexOf('.then(haiGateJson)') !== -1);
    assert(T.renderResourceHubPage(T.FALLBACK_CHROME, 'buyers-guide').indexOf('function haiRhRateLimited(rl)') !== -1);
  });

  await check('HAI rate limit: the counter statement is ONE atomic INSERT ... ON CONFLICT DO UPDATE ... RETURNING (checked on real SQLite): visitor rows always bump, the site row only while every visitor row is within its limit', () => {
    const sdb = new DatabaseSync(':memory:'); sdb.exec('CREATE TABLE app_state (key TEXT PRIMARY KEY, value TEXT, expires_at INTEGER, updated_at INTEGER NOT NULL)');
    const plan = T.haiRatePlan('chat', 'v1', { newChat: false }); const now = 1000000;
    const run = () => { const q = T.haiRateSql(plan, now); assert(/ RETURNING key, value, expires_at$/.test(q.sql)); return sdb.prepare(q.sql).all(...q.binds); };
    const out = run(); assert.deepEqual(out.map((r) => r.key + '=' + r.value).sort(), ['hai_rl:burst:v1=1', 'hai_rl:day:v1=1', 'hai_rl:site=1']);
    sdb.prepare("UPDATE app_state SET value = '20' WHERE key = 'hai_rl:burst:v1'").run();
    const over = run(); assert.deepEqual(over.map((r) => r.key + '=' + r.value).sort(), ['hai_rl:burst:v1=21', 'hai_rl:day:v1=2'], 'site row not bumped while the visitor is over');
    assert.equal(sdb.prepare("SELECT value FROM app_state WHERE key = 'hai_rl:site'").get().value, '1');
    assert.deepEqual(T.haiRateOver(plan, over, now).map((o) => o.kind), ['burst']);
    sdb.prepare("UPDATE app_state SET expires_at = ? WHERE key = 'hai_rl:burst:v1'").run(now - 1);
    assert.deepEqual(run().map((r) => r.key + '=' + r.value).sort(), ['hai_rl:burst:v1=1', 'hai_rl:day:v1=3', 'hai_rl:site=2'], 'an expired window starts again at 1');
  });

  await check('HAI rate limit: under the limit nothing changes — 200, same response keys, Claude called once, exactly ONE D1 write (the limiter statement) for a follow-up message, no KV write', async () => {
    const W = world(); openSite(W); calls.ai = 0;
    const r = await chat(W, turns(3));
    assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'application/json');
    const j = await r.json();
    assert.deepEqual(Object.keys(j).sort(), ['addressHint', 'listings', 'openHomeEvalWidget', 'searchCriteria', 'text']); assert.equal(j.text, 'Happy to help.');
    assert.equal(calls.ai, 1); assert.deepEqual(calls.aiBodies[calls.aiBodies.length - 1].messages, turns(3), 'history under the caps goes to Claude untouched');
    assert.equal(W.writes.length, 1, 'D1 writes: ' + JSON.stringify(W.writes)); assert(LIMITER.test(W.writes[0]) && / RETURNING /.test(W.writes[0]));
    assert.deepEqual(W.kvPuts, []); assert.deepEqual(W.kvGets.filter((k) => k.indexOf('admin:') === 0), [], 'no admin lookup under the limit');
    assert.equal(W.row('hai_rl:site').value, '6');
    const mine = W.keys('hai_rl:'); assert.equal(mine.length, 3);
    assert(mine.every((k) => k === 'hai_rl:site' || /^hai_rl:(day|burst):[0-9a-f]{16}$/.test(k)), 'visitor kept only as a hash: ' + mine); assert(mine.every((k) => k.indexOf('203.0.113') === -1));
  });

  await check('HAI rate limit: a new chat = one limiter write (+ phase G\'s own counter when applied); a new hourly site window adds one housekeeping DELETE that clears expired hai_rl rows only', async () => {
    const W = world(); openSite(W);
    await chat(W, turns(1));
    assert.equal(W.limiterWrites(), 1); assert.equal(W.writes.length, hasG ? 2 : 1, 'total D1 writes on a new chat');
    assert(W.keys('hai_rl:chats:').length === 1); if (hasG) assert.equal(haiCount(W), 1);
    const R = world(); const now = Date.now();
    R.set('hai_rl:site', 299, now - 1000); R.set('hai_rl:burst:00000000000000aa', 3, now - 5000); R.set('hai_rl:day:00000000000000bb', 3, now + 5000); R.set('vow:vrl:ip:x', 3, now - 5000);
    assert.equal((await chat(R, turns(2))).status, 200, 'an expired site window is a fresh one');
    assert.equal(R.writes.length, 2); assert(/^DELETE FROM app_state WHERE key LIKE 'hai_rl:%'/.test(R.writes[1]));
    assert(!R.row('hai_rl:burst:00000000000000aa') && R.row('hai_rl:day:00000000000000bb') && R.row('vow:vrl:ip:x'), 'only expired hai_rl rows removed');
    assert.equal(R.row('hai_rl:site').value, '1');
  });

  await check('HAI rate limit: burst — 20 messages in 10 minutes pass, the 21st is a 429 (short wording, booking link, Retry-After); no Claude call, no HAI chats count, the site counter does not move; another visitor is fine; the window ends -> allowed', async () => {
    const W = world(); calls.ai = 0;
    for (let i = 0; i < 20; i++) assert.equal((await chat(W, turns(2 + (i % 3)))).status, 200, 'message ' + (i + 1));
    assert.equal(calls.ai, 20);
    const site = W.row('hai_rl:site').value, haiBefore = haiCount(W);
    const r = await chat(W, turns(2));
    assert.equal(r.status, 429); assert.equal(calls.ai, 20, 'Claude must not be called');
    const j = await r.json();
    assert.equal(j.error, 'rate_limited'); assert.equal(j.limit, 'burst');
    assert(j.retryAfter > 0 && j.retryAfter <= 600); assert.equal(r.headers.get('retry-after'), String(j.retryAfter)); assert.equal(r.headers.get('cache-control'), 'no-store');
    assert(/^You’ve sent quite a few messages in a short time, so I need a quick pause\. Please try again in about (\d+ minutes|a minute), or contact Narges directly and she’ll be glad to help\.$/.test(j.text), j.text);
    assert.deepEqual(j.link, { label: 'Book a call with Narges', url: T.OIH_CONSULTATION_URL + '?a1=' + encodeURIComponent('Question from the HAI chat') });
    assert.equal((await chat(W, turns(1))).status, 429); assert.equal(haiCount(W), haiBefore, 'HAI chats counter must not move'); assert.equal(calls.ai, 20);
    for (let i = 0; i < 30; i++) await chat(W, turns(2));
    assert.equal(W.row('hai_rl:site').value, site, 'a blocked visitor never moves the site counter');
    assert.equal((await chat(W, turns(2), { ip: '198.51.100.4' })).status, 200);
    W.sdb.prepare("UPDATE app_state SET expires_at = ? WHERE key LIKE 'hai_rl:burst:%'").run(Date.now() - 1);
    assert.equal((await chat(W, turns(2))).status, 200, 'allowed again after the 10-minute window');
  });

  await check('HAI rate limit: PARALLEL — 60 simultaneous follow-ups from one IP: exactly 20 answered, 40 refused, 20 Claude calls, site counter +20 (and the same harness lets a read-then-write counter leak)', async () => {
    const W = world(); calls.ai = 0;
    const res = await Promise.all(Array.from({ length: 60 }, () => chat(W, turns(2))));
    const ok = res.filter((r) => r.status === 200).length, refused = res.filter((r) => r.status === 429).length;
    assert.equal(ok, 20, 'answered ' + ok); assert.equal(refused, 40); assert.equal(calls.ai, 20); assert.equal(W.row('hai_rl:site').value, '20');
    assert.equal(W.row(visitorKey(W, 'burst')).value, '60', 'every request counted atomically');
    // Control: a read-then-decide-then-write counter on the same adapter lets parallel requests through (QA's 58/60).
    const C = world();
    const naive = async () => { const cur = await C.env.OIH_DB.prepare('SELECT value FROM app_state WHERE key = ?').bind('n').first(); if (cur && parseInt(cur.value, 10) >= 20) return false;
      await C.env.OIH_DB.prepare("INSERT INTO app_state (key, value, expires_at, updated_at) VALUES ('n', '1', NULL, 0) ON CONFLICT(key) DO UPDATE SET value = CAST(CAST(app_state.value AS INTEGER) + 1 AS TEXT)").run(); return true; };
    const leaked = (await Promise.all(Array.from({ length: 60 }, naive))).filter(Boolean).length;
    assert(leaked > 20, 'the harness must be able to show a race (naive let ' + leaked + ' through)');
    ctx.__parallel = { ok, refused, naive: leaked };
  });

  await check('HAI rate limit: new chats — 10 first messages an hour pass, the 11th is a 429 (no Claude call, HAI chats counter stays at 10); follow-ups are not new chats', async () => {
    const W = world(); calls.ai = 0;
    for (let i = 0; i < 10; i++) assert.equal((await chat(W, turns(1))).status, 200, 'chat ' + (i + 1));
    if (hasG) assert.equal(haiCount(W), 10);
    const r = await chat(W, turns(1)); const j = await r.json();
    assert.equal(r.status, 429); assert.equal(j.limit, 'chats'); assert.equal(calls.ai, 10);
    if (hasG) assert.equal(haiCount(W), 10, 'HAI chats counter must not move');
    assert(j.text.indexOf('You’ve sent quite a few messages in a short time') === 0);
    assert.equal((await chat(W, turns(4))).status, 200, 'a follow-up in an existing chat is not a new chat');
  });

  await check('HAI rate limit: day — the 101st message in 24 h is a 429 with the day wording; site — 300 calls an hour pass, the 301st is refused for everyone with the site wording (wait under an hour), "[hai-rate] site cap reached" logged once', async () => {
    const W = world(); calls.ai = 0; const now = Date.now();
    await chat(W, turns(2));
    W.set(visitorKey(W, 'day'), 100, now + 5 * H);
    let r = await chat(W, turns(2)); let j = await r.json();
    assert.equal(r.status, 429); assert.equal(j.limit, 'day'); assert.equal(calls.ai, 1);
    assert.equal(j.text, 'We’ve covered a lot today, and I’ve reached my limit for now. Please try again in about 5 hours, or contact Narges directly and she’ll be glad to help.');
    const S = world(); calls.ai = 0;
    for (let i = 0; i < 300; i++) assert.equal((await chat(S, turns(2), { ip: '10.0.' + Math.floor(i / 15) + '.' + (i % 15) })).status, 200, 'site call ' + (i + 1));
    r = await chat(S, turns(2), { ip: '192.0.2.200' }); j = await r.json();
    assert.equal(r.status, 429); assert.equal(j.limit, 'site'); assert.equal(calls.ai, 300); assert(j.retryAfter <= 3600, 'lockout ends within the hour');
    assert(/^I can’t take new questions right now\. Please try again in about (\d+ minutes|an hour|a minute), or contact Narges directly and she’ll be glad to help\.$/.test(j.text), j.text);
    for (let i = 0; i < 5; i++) assert.equal((await chat(S, turns(2), { ip: '192.0.2.' + (201 + i) })).status, 429);
    assert.equal(S.errors.filter((e) => e.indexOf('[hai-rate] site cap reached') === 0).length, 1, 'logged once per window: ' + JSON.stringify(S.errors));
    S.sdb.prepare("UPDATE app_state SET expires_at = ? WHERE key = 'hai_rl:site'").run(Date.now() - 1);
    assert.equal((await chat(S, turns(2), { ip: '192.0.2.250' })).status, 200, 'open again when the hour is up');
  });

  await check('HAI rate limit: admins exempt, and the admin cookie is only looked up when over a limit (a forged cookie costs nothing under the limit; over the limit a bad cookie is a visitor)', async () => {
    const W = world(); calls.ai = 0;
    assert.equal((await chat(W, turns(2), { cookie: 'admin_session=forged' })).status, 200);
    assert.deepEqual(W.kvGets.filter((k) => k.indexOf('admin:') === 0), [], 'no KV read under the limit');
    W.set('hai_rl:site', 99999, Date.now() + H);
    assert.equal((await chat(W, turns(2), { cookie: 'admin_session=admintok' })).status, 200); assert.equal(calls.ai, 2);
    assert.equal((await report(W, turns(2), { cookie: 'admin_session=admintok' })).status, 200);
    const before = W.kvGets.length;
    assert.equal((await chat(W, turns(2), { cookie: 'admin_session=forged' })).status, 429);
    assert.deepEqual(W.kvGets.slice(before), ['admin:session:forged'], 'one KV read, only when over');
  });

  await check('HAI rate limit: a D1 failure fails open on all three endpoints (prepare throws, the statement fails): request answered, "[hai-rate]" logged', async () => {
    for (const opts of [{ fail: (q) => q.indexOf('app_state') !== -1 }, { failExec: (q) => LIMITER.test(q) }]) {
      const W = world(opts); calls.ai = 0;
      assert.equal((await chat(W, turns(2))).status, 200); assert.equal((await report(W, turns(2))).status, 200); assert.equal(calls.ai, 2);
      assert.equal((await deliver(W, 'smoke-hai-rate-open@nrgtech.ca')).status, 200);
      assert.equal(W.errors.filter((e) => e.indexOf('[hai-rate]') === 0).length, 3, JSON.stringify(W.errors));
    }
    const W = world(); delete W.env.OIH_DB; calls.ai = 0;
    assert.equal((await chat(W, turns(2))).status, 200, 'no D1 bound: allowed');
  });

  await check('HAI rate limit: /api/chat/report — 5 reports an hour per visitor, the 6th is a 429 in the report wording with no Claude call; reports count against the visitor\'s day and the site cap', async () => {
    const W = world(); openSite(W); calls.ai = 0;
    for (let i = 0; i < 5; i++) { const r = await report(W, turns(3)); assert.equal(r.status, 200); assert.equal((await r.json()).report.title, 'Your Kanata Search'); }
    assert.equal(calls.ai, 5); assert.equal(W.row('hai_rl:site').value, '10'); assert.equal(W.row(visitorKey(W, 'day')).value, '5');
    const r = await report(W, turns(3)); const j = await r.json();
    assert.equal(r.status, 429); assert.equal(j.limit, 'report'); assert.equal(calls.ai, 5);
    assert(/^I’ve prepared quite a few reports already, so I need to pause before making another\. Please try again in about (\d+ minutes|an hour), or contact Narges directly and she’ll be glad to help\.$/.test(j.text), j.text);
    const D = world(); D.set('hai_rl:site', 300, Date.now() + H);
    const s = await report(D, turns(2)); const sj = await s.json();
    assert.equal(s.status, 429); assert.equal(sj.limit, 'site'); assert(sj.text.indexOf('I can’t prepare reports right now.') === 0, sj.text);
  });

  await check('HAI rate limit: /api/chat/report/deliver — normal delivery unchanged (200 {ok:true}, one KV put, one inquiry, one email); 4th in an hour from one visitor is a 429 with no KV write, inquiry or email', async () => {
    const W = world(); calls.resend = 0;
    for (let i = 0; i < 3; i++) { const r = await deliver(W, 'smoke-hai-rate-' + i + '@nrgtech.ca'); assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true }); }
    assert.equal(W.kvPuts.length, 3); assert(W.kvPuts.every((k) => k.indexOf('report_pdf:') === 0)); assert.equal(W.inquiries(), 3); assert.equal(calls.resend, 3);
    const r = await deliver(W, 'smoke-hai-rate-9@nrgtech.ca'); const j = await r.json();
    assert.equal(r.status, 429); assert.equal(j.limit, 'dhour'); assert.equal(W.kvPuts.length, 3); assert.equal(W.inquiries(), 3); assert.equal(calls.resend, 3);
    assert(/^I’ve prepared quite a few reports already, so I need to pause before making another\. Please try again in about (\d+ minutes|an hour), or contact Narges directly and she’ll be glad to help\.$/.test(j.text), j.text);
    assert.equal(j.link.label, 'Book a call with Narges');
    assert(W.keys('hai_rl:to:').every((k) => /^hai_rl:to:[0-9a-f]{16}$/.test(k) && k.indexOf('nrgtech') === -1), 'recipient kept only as a hash');
  });

  await check('HAI rate limit: deliver — 3 a day per recipient address (across visitors), 10 a day per visitor, 50 a day site-wide; uploads over 3,000,000 base64 chars are refused as too_large, real-size ones pass', async () => {
    const W = world(); const now = Date.now();
    for (let i = 0; i < 3; i++) assert.equal((await deliver(W, 'Smoke-HAI-Rate-To@nrgtech.ca', { ip: '198.51.100.' + (10 + i) })).status, 200);
    let r = await deliver(W, 'smoke-hai-rate-to@nrgtech.ca', { ip: '198.51.100.99' }); let j = await r.json();
    assert.equal(r.status, 429); assert.equal(j.limit, 'to', 'the same address, any case, from a fourth visitor');
    const V = world();
    await deliver(V, 'smoke-hai-rate-v0@nrgtech.ca'); V.set(visitorKey(V, 'dday'), 10, now + 20 * H);
    r = await deliver(V, 'smoke-hai-rate-v1@nrgtech.ca'); j = await r.json();
    assert.equal(r.status, 429); assert.equal(j.limit, 'dday'); assert(j.text.indexOf('about 20 hours') !== -1, j.text);
    const S = world(); S.set('hai_rl:dsite', 50, now + 6 * H);
    r = await deliver(S, 'smoke-hai-rate-s@nrgtech.ca'); j = await r.json();
    assert.equal(r.status, 429); assert.equal(j.limit, 'dsite'); assert.equal(S.kvPuts.length, 0);
    assert.equal(j.text, 'I can’t prepare reports right now. Please try again in about 6 hours, or contact Narges directly and she’ll be glad to help.');
    const Z = world();
    r = await deliver(Z, 'smoke-hai-rate-z@nrgtech.ca', {}, { pdfBase64: 'A'.repeat(3000001) });
    assert.equal(r.status, 400); assert.deepEqual(await r.json(), { error: 'too_large' }); assert.equal(Z.kvPuts.length, 0); assert.equal(Z.limiterWrites(), 0);
    assert.equal((await deliver(Z, 'smoke-hai-rate-z@nrgtech.ca', {}, { pdfBase64: 'A'.repeat(829252) })).status, 200, 'the measured worst-case report (829,252 base64 chars) passes');
  });

  await check('HAI rate limit: token-cost guard on chat and report — assistant turns keep their first 2,000 chars, history capped at 24,000 chars dropping the oldest turns first, latest user turn intact, history starts with a user turn', async () => {
    const big = []; for (let i = 0; i < 20; i++) { big.push({ role: 'user', content: 'U' + i + ' ' + 'u'.repeat(400) }); big.push({ role: 'assistant', content: 'A' + i + ' ' + 'a'.repeat(7000) }); }
    big.push({ role: 'user', content: 'LAST ' + 'z'.repeat(490) });
    const t = T.haiTrimHistory(big.map((m) => Object.assign({}, m)));
    assert(t.every((m) => m.role !== 'assistant' || m.content.length <= 2000)); assert(t.filter((m) => m.role === 'assistant').every((m) => /^A\d+ a/.test(m.content)), 'kept the start');
    assert(t.reduce((a, m) => a + m.content.length, 0) <= 24000); assert.equal(t[t.length - 1].content, big[big.length - 1].content); assert.equal(t[0].role, 'user');
    assert.equal(t[t.length - 2].content.slice(0, 4), 'A19 ', 'newest turns kept'); assert(t.length < big.length, 'oldest dropped');
    const short = turns(5); assert.deepEqual(T.haiTrimHistory(short.map((m) => Object.assign({}, m))), short, 'small histories untouched');
    const W = world(); calls.ai = 0;
    await chat(W, big);
    const sent = calls.aiBodies[calls.aiBodies.length - 1].messages;
    assert(sent.reduce((a, m) => a + m.content.length, 0) <= 24000 && sent[sent.length - 1].content === big[big.length - 1].content && sent.every((m) => m.role !== 'assistant' || m.content.length <= 2000), 'chat: Claude got the trimmed history');
    assert.equal(haiCount(W), 0, 'a trimmed long chat is not a new chat');
    await report(W, big);
    const rep = calls.aiBodies[calls.aiBodies.length - 1].messages[0].content;
    assert(rep.length < 24000 + 2000 && rep.indexOf('LAST ') !== -1 && rep.indexOf('U0 ') === -1, 'report: trimmed transcript (' + rep.length + ' chars)');
  });

  await check('HAI rate limit: visitor keys — IPv4 as is, IPv6 per /64 (rotating inside one /64 does not escape), IPv4-mapped IPv6 = the IPv4; wait wording', async () => {
    assert.equal(T.haiRateIpKey('203.0.113.7'), '203.0.113.7');
    assert.equal(T.haiRateIpKey('2001:db8:abcd:12::1'), '2001:db8:abcd:12::/64');
    assert.equal(T.haiRateIpKey('2001:0db8:abcd:0012:ffff:1:2:3'), '2001:db8:abcd:12::/64');
    assert.equal(T.haiRateIpKey('2001:db8::5'), '2001:db8:0:0::/64');
    assert.notEqual(T.haiRateIpKey('2001:db8:abcd:13::1'), T.haiRateIpKey('2001:db8:abcd:12::1'));
    assert.equal(T.haiRateIpKey('::ffff:198.51.100.9'), '198.51.100.9');
    assert.equal(T.haiRateIpKey(''), 'unknown'); assert.equal(T.haiRateIpKey(null), 'unknown');
    const W = world();
    for (let i = 0; i < 20; i++) await chat(W, turns(2), { ip: '2001:db8:abcd:12::' + (i + 1).toString(16) });
    assert.equal((await chat(W, turns(2), { ip: '2001:db8:abcd:12:aaaa::9' })).status, 429);
    assert.equal((await chat(W, turns(2), { ip: '2001:db8:abcd:99::1' })).status, 200);
    assert.deepEqual([T.haiRateWait(1), T.haiRateWait(60), T.haiRateWait(61), T.haiRateWait(599), T.haiRateWait(3600), T.haiRateWait(5400), T.haiRateWait(86400)], ['a minute', 'a minute', '2 minutes', '10 minutes', 'an hour', '2 hours', '24 hours']);
  });

  // ---- the chat UIs in a small fake DOM ----
  class El {
    constructor(tag) { this.tagName = String(tag || 'div').toUpperCase(); this.children = []; this.parentNode = null; this.style = {}; this.attrs = {}; this.listeners = {}; this.id = ''; this.className = ''; this.innerHTML = ''; this.textContent = ''; this.value = ''; this.disabled = false;
      this.offsetHeight = 0; this.scrollHeight = 0; this.scrollTop = 0; this.dataset = {}; const cls = new Set(); this.classList = { add: (c) => cls.add(c), remove: (c) => cls.delete(c), toggle() {}, contains: (c) => cls.has(c) }; }
    // Like a browser: setting textContent replaces the children and makes the escaped innerHTML (escapeHtml relies on it).
    get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); }
    set textContent(v) { this._text = String(v == null ? '' : v); this.children = []; this.innerHTML = this._text.split('&').join('&amp;').split('<').join('&lt;').split('>').join('&gt;'); }
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; }
    insertBefore(c) { return this.appendChild(c); }
    remove() { if (this.parentNode) { const p = this.parentNode; p.children = p.children.filter((x) => x !== this); this.parentNode = null; } }
    get lastElementChild() { return this.children[this.children.length - 1] || null; }
    get lastChild() { return this.lastElementChild; }
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
    removeEventListener() {}
    fire(t, ev) { for (const f of this.listeners[t] || []) f(Object.assign({ preventDefault() {}, stopPropagation() {}, key: '', shiftKey: false, target: this }, ev || {})); }
    querySelector() { return null; } querySelectorAll() { return []; }
    getBoundingClientRect() { return { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 }; }
    setAttribute(k, v) { this.attrs[k] = v; } getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; } removeAttribute(k) { delete this.attrs[k]; }
    focus() {} blur() {} scrollIntoView() {} closest() { return null; } contains() { return false; }
  }
  function fakePdf() { const noop = () => {}; return { internal: { pageSize: { getWidth: () => 612, getHeight: () => 792 }, getCurrentPageInfo: () => ({ pageNumber: 1 }) },
    addPage: noop, circle: noop, getTextWidth: () => 10, line: noop, lines: noop, rect: noop, roundedRect: noop, save: noop, setDrawColor: noop, setFillColor: noop, setFont: noop, setFontSize: noop, setLineWidth: noop, setTextColor: noop,
    splitTextToSize: (t) => [String(t)], text: noop, output: () => 'data:application/pdf;filename=generated.pdf;base64,JVBERi0xLjQK' }; }
  function runPage(html, marker) {
    const lower = html.toLowerCase(); let i = 0, body = null;
    while ((i = lower.indexOf('<script', i)) !== -1) { const gt = lower.indexOf('>', i); const end = lower.indexOf('</script', gt); const b = html.slice(gt + 1, end); i = end + 8; if (b.indexOf(marker) !== -1) { body = b; break; } }
    assert(body, 'script with ' + marker + ' not found');
    const roots = {};
    const find = (el, id) => { if (el.id === id) return el; for (const c of el.children) { const f = find(c, id); if (f) return f; } return null; };
    const getById = (id) => { for (const k in roots) { const f = find(roots[k], id); if (f) return f; } if (id === 'typing-indicator') return null; const el = new El(/input|email|name|phone/.test(id) ? 'input' : 'div'); el.id = id; roots[id] = el; return el; };
    const requests = []; const queue = {};
    const document = { getElementById: getById, querySelector: () => null, querySelectorAll: () => [], createElement: (t) => new El(t), addEventListener() {}, body: new El('body'), documentElement: new El('html'), activeElement: null, visibilityState: 'visible' };
    const window = { scrollY: 0, innerHeight: 800, scrollTo() {}, addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), location: { search: '', href: 'https://ottawaidealhomes.ca/' }, jspdf: { jsPDF: function () { return fakePdf(); } } };
    const pctx = { document, window, console: { log() {}, error() {}, warn() {} }, setTimeout, clearTimeout, requestAnimationFrame: (f) => setTimeout(f, 0), URLSearchParams, history: { replaceState() {} }, JSON, Promise, Error,
      fetch: (u, init) => { requests.push({ url: u, body: JSON.parse(init.body) }); const r = (queue[u] || []).shift() || { status: 500, body: {} }; return Promise.resolve({ status: r.status, ok: r.status >= 200 && r.status < 300, json: () => Promise.resolve(r.body) }); } };
    pctx.globalThis = pctx; vm.createContext(pctx);
    new vm.Script(body, { filename: marker + '.js' }).runInContext(pctx);
    return { el: getById, requests, respond: (url, status, b) => { (queue[url] = queue[url] || []).push({ status, body: b }); } };
  }
  const tick = () => new Promise((r) => setTimeout(r, 20));
  const LIMITED = { error: 'rate_limited', limit: 'burst', retryAfter: 420, text: 'You’ve sent quite a few messages in a short time, so I need a quick pause. Please try again in about 7 minutes, or contact Narges directly and she’ll be glad to help.', link: { label: 'Book a call with Narges', url: 'https://calendly.com/ottawaidealhomes/consultation?a1=Question%20from%20the%20HAI%20chat' } };
  const findA = (el) => { if (el.tagName === 'A') return el; for (const c of el.children) { const f = findA(c); if (f) return f; } return null; };

  await check('HAI rate limit UI: the HAI page shows the 429 message and a "Book a call with Narges" link in place (not as an error), and the refused question leaves the history', async () => {
    const P = runPage(T.renderChatPage(T.FALLBACK_CHROME), 'function haiRateLimitedTurn(rl)');
    const tr = P.el('transcript'), input = P.el('composer-input'), form = P.el('composer-form');
    P.respond('/api/chat', 429, LIMITED); input.value = 'Homes in Kanata?'; form.fire('submit'); await tick();
    const last = tr.children.filter((c) => /turn-assistant/.test(c.className)).pop();
    assert(last && last.innerHTML.indexOf('Please try again in about 7 minutes, or contact Narges directly') !== -1, 'message shown: ' + (last && last.innerHTML));
    assert(!/turn-error/.test(last.className), 'shown as HAI talking, not as an error');
    const a = findA(last); assert(a, 'link shown'); assert.equal(a.href, LIMITED.link.url); assert.equal(a.textContent, 'Book a call with Narges'); assert.equal(a.target, '_blank');
    assert(!tr.children.some((c) => c.id === 'typing-indicator'), 'typing dots removed'); assert.equal(P.el('composer-send').disabled, false, 'composer usable again');
    P.respond('/api/chat', 200, { text: 'Sure — here are some ideas.', listings: null }); input.value = 'Try again'; form.fire('submit'); await tick();
    assert.deepEqual(P.requests[1].body.messages.map((m) => m.role + ':' + m.content), ['user:Try again'], 'the refused question was taken out of the history');
    assert(tr.children.filter((c) => /turn-assistant/.test(c.className)).pop().innerHTML.indexOf('Sure — here are some ideas.') !== -1, 'normal replies unchanged');
    P.respond('/api/chat', 500, {}); input.value = 'x'; form.fire('submit'); await tick();
    const errTurn = tr.children.filter((c) => /turn-assistant/.test(c.className)).pop(); assert(/turn-error/.test(errTurn.className) && errTurn.innerHTML.indexOf('Something went wrong') !== -1, 'other errors unchanged');
  });

  await check('HAI rate limit UI: the report form shows a 429 from /api/chat/report or /deliver as HAI\'s message (in ink) with the booking link; success and other errors unchanged', async () => {
    const P = runPage(T.renderChatPage(T.FALLBACK_CHROME), 'function haiGateJson(r)');
    P.respond('/api/chat', 200, { text: 'Hello' }); P.el('composer-input').value = 'Hi'; P.el('composer-form').fire('submit'); await tick();
    const err = P.el('pdf-gate-err'), form = P.el('pdf-gate-form');
    P.el('pdf-gate-name').value = 'Smoke Test'; P.el('pdf-gate-email').value = 'smoke-hai-rate-ui@nrgtech.ca'; P.el('pdf-gate-phone').value = '';
    const REP = Object.assign({}, LIMITED, { limit: 'report', text: 'I’ve prepared quite a few reports already, so I need to pause before making another. Please try again in about 40 minutes, or contact Narges directly and she’ll be glad to help.' });
    P.respond('/api/chat/report', 429, REP); form.fire('submit'); await tick();
    assert.equal(err.style.display, ''); assert.equal(err.children[0].textContent, REP.text); assert.equal(err.children[0].style.color, '#1d1d1f', 'not shown in error red');
    let a = findA(err); assert(a && a.href === REP.link.url && a.textContent === 'Book a call with Narges', 'link shown');
    assert(!P.requests.some((q) => q.url === '/api/chat/report/deliver'), 'no upload after a refused report');
    assert.equal(P.el('pdf-gate-submit').disabled, false);
    const DEL = Object.assign({}, LIMITED, { limit: 'dhour', text: 'I’ve prepared quite a few reports already, so I need to pause before making another. Please try again in about 55 minutes, or contact Narges directly and she’ll be glad to help.' });
    P.respond('/api/chat/report', 200, { report: { title: 'T', sections: [] } }); P.respond('/api/chat/report/deliver', 429, DEL); form.fire('submit'); await tick();
    assert.equal(err.children[0].textContent, DEL.text); a = findA(err); assert(a && a.href === DEL.link.url);
    P.respond('/api/chat/report', 200, { report: { title: 'T', sections: [] } }); P.respond('/api/chat/report/deliver', 500, { error: 'x' }); form.fire('submit'); await tick();
    assert.equal(err.textContent, 'Something went wrong - please try again.', 'other errors unchanged'); assert.equal(err.children.length, 0);
    P.respond('/api/chat/report', 200, { report: { title: 'T', sections: [] } }); P.respond('/api/chat/report/deliver', 200, { ok: true }); form.fire('submit'); await tick();
    assert.equal(P.el('pdf-gate-success').style.display, '', 'success unchanged'); assert.equal(P.el('pdf-gate-success-email').textContent, 'smoke-hai-rate-ui@nrgtech.ca');
  });

  await check('HAI rate limit UI: the Resource Hub ask box shows the 429 message and booking link in place and drops the refused question from the history', async () => {
    const P = runPage(T.renderResourceHubPage(T.FALLBACK_CHROME, 'buyers-guide'), 'function haiRhRateLimited(rl)');
    const box = P.el('rh-ask-messages'), input = P.el('rh-ask-input'), form = P.el('rh-ask-form');
    P.respond('/api/chat', 429, LIMITED); input.value = 'What is a home inspection?'; form.fire('submit'); await tick();
    const last = box.children[box.children.length - 1];
    assert(/assistant/.test(last.className) && last._text === LIMITED.text, 'message shown: ' + last._text);
    const a = findA(last); assert(a && a.href === LIMITED.link.url && a.textContent === 'Book a call with Narges', 'link shown');
    P.respond('/api/chat', 200, { text: 'An inspection checks the home.' }); input.value = 'Again'; form.fire('submit'); await tick();
    assert.deepEqual(P.requests[1].body.messages.map((m) => m.role + ':' + m.content), ['user:Again'], 'the refused question was taken out of the history');
    assert.equal(box.children[box.children.length - 1].textContent, 'An inspection checks the home.');
  });
  if (ctx.__parallel) console.log('  INFO  HAI rate limit parallel: 60 requests -> ' + ctx.__parallel.ok + ' answered, ' + ctx.__parallel.refused + ' refused (read-then-write control let ' + ctx.__parallel.naive + ' through)');
};
