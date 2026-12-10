// OIH (2026-12-10): checks for _checks/patch_community_three_pages.py (Glebe & Old Ottawa South, Riverside South &
// Findlay Creek, Stittsville community pages; Ottawa Guide Learn More links; Community Hub tiles; two search areas).
// Runs only when applied. Offline: nothing is fetched or written.
'use strict';
module.exports = async function communityThreePagesSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('// COMMUNITY-3PAGES:BEGIN pages') === -1) {
    console.log('  SKIP  community pages (Glebe, Riverside South, Stittsville): not applied (see _checks/patch_community_three_pages.py)');
    return;
  }
  const NAMES = ['getSharedChrome', 'renderCommunityDetailPage', 'renderResourceHubPage', 'renderHomePage', 'COMMUNITY_DETAIL_PAGES', 'COMMUNITY_HUB_CONTENT',
    'OTTAWA_GUIDE_CONTENT', 'ottawaAreaDef', 'SEARCH_AREAS', 'RESOURCE_DETAIL_HERO_SCENES', 'sitemapResponse'];
  const wpHome = '<html><head></head><body></body></html>';
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, fetch: async () => new Response(wpHome),
    crypto: require('crypto').webcrypto, Intl, btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;
  const chrome = await T.getSharedChrome();
  const SLUGS = ['glebe', 'riverside-south', 'stittsville'];

  await check('community pages: Glebe, Riverside South, Stittsville render with hero scene, map pins, listings block and parsing inline scripts', () => {
    for (const slug of SLUGS) {
      const page = T.COMMUNITY_DETAIL_PAGES[slug];
      assert(page && page.slug === slug, 'page missing: ' + slug);
      assert(T.RESOURCE_DETAIL_HERO_SCENES[page.heroScene], 'no hero scene for ' + slug);
      for (const list of ['neighbourhoods', 'schools', 'shopping', 'dining', 'attractions']) {
        assert(page[list].length >= 4, slug + ' ' + list + ' too short');
        for (const it of page[list]) {
          assert(typeof it.lat === 'number' && typeof it.lng === 'number', slug + ': no pin for ' + it.name);
          // every pin inside the Ottawa area (a typo in a coordinate would land it elsewhere)
          assert(it.lat > 45.2 && it.lat < 45.45 && it.lng > -76.0 && it.lng < -75.55, slug + ': pin out of area ' + it.name);
        }
      }
      const html = T.renderCommunityDetailPage(chrome, slug);
      assert(html && html.includes('<h1') && html.includes(page.heroTitle.split(' — ')[0].replace(/&/g, '&amp;')), slug + ' hero title');
      assert(html.includes('id="rd-mls-area"'), slug + ' listings block');
      const sel = html.match(/<option value="([^"]*)" selected>/);
      assert(sel && sel[1] === page.mlsPreview.defaultArea.replace(/&/g, '&amp;'), slug + ' preset area: ' + (sel && sel[1]));
      assert(inlineScriptsParse(html, slug) > 0, slug + ' has no inline scripts');
    }
  });

  // _checks/patch_community_home_tiles.py (2026-12-10) puts the three tiles on the homepage too (11 tiles + their CSS).
  const homeTiles = src.indexOf('COMMUNITY-HOME-TILES') !== -1;
  await check('community pages: Ottawa Guide tiles all link to a page; Community Hub has 11 tiles; homepage ' + (homeTiles ? 'shows all 11 with their animation CSS' : 'keeps its 8'), () => {
    for (const m of T.OTTAWA_GUIDE_CONTENT.mosaic) {
      assert(m.detailUrl, 'Ottawa Guide tile without Learn More: ' + m.title);
      const slug = m.detailUrl.split('/').pop();
      assert(T.COMMUNITY_DETAIL_PAGES[slug], 'Ottawa Guide link to a missing page: ' + m.detailUrl);
    }
    const hub = T.COMMUNITY_HUB_CONTENT.mosaic;
    assert(hub.length === 11, 'hub tiles: ' + hub.length);
    for (const s of SLUGS) assert(hub.some((m) => m.detailUrl === '/resources/community-hub/' + s), 'hub tile missing: ' + s);
    const hubHtml = T.renderResourceHubPage(chrome, 'community-hub');
    for (const s of SLUGS) assert(hubHtml.includes('href="/resources/community-hub/' + s + '"'), 'hub page link missing: ' + s);
    inlineScriptsParse(hubHtml, 'hub community');
    const guideHtml = T.renderResourceHubPage(chrome, 'ottawa-guide');
    for (const s of SLUGS) assert(guideHtml.includes('href="/resources/community-hub/' + s + '"'), 'Ottawa Guide link missing: ' + s);
    const home = T.renderHomePage(chrome);
    if (homeTiles) {
      for (const s of SLUGS) assert(home.includes('href="/resources/community-hub/' + s + '"'), 'homepage tile missing: ' + s);
      assert((home.match(/class="rh-tile-learn-more"/g) || []).length === 11, 'homepage tile count');
      for (const c of ['.rh-anim-glebe-skater-a {', '.rh-anim-rsouth-plane {', '.rh-anim-stitts-bike {']) assert(home.includes(c), 'homepage CSS missing ' + c);
    } else {
      for (const s of SLUGS) assert(!home.includes('href="/resources/community-hub/' + s + '"'), 'homepage picked up a hub-only tile: ' + s);
      assert((home.match(/class="rh-tile-learn-more"/g) || []).length === 8, 'homepage tile count changed');
    }
    inlineScriptsParse(home, 'home');
  });

  await check('community pages: new search areas use MLS districts; old keywords untouched; sitemap lists the pages', async () => {
    const g = T.ottawaAreaDef('Glebe & Old Ottawa South'), r = T.ottawaAreaDef('Riverside South & Findlay Creek');
    assert(g && r, 'area defs missing');
    assert(g.test({ mlsArea: '4401 - Glebe' }) && g.test({ mlsArea: '4404 - Old Ottawa South/Rideau Gardens' }) && !g.test({ mlsArea: '4405 - Ottawa East' }) && !g.test({ mlsArea: '4103 - Centretown' }), 'glebe test');
    assert(r.test({ mlsArea: '2602 - Riverside South/Gloucester Glen' }) && r.test({ mlsArea: '2605 - Blossom Park/Kemp Park/Findlay Creek' }) && !r.test({ mlsArea: '7711 - Barrhaven' }), 'riverside test');
    assert(!T.ottawaAreaDef('Glebe') && !T.ottawaAreaDef('Riverside South'), 'existing keywords changed');
    const values = T.SEARCH_AREAS.map((a) => a.value);
    for (const v of ['Glebe & Old Ottawa South', 'Riverside South & Findlay Creek', 'Stittsville']) assert(values.includes(v), 'SEARCH_AREAS missing ' + v);
    const sm = await T.sitemapResponse([]).text();
    for (const s of SLUGS) assert(sm.includes('/resources/community-hub/' + s + '<'), 'sitemap missing ' + s);
  });
};
