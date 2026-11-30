// B5b (2026-11-29): checks for _checks/patch_b5b_owner_docs.py (Narges's own contact lists her NRG Agent documents).
// They run only when the add-on is applied (nrgDocsForContact exists); otherwise one SKIP line.
'use strict';
module.exports = async function b5bSmoke({ check, ctx, assert, src }) {
  const T = ctx.__T || {};
  if (typeof T.nrgDocsForContact !== 'function' || typeof T.handleAdminNrgAgentDocuments !== 'function') {
    console.log('  SKIP  B5b owner documents: not applied to this worker.js (see _checks/patch_b5b_owner_docs.py)');
    return;
  }
  const LOGIN = 'narges@ottawaidealhomes.ca';
  const kv = { async get(k) { if (k === 'admin:session:tok') return LOGIN; if (k === 'admin:user:' + LOGIN) return JSON.stringify({ name: 'Narges', email: LOGIN }); return null; }, async put() {}, async delete() {} };
  const db = { prepare() { const st = { bind() { return st; }, async run() { return { meta: {} }; }, async first() { return null; }, async all() { return { results: [] }; } }; return st; } };
  const env = { BLOG_KV: kv, OIH_DB: db, NRG_AGENT_LEAD_KEY: 'lead-key' };
  const req = (q) => new Request('https://ottawaidealhomes.ca/api/admin/nrg-agent-documents?' + q, { headers: { cookie: 'admin_session=tok' } });
  // The live tenant-1 rows of 2026-11-29 (ag_documents), and the bridge's rules: a staff email gets the documents with
  // no client, a client email gets that client's documents, an address gets the CMAs whose subject is that address.
  const ROWS = [
    { id: 51, title: 'Sold Comparison: 6524 Tooney Drive vs 91 Christopher Hamilton Street', kind: 'report', clientEmail: null },
    { id: 50, title: 'CMA – 251 Tofino Private, Ottawa', kind: 'cma', clientEmail: null, address: '251 Tofino Private, Ottawa' },
    { id: 49, title: 'Ottawa at a Glance', kind: 'other', clientEmail: null },
    { id: 40, title: 'Living in Ottawa', kind: 'guide', clientEmail: null },
    { id: 23, title: 'Kanata Listing Comparison for Roozbeh Abbasi', kind: 'report', clientEmail: 'roozbehabbasi.b@gmail.com' },
    { id: 9, title: 'Note to self', kind: 'letter', clientEmail: 'nshahsavarani@gmail.com' },
    { id: 3, title: 'CMA – 251 Tofino Private, Ottawa, ON', kind: 'cma', clientEmail: null, address: '251 Tofino Private, Ottawa, ON' },
  ].map((r, i) => Object.assign({ createdAt: Date.UTC(2026, 10, 27) - i * 1000, contentType: 'application/pdf', bytes: 1000, oihInquiryId: null }, r));
  let calls = [], fail = {};
  const bridge = async (u) => {
    const url = new URL(String(u)); calls.push(url);
    const email = url.searchParams.get('email') || '', address = (url.searchParams.get('address') || '').toLowerCase();
    if (fail[email]) return new Response('{}', { status: fail[email] });
    const docs = ROWS.filter((r) => (email && r.clientEmail === email) || (email === LOGIN && !r.clientEmail) || (address && r.address && r.address.toLowerCase().indexOf(address.split(',')[0]) === 0));
    return new Response(JSON.stringify({ ok: true, documents: docs }), { headers: { 'content-type': 'application/json' } });
  };
  const open = async (q) => { T.nrgDocsCache.clear(); calls = []; return (await T.handleAdminNrgAgentDocuments(req(q), env)).json(); };
  const ids = (j) => j.documents.filter((d) => d.source === 'nrg-agent').map((d) => Number(d.id)).sort((a, b) => b - a).join(',');
  const saved = ctx.fetch;
  ctx.fetch = bridge;
  try {
    await check('B5b owner documents: her own contact (gmail, royallepage, shahsavarani; any case) lists her unattached NRG Agent documents incl. the 251 Tofino CMA, plus that address\'s own client docs', async () => {
      let j = await open('email=nshahsavarani%40gmail.com');
      assert.equal(j.nrgAgent, 'ok'); assert.equal(ids(j), '51,50,49,40,9,3', 'gmail contact: ' + ids(j));
      assert.deepEqual(calls.map((c) => c.searchParams.get('email')).sort(), [LOGIN, 'nshahsavarani@gmail.com'].sort(), 'asks as login + as the contact');
      assert(calls.every((c) => !c.searchParams.get('address')), 'no address upstream for a contact');
      for (const e of ['narges@royallepage.ca', 'Narges@Shahsavarani.com']) { j = await open('email=' + encodeURIComponent(e)); assert.equal(ids(j), '51,50,49,40,3', e + ': ' + ids(j)); assert.equal(calls.length, 2); }
      j = await open('email=' + encodeURIComponent(LOGIN)); assert.equal(ids(j), '51,50,49,40,3'); assert.equal(calls.length, 1, 'her login is asked once');
      assert(!JSON.stringify(j).includes('lead-key'), 'key leaked');
    });
    await check('B5b owner documents: an inquiry WITH an address is never widened (251 Tofino inquiry from narges@royallepage.ca -> only the 251 Tofino CMAs); other contacts unchanged', async () => {
      let j = await open('email=narges%40royallepage.ca&address=' + encodeURIComponent('251 Tofino Private, Ottawa, Ontario K2M 0B1'));
      assert.equal(calls.length, 1); assert.equal(calls[0].searchParams.get('email'), 'narges@royallepage.ca'); assert.equal(calls[0].searchParams.get('address'), '251 Tofino Private, Ottawa, Ontario K2M 0B1');
      assert.equal(ids(j), '50,3', 'inquiry: ' + ids(j));
      j = await open('email=a%40nrgtech.ca&address=' + encodeURIComponent('251, Tofino Private, Kanata'));
      assert.equal(calls[0].searchParams.get('address'), '251 Tofino Private, Kanata', 'B5 comma join kept');
      j = await open('email=roozbehabbasi.b%40gmail.com');
      assert.equal(calls.length, 1); assert.equal(calls[0].searchParams.get('email'), 'roozbehabbasi.b@gmail.com'); assert.equal(ids(j), '23', 'client contact: ' + ids(j));
    });
    await check('B5b owner documents: one of the two calls failing still shows what came back (unavailable line kept); both failing = B5 behaviour', async () => {
      fail = { 'nshahsavarani@gmail.com': 500 };
      let j = await open('email=nshahsavarani%40gmail.com');
      assert.equal(j.nrgAgent, 'unavailable'); assert.equal(j.nrgAgentReason, 'http_500'); assert.equal(ids(j), '51,50,49,40,3');
      fail = { [LOGIN]: 429, 'nshahsavarani@gmail.com': 429 };
      j = await open('email=nshahsavarani%40gmail.com');
      assert.equal(j.nrgAgent, 'unavailable'); assert.equal(j.nrgAgentReason, 'http_429'); assert.equal(ids(j), '');
      fail = {};
    });
    await check('B5b owner documents: wired through handleAdminNrgAgentDocuments, owner list holds her 4 addresses, no KV writes', () => {
      assert(src.includes('nrgDocsForContact(env, email, address, opts), // B5B-OWNER-DOCS'), 'handler not wired');
      assert(!src.includes('    fetchNrgAgentDocuments(env, { email, address: nrgDocsUpstreamAddress(address) }, opts),\n'), 'old direct call still there');
      assert.deepEqual(Array.from(T.OIH_OWNER_EMAILS).sort(), ['narges@ottawaidealhomes.ca', 'narges@royallepage.ca', 'narges@shahsavarani.com', 'nshahsavarani@gmail.com']);
      const block = src.slice(src.indexOf('// B5B-OWNER-DOCS:BEGIN server'), src.indexOf('// B5B-OWNER-DOCS:END server'));
      assert(block.length > 100 && !/BLOG_KV|\.put\(/.test(block), 'owner block must not touch KV');
    });
  } finally { ctx.fetch = saved; T.nrgDocsCache.clear(); }
};
