// Market numbers + client archive eval (Narges's list 2026-11-29, items 1-3, 10, 18). Real chat-model calls on SYNTHETIC data only.
//
// How it works: nrg-agent-local (:8791) builds the chat request exactly as the Worker does (system prompt, tools, model, effort, thinking)
// and hands it to its mocked Anthropic, which keeps a copy (GET /__local/chatbody). This runner replays that exact request to the real API,
// runs whatever tool the model picks through /api/tools/run on the local mock feed / local DB (journey-test@nrgtech.ca, the only account
// that route allows), sends the tool result back, and grades the tool choice and the final text. Run it once with the LIVE build in
// src/worker.js (--label before) and once with the release (--label after). Nothing touches live D1, KV, Graph, FUB or any send path.
// Key: ANTHROPIC_API_KEY from the environment, else ~/.config/nrgtech/credentials.env; never printed or written. Spend stops at --budget (US$).
//
// Usage: node run_eval.mjs [--dry] [--label before|after] [--runs 1] [--budget 0.40] [--only C1,C6]
import fs from "fs"; import os from "os"; import path from "path"; import { execFileSync } from "child_process"; import { fileURLToPath } from "url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), SCRIPTS = path.join(HERE, "..", "..", "scripts");
const APP = "http://127.0.0.1:8791";
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const DRY = process.argv.includes("--dry"), LABEL = arg("--label", "run"), RUNS = +arg("--runs", "1"), BUDGET = +arg("--budget", "0.40");
const ONLY = arg("--only", "") ? arg("--only").split(",") : null;
const PRICE = { "claude-haiku-5-5": { in: 0.10, out: 0.50 }, "claude-sonnet-5-5": { in: 2.00, out: 10.00 } }; /* USD per million tokens (AG_PRICES in b0_agent_app.js) */
function readKey() {
  if (process.env.ANTHROPIC_API_KEY) return process.env.ANTHROPIC_API_KEY;
  try { for (const line of fs.readFileSync(path.join(os.homedir(), ".config", "nrgtech", "credentials.env"), "utf8").split("\n")) { const m = /^\s*ANTHROPIC_API_KEY\s*=\s*(.+?)\s*$/.exec(line); if (m) return m[1].replace(/^["']|["']$/g, ""); } } catch (e) { /* none */ }
  return null;
}
const KEY = DRY ? null : readKey();
if (!DRY && !KEY) { console.error("no ANTHROPIC_API_KEY; nothing was called"); process.exit(2); }
const cases = JSON.parse(fs.readFileSync(path.join(HERE, "cases.json"), "utf8")).cases.filter((c) => !ONLY || ONLY.includes(c.id));
const sql = (q, p) => JSON.parse(execFileSync(process.execPath, [path.join(SCRIPTS, "local_db.mjs"), "sql", q].concat(p ? [JSON.stringify(p)] : []), { encoding: "utf8" }).replace(/^RUN:/, ""));
execFileSync(process.execPath, [path.join(SCRIPTS, "local_db.mjs"), "code", "journey-test@nrgtech.ca", "246877"]);
const v = await fetch(APP + "/api/auth/verify", { method: "POST", headers: { "content-type": "application/json", origin: APP }, body: JSON.stringify({ email: "journey-test@nrgtech.ca", code: "246877" }) });
const C = (v.headers.get("set-cookie") || "").split(";")[0];
const j = async (p, body) => (await fetch(APP + p, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", origin: APP, cookie: C }, body: body ? JSON.stringify(body) : undefined })).json();
await j("/api/setup/feed", { key: "mock-key", secret: "mock-secret" });
const uid = sql("SELECT id FROM ag_users WHERE email = 'journey-test@nrgtech.ca'")[0].id;
sql("DELETE FROM ag_clients WHERE user_id = ? AND name = 'Jack Smith'", [uid]);
sql("INSERT INTO ag_clients (user_id, name, email, kind, stage, created_at, updated_at, source) VALUES (?, 'Jack Smith', 'jack.smith@example.com', 'buyer', 'active', '2026-11-01T00:00:00Z', '2026-11-01T00:00:00Z', 'app')", [uid]);
let spent = 0;
async function claude(body) {
  if (DRY) return { content: [{ type: "text", text: "(dry)" }], stop_reason: "end_turn", usage: { input_tokens: 0, output_tokens: 0 } };
  if (spent >= BUDGET) throw new Error("budget reached");
  const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-api-key": KEY, "anthropic-version": "2023-06-01" }, body: JSON.stringify(body) });
  const d = await r.json(); if (!r.ok) throw new Error("API " + r.status + ": " + JSON.stringify(d).slice(0, 300));
  const p = PRICE[body.model] || PRICE["claude-sonnet-5-5"], u = d.usage || {};
  spent += ((u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0)) * p.in / 1e6 + (u.output_tokens || 0) * p.out / 1e6;
  return d;
}
const results = [];
for (const c of cases) for (let run = 0; run < RUNS; run++) {
  sql("UPDATE ag_clients SET archived_at = NULL WHERE user_id = ? AND name = 'Jack Smith'", [uid]);
  sql("DELETE FROM ag_messages WHERE user_id = ?", [uid]); /* every case starts a fresh conversation */
  await j("/api/chat", { message: c.message }); /* the Worker builds the request; the mock answers it */
  const body = await j("/__local/chatbody");
  if (!body || !body.messages) { results.push({ id: c.id, run, error: "no captured request" }); continue; }
  const tools = []; let text = "", rounds = 0, msgs = body.messages.slice(), err = null;
  try {
    for (; rounds < 4; rounds++) {
      const d = await claude(Object.assign({}, body, { messages: msgs }));
      const uses = (d.content || []).filter((b) => b.type === "tool_use");
      text = (d.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n") || text;
      if (d.stop_reason !== "tool_use" || !uses.length) break;
      const out = [];
      for (const u of uses) { const r = await j("/api/tools/run", { name: u.name, input: u.input || {} }); tools.push({ name: u.name, input: u.input }); out.push({ type: "tool_result", tool_use_id: u.id, content: JSON.stringify(r.result || r).slice(0, 60000) }); }
      msgs = msgs.concat([{ role: "assistant", content: d.content }, { role: "user", content: out }]);
    }
  } catch (e) { err = String(e.message || e); }
  const g = c.expect, fails = [];
  const names = tools.map((t) => t.name);
  if (g.tool_any && !g.tool_any.some((n) => names.includes(n))) fails.push("tool: wanted one of " + g.tool_any.join("/") + ", got " + (names.join(",") || "none"));
  if (g.tool_none && g.tool_none.some((n) => names.includes(n))) fails.push("tool: should not call " + g.tool_none.filter((n) => names.includes(n)).join(","));
  if (g.input) for (const k of Object.keys(g.input)) { const t = tools.find((x) => x.name === g.input[k].tool); const val = t ? String((t.input || {})[k] === undefined ? "" : t.input[k]) : null; if (val === null || !new RegExp(g.input[k].re, "i").test(val)) fails.push("input " + k + "=" + val + " !~ " + g.input[k].re); }
  for (const re of g.text_must || []) if (!new RegExp(re, "i").test(text)) fails.push("text lacks /" + re + "/");
  for (const re of g.text_mustnot || []) if (new RegExp(re, "i").test(text)) fails.push("text has /" + re + "/");
  if (g.client_archived !== undefined) { const a = sql("SELECT archived_at FROM ag_clients WHERE user_id = ? AND name = 'Jack Smith'", [uid])[0]; if (!!(a && a.archived_at) !== g.client_archived) fails.push("Jack Smith archived=" + !!(a && a.archived_at)); }
  if (g.client_exists !== undefined) { const n = sql("SELECT COUNT(*) c FROM ag_clients WHERE user_id = ? AND name = 'Jack Smith'", [uid])[0].c; if (!!n !== g.client_exists) fails.push("Jack Smith exists=" + !!n); }
  if (err) fails.push("error: " + err);
  results.push({ id: c.id, run, model: body.model, tools: tools.map((t) => t.name + " " + JSON.stringify(t.input)), text, pass: !fails.length && !DRY, fails });
  console.log((fails.length ? "FAIL " : "PASS ") + c.id + " [" + body.model + "] tools: " + (tools.map((t) => t.name).join(", ") || "none") + "\n     text: " + text.replace(/\s+/g, " ").slice(0, 300) + (fails.length ? "\n     -> " + fails.join("; ") : ""));
}
sql("DELETE FROM ag_clients WHERE user_id = ? AND name = 'Jack Smith'", [uid]); sql("DELETE FROM ag_messages WHERE user_id = ?", [uid]);
const pass = results.filter((r) => r.pass).length;
console.log("\n" + LABEL + ": " + pass + "/" + results.length + " passed · spend US$" + spent.toFixed(4));
fs.writeFileSync(path.join(HERE, "results-" + LABEL + ".json"), JSON.stringify({ label: LABEL, at: new Date().toISOString(), spend_usd: +spent.toFixed(4), pass: pass, total: results.length, results }, null, 1));
