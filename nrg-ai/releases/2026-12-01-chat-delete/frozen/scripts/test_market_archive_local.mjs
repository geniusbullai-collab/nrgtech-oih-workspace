// Market summary + client archive harness (Narges's list 2026-11-29, items 1-3, 10, 18). Needs nrg-agent-local on :8791 (mocked feed with
// X-Total-Count, mocked Anthropic). Nothing leaves the machine. Run: node scripts/test_market_archive_local.mjs
import { execFileSync } from "child_process"; import path from "path";
const APP = "http://127.0.0.1:8791", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0, passes = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 700)))); if (!c) fails++; else passes++; };
const sql = (q, params) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q].concat(params ? [JSON.stringify(params)] : []), { encoding: "utf8" }).replace(/^RUN:/, ""));
const j = async (p, body, cookie, headers) => { const r = await fetch(APP + p, { method: body !== undefined ? "POST" : "GET", headers: Object.assign({ "content-type": "application/json", origin: APP }, cookie ? { cookie } : {}, headers || {}), body: body !== undefined ? JSON.stringify(body) : undefined, redirect: "manual" }); let d = null; try { d = await r.clone().json(); } catch (e) { d = null; } return { status: r.status, d }; };
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await fetch(APP + "/api/auth/verify", { method: "POST", headers: { "content-type": "application/json", origin: APP }, body: JSON.stringify({ email: em, code }) }); return (r.headers.get("set-cookie") || "").split(";")[0]; };
const JT = "journey-test@nrgtech.ca", C = await signin(JT, "246833");
const me = sql("SELECT id, tenant_id FROM ag_users WHERE email = ?", [JT])[0], uid = me.id;
const run = async (name, input) => (await j("/api/tools/run", { name, input }, C)).d;
const cardOf = (r, type) => r && r.d && r.d.ok && (r.d.cards || []).filter((c) => c.type === type)[0];

// ===== no feed: market_summary explains itself =====
sql("DELETE FROM ag_connections WHERE tenant_id = ? AND kind = 'simplyrets'", [me.tenant_id]);
let r = await run("market_summary", {});
ok(r && r.ok && /No MLS® feed/.test(r.result.error || ""), "market_summary without a feed explains itself", r);
r = await j("/api/setup/feed", { key: "mock-key", secret: "mock-secret" }, C); ok(r.d && r.d.ok, "mock feed connected", r.d);

// ===== items 1-3, 18: market summary =====
const m = (await run("market_summary", {})).result;
const actAll = (await run("search_listings", { status: "active", max_results: 20 })).result;
const new1 = (await run("search_listings", { status: "active", days: 1, max_results: 20 })).result;
const sold1 = (await run("search_listings", { status: "sold", days: 1, max_results: 20 })).result;
ok(m && m.active && m.active.count > 0 && !m.active.at_least && !m.active.approx, "item 1: whole-region active is a full count (X-Total-Count path)", m && m.active);
ok(m && actAll && !actAll.truncated && m.active.count === actAll.count, "item 1: the count header equals the row-by-row count of active listings (any list date)", { header: m && m.active, rows: actAll && actAll.count });
ok(m && m.active.count > new1.count, "item 1: active (whole inventory) is larger than new in the last 24 h", { active: m.active.count, new: new1.count });
ok(m && m.new.count === new1.count + m.new.already_sold + m.new.already_conditional && m.sold.count === sold1.count, "new = active listed in the window (+ any already sold); sold = search_listings sold 24 h", { m: [m.new, m.sold], s: [new1.count, sold1.count] });
ok(m && m.window.label === "last 24 h" && /^[A-Z][a-z]{2} \d{1,2}:\d{2} (am|pm)$/.test(m.window.from) && /^[A-Z][a-z]{2} \d{1,2}:\d{2} (am|pm)$/.test(m.window.to), "window boundaries in Ottawa time", m && m.window);
// 2026-12-01: conditional sales are in the feed (SimplyRETS fixed the PropTx mapping); price changes still aren't
const pend1 = (await run("search_listings", { status: "pending", days: 1, max_results: 20 })).result;
ok(m && m.sold_conditional && m.sold_conditional.count >= 1 && m.sold_conditional.count === pend1.count && m.price_changes === "not in this MLS® feed", "item 3: sold conditional counted (= search_listings pending 24 h), price changes not counted", m && [m.sold_conditional, pend1 && pend1.count, m.price_changes]);
ok(pend1 && pend1.listings.length >= 1 && pend1.listings.every((l) => l.sold_price == null && l.sold == null && l.price > 0), "conditional rows carry the list price only (no agreed price, no sale date)", pend1 && pend1.listings);
ok(m && m.sold_conditional.escape >= 1 && m.new.already_conditional >= 1 && pend1 && pend1.listings.some((l) => l.mls === "X8800208" && l.price === 579000 && l.sold_price == null && l.close_date == null) && !pend1.listings.some((l) => l.mls === "X8800209"), "escape counted, new includes already-conditional, a conditional row with sale fields shows list price only, leased conditional left out", m && [m.sold_conditional, m.new, pend1 && pend1.listings.map((l) => l.mls)]);
const pr = (await run("search_listings", { status: "pending", type: "rental", days: 1, max_results: 20 })).result;
ok(pr && pr.listings.some((l) => l.mls === "X8800209" && l.sold_price == null), "leased conditional only under rentals", pr && pr.listings);
ok(pend1 && /last change/.test(pend1.note || "") && /agreed price isn't public/.test(pend1.note || "") && /conditional sales/.test(pend1.reply_rule || ""), "pending search: honest note + normal reply rule", pend1 && [pend1.note, pend1.reply_rule]);
ok(m && /Market Watch/.test(m.reply_rule) && /not the new listings/.test(m.reply_rule) && /never guess a number/.test(m.reply_rule) && /never give or guess one/.test(m.reply_rule) && /price changes aren't in the MLS/.test(m.reply_rule) && /take a while to reach this feed/.test(m.market_watch_note), "reply rule: window, Market Watch line, active is not new", m && m.reply_rule);
ok(m && typeof m.feed_updated === "string" && / (am|pm)$/.test(m.feed_updated), "feed freshness (X-SimplyRETS-LastUpdate) carried in Ottawa time", m && m.feed_updated);
const k = (await run("market_summary", { area: "Kanata" })).result;
const kAll = (await run("search_listings", { status: "active", area: "Kanata", max_results: 20 })).result;
ok(k && k.area === "Kanata" && k.active.count === kAll.count && !k.active.approx, "named area (Kanata): exact row-by-row count inside the districts", { market: k && k.active, rows: kAll && kAll.count });
ok(k && k.active.count < m.active.count, "Kanata active < whole region active", { k: k && k.active.count, all: m.active.count });
const c7 = (await run("market_summary", { days: 7 })).result;
ok(c7 && c7.window.label === "last 7 days" && c7.sold.count >= m.sold.count && c7.active.count === m.active.count, "7-day window: more sold, same active inventory", c7 && [c7.window, c7.sold, c7.active]);
// chat: one table card, no listing cards
r = await j("/api/chat", { message: "market today" }, C);
const mc = cardOf(r, "market");
ok(mc && mc.rows.length === 4 && mc.rows[0][0] === "Active" && /any list date/.test(mc.rows[0][2]) && mc.rows[1][0] === "New" && mc.rows[2][0] === "Sold" && mc.rows[3][0] === "Sold conditional" && /last change/.test(mc.rows[3][2]) && !cardOf(r, "listings"), "item 18: chat shows one market table (with sold conditional), no property cards", r.d && r.d.cards);
ok(mc && /^Price changes aren't in this MLS® feed/.test(mc.foot) && !/Sold conditional/.test(mc.foot) && /rentals and commercial/.test(mc.foot) && /Ottawa time/.test(mc.window), "table footnote: what isn't counted, window in Ottawa time", mc);
// search_listings active with no window is labelled Active, with a days window New
r = await j("/api/chat", { message: "listings in kanata" }, C); const lc = cardOf(r, "listings");
ok(lc && /^Active · /.test(lc.title), "search_listings without a window: card says Active", lc && lc.title);
ok(/active listings \(on the market now, any list date\)/.test(kAll.reply_rule) && /new listings \(listed in the window; not the active inventory\)/.test(new1.reply_rule), "search reply rules separate active inventory from new listings", [kAll.reply_rule, new1.reply_rule]);
// staff probe
const probe = await j("/api/tools/run", { name: "market_summary", input: { area: "Barrhaven" } }, C);
ok(probe.d && probe.d.ok && probe.d.result.area === "Barrhaven", "market_summary takes an area", probe.d && probe.d.result && probe.d.result.area);

// ===== item 10: archive / restore / delete =====
const P = "Arch Test ";
sql("DELETE FROM ag_notes WHERE user_id = ? AND client_id IN (SELECT id FROM ag_clients WHERE user_id = ? AND name LIKE 'Arch Test %')", [uid, uid]);
sql("DELETE FROM ag_tasks WHERE user_id = ? AND title LIKE 'Arch test %'", [uid]);
sql("DELETE FROM ag_deals WHERE user_id = ? AND property_address = '9 Arch Test Way'", [uid]);
sql("DELETE FROM ag_clients WHERE user_id = ? AND name LIKE 'Arch Test %'", [uid]);
const mk = async (name, email) => (await j("/api/clients/new", { name: P + name, email, kind: "buyer" }, C)).d.client.id;
const a = await mk("Alpha", "arch.alpha@example.com"), b = await mk("Bravo", "arch.bravo@example.com"), g = await mk("Golf", "arch.golf@example.com");
const listIds = async (q) => ((await j("/api/clients?scope=mine" + (q || ""), undefined, C)).d.clients || []).map((c) => c.id);
let before = (await j("/api/clients?scope=mine", undefined, C)).d;
r = await j("/api/clients/" + a + "/archive", {}, C);
ok(r.d && r.d.ok && r.d.archived_at, "archive from the client screen", r.d);
let after = (await j("/api/clients?scope=mine", undefined, C)).d;
ok(!after.clients.some((c) => c.id === a) && after.counts.mine === before.counts.mine - 1 && after.counts.archived >= 1, "archived client leaves the list and the count; Archived count shown", { before: before.counts, after: after.counts });
ok((await listIds("&archived=1")).indexOf(a) >= 0, "archived list has them");
r = await j("/api/clients/" + a, undefined, C); ok(r.d && r.d.ok && r.d.client.archived_at, "detail still opens, marked archived", r.d && r.d.client && r.d.client.archived_at);
let fc = (await run("find_clients", { query: "Arch Test" })).result; ok(fc && !fc.clients.some((c) => c.id === a) && fc.clients.some((c) => c.id === b), "find_clients leaves archived out", fc && fc.clients.map((c) => c.name));
fc = (await run("find_clients", { query: "Arch Test", include_archived: true })).result; ok(fc && fc.clients.some((c) => c.id === a && c.archived), "find_clients include_archived finds them, flagged", fc && fc.clients.map((c) => [c.name, c.archived]));
sql("UPDATE ag_clients SET last_contact_at = '2026-01-01T00:00:00Z', created_at = '2026-01-01T00:00:00Z', stage = 'active' WHERE id IN (?, ?)", [a, b]);
let today = (await j("/api/today", undefined, C)).d; const fu = (today.followups || []).map((x) => x.id);
ok(fu.indexOf(a) < 0 && fu.indexOf(b) >= 0, "Today's follow-ups leave the archived client out", fu);
r = await j("/api/clients/" + a + "/unarchive", {}, C);
ok(r.d && r.d.ok && (await listIds()).indexOf(a) >= 0, "Undo / Restore brings them back", r.d);
r = await j("/api/clients/" + a + "/archive", {}, C); r = await j("/api/clients/new", { name: P + "Alpha", email: "arch.alpha@example.com" }, C);
ok(r.d && r.d.ok && r.d.restored && r.d.client.id === a && !r.d.client.archived_at, "Clients → New for an archived person restores them (no duplicate)", r.d);
await j("/api/clients/" + a + "/archive", {}, C); r = await run("save_client", { name: P + "Alpha", details: "Called back, wants to restart in spring" });
ok(r.result && r.result.client_id === a && r.result.restored_from_archive && !sql("SELECT archived_at FROM ag_clients WHERE id = ?", [a])[0].archived_at, "save_client about an archived client restores them", r.result);
// delete: needs confirm, refused for FUB / deals, removes notes, unlinks to-dos
r = await j("/api/clients/" + b + "/delete", {}, C); ok(r.status === 400 && r.d && /confirmation/.test(r.d.error) && sql("SELECT COUNT(*) c FROM ag_clients WHERE id = ?", [b])[0].c === 1, "delete without confirm is refused", r.d);
sql("INSERT INTO ag_notes (user_id, client_id, text, created_at) VALUES (?, ?, 'Arch test note', '2026-11-29T00:00:00Z')", [uid, b]);
sql("INSERT INTO ag_tasks (user_id, title, client_id, status, source, created_at) VALUES (?, 'Arch test call Bravo', ?, 'open', 'test', '2026-11-29T00:00:00Z')", [uid, b]);
r = await j("/api/clients/" + b + "/delete", { confirm: true }, C);
ok(r.d && r.d.ok && r.d.deleted && sql("SELECT COUNT(*) c FROM ag_clients WHERE id = ?", [b])[0].c === 0, "delete with confirm removes the client", r.d);
ok(sql("SELECT COUNT(*) c FROM ag_notes WHERE client_id = ?", [b])[0].c === 0 && sql("SELECT client_id FROM ag_tasks WHERE user_id = ? AND title = 'Arch test call Bravo'", [uid])[0].client_id === null, "their notes go, their to-do stays unlinked");
const ev = sql("SELECT detail FROM ag_events WHERE type = 'client_deleted' ORDER BY id DESC LIMIT 1")[0]; ok(ev && !/Arch Test|Bravo/.test(ev.detail), "delete is logged without the name", ev);
sql("UPDATE ag_clients SET source = 'fub', fub_id = 999001 WHERE id = ?", [g]);
r = await j("/api/clients/" + g + "/delete", { confirm: true }, C); ok(r.status === 409 && /Follow Up Boss/.test(r.d.error) && r.d.can_archive, "a Follow Up Boss client can't be deleted (archive instead)", r.d);
sql("UPDATE ag_clients SET source = 'app', fub_id = NULL WHERE id = ?", [g]);
sql("INSERT INTO ag_deals (tenant_id, user_id, client_id, kind, property_address, created_at, updated_at) VALUES (?, ?, ?, 'buy', '9 Arch Test Way', '2026-11-29T00:00:00Z', '2026-11-29T00:00:00Z')", [me.tenant_id, uid, g]);
r = await j("/api/clients/" + g + "/delete", { confirm: true }, C); ok(r.status === 409 && /deal/.test(r.d.error), "a client on a deal can't be deleted", r.d);
sql("DELETE FROM ag_deals WHERE user_id = ? AND property_address = '9 Arch Test Way'", [uid]);
// by chat: archive (with Undo card), ambiguous name, delete only via a tap card, restore
r = await j("/api/chat", { message: "archive client Arch Test Golf" }, C); let ac = cardOf(r, "client_archived");
ok(ac && ac.client.id === g && sql("SELECT archived_at FROM ag_clients WHERE id = ?", [g])[0].archived_at, "chat: 'archive client' archives and shows an Undo card", r.d && r.d.cards);
await mk("Golf Two", "arch.golf2@example.com");
let t = (await run("archive_client", { name: "Arch Test G" })).result; ok(t && /More than one/.test(t.error || "") && t.matches.length === 2, "chat: two matches = ask which, nothing archived", t);
t = (await run("archive_client", { name: "Arch Test Golf", action: "restore" })).result; ok(t && t.ok && !sql("SELECT archived_at FROM ag_clients WHERE id = ?", [g])[0].archived_at, "chat: restore", t);
r = await j("/api/chat", { message: "delete client Arch Test Golf permanently" }, C); const dc = cardOf(r, "client_delete");
ok(dc && dc.client.id === g && sql("SELECT COUNT(*) c FROM ag_clients WHERE id = ?", [g])[0].c === 1, "chat: delete shows a confirm card and deletes nothing by itself", r.d && r.d.cards);
r = await j("/api/clients/" + g + "/delete", { confirm: true }, C); ok(r.d && r.d.ok, "the card's tap (confirm: true) deletes", r.d);
// a new web lead for an archived client brings them back
const lk = await j("/api/setup/website", { label: "arch harness" }, C);
if (lk.d && lk.d.key) {
  await j("/api/clients/" + a + "/archive", {}, C);
  r = await j("/api/leads/in", { name: P + "Alpha", email: "arch.alpha@example.com", message: "Back in the market" }, undefined, { Authorization: "Bearer " + lk.d.key });
  ok(r.d && r.d.ok && !sql("SELECT archived_at FROM ag_clients WHERE id = ?", [a])[0].archived_at, "a new website lead from an archived client restores them", r.d);
  sql("DELETE FROM ag_connections WHERE tenant_id = ? AND kind = 'website' AND account = 'arch harness'", [me.tenant_id]);
} else ok(false, "lead key for the restore check", lk.d);
// another user can't archive someone else's client
const other = sql("SELECT id FROM ag_clients WHERE user_id <> ? LIMIT 1", [uid])[0];
if (other) { r = await j("/api/clients/" + other.id + "/archive", {}, C); ok(r.status === 404, "someone else's client: 404", r.d); }
const js = await (await fetch(APP + "/app.js")).text(); ok(/client_archived/.test(js) && /Archived · /.test(js) && /type === "market"/.test(js), "app.js carries the new cards and the Archived list");
// clean up our rows (the journey-test account is shared with other harnesses)
sql("DELETE FROM ag_tasks WHERE user_id = ? AND (title LIKE 'Arch test %' OR title LIKE 'Reply to Arch Test %')", [uid]);
sql("DELETE FROM ag_notes WHERE user_id = ? AND client_id IN (SELECT id FROM ag_clients WHERE user_id = ? AND name LIKE 'Arch Test %')", [uid, uid]);
sql("DELETE FROM ag_approvals WHERE user_id = ? AND client_id IN (SELECT id FROM ag_clients WHERE user_id = ? AND name LIKE 'Arch Test %')", [uid, uid]);
sql("DELETE FROM ag_clients WHERE user_id = ? AND name LIKE 'Arch Test %'", [uid]);
console.log("\n" + passes + " passed, " + fails + " failed"); console.log(fails ? fails + " FAILED" : "ALL PASSED"); process.exit(fails ? 1 : 0);
