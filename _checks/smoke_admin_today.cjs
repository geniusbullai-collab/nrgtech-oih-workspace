// OIH admin redesign phase B (2026-11-30): checks for _checks/patch_admin_redesign_b_today.py (the Today page v1).
// They run only when the add-on is applied; otherwise one SKIP line. Offline: D1, KV, Calendly, FUB, SimplyRETS,
// WordPress, Google/Meta Ads and the admin DOM are mocked; nothing is fetched, written or sent. Evaluates its own copy
// of worker.js so the shared smoke context is untouched. Fixture names are OIH test names (@nrgtech.ca).
'use strict';
module.exports = async function adminTodaySmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('// ADMIN-REDESIGN-B:BEGIN server') === -1) {
    console.log('  SKIP  Today page (phase B): not applied to this worker.js (see _checks/patch_admin_redesign_b_today.py)');
    return;
  }
  const NAMES = ['BX_ADMIN_JS', 'CL_ADMIN_JS', 'G_ADMIN_JS', 'handleAdminToday', 'handleAdminInboxNeedsAction', 'todayInquiryView', 'todayRankNeeds', 'todayWorkRows', 'todayZone', 'TODAY_ADMIN_JS', 'TODAY_CACHE_KEY',
    'renderAdminDashboardPage', 'renderPrivacyPolicyPage', 'FALLBACK_CHROME'];
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, Intl,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;
  const block = (name) => { const b = src.indexOf('ADMIN-REDESIGN-B:BEGIN ' + name); const e = src.indexOf('ADMIN-REDESIGN-B:END ' + name); return b === -1 || e === -1 ? '' : src.slice(b, e); };

  // --- fixtures (SAMPLE DATA, test names only) ---
  const NOW = Date.parse('2026-11-30T14:00:00Z'), H = 3600000, D = 24 * H; // 9:00 Ottawa
  const LOGIN = 'narges@ottawaidealhomes.ca';
  const cmp = (stage) => JSON.stringify({ stage, homes: [{ slot: 'A' }, { slot: 'B' }] });
  const INQ = [
    [1, 'home_evaluation', 'new', 2 * D], [2, 'live_chat', 'new', 3 * H], [3, 'listing_inquiry', 'new', 1 * H],
    [4, 'pre_approval_estimate', 'client_replied', 10 * D, 'client.b@nrgtech.ca', 'Client B'], [5, 'contact', 'client_replied', 12 * D, 'client.c@nrgtech.ca', 'Client C'],
    [6, 'home_valuation_compare', 'report_ready', 1 * D, null, 'Client D', cmp('ready')], [7, 'home_valuation_compare', 'new', 4 * H, null, null, cmp('awaiting_mls')],
    [8, 'home_valuation_compare', 'awaiting_mls', 3 * D, null, 'Client E', cmp('awaiting_mls')],
    [9, 'contact', 'read', 20 * D], [10, 'listing_inquiry', 'showing_done', 40 * D], [11, 'home_evaluation', 'replied', 5 * D],
    [12, 'contact', 'meeting_booked', 50 * D], [13, 'contact', 'waiting_client', 60 * D], [14, 'home_evaluation', 'closed', 90 * D],
    [15, 'home_evaluation', 'archived', 6 * D], [16, 'vow_registration', 'archived', 1 * D], [17, 'contact', 'new', 1 * H, null, null, null, 'test'],
  ].map(([id, category, status, ago, email, name, details, folder]) => ({ id, category, status, created_at: NOW - ago, email: email || 'client' + id + '@nrgtech.ca', name: name || 'Client ' + id, details_json: details || null, folder: folder || null }));
  const INBOUND = { 'client.b@nrgtech.ca': NOW - 1 * H, 'client.c@nrgtech.ca': NOW - 5 * H };
  const DRAFTS = [{ id: 1, type: 'occasion', subject: 'Happy birthday, Client F', created_at: NOW - 3 * H }, { id: 2, type: 'email', subject: 'Saved search results', created_at: NOW - 1 * H }];
  const VIDEOS = [{ id: 'nv1', title: 'December market video', status: 'script_review', created_at: NOW - 30 * H, updated_at: NOW - 20 * H }, { id: 'nv2', title: 'Kanata walk', status: 'video_review', created_at: NOW - 5 * D, updated_at: NOW - 2 * D }];

  // --- mocks ---
  let kvWrites = 0, fetchCalls = 0, sqlLog = [];
  const fail = {};
  const kv = { async get(k) { if (k === 'admin:session:tok') return LOGIN; if (k === 'admin:user:' + LOGIN) return JSON.stringify({ name: 'Narges Shahsavarani', email: LOGIN }); return null; }, async put() { kvWrites++; }, async delete() { kvWrites++; } };
  const appState = new Map();
  const db = { prepare(sql) { let a = []; const st = {
    bind(...b) { a = b; return st; },
    async run() { sqlLog.push(sql); if (/^INSERT INTO app_state/.test(sql)) appState.set(a[0], { value: a[1], expires_at: a[2] }); return { meta: { changes: 0 } }; },
    async first() { sqlLog.push(sql); if (/FROM app_state WHERE key = \?/.test(sql)) return appState.get(a[0]) || null; return null; },
    async all() { sqlLog.push(sql);
      if (/FROM inquiries WHERE \(status NOT IN/.test(sql)) { if (fail.d1) throw new Error('d1 down'); return { results: INQ.filter((r) => (sql.indexOf("COALESCE(folder, 'inbox') != 'test'") === -1 || r.folder !== 'test') && (['closed', 'archived'].indexOf(r.status) === -1 || r.created_at >= a[0])) }; }
      if (/SELECT id, category, status, details_json FROM inquiries/.test(sql)) return { results: INQ.filter((r) => r.folder !== 'test' && ['closed', 'archived'].indexOf(r.status) === -1) };
      if (/FROM mailbox_messages/.test(sql)) return { results: Object.keys(INBOUND).filter((e) => a.indexOf(e) !== -1).map((e) => ({ e, t: INBOUND[e] })) };
      if (/SELECT \* FROM inquiries WHERE id IN/.test(sql)) return { results: INQ.filter((r) => a.indexOf(r.id) !== -1) };
      if (/FROM haipa_drafts WHERE status = 'pending'/.test(sql)) { if (fail.d1) throw new Error('d1 down'); return { results: DRAFTS.slice() }; }
      if (/FROM naiges_videos/.test(sql)) { if (fail.d1) throw new Error('d1 down'); return { results: VIDEOS.filter((v) => a.indexOf(v.status) !== -1) }; }
      return { results: [] }; } }; return st; } };
  const env = { BLOG_KV: kv, OIH_DB: db, CALENDLY_TOKEN: 'x', FUB_API_KEY: 'x', SIMPLYRETS_API_KEY: 'x', GOOGLE_ADS_DEVELOPER_TOKEN: 'x', GOOGLE_ADS_CLIENT_ID: 'x', GOOGLE_ADS_REFRESH_TOKEN: 'x', META_AD_ACCOUNT_ID: 'act_1' };
  ctx.fetch = async () => { fetchCalls++; return new Response('{}', { status: 500 }); };
  let loaderCalls = 0;
  const boom = async () => { loaderCalls++; throw new Error('upstream down'); };
  function stubs(mode) {
    const bad = mode === 'fail';
    ctx.fetchCalendlyEvents = bad ? boom : mode === 'hang' ? () => { loaderCalls++; return new Promise(() => {}); } : async () => { loaderCalls++; return [{ startTime: new Date(NOW + 1 * H).toISOString(), name: 'Showing', inviteeName: 'Client 2' }, { startTime: new Date(NOW + 5 * H).toISOString(), name: 'Buyer consultation', inviteeName: '' }]; };
    ctx.fubUpcomingOccasions = bad ? boom : async () => { loaderCalls++; return { occasions: [{ kind: 'birthday', daysUntil: 2 }, { kind: 'birthday', daysUntil: 7 }, { kind: 'anniversary', daysUntil: 0 }, { kind: 'anniversary', daysUntil: 20 }] }; };
    ctx.fetchMyListingLive = bad ? boom : async () => { loaderCalls++; return { status: 'Active', daysOnMarket: 34 }; };
    ctx.handleAdminBlogPosts = bad ? boom : async () => { loaderCalls++; return new Response(JSON.stringify({ posts: [{ status: 'publish', date: new Date(NOW - 2 * H).toISOString() }, { status: 'publish', date: new Date(NOW - 9 * D).toISOString() }, { status: 'draft', date: new Date(NOW).toISOString() }] }), { headers: { 'content-type': 'application/json' } }); };
    ctx.googleAdsQuery = bad ? boom : async () => { loaderCalls++; return [{ metrics: { costMicros: '84000000', conversions: 3 } }]; };
    ctx.metaGraph = bad ? boom : async () => { loaderCalls++; return { data: [{ spend: '100.40', actions: [{ action_type: 'lead', value: '2' }, { action_type: 'link_click', value: '40' }] }] }; };
    ctx.metaConfigured = () => true;
    ctx.loadMarketUpdate = bad ? boom : async () => { loaderCalls++; return { isDefault: false, month: '2026-10' }; };
    fail.d1 = bad;
  }
  const req = (q) => new Request('https://ottawaidealhomes.ca/api/admin/today' + (q || ''), { headers: { cookie: 'admin_session=tok' } });
  const anon = () => new Request('https://ottawaidealhomes.ca/api/admin/today');
  const today = async (q, opts) => (await T.handleAdminToday(req(q), env, { waitUntil() {} }, Object.assign({ now: NOW }, opts || {}))).json();
  const reset = (mode) => { stubs(mode); appState.clear(); sqlLog = []; fetchCalls = 0; loaderCalls = 0; kvWrites = 0; };

  // The page script, evaluated on its own against a stub DOM (functions only; its init finds no #td-root and returns).
  const els = {};
  const pctx = { console: { log() {}, error() {} }, Intl, Date, Math, JSON, String, Number, Object, Array, isFinite, parseInt,
    window: { matchMedia: () => ({ matches: false }) }, MutationObserver: function () { return { observe() {} }; },
    document: { getElementById: (id) => els[id] || null, querySelector: () => null, addEventListener() {}, visibilityState: 'visible' } };
  pctx.globalThis = pctx; vm.createContext(pctx);
  // Later phases (C, D) stack their page scripts on B's; evaluate them together when present.
  new vm.Script(T.TODAY_ADMIN_JS + '\n' + (T.BX_ADMIN_JS || '') + '\n' + (T.CL_ADMIN_JS || '') + '\n' + (T.G_ADMIN_JS || ''), { filename: 'today-admin.js' }).runInContext(pctx);
  // Phase C/D sections get an empty, loaded answer unless the test gives one, so B's own expectations stay exact.
  const page = (d, opts) => pctx.tdPageHtml(Object.assign({ buyers: { ok: true, count: 0, addedThisMonth: 0, rows: [] }, closings: { ok: true, rows: [], count30: 0, next: null } }, d), Object.assign({ now: NOW }, opts || {}));

  try {
    await check('Today (B): blocks, route, "Today" first in the sidebar, panel, activate hook; dashboard inline scripts parse; page code template-safe', () => {
      assert(block('routes').indexOf('"/api/admin/today" && request.method === "GET") return handleAdminToday(request, env, ctx);') !== -1, 'route line');
      const html = T.renderAdminDashboardPage(T.FALLBACK_CHROME, { name: 'Narges' });
      assert(inlineScriptsParse(html, 'admin dashboard (B)') >= 1);
      const nav = html.slice(html.indexOf('<div class="admin-nav">'));
      assert(nav.indexOf('data-panel="today">Today</button>') !== -1 && nav.indexOf('data-panel="today"') < nav.indexOf('data-panel="haipa"'), 'Today is not the first sidebar item');
      const landing = src.indexOf('ADMIN-REDESIGN-E:BEGIN') !== -1; // phase E makes Today the landing panel
      assert(html.indexOf('<div class="admin-panel' + (landing ? ' active' : '') + '" data-panel-content="today">') !== -1 && html.indexOf('<div id="td-root"></div>') !== -1, 'panel');
      assert(html.indexOf('<div class="admin-panel' + (landing ? '' : ' active') + '" data-panel-content="inbox">') !== -1, landing ? 'Inbox must not be active with E' : 'Inbox must stay the landing panel until phase E');
      assert(html.indexOf("if (name === 'today') todayOnOpen();") !== -1, 'activatePanel hook');
      for (const t of [T.TODAY_ADMIN_JS, block('nav'), block('panel'), block('css'), block('activate')]) { assert(t.length > 10); assert(t.indexOf('\\') === -1 && t.indexOf('`') === -1 && t.indexOf('${') === -1, 'template-literal rule broken'); }
      for (const c of ['teal', '#4fa7b8', '#1f7d90']) assert(block('css').indexOf(c) === -1, 'non-OIH colour ' + c);
    });

    await check('Today (B): GET /api/admin/today is admin-only: 401 signed out or with a bad cookie, before any D1 read, fetch or loader', async () => {
      reset('ok');
      assert.equal((await T.handleAdminToday(anon(), env, {})).status, 401);
      assert.equal((await T.handleAdminToday(new Request('https://ottawaidealhomes.ca/api/admin/today', { headers: { cookie: 'admin_session=nope' } }), env, {})).status, 401);
      assert.equal(sqlLog.filter((q) => q.indexOf('app_state') === -1).length, 0, 'D1 read beyond the admin session lookup while signed out'); assert.equal(loaderCalls + fetchCalls, 0, 'a source was called while signed out');
    });

    await check('Today (B): signed in, every section has its shape; numbers match the fixture; Waiting on you == the live Inbox badge count; no KV write, no network', async () => {
      reset('ok');
      const j = await today();
      assert.equal(j.ok, true); assert.equal(j.cached, false); assert.equal(j.admin.firstName, 'Narges');
      const c = j.inquiries.cards;
      assert.deepEqual([c.newCount['7d'], c.newCount['30d'], c.notReplied['7d'], c.notReplied['30d']], [8, 11, 4, 4], 'new / not replied: ' + JSON.stringify(c));
      const badge = await (await T.handleAdminInboxNeedsAction(req(), env)).json();
      assert.equal(c.waiting.count, badge.count, 'Waiting on you ' + c.waiting.count + ' != Inbox badge ' + badge.count);
      assert.equal(c.waiting.count, 10); assert.equal(c.waiting.oldestAt, NOW - 40 * D);
      assert.deepEqual(JSON.parse(JSON.stringify(j.inquiries.stages)), { new: 4, replied: 1, meeting: 1, waiting: 1, closedYear: 1 });
      assert.equal(j.inquiries.sources.reduce((a, s) => a + s.n, 0), 11, 'sources this month (no VOW, no Test folder)');
      assert.equal(j.inquiries.sources[0].category, 'home_evaluation');
      assert.equal(j.schedule.ok, true); assert.equal(j.schedule.events.length, 2); assert.equal(j.schedule.events[0].client, 'Client 2');
      assert(j.listings.ok && j.listings.activeCount >= 1 && j.listings.over30 === j.listings.activeCount && j.listings.items[0].days === 34 && j.listings.items[0].listingId, 'listings: ' + JSON.stringify(j.listings));
      // The blog row counts since Monday (B) or the last 30 days (_checks/patch_admin_today_blog_window.py, 2026-12-01): the fixture has posts 2 h and 9 d old.
      const blog30 = src.indexOf('TODAY-BLOG-30D:BEGIN') !== -1;
      assert.deepEqual(JSON.parse(JSON.stringify(j.marketing)), { blog: blog30 ? { ok: true, n: 2, windowDays: 30, goal: null } : { ok: true, n: 1, goal: null }, marketUpdate: { ok: true, state: 'published', month: '2026-10' }, video: { ok: true, waiting: 2 }, ads: { ok: true, spend: 184, leads: 5 } });
      assert.deepEqual(JSON.parse(JSON.stringify(j.touch)), { ok: true, next7: 3, birthdaysWeek: 1, anniversariesMonth: 1 });
      assert(j.needs.inquiries['4'] && j.needs.inquiries['6'] && j.needs.inquiries['8'], 'full rows for Reply / Review report / Add PDFs');
      assert.equal(kvWrites, 0, 'KV write'); assert.equal(fetchCalls, 0, 'network call (NRG Agent included)');
      const cached = appState.get(T.TODAY_CACHE_KEY); assert(cached && cached.expires_at > Date.now() && cached.expires_at <= Date.now() + 61000, 'D1 app_state cache with a 60 s TTL');
    });

    await check('Today (B): Needs you today ranking — new (grouped) > client replies (oldest reply first) > report ready > MLS PDFs > other waiting (grouped) > HAIPA (grouped) > Video Studio; one inquiry in one row', async () => {
      reset('ok');
      const rows = (await today()).needs.rows;
      assert.deepEqual(rows.map((r) => r.kind + (r.inquiryId ? ':' + r.inquiryId : '')), ['new', 'replied:5', 'replied:4', 'report:6', 'mls:8', 'other', 'haipa', 'video']);
      assert.deepEqual(rows.map((r) => r.tone), ['red', 'red', 'red', 'amber', 'amber', 'grey', 'grey', 'grey']);
      assert(rows.every((r, i) => i === 0 || r.sort > rows[i - 1].sort), 'sort keys ascend');
      assert.equal(rows[0].n, 4, 'compare #7 (status new, stage awaiting_mls) sits in the new row only'); assert.equal(rows[0].oldestAt, NOW - 2 * D);
      assert.deepEqual(Array.from(rows[0].categories), ['home_evaluation', 'home_valuation_compare', 'listing_inquiry']); assert.equal(rows[0].moreCategories, 1);
      assert.equal(rows[1].replyAt, NOW - 5 * H); assert.deepEqual(Array.from(rows[5].statuses), ['Viewed', 'Showing Done']);
      assert.equal(rows[6].n, 2); assert.equal(rows[6].subject, 'Happy birthday, Client F'); assert.equal(rows[7].title, 'December market video');
      const many = ['a', 'b', 'c', 'd'].map((x, i) => ({ id: 100 + i, category: 'contact', status: 'client_replied', email: x + '@nrgtech.ca', name: 'Client ' + x, created_at: NOW - (i + 1) * D }));
      const v = T.todayInquiryView(many, { 'd@nrgtech.ca': NOW - H }, T.todayZone(NOW), NOW);
      assert.equal(v.needs.length, 1); assert.equal(v.needs[0].kind, 'replied_group'); assert.equal(v.needs[0].n, 4); assert.equal(v.needs[0].name, 'Client d');
    });

    await check('Today (B): the NRG Agent row reuses the K badge number (#nrgk-nav-badge), slots after HAIPA/Video Studio, and Today never calls the bridge', () => {
      const server = block('server'); const serverOnly = server.slice(0, server.indexOf('const TODAY_ADMIN_JS'));
      for (const s of ['nrgkLoadPage', 'nrgkUpstream', 'NRG_AGENT_LEAD_KEY', 'nrg-agent']) assert(serverOnly.indexOf(s) === -1, 'server code mentions ' + s);
      assert(T.TODAY_ADMIN_JS.indexOf('/api/admin/nrg-agent') === -1, 'page script fetches NRG Agent');
      const d = { needs: { ok: true, rows: [{ kind: 'video', rank: 7, sort: 7001 }, { kind: 'new', rank: 1, sort: 1000, n: 1 }] } };
      els['nrgk-nav-badge'] = { textContent: '3' };
      let b = pctx.tdNrgBadge(); assert.equal(b.n, 3); assert.equal(b.plus, false);
      assert.deepEqual(pctx.tdNeedsRows(d, b).map((r) => r.kind), ['new', 'video', 'nrg']);
      let html = page(d, { nrg: b });
      assert(html.indexOf('3 new NRG Agent documents') !== -1 && html.indexOf('data-td-act="nrg">Open NRG Agent<') !== -1, 'NRG row text/button');
      assert(html.indexOf('3 things need you') !== -1, 'header count includes the NRG row');
      els['nrgk-nav-badge'] = { textContent: '50+' }; b = pctx.tdNrgBadge(); assert(b.n === 50 && b.plus); assert(page(d, { nrg: b }).indexOf('50+ new NRG Agent documents') !== -1);
      els['nrgk-nav-badge'] = { textContent: '1' }; assert(page(d, { nrg: pctx.tdNrgBadge() }).indexOf('1 new NRG Agent document<') !== -1, 'singular');
      els['nrgk-nav-badge'] = { textContent: '' }; assert.equal(pctx.tdNeedsRows(d, pctx.tdNrgBadge()).length, 2, 'no badge, no row');
      delete els['nrgk-nav-badge'];
    });

    await check('Today (B): page renders every section from a full answer; tone word beside every dot; cap 6 desktop / 5 phone + "Show n more"', async () => {
      reset('ok');
      const j = await today();
      const html = page(j, { nrg: { n: 2, plus: false } });
      const order = ['Good morning, Narges', 'Monday, November 30', '9 things need you', 'New inquiries · 7 days', 'Waiting on you', 'Birthdays &amp; anniversaries', 'Active listings',
        'Needs you today', 'Today’s schedule', 'Inquiries by stage', 'My listings', 'Where leads came from', 'Marketing this week', 'Stay in touch', 'Updated 9:00'];
      let at = -1; for (const s of order) { const i = html.indexOf(s); assert(i > at, 'missing or out of order: ' + s); at = i; }
      for (const s of ['4 new inquiries not replied yet', 'Client C replied to your email', 'Contact form · 5 h ago', 'Comparison report ready to send', 'Client D · 2 homes',
        '10:00', 'Showing · Client 2', '2:00', 'Conditional and Firm aren’t tracked here yet.', '34 days · price review', 'MLS® X', 'Most inquiries came from Home Evaluation this month.',
        src.indexOf('TODAY-BLOG-30D:BEGIN') !== -1 ? '2 published in 30 days' : '1 published', 'October Market Update', 'Published', '2 waiting', '$184 · 5 leads', 'Birthdays this week', 'Later', 'Draft check-ins with HAIPA']) assert(html.indexOf(s) !== -1, 'missing: ' + s);
      const needs = html.slice(html.indexOf('td-needlist'), html.indexOf('td-schedule'));
      assert.equal((needs.match(/class="td-need /g) || []).length, 6, 'desktop cap 6'); assert(needs.indexOf('Show 3 more') !== -1);
      assert.equal((needs.match(/<i aria-hidden="true"><\/i>(Urgent|Today|When you can)</g) || []).length, 6, 'every dot carries its word');
      const phone = page(j, { nrg: { n: 2 }, phone: true }); const pn = phone.slice(phone.indexOf('td-needlist'), phone.indexOf('td-schedule'));
      assert.equal((pn.match(/class="td-need /g) || []).length, 5, 'phone cap 5'); assert(pn.indexOf('Show 4 more') !== -1);
      pctx.tdState.period = 'year'; assert(page(j).indexOf('New inquiries · this year') !== -1); pctx.tdState.period = '7d';
    });

    await check('Today (B): empty states for every section (nothing needs you, nothing booked, no inquiries, no listings, no leads, no occasions, no ads)', () => {
      const d = { ok: true, at: NOW, admin: { firstName: 'Narges' },
        inquiries: { ok: true, cards: { newCount: { '7d': 0, '30d': 0, year: 0 }, notReplied: { '7d': 0, '30d': 0, year: 0 }, waiting: { count: 0 } }, stages: { new: 0, replied: 0, meeting: 0, waiting: 0, closedYear: 0 }, sources: [] },
        needs: { ok: true, partial: false, rows: [], inquiries: {} }, schedule: { ok: true, events: [] }, listings: { ok: true, items: [], activeCount: 0, over30: 0, daysKnown: true },
        marketing: { blog: { ok: true, n: 0 }, marketUpdate: { ok: true, state: 'none', month: '2026-11' }, video: { ok: true, waiting: 0 }, ads: { ok: true, spend: 0, leads: 0 } }, touch: { ok: true, next7: 0, birthdaysWeek: 0, anniversariesMonth: 0 } };
      const html = page(d);
      for (const s of ['Nothing needs you right now', 'You’re all caught up.', 'New inquiries and client replies will show up here.', 'Nothing booked today.', 'Bookings from your Calendly page show up here.',
        'No inquiries yet. New ones land in your Inbox.', 'No active listings right now.', 'No new inquiries this month yet.', 'No birthdays or home anniversaries coming up.',
        '0 published', 'November Market Update', 'Not started', 'Nothing waiting', 'No ads running', 'All replied', 'All clear', 'None in the next 7 days']) assert(html.indexOf(s) !== -1, 'missing empty state: ' + s);
      assert(html.indexOf('This part couldn’t load.') === -1, 'no error text when everything loaded');
    });

    await check('Today (B): failure states — every source down: 200 with each section ok:false, the page shows its error per section, only cards with data; whole-page failure shows t.error + Try again', async () => {
      reset('fail');
      const r = await T.handleAdminToday(req('?fresh=1'), env, {}, { now: NOW }); assert.equal(r.status, 200);
      const j = await r.json();
      for (const k of ['inquiries', 'schedule', 'touch']) assert.equal(j[k].ok, false, k + ' should fail');
      assert(j.listings.ok && j.listings.feedDown === true && j.listings.items.length >= 1, 'feed down: listings stay, from the registry, with no days on market');
      for (const k of ['blog', 'marketUpdate', 'video', 'ads']) assert.equal(j.marketing[k].ok, false, 'marketing.' + k);
      assert.equal(j.needs.rows.length, 0); assert.equal(j.needs.partial, true);
      const html = page(j);
      assert(html.indexOf('Calendly couldn’t be reached. Your calendar is unchanged.') !== -1, 'schedule error');
      assert(html.indexOf('Nothing needs you right now') === -1, 'no all-clear claim when the inquiries could not be read');
      assert.equal((html.match(/This part couldn’t load\./g) || []).length, 4, 'needs, stages, sources, touch errors');
      assert(html.indexOf('Days on market are unavailable right now.') !== -1, 'listings feed-down line');
      assert.equal((html.match(/>Not available</g) || []).length, 4, 'four marketing rows not available');
      assert((T.BX_ADMIN_JS || T.CL_ADMIN_JS || html.indexOf('--td-n:1"') !== -1) && html.indexOf('New inquiries ·') === -1 && html.indexOf('Waiting on you') === -1 && html.indexOf('Birthdays &amp;') === -1, 'only the cards with data (Active listings from the registry)'); assert(html.indexOf('data-td-act="retry"') !== -1);
      els['td-root'] = { innerHTML: '' }; pctx.tdState.data = null; pctx.tdState.failed = true; pctx.tdRender();
      assert(els['td-root'].innerHTML.indexOf('Today couldn’t load. Check your connection and try again.') !== -1 && els['td-root'].innerHTML.indexOf('Try again') !== -1, 'whole-page error');
      pctx.tdState.failed = false; pctx.tdRender(); assert(els['td-root'].innerHTML.indexOf('Loading your day…') !== -1, 'loading state'); delete els['td-root'];
    });

    await check('Today (B): one slow source times out on its own (schedule only); the rest of the page still loads', async () => {
      reset('hang');
      const j = await today('?fresh=1', { timeoutMs: 60 });
      assert.equal(j.schedule.ok, false); assert.equal(j.schedule.error, 'timeout');
      assert(j.inquiries.ok && j.listings.ok && j.touch.ok && j.marketing.ads.ok, 'other sections must load');
    });

    await check('Today (B): 60 s D1 cache — second call is served from app_state with no loader call; ?fresh=1 rebuilds; first name stays per admin', async () => {
      reset('ok');
      await today(); const first = loaderCalls; assert(first > 0);
      const again = await today(); assert.equal(again.cached, true); assert.equal(loaderCalls, first, 'loaders ran again inside the cache window'); assert.equal(again.admin.firstName, 'Narges');
      const fresh = await today('?fresh=1'); assert.equal(fresh.cached, false); assert(loaderCalls > first);
      assert.equal(kvWrites, 0);
    });

    await check('Today (B): Privacy Policy intro matches the email footer (Ottawa, including Kanata, Nepean, Barrhaven and Orléans); no Gatineau', () => {
      const html = T.renderPrivacyPolicyPage(T.FALLBACK_CHROME);
      assert(html.indexOf('serving Ottawa, including Kanata, Nepean, Barrhaven and Orl&eacute;ans.') !== -1, 'new line missing');
      assert(html.indexOf('Orleans, and Gatineau') === -1, 'old line still there');
      inlineScriptsParse(html, 'privacy (B)');
    });
  } finally {
    // isolated vm contexts: nothing to restore in the shared smoke context
  }
};
