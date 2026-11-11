// Local harness for the admin Google Ads panel (2026-11-11). Imports src/worker.js directly with an in-memory D1 stand-in and
// mocked Google endpoints, so it needs no server, no secrets and no network. Run: node scripts/test_google_ads_local.mjs
import { DatabaseSync } from "node:sqlite"; import fs from "fs"; import os from "os"; import path from "path"; import { fileURLToPath, pathToFileURL } from "url";
const S = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(S, "..", "src", "worker.js");
let fails = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 400)))); if (!c) fails++; };
const sqlite = new DatabaseSync(":memory:");
const plain = (o) => o ? Object.assign({}, o) : null;
function stmt(sql, args) { return { bind: (...a) => stmt(sql, a), first: async () => plain(sqlite.prepare(sql).get(...(args || []))) || null, all: async () => ({ results: sqlite.prepare(sql).all(...(args || [])).map(plain) }), run: async () => { const r = sqlite.prepare(sql).run(...(args || [])); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; } }; }
const DB = { prepare: (sql) => stmt(sql, []) };
sqlite.exec("CREATE TABLE admin_users (id INTEGER PRIMARY KEY, username TEXT); CREATE TABLE admin_sessions (token TEXT, user_id INTEGER, created_at TEXT, expires_at TEXT); INSERT INTO admin_users VALUES (1,'owner'); INSERT INTO admin_sessions VALUES ('tok',1,'2026-01-01','2099-01-01');");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nrg-gads-")); const f = path.join(tmp, "w.mjs"); fs.copyFileSync(SRC, f);
const worker = (await import(pathToFileURL(f).href)).default;
const calls = []; const realFetch = globalThis.fetch; let apiStatus = 200, lastInit = null;
globalThis.fetch = async (url, init) => {
  const u = String(url); calls.push(u);
  if (u.startsWith("https://oauth2.googleapis.com/token")) return new Response(JSON.stringify({ access_token: "at-" + calls.length, expires_in: 3600 }), { headers: { "content-type": "application/json" } });
  if (u.includes("googleads.googleapis.com")) {
    lastInit = init; const q = JSON.parse(init.body).query;
    if (apiStatus !== 200) return new Response("bad", { status: apiStatus });
    if (/FROM customer /.test(q)) return new Response(JSON.stringify({ results: [{ customer: { id: "1234567890", descriptiveName: "NRGTech", currencyCode: "CAD" } }] }), { headers: { "content-type": "application/json" } });
    return new Response(JSON.stringify({ results: [
      { campaign: { id: "1", name: "NRGTech · Search · CA", status: "ENABLED", advertisingChannelType: "SEARCH" }, campaignBudget: { amountMicros: "20000000" }, metrics: { impressions: "1200", clicks: "60", costMicros: "45500000", conversions: 3 } },
      { campaign: { id: "2", name: "NRG Agent · YouTube · CA", status: "PAUSED", advertisingChannelType: "VIDEO" }, campaignBudget: { amountMicros: "10000000" }, metrics: { impressions: "8000", clicks: "40", costMicros: "12250000", conversions: 0 } }
    ] }), { headers: { "content-type": "application/json" } });
  }
  return realFetch(url, init);
};
const call = (p, env) => worker.fetch(new Request("https://nrgtech.ca" + p, { headers: { cookie: "nrg_admin_session=tok", "user-agent": "local-test" } }), env, { waitUntil() {} });
const base = { DB };
const full = Object.assign({}, base, { GOOGLE_ADS_CLIENT_ID: "cid", GOOGLE_ADS_CLIENT_SECRET: "cs", GOOGLE_ADS_REFRESH_TOKEN: "rt", GOOGLE_ADS_DEVELOPER_TOKEN: "dt", GOOGLE_ADS_CUSTOMER_ID: "1234567890" });
// 1. unauthenticated
let r = await worker.fetch(new Request("https://nrgtech.ca/api/admin/google-ads/report"), full, { waitUntil() {} });
ok(r.status === 401, "report: no admin session → 401");
// 2. not configured: nothing set
r = await call("/api/admin/google-ads/report", base); let d = await r.json();
ok(r.status === 200 && d.ok === false && d.error === "not_configured" && d.missing.length === 5, "report: no secrets → not_configured with all five names", d);
ok(calls.length === 0, "report: not_configured makes no Google call");
// 3. not configured: customer id with dashes / wrong length
r = await call("/api/admin/google-ads/report", Object.assign({}, full, { GOOGLE_ADS_CUSTOMER_ID: "123-456-789" })); d = await r.json();
ok(d.error === "not_configured" && d.missing.length === 1 && /10-digit/.test(d.missing[0]), "report: 9-digit customer id → not_configured naming the id", d);
// 4. page in the not-configured state
r = await call("/admin/google-ads", base); let html = await r.text();
ok(r.status === 200 && /Not connected yet/.test(html) && /GOOGLE_ADS_REFRESH_TOKEN/.test(html) && /class="active">Google Ads</.test(html) && !/gadsRefresh/.test(html), "page: not configured → setup card, nav link active, no refresh button");
// 5. full report
r = await call("/api/admin/google-ads/report", full); d = await r.json();
ok(r.status === 200 && d.ok && d.connected && d.customerName === "NRGTech" && d.customerId === "1234567890" && d.campaigns.length === 2, "report: configured → ok report", d);
ok(d.totals.impressions === 9200 && d.totals.clicks === 100 && d.totals.costMicros === 57750000 && d.totals.conversions === 3, "report: totals summed", d.totals);
ok(d.campaigns[0].dailyBudgetMicros === 20000000 && d.campaigns[1].status === "PAUSED" && d.campaigns[1].channelType === "VIDEO", "report: per-campaign fields");
const tokenCalls = () => calls.filter((u) => u.startsWith("https://oauth2.googleapis.com")).length;
ok(tokenCalls() === 1 && calls.filter((u) => u.includes("googleads.googleapis.com")).length === 2, "report: one token refresh, two GAQL queries", calls);
const hdr = calls.length;
ok(lastInit.headers["login-customer-id"] === "6254589305" && lastInit.headers["developer-token"] === "dt" && lastInit.headers.Authorization === "Bearer at-1" && calls[calls.length - 1].includes("/v25/customers/1234567890/googleAds:search"), "report: manager id, developer token, bearer and v25 client URL on the GAQL call", lastInit.headers);
ok(sqlite.prepare("SELECT value, expires_at FROM app_state WHERE key='google_ads_access_token'").get().value === "at-1", "token cached in D1 app_state");
// 6. second report reuses the cached token
r = await call("/api/admin/google-ads/report", full); d = await r.json();
ok(d.ok && tokenCalls() === 1, "report: cached token reused (no second refresh)");
// 7. expired cache → refresh again
sqlite.prepare("UPDATE app_state SET expires_at='2000-01-01T00:00:00.000Z'").run();
r = await call("/api/admin/google-ads/report", full); d = await r.json();
ok(d.ok && tokenCalls() === 2 && sqlite.prepare("SELECT value FROM app_state WHERE key='google_ads_access_token'").get().value === "at-" + (hdr + 3), "report: expired cache → one refresh, new token stored");
// 8. upstream failure → 502 upstream_error, no exception
apiStatus = 500; r = await call("/api/admin/google-ads/report", full); d = await r.json();
ok(r.status === 502 && d.ok === false && d.error === "upstream_error" && /500/.test(d.detail), "report: Google 500 → 502 upstream_error", d);
// 9. 401 from Google → cache dropped and retried once, then surfaced
apiStatus = 401; const before = tokenCalls(); r = await call("/api/admin/google-ads/report", full); d = await r.json();
ok(r.status === 502 && d.error === "upstream_error" && tokenCalls() === before + 1, "report: Google 401 → token refreshed once and retried", d);
apiStatus = 200;
// 10. configured page renders with the loader + inline script that parses
r = await call("/admin/google-ads", full); html = await r.text();
const script = (html.match(/<script>([\s\S]*?)<\/script>/g) || []).map((s) => s.replace(/<\/?script>/g, "")).find((s) => /gadsContent/.test(s));
let parses = true; try { new Function(script); } catch (e) { parses = false; }
ok(r.status === 200 && /id="gadsRefresh"/.test(html) && script && parses, "page: configured → loader, refresh button, inline script parses");
fs.rmSync(tmp, { recursive: true, force: true });
console.log(fails ? "\n" + fails + " FAILED" : "\nALL PASSED"); process.exit(fails ? 1 : 0);
