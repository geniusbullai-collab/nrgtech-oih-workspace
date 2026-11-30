// Offline unit checks of agFeedActiveTotal branches: slices the feed block out of src/b0_agent_app.js and runs it against a synthetic SimplyRETS.
import fs from "fs";
const src = fs.readFileSync(process.argv[2], "utf8");
const a = src.indexOf("const AG_FEED_API"), b = src.indexOf("/* One listing by MLS® number or street address");
const block = src.slice(a, b);
let calls = [], NOCOUNT = false;
const ROWS = [];
const mk = (i, type, area, price, lat, lng) => ({ mlsId: i, listingId: "X" + i, listPrice: price, modified: new Date(Date.now() - i * 60000).toISOString(), property: { type, subType: "SingleFamilyResidence", subTypeText: i % 5 ? "Detached" : "Semi-Detached" }, mls: { status: "Active", area, originalEntryTimestamp: new Date(Date.now() - i * 3600000).toISOString() }, geo: { lat, lng }, address: {} });
for (let i = 1; i <= 2400; i++) ROWS.push(mk(i, i % 3 ? "RES" : "CND", (i % 4 ? "9003 - Kanata" : "8203 - Stittsville"), i % 50 ? 500000 + i : 2500, 45.30, -75.90)); // every 50th = lease-priced; 1 in 4 is Stittsville inside Kanata's box
for (let i = 2401; i <= 2600; i++) ROWS.push(mk(i, "RES", "1117 - Avalon West", 600000, 45.47, -75.50));
const fetchMock = async (url) => {
  const u = new URL(url), q = u.searchParams; calls.push(u.search);
  let rows = ROWS.filter((r) => q.getAll("type").length === 0 || q.getAll("type").includes(r.property.type));
  if (q.get("minprice")) rows = rows.filter((r) => r.listPrice >= +q.get("minprice"));
  if (q.get("maxprice")) rows = rows.filter((r) => r.listPrice <= +q.get("maxprice"));
  if (q.get("subtype")) rows = rows.filter((r) => r.property.subType === q.get("subtype"));
  const pts = q.getAll("points").map((p) => p.split(",").map(Number));
  if (pts.length) { const la = pts.map((p) => p[0]), ln = pts.map((p) => p[1]); rows = rows.filter((r) => r.geo.lat <= Math.max(...la) && r.geo.lat >= Math.min(...la) && r.geo.lng <= Math.max(...ln) && r.geo.lng >= Math.min(...ln)); }
  const off = +q.get("offset"), lim = +q.get("limit");
  const h = { "content-type": "application/json" }; if (q.get("count") === "true" && !NOCOUNT) h["X-Total-Count"] = String(rows.length);
  return new Response(JSON.stringify(rows.slice(off, off + lim)), { status: 200, headers: h });
};
const fn = new Function("fetch", "agClip", "AG_TZ", block + "\nreturn { agFeedActiveTotal, AG_AREA_PRESETS, agFeedPasses, agFeedResolveArea, agFeedPreset };");
const F = fn(fetchMock, (s, n) => String(s || "").slice(0, n), "America/Toronto");
const preset = F.AG_AREA_PRESETS.ottawa, creds = { key: "k", secret: "s" };
let fails = 0; const ok = (c, m, x) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : " " + JSON.stringify(x))); if (!c) fails++; };
const truth = (pred) => ROWS.filter((r) => r.listPrice >= 20000 && pred(r)).length;
calls = []; let t = await F.agFeedActiveTotal(creds, { passes: F.agFeedPasses("any"), area: F.agFeedResolveArea(preset, null).area, query: preset.query });
ok(t.method === "count" && t.total === truth(() => true) && calls.length === 2, "whole region: header count, 2 calls, leases excluded by minprice", { t, calls: calls.length, want: truth(() => true) });
calls = []; t = await F.agFeedActiveTotal(creds, { passes: F.agFeedPasses("any"), area: F.agFeedResolveArea(preset, "Kanata").area, query: preset.query });
ok(t.approx === true && t.method === "count_box", "Kanata with a pool too big to page: approximate box count", t);
calls = []; t = await F.agFeedActiveTotal(creds, { passes: F.agFeedPasses("any"), area: F.agFeedResolveArea(preset, "Kanata").area, query: preset.query, min_price: 2350000 > 0 ? 502000 : 0, max_price: 502300 });
ok(t.method === "rows" && t.total === ROWS.filter((r) => r.listPrice >= 502000 && r.listPrice <= 502300 && /^90/.test(r.mls.area)).length, "Kanata small pool: exact rows, district filter drops Stittsville", { t, want: ROWS.filter((r) => r.listPrice >= 502000 && r.listPrice <= 502300 && /^90/.test(r.mls.area)).length });
calls = []; t = await F.agFeedActiveTotal(creds, { passes: F.agFeedPasses("semi"), area: F.agFeedResolveArea(preset, null).area, query: preset.query, max_price: 500400 });
ok(t.method === "rows" && t.total === ROWS.filter((r) => r.listPrice >= 20000 && r.listPrice <= 500400 && r.property.type === "RES" && /semi/i.test(r.property.subTypeText)).length, "semi (text filter): exact rows, not the class count", t);
NOCOUNT = true; calls = []; t = await F.agFeedActiveTotal(creds, { passes: F.agFeedPasses("any"), area: F.agFeedResolveArea(preset, null).area, query: preset.query });
ok(t.method === "rows" && t.at_least === true && t.total > 0, "no X-Total-Count from the vendor: rows within budget, reported as at least", t);
console.log(fails ? fails + " FAILED" : "ALL PASSED"); process.exit(fails ? 1 : 0);
