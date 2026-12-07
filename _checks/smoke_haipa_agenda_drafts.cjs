// OIH admin (2026-12-07): checks for _checks/patch_haipa_agenda_drafts.py (HAIPA Today / This Week pending drafts are
// the real review cards). Runs only when applied. Offline: D1, KV and the DOM are mocked; nothing is fetched or written.
// Fixture emails are @nrgtech.ca test addresses.
'use strict';
module.exports = async function haipaAgendaDraftsSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('// HAIPA-AGENDA-DRAFTS:BEGIN server') === -1) {
    console.log('  SKIP  HAIPA agenda drafts: not applied to this worker.js (see _checks/patch_haipa_agenda_drafts.py)');
    return;
  }
  const NAMES = ['handleHaipaAgenda', 'haipaDraftRowForCard', 'GOOGLE_ADS_LANDING_PAGES', 'renderAdminDashboardPage', 'FALLBACK_CHROME', 'TODAY_ADMIN_JS'];
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, Intl,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;
  const block = (name) => { const b = src.indexOf('HAIPA-AGENDA-DRAFTS:BEGIN ' + name); const e = src.indexOf('HAIPA-AGENDA-DRAFTS:END ' + name); return b === -1 || e === -1 ? '' : src.slice(src.indexOf('\n', b) + 1, src.lastIndexOf('\n', e)); };

  const NOW = Date.parse('2026-12-07T15:00:00Z'), H = 3600000;
  const LOGIN = 'narges@ottawaidealhomes.ca';
  const landingPath = Object.keys(T.GOOGLE_ADS_LANDING_PAGES || {})[0] || '/buyers';
  const ROWS = [
    { id: 71, type: 'follow_up_email', target_email: 'client-a@nrgtech.ca', subject: 'Following up on your showing', body: 'Hi there,\nThanks for coming by.', recipient_json: null, meta_json: JSON.stringify({ context: 'Recurring search: 3 bed in Barrhaven — 2 new homes', attachmentIds: ['buyer-guide'], cc: ['spouse@nrgtech.ca'] }), status: 'pending', created_by: 'system', created_at: NOW - 2 * H, resolved_at: null },
    { id: 72, type: 'newsletter', target_email: null, subject: 'December market update', body: 'Here is what moved this month.', recipient_json: JSON.stringify(['a@nrgtech.ca', 'b@nrgtech.ca', 'c@nrgtech.ca']), meta_json: null, status: 'pending', created_by: LOGIN, created_at: NOW - 5 * H, resolved_at: null },
    { id: 73, type: 'google_ads_campaign', target_email: null, subject: 'Ideal Buyer Program — Search', body: '$10/day · 4 keywords', recipient_json: null, meta_json: JSON.stringify({ dailyBudgetCad: 10, landingPath, keywords: ['ottawa realtor', 'buy home ottawa', 'first time buyer ottawa', 'ottawa buyer agent'], headlines: ['Buy in Ottawa', 'Ideal Buyer Program', 'Book a consult'], descriptions: ['A $2,000 welcome gift.', 'Narges guides you.'] }), status: 'pending', created_by: LOGIN, created_at: NOW - 26 * H, resolved_at: null },
    { id: 74, type: 'blog_post', target_email: null, subject: 'Winter curb appeal', body: 'Post body', recipient_json: null, meta_json: 'not json {', status: 'pending', created_by: LOGIN, created_at: NOW - 30 * H, resolved_at: null },
  ];

  await check('HAIPA drafts: nine blocks in place; page blocks template-safe; dashboard inline scripts parse; patch 1 refuses --remove while this is on top (LATER_PHASES)', () => {
    for (const n of ['server', 'client', 'css', 'sql', 'flag', 'html', 'render', 'wire', 'tdact']) assert(src.indexOf('HAIPA-AGENDA-DRAFTS:BEGIN ' + n) !== -1, 'block missing: ' + n);
    for (const n of ['client', 'html', 'render', 'wire', 'tdact', 'css']) { const t = block(n); assert(t.length > 0, n); assert(t.indexOf('\\') === -1 && t.indexOf('`') === -1 && t.indexOf('${') === -1, 'template-literal rule broken in ' + n); }
    const html = T.renderAdminDashboardPage(T.FALLBACK_CHROME, { name: 'Narges' });
    assert(inlineScriptsParse(html, 'admin dashboard (HAIPA drafts)') >= 1);
    assert(html.indexOf('function haDraftsHtml(rows)') !== -1 && html.indexOf('haWireDrafts(el);') !== -1, 'page helpers not rendered');
    assert(html.indexOf(".haipa-agenda-list .ha-draft .haipa-draft-card { max-width:none; margin-top:0; }") !== -1, 'css not rendered');
    assert(T.TODAY_ADMIN_JS.indexOf("if (a === 'haipa' && typeof activateHaipaTab === 'function') activateHaipaTab('today');") !== -1, 'Review lands on the Today tab');
    const p1 = require('fs').readFileSync(require('path').join(__dirname, 'patch_haipa_agenda_actions.py'), 'utf8');
    assert(p1.indexOf('LATER_PHASES = ["HAIPA-AGENDA-DRAFTS:BEGIN"]') !== -1, 'patch 1 must list this add-on in LATER_PHASES');
  });

  await check('HAIPA drafts: haipaDraftRowForCard — camelCase card shape, meta spread (ads fields), recipientCount, landingLabel, attachment ids, context + cc, bad meta_json tolerated', () => {
    const a = T.haipaDraftRowForCard(ROWS[0]);
    assert.equal(a.id, 71); assert.equal(a.type, 'follow_up_email'); assert.equal(a.targetEmail, 'client-a@nrgtech.ca'); assert.equal(a.subject, 'Following up on your showing');
    assert.equal(a.body, 'Hi there,\nThanks for coming by.'); assert.equal(a.status, 'pending'); assert.equal(a.createdAt, NOW - 2 * H); assert.equal(a.createdBy, 'system');
    assert.deepEqual(a.attachmentIds, ['buyer-guide']); assert.equal(a.context, 'Recurring search: 3 bed in Barrhaven — 2 new homes'); assert.deepEqual(a.cc, ['spouse@nrgtech.ca']);
    assert.equal(a.meta_json, ROWS[0].meta_json, 'meta_json kept for haipaDraftAttachmentIds'); assert(!('recipientCount' in a));
    const b = T.haipaDraftRowForCard(ROWS[1]);
    assert.equal(b.recipientCount, 3); assert.equal(b.targetEmail, null); assert.deepEqual(b.cc, []); assert.deepEqual(b.attachmentIds, []); assert.equal(b.context, null);
    const c = T.haipaDraftRowForCard(ROWS[2]);
    assert.equal(c.dailyBudgetCad, 10); assert.equal(c.landingPath, landingPath); assert.equal(c.keywords.length, 4); assert.equal(c.headlines.length, 3);
    assert.equal(c.landingLabel, T.GOOGLE_ADS_LANDING_PAGES[landingPath], 'landingLabel from the landing-page table');
    const d = T.haipaDraftRowForCard(ROWS[3]);
    assert.equal(d.type, 'blog_post'); assert.equal(d.subject, 'Winter curb appeal'); assert.deepEqual(d.cc, []); assert.equal(d.context, null);
    // meta can never overwrite the row's identity
    const e = T.haipaDraftRowForCard(Object.assign({}, ROWS[1], { meta_json: JSON.stringify({ id: 999, type: 'blog_post', status: 'sent', subject: 'x' }) }));
    assert.equal(e.id, 72); assert.equal(e.type, 'newsletter'); assert.equal(e.status, 'pending'); assert.equal(e.subject, 'December market update');
  });

  await check('HAIPA drafts API: the agenda returns pending drafts as card objects (SELECT *, status pending, newest first, limit 20); inquiries + subscribers untouched; 401 signed out', async () => {
    const sqls = [];
    const kv = { async get(k) { if (k === 'admin:session:tok') return LOGIN; if (k === 'admin:user:' + LOGIN) return JSON.stringify({ name: 'Narges', email: LOGIN }); return null; }, async put() { throw new Error('KV write'); }, async delete() { throw new Error('KV write'); } };
    const db = { prepare(q) { sqls.push(q); let a = []; const st = { bind(...b) { a = b; return st; },
      async run() { return { meta: { changes: 0 } }; },
      async first() { if (/FROM subscribers/.test(q)) return { n: 2 }; return null; },
      async all() {
        if (/^SELECT \* FROM inquiries/.test(q)) return { results: [] };
        if (/^SELECT \* FROM haipa_drafts/.test(q)) return { results: ROWS };
        if (/PRAGMA table_info/.test(q)) return { results: [{ name: 'folder' }] };
        return { results: [] };
      } }; return st; } };
    const env = { BLOG_KV: kv, OIH_DB: db };
    const res = await T.handleHaipaAgenda(new Request('https://ottawaidealhomes.ca/api/admin/haipa/agenda?range=today', { headers: { cookie: 'admin_session=tok' } }), env);
    assert.equal(res.status, 200);
    const j = await res.json();
    const dq = sqls.filter((q) => /FROM haipa_drafts/.test(q))[0];
    assert.equal(dq, "SELECT * FROM haipa_drafts WHERE status = 'pending' ORDER BY created_at DESC LIMIT 20", dq);
    assert.equal(j.pendingDrafts.length, 4);
    assert.deepEqual(j.pendingDrafts.map((d) => [d.id, d.type, d.targetEmail || null, d.recipientCount || null]), [[71, 'follow_up_email', 'client-a@nrgtech.ca', null], [72, 'newsletter', null, 3], [73, 'google_ads_campaign', null, null], [74, 'blog_post', null, null]]);
    assert.equal(j.pendingDrafts[0].body, ROWS[0].body, 'body travels (the card shows and edits it)');
    assert.equal(j.newSubscriberCount, 2); assert.deepEqual(j.newInquiries, []);
    assert.equal((await T.handleHaipaAgenda(new Request('https://ottawaidealhomes.ca/api/admin/haipa/agenda?range=week'), env)).status, 401);
  });

  // --- page script: the client block with the dashboard's card renderer stubbed ---
  const calls = [];
  const pctx = { console: { log() {}, error() {} }, Array, String, Object, JSON, Date, Math, Number, Boolean, parseInt, isFinite,
    escHtmlAdmin: (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    haipaFmtDate: (ts) => (ts ? 'DATE(' + ts + ')' : ''),
    haipaRenderDraftCard: (dr) => '<div class="haipa-draft-card" data-draft-id="' + dr.id + '" data-draft-type="' + dr.type + '"><p>' + dr.subject + '</p><div class="item-actions" data-role="actions"><button data-action="send">Approve &amp; Send</button><button data-action="edit">Edit</button><button data-action="discard">Discard</button></div></div>',
    haipaWireDraftCard: (card) => calls.push(['wire', card.getAttribute('data-draft-id')]),
  };
  pctx.globalThis = pctx; vm.createContext(pctx);
  new vm.Script(block('client'), { filename: 'haipa-agenda-drafts-client.js' }).runInContext(pctx);

  await check('HAIPA drafts page: each pending draft = lead line (context · drafted time · by whom · CC) + the real review card (Approve & Send / Edit / Discard); every card is wired; escaped; empty list = empty string', () => {
    const rows = ROWS.map(T.haipaDraftRowForCard);
    const html = pctx.haDraftsHtml(rows);
    assert.equal((html.match(/class="ha-draft" data-ha-draft-id="/g) || []).length, 4);
    assert(html.indexOf('<p class="panel-sub ha-draft-lead" style="margin:0 0 2px 0;">Recurring search: 3 bed in Barrhaven — 2 new homes &middot; Drafted DATE(' + (NOW - 2 * H) + ') &middot; CC: spouse@nrgtech.ca</p>') !== -1, 'lead line for the system draft: ' + html.slice(0, 300));
    assert(html.indexOf('Drafted DATE(' + (NOW - 5 * H) + ') by HAIPA for ' + LOGIN + '</p>') !== -1, 'lead line names who asked for it');
    for (const id of [71, 72, 73, 74]) assert(html.indexOf('data-draft-id="' + id + '" data-draft-type="') !== -1, 'card ' + id);
    assert((html.match(/data-action="send"/g) || []).length === 4 && (html.match(/data-action="discard"/g) || []).length === 4, 'actions on every card');
    const xss = pctx.haDraftsHtml([Object.assign({}, rows[0], { context: '<img src=x onerror=alert(1)>', cc: ['<b>x</b>@nrgtech.ca'] })]);
    assert(xss.indexOf('<img') === -1 && xss.indexOf('<b>') === -1, 'lead line escaped');
    assert.equal(pctx.haDraftsHtml([]), ''); assert.equal(pctx.haDraftsHtml(null), '');
    // wiring: every .ha-draft .haipa-draft-card goes through haipaWireDraftCard
    const mk = (id) => ({ getAttribute: () => String(id) });
    calls.length = 0;
    pctx.haWireDrafts({ querySelectorAll(q) { assert.equal(q, '.ha-draft .haipa-draft-card'); return [mk(71), mk(72)]; } });
    assert.deepEqual(calls, [['wire', '71'], ['wire', '72']]);
  });
};
