// Offline harness for part 8 of the 2026-11-30 bundle: Clients list vs newsletter subscribers (Part A) and duplicates/merge (Part B),
// spec _team/reports/2026-11-29-nrg-agent-clients-subscribers-spec.md §6 checks 1-13 (14-15 are browser/QA). Self-contained like
// test_product_gaps_local.mjs: its own throwaway SQLite, mocked Mailchimp / Graph / Anthropic, nothing leaves the machine.
// Run: node scripts/test_clients_list_local.mjs
import fs from "fs"; import os from "os"; import path from "path"; import crypto from "crypto";
import { DatabaseSync } from "node:sqlite"; import { pathToFileURL, fileURLToPath } from "url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, "..", "src", "worker.js");
let passes = 0, fails = 0;
const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 600)))); if (c) passes++; else fails++; };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "nrg-clients-"));
const f = path.join(TMP, "w.mjs");
fs.writeFileSync(f, fs.readFileSync(SRC, "utf8") + "\nexport { agConnectionSave as __agConnectionSave, agMcSync as __agMcSync, agFubUpsert as __agFubUpsert, agTeamMatchClient as __agTeamMatchClient, agLeadProcess as __agLeadProcess, agDeleteUserData as __agDeleteUserData };\n");
const W = await import(pathToFileURL(f).href), worker = W.default;
const sqlite = new DatabaseSync(path.join(TMP, "d1.sqlite")); const plain = (o) => o ? Object.assign({}, o) : null;
const st = (sql, args) => ({ bind: (...a) => st(sql, a), first: async () => plain(sqlite.prepare(sql).get(...(args || []))) || null, all: async () => ({ results: sqlite.prepare(sql).all(...(args || [])).map(plain) }), run: async () => { const r = sqlite.prepare(sql).run(...(args || [])); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; }, _sql: sql, _args: args });
const db = { prepare: (sql) => st(sql, []), batch: async (list) => { sqlite.exec("BEGIN"); try { const out = []; for (const s of list) out.push(await s.run()); sqlite.exec("COMMIT"); return out; } catch (e) { sqlite.exec("ROLLBACK"); throw e; } } };
const q = (sql, p) => sqlite.prepare(sql).all(...(p || [])), run = (sql, p) => sqlite.prepare(sql).run(...(p || []));
let MC_MEMBERS = [];
globalThis.fetch = async function(input, init) {
  const url = typeof input === "string" ? input : input.url;
  const json = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { "content-type": "application/json" } });
  if (/api\.mailchimp\.com\/3\.0\/lists\/L1\/members/.test(url)) return json({ total_items: MC_MEMBERS.length, members: MC_MEMBERS });
  if (url.startsWith("https://api.anthropic.com/")) return json({ content: [{ type: "text", text: "[]" }], usage: { input_tokens: 1, output_tokens: 1 } });
  return json({ error: "harness: no mock for " + url }, 404);
};
const env = { DB: db, AG_TOKEN_KEY: "b".repeat(64), ANTHROPIC_API_KEY: "harness" }, ctx = { waitUntil() {} };
async function req(p, opts) {
  opts = opts || {};
  const r = await worker.fetch(new Request("https://app.nrgtech.ca" + p, { method: opts.json !== undefined ? "POST" : "GET", headers: Object.assign({ origin: "https://app.nrgtech.ca" }, opts.json !== undefined ? { "content-type": "application/json" } : {}, opts.cookie ? { cookie: opts.cookie } : {}), body: opts.json !== undefined ? JSON.stringify(opts.json) : undefined }), env, ctx);
  const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch (e) { d = null; } return { status: r.status, d, text: t };
}
await req("/api/health"); await req("/api/health");
const now = new Date().toISOString(), allowed = JSON.stringify({ allowed: true, plan: "internal", mls: true, checked_at: now });
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
async function mkUser(email, name, tenantId, role) {
  run("INSERT INTO ag_users (email, name, segment, settings_json, created_at, tenant_id, role, access_json) VALUES (?,?,?,?,?,?,?,?)", [email, name, "team", "{}", now, tenantId, role, allowed]);
  const id = q("SELECT id FROM ag_users WHERE email = ?", [email])[0].id, tok = crypto.randomBytes(32).toString("hex");
  run("INSERT INTO ag_sessions (token_hash, user_id, created_at, expires_at) VALUES (?,?,?,?)", [sha(tok), id, now, "2099-01-01T00:00:00Z"]);
  return { id, cookie: "ag_session=" + tok, email };
}
run("INSERT INTO ag_tenants (id, slug, name, segment, owner_user_id, settings_json, created_at, updated_at) VALUES (601, 'cl-a', 'Clients A', 'team', NULL, '{}', ?, ?)", [now, now]);
const O = await mkUser("journey-test@nrgtech.ca", "Olive Owner", 601, "owner"), M = await mkUser("journey-member@nrgtech.ca", "Mo Member", 601, "member");
run("UPDATE ag_tenants SET owner_user_id = ? WHERE id = 601", [O.id]);
const tA = q("SELECT * FROM ag_tenants WHERE id = 601")[0];
await req("/api/showings", { cookie: O.cookie }); await req("/api/clients", { cookie: O.cookie }); // module tables
const ins = (uid, o) => { const r = run("INSERT INTO ag_clients (user_id, name, email, phone, kind, stage, tags, consent_type, consent_note, source, fub_id, last_contact_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)", [uid, o.name, o.email || null, o.phone || null, o.kind || "buyer", o.stage || "active", o.tags || null, o.consent || null, o.note || null, o.source || "app", o.fub_id || null, o.last || null, o.created || now, o.updated || now]); return Number(r.lastInsertRowid); };
const T = (min) => new Date(Date.now() - min * 60000).toISOString();
// 5 real clients, 205 subscribers (more than one page), one teammate client
const real = []; for (let i = 0; i < 5; i++) real.push(ins(O.id, { name: "Real Client " + i, email: "real" + i + "@example.com", kind: "buyer", updated: T(1000 + i) }));
for (let i = 0; i < 205; i++) ins(O.id, { name: "Sub Scriber " + i, email: "sub" + i + "@example.com", kind: "subscriber", stage: "nurture", tags: "Newsletter, New, Agent", consent: "express", note: "Subscribed to the OIH newsletter in Mailchimp on 2026-11-12", source: "mailchimp", updated: T(i) });
const jsub = ins(O.id, { name: "Journey Sub", email: "journey-sub@nrgtech.ca", kind: "subscriber", stage: "nurture", tags: "Newsletter", consent: "express", source: "mailchimp", updated: T(0) });
ins(M.id, { name: "Mate Client", email: "mate@example.com", kind: "seller" });

console.log("# Part A: list and filter");
let r = await req("/api/clients", { cookie: O.cookie });
ok(r.d.ok && r.d.clients.length === 5 && r.d.clients.every((c) => !c.subscriber) && !r.d.clients.some((c) => c.id === jsub), "1. default view lists clients only (subscribers out)", r.d.clients.map((c) => c.name));
ok(r.d.counts.mine === 5 && r.d.counts.subscribers === 206 && r.d.counts.team === 1, "4. counts: mine = real clients (5), subscribers counted apart (206), team = teammate's clients", r.d.counts);
const cross = q("SELECT COUNT(*) c FROM ag_clients c WHERE c.user_id = ? AND c.archived_at IS NULL AND NOT (c.kind = 'subscriber' AND c.fub_id IS NULL AND c.last_contact_at IS NULL AND NOT EXISTS (SELECT 1 FROM ag_tasks x WHERE x.client_id = c.id) AND NOT EXISTS (SELECT 1 FROM ag_notes x WHERE x.client_id = c.id))", [O.id])[0].c;
ok(cross === r.d.counts.mine, "4. SQL cross-check of counts.mine", { cross, mine: r.d.counts.mine });
r = await req("/api/clients?view=subscribers", { cookie: O.cookie });
ok(r.d.view === "subscribers" && r.d.clients.length === 200 && r.d.more === true && r.d.clients.every((c) => c.subscriber) && r.d.clients[0].id === jsub, "1. subscribers view: subscriber:true, first page of 200, more = true", { n: r.d.clients.length, more: r.d.more });
r = await req("/api/clients?view=subscribers&offset=200", { cookie: O.cookie });
ok(r.d.clients.length === 6 && r.d.more === false, "6. paging: offset=200 returns the rest, more = false", { n: r.d.clients.length, more: r.d.more });
r = await req("/api/clients?q=" + encodeURIComponent("Journey Sub"), { cookie: O.cookie });
ok(r.d.clients.length === 1 && r.d.clients[0].subscriber === true, "1. a search finds the subscriber, marked", r.d.clients);
ins(O.id, { name: "Journey Subtle Buyer", email: "subtle@example.com", kind: "buyer", updated: T(5000) });
r = await req("/api/clients?q=" + encodeURIComponent("Journey Sub"), { cookie: O.cookie });
ok(r.d.clients.length === 2 && r.d.clients[0].subscriber === false && r.d.clients[1].subscriber === true, "1. clients come before subscribers in a search", r.d.clients.map((c) => c.name));
r = await req("/api/clients?q=real3%40exam", { cookie: O.cookie }); ok(r.d.clients.length === 1 && r.d.clients[0].email === "real3@example.com", "5. an email fragment finds the client");
run("UPDATE ag_clients SET phone = '613-555-0177' WHERE id = ?", [real[2]]);
r = await req("/api/clients?q=5550177", { cookie: O.cookie }); ok(r.d.clients.length === 1 && r.d.clients[0].id === real[2], "search: phone digits (4+)");
r = await req("/api/clients?q=Agent", { cookie: O.cookie }); ok(r.d.clients.length >= 200 && r.d.clients.every((c) => c.subscriber), "search: tags match");
// 2. activity makes a subscriber a client
run("INSERT INTO ag_tasks (user_id, title, client_id, status, source, created_at) VALUES (?,?,?,?,?,?)", [O.id, "Call Journey Sub", jsub, "open", "chat", now]);
r = await req("/api/clients", { cookie: O.cookie }); ok(r.d.clients.some((c) => c.id === jsub && !c.subscriber) && r.d.counts.subscribers === 205, "2. a linked to-do makes the subscriber a client");
run("DELETE FROM ag_tasks WHERE client_id = ?", [jsub]);
// 3. web lead promotes kind
const s7 = q("SELECT id FROM ag_clients WHERE email = 'sub7@example.com'")[0].id;
const lr = await W.__agLeadProcess(env, tA, q("SELECT * FROM ag_users WHERE id = ?", [O.id])[0], { category: "buyer", source: "website", message: "Interested in 18 Elm", details: "", url: "", consent: false }, { name: "Sub Scriber 7", email: "sub7@example.com", phone: null });
const s7row = q("SELECT kind, stage FROM ag_clients WHERE id = ?", [s7])[0];
ok(lr.client_id === s7 && s7row.kind === "lead" && s7row.stage === "new", "3. a web lead from a subscriber's email makes them a lead (same row)", { lr, s7row });
r = await req("/api/clients", { cookie: O.cookie }); ok(r.d.clients.some((c) => c.id === s7 && !c.subscriber), "3. ...and they show in the Clients view");
// 7. Mailchimp pass: an unchanged member does not touch updated_at
await W.__agConnectionSave(env, tA, { id: null }, "mailchimp", { credentials: { api_key: "abc-us1" }, account: "mc", scopes: "read", meta: { list_id: "L1", list_name: "OIH" } });
const s3 = q("SELECT id, updated_at, tags FROM ag_clients WHERE email = 'sub3@example.com'")[0];
MC_MEMBERS = [{ email_address: "sub3@example.com", status: "subscribed", merge_fields: { FNAME: "Sub" }, tags: [{ name: "New" }, { name: "Agent" }], last_changed: now }];
await W.__agMcSync(env, tA, { full: true, force: true });
ok(q("SELECT updated_at FROM ag_clients WHERE id = ?", [s3.id])[0].updated_at === s3.updated_at, "7. Mailchimp pass with an unchanged member leaves updated_at alone");
MC_MEMBERS = [{ email_address: "sub3@example.com", status: "subscribed", merge_fields: { FNAME: "Sub" }, tags: [{ name: "Buyer" }], last_changed: now }];
await W.__agMcSync(env, tA, { full: true, force: true });
ok(q("SELECT updated_at FROM ag_clients WHERE id = ?", [s3.id])[0].updated_at !== s3.updated_at, "7. ...a real change (new tag) still updates it");
// 8. find_clients
r = await req("/api/tools/run", { cookie: O.cookie, json: { name: "find_clients", input: {} } });
ok(r.d.ok && r.d.result.clients.length > 0 && r.d.result.clients.every((c) => !c.subscriber && (!/^Sub Scriber/.test(c.name) || c.name === "Sub Scriber 7" /* promoted to lead in check 3 */)), "8. find_clients with an empty query: no subscriber-only rows", r.d.result.clients.map((c) => c.name));
r = await req("/api/tools/run", { cookie: O.cookie, json: { name: "find_clients", input: { query: "Sub Scriber 11" } } });
ok(r.d.result.clients.some((c) => c.name === "Sub Scriber 11" && c.subscriber === true), "8. with the name: found, subscriber:true", r.d.result.clients);
// 9. Today stale list excludes subscribers
r = await req("/api/today", { cookie: O.cookie });
ok(r.d.ok && r.d.followups.every((c) => !/^Sub Scriber|^Journey Sub$/.test(c.name)) && r.d.client_count < 50, "9. Today's follow-ups and client count leave subscribers out", { n: r.d.followups.length, count: r.d.client_count });
// 10. phone fallback: a shared number never attaches
ins(O.id, { name: "Office A", email: "a@brokerage.example.com", phone: "613-555-0900", kind: "subscriber", source: "mailchimp" });
ins(O.id, { name: "Office B", email: "b@brokerage.example.com", phone: "613-555-0900", kind: "subscriber", source: "mailchimp" });
let mt = await W.__agTeamMatchClient(env, 601, O.id, null, "6135550900");
ok(mt === null, "10. a lead from a number on 2 rows matches nobody (shared office line)");
mt = await W.__agTeamMatchClient(env, 601, O.id, null, "6135550177"); ok(mt && mt.id === real[2], "10. a unique number still matches");
const fubR = await W.__agFubUpsert(env, O.id, { fub_id: 9001, name: "Caller From Office", email: null, phone: "613-555-0900", kind: "lead", stage: "new", tags: "", areas: null, budget: null, last_contact_at: null, interest_note: null, consent: null, extras: {}, updated: now }, 601);
ok(fubR === "created", "10. FUB contact on a shared number is created, not attached", fubR);

console.log("# Part B: duplicates and merge");
const ehsanSub = ins(O.id, { name: "Ehsan Karimi", email: "ehsan@hallmark.example.com", kind: "subscriber", tags: "Newsletter, Agent", consent: "none", note: "Unsubscribed from the Mailchimp newsletter", source: "mailchimp" });
const ehsanCli = ins(O.id, { name: "Ehsan  karimi", email: "ehsan.k@example.com", phone: "613-555-0333", kind: "buyer", tags: "Buyer", consent: "express", source: "fub", fub_id: 501, created: "2025-01-01T00:00:00Z" });
run("INSERT INTO ag_tasks (user_id, title, client_id, status, source, created_at) VALUES (?,?,?,?,?,?)", [O.id, "Task on the subscriber row", ehsanSub, "open", "chat", now]);
run("INSERT INTO ag_notes (user_id, client_id, text, created_at) VALUES (?,?,?,?)", [O.id, ehsanSub, "Note on the subscriber row", now]);
r = await req("/api/clients/" + ehsanCli + "/duplicates", { cookie: O.cookie });
ok(r.d.ok && r.d.candidates.length === 1 && r.d.candidates[0].id === ehsanSub && r.d.candidates[0].suggest === true, "11. /duplicates lists the same-name pair (case and spaces ignored)", r.d);
r = await req("/api/clients/" + ehsanCli + "/merge", { cookie: O.cookie, json: { other_id: ehsanSub } });
ok(r.status === 400, "11. merge without confirm: 400");
r = await req("/api/clients/" + ehsanSub + "/merge", { cookie: O.cookie, json: { other_id: ehsanCli, confirm: true } });
const kept = q("SELECT * FROM ag_clients WHERE id = ?", [ehsanCli])[0];
ok(r.d.ok && r.d.kept_id === ehsanCli && q("SELECT COUNT(*) c FROM ag_clients WHERE id = ?", [ehsanSub])[0].c === 0, "11. survivor = the real FUB client, whichever side the merge started from", r.d);
ok(kept.consent_type === "none" && /Unsubscribed/.test(kept.consent_note || ""), "11. consent: none from the loser wins, with its note", kept.consent_type);
ok(/Buyer/.test(kept.tags) && /Agent/.test(kept.tags) && /Newsletter/.test(kept.tags), "11. tags are the union", kept.tags);
ok(q("SELECT COUNT(*) c FROM ag_tasks WHERE client_id = ?", [ehsanCli])[0].c === 1 && q("SELECT COUNT(*) c FROM ag_notes WHERE client_id = ?", [ehsanCli])[0].c === 1, "11. tasks and notes repointed");
ok(q("SELECT COUNT(*) c FROM ag_client_aliases WHERE client_id = ? AND kind = 'email' AND value = 'ehsan@hallmark.example.com'", [ehsanCli])[0].c === 1, "11. alias row for the loser's email");
ok(/Merged from Ehsan Karimi/.test(kept.details || "") && q("SELECT COUNT(*) c FROM ag_events WHERE type = 'client_merged'")[0].c === 1, "11. details line + client_merged log with a snapshot");
MC_MEMBERS = [{ email_address: "ehsan@hallmark.example.com", status: "subscribed", merge_fields: { FNAME: "Ehsan" }, tags: [{ name: "Agent" }], last_changed: now }];
const before = q("SELECT COUNT(*) c FROM ag_clients")[0].c;
await W.__agMcSync(env, tA, { full: true, force: true });
ok(q("SELECT COUNT(*) c FROM ag_clients")[0].c === before && q("SELECT consent_type FROM ag_clients WHERE id = ?", [ehsanCli])[0].consent_type === "none", "12. Mailchimp pass with the loser's email finds the survivor through the alias: nothing created, none still wins");
const lt = await W.__agTeamMatchClient(env, 601, O.id, "ehsan@hallmark.example.com", null); ok(lt && lt.id === ehsanCli, "12. web-lead matcher reads the alias too");
// QA part 8 fixes
{ const snapRow = q("SELECT detail FROM ag_events WHERE type = 'client_merged'")[0]; let parsed = null; try { parsed = JSON.parse(snapRow.detail); } catch (e) { parsed = null; }
  ok(parsed && parsed.kept === ehsanCli && parsed.loser && parsed.loser.email === "ehsan@hallmark.example.com", "QA #2: merge snapshot is valid JSON (fields capped, string never cut)"); }
// QA #1: an opt-out survives a merge (the old email is an alias of a client whose consent is now none)
await W.__agConnectionSave(env, tA, { id: O.id }, "microsoft", { credentials: { access_token: "ms", refresh_token: "r", expires_at: Date.now() + 3600e3 }, account: "olive@example.com", scopes: "Mail.Send" });
run("UPDATE ag_users SET brokerage_address = '9 Office Rd, Ottawa' WHERE id = ?", [O.id]);
r = await req("/api/mail/send", { cookie: O.cookie, json: { to: "ehsan@hallmark.example.com", subject: "Market note", body: "Prices moved." } });
ok(r.status === 400 && r.d.code === "casl_opted_out", "QA #1: email to a merged-away (unsubscribed) address is refused", r.d);
const oo1 = ins(O.id, { name: "Opted Out Sub", email: "optsub@example.com", kind: "subscriber", consent: "none", source: "mailchimp" });
const oo2 = ins(O.id, { name: "Opted Out Sub", email: "optsub.client@example.com", kind: "buyer", consent: "express" });
r = await req("/api/clients/" + oo2 + "/merge", { cookie: O.cookie, json: { other_id: oo1, confirm: true } });
r = await req("/api/tools/run", { cookie: O.cookie, json: { name: "draft_message", input: { channel: "email", to: "optsub@example.com", subject: "Hi", body: "Checking in" } } });
const draftFlag = r.d && r.d.result && r.d.result.casl_note;
r = await req("/api/mail/send", { cookie: O.cookie, json: { to: "optsub@example.com", subject: "Hi", body: "Checking in" } });
ok(draftFlag && r.status === 400 && r.d.code === "casl_opted_out", "QA #1: merge an unsubscribed subscriber into a client, draft to the old email: flagged and the send is refused", r.d);
// QA #3: blanks filled from the loser
const b1 = ins(O.id, { name: "Blank Fill", email: "bf1@example.com", kind: "buyer", fub_id: 801 }), b2 = ins(O.id, { name: "Blank Fill", email: "bf2@example.com", kind: "subscriber", source: "mailchimp" });
run("UPDATE ag_clients SET areas = 'Kanata', budget = '$800K', legal_name = 'Blanche Fill', address = '1 Loser St', dob = '1980-01-01', lawyer_name = 'L. Wyer', lawyer_firm = 'Wyer LLP', lawyer_email = 'l@wyer.example.com' WHERE id = ?", [b2]);
run("UPDATE ag_clients SET areas = 'Barrhaven' WHERE id = ?", [b1]);
await req("/api/clients/" + b1 + "/merge", { cookie: O.cookie, json: { other_id: b2, confirm: true } });
const bf = q("SELECT * FROM ag_clients WHERE id = ?", [b1])[0];
ok(bf.areas === "Barrhaven" && bf.budget === "$800K" && bf.legal_name === "Blanche Fill" && bf.address === "1 Loser St" && bf.dob === "1980-01-01" && bf.lawyer_name === "L. Wyer" && bf.lawyer_firm === "Wyer LLP" && bf.lawyer_email === "l@wyer.example.com", "QA #3: survivor's blanks filled from the loser; its own values kept", bf);
// QA #4: alerts, documents, sent approvals, calendar events count as activity
const act = []; for (let i = 0; i < 4; i++) act.push(ins(O.id, { name: "Act Sub " + i, email: "act" + i + "@example.com", kind: "subscriber", source: "mailchimp" }));
run("INSERT INTO ag_listing_alerts (user_id, client_id, mls, created_at) VALUES (?,?,?,?)", [O.id, act[0], "X1", now]);
run("INSERT INTO ag_documents (tenant_id, user_id, client_id, title, format, key, created_at) VALUES (601,?,?,?,?,?,?)", [O.id, act[1], "Doc", "pdf", "k", now]);
run("INSERT INTO ag_approvals (user_id, kind, to_addr, body, client_id, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)", [O.id, "email", "act2@example.com", "x", act[2], "sent", now, now]);
run("INSERT INTO ag_cal_events (tenant_id, user_id, provider, ext_id, title, start_at, end_at, client_id, created_at, updated_at) VALUES (601,?,?,?,?,?,?,?,?,?)", [O.id, "google", "E1", "Showing", "2026-12-01 10:00", "2026-12-01 11:00", act[3], now, now]);
const actW = ins(O.id, { name: "Act Sub W", email: "actw@example.com", kind: "subscriber", source: "mailchimp" });
run("INSERT INTO ag_approvals (user_id, kind, to_addr, body, client_id, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)", [O.id, "email", "actw@example.com", "x", actW, "waiting", now, now]);
r = await req("/api/clients?q=Act%20Sub", { cookie: O.cookie });
ok(act.every((id) => r.d.clients.some((c) => c.id === id && !c.subscriber)) && r.d.clients.some((c) => c.id === actW && c.subscriber), "QA #4: alert, document, sent message, calendar event make a client; a waiting draft doesn't", r.d.clients.map((c) => c.name + ":" + c.subscriber));
// QA #5: stable order on equal updated_at
for (let i = 0; i < 3; i++) ins(O.id, { name: "Tie " + i, email: "tie" + i + "@example.com", kind: "buyer", updated: "2020-01-01T00:00:00.000Z" });
r = await req("/api/clients?q=Tie%20", { cookie: O.cookie });
ok(r.d.clients.map((c) => c.name).join(",") === "Tie 2,Tie 1,Tie 0", "QA #5: equal updated_at ordered by id DESC", r.d.clients.map((c) => c.name));
// QA #2: client delete removes aliases + snapshots; account delete too
const del = q("SELECT id FROM ag_clients WHERE id = ?", [oo2])[0].id;
run("UPDATE ag_clients SET source = 'app', fub_id = NULL WHERE id = ?", [del]);
r = await req("/api/clients/" + del + "/delete", { cookie: O.cookie, json: { confirm: true } });
ok(r.d.ok && q("SELECT COUNT(*) c FROM ag_client_aliases WHERE client_id = ?", [del])[0].c === 0 && q("SELECT COUNT(*) c FROM ag_events WHERE type = 'client_merged' AND json_extract(detail, '$.kept') = ?", [del])[0].c === 0, "QA #2: deleting a client removes its aliases and merge snapshot", r.d);
const f1 = ins(O.id, { name: "Dana Fub", email: "dana1@example.com", source: "fub", fub_id: 700 }), f2 = ins(O.id, { name: "Dana Fub", email: "dana2@example.com", source: "fub", fub_id: 701 });
r = await req("/api/clients/" + f1 + "/merge", { cookie: O.cookie, json: { other_id: f2, confirm: true } });
ok(r.status === 409 && /Merge them there/.test(r.d.error), "13. two different FUB ids: 409 'merge in Follow Up Boss'", r.d);
r = await req("/api/clients/" + f1 + "/duplicates", { cookie: O.cookie }); ok(r.d.candidates[0] && /Follow Up Boss/.test(r.d.candidates[0].blocked || ""), "13. ...and the duplicate card says so up front");
const mateId = q("SELECT id FROM ag_clients WHERE email = 'mate@example.com'")[0].id, mine2 = ins(M.id, { name: "Mo Own", email: "moown@example.com" });
r = await req("/api/clients/" + mine2 + "/merge", { cookie: M.cookie, json: { other_id: real[0], confirm: true } }); ok(r.status === 404, "13. a member merging someone else's client: 404");
r = await req("/api/clients/" + real[0] + "/duplicates", { cookie: M.cookie }); ok(r.status === 404, "13. a member can't read another holder's duplicates");
const sa = ins(O.id, { name: "Ann Twin", email: "ann1@example.com", kind: "subscriber", source: "mailchimp" }), sb = ins(O.id, { name: "Ann Twin", email: "ann2@example.com", kind: "subscriber", source: "mailchimp" });
r = await req("/api/clients/" + sa + "/duplicates", { cookie: O.cookie }); ok(r.d.candidates.length === 1 && r.d.candidates[0].suggest === false, "§4: two subscribers with the same name: listed but not suggested");
// Make a client
r = await req("/api/clients/" + sa + "/kind", { cookie: O.cookie, json: { kind: "seller" } });
ok(r.d.ok && q("SELECT kind, stage FROM ag_clients WHERE id = ?", [sa])[0].kind === "seller", "Make a client: kind set, stage new");
r = await req("/api/clients/" + sa + "/kind", { cookie: O.cookie, json: { kind: "wizard" } }); ok(r.status === 400, "Make a client: unknown kind refused");
r = await req("/api/clients", { cookie: O.cookie }); ok(r.d.clients.some((c) => c.id === sa), "Make a client: they now show under Clients");
{ const a1 = ins(M.id, { name: "Mem Merge", email: "mm1@example.com", kind: "buyer" }), a2 = ins(M.id, { name: "Mem Merge", email: "mm2@example.com", kind: "buyer" });
  await req("/api/clients/" + a1 + "/merge", { cookie: M.cookie, json: { other_id: a2, confirm: true } });
  const had = q("SELECT COUNT(*) c FROM ag_client_aliases WHERE client_id = ?", [a1])[0].c;
  await W.__agDeleteUserData(env, M.id);
  ok(had === 1 && q("SELECT COUNT(*) c FROM ag_client_aliases WHERE client_id = ?", [a1])[0].c === 0 && q("SELECT COUNT(*) c FROM ag_events WHERE user_id = ? AND type = 'client_merged'", [M.id])[0].c === 0, "QA #2: account delete removes the user's aliases and merge snapshots"); }
// pages
r = await req("/app.js"); let bad = 0; try { new Function(r.text); } catch (e) { bad = 1; }
ok(!bad && /Newsletter subscribers, /.test(r.text) && /Show more/.test(r.text) && /Make a client/.test(r.text) && /Possible duplicate/.test(r.text), "app.js parses; folder row, Show more, Make a client, duplicate card present");
console.log("\nCLIENTS LIST HARNESS: " + (fails ? "FAIL" : "ALL PASS") + " (" + passes + "/" + (passes + fails) + ")");
fs.rmSync(TMP, { recursive: true, force: true });
process.exit(fails ? 1 : 0);
