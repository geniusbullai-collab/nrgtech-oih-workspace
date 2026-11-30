// QA on the isolated chat-1 build (:8797, local mocks only): B6 auto-attach scope, B5 bridge auth/scoping/rate limit, B4b/B2 card text.
import { execFileSync } from "child_process"; import path from "path"; import fs from "fs";
const APP = "http://127.0.0.1:8797", H = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname)), OUT = process.argv[2];
const sql = (q) => { const s = execFileSync(process.execPath, [path.join(H, "scripts/local_db.mjs"), "sql", q], { encoding: "utf8" }); return s.startsWith("RUN:") ? JSON.parse(s.slice(4)) : JSON.parse(s || "[]"); };
const j = async (p, body, cookie, extra) => { const r = await fetch(APP + p, Object.assign({ method: body ? "POST" : "GET", headers: Object.assign({ "content-type": "application/json", origin: APP }, cookie ? { cookie } : {}), body: body ? JSON.stringify(body) : undefined, redirect: "manual" }, extra || {})); const t = await r.text(); let d; try { d = JSON.parse(t); } catch (e) { d = { raw: t.slice(0, 160), bytes: t.length }; } return { status: r.status, d, headers: r.headers }; };
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(H, "scripts/local_db.mjs"), "code", em, code]); const v = await j("/api/auth/verify", { email: em, code }); return (v.headers.get("set-cookie") || "").split(";")[0]; };
const log = (...a) => console.log(...a);
const A = await signin("journey-test@nrgtech.ca", "123123");
log("\n== B6 auto-attach scope: a CMA for 18 Elm Street exists; a buyer emails asking to see 18 Elm; agent taps Reply ==");
let r = await j("/api/chat", { message: "cma for 18 Elm Street in Kanata" }, A);
const cmaCard = (r.d.cards || []).find(c => c.type === "document"); log("CMA card:", cmaCard ? cmaCard.doc.id + " " + cmaCard.doc.title : JSON.stringify(r.d).slice(0, 200));
r = await j("/api/chat", { message: "What's on my plate today?" }, A); /* a later, unrelated turn */
r = await j("/api/chat", { message: 'I tapped Reply on the inbox email with id AAMkLOCAL1 from Priya Shah <priya.shah@example.com>, subject "Can we see 18 Elm Street on Saturday?"' }, A);
const dr = (r.d.cards || []).find(c => c.type === "draft"); log("reply draft card:", JSON.stringify(dr));
log("\n== B2 card titles ==");
r = await j("/api/chat", { message: "Show me listings in Kanata" }, A); log("listings card title:", ((r.d.cards || []).find(c => c.type === "listings") || {}).title);
log("\n== B5 bridge ==");
let k = await j("/api/setup/website", { label: "qa-site" }, A); const KEY = k.d.key; log("website key made:", k.status, KEY ? "nrgl_…(" + KEY.length + " chars)" : JSON.stringify(k.d));
const B = async (p, key, method) => { const res = await fetch(APP + p, { method: method || "GET", headers: key ? { Authorization: "Bearer " + key } : {} }); const t = await res.text(); let d; try { d = JSON.parse(t); } catch (e) { d = { bytes: t.length, head: t.slice(0, 5) }; } return { status: res.status, d, ct: res.headers.get("content-type"), cc: res.headers.get("cache-control") }; };
let b = await B("/api/leads/documents?address=" + encodeURIComponent("18 Elm St, Kanata ON"), KEY); log("list by address (18 Elm St):", b.status, JSON.stringify(b.d).slice(0, 400));
b = await B("/api/leads/documents?address=" + encodeURIComponent("251 TOFINO PVT"), KEY); log("list by address (251 TOFINO PVT):", b.status, (b.d.documents || []).map(x => x.id + " " + x.address).join(" | "), b.d.error || "");
b = await B("/api/leads/documents?email=JOURNEY-TEST@nrgtech.ca", "  " + KEY.toUpperCase() + " "); log("list by staff email (uppercased key with spaces):", b.status, (b.d.documents || []).length, "docs", b.d.error || "");
b = await B("/api/leads/documents", KEY); log("list with no filter:", b.status, JSON.stringify(b.d));
b = await B("/api/leads/documents", KEY, "POST"); log("POST list:", b.status, JSON.stringify(b.d));
const someId = cmaCard ? cmaCard.doc.id : 1;
b = await B("/api/leads/documents/" + someId + "/file", KEY); log("own file:", b.status, b.ct, b.cc, JSON.stringify(b.d));
b = await B("/api/leads/documents/" + someId + "/file", null); log("own file, no key:", b.status, JSON.stringify(b.d));
// tenant B
const emB = "qa-tenant-b@nrgtech.ca";
try { sql("INSERT INTO nrg_customers (created_at, updated_at, email, name, segment, billing, package_id, service_ids, stripe_session_id, status, agent_tier) VALUES ('2026-11-10T00:00:00Z','2026-11-10T00:00:00Z','" + emB + "','QA Tenant B','solo','monthly',NULL,'','cs_test_local_qa_b','active','solo-pro')"); } catch (e) {}
await j("/api/auth/start", { email: emB });
const Bc = await signin(emB, "456456"); log("tenant B signed in:", !!Bc);
r = await j("/api/chat", { message: "document: Tenant B private notes for QA Other Client: confidential pricing notes for 18 Elm Street" }, Bc);
const bDoc = (r.d.cards || []).find(c => c.type === "document"); log("tenant B doc:", bDoc ? bDoc.doc.id + " " + bDoc.doc.title : JSON.stringify(r.d).slice(0, 200));
const tenants = sql("SELECT u.email, u.tenant_id FROM ag_users u WHERE u.email IN ('journey-test@nrgtech.ca','" + emB + "')"); log("tenants:", JSON.stringify(tenants));
if (bDoc) { b = await B("/api/leads/documents/" + bDoc.doc.id + "/file", KEY); log("tenant A key → tenant B file:", b.status, JSON.stringify(b.d)); }
b = await B("/api/leads/documents?address=" + encodeURIComponent("18 Elm Street"), KEY); log("tenant A key list 18 Elm (must not include B's doc " + (bDoc && bDoc.doc.id) + "):", (b.d.documents || []).map(x => x.id + " " + x.title).join(" | "));
b = await B("/api/leads/documents?email=" + encodeURIComponent(emB), KEY); log("tenant A key, tenant B staff email:", b.status, (b.d.documents || []).map(x => x.id).join(","));
log("\n== B5 rate limit (60 list calls / 10 min) ==");
let first429 = null, codes = {};
for (let i = 1; i <= 66; i++) { const x = await fetch(APP + "/api/leads/documents?email=journey-test@nrgtech.ca", { headers: { Authorization: "Bearer " + KEY } }); codes[x.status] = (codes[x.status] || 0) + 1; if (x.status === 429 && !first429) first429 = { call: i, retry: x.headers.get("retry-after") }; }
log("statuses:", JSON.stringify(codes), "first 429:", JSON.stringify(first429));
const f = await B("/api/leads/documents/" + someId + "/file", KEY); log("file call after list limit:", f.status);
log("docs_bridge events:", JSON.stringify(sql("SELECT COUNT(*) AS n FROM ag_events WHERE type = 'docs_bridge'")), JSON.stringify(sql("SELECT detail FROM ag_events WHERE type = 'docs_bridge' ORDER BY id DESC LIMIT 3")));
