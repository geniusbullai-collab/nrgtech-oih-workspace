// QA pre-fix reproduction (2026-11-24) against the FROZEN live build 2026-11-23T18:59:51Z on 127.0.0.1:8792 (scratch copy of nrg-agent-local:
// own sqlite + files dir, mocked feed/Graph/Anthropic, QA_REAL_SOLD=1 = Closed rows listed 30+ days ago and closed today/yesterday like the real feed).
import { execFileSync } from "child_process"; import path from "path"; import fs from "fs";
const APP = "http://127.0.0.1:8792", H = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname)), OUT = process.argv[2];
const sql = (q) => JSON.parse(execFileSync(process.execPath, [path.join(H, "scripts/local_db.mjs"), "sql", q], { encoding: "utf8" }).replace(/^RUN:/, "") || "[]");
const j = async (p, body, cookie, method) => { const r = await fetch(APP + p, { method: method || (body ? "POST" : "GET"), headers: Object.assign({ "content-type": "application/json", origin: APP }, cookie ? { cookie } : {}), body: body ? JSON.stringify(body) : undefined, redirect: "manual" }); let d = null; const t = await r.text(); try { d = JSON.parse(t); } catch (e) { d = { raw: t.slice(0, 300) }; } return { status: r.status, d, headers: r.headers }; };
const log = (...a) => console.log(...a);
const em = "journey-test@nrgtech.ca";
try { sql("DELETE FROM ag_sessions WHERE user_id IN (SELECT id FROM ag_users WHERE email = '" + em + "')"); } catch (e) {}
// sign in (local code)
let v = await j("/api/auth/start", { email: em }); // creates tables on first run
execFileSync(process.execPath, [path.join(H, "scripts/local_db.mjs"), "code", em, "112233"]);
v = await j("/api/auth/verify", { email: em, code: "112233" }); const C = (v.headers.get("set-cookie") || "").split(";")[0];
log("signin", v.status, JSON.stringify(v.d.access || v.d).slice(0, 160));
await j("/api/profile", { name: "QA Tester", brokerage: "QA Realty, Brokerage" }, C);
let r = await j("/api/setup/feed", { key: "mock-key", secret: "mock-secret" }, C); log("feed connect", r.status, JSON.stringify(r.d).slice(0, 160));
const tool = async (name, input) => (await j("/api/tools/run", { name, input }, C)).d;

log("\n===== B2: search_listings sold with/without days (mock Closed rows: listed 30-63 days ago, closed today or yesterday) =====");
for (const inp of [{ status: "sold" }, { status: "sold", days: 1 }, { status: "sold", days: 7 }, { status: "sold", days: 40 }, { status: "active", days: 1 }, { status: "pending", days: 1 }]) {
  const t = await tool("search_listings", Object.assign({ max_results: 20 }, inp)); const res = t.result || t;
  log(JSON.stringify(inp).padEnd(40), "found=" + res.found + " shown=" + res.shown, "area=" + res.area, "| sample:", (res.listings || []).slice(0, 3).map(l => l.mls + " listed " + l.listed + " dom " + l.dom).join("; "), res.error ? "ERROR " + res.error : "", "| keys:", Object.keys(res).join(","));
}

log("\n===== B1: cma_report for 251 Tofino Private twice, no area (the model's usual call) and with area=Orleans =====");
const cmaRuns = [];
for (const inp of [{ address: "251 Tofino Private, Ottawa, ON" }, { address: "251 Tofino Private, Ottawa, ON" }, { address: "251 Tofino Private, Ottawa, ON", area: "Orleans" }, { address: "251 Tofino Private, Kanata, ON" }, { address: "251 Tofino Private, Ottawa, ON", area: "Kanata" }, { address: "251 Tofino Private, Ottawa, ON", area: "Kanata" }, { address: "251 Tofino Private, Ottawa, ON", area: "Ottawa" }]) {
  const t = await tool("cma_report", inp); const res = t.result || t; cmaRuns.push(res);
  log(JSON.stringify(inp).padEnd(70), res.error ? "ERROR " + res.error : "doc " + res.document_id + " comps=" + res.comparables + " median=" + res.median_sold + " range=" + JSON.stringify(res.suggested_range) + " avg_dom=" + res.avg_dom);
  if (res.document_id) { const spec = sql("SELECT spec_json FROM ag_documents WHERE id = " + res.document_id)[0].spec_json; const s = JSON.parse(spec); const sec = s.sections.find(x => /Sold comparables/.test(x.heading)); log("   comps:", sec.blocks[0].rows.map(row => row[0] + " @" + row[1]).join(" | ")); log("   method note:", s.sections.find(x => /Method/.test(x.heading)).blocks[0].text.slice(0, 260)); }
}

log("\n===== B3: listings shown in chat, then a comparison document =====");
r = await j("/api/chat", { message: "Show me listings in Kanata" }, C);
const lc = (r.d.cards || []).find(c => c.type === "listings"); log("chat search card:", lc ? lc.title + " · " + lc.total + " · " + lc.listings.slice(0, 3).map(l => "$" + l.price + " " + l.address + " " + l.beds + "bd " + l.type + " MLS " + l.mls).join(" | ") : JSON.stringify(r.d).slice(0, 200));
const before = (await (await fetch(APP + "/__qa/anthropic")).json()).length;
const picks = lc ? lc.listings.slice(0, 3) : [];
r = await j("/api/chat", { message: "document: Kanata listing comparison for QA Buyer: compare " + picks.map(l => l.address).join(", ") }, C);
const dcard = (r.d.cards || []).find(c => c.type === "document"); log("doc card:", dcard ? JSON.stringify(dcard.doc).slice(0, 200) : JSON.stringify(r.d).slice(0, 300));
const calls = (await (await fetch(APP + "/__qa/anthropic")).json()).slice(before);
const w = calls.find(c => /full content of a professional document/.test(c.system));
if (w) { const ask = JSON.parse(w.first); log("writer input keys:", Object.keys(ask).join(","), "| brief:", JSON.stringify(ask.brief)); log("writer input contains any shown price?", picks.map(l => String(l.price) + ":" + (w.first.includes(String(l.price)) || w.first.includes(l.price.toLocaleString("en-CA")))).join(" "), "| contains MLS numbers?", picks.map(l => l.mls + ":" + w.first.includes(l.mls)).join(" ")); fs.writeFileSync(path.join(OUT, "b3_writer_input.json"), JSON.stringify(ask, null, 1)); }
else log("no writer call captured", calls.map(c => c.system.slice(0, 60)));
// same through the tool directly with a brief naming the addresses only (Narges's case: model passes addresses, no facts)
let t = await tool("create_document", { title: "Listing comparison", kind: "report", format: "pdf", brief: "Compare 108 Escarpment Crescent, 123 Meadowbreeze Drive and 364 Andalusian side by side: price, beds, baths, type, size, lot, taxes, parking.", client_name: "QA Buyer" });
const calls2 = (await (await fetch(APP + "/__qa/anthropic")).json()); const w2 = calls2.filter(c => /full content of a professional document/.test(c.system)).pop(); const ask2 = JSON.parse(w2.first);
log("create_document(addresses only) → writer input:", JSON.stringify({ brief: ask2.brief, listings: ask2.listings, facts: ask2.facts, keys: Object.keys(ask2) }));

log("\n===== B6: email the CMA (Outlook mock) =====");
{ const st = await j("/api/connect/microsoft", null, C); const state = /state=([a-f0-9]+)/.exec(st.headers.get("location") || ""); const cb = await j("/api/connect/microsoft/callback?code=mockcode&state=" + (state && state[1]), null, C); log("outlook mock connect", st.status, cb.status); }
const cmaId = cmaRuns.find(x => x.document_id).document_id; const cma = { id: cmaId, url: "/api/documents/" + cmaId + "/file" }; log("CMA doc:", JSON.stringify(cma));
// (a) the model writes the link into the body and passes no attach ids (what Narges's email looked like)
t = await tool("draft_message", { channel: "email", to: "qa-client@nrgtech.ca", subject: "Your CMA for 251 Tofino Private", body: "Hi QA,\n\nHere is the CMA: https://app.nrgtech.ca" + cma.url + "\n\nNarges" });
let d = t.result; log("(a) link-in-body draft result:", JSON.stringify(d).slice(0, 600));
// (b) the model passes attach_document_ids
t = await tool("draft_message", { channel: "email", to: "qa-client@nrgtech.ca", subject: "Your CMA for 251 Tofino Private", body: "Hi QA,\n\nThe CMA is attached.\n\nNarges", attach_document_ids: [cma.id] });
let d2 = t.result; log("(b) attach-ids draft result:", JSON.stringify(d2).slice(0, 600));
// (c) reply to an inbox email with the CMA attached
t = await tool("draft_message", { channel: "email", to: "priya.shah@example.com", subject: "Re: Can we see 18 Elm Street on Saturday?", body: "Hi Priya,\n\nThe CMA is attached.\n\nNarges", reply_to_mail_id: "AAMkLOCAL1", attach_document_ids: [cma.id] });
let d3 = t.result; log("(c) reply + attach draft result:", JSON.stringify(d3).slice(0, 600));
fs.writeFileSync(path.join(OUT, "b6_drafts.json"), JSON.stringify({ a_link_in_body: d, b_attach_ids: d2, c_reply_attach: d3 }, null, 1));
// tap Send on (a) and (c) exactly as the card does: api("/api/mail/send", { to, subject, body, reply_to, attach })
const card = (x) => (x && (x.card || (x.cards || [])[0])) || x || {};
for (const [lab, x] of [["a", d], ["c", d3]]) { const c = card(x); const s = await j("/api/mail/send", { to: c.to, subject: c.subject, body: c.body, reply_to: c.reply_to || "", attach: c.attach || [] }, C); log("send (" + lab + "):", s.status, JSON.stringify(s.d).slice(0, 200)); }
const sent = await (await fetch(APP + "/__local/sent")).json();
fs.writeFileSync(path.join(OUT, "b6_local_sent.json"), JSON.stringify(sent.map(x => { let b = null; try { b = JSON.parse(x.body); } catch (e) { b = x.body; } if (b && b.message && b.message.attachments) b.message.attachments = b.message.attachments.map(a => Object.assign({}, a, { contentBytes: "(" + (a.contentBytes || "").length + " b64 chars)" })); if (b && b.attachments) b.attachments = b.attachments.map(a => Object.assign({}, a, { contentBytes: "(" + (a.contentBytes || "").length + " b64 chars)" })); return { path: x.path, body: b }; }), null, 1));
sent.forEach((x, i) => { let b = {}; try { b = JSON.parse(x.body); } catch (e) {} const m = b.message || b; log("sent[" + i + "]", x.path, "| attachments:", JSON.stringify((m.attachments || []).map(a => a.name)), "| body has /api/documents link:", /\/api\/documents\/\d+\/file/.test(JSON.stringify(m)), "| comment/body:", JSON.stringify((b.comment || (m.body && m.body.content) || "")).slice(0, 160)); });
// the link in (a), opened by the client (no NRG Agent session)
const anon = await fetch(APP + cma.url, { redirect: "manual" }); log("client opens the emailed link without a session:", anon.status, (await anon.text()).slice(0, 120));
log("\n===== B4b: what the client does with an unknown card type is checked in the browser =====");
log("\n===== B5: /api/documents (signed in) vs signed out =====");
r = await j("/api/documents", null, C); log("signed-in list:", r.status, r.d.documents.map(x => x.id + " " + x.kind + " " + x.title + " client=" + x.client).join(" | "));
r = await j("/api/documents", null, ""); log("signed-out list:", r.status, JSON.stringify(r.d).slice(0, 120));
for (const p of ["/api/leads/documents", "/api/leads/documents/1/file"]) { r = await j(p, null, ""); log("bridge " + p + " (no key):", r.status, JSON.stringify(r.d).slice(0, 120)); r = await fetch(APP + p, { headers: { Authorization: "Bearer nrgl_00000000000000000000000000000000" } }); log("bridge " + p + " (fake key):", r.status, (await r.text()).slice(0, 120)); }
