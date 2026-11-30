// Claims hygiene smoke checks (2026-11-24), run by smoke.cjs. They only run when _checks/patch_claims_hygiene.py has
// been applied (the HYGIENE constant exists); otherwise one SKIP line and no checks.
// The gate FAILS on the real worker.js (the file deploy.sh uploads) while a HYGIENE fact still starts "__CONFIRM__".
const SITE = 'https://ottawaidealhomes.ca';

module.exports = async function hygieneSmoke({ check, ctx, vm, assert, src, realFile, inlineScriptsParse }) {
  const H = new vm.Script('typeof HYGIENE === "undefined" ? undefined : HYGIENE').runInContext(ctx);
  if (!H) {
    console.log('  SKIP  Claims hygiene: not applied to this worker.js (see _checks/patch_claims_hygiene.py)');
    return;
  }
  const decode = (s) => String(s)
    .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&rsquo;/g, '’').replace(/&lsquo;/g, '‘').replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/&reg;/g, '®').replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&middot;/g, '·').replace(/&rarr;/g, '→').replace(/&larr;/g, '←').replace(/&hellip;/g, '…').replace(/&amp;/g, '&');
  const visible = (html) => {
    const metas = [...html.matchAll(/<meta (?:name|property)="(?:description|og:description|og:title|twitter:description)" content="([^"]*)"/g)].map((m) => m[1]).join(' \n ');
    const body = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ');
    return decode(metas + ' \n ' + body).replace(/\s+/g, ' ');
  };
  const norm = (s) => decode(String(s).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

  // Serve every page a row touches through the real Worker entry point (chrome from a stub WordPress head).
  // The stub footer carries the WordPress template's real Office hours line, so the footer fix (vis) is exercised.
  const wpHead = '<html><head><title>x</title></head><body><footer class="wp-block-template-part"><div class="oih-ftr-body"><div style="margin-bottom:10px">Monday to Friday<br>8am to 5pm</div></div><div class="wp-block-group"><p class="has-text-align-center has-small-font-size wp-block-paragraph">Powered by</p></div></footer></body></html>';
  const kv = { get: async () => null, put: async () => {}, delete: async () => {}, list: async () => ({ keys: [] }), getWithMetadata: async () => ({ value: null }) };
  const routes = [...new Set(H.rows.map((r) => r.route).concat(['/', '/narges', '/faq', '/about', '/contact', '/buyers']))];
  const pages = {};
  const saved = ctx.fetch;
  ctx.fetch = async (u) => (String(u).includes('public-api.wordpress.com') ? new Response('[]', { headers: { 'x-wp-totalpages': '1' } }) : new Response(wpHead));
  try {
    for (const p of routes) {
      const r = await ctx.__wk.fetch(new Request(SITE + p), { BLOG_KV: kv }, { waitUntil() {}, passThroughOnException() {} });
      pages[p] = { status: r.status, html: await r.text() };
    }
  } finally { ctx.fetch = saved; }

  await check('Claims hygiene: every touched page renders (200) and all its inline scripts parse (' + routes.length + ' routes)', () => {
    for (const [p, { status, html }] of Object.entries(pages)) {
      assert.equal(status, 200, p + ' status ' + status);
      inlineScriptsParse(html, 'hygiene ' + p);
    }
  });

  await check('Claims hygiene: replaced phrases are gone from their pages and the replacements are in (rows on, gated rows per HYGIENE facts)', () => {
    const missing = [];
    const visOn = new vm.Script('typeof VIS_FACTS !== "undefined"').runInContext(ctx);
    for (const row of H.rows.filter((r) => r.on && (r.requires !== 'vis' || visOn))) {
      const text = visible(pages[row.route].html);
      for (const s of row.subs) {
        if (s.after === s.before) continue; // gated row whose answer keeps today's text (P.Eng. yes)
        if (text.includes(norm(s.before))) missing.push(row.id + ' still shows: ' + norm(s.before).slice(0, 70));
        // the replacement must be in the source line; on the page too unless the block is behind the guide gate
        if (!src.includes(s.after)) missing.push(row.id + ' replacement not in source');
      }
    }
    assert.deepEqual(missing, []);
  });

  await check('Claims hygiene: "keep" rows unchanged (Quebec broker, neighbourhood labels, MLS disclaimers); rows 22/23 moved to vis', () => {
    assert.equal(src.split('trusted Quebec broker').length - 1, 2 + (src.includes('// HYGIENE:BEGIN facts') ? (JSON.stringify(H).split('trusted Quebec broker').length - 1) : 0), 'row 37');
    for (const k of ['Best areas for first-time buyers', 'Best areas for families', 'believed accurate but not guaranteed', 'deemed reliable but is not guaranteed']) assert(src.includes(k), 'keep item missing: ' + k);
    const faq = visible(pages['/faq'].html);
    assert(/trusted Quebec broker/.test(faq), 'row 37 not on /faq');
    assert.deepEqual(H.notApplied.map((n) => n.id + ':' + n.status), ['22:moved to vis', '23:moved to vis', '37:keep', '38:keep', '39:keep', '40:out of scope', '41:out of scope']);
  });

  await check('Claims hygiene: no expert / trusted (about Narges) / specialist / best value / best ratio left on the touched public pages', () => {
    // Phrases of rows switched off by the skip list are allowed back; "trusted Quebec broker" is a keep row.
    const allowed = H.rows.filter((r) => !r.on).flatMap((r) => r.subs.map((s) => norm(s.before)));
    // Row 40 (homepage tagline) is patch_vis_ab.py's; without vis it is still there by design.
    const visApplied = new vm.Script('typeof VIS_FACTS !== "undefined"').runInContext(ctx);
    if (!visApplied) allowed.push('Your Trusted Ottawa Real Estate Expert');
    // "mortgage specialist" names a third party's job (FAQ), not a claim about Narges.
    allowed.push('mortgage specialist');
    const bad = [];
    for (const [p, { html }] of Object.entries(pages)) {
      let text = visible(html);
      for (const a of allowed.concat(['trusted Quebec broker'])) text = text.split(a).join(' ');
      for (const re of [/\bexpert(s|ise)?\b/gi, /\btrusted\b/gi, /\bspeciali(st|ty|zes|ses)\b/gi, /\bbest value\b/gi, /\bbest (return-to-cost )?ratio\b/gi]) {
        for (const m of text.matchAll(re)) bad.push(p + ': "' + text.slice(Math.max(0, m.index - 40), m.index + 40).trim() + '"');
      }
    }
    assert.deepEqual(bad, []);
  });

  await check('Claims hygiene: row 44: the unsourced Curb Appeal bar is gone from the renovation hub ROI chart, the other bars still render', () => {
    const row = H.rows.find((r) => r.id === '44');
    const hub = visible(pages['/resources/renovation-hub'].html);
    if (row && row.on) assert(!/Curb Appeal & Landscaping[^.]{0,40}100/.test(hub) && !hub.includes('Often 100%+ of cost recouped relative to its low upfront price'), 'curb appeal ROI bar still on the chart');
    // The vis add-on (_checks/patch_vis_addon.py) removes these three unsourced bars too, and with them the chart
    // (checked in smoke_vis_addon.cjs); without it they must still render.
    const addon = new vm.Script('typeof VIS_ADDON === "undefined" ? undefined : VIS_ADDON').runInContext(ctx);
    if (!addon) for (const k of ['Kitchen Renovation', 'Bathroom Renovation', 'Basement Finishing']) assert(hub.includes(k), 'chart bar missing: ' + k);
  });

  await check('Claims hygiene + visibility: shared facts (yearsInvesting, licensedSince, pEngLicensed) agree when both add-ons are applied', () => {
    const VF = new vm.Script('typeof VIS_FACTS === "undefined" ? undefined : VIS_FACTS').runInContext(ctx);
    if (!VF) { console.log('        (visibility add-on not applied: nothing to compare)'); return; }
    for (const k of ['yearsInvesting', 'licensedSince', 'pEngLicensed', 'officeHours']) assert.equal(H.facts[k], VF[k], k + ': hygiene says ' + JSON.stringify(H.facts[k]) + ', VIS_FACTS says ' + JSON.stringify(VF[k]) + ' -- re-run patch_claims_hygiene.py after changing VIS_FACTS');
  });

  await check('Claims hygiene: final facts (2026-11-25) on the public pages: no licence year, P.Eng., old education wording, award, old hours or "20 years"; new hours shown', () => {
    const visApplied = new vm.Script('typeof VIS_FACTS !== "undefined"').runInContext(ctx);
    const F = H.facts; const bad = [];
    const withLd = (html) => visible(html) + ' ' + [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]).join(' ');
    // The vis add-on (_checks/patch_vis_addon.py) brings back exactly these strings on Narges's follow-up answers
    // (award option 2, Monday-Friday hours, PerPalate as Crema House); they are checked in smoke_vis_addon.cjs.
    // Only those exact strings are lifted out: any other award, PerPalate, BB Cafe or "Monday to Friday" text still fails.
    const addon = new vm.Script('typeof VIS_ADDON === "undefined" ? undefined : VIS_ADDON').runInContext(ctx);
    const addonOk = addon ? [norm(addon.perPalateHtml), addon.awardSentence, JSON.stringify(addon.award), addon.officeHours] : [];
    for (const [p, { html }] of Object.entries(pages)) {
      let t = withLd(html);
      for (const ok of addonOk) t = t.split(ok).join(' ');
      if (!visApplied) t = t.split('Monday to Friday 8am to 5pm').join(' '); // the footer line is vis's (footer-live)
      const rules = [/PerPalate/i, /BB Caf/i, /bbcafeottawa/i, /Richard Robbins/i, /P\.Eng/, /Professional Engineer/, /Information Management/, /\(2014\)/, /Sprott/, /licensed since/i, /since 2021/, /Sales Achievement/, /Red Diamond/, /\b20 years\b/, /two decades/i, /8am to 5pm/, /5:00 p\.m\./, /Monday to Friday/, /co-?founder of NRGTech/i];
      if (['/', '/narges', '/faq', '/about', '/contact', '/buyers'].includes(p)) rules.push(/\b2021\b/);
      if (!visApplied && (p === '/narges' || p === '/faq')) continue; // /narges bio 1 + FAQ "Who is Narges" are vis's lines
      for (const re of rules) { const m = re.exec(t); if (m) bad.push(p + ' ' + re + ': "' + t.slice(Math.max(0, m.index - 50), m.index + 50).trim() + '"'); }
    }
    assert.deepEqual(bad, []);
    // Row 49g is skipped (Roozbeh kept the Gatineau wording, 2026-11-20): its original text must still be on /buyers.
    const g = H.rows.find((r) => r.id === '49g');
    if (g && !g.on) assert(pages['/buyers'].html.includes(g.subs[0].before), '/buyers lost the kept Gatineau wording (row 49g is skipped)');
    if (F.officeHours) {
      for (const p of ['/contact', '/narges', '/faq']) assert(visible(pages[p].html).includes(F.officeHours), p + ' must show ' + F.officeHours);
      if (visApplied) assert(visible(pages['/'].html).includes(F.officeHours) && !visible(pages['/'].html).includes('8am to 5pm'), 'footer hours (vis footer-live)');
    }
  });

  await check('Claims hygiene: deploy gate (fails on the real worker.js while a HYGIENE fact starts __CONFIRM__)', () => {
    const todo = Object.entries(H.facts).filter(([, v]) => String(v).startsWith('__CONFIRM__')).map(([k]) => k);
    if (todo.length) {
      if (realFile) throw new Error('HYGIENE facts still have ' + todo.length + ' __CONFIRM__ placeholder(s): ' + todo.join(', ') + ' -- fill HYGIENE_FACTS in _checks/patch_claims_hygiene.py and re-apply with --strict');
      console.log('        (copy, so allowed: ' + todo.length + ' placeholder(s) left: ' + todo.join(', ') + ')');
    }
  });
};
