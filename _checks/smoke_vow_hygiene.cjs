// VOW hygiene (2026-11-29): checks for _checks/patch_vow_hygiene.py (spec OIH/Admin-Redesign/ux/2026-11-29-vow-hygiene-
// spec.md, test cases T1-T20). Run only when the add-on is applied; otherwise one SKIP line. Offline: KV and D1 are
// in-memory stand-ins, Resend / SimplyRETS / Follow Up Boss are stubbed; no email is sent. Test addresses @nrgtech.ca.
'use strict';
module.exports = async function vowHygieneSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('VOW-HYGIENE:BEGIN server') === -1) {
    console.log('  SKIP  VOW hygiene: not applied to this worker.js (see _checks/patch_vow_hygiene.py)');
    return;
  }
  const NAMES = ['handleVowRegister', 'handleVowLogin', 'handleVowSetPassword', 'handleVowForgot', 'vowSameOriginJson', 'handleVowVerifySend', 'handleVowVerify', 'handleVowChangeEmail', 'handleVowSessionCheck', 'handleVowResetPassword', 'handleVowResetWithToken',
    'handleHomeEvaluation', 'handleHomeEvaluationConfirm', 'handleSearchResults', 'handleGetListing', 'handleListingPhotos', 'handleClientDashboard', 'vowEmailVerified', 'vowMaskEmail', 'vowSendAllowed',
    'renderVowVerifyPage', 'renderHomeEvalConfirmPage', 'renderVowAccessPage', 'renderClientPortalPage', 'renderSearchPage', 'renderHomeEvaluationPage', 'FALLBACK_CHROME', 'VOW_VERIFY_CLIENT_JS', 'VOW_VERIFY_PAGE_JS', 'hashPassword', 'vowResetKey', 'sha256Hex'];
  const load = (code) => {
    const c = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, structuredClone,
      btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: { match: async () => undefined, put: async () => {} } } };
    c.globalThis = c; vm.createContext(c);
    new vm.Script(code.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(c);
    return c;
  };
  const ctx = load(src); const T = ctx.__T;

  // ---- in-memory KV + D1 (just the statements these paths use) ----
  function world(opts) {
    opts = opts || {};
    const kv = new Map(); const kvPuts = []; const app = new Map(); const inquiries = []; const activity = []; const mails = []; const sql = [];
    const KV = { async get(k) { return kv.has(k) ? kv.get(k) : null; }, async put(k, v) { kvPuts.push(k); kv.set(k, v); }, async delete(k) { kv.delete(k); }, async list() { return { keys: [] }; } };
    const D1 = { prepare(q) { let a = []; const st = { bind(...b) { a = b; return st; },
      async first() { sql.push(q);
        if (opts.d1Fail && opts.d1Fail(q)) throw new Error('D1 down');
        if (/FROM app_state WHERE key = \?/.test(q)) { const r = app.get(a[0]); return r ? { value: r.value, expires_at: r.expires_at } : null; }
        if (/INSERT INTO app_state \(key, value, expires_at, updated_at\) VALUES \(\?, '1'/.test(q)) {
          const [key, exp, now] = a; const r = app.get(key);
          if (!r || r.expires_at == null || r.expires_at < now) app.set(key, { value: '1', expires_at: exp }); else app.set(key, { value: String((parseInt(r.value, 10) || 0) + 1), expires_at: r.expires_at });
          return { value: app.get(key).value }; }
        if (/FROM inquiry_activity WHERE lower\(email\) = \? AND type = 'vow_password_reset'/.test(q)) return activity.find((x) => x.email === a[0] && x.type === 'vow_password_reset') || null;
        if (/FROM mailbox_messages WHERE direction = 'inbound'/.test(q)) return (opts.inbound || []).includes(a[0]) ? { id: 1 } : null;
        if (/FROM inquiries WHERE lower\(email\) = \? AND category != 'vow_registration' AND created_at < \?/.test(q)) return (opts.priorInquiry || []).includes(a[0]) ? { id: 1, t: 1 } : null; // VOW-Q1-KNOWN (option a+)
        return null; },
      async run() { sql.push(q);
        if (opts.d1Fail && opts.d1Fail(q)) throw new Error('D1 down');
        if (/^INSERT INTO app_state \(key, value, expires_at, updated_at\) VALUES \(\?, \?, \?, \?\)/.test(q)) { app.set(a[0], { value: a[1], expires_at: a[2] }); return { meta: { changes: 1 } }; }
        if (/^UPDATE app_state SET value = \?, updated_at = \? WHERE key = \? AND value = \?/.test(q)) { const r = app.get(a[2]); if (r && r.value === a[3]) { r.value = a[0]; return { meta: { changes: 1 } }; } return { meta: { changes: 0 } }; }
        if (/^DELETE FROM app_state WHERE key = \?/.test(q)) { app.delete(a[0]); return { meta: {} }; }
        if (/^DELETE FROM app_state WHERE key LIKE 'vow:verify:%' AND json_extract/.test(q)) { for (const [k, r] of app) if (k.indexOf('vow:verify:') === 0 && JSON.parse(r.value).email === a[0]) app.delete(k); return { meta: {} }; }
        if (/^INSERT INTO inquiries /.test(q)) { inquiries.push({ id: inquiries.length + 1, category: a[0], name: a[1], email: a[2], created_at: a[7], args: a }); return { meta: { last_row_id: inquiries.length, changes: 1 } }; }
        if (/^UPDATE inquiries SET email = \?/.test(q)) { for (const r of inquiries) if (String(r.email).toLowerCase() === a[1] && ['vow_registration', 'home_evaluation'].includes(r.category) && r.created_at >= a[2]) r.email = a[0]; return { meta: {} }; }
        if (/^INSERT INTO inquiry_activity/.test(q)) { activity.push({ email: a[1], type: a[2], detail: a[3] }); return { meta: { last_row_id: activity.length } }; }
        return { meta: { changes: 1, last_row_id: 1 } }; },
      async all() { sql.push(q); return { results: [] }; } }; return st; } };
    const env = { BLOG_KV: KV, OIH_DB: D1, RESEND_API_KEY: 're_smoke', ANTHROPIC_API_KEY: 'k', SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's' };
    return { env, kv, kvPuts, app, inquiries, activity, mails, sql };
  }
  const CLOSED = { listingId: 'X14141344', mlsId: 249855138, listPrice: 849900, address: { full: '5607 Trudeau Avenue', city: 'Orleans' }, mls: { status: 'Closed', statusText: 'Sold', daysOnMarket: 22 },
    sales: { closePrice: 822000, closeDate: '2027-03-01T00:00:00Z' }, property: { type: 'RES', bedrooms: 4 }, geo: { lat: 45.4, lng: -75.7 }, photos: ['https://img/1.jpg'] };
  let W = null; let resendFails = false;
  ctx.fetch = async (u, o) => {
    const url = String(u);
    if (url.indexOf('api.resend.com') !== -1) { if (resendFails) return new Response('down', { status: 500 }); const b = JSON.parse(o.body); W.mails.push({ to: b.to[0], subject: b.subject, html: b.html }); return new Response('{"id":"r1"}'); }
    if (url.indexOf('api.simplyrets.com/properties/') !== -1) return new Response(JSON.stringify(CLOSED));
    if (url.indexOf('api.simplyrets.com/properties?') !== -1) return new Response(JSON.stringify(url.indexOf('status=Closed') !== -1 ? [CLOSED] : []));
    return new Response('{}');
  };
  const cookieOf = (r) => { const c = r.headers.get('set-cookie') || ''; const m = /vow_session=([^;]*)/.exec(c); return m && m[1] ? 'vow_session=' + m[1] : null; };
  const call = async (fn, path, { method = 'GET', body, cookie, ip = '203.0.113.7', headers } = {}) => {
    const h = { 'CF-Connecting-IP': ip }; if (cookie) h.cookie = cookie; if (body) h['content-type'] = 'application/json'; Object.assign(h, headers || {});
    const r = await T[fn](new Request('https://ottawaidealhomes.ca' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), W.env);
    const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch (e) { j = null; }
    return { r, status: r.status, j, text, cookie: cookieOf(r) };
  };
  const register = (email, extra) => call('handleVowRegister', '/api/vow/register', { method: 'POST', body: Object.assign({ name: 'Smoke Client', email, phone: '613-555-0100', password: 'correct horse', agreedTerms: true }, extra || {}), ip: (extra && extra.ip) || '203.0.113.' + (Math.floor(Math.random() * 200) + 1) });
  const vmail = () => W.mails.filter((m) => m.html.indexOf('/vow-access/verify?token=') !== -1);
  const hemail = () => W.mails.filter((m) => m.html.indexOf('/home-evaluation/confirm?token=') !== -1);
  const tokenFrom = (mail, path) => { const m = new RegExp(path.replace(/[?]/g, '\\?') + '=([0-9a-f-]{36,64})').exec(mail.html); return m ? m[1] : null; };
  const fresh = () => { W = world(); resendFails = false; };

  await check('VOW hygiene T1: sign-up saves the account (unconfirmed) and the lead first, signs in, sends ONE verification link (D1 token, no KV for it), answers verified:false', async () => {
    fresh();
    const a = await register('smoke-hyg1@nrgtech.ca');
    assert.equal(a.status, 200); assert.equal(a.j.verified, false); assert.equal(a.j.verificationEmail, 'sent'); assert.equal(a.j.maskedEmail, 's•••@nrgtech.ca');
    assert(a.cookie, 'session cookie'); assert(W.kv.has('vow:user:smoke-hyg1@nrgtech.ca'));
    assert.deepEqual(W.inquiries.map((i) => i.category), ['vow_registration'], 'the registration lead');
    assert.equal(W.mails.length, 1); assert.equal(W.mails[0].to, 'smoke-hyg1@nrgtech.ca'); assert(tokenFrom(vmail()[0], '/vow-access/verify?token'), 'link in the email');
    assert([...W.app.keys()].some((k) => k.indexOf('vow:verify:') === 0), 'token stored in D1');
    assert.deepEqual(W.kvPuts.filter((k) => k.indexOf('vow:user:') !== 0 && k.indexOf('vow:session:') !== 0), [], 'no other KV writes');
    assert.equal(await T.vowEmailVerified(W.env, 'smoke-hyg1@nrgtech.ca'), false);
    const inside = await register('smoke-hyg1b@nrgtech.ca', { context: 'home_evaluation' });
    assert.equal(inside.j.verificationEmail, 'skipped'); assert.equal(W.mails.length, 1, 'inside Home Evaluation no generic email');
  });
  await check('VOW hygiene T2/T3/T6/T7: unconfirmed -> 403 email_unverified on the sold search and the popup (no price, no photos); Send -> link -> confirmed + signed in on that device -> sold data', async () => {
    fresh();
    const a = await register('smoke-hyg2@nrgtech.ca');
    const s403 = await call('handleSearchResults', '/search/api/results?transactionType=sold', { cookie: a.cookie });
    assert.equal(s403.status, 403); assert.equal(s403.j.error, 'email_unverified'); assert.equal(s403.j.maskedEmail, 's•••@nrgtech.ca');
    const l403 = await call('handleGetListing', '/search/api/listing?mlsId=249855138', { cookie: a.cookie });
    assert.equal(l403.status, 403); assert(l403.text.indexOf('822000') === -1 && l403.text.indexOf('Trudeau') === -1, 'no sold data');
    assert.equal((await call('handleListingPhotos', '/search/api/listing-photos?mlsId=249855138', { cookie: a.cookie })).status, 401);
    const sess = await call('handleVowSessionCheck', '/api/vow/session', { cookie: a.cookie });
    assert.equal(sess.j.emailVerified, false); assert.equal(sess.r.headers.get('cache-control'), 'no-store');
    const tok = tokenFrom(vmail()[0], '/vow-access/verify?token');
    // 2026-11-29 (QA fix 1): opened in the browser that asked for it (its session cookie) -> confirmed and signed in
    // again on a fresh session; the old token is over (the browser takes the new cookie).
    const v = await call('handleVowVerify', '/api/vow/verify', { method: 'POST', body: { token: tok }, cookie: a.cookie });
    assert.equal(v.j.state, 'ok'); assert(v.cookie && v.cookie !== a.cookie, 'signs in again (fresh session) in the browser that asked');
    assert(W.activity.some((x) => x.type === 'vow_email_verified' && x.email === 'smoke-hyg2@nrgtech.ca'), 'activity line for Narges');
    assert.equal((await call('handleVowSessionCheck', '/api/vow/session', { cookie: v.cookie })).j.emailVerified, true, 'the new session is confirmed');
    const oldS = await call('handleVowSessionCheck', '/api/vow/session', { cookie: a.cookie });
    assert.equal(oldS.j.loggedIn, false, 'the pre-click token is over'); assert.equal(oldS.j.signedOut, undefined, 'same browser: no "password changed" line');
    const ok = await call('handleSearchResults', '/search/api/results?transactionType=sold', { cookie: v.cookie });
    assert.equal(ok.status, 200); assert(ok.j.listings.some((l) => l.closePrice === 822000));
    assert.equal(JSON.parse((await call('handleGetListing', '/search/api/listing?mlsId=249855138', { cookie: v.cookie })).text).listing.closePrice, 822000);
    assert.equal((await call('handleVowVerify', '/api/vow/verify', { method: 'POST', body: { token: tok } })).j.state, 'already', 'used link, account confirmed');
    assert.equal((await call('handleVowVerify', '/api/vow/verify', { method: 'POST', body: { token: 'f'.repeat(64) } })).j.state, 'invalid');
  });
  await check('VOW hygiene T6: expired link -> "expired"; a D1 failure while confirming spends nothing ("error", token still unused)', async () => {
    fresh();
    const a3 = await register('smoke-hyg3@nrgtech.ca');
    const tok = tokenFrom(vmail()[0], '/vow-access/verify?token');
    const key = 'vow:verify:' + (await T.sha256Hex(new TextEncoder().encode(tok)));
    const rec = JSON.parse(W.app.get(key).value);
    W.app.get(key).value = JSON.stringify(Object.assign({}, rec, { exp: Date.now() - 1 }));
    assert.equal((await call('handleVowVerify', '/api/vow/verify', { method: 'POST', body: { token: tok }, cookie: a3.cookie })).j.state, 'expired');
    W.app.get(key).value = JSON.stringify(rec);
    const realD1 = W.env.OIH_DB;
    W.env.OIH_DB = { prepare(q) { const st = realD1.prepare(q); if (/^INSERT INTO app_state \(key, value, expires_at, updated_at\) VALUES \(\?, \?, \?, \?\)/.test(q)) return { bind() { return { async run() { throw new Error('D1 down'); } }; } }; return st; } };
    const e = await call('handleVowVerify', '/api/vow/verify', { method: 'POST', body: { token: tok }, cookie: a3.cookie });
    W.env.OIH_DB = realD1;
    assert.equal(e.j.state, 'error'); assert(!JSON.parse(W.app.get(key).value).usedAt, 'token not spent'); assert.equal(await T.vowEmailVerified(W.env, 'smoke-hyg3@nrgtech.ca'), false);
    assert.equal((await call('handleVowSessionCheck', '/api/vow/session', { cookie: a3.cookie })).j.loggedIn, true, 'a failed confirmation ends no session');
    assert.equal((await call('handleVowVerify', '/api/vow/verify', { method: 'POST', body: { token: tok }, cookie: a3.cookie })).j.state, 'ok', 'the same link works once D1 is back (still the same browser)');
  });
  await check('VOW hygiene T8/V7: 60 s cooldown and 5 sends/24 h per account, 5/h per address, 20/h per IP, 5 sign-ups/h per IP (the lead is still recorded)', async () => {
    fresh();
    const a = await register('smoke-hyg4@nrgtech.ca');
    const again = await call('handleVowVerifySend', '/api/vow/verify/send', { method: 'POST', body: {}, cookie: a.cookie });
    assert.equal(again.status, 429, 'second send inside 60 s'); assert(again.j.retryAfter > 0 && again.j.retryAfter <= 60);
    let n = 1;
    for (let i = 0; i < 6; i++) { W.app.delete('vow:vrl:cool:smoke-hyg4@nrgtech.ca'); W.app.delete('vow:vrl:to:smoke-hyg4@nrgtech.ca'); const r = await call('handleVowVerifySend', '/api/vow/verify/send', { method: 'POST', body: {}, cookie: a.cookie }); if (r.status === 200) n++; }
    assert.equal(n, 5, 'five a day per account'); assert.equal(W.mails.length, 5);
    fresh();
    for (let i = 0; i < 5; i++) assert.equal((await T.vowSendAllowed(new Request('https://x/', { headers: { 'CF-Connecting-IP': '198.51.100.' + i } }), W.env, 'smoke-target@nrgtech.ca', { account: false })).ok, true);
    assert.equal((await T.vowSendAllowed(new Request('https://x/', { headers: { 'CF-Connecting-IP': '198.51.100.9' } }), W.env, 'smoke-target@nrgtech.ca', { account: false })).ok, false, 'sixth to one address in an hour');
    for (let i = 0; i < 20; i++) await T.vowSendAllowed(new Request('https://x/', { headers: { 'CF-Connecting-IP': '198.51.100.250' } }), W.env, 'smoke-ip' + i + '@nrgtech.ca', { account: false });
    assert.equal((await T.vowSendAllowed(new Request('https://x/', { headers: { 'CF-Connecting-IP': '198.51.100.250' } }), W.env, 'smoke-ip99@nrgtech.ca', { account: false })).ok, false, '21st from one IP');
    fresh();
    for (let i = 0; i < 5; i++) assert.equal((await register('smoke-reg' + i + '@nrgtech.ca', { ip: '192.0.2.5' })).status, 200);
    const sixth = await register('smoke-reg9@nrgtech.ca', { ip: '192.0.2.5' });
    assert.equal(sixth.status, 429); assert(!W.kv.has('vow:user:smoke-reg9@nrgtech.ca'), 'no account'); assert.equal(W.inquiries.filter((i) => i.email === 'smoke-reg9@nrgtech.ca').length, 1, 'the lead is still recorded');
  });
  await check('VOW hygiene T20: a rate-counter failure sends nothing (fail closed) and never drops a lead', async () => {
    fresh();
    W = world({ d1Fail: (q) => /VALUES \(\?, '1'/.test(q) });
    const a = await register('smoke-hyg5@nrgtech.ca', { ip: '192.0.2.77' });
    assert.equal(a.status, 429, 'cannot count sign-ups: no account'); assert.equal(W.inquiries.length, 1, 'lead recorded'); assert.equal(W.mails.length, 0);
  });
  await check('VOW hygiene T9/V6: change a mistyped email while unconfirmed: account and session move, old links die, recent leads follow, Narges sees why, new link to the new address; taken / confirmed / limit refused', async () => {
    fresh();
    const a = await register('smoke-typo@nrgtech.ca');
    const oldTok = tokenFrom(vmail()[0], '/vow-access/verify?token');
    const c = await call('handleVowChangeEmail', '/api/vow/change-email', { method: 'POST', body: { newEmail: 'smoke-right@nrgtech.ca' }, cookie: a.cookie });
    assert.equal(c.status, 200); assert.equal(c.j.maskedEmail, 's•••@nrgtech.ca'); assert.equal(c.j.sent, true);
    assert(!W.kv.has('vow:user:smoke-typo@nrgtech.ca') && JSON.parse(W.kv.get('vow:user:smoke-right@nrgtech.ca')).email === 'smoke-right@nrgtech.ca');
    assert.equal((await call('handleVowSessionCheck', '/api/vow/session', { cookie: a.cookie })).j.email, 'smoke-right@nrgtech.ca', 'session re-pointed');
    assert.equal((await call('handleVowVerify', '/api/vow/verify', { method: 'POST', body: { token: oldTok } })).j.state, 'invalid', 'old link dead');
    assert.equal(W.inquiries[0].email, 'smoke-right@nrgtech.ca', 'the lead follows'); assert(W.activity.some((x) => x.type === 'vow_email_changed' && /smoke-typo@nrgtech.ca to smoke-right@nrgtech.ca/.test(x.detail)));
    assert.equal(W.mails[W.mails.length - 1].to, 'smoke-right@nrgtech.ca');
    await register('smoke-taken@nrgtech.ca');
    assert.equal((await call('handleVowChangeEmail', '/api/vow/change-email', { method: 'POST', body: { newEmail: 'smoke-taken@nrgtech.ca' }, cookie: a.cookie })).j.error, 'taken');
    assert.equal((await call('handleVowChangeEmail', '/api/vow/change-email', { method: 'POST', body: { newEmail: 'not-an-email' }, cookie: a.cookie })).j.error, 'invalid');
    for (const e of ['smoke-r2@nrgtech.ca', 'smoke-r3@nrgtech.ca']) await call('handleVowChangeEmail', '/api/vow/change-email', { method: 'POST', body: { newEmail: e }, cookie: a.cookie });
    assert.equal((await call('handleVowChangeEmail', '/api/vow/change-email', { method: 'POST', body: { newEmail: 'smoke-r4@nrgtech.ca' }, cookie: a.cookie })).status, 429, 'fourth change in 24 h');
    const b = await register('smoke-done@nrgtech.ca');
    const bv = await call('handleVowVerify', '/api/vow/verify', { method: 'POST', body: { token: tokenFrom(vmail()[vmail().length - 1], '/vow-access/verify?token') }, cookie: b.cookie });
    assert.equal((await call('handleVowChangeEmail', '/api/vow/change-email', { method: 'POST', body: { newEmail: 'smoke-x@nrgtech.ca' }, cookie: bv.cookie })).j.error, 'verified');
    assert.equal((await call('handleVowChangeEmail', '/api/vow/change-email', { method: 'POST', body: { newEmail: 'smoke-r3@nrgtech.ca' }, cookie: a.cookie })).j.error, 'same', 'v.change.err_same');
  });
  const evalBody = { address: '12 Smoke Street, Ottawa, ON', propertyType: 'single-family', beds: 3, baths: 2, bathsFull: 2, bathsHalf: 0, storeys: '2', condition: 'Good', basement: 'Finished', upgrades: [] };
  await check('VOW hygiene T10/T11/T12: Home Evaluation saves the lead first; unconfirmed (new OR old account) -> pending + ONE combined email; the emailed link confirms + signs in once; a confirmed account gets the direct reveal', async () => {
    fresh();
    const a = await register('smoke-he1@nrgtech.ca', { context: 'home_evaluation' });
    const r = await call('handleHomeEvaluation', '/api/home-evaluation', { method: 'POST', body: evalBody, cookie: a.cookie });
    assert.equal(r.status, 200, r.text.slice(0, 200)); assert.equal(r.j.pendingVerification, true); assert.equal(r.j.emailSent, true); assert.equal(r.j.estimate, undefined); assert.equal(r.j.soldComps, undefined);
    assert(W.inquiries.some((i) => i.category === 'home_evaluation' && i.email === 'smoke-he1@nrgtech.ca'), 'lead saved');
    assert.equal(W.mails.length, 1, 'one email in the whole journey'); const tok = tokenFrom(hemail()[0], '/home-evaluation/confirm?token');
    assert(tok, 'combined Home Evaluation link'); assert.equal(JSON.parse(W.kv.get('home_eval_pending:' + tok)).email, 'smoke-he1@nrgtech.ca', 'pending payload carries the email');
    assert(JSON.parse(W.kv.get('home_eval_pending:' + tok)).sid, 'pending payload remembers the asking browser (hash)');
    // 2026-11-29 (QA 7 + fix 1): opening confirms nothing; the tap (POST) does.
    const g0 = await call('handleHomeEvaluationConfirm', '/api/home-evaluation/confirm?token=' + tok, { cookie: a.cookie });
    assert.deepEqual(g0.j, { confirmRequired: true }, 'GET before the tap: only "confirm required"'); assert.equal(g0.cookie, null); assert.equal(await T.vowEmailVerified(W.env, 'smoke-he1@nrgtech.ca'), false);
    const c1 = await call('handleHomeEvaluationConfirm', '/api/home-evaluation/confirm', { method: 'POST', body: { token: tok }, cookie: a.cookie });
    assert(c1.cookie, 'signed in on the tap (same browser)'); assert.equal(c1.j.sid, undefined, 'sid not echoed'); assert.equal(c1.j.setPasswordUrl, undefined); assert.equal(c1.j.email, undefined, 'email not echoed'); assert(c1.j.estimate, 'estimate shown after the click');
    assert.equal(await T.vowEmailVerified(W.env, 'smoke-he1@nrgtech.ca'), true);
    const c2 = await call('handleHomeEvaluationConfirm', '/api/home-evaluation/confirm?token=' + tok);
    assert.equal(c2.cookie, null, 'later opens do not sign anyone in');
    const again = await call('handleHomeEvaluation', '/api/home-evaluation', { method: 'POST', body: evalBody, cookie: c1.cookie });
    assert.equal(again.j.pendingVerification, undefined); assert.equal(again.j.portalUrl, '/client-portal', 'confirmed: direct reveal');
    const old = await register('smoke-he-old@nrgtech.ca', { context: 'home_evaluation' });
    const u = JSON.parse(W.kv.get('vow:user:smoke-he-old@nrgtech.ca')); u.createdAt = Date.now() - 3 * 86400000; W.kv.set('vow:user:smoke-he-old@nrgtech.ca', JSON.stringify(u));
    const held = await call('handleHomeEvaluation', '/api/home-evaluation', { method: 'POST', body: evalBody, cookie: old.cookie });
    assert.equal(held.j.pendingVerification, true, 'an old unconfirmed account is held too (the 15-minute rule is gone)');
    const h = src.indexOf('async function handleHomeEvaluation(');
    const body = src.slice(h, src.indexOf('\nasync function computeHomeValueEstimate', h));
    assert(body.indexOf('recordInquiry(env, {') < body.indexOf('vowEmailVerified(env, email)'), 'lead capture must stay before the verification branch');
    assert(body.indexOf('isFreshSignup') === -1, 'the age rule is gone');
  });
  await check('VOW hygiene T13 + Q2: the confirm email fails -> lead saved, pending, emailSent:false, NO estimate or sold comps; HOME_EVAL_EMAIL_FAIL_MODE="reveal" flips to the old reveal', async () => {
    fresh();
    const a = await register('smoke-he2@nrgtech.ca', { context: 'home_evaluation' });
    resendFails = true;
    const r = await call('handleHomeEvaluation', '/api/home-evaluation', { method: 'POST', body: evalBody, cookie: a.cookie });
    assert.equal(r.j.pendingVerification, true); assert.equal(r.j.emailSent, false); assert.equal(r.j.emailError, 'failed'); assert.equal(r.j.leadSaved, true);
    assert(r.text.indexOf('"estimate"') === -1 && r.text.indexOf('soldComps') === -1, 'nothing from sold data');
    assert(W.inquiries.some((i) => i.category === 'home_evaluation'));
    assert(src.indexOf('const HOME_EVAL_EMAIL_FAIL_MODE = "no_estimate";') !== -1, 'Q2 default');
    const c2 = load(src.replace('const HOME_EVAL_EMAIL_FAIL_MODE = "no_estimate";', 'const HOME_EVAL_EMAIL_FAIL_MODE = "reveal";')); c2.fetch = ctx.fetch;
    const rr = await c2.__T.handleHomeEvaluation(new Request('https://ottawaidealhomes.ca/api/home-evaluation', { method: 'POST', headers: { cookie: a.cookie, 'content-type': 'application/json' }, body: JSON.stringify(evalBody) }), W.env);
    const jj = await rr.json(); assert.equal(jj.pendingVerification, undefined, 'reveal mode'); assert(jj.portalUrl);
    resendFails = false;
  });
  await check('VOW hygiene T16: the same password is refused on the voluntary / expired change and on reset-with-token (token not spent)', async () => {
    fresh();
    await register('smoke-pw@nrgtech.ca');
    const same = await call('handleVowResetPassword', '/api/vow/reset-password', { method: 'POST', body: { email: 'smoke-pw@nrgtech.ca', oldPassword: 'correct horse', newPassword: 'correct horse' } });
    assert.equal(same.status, 400); assert.equal(same.j.error, 'same_password');
    assert.equal((await call('handleVowResetPassword', '/api/vow/reset-password', { method: 'POST', body: { email: 'smoke-pw@nrgtech.ca', oldPassword: 'correct horse', newPassword: 'battery staple' } })).status, 200);
    const tok = 'a'.repeat(64); const key = await T.vowResetKey(tok); const rec = JSON.stringify({ email: 'smoke-pw@nrgtech.ca', exp: Date.now() + 600000, createdAt: Date.now() + 1000, redirect: '/client-portal' });
    W.app.set(key, { value: rec, expires_at: Date.now() + 86400000 });
    const r = await call('handleVowResetWithToken', '/api/vow/reset-with-token', { method: 'POST', body: { token: tok, newPassword: 'battery staple' } });
    assert.equal(r.j.error, 'same_password'); assert.equal(W.app.get(key).value, rec, 'token not spent');
    const ok = await call('handleVowResetWithToken', '/api/vow/reset-with-token', { method: 'POST', body: { token: tok, newPassword: 'new and different' } });
    assert.equal(ok.status, 200); assert.equal(await T.vowEmailVerified(W.env, 'smoke-pw@nrgtech.ca'), true, 'an emailed reset proves the address');
  });
  await check('VOW hygiene T17: an admin session alone runs the sold search and opens a sold record; admin + an unconfirmed VOW session is still allowed; HAI public chat is NOT opened by admin', async () => {
    fresh();
    W.kv.set('admin:session:adm', 'narges@ottawaidealhomes.ca'); W.kv.set('admin:user:narges@ottawaidealhomes.ca', JSON.stringify({ name: 'Narges', email: 'narges@ottawaidealhomes.ca' }));
    const s = await call('handleSearchResults', '/search/api/results?transactionType=sold', { cookie: 'admin_session=adm' });
    assert.equal(s.status, 200); assert(s.j.listings.length >= 1);
    assert.equal((await call('handleGetListing', '/search/api/listing?mlsId=249855138', { cookie: 'admin_session=adm' })).status, 200);
    const a = await register('smoke-adm@nrgtech.ca');
    assert.equal((await call('handleSearchResults', '/search/api/results?transactionType=sold', { cookie: 'admin_session=adm; ' + a.cookie })).status, 200, 'admin wins');
    const hai = src.slice(src.indexOf('VOW-HYGIENE:BEGIN hai-sold'), src.indexOf('VOW-HYGIENE:END hai-sold'));
    assert(hai.indexOf('} else if (!(await vowEmailVerified(env, vowUser.email))) {') !== -1 && hai.indexOf('message: VOW_HAI_UNVERIFIED') !== -1 && hai.indexOf('getAdminSessionUser') === -1, 'HAI sold tool checks the VOW user only (no admin)');
    assert(/const soldAllowed = !!vowUser && !vowPasswordStaleForSoldData\(vowUser\) && \(await vowEmailVerified\(env, vowUser\.email\)\);/.test(src), 'HAI home history needs a confirmed email');
  });
  await check('VOW hygiene T18 + Q1: older accounts are confirmed on their next sold view from a completed emailed reset; an email to Narges counts when VOW_INBOUND_EMAIL_PROVES_ADDRESS is on (on per Roozbeh 2026-11-30); others stay unconfirmed; no bulk email', async () => {
    fresh();
    W = world({ inbound: ['smoke-in@nrgtech.ca'], priorInquiry: ['smoke-in@nrgtech.ca'] });
    W.kv.set('vow:user:smoke-in@nrgtech.ca', JSON.stringify({ email: 'smoke-in@nrgtech.ca', createdAt: Date.now() })); // known before the account (Q1 option a)
    W.activity.push({ email: 'smoke-reset@nrgtech.ca', type: 'vow_password_reset', detail: 'x' });
    assert.equal(await T.vowEmailVerified(W.env, 'smoke-reset@nrgtech.ca'), true); assert.equal(JSON.parse(W.app.get('vow:verified:smoke-reset@nrgtech.ca').value).via, 'password_reset');
    assert.equal(await T.vowEmailVerified(W.env, 'smoke-nobody@nrgtech.ca'), false);
    // Q1 may be either value in a given build (on per Roozbeh 2026-11-30; it ships as its own step); test both.
    const ON = 'const VOW_INBOUND_EMAIL_PROVES_ADDRESS = true;', OFF = 'const VOW_INBOUND_EMAIL_PROVES_ADDRESS = false;';
    assert((src.indexOf(ON) !== -1) !== (src.indexOf(OFF) !== -1), 'exactly one Q1 constant');
    const cOff = load(src.indexOf(ON) !== -1 ? src.replace(ON, OFF) : src);
    assert.equal(await cOff.__T.vowEmailVerified(W.env, 'smoke-in@nrgtech.ca'), false, 'Q1 off');
    const cOn = load(src.indexOf(OFF) !== -1 ? src.replace(OFF, ON) : src);
    assert.equal(await cOn.__T.vowEmailVerified(W.env, 'smoke-in@nrgtech.ca'), true, 'Q1 on'); assert.equal(JSON.parse(W.app.get('vow:verified:smoke-in@nrgtech.ca').value).via, 'inbound_email');
    assert.equal(W.mails.length, 0, 'no email to anyone');
  });
  await check('VOW hygiene T5 + QA 2: unconfirmed, /api/client/dashboard answers only name, emailVerified:false and maskedEmail (no inquiries, reports, activity, meetings, favourites); confirmed = the full dashboard', async () => {
    fresh();
    const a = await register('smoke-portal@nrgtech.ca');
    const d = await call('handleClientDashboard', '/api/client/dashboard', { cookie: a.cookie });
    assert.equal(d.status, 200); assert.deepEqual(Object.keys(d.j).sort(), ['emailVerified', 'maskedEmail', 'name']); assert.equal(d.j.emailVerified, false); assert.equal(d.j.maskedEmail, 's•••@nrgtech.ca');
    assert.equal(d.r.headers.get('cache-control'), 'no-store');
    const v = await call('handleVowVerify', '/api/vow/verify', { method: 'POST', body: { token: tokenFrom(vmail()[0], '/vow-access/verify?token') }, cookie: a.cookie });
    const d2 = await call('handleClientDashboard', '/api/client/dashboard', { cookie: v.cookie });
    assert.equal(d2.j.emailVerified, true); assert(Array.isArray(d2.j.inquiries) && Array.isArray(d2.j.reports), 'full dashboard once confirmed');
    const html = T.renderClientPortalPage(T.FALLBACK_CHROME, { name: 'S', email: 'smoke-portal@nrgtech.ca' });
    assert(html.indexOf('id="oih-portal-verify"') !== -1 && html.indexOf('portal_locked_section') !== -1); inlineScriptsParse(html, 'client portal');
  });
  await check('VOW hygiene pages: /vow-access/verify, /vow-access (with the inbox panel), the portal, /search and /home-evaluation render and every inline script parses; the client module parses; no template-literal hazards in page-script hunks', async () => {
    const ch = T.FALLBACK_CHROME;
    for (const [label, html] of [['verify', T.renderVowVerifyPage(ch)], ['vow-access', T.renderVowAccessPage(ch, { redirect: '/search?mlsId=1' })], ['search', T.renderSearchPage(ch, {})], ['home-evaluation', T.renderHomeEvaluationPage(ch)]]) {
      assert(inlineScriptsParse(html, label) > 0, label);
    }
    assert(T.renderVowAccessPage(ch, {}).indexOf('id="panel-verify"') !== -1);
    new Function(T.VOW_VERIFY_CLIENT_JS);
    const blocks = src.split('VOW-HYGIENE:BEGIN ').slice(1).map((b) => [b.slice(0, b.indexOf('\n')).replace(' -->', ''), b.slice(b.indexOf('\n'), b.indexOf('VOW-HYGIENE:END'))]);
    for (const [name, body] of blocks) {
      if (['server', 'client-consts', 'search-gate', 'he-branch', 'he-confirm', 'reg-limit', 'reg-send', 'reg-answer', 'pw-same', 'reset-same', 'reset-verifies', 'session', 'routes', 'page-route', 'hai-sold', 'hai-history', 'gate-verified', 'gate-403', 'inject', 'portal-early', 'portal-answer',
        'session-issued', 'session-revoked', 'register-csrf', 'login-csrf', 'login-locked', 'change-pw-locked', 'reset-ends-sessions', 'he-gate', 'he-lead-only'].includes(name.trim())) continue;
      assert(body.indexOf('\\') === -1 && body.indexOf('`') === -1 && body.indexOf('${') === -1, 'template-literal hazard in ' + name);
    }
  });
  await check('VOW hygiene client module: the confirm card sends, turns into "Check your inbox" with a 60 s countdown, auto-advances when confirmed, and the change sheet posts the new address', async () => {
    const els = {}; const docH = {};
    const mk = () => { const e = { innerHTML: '', style: {}, attrs: {}, handlers: {}, children: [], setAttribute(k, v) { e.attrs[k] = v; }, getAttribute(k) { return e.attrs[k]; }, addEventListener(t, f) { e.handlers[t] = f; }, querySelector() { return null; }, querySelectorAll() { return []; }, contains() { return false; }, insertBefore(c) { e.children.unshift(c); }, appendChild(c) { e.children.push(c); } }; return e; };
    const posts = []; let verified = false; let timers = [];
    const w = { document: { readyState: 'complete', addEventListener(t, f) { docH[t] = f; }, getElementById: (id) => (els[id] = els[id] || mk()), createElement: () => mk(), visibilityState: 'visible' }, console,
      setInterval: (f) => { timers.push(f); return timers.length; }, clearInterval() {}, setTimeout: (f) => { w.later = f; return 1; },
      location: { href: '' },
      fetch: (u, o) => { posts.push([u, o && o.body ? JSON.parse(o.body) : null]); const body = u === '/api/vow/session' ? { loggedIn: true, email: 'smoke@nrgtech.ca', emailVerified: verified } : u === '/api/vow/change-email' ? { ok: true, maskedEmail: 'n•••@nrgtech.ca', sent: true } : { ok: true, sent: true, maskedEmail: 's•••@nrgtech.ca', cooldown: 60 };
        return Promise.resolve({ status: 200, json: () => Promise.resolve(body) }); } };
    w.window = w; vm.createContext(w); new vm.Script(T.VOW_VERIFY_CLIENT_JS).runInContext(w);
    const box = mk(); let reached = false;
    w.__oihVerify.mount(box, { mode: 'gate', maskedEmail: 's•••@nrgtech.ca', redirect: '/search', onVerified: () => { reached = true; } });
    assert(box.innerHTML.indexOf('Confirm your email to see sold prices') !== -1 && box.innerHTML.indexOf('data-v="send"') !== -1);
    box.handlers.click({ target: { closest: () => ({ getAttribute: () => 'send', disabled: false }) } });
    await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r));
    assert.equal(posts[0][0], '/api/vow/verify/send'); assert(box.innerHTML.indexOf('Check your inbox') !== -1 && box.innerHTML.indexOf('Send again in 60s') !== -1, box.innerHTML.slice(0, 300));
    verified = true; docH.visibilitychange();
    await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r));
    assert(box.innerHTML.indexOf('Email confirmed') !== -1); w.later(); assert.equal(reached, true, 'auto-advance');
  });
  // ---- QA 2026-11-29 findings 1-6 (OIH/Admin-Redesign/qa/2026-11-29-vow-hygiene-signoff.md) ----
  const sold = (cookie) => call('handleSearchResults', '/search/api/results?transactionType=sold', { cookie });
  const login = (email, password, extra) => call('handleVowLogin', '/api/vow/login', Object.assign({ method: 'POST', body: { email, password } }, extra || {}));
  await check('VOW hygiene QA 1 (pre-hijack, harness section 11): an attacker signs up with the owner\'s address; the owner opens the link in their own browser -> every earlier session is over, the attacker\'s password gets 401, the owner chooses a password, then sold data', async () => {
    fresh();
    const victim = 'smoke-victim@nrgtech.ca';
    const atk = await call('handleVowRegister', '/api/vow/register', { method: 'POST', body: { name: 'Someone', email: victim, phone: '', password: 'attacker pass 1', agreedTerms: true }, ip: '192.0.2.66' });
    assert.equal(atk.status, 200);
    const atk2 = await login(victim, 'attacker pass 1');
    assert.equal(atk2.status, 200, 'unconfirmed password sign-in still works (nothing owner-specific behind it)');
    const minimal = await call('handleClientDashboard', '/api/client/dashboard', { cookie: atk2.cookie });
    assert.deepEqual(Object.keys(minimal.j).sort(), ['emailVerified', 'maskedEmail', 'name'], 'an unconfirmed sign-in unlocks nothing owner-specific');
    assert.equal((await sold(atk.cookie)).status, 403);
    const tok = tokenFrom(vmail()[0], '/vow-access/verify?token');
    const click = await call('handleVowVerify', '/api/vow/verify', { method: 'POST', body: { token: tok } });   // the owner's browser: no session
    assert.equal(click.j.state, 'set_password'); assert(/^[0-9a-f]{64}$/.test(click.j.setToken), 'set-password token'); assert.equal(click.cookie, null, 'nobody is signed in by the click');
    assert.equal(await T.vowEmailVerified(W.env, victim), true, 'the address is confirmed');
    for (const c of [atk.cookie, atk2.cookie]) {
      const sc = await call('handleVowSessionCheck', '/api/vow/session', { cookie: c });
      assert.equal(sc.j.loggedIn, false, 'pre-click session is dead'); assert.equal(sc.j.signedOut, 'password_changed', 'v.setpw.signed_out shows there');
      assert.equal((await sold(c)).status, 401, 'the pre-click session gets no sold data');
      assert.equal((await call('handleClientDashboard', '/api/client/dashboard', { cookie: c })).status, 401, 'nor the portal');
    }
    const atkLogin = await login(victim, 'attacker pass 1');
    assert.equal(atkLogin.status, 401); assert.equal(atkLogin.j.error, 'password_reset_required'); assert.equal(atkLogin.cookie, null);
    const atkChange = await call('handleVowResetPassword', '/api/vow/reset-password', { method: 'POST', body: { email: victim, oldPassword: 'attacker pass 1', newPassword: 'attacker pass 2' } });
    assert.equal(atkChange.status, 401, 'the old password cannot be used to set a new one'); assert.equal(atkChange.j.error, 'password_reset_required');
    assert(W.activity.some((x) => x.email === victim && x.type === 'vow_password_required'), 'Narges sees why');
    const sp = (body, extra) => call('handleVowSetPassword', '/api/vow/set-password', Object.assign({ method: 'POST', body }, extra || {}));
    assert.equal((await sp({ token: click.j.setToken, password: 'short' })).j.error, 'weak_password');
    assert.equal((await sp({ token: click.j.setToken, password: 'attacker pass 1' })).j.error, 'same_password');
    assert.equal((await sp({ token: 'e'.repeat(64), password: 'owner password 9' })).j.error, 'invalid');
    const set = await sp({ token: click.j.setToken, password: 'owner password 9' });
    assert.equal(set.status, 200); assert(set.cookie, 'the owner is signed in'); assert.equal(set.r.headers.get('cache-control'), 'no-store');
    assert.equal((await sp({ token: click.j.setToken, password: 'owner password 10' })).j.error, 'invalid', 'set-password token works once');
    assert.equal((await sold(set.cookie)).status, 200, 'owner gets sold data');
    assert.equal((await login(victim, 'attacker pass 1')).j.error, 'invalid_credentials', 'attacker password no longer works');
    assert.equal((await login(victim, 'owner password 9')).status, 200);
    assert.equal((await sold(atk.cookie)).status, 401, 'still dead after the new password');
    assert(W.activity.some((x) => x.email === victim && x.type === 'vow_password_set'));
    const u = JSON.parse(W.kv.get('vow:user:' + victim)); assert.equal(u.passwordResetRequired, undefined); assert(u.sessionsValidAfter > 0);
    assert.equal((await call('handleVowVerify', '/api/vow/verify', { method: 'POST', body: { token: tok } })).j.state, 'already', 'the used link signs no one in');
  });
  await check('VOW hygiene QA 1: a confirmed-elsewhere account that has not chosen a password yet: the in-date link offers the step again; Forgot password also clears it and ends every other session', async () => {
    fresh();
    const e = 'smoke-locked@nrgtech.ca';
    const a = await register(e);
    const tok = tokenFrom(vmail()[0], '/vow-access/verify?token');
    assert.equal((await call('handleVowVerify', '/api/vow/verify', { method: 'POST', body: { token: tok } })).j.state, 'set_password');
    const again = await call('handleVowVerify', '/api/vow/verify', { method: 'POST', body: { token: tok } });
    assert.equal(again.j.state, 'set_password'); assert(again.j.setToken && again.cookie === null, 'offered again, no sign-in');
    const rtok = 'b'.repeat(64); W.app.set(await T.vowResetKey(rtok), { value: JSON.stringify({ email: e, exp: Date.now() + 600000, createdAt: Date.now(), redirect: '/client-portal' }), expires_at: Date.now() + 86400000 });
    const r = await call('handleVowResetWithToken', '/api/vow/reset-with-token', { method: 'POST', body: { token: rtok, newPassword: 'owner reset 123' } });
    assert.equal(r.status, 200); assert(r.cookie);
    assert.equal(JSON.parse(W.kv.get('vow:user:' + e)).passwordResetRequired, undefined, 'lock cleared');
    assert.equal((await login(e, 'owner reset 123')).status, 200);
    assert.equal((await call('handleVowSessionCheck', '/api/vow/session', { cookie: a.cookie })).j.signedOut, 'password_changed');
    fresh();
    const b = await register('smoke-reset2@nrgtech.ca');
    const other = await login('smoke-reset2@nrgtech.ca', 'correct horse');
    const rtok2 = 'c'.repeat(64); W.app.set(await T.vowResetKey(rtok2), { value: JSON.stringify({ email: 'smoke-reset2@nrgtech.ca', exp: Date.now() + 600000, createdAt: Date.now(), redirect: '/client-portal' }), expires_at: Date.now() + 86400000 });
    const r2 = await call('handleVowResetWithToken', '/api/vow/reset-with-token', { method: 'POST', body: { token: rtok2, newPassword: 'brand new 456' } });
    assert.equal(r2.status, 200);
    for (const c of [b.cookie, other.cookie]) assert.equal((await call('handleVowSessionCheck', '/api/vow/session', { cookie: c })).j.loggedIn, false, 'an emailed reset ends the other sessions');
    assert.equal((await call('handleVowSessionCheck', '/api/vow/session', { cookie: r2.cookie })).j.loggedIn, true, 'the reset browser stays signed in');
    // A session issued before this release (no time in the token) still works on an account no link has touched.
    W.kv.set('vow:session:legacy0123456789', 'smoke-reset2@nrgtech.ca');
    const u2 = JSON.parse(W.kv.get('vow:user:smoke-reset2@nrgtech.ca')); delete u2.sessionsValidAfter; W.kv.set('vow:user:smoke-reset2@nrgtech.ca', JSON.stringify(u2));
    assert.equal((await call('handleVowSessionCheck', '/api/vow/session', { cookie: 'vow_session=legacy0123456789' })).j.loggedIn, true, 'old-format sessions keep working');
  });
  await check('VOW hygiene QA 1: the Home Evaluation link opened in another browser confirms the address, ends the sign-up session, shows the report with "set a password" and signs no one in; the same browser is signed in', async () => {
    fresh();
    const e = 'smoke-he-x@nrgtech.ca';
    const a = await register(e, { context: 'home_evaluation' });
    const r = await call('handleHomeEvaluation', '/api/home-evaluation', { method: 'POST', body: evalBody, cookie: a.cookie });
    assert.equal(r.j.pendingVerification, true);
    const tok = tokenFrom(hemail()[0], '/home-evaluation/confirm?token');
    const g = await call('handleHomeEvaluationConfirm', '/api/home-evaluation/confirm?token=' + tok);
    assert.deepEqual(g.j, { confirmRequired: true }); assert.equal(await T.vowEmailVerified(W.env, e), false, 'opening alone confirms nothing');
    assert.equal((await call('handleVowSessionCheck', '/api/vow/session', { cookie: a.cookie })).j.loggedIn, true, 'opening alone ends no session');
    assert.equal((await call('handleHomeEvaluationConfirm', '/api/home-evaluation/confirm', { method: 'POST', body: { token: tok }, headers: { Origin: 'https://evil.example' } })).status, 403, 'cross-site tap refused');
    const c = await call('handleHomeEvaluationConfirm', '/api/home-evaluation/confirm', { method: 'POST', body: { token: tok } });
    assert.equal(c.cookie, null, 'a tap in another browser signs no one in'); assert(c.j.estimate, 'the owner sees the report');
    assert(/^\/vow-access\/verify\?set=[0-9a-f]{64}$/.test(c.j.setPasswordUrl || ''), 'set-password link'); assert.equal(c.j.sid, undefined); assert.equal(c.j.email, undefined);
    assert.equal(await T.vowEmailVerified(W.env, e), true);
    assert.equal((await call('handleVowSessionCheck', '/api/vow/session', { cookie: a.cookie })).j.loggedIn, false, 'sign-up session over');
    assert.equal((await login(e, 'correct horse')).j.error, 'password_reset_required');
    // QA final (b): a GET never creates or returns a set-password link, whatever the account state; only the tap does.
    const g2 = await call('handleHomeEvaluationConfirm', '/api/home-evaluation/confirm?token=' + tok, { headers: { 'Sec-Fetch-Site': 'cross-site' } });
    assert.deepEqual(g2.j, { confirmRequired: true }, 'locked: a (cross-site) GET only says confirmRequired'); assert.equal(g2.text.indexOf('set='), -1);
    const before = [...W.app.keys()].filter((k) => k.indexOf('vow:setpw:') === 0).length;
    await call('handleHomeEvaluationConfirm', '/api/home-evaluation/confirm?token=' + tok);
    assert.equal([...W.app.keys()].filter((k) => k.indexOf('vow:setpw:') === 0).length, before, 'a GET mints no set-password token');
    assert.equal((await call('handleHomeEvaluationConfirm', '/api/home-evaluation/confirm', { method: 'POST', body: { token: tok }, headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403, 'cross-site tap refused');
    const c2 = await call('handleHomeEvaluationConfirm', '/api/home-evaluation/confirm', { method: 'POST', body: { token: tok } });
    assert(c2.j.setPasswordUrl && c2.cookie === null && c2.j.estimate, 'a later tap still offers the step until a password is chosen');
    const st = c2.j.setPasswordUrl.split('set=')[1];
    assert.equal((await call('handleVowSetPassword', '/api/vow/set-password', { method: 'POST', body: { token: st, password: 'owner he pass 1' } })).status, 200);
    const done = await call('handleHomeEvaluationConfirm', '/api/home-evaluation/confirm?token=' + tok);
    assert(done.j.estimate && done.j.setPasswordUrl === undefined && !done.j.confirmRequired, 'password chosen: opening shows the report, no offer');
  });
  await check('VOW hygiene QA 3: Home Evaluation sign-ups have their own cap (30/h per IP); over it no account, but the evaluation itself is saved as a lead (lead token) and the pending screen shows; the token unlocks nothing else', async () => {
    fresh();
    for (let i = 0; i < 5; i++) await register('smoke-gen' + i + '@nrgtech.ca', { ip: '192.0.2.40' });
    for (let i = 0; i < 30; i++) assert.equal((await register('smoke-hecap' + i + '@nrgtech.ca', { ip: '192.0.2.40', context: 'home_evaluation' })).status, 200, 'HE sign-up ' + (i + 1) + ' (the general cap is already used up)');
    const over = await register('smoke-hecap-over@nrgtech.ca', { ip: '192.0.2.40', context: 'home_evaluation' });
    assert.equal(over.status, 429); assert.equal(over.j.homeEvaluation, true); assert(/^[0-9a-f]{64}$/.test(over.j.leadToken)); assert.equal(over.cookie, null);
    assert(!W.kv.has('vow:user:smoke-hecap-over@nrgtech.ca'), 'no account');
    const mails = W.mails.length;
    const ev = await call('handleHomeEvaluation', '/api/home-evaluation', { method: 'POST', body: evalBody, headers: { 'x-oih-lead-token': over.j.leadToken } });
    assert.equal(ev.status, 200, ev.text.slice(0, 200)); assert.equal(ev.j.pendingVerification, true); assert.equal(ev.j.noAccount, true); assert.equal(ev.j.leadSaved, true);
    assert(ev.text.indexOf('"estimate"') === -1 && ev.text.indexOf('soldComps') === -1, 'no estimate');
    const lead = W.inquiries.find((i) => i.category === 'home_evaluation' && i.email === 'smoke-hecap-over@nrgtech.ca');
    assert(lead && JSON.stringify(lead.args).indexOf('12 Smoke Street') !== -1, 'the full evaluation lead (address and details) is saved');
    assert(W.inquiries.some((i) => i.category === 'vow_registration' && i.email === 'smoke-hecap-over@nrgtech.ca'), 'and the contact, at the sign-up');
    assert.equal(W.mails.length, mails, 'no email');
    assert.equal((await call('handleHomeEvaluation', '/api/home-evaluation', { method: 'POST', body: evalBody, headers: { 'x-oih-lead-token': 'd'.repeat(64) } })).status, 401, 'a made-up token is refused');
    assert.equal((await call('handleClientDashboard', '/api/client/dashboard', { headers: { 'x-oih-lead-token': over.j.leadToken } })).status, 401, 'the lead token is not a session');
    assert.equal((await register('smoke-gen-over@nrgtech.ca', { ip: '192.0.2.40' })).status, 429, 'the general cap still holds');
  });
  await check('VOW hygiene QA 4: a counter failure is recorded as "limit check unavailable", never "limit reached"; a Home Evaluation sign-up goes ahead then', async () => {
    W = world({ d1Fail: (q) => /VALUES \(\?, '1'/.test(q) });
    const a = await register('smoke-d1a@nrgtech.ca', { ip: '192.0.2.78' });
    assert.equal(a.status, 429);
    const msg = JSON.stringify(W.inquiries[0].args);
    assert(msg.indexOf('limit check was unavailable') !== -1 && msg.indexOf('limit was reached') === -1, msg.slice(0, 300));
    const he = await register('smoke-d1he@nrgtech.ca', { ip: '192.0.2.78', context: 'home_evaluation' });
    assert.equal(he.status, 200, 'Home Evaluation sign-up not stopped by a counter outage'); assert(he.cookie);
    W = world();
    for (let i = 0; i < 5; i++) await register('smoke-lim' + i + '@nrgtech.ca', { ip: '192.0.2.79' });
    await register('smoke-lim9@nrgtech.ca', { ip: '192.0.2.79' });
    const m2 = JSON.stringify(W.inquiries[W.inquiries.length - 1].args);
    assert(m2.indexOf('limit was reached') !== -1 && m2.indexOf('unavailable') === -1);
  });
  await check('VOW hygiene QA 5 (login CSRF): verify, set-password, login, register, resend and change-email need a JSON body from this site; a cross-site form or Origin is refused and confirms / signs in nothing', async () => {
    fresh();
    const a = await register('smoke-csrf@nrgtech.ca');
    const tok = tokenFrom(vmail()[0], '/vow-access/verify?token');
    const tries = [{ 'content-type': 'text/plain' }, { Origin: 'https://evil.example' }, { Referer: 'https://evil.example/x' }, { 'Sec-Fetch-Site': 'cross-site' }, { 'Sec-Fetch-Site': 'same-site' }, { Origin: 'null' }];
    for (const h of tries) {
      const r = await call('handleVowVerify', '/api/vow/verify', { method: 'POST', body: { token: tok }, cookie: a.cookie, headers: h });
      assert.equal(r.status, 403, JSON.stringify(h)); assert.equal(r.cookie, null);
      assert.equal((await login('smoke-csrf@nrgtech.ca', 'correct horse', { headers: h })).status, 403, 'login ' + JSON.stringify(h));
    }
    assert.equal(await T.vowEmailVerified(W.env, 'smoke-csrf@nrgtech.ca'), false, 'nothing confirmed');
    assert.equal((await call('handleVowRegister', '/api/vow/register', { method: 'POST', body: { name: 'X', email: 'smoke-csrf2@nrgtech.ca', password: 'correct horse', agreedTerms: true }, headers: { Origin: 'https://evil.example' } })).status, 403);
    assert(!W.kv.has('vow:user:smoke-csrf2@nrgtech.ca'));
    assert.equal((await call('handleVowSetPassword', '/api/vow/set-password', { method: 'POST', body: { token: 'a'.repeat(64), password: 'whatever 12' }, headers: { 'content-type': 'text/plain' } })).status, 403);
    assert.equal((await call('handleVowChangeEmail', '/api/vow/change-email', { method: 'POST', body: { newEmail: 'smoke-csrf3@nrgtech.ca' }, cookie: a.cookie, headers: { Origin: 'https://evil.example' } })).status, 403);
    assert.equal((await call('handleVowVerifySend', '/api/vow/verify/send', { method: 'POST', body: {}, cookie: a.cookie, headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
    const same = await call('handleVowVerify', '/api/vow/verify', { method: 'POST', body: { token: tok }, cookie: a.cookie, headers: { Origin: 'https://ottawaidealhomes.ca', 'Sec-Fetch-Site': 'same-origin' } });
    assert.equal(same.j.state, 'ok', 'this site, JSON: accepted');
    assert.equal((await login('smoke-csrf@nrgtech.ca', 'correct horse', { headers: { Origin: 'https://ottawaidealhomes.ca' } })).status, 200);
    assert.equal(T.vowSameOriginJson(new Request('https://ottawaidealhomes.ca/api/vow/login', { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' } })), true, 'no Origin (non-browser client): JSON is enough');
  });
  await check('VOW hygiene QA 6: after 30 bad tokens from one connection, bad tokens are slowed (429) but a valid token from the same connection is still accepted', async () => {
    fresh();
    const a = await register('smoke-bad@nrgtech.ca');
    const tok = tokenFrom(vmail()[0], '/vow-access/verify?token');
    for (let i = 0; i < 30; i++) await call('handleVowVerify', '/api/vow/verify', { method: 'POST', body: { token: (i.toString(16).padStart(2, '0')).repeat(32) }, ip: '198.51.100.99' });
    const slowed = await call('handleVowVerify', '/api/vow/verify', { method: 'POST', body: { token: '9'.repeat(64) }, ip: '198.51.100.99' });
    assert.equal(slowed.status, 429); assert.equal(slowed.j.state, 'invalid');
    const good = await call('handleVowVerify', '/api/vow/verify', { method: 'POST', body: { token: tok }, ip: '198.51.100.99', cookie: a.cookie });
    assert.equal(good.j.state, 'ok', 'valid token always accepted');
  });
  await check('VOW hygiene client pieces (QA fixes): limited text by unit ("2 hours", "1 minute"), the spoken countdown label, "Sign in" link on taken, signed-out state, noAccount pending, admin pill title; the verify page set-password form (hint, show/hide, too short, same, saved)', async () => {
    const mk = () => { const e = { innerHTML: '', textContent: '', style: {}, attrs: {}, handlers: {}, children: [], disabled: false, value: '', setAttribute(k, v) { e.attrs[k] = v; }, getAttribute(k) { return e.attrs[k]; }, removeAttribute(k) { delete e.attrs[k]; }, addEventListener(t, f) { e.handlers[t] = f; }, querySelector() { return null; }, querySelectorAll() { return []; }, contains() { return false; }, insertBefore(c) { e.children.unshift(c); }, appendChild(c) { e.children.push(c); }, focus() {}, classList: { add() {}, remove() {}, contains() { return false; } } }; return e; };
    const run = (code, fetchImpl, search) => { const els = {}; const docH = {}; const w = { document: { readyState: 'complete', addEventListener(t, f) { docH[t] = f; }, getElementById: (id) => (els[id] = els[id] || mk()), createElement: () => mk(), visibilityState: 'visible' }, console, URLSearchParams, encodeURIComponent,
      setInterval: () => 1, clearInterval() {}, setTimeout: (f) => { w.later = f; return 1; }, location: { href: '', search: search || '' }, history: { replaceState() {} }, fetch: fetchImpl };
      w.window = w; vm.createContext(w); new vm.Script(code).runInContext(w); return { w, els, docH }; };
    const tick = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => setImmediate(r)); };
    const resp = (status, body) => Promise.resolve({ status, ok: status < 400, json: () => Promise.resolve(body) });
    let mode = 'limit';
    const c = run(T.VOW_VERIFY_CLIENT_JS, (u) => resp(u === '/api/vow/session' ? 200 : mode === 'limit' ? 429 : 409, u === '/api/vow/session' ? { loggedIn: false, signedOut: 'password_changed' } : mode === 'limit' ? { error: 'rate_limited', retryAfter: 7200 } : { error: 'taken' }));
    const box = mk();
    c.w.__oihVerify.mount(box, { mode: 'gate', maskedEmail: 's•••@nrgtech.ca', redirect: '/search' });
    box.handlers.click({ target: { closest: () => ({ getAttribute: () => 'send', disabled: false }) } }); await tick();
    assert(box.innerHTML.indexOf('Try again in 2 hours.') !== -1, box.innerHTML.slice(0, 400)); assert(box.innerHTML.indexOf('aria-label="You can send another link in 3600 seconds"') !== -1, 'spoken label');
    c.docH.visibilitychange(); await tick();
    assert(box.innerHTML.indexOf('signed out here') !== -1 && box.innerHTML.indexOf('/vow-access?tab=signin') !== -1, 'signed-out state: ' + box.innerHTML.slice(0, 300));
    const box2 = mk(); c.w.__oihVerify.mount(box2, { mode: 'change', maskedEmail: 's•••@nrgtech.ca' }); mode = 'taken';
    box2.querySelector = () => ({ value: 'taken@nrgtech.ca' });
    box2.handlers.click({ target: { closest: () => ({ getAttribute: () => 'change-send', disabled: false }) } }); await tick();
    assert(box2.innerHTML.indexOf('>Sign in</a>') !== -1, 'v.change.err_taken_link');
    const box3 = mk(); c.w.__oihVerify.homeEval(box3, null, { pendingVerification: true, noAccount: true });
    assert(box3.innerHTML.indexOf('Narges has your request') !== -1 && box3.innerHTML.indexOf('data-v="send"') === -1, 'noAccount pending: no resend button');
    const m1 = run(T.VOW_VERIFY_CLIENT_JS, () => resp(200, {})).w; void m1;
    const pg = run(T.VOW_VERIFY_PAGE_JS, (u, o) => { pg.posts.push([u, JSON.parse(o.body)]); const b = JSON.parse(o.body); return resp(b.password === 'attacker pass 1' ? 400 : 200, b.password === 'attacker pass 1' ? { error: 'same_password' } : { ok: true, redirect: '/client-portal' }); }, '?set=' + 'a'.repeat(64));
    pg.posts = [];
    const vb = pg.els['vv-box'];
    assert(vb.innerHTML.indexOf('Choose a password to finish') !== -1 && vb.innerHTML.indexOf('At least 8 characters.') !== -1 && vb.innerHTML.indexOf('vv-pw-toggle') !== -1, 'form');
    pg.els['vv-pw'].attrs.type = 'password'; pg.els['vv-pw-toggle'].handlers.click(); assert.equal(pg.els['vv-pw'].attrs.type, 'text'); assert.equal(pg.els['vv-pw-toggle'].textContent, 'Hide');
    pg.els['vv-pw'].value = 'short'; pg.els['vv-set'].handlers.submit({ preventDefault() {} }); assert.equal(pg.els['vv-pw-err'].textContent, 'Use at least 8 characters.'); assert.equal(pg.posts.length, 0);
    pg.els['vv-pw'].value = 'attacker pass 1'; pg.els['vv-set'].handlers.submit({ preventDefault() {} }); await tick();
    assert(/same as your current one/.test(pg.els['vv-pw-err'].textContent), 'same password error');
    pg.els['vv-pw'].value = 'owner password 9'; pg.els['vv-set'].handlers.submit({ preventDefault() {} }); await tick();
    assert.equal(pg.posts[pg.posts.length - 1][0], '/api/vow/set-password'); assert(vb.innerHTML.indexOf('Password saved.') !== -1); pg.w.later(); assert.equal(pg.w.location.href, '/client-portal');
    assert(T.VOW_VERIFY_CLIENT_JS.indexOf("s.setAttribute('title', C.admin_pill_title)") !== -1, 'pill title');
  });
  await check('VOW hygiene QA 7 (tap step): the verify page and the Home Evaluation confirm page run their scripts on open (as a JS-running mail scanner would) and confirm nothing, lock nothing, end no session; the tap from the same browser is the smooth flow; a tap from another browser -> set_password', async () => {
    const mk = () => { const e = { innerHTML: '', textContent: '', style: {}, attrs: {}, handlers: {}, disabled: false, parentNode: null, setAttribute(k, v) { e.attrs[k] = v; }, getAttribute(k) { return e.attrs[k]; }, removeAttribute(k) { delete e.attrs[k]; }, addEventListener(t, f) { e.handlers[t] = f; }, focus() { e.focused = true; }, insertBefore(c) { c.parentNode = e; }, removeChild() {}, appendChild() {}, querySelector() { return null; }, querySelectorAll() { return []; }, classList: { add() {}, remove() {}, contains() { return false; } } }; return e; };
    const tick = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setImmediate(r)); };
    // page fetch -> the real handlers, carrying this "browser's" cookie
    const browser = (cookie) => async (u, o) => {
      const path = String(u); const method = (o && o.method) || 'GET'; const body = o && o.body ? JSON.parse(o.body) : undefined;
      const fn = path.indexOf('/api/vow/verify') === 0 ? 'handleVowVerify' : path.indexOf('/api/vow/session') === 0 ? 'handleVowSessionCheck' : path.indexOf('/api/home-evaluation/confirm') === 0 ? 'handleHomeEvaluationConfirm' : null;
      if (!fn) return new Response('{}');
      const r = await call(fn, path, { method, body, cookie });
      return new Response(r.text, { status: r.status, headers: { 'content-type': 'application/json' } });
    };
    const runPage = (code, search, fetchImpl) => { const els = {}; const root = mk(); const w = { document: { getElementById: (id) => { if (!els[id]) { els[id] = mk(); els[id].parentNode = root; } return els[id]; }, createElement: () => mk(), querySelectorAll: () => [], addEventListener() {} }, console, URLSearchParams, encodeURIComponent, JSON, Promise, Error, setTimeout: (f) => { w.later = f; return 1; }, clearTimeout() {}, setInterval: () => 1, clearInterval() {}, location: { href: '', search, pathname: '/x' }, history: { replaceState() { w.replaced = true; } }, scrollTo() {}, fetch: fetchImpl };
      w.window = w; vm.createContext(w); new vm.Script(code).runInContext(w); return { w, els }; };
    // generic link
    fresh();
    const a = await register('smoke-tap@nrgtech.ca');
    const tok = tokenFrom(vmail()[0], '/vow-access/verify?token');
    const pg = runPage(T.VOW_VERIFY_PAGE_JS, '?token=' + tok, browser(null)); await tick();
    assert(pg.els['vv-box'].innerHTML.indexOf('Confirm my email') !== -1 && pg.els['vv-box'].innerHTML.indexOf('One more tap') !== -1, 'button + lead shown');
    assert(pg.w.replaced, 'token removed from the address bar'); assert(pg.els['vv-confirm'].focused, 'focus on the button');
    assert.equal(await T.vowEmailVerified(W.env, 'smoke-tap@nrgtech.ca'), false, 'open + script, no tap: nothing confirmed');
    assert.equal((await call('handleVowSessionCheck', '/api/vow/session', { cookie: a.cookie })).j.loggedIn, true, 'no session ended');
    assert(!W.sql.some((q) => /^UPDATE app_state SET value/.test(q)), 'token not spent');
    const pg2 = runPage(T.VOW_VERIFY_PAGE_JS, '?token=' + tok, browser(a.cookie)); await tick();
    pg2.els['vv-confirm'].handlers.click(); await tick();
    assert(pg2.els['vv-box'].innerHTML.indexOf('Email confirmed') !== -1, 'same browser tap: smooth flow ' + pg2.els['vv-box'].innerHTML.slice(0, 120));
    assert.equal(await T.vowEmailVerified(W.env, 'smoke-tap@nrgtech.ca'), true);
    fresh();
    await register('smoke-tap2@nrgtech.ca');
    const tok2 = tokenFrom(vmail()[0], '/vow-access/verify?token');
    const pg3 = runPage(T.VOW_VERIFY_PAGE_JS, '?token=' + tok2, browser(null)); await tick();
    pg3.els['vv-confirm'].handlers.click(); await tick();
    assert(pg3.els['vv-box'].innerHTML.indexOf('Choose a password to finish') !== -1, 'other browser tap: set password step');
    // Home Evaluation link
    fresh();
    const h = await register('smoke-taphe@nrgtech.ca', { context: 'home_evaluation' });
    await call('handleHomeEvaluation', '/api/home-evaluation', { method: 'POST', body: evalBody, cookie: h.cookie });
    const htok = tokenFrom(hemail()[0], '/home-evaluation/confirm?token');
    const html = T.renderHomeEvalConfirmPage(T.FALLBACK_CHROME);
    inlineScriptsParse(html, 'home-evaluation/confirm');
    const code = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
    assert(code.indexOf("heAwaitTap") !== -1 && code.indexOf('That didn’t go through. Tap the button again.') !== -1, 'confirm page script carries the tap step and v.he.tap_again');
    const ph = T.renderClientPortalPage(T.FALLBACK_CHROME, { name: 'S', email: 's@nrgtech.ca' });
    assert(ph.indexOf('id="oih-portal-verify"') < ph.indexOf('<h2>Homes You Saved</h2>'), 'portal banner sits above the first section (above the fold)');
    const hp = runPage(code, '?token=' + htok, browser(null)); await tick();
    assert(hp.els['eval-confirm-btn'] && hp.els['eval-confirm-btn'].focused, 'HE button shown and focused'); assert(hp.w.replaced, 'HE: token removed from the address bar');
    assert.equal(await T.vowEmailVerified(W.env, 'smoke-taphe@nrgtech.ca'), false, 'HE open + script, no tap: nothing confirmed');
    assert.equal((await call('handleVowSessionCheck', '/api/vow/session', { cookie: h.cookie })).j.loggedIn, true, 'HE: no session ended');
    const hp2 = runPage(code, '?token=' + htok, browser(h.cookie)); await tick();
    hp2.els['eval-confirm-btn'].handlers.click(); await tick();
    assert.equal(await T.vowEmailVerified(W.env, 'smoke-taphe@nrgtech.ca'), true, 'HE tap confirms');
    assert.equal(hp2.els['eval-loading'].style.display, 'none', 'report rendered after the tap');
    const again = await call('handleHomeEvaluationConfirm', '/api/home-evaluation/confirm?token=' + htok);
    assert(again.j.estimate && !again.j.confirmRequired && again.cookie === null, 'once confirmed, opening shows the report as before');
  });
};
