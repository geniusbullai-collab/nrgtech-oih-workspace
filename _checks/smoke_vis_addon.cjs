// Visibility add-on smoke checks (2026-11-25), run by smoke.cjs. They only run when _checks/patch_vis_addon.py has been
// applied to the worker.js under test (the VIS_ADDON record exists); otherwise one SKIP line and no checks, so a
// worker.js without the add-on (for example live a9b15f9e) still passes the suite.
// Pages are served through the real Worker entry point with a stub WordPress chrome whose footer carries the
// office-hours line the WordPress template has today ("9 am–7 pm", seen on the WP origin 2026-11-25); the older
// template line ("Monday to Friday<br>8am to 5pm", still used by smoke_hygiene.cjs's stub) is checked too.
const SITE = 'https://ottawaidealhomes.ca';

module.exports = async function visAddonSmoke({ check, ctx, vm, assert, src, inlineScriptsParse }) {
  const A = new vm.Script('typeof VIS_ADDON === "undefined" ? undefined : VIS_ADDON').runInContext(ctx);
  if (!A) {
    console.log('  SKIP  Visibility add-on: not applied to this worker.js (see _checks/patch_vis_addon.py)');
    return;
  }
  const V = new vm.Script('({ VIS_FACTS: typeof VIS_FACTS === "undefined" ? undefined : VIS_FACTS, HYGIENE: typeof HYGIENE === "undefined" ? undefined : HYGIENE, RENOVATION_HUB_CONTENT: typeof RENOVATION_HUB_CONTENT === "undefined" ? undefined : RENOVATION_HUB_CONTENT })').runInContext(ctx);
  const visible = (html) => html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const ldRaw = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const graphOf = (html) => { const g = ldRaw(html).map((t) => JSON.parse(t)).filter((b) => b['@graph']); assert.equal(g.length, 1, 'expected one @graph, got ' + g.length); return g[0]['@graph']; };

  const wpHead = '<html><head><title>x</title></head><body><footer class="wp-block-template-part"><div class="oih-ftr-body"><div style="margin-bottom:8px">1723 Carling Avenue<br>Ottawa, Ontario K2A 1C8</div>\n<div style="margin-bottom:10px">9 am–7 pm</div></div><div class="wp-block-group"><p class="has-text-align-center has-small-font-size wp-block-paragraph">Powered by</p></div></footer></body></html>';
  const kv = { get: async () => null, put: async () => {}, delete: async () => {}, list: async () => ({ keys: [] }), getWithMetadata: async () => ({ value: null }) };
  const routes = ['/', '/narges', '/about', '/faq', '/contact', '/buyers', '/services', '/resources/renovation-hub'];
  const pages = {};
  const saved = ctx.fetch;
  ctx.fetch = async (u) => (String(u).includes('public-api.wordpress.com') ? new Response('[]', { headers: { 'x-wp-totalpages': '1' } }) : new Response(wpHead));
  try {
    for (const p of routes) {
      const r = await ctx.__wk.fetch(new Request(SITE + p), { BLOG_KV: kv }, { waitUntil() {}, passThroughOnException() {} });
      pages[p] = { status: r.status, html: await r.text() };
    }
  } finally { ctx.fetch = saved; }

  await check('Vis add-on: touched pages render (200), inline scripts parse, every JSON-LD block parses on /, /narges, /about, /faq', () => {
    for (const [p, { status, html }] of Object.entries(pages)) { assert.equal(status, 200, p + ' status ' + status); inlineScriptsParse(html, 'vis add-on ' + p); }
    for (const p of ['/', '/narges', '/about', '/faq']) {
      const raw = ldRaw(pages[p].html); assert(raw.length >= 1, p + ': no JSON-LD');
      for (const t of raw) JSON.parse(t);
    }
  });

  await check('Vis add-on 1: award sentence once in /narges bio paragraph 2; Person.award = "Sales Achievement Award, Royal LePage (2022)" on /, /narges, /about, /faq; no team award', () => {
    const n = pages['/narges'].html;
    assert.equal(A.awardSentence, 'She received a Sales Achievement Award from Royal LePage in 2022.');
    assert.equal(n.split(A.awardSentence).length - 1, 1, 'award sentence count on /narges');
    assert(/<p[^>]*>As Founder &amp; CEO of Ottawa Ideal Homes, Narges[^<]*across the region\. She received a Sales Achievement Award from Royal LePage in 2022\.<\/p>/.test(n), 'award sentence must close bio paragraph 2');
    for (const p of ['/', '/narges', '/about', '/faq']) {
      const person = graphOf(pages[p].html).find((x) => x['@type'] === 'Person');
      assert.equal(person.award, 'Sales Achievement Award, Royal LePage (2022)', p + ': Person.award');
    }
    for (const [p, { html }] of Object.entries(pages)) {
      assert(!/Red Diamond/i.test(html), p + ': Red Diamond (team award) on a public page');
      assert(!/award-winning/i.test(html), p + ': "award-winning"');
    }
    assert.equal(V.VIS_FACTS.personAward, A.award);
  });

  await check('Vis add-on 2: RealEstateAgent.openingHoursSpecification = Mo-Fr 09:00-19:00 in the graph on /, /narges, /about, /faq', () => {
    const want = [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '09:00', closes: '19:00' }];
    for (const p of ['/', '/narges', '/about', '/faq']) {
      const g = graphOf(pages[p].html);
      const biz = g.find((x) => x['@type'] === 'RealEstateAgent');
      assert.deepEqual(biz.openingHoursSpecification, want, p + ': openingHoursSpecification');
      assert(!('openingHoursSpecification' in g.find((x) => x['@type'] === 'Person')), p + ': hours belong on the business, not the Person');
    }
  });

  await check('Vis add-on 2: "Monday to Friday, 9 am–7 pm" in the footer of every served page, on /contact, the /narges Hours card and the /faq answer; no bare "9 am–7 pm" left', () => {
    const H = A.officeHours; assert.equal(H, 'Monday to Friday, 9 am–7 pm');
    assert.equal(V.VIS_FACTS.officeHours, H); if (V.HYGIENE) assert.equal(V.HYGIENE.facts.officeHours, H, 'HYGIENE record officeHours');
    for (const [p, { html }] of Object.entries(pages)) {
      // some pages (/buyers) have their own <footer> above the site footer: check every footer element
      const footers = [...html.matchAll(/<footer[\s\S]*?<\/footer>/g)].map((m) => m[0]);
      assert(footers.length, p + ': no footer');
      assert(footers.some((x) => x.includes(H)), p + ': footer hours');
      assert(!footers.some((x) => x.includes('8am to 5pm')), p + ': old WordPress hours in a footer');
      const t = visible(html);
      assert.equal(t.split('9 am–7 pm').length - 1, t.split(H).length - 1, p + ': a "9 am–7 pm" without "Monday to Friday" on the page');
    }
    const fix = new vm.Script('visFooterFixes').runInContext(ctx);
    for (const wp of ['<div style="margin-bottom:10px">9 am–7 pm</div>', '<div style="margin-bottom:10px">9 am&#8211;7 pm</div>', '<div style="margin-bottom:10px">Monday to Friday<br>8am to 5pm</div>', '<div style="margin-bottom:10px">Monday to Friday<br />8am to 5pm</div>']) {
      const once = fix(wp);
      assert.equal(once, '<div style="margin-bottom:10px">' + H + '</div>', 'footer fix for ' + wp + ' gave ' + once);
      assert.equal(fix(once), once, 'footer fix must not add the days twice');
    }
    assert(pages['/contact'].html.includes('<div class="info-body">' + H + '</div>'), '/contact Business Hours card');
    assert(pages['/narges'].html.includes('margin:0">' + H + '</p>'), '/narges Hours card');
    assert(visible(pages['/faq'].html).includes('and is open ' + H + '. HAI and our online tools are available any time.'), '/faq office answer');
    const fq = ldRaw(pages['/faq'].html).map((t) => JSON.parse(t)).find((b) => b['@type'] === 'FAQPage');
    assert(fq && JSON.stringify(fq).includes('and is open ' + H + '.'), 'FAQPage JSON-LD answer carries the new hours');
  });

  await check('Vis add-on 3: /narges has the PerPalate / Crema House paragraph once; no BB Cafe, bbcafeottawa or Richard Robbins on any touched page', () => {
    const n = pages['/narges'].html;
    assert.equal(n.split(A.perPalateHtml).length - 1, 1, 'PerPalate paragraph count');
    assert(n.includes('>' + A.perPalateHtml + '</p>'), 'PerPalate paragraph is its own <p>');
    assert(/Crema House/.test(visible(n)), 'Crema House not visible on /narges');
    assert.equal((n.match(/PerPalate/g) || []).length, 1, 'PerPalate mentioned more than once on /narges');
    for (const [p, { html }] of Object.entries(pages)) {
      assert(!/BB Caf/i.test(html) && !/bbcafeottawa/i.test(html), p + ': BB Cafe still present');
      assert(!/Richard Robbins/i.test(html), p + ': Richard Robbins present');
    }
  });

  await check('Vis add-on 4: renovation hub: kitchen/bathroom/basement ROI percentages and the chart section are gone; the other sections still render', () => {
    const h = pages['/resources/renovation-hub'].html; const t = visible(h);
    for (const k of ['70–80%', '60–70%', '50–75%', 'Kitchen Renovation 75%', 'Bathroom Renovation 65%', 'Basement Finishing 60%']) assert(!t.includes(k), 'still on the hub: ' + k);
    assert(!h.includes('class="rh-roi"') && !h.includes('class="rh-roi-item"') && !/ROI AT A GLANCE/.test(h), 'ROI chart section still rendered');
    assert(!V.RENOVATION_HUB_CONTENT.layout.includes('roi'), 'layout still lists roi');
    assert.deepEqual((V.RENOVATION_HUB_CONTENT.roi || []).filter((r) => r && r.label), [], 'roi bars left in the content');
    for (const k of ['The Renovations Worth Doing', 'Your Renovation Journey, Step by Step', 'Know Your Renovation ROI']) assert(t.includes(k), 'hub section missing: ' + k);
  });

  await check('Vis add-on: no patch marker visible on the touched pages', () => {
    for (const [p, { html }] of Object.entries(pages)) {
      const m = /[A-Z0-9-]{3,}:(BEGIN|END) [a-z0-9-]+/.exec(visible(html));
      assert(!m, p + ': patch marker visible: ' + (m && m[0]));
    }
    assert(src.includes('// VIS-ADDON:BEGIN record') && src.includes('// VIS-ADDON:END record'), 'record markers');
  });
};
