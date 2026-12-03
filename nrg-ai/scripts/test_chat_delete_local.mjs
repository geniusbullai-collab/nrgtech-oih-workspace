// Offline regression harness for the 2026-12-01 chat-delete release (Narges: "Delete G smith in my contact" got "I can't delete contacts
// from here either" with no tool call). Self-contained: loads src/worker.js into Node with its own throwaway SQLite, a mocked Anthropic API
// that records each request, and no other outside calls. Nothing leaves the machine; every address is @example.com or @nrgtech.ca.
// Run from a build dir: node scripts/test_chat_delete_local.mjs [path/to/worker.js]
import fs from "fs"; import os from "os"; import path from "path"; import crypto from "crypto";
import { DatabaseSync } from "node:sqlite"; import { pathToFileURL, fileURLToPath } from "url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = process.argv[2] || path.join(HERE, "..", "src", "worker.js");
let passes = 0, fails = 0;
const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 700)))); if (c) passes++; else fails++; };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "nrg-chatdel-"));
const EXPORTS = "\nexport { agClientDeleteNote as __note, agClientArchiveTool as __arch, AG_TOOLS as __tools };\n";
const f = path.join(TMP, "w.mjs"); fs.writeFileSync(f, fs.readFileSync(SRC, "utf8") + EXPORTS);
const sqlite = new DatabaseSync(path.join(TMP, "d1.sqlite")); const plain = (o) => o ? Object.assign({}, o) : null;
const st = (sql, args) => ({ bind: (...a) => st(sql, a), first: async () => plain(sqlite.prepare(sql).get(...(args || []))) || null, all: async () => ({ results: sqlite.prepare(sql).all(...(args || [])).map(plain) }), run: async () => { const r = sqlite.prepare(sql).run(...(args || [])); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; } });
const db = { prepare: (sql) => st(sql, []), batch: async (a) => Promise.all(a.map((s) => s.run())) };
const q = (sql, p) => sqlite.prepare(sql).all(...(p || [])), run = (sql, p) => sqlite.prepare(sql).run(...(p || []));
const anth = [];
globalThis.fetch = async function(input, init) {
  const url = typeof input === "string" ? input : input.url;
  if (url.startsWith("https://api.anthropic.com/")) { anth.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "msg_h", type: "message", role: "assistant", content: [{ type: "text", text: "ok" }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200, headers: { "content-type": "application/json" } }); }
  return new Response(JSON.stringify({ error: "harness: no mock for " + url }), { status: 404 });
};
const W = await import(pathToFileURL(f).href), worker = W.default;
const env = { DB: db, AG_TOKEN_KEY: "a".repeat(64), ANTHROPIC_API_KEY: "harness" }, ctx = { waitUntil() {} };
const req = async (p, json, cookie) => { const r = await worker.fetch(new Request("https://app.nrgtech.ca" + p, { method: json !== undefined ? "POST" : "GET", headers: Object.assign({ origin: "https://app.nrgtech.ca" }, json !== undefined ? { "content-type": "application/json" } : {}, cookie ? { cookie } : {}), body: json !== undefined ? JSON.stringify(json) : undefined }), env, ctx); let d = null; try { d = await r.json(); } catch (e) { d = null; } return { status: r.status, d }; };
await req("/api/health");
const now = new Date().toISOString(), sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
run("INSERT INTO ag_tenants (id, slug, name, segment, owner_user_id, settings_json, created_at, updated_at) VALUES (501, 'harness-del', 'Harness Delete', 'team', NULL, '{}', ?, ?)", [now, now]);
const mkUser = (email, name, role) => { run("INSERT INTO ag_users (email, name, segment, settings_json, created_at, tenant_id, role, access_json) VALUES (?,?,?,?,?,?,?,?)", [email, name, "team", "{}", now, 501, role, JSON.stringify({ allowed: true, plan: "internal", mls: true, checked_at: now })]); const id = q("SELECT id FROM ag_users WHERE email = ?", [email])[0].id; const tok = crypto.randomBytes(32).toString("hex"); run("INSERT INTO ag_sessions (token_hash, user_id, created_at, expires_at) VALUES (?,?,?,?)", [sha(tok), id, now, "2099-01-01T00:00:00Z"]); return { id, cookie: "ag_session=" + tok, email, name, role, tenant_id: 501 }; };
const O = mkUser("journey-test@nrgtech.ca", "Jordan Harness", "owner"), M = mkUser("journey-member@nrgtech.ca", "Sam Member", "member");
run("UPDATE ag_tenants SET owner_user_id = ? WHERE id = 501", [O.id]);
const client = (uid, name, email, extra) => { run("INSERT INTO ag_clients (user_id, name, email, kind, stage, created_at, updated_at) VALUES (?,?,?,?,?,?,?)", [uid, name, email, "lead", "new", now, now]); const id = q("SELECT id FROM ag_clients WHERE user_id = ? AND name = ? ORDER BY id DESC", [uid, name])[0].id; for (const k of Object.keys(extra || {})) run("UPDATE ag_clients SET " + k + " = ? WHERE id = ?", [extra[k], id]); return id; };
const gs = client(O.id, "G Smith", "test@example.com", { source: "fub", fub_id: 999280, fub_push: "done" }); // like Narges's record: made in the app, pushed to FUB
const js = client(O.id, "Jack Smith", null);
client(O.id, "Chris Smith", "chris1@example.com", { kind: "subscriber", source: "mailchimp" }); client(O.id, "Chris Smith", "chris2@example.com", { kind: "subscriber", source: "mailchimp" });
const dl = client(O.id, "Dana Lee", "dana@example.com");
const pq = client(O.id, "Pat Quinn", "pat@example.com");
const mc = client(M.id, "Morgan Member", "morgan@example.com");

// ===== 1. which messages get the app note, and which action it names =====
const NOTE = [
  ["Delete G smith in my contact", "delete"],               // Narges, verbatim (2026-12-01)
  ["Remove G smith from my client list", "archive"],         // Narges, verbatim (2026-11-30)
  ["delete g smith", "delete"], ["DELETE G SMITH FROM MY CONTACTS", "delete"], ["Please erase Dana Lee", "delete"],
  ["get rid of Pat Quinn", "delete"], ["Delete Dana Lee permanently", "delete"], ["Can you remove Jack Smith from my list?", "archive"],
  ["archive Dana Lee", "archive"], ["Remove Pat from my contacts", "archive"], ["Restore G Smith", "restore"], ["Unarchive Dana", "restore"],
  ["Delete G Smith’s contact", "delete"],
];
for (const [m, a] of NOTE) { const n = W.__note(m); ok(n && n.includes("call archive_client now with action " + a) && /never reply that you can't delete/.test(n), "note: \"" + m + "\" -> " + a, n); }
for (const m of ["Delete the to-do Call Jack Smith", "remove the note about G Smith", "delete the draft to Dana", "remove Kanata from Pat's areas", "delete my account", "remove the 251 Tofino listing alert for Pat", "Close the deal for Dana", "Add G smith to my client list", "delete the email from Jack Smith", "Who is G Smith?"])
  ok(W.__note(m) === "", "no note: \"" + m + "\"", W.__note(m));

// ===== 2. the chat turn: rule in the system prompt, new tool description, note on the last message only, never stored =====
run("INSERT INTO ag_messages (user_id, role, text, created_at) VALUES (?,?,?,?)", [O.id, "user", "Remove G smith from my client list", "2026-11-30T05:45:11.313Z"]);
run("INSERT INTO ag_messages (user_id, role, text, created_at) VALUES (?,?,?,?)", [O.id, "assistant", "I can't delete clients from here, so G Smith is still on your list. You can remove the record from the client page in the app.", "2026-11-30T05:45:12.488Z"]);
let r = await req("/api/chat", { message: "Delete G smith in my contact" }, O.cookie);
const body = anth[anth.length - 1] || {};
const sys = JSON.stringify(body.system || ""), last = body.messages ? body.messages[body.messages.length - 1] : null, lastTxt = JSON.stringify(last && last.content || "");
ok(r.status === 200 && r.d && r.d.ok, "chat turn runs", r.d);
ok(/never say you can't delete or remove a client or contact, even if an earlier reply in this chat said so/.test(sys), "system prompt carries the never-say-can't-delete rule");
const tool = (body.tools || []).filter((t) => t.name === "archive_client")[0];
ok(tool && /Delete G smith in my contact/.test(tool.description) && /delete, erase, wipe, get rid of or 'permanently' = action delete/.test(tool.description) && /never the phone's address book/.test(tool.description), "archive_client description maps delete -> action delete and 'contacts' -> clients", tool && tool.description);
ok(/App note: if this asks to delete a client or contact .*call archive_client now with action delete/.test(lastTxt) && /Delete G smith in my contact/.test(lastTxt), "the latest message carries the delete note", lastTxt.slice(-500));
const firstUser = JSON.stringify(body.messages && body.messages[0] && body.messages[0].content || "");
ok(!/call archive_client now/.test(firstUser), "the old turn in the history gets no note (history stays byte-stable)");
ok(q("SELECT COUNT(*) c FROM ag_messages WHERE text LIKE '%call archive_client now%'")[0].c === 0, "the note is never stored in ag_messages");
r = await req("/api/chat", { message: "What's on today?" }, O.cookie); const b2 = anth[anth.length - 1] || {}; const l2 = b2.messages ? JSON.stringify(b2.messages[b2.messages.length - 1].content) : "";
ok(!/call archive_client now/.test(l2), "an unrelated message gets no note");

// ===== 3. the tool: delete = tap card, refusal reasons, matching =====
const U = { id: O.id, email: O.email, name: O.name, tenant_id: 501, role: "owner" }, UM = { id: M.id, email: M.email, name: M.name, tenant_id: 501, role: "member" };
const arch = async (u, input) => { const cards = []; const res = await W.__arch(env, u, input, cards); return { res, cards }; };
let t = await arch(U, { name: "Dana Lee", action: "delete" });
ok(t.res.ok && t.res.waiting_for_tap && t.cards[0] && t.cards[0].type === "client_delete" && t.cards[0].client.id === dl && q("SELECT COUNT(*) c FROM ag_clients WHERE id = ?", [dl])[0].c === 1, "delete: a tap-to-confirm card, nothing deleted by the tool", t);
t = await arch(U, { name: "dana lee", action: "delete" }); ok(t.cards[0] && t.cards[0].client.id === dl, "delete: any capitalisation", t.res);
t = await arch(U, { name: "G smith", action: "delete" });
ok(!t.res.ok && /linked to Follow Up Boss/.test(t.res.error) && t.res.can_archive && /ask whether to archive instead/.test(t.res.reply_rule) && !t.cards.length && q("SELECT archived_at FROM ag_clients WHERE id = ?", [gs])[0].archived_at === null, "Narges's G Smith (FUB-linked): explains why, offers archive, changes nothing", t);
t = await arch(U, { name: "G smith in my contact", action: "delete" }); ok(t.res.error && /Follow Up Boss/.test(t.res.error), "name with 'in my contact' still finds G Smith", t.res);
t = await arch(U, { name: "G. Smith", action: "archive" }); ok(t.res.ok && t.res.archived && t.cards[0].type === "client_archived" && t.cards[0].client.id === gs, "'G. Smith' (every word) matches and archives", t);
t = await arch(U, { name: "G Smith", action: "restore" }); ok(t.res.ok && !t.res.archived && q("SELECT archived_at FROM ag_clients WHERE id = ?", [gs])[0].archived_at === null, "restore brings G Smith back", t.res);
t = await arch(U, { name: "Smith", action: "delete" }); ok(!t.res.ok && /More than one/.test(t.res.error) && t.res.matches.length >= 3 && !t.cards.length, "several matches: ask which, nothing done", t.res);
t = await arch(U, { name: "Zed Nobody", action: "delete" }); ok(!t.res.ok && /No client called Zed Nobody/.test(t.res.error) && /find_clients/.test(t.res.reply_rule) && /Never say you can't delete/.test(t.res.reply_rule), "no match: say so, offer find_clients, never 'can't delete'", t.res);
t = await arch(U, { name: "Pat Quinn" }); ok(t.res.ok && t.res.archived && q("SELECT archived_at FROM ag_clients WHERE id = ?", [pq])[0].archived_at, "no action = archive", t.res);
t = await arch(U, { name: "Morgan Member", action: "delete" }); ok(t.cards[0] && t.cards[0].client.id === mc, "owner reaches a teammate's client (card only)", t.res);
t = await arch(UM, { name: "Dana Lee", action: "delete" }); ok(!t.res.ok && /No client called/.test(t.res.error), "a member can't reach the owner's client", t.res);
// the card's tap: API delete with confirm
r = await req("/api/clients/" + dl + "/delete", { confirm: true }, O.cookie); ok(r.d && r.d.ok && r.d.deleted && q("SELECT COUNT(*) c FROM ag_clients WHERE id = ?", [dl])[0].c === 0, "the card's tap deletes Dana Lee", r.d);
r = await req("/api/clients/" + gs + "/delete", { confirm: true }, O.cookie); ok(r.status === 409 && /Follow Up Boss/.test(r.d.error), "API still refuses a FUB-linked client", r.d);
console.log("\n" + passes + " passed, " + fails + " failed"); console.log(fails ? fails + " FAILED" : "ALL PASSED"); process.exit(fails ? 1 : 0);
