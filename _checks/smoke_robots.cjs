// Robots training opt-out (2026-11-25): checks for _checks/patch_robots_training.py. They run only when the
// patch is applied (ROBOTS_TRAINING_GROUPS exists); otherwise one SKIP line.
'use strict';
module.exports = async function robotsSmoke({ check, ctx, assert }) {
  const fn = ctx.__T && ctx.__T.robotsResponse;
  let body = '';
  if (typeof fn === 'function') body = await fn().text();
  if (!/Training crawlers \(blocked; Google-Extended deliberately allowed\)/.test(body)) {
    console.log('  SKIP  Robots training opt-out: not applied to this worker.js (see _checks/patch_robots_training.py)');
    return;
  }
  const BLOCKED = ['Amazonbot', 'Applebot-Extended', 'Bytespider', 'CCBot', 'ClaudeBot', 'Diffbot', 'GPTBot', 'omgili',
    'anthropic-ai', 'Claude-Web', 'cohere-ai', 'MistralAI-Training', 'meta-externalagent', 'GoogleOther', 'Baiduspider',
    'PetalBot', 'AwarioSmartBot', 'AwarioRssBot', 'Google-CloudVertexBot', 'QualifiedBot', 'Cotoyogi', 'ICC-Crawler',
    'atlassian-bot', 'FishBot', 'BorderxBot', 'NavuBot', 'SemrushBot-SWA', 'WARDBot', 'magpie-crawler', 'KimiBot',
    'CitibotSiteCrawler'];
  const ALLOWED = ['Google-Extended', 'Googlebot', 'Bingbot', 'OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'Perplexity-User'];
  await check('Robots training opt-out: every training crawler has Disallow: /, Google-Extended and search/answer bots stay allowed, site rules + signal kept', () => {
    // Parse groups: consecutive User-agent lines, then their rules until a blank line.
    const groups = []; let cur = null;
    for (const raw of body.split('\n')) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) { if (cur && cur.rules.length) { groups.push(cur); cur = null; } continue; }
      const m = /^user-agent:\s*(.+)$/i.exec(line);
      if (m) { if (!cur || cur.rules.length) { if (cur) groups.push(cur); cur = { agents: [], rules: [] }; } cur.agents.push(m[1].trim()); }
      else if (cur) cur.rules.push(line);
    }
    if (cur) groups.push(cur);
    const groupFor = (ua) => groups.find((g) => g.agents.some((a) => a.toLowerCase() === ua.toLowerCase()));
    for (const b of BLOCKED) {
      const g = groupFor(b);
      assert(g, 'no robots group for ' + b);
      assert(g.rules.includes('Disallow: /'), b + ' group must be Disallow: /');
    }
    for (const a of ALLOWED) assert(!groupFor(a), a + ' must have no group of its own (allowed)');
    assert(!/user-agent:\s*google-extended/i.test(body), 'Google-Extended must not be disallowed');
    const star = groupFor('*');
    assert(star, 'User-agent: * group missing');
    for (const r of ['Content-Signal: search=yes, ai-input=yes, ai-train=no', 'Disallow: /admin', 'Disallow: /naiges', 'Disallow: /api/',
      'Disallow: /search/api/', 'Disallow: /blog/api/', 'Disallow: /client-portal', 'Disallow: /360plan', 'Disallow: /downloads/',
      'Disallow: /buyer-guide.pdf']) assert(star.rules.includes(r), '* group lost ' + r);
    assert(!star.rules.includes('Disallow: /'), '* group must not block the whole site');
    assert(!/ai-input=no|ai-train=yes|use=/.test(body), 'signal must allow ai-input, refuse ai-train, and carry no non-standard use= key');
    assert(/\nSitemap: https:\/\/ottawaidealhomes\.ca\/sitemap\.xml\n/.test(body), 'Sitemap line');
    assert.strictEqual(groups.filter((g) => g.agents.includes('*')).length, 1, 'exactly one * group');
  });
};
