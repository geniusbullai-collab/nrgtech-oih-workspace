// Visibility add-on 2 smoke checks (2026-11-25), run by smoke.cjs. They only run when _checks/patch_vis_addon2.py has
// been applied to the worker.js under test (VS_PROMPT_VERSION is "2026-11-25.1" or later); otherwise one SKIP line and
// no checks, so a worker.js without the add-on (for example live 9d65115e) still passes the suite.
// The 34 renovation pairs are read from patch_vis_addon2.py itself, so the check and the patch cannot drift apart.
const fs = require('fs'), path = require('path');
const SITE = 'https://ottawaidealhomes.ca';

module.exports = async function visAddon2Smoke({ check, ctx, vm, assert, src, inlineScriptsParse }) {
  const X = new vm.Script('({ ver: typeof VS_PROMPT_VERSION === "undefined" ? undefined : VS_PROMPT_VERSION, persona: typeof VS_PERSONA_DEFAULT === "undefined" ? undefined : VS_PERSONA_DEFAULT, build: typeof vsBuildSystemPrompt === "undefined" ? undefined : vsBuildSystemPrompt, hub: typeof NAIGES_HUB === "undefined" ? undefined : NAIGES_HUB })').runInContext(ctx);
  if (!X.ver || X.ver < '2026-11-25.1') {
    console.log('  SKIP  Visibility add-on 2: not applied to this worker.js (see _checks/patch_vis_addon2.py)');
    return;
  }
  const SENTENCE = 'She received a Sales Achievement Award from Royal LePage in 2022; mention it only when the brief asks about her background, say it exactly that way, never describe her as award-winning and never mention any other award. She teaches; she does not hype.';
  const py = fs.readFileSync(path.join(__dirname, 'patch_vis_addon2.py'), 'utf8');
  const a = py.indexOf("RENO = json.loads(r'''") + "RENO = json.loads(r'''".length;
  const RENO = JSON.parse(py.slice(a, py.indexOf("''')", a)));

  await check('Vis add-on 2 (1): Video Studio persona has the 2022 award sentence and no Red Diamond; prompt version 2026-11-25.1; the built prompt (empty KV persona) carries it', () => {
    assert.equal(X.ver, '2026-11-25.1');
    assert(!/Red Diamond/i.test(X.persona), 'Red Diamond still in VS_PERSONA_DEFAULT');
    assert(!/award winner|award-winning (agent|realtor)/i.test(X.persona.replace('never describe her as award-winning', '')), 'award-winner wording in the persona');
    assert.equal(X.persona.split(SENTENCE).length - 1, 1, 'the 2022 sentence must appear once in VS_PERSONA_DEFAULT');
    for (const lang of ['en', 'fa']) {
      const sys = X.build({ personaSystem: '', disclosureEn: 'x', disclosureFa: 'x' }, lang);
      assert(sys.includes(SENTENCE) && !/Red Diamond/i.test(sys), lang + ': built system prompt');
    }
  });

  await check('Vis add-on 2 (1): NAIGES hub persona page: credentials line rewritten, "Red Diamond · " and "awards" vocabulary gone; gala transcripts untouched', () => {
    const html = X.hub.pages.persona.html;
    assert(html.includes('<li>Credentials: she received a Sales Achievement Award from Royal LePage in 2022, her only individual award.'), 'credentials line');
    assert(!html.includes('Credibility she states herself') && !html.includes('<strong>Red Diamond Award</strong> winner'), 'old credentials line still there');
    assert(!html.includes('gala night · Red Diamond ·') && html.includes('gala night · realistic'), 'vocabulary item');
    assert(html.includes('coffee, weather, art.</li>') && !html.includes('art, awards'), 'Life vlog moments');
    for (const id of ['videos/3q-oiV-UJdQ', 'videos/LetHVT8fQiU']) assert(X.hub.pages[id] && X.hub.pages[id].html.includes('رد دایموند'), id + ': verbatim gala transcript must stay as recorded');
  });

  await check('Vis add-on 2 (2): all 34 renovation swaps in the source (27 required + O1-O7), each replacement once, each old text gone; O8 not applied', () => {
    assert.equal(RENO.length, 34); assert.equal(RENO.filter((r) => r.tier === 'required').length, 27);
    assert.deepEqual(RENO.filter((r) => r.tier !== 'required').map((r) => r.id), ['O1', 'O2', 'O3', 'O4', 'O5', 'O6', 'O7']);
    const bad = [];
    for (const r of RENO) {
      if (src.includes(r.find)) bad.push(r.id + ' old text still in source');
      if (src.split(r.replace).length - 1 !== 1) bad.push(r.id + ' replacement count ' + (src.split(r.replace).length - 1));
    }
    assert.deepEqual(bad, []);
    assert(src.includes('{ q: "What\'s the ROI on curb appeal and landscaping?", a: "It varies by home and market'), 'O8 must stay as is');
  });

  const routes = ['/resources/renovation-hub', '/resources/renovation-hub/kitchen-renovations', '/resources/renovation-hub/bathroom-updates', '/resources/renovation-hub/basement-finishing',
    '/resources/renovation-hub/curb-appeal-landscaping', '/resources/renovation-hub/renovate-or-adjust-price', '/resources/renovation-hub/financing-your-renovation'];
  const kv = { get: async () => null, put: async () => {}, delete: async () => {}, list: async () => ({ keys: [] }), getWithMetadata: async () => ({ value: null }) };
  const pages = {};
  const saved = ctx.fetch;
  ctx.fetch = async (u) => (String(u).includes('public-api.wordpress.com') ? new Response('[]', { headers: { 'x-wp-totalpages': '1' } }) : new Response('<html><head></head><body><footer class="wp-block-template-part"><p>Powered by</p></footer></body></html>'));
  try {
    for (const p of routes) {
      const r = await ctx.__wk.fetch(new Request(SITE + p), { BLOG_KV: kv }, { waitUntil() {}, passThroughOnException() {} });
      pages[p] = { status: r.status, html: await r.text() };
    }
  } finally { ctx.fetch = saved; }

  await check('Vis add-on 2 (2): renovation hub + 6 detail pages render (200), inline scripts and JSON-LD parse; no 70-80 / 60-70 / 50-75 and no "consistently return(s) the most" on the hub, kitchen, bathroom and basement pages', () => {
    for (const [p, { status, html }] of Object.entries(pages)) {
      assert.equal(status, 200, p + ' status ' + status);
      inlineScriptsParse(html, 'vis add-on 2 ' + p);
      for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(m[1]);
    }
    const bad = [];
    for (const p of routes.slice(0, 4)) {
      const h = pages[p].html;
      for (const re of [/70\s*(–|-|&ndash;|&#8211;)\s*80\s*%/, /60\s*(–|-|&ndash;|&#8211;)\s*70\s*%/, /50\s*(–|-|&ndash;|&#8211;)\s*75\s*%/, /consistently returns? the most/i, /highest-ROI/i]) {
        const m = re.exec(h); if (m) bad.push(p + ' ' + re + ': "' + h.slice(Math.max(0, m.index - 50), m.index + 40) + '"');
      }
    }
    assert.deepEqual(bad, []);
  });
};
