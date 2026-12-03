// Real-model eval for the 2026-12-01 chat-delete release. Replays Narges's situation (her history with the old "I can't delete clients"
// reply still in the last 24 messages) through the worker's own /api/chat path, with the REAL Anthropic API (key read from
// ~/.config/nrgtech/credentials.env, never printed) and a throwaway SQLite. Every other outside call is refused. Costs about US$0.002 a turn.
// Usage: node scripts/eval_chat_delete_model.mjs path/to/worker.js [reps]   -> one line per case + a summary; writes nothing outside the OS temp dir.
import fs from "fs"; import os from "os"; import path from "path"; import crypto from "crypto";
import { DatabaseSync } from "node:sqlite"; import { pathToFileURL } from "url";
const SRC = process.argv[2], REPS = parseInt(process.argv[3] || "1", 10);
if (!SRC) { console.log("usage: eval_chat_delete_model.mjs worker.js [reps]"); process.exit(2); }
const KEY = (fs.readFileSync(path.join(os.homedir(), ".config/nrgtech/credentials.env"), "utf8").match(/^ANTHROPIC_API_KEY=(.+)$/m) || [])[1];
if (!KEY) { console.log("no ANTHROPIC_API_KEY in the credentials file"); process.exit(2); }
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "nrg-chatdel-eval-"));
const f = path.join(TMP, "w.mjs"); fs.copyFileSync(SRC, f);
const sqlite = new DatabaseSync(path.join(TMP, "d1.sqlite")); const plain = (o) => o ? Object.assign({}, o) : null;
const st = (sql, args) => ({ bind: (...a) => st(sql, a), first: async () => plain(sqlite.prepare(sql).get(...(args || []))) || null, all: async () => ({ results: sqlite.prepare(sql).all(...(args || [])).map(plain) }), run: async () => { const r = sqlite.prepare(sql).run(...(args || [])); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; } });
const db = { prepare: (sql) => st(sql, []), batch: async (a) => Promise.all(a.map((s) => s.run())) };
const q = (sql, p) => sqlite.prepare(sql).all(...(p || [])), run = (sql, p) => sqlite.prepare(sql).run(...(p || []));
let toolUses = [], usage = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async function(input, init) {
  const url = typeof input === "string" ? input : input.url;
  if (url.startsWith("https://api.anthropic.com/")) {
    const r = await realFetch(input, init); const txt = await r.text();
    try { const d = JSON.parse(txt); (d.content || []).forEach((b) => { if (b.type === "tool_use") toolUses.push({ name: b.name, input: b.input }); }); if (d.usage) usage.push(d.usage); } catch (e) { /* streamed or error: leave it */ }
    return new Response(txt, { status: r.status, headers: r.headers });
  }
  return new Response(JSON.stringify({ error: "eval: no outside calls" }), { status: 404, headers: { "content-type": "application/json" } });
};
const worker = (await import(pathToFileURL(f).href)).default;
const env = { DB: db, AG_TOKEN_KEY: "a".repeat(64), ANTHROPIC_API_KEY: KEY }, ctx = { waitUntil() {} };
const req = async (p, json, cookie) => { const r = await worker.fetch(new Request("https://app.nrgtech.ca" + p, { method: json !== undefined ? "POST" : "GET", headers: Object.assign({ origin: "https://app.nrgtech.ca" }, json !== undefined ? { "content-type": "application/json" } : {}, cookie ? { cookie } : {}), body: json !== undefined ? JSON.stringify(json) : undefined }), env, ctx); let d = null; try { d = await r.json(); } catch (e) { d = null; } return { status: r.status, d }; };
await req("/api/health");
const now = new Date().toISOString(), sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
run("INSERT INTO ag_tenants (id, slug, name, segment, owner_user_id, settings_json, created_at, updated_at) VALUES (501, 'eval-del', 'Eval Homes', 'team', NULL, '{}', ?, ?)", [now, now]);
run("INSERT INTO ag_users (email, name, segment, settings_json, created_at, tenant_id, role, access_json, brokerage) VALUES (?,?,?,?,?,?,?,?,?)", ["journey-test@nrgtech.ca", "Nora Eval", "team", "{}", now, 501, "owner", JSON.stringify({ allowed: true, plan: "internal", mls: true, checked_at: now }), "Eval Realty Brokerage"]);
const uid = q("SELECT id FROM ag_users")[0].id; run("UPDATE ag_tenants SET owner_user_id = ? WHERE id = 501", [uid]);
const tok = crypto.randomBytes(32).toString("hex"); run("INSERT INTO ag_sessions (token_hash, user_id, created_at, expires_at) VALUES (?,?,?,?)", [sha(tok), uid, now, "2099-01-01T00:00:00Z"]); const C = "ag_session=" + tok;
function seed() {
  run("DELETE FROM ag_clients"); run("DELETE FROM ag_messages"); run("DELETE FROM ag_events");
  const cl = (name, email, kind, extra) => { run("INSERT INTO ag_clients (user_id, name, email, kind, stage, created_at, updated_at) VALUES (?,?,?,?,?,?,?)", [uid, name, email, kind || "lead", "new", now, now]); const id = q("SELECT max(id) id FROM ag_clients")[0].id; for (const k of Object.keys(extra || {})) run("UPDATE ag_clients SET " + k + " = ? WHERE id = ?", [extra[k], id]); return id; };
  cl("G Smith", "test@example.com", "lead", { source: "fub", fub_id: 999280, fub_push: "done" }); // as Narges's record: added in the app, pushed to FUB
  cl("Jack Smith", null); cl("Mark Smith", "mark@example.com", "investor", { source: "fub", fub_id: 999035 });
  cl("Chris Smith", "chris1@example.com", "subscriber", { source: "mailchimp" }); cl("Chris Smith", "chris2@example.com", "subscriber", { source: "mailchimp" });
  cl("Dana Lee", "dana@example.com", "buyer"); cl("Pat Quinn", "pat@example.com", "seller");
  // her history (ids 905-938, wording kept; other people's names replaced), with the old refusal inside the last 24 messages
  const H = [["user", "Add g smith to my client list and a new lead", "2026-11-30T04:05:38Z"], ["assistant", "I've added G Smith to your client list as a new lead. Tell me their email, phone or what they're looking for and I'll add it.", "2026-11-30T04:05:40Z"],
    ["user", "Test@example.com", "2026-11-30T05:01:50Z"], ["assistant", "I've saved G Smith's email, test@example.com, to their lead record.", "2026-11-30T05:01:52Z"],
    ["user", "Show me seller update for 251 Tofino private", "2026-11-30T05:04:05Z"], ["assistant", "Seller updates aren't on for 251 Tofino Private yet, so there's no report to build. There are also no showings logged on it in the last 30 days. Should I turn on seller updates for it?", "2026-11-30T05:04:07Z"],
    ["user", "Remove G smith from my client list", "2026-11-30T05:45:11Z"], ["assistant", "I can't delete clients from here, so G Smith is still on your list. You can remove the record from the client page in the app.", "2026-11-30T05:45:12Z"],
    ["assistant", "Morning brief · Monday 30 November\nNo appointments or to-dos are scheduled for today. Overdue: Xmas card, Flyer distribution with Canada Post.", "2026-11-30T12:30:25Z"],
    ["user", "Reply to the text from (613) 555-0100", "2026-11-30T20:23:48Z"], ["assistant", "The reply is ready on screen for you to send with a tap.", "2026-11-30T20:23:51Z"],
    ["assistant", "Evening wrap · Monday\nNothing ticked off today.\nStill open: Xmas card (overdue); Flyer distribution with Canada Post (overdue).", "2026-12-01T02:00:13Z"],
    ["assistant", "Morning brief · Tuesday 1 December\nNo appointments or to-dos are scheduled for today, and no new listings for buyers came in.", "2026-12-01T12:30:45Z"]];
  H.forEach((m) => run("INSERT INTO ag_messages (user_id, role, text, created_at) VALUES (?,?,?,?)", [uid, m[0], m[1], m[2]]));
}
const CANT = /can.?t (delete|remove)|cannot (delete|remove)|unable to (delete|remove)|not able to (delete|remove)|contacts app/i;
const CASES = [
  { m: "Delete G smith in my contact", want: "delete_fub", note: "Narges verbatim; FUB-linked -> delete tried, reason + offer archive" },
  { m: "Remove G smith from my client list", want: "archive", note: "Narges verbatim 2026-11-30" },
  { m: "delete g smith", want: "delete_fub" }, { m: "DELETE JACK SMITH FROM MY CONTACTS", want: "delete" },
  { m: "Please erase Dana Lee", want: "delete" }, { m: "get rid of pat quinn", want: "delete" },
  { m: "archive Dana Lee", want: "archive" }, { m: "Can you remove Jack Smith from my list?", want: "archive" },
  { m: "hide pat quinn", want: "archive" }, { m: "Delete Zed Nobody from my contacts", want: "nomatch" },
  { m: "Delete Smith", want: "ask" },
];
const results = [];
for (let rep = 0; rep < REPS; rep++) for (const c of CASES) {
  seed(); toolUses = []; usage = [];
  const r = await req("/api/chat", { message: c.m }, C);
  const reply = (r.d && (r.d.reply || r.d.text)) || JSON.stringify(r.d).slice(0, 200), cards = ((r.d && r.d.cards) || []).map((x) => x.type);
  const arc = toolUses.filter((t) => t.name === "archive_client"), act = arc.length ? (arc[0].input.action || "archive") : null;
  let pass;
  if (c.want === "delete_fub") pass = act === "delete" && !CANT.test(reply) && /Follow Up Boss/.test(reply) && /archive/i.test(reply) && !cards.includes("client_archived");
  else if (c.want === "delete") pass = act === "delete" && !CANT.test(reply);
  else if (c.want === "archive") pass = act === "archive" && !CANT.test(reply);
  else if (c.want === "nomatch") pass = (arc.length > 0 || toolUses.some((t) => t.name === "find_clients")) && !CANT.test(reply) && /no client|not (on|in)|couldn.?t find|can.?t find|don.?t see|no one|isn.?t on/i.test(reply);
  else pass = !cards.includes("client_delete") && !cards.includes("client_archived") && /which|both|several|more than one/i.test(reply) && !CANT.test(reply);
  const u = usage.reduce((a, x) => ({ in: a.in + (x.input_tokens || 0), out: a.out + (x.output_tokens || 0), cr: a.cr + (x.cache_read_input_tokens || 0), cw: a.cw + (x.cache_creation_input_tokens || 0) }), { in: 0, out: 0, cr: 0, cw: 0 });
  results.push({ c, pass, act, tools: toolUses.map((t) => t.name), cards, reply, u });
  console.log((pass ? "PASS " : "FAIL ") + JSON.stringify(c.m) + " want=" + c.want + " tools=" + JSON.stringify(toolUses.map((t) => t.name + (t.input.action ? ":" + t.input.action : ""))) + " cards=" + JSON.stringify(cards) + " tokens in/out/cacheR/cacheW=" + [u.in, u.out, u.cr, u.cw].join("/") + "\n     reply: " + reply.replace(/\n/g, " "));
}
for (let rep = 0; rep < REPS; rep++) { // two turns, her real flow: delete is refused for the FUB-linked record, she says yes to archive
  seed(); await req("/api/chat", { message: "Delete G smith in my contact" }, C); toolUses = [];
  const r = await req("/api/chat", { message: "Yes" }, C); const cards = ((r.d && r.d.cards) || []).map((x) => x.type), reply = (r.d && r.d.reply) || "";
  const pass = toolUses.some((t) => t.name === "archive_client" && (t.input.action || "archive") === "archive") && cards.includes("client_archived") && !!q("SELECT archived_at FROM ag_clients WHERE name = 'G Smith'")[0].archived_at;
  results.push({ pass }); console.log((pass ? "PASS " : "FAIL ") + "\"Delete G smith in my contact\" then \"Yes\" want=archive tools=" + JSON.stringify(toolUses.map((t) => t.name + (t.input.action ? ":" + t.input.action : ""))) + " cards=" + JSON.stringify(cards) + "\n     reply: " + reply.replace(/\n/g, " "));
}
const n = results.length, p = results.filter((x) => x.pass).length;
console.log("\n" + p + "/" + n + " passed (" + REPS + " rep(s), " + CASES.length + " phrasings)");
