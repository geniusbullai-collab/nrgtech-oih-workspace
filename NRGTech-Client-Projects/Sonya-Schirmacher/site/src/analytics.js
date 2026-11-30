// Visit counting for the admin Analytics tab (same panels as the OIH admin: pageviews, visits,
// pageviews by day, top pages), measured by the site itself instead of Cloudflare Web Analytics,
// so it needs no extra account setup or API token.
// Privacy: no cookies, nothing stored about a person. A "visitor" is SHA-256(day + IP + browser +
// a server secret), which changes daily and can't be reversed.
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|uptime|monitor|python|curl|wget|facebookexternalhit|whatsapp/i;
const torontoDay = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

export async function recordHit(request, env) {
  const ok = new Response(null, { status: 204 });
  try {
    const ua = request.headers.get("user-agent") || "";
    if (!ua || BOT.test(ua)) return ok;
    const b = JSON.parse((await request.text()).slice(0, 1000));
    let path = String(b.p || "").split("?")[0].split("#")[0].slice(0, 160);
    if (!path.startsWith("/") || path.startsWith("/admin") || path.startsWith("/api")) return ok;
    if (path.length > 1) path = path.replace(/\/+$/, "");
    const day = torontoDay();
    const ip = request.headers.get("cf-connecting-ip") || "";
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${day}|${ip}|${ua}|${env.SETTINGS_KEY || "local"}`));
    const vid = [...new Uint8Array(digest)].slice(0, 8).map((x) => x.toString(16).padStart(2, "0")).join("");
    const stmts = [
      env.DB.prepare("INSERT INTO pv_daily (day, path, views) VALUES (?,?,1) ON CONFLICT(day, path) DO UPDATE SET views = views + 1").bind(day, path),
      env.DB.prepare("INSERT OR IGNORE INTO pv_visitors (day, vid) VALUES (?,?)").bind(day, vid),
    ];
    let host = "";
    try { host = b.r ? new URL(String(b.r)).hostname.replace(/^www\./, "").slice(0, 80) : ""; } catch {}
    if (host && host !== new URL(request.url).hostname.replace(/^www\./, ""))
      stmts.push(env.DB.prepare("INSERT INTO pv_referrers (day, host, views) VALUES (?,?,1) ON CONFLICT(day, host) DO UPDATE SET views = views + 1").bind(day, host));
    if (Math.random() < 0.01) stmts.push(env.DB.prepare("DELETE FROM pv_visitors WHERE day < ?").bind(torontoDay(new Date(Date.now() - 400 * 864e5))));
    await env.DB.batch(stmts);
  } catch (e) { console.error("hit_error", e.message); }
  return ok;
}

export async function trafficSnapshot(env, days = 7) {
  const dayList = []; for (let i = days - 1; i >= 0; i--) dayList.push(torontoDay(new Date(Date.now() - i * 864e5)));
  const since = dayList[0];
  const [byDay, visits, top, refs, leads] = await env.DB.batch([
    env.DB.prepare("SELECT day, SUM(views) n FROM pv_daily WHERE day >= ? GROUP BY day").bind(since),
    env.DB.prepare("SELECT COUNT(*) n FROM pv_visitors WHERE day >= ?").bind(since),
    env.DB.prepare("SELECT path, SUM(views) n FROM pv_daily WHERE day >= ? GROUP BY path ORDER BY n DESC LIMIT 15").bind(since),
    env.DB.prepare("SELECT host, SUM(views) n FROM pv_referrers WHERE day >= ? GROUP BY host ORDER BY n DESC LIMIT 10").bind(since),
    env.DB.prepare("SELECT COUNT(*) n FROM leads WHERE created_at >= ?").bind(new Date(Date.now() - days * 864e5).toISOString()),
  ]);
  const map = Object.fromEntries((byDay.results || []).map((r) => [r.day, r.n]));
  const series = dayList.map((d) => ({ date: d, count: map[d] || 0 }));
  return {
    days, byDay: series, totalPageviews: series.reduce((a, x) => a + x.count, 0),
    totalVisits: (visits.results[0] && visits.results[0].n) || 0,
    topPages: (top.results || []).map((r) => ({ path: r.path, count: r.n })),
    referrers: (refs.results || []).map((r) => ({ host: r.host, count: r.n })),
    leads: (leads.results[0] && leads.results[0].n) || 0,
  };
}

// Tiny page script: one beacon per page view. Real browsers only, which keeps most bots out.
export const HIT_SCRIPT = `<script>(function(){try{var d=JSON.stringify({p:location.pathname,r:document.referrer});if(navigator.sendBeacon)navigator.sendBeacon('/api/hit',d);else fetch('/api/hit',{method:'POST',body:d,keepalive:true});}catch(e){}})();</script>`;
