// Accuracy harness (2026-11-24, Narges's feedback B1-B6): needs nrg-agent-local on :8791 (mocked feed with the ai-model eval fixture,
// mocked Anthropic, Graph and geocoding). Nothing leaves the machine. Run: node scripts/test_accuracy_local.mjs
import { execFileSync } from "child_process"; import path from "path"; import fs from "fs"; import os from "os"; import crypto from "crypto";
const APP = "http://127.0.0.1:8791", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 700)))); if (!c) fails++; };
const sql = (q, params) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q].concat(params ? [JSON.stringify(params)] : []), { encoding: "utf8" }).replace(/^RUN:/, ""));
const j = async (p, body, cookie, method, headers) => { const r = await fetch(APP + p, { method: method || (body ? "POST" : "GET"), headers: Object.assign({ "content-type": "application/json", origin: APP }, cookie ? { cookie } : {}, headers || {}), body: body ? JSON.stringify(body) : undefined, redirect: "manual" }); let d = null; try { d = await r.clone().json(); } catch (e) { d = null; } return { status: r.status, d, headers: r.headers, text: d ? null : await r.text() }; };
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await j("/api/auth/verify", { email: em, code }); return { cookie: (r.headers.get("set-cookie") || "").split(";")[0], d: r.d }; };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "nrg-acc-"));
const pdfText = async (url, cookie, name, headers) => { const r = await fetch(APP + url, { headers: Object.assign({}, cookie ? { cookie } : {}, headers || {}) }); const buf = Buffer.from(await r.arrayBuffer()); const f = path.join(TMP, name); fs.writeFileSync(f, buf); let v = null; try { v = JSON.parse(execFileSync("python3", [path.join(S, "validate_doc.py"), f], { encoding: "utf8" })); } catch (e) { v = { ok: false, error: String(e.stdout || e.message).slice(0, 300) }; } return { status: r.status, head: buf.slice(0, 5).toString(), type: r.headers.get("content-type"), disp: r.headers.get("content-disposition"), v }; };
const cardOf = (r, type) => r.d && r.d.ok && (r.d.cards || []).filter((c) => c.type === type)[0];

// --- a pro account with the mock feed; journey-test@nrgtech.ca for /api/tools/run (the route is limited to that account)
const em = "accuracy.owner@example.com", JT = "journey-test@nrgtech.ca";
for (const e of [em, JT]) {
  sql("DELETE FROM ag_sessions WHERE user_id IN (SELECT id FROM ag_users WHERE email = ?)", [e]);
  sql("DELETE FROM ag_messages WHERE user_id IN (SELECT id FROM ag_users WHERE email = ?)", [e]);
  sql("DELETE FROM ag_documents WHERE user_id IN (SELECT id FROM ag_users WHERE email = ?)", [e]);
  sql("DELETE FROM ag_connections WHERE tenant_id IN (SELECT tenant_id FROM ag_users WHERE email = ?)", [e]);
}
sql("DELETE FROM ag_tenants WHERE owner_user_id IN (SELECT id FROM ag_users WHERE email = ?)", [em]); sql("DELETE FROM ag_users WHERE email = ?", [em]);
sql("DELETE FROM nrg_agent_waitlist WHERE email = ?", [em]); sql("DELETE FROM nrg_customers WHERE email = ?", [em]);
sql("DELETE FROM ag_events WHERE type = 'docs_bridge'");
sql("INSERT INTO nrg_customers (created_at, updated_at, email, name, segment, billing, package_id, service_ids, stripe_session_id, status, agent_tier) VALUES ('2026-11-24T00:00:00Z','2026-11-24T00:00:00Z',?,'Jordan Test','solo','monthly',NULL,'','cs_test_local_acc','active','solo-pro')", [em]);
sql("INSERT INTO nrg_agent_waitlist (created_at, updated_at, email, name, segment, status, consent_text, consent_at) VALUES ('2026-11-24T00:00:00Z','2026-11-24T00:00:00Z',?,'Jordan Test','solo','converted','c','2026-11-24T00:00:00Z')", [em]);
let s = await signin(em, "246800"); const C = s.cookie;
sql("UPDATE ag_users SET brokerage_address = ? WHERE email = ?", ["1 Harness Way, Ottawa, ON K1A 0A1", em]); /* 2026-11-30: CASL needs a mailing address before a new email goes out */
ok(s.d.ok && s.d.access.mls !== false, "pro owner signs in", s.d);
await j("/api/profile", { name: "Jordan Test", brokerage: "Maple Lane Realty, Brokerage" }, C);
let r = await j("/api/setup/feed", { key: "mock-key", secret: "mock-secret" }, C); ok(r.d && r.d.ok, "mock feed connected", r.d);
const uid = sql("SELECT id, tenant_id FROM ag_users WHERE email = ?", [em])[0];

// ===== B1: deterministic CMA =====
const cma1 = await j("/api/documents/cma", { address: "251 Tofino Private, Ottawa, ON" }, C);
const cma2 = await j("/api/documents/cma", { address: "251 Tofino Private, Ottawa, ON", area: "Orleans" }, C); /* Narges's first run: the model guessed Orleans */
const cma3 = await j("/api/documents/cma", { address: "251 TOFINO Pvt", area: "Ottawa," }, C); /* QA: "Ottawa," used to become the whole region */
const sel1 = cma1.d && cma1.d.selection, comps1 = cma1.d && cma1.d.comps_used;
ok(cma1.d && cma1.d.ok && sel1 && sel1.subject_found === true && sel1.district === "Kanata - Bridlewood", "B1 subject located in the feed: district Kanata - Bridlewood", cma1.d);
ok(cma1.d && cma2.d && cma3.d && JSON.stringify(cma1.d.stats) === JSON.stringify(cma2.d.stats) && JSON.stringify(cma2.d.stats) === JSON.stringify(cma3.d.stats) && JSON.stringify(comps1) === JSON.stringify(cma2.d.comps_used) && JSON.stringify(comps1) === JSON.stringify(cma3.d.comps_used), "B1 three runs (no area / area Orleans / 'Ottawa,' + Pvt spelling) give identical comps and stats", { a: cma1.d && cma1.d.stats, b: cma2.d && cma2.d.stats, c: cma3.d && cma3.d.stats });
ok(comps1 && !comps1.some((c) => /Trim Road|Tenth Line|Portobello/.test(c)), "B1 no Orleans comps", comps1);
ok(comps1 && /^239 Tofino Private .*same street/.test(comps1[0]) && comps1.filter((c) => /same street/.test(c)).length === 3, "B1 same-street sales first (3, incl. the older one)", comps1);
ok(comps1 && !comps1.some((c) => /^247 Tofino|Steeple Chase|^251 Tofino/.test(c)), "B1 lease, detached and the subject itself excluded", comps1);
ok(sel1 && sel1.reach_label === "within 2 km" && sel1.months === 6 && sel1.same_street === 3, "B1 selection reach/months/same_street as ai-model's reference", sel1);
ok(cma1.d && cma1.d.stats.n === 9 && cma1.d.comps === 10, "B1 10 comps shown, 9 in the stats (the 250-day-old same-street sale is out of the window)", cma1.d && { n: cma1.d.stats.n, shown: cma1.d.comps });
{ /* ai-model's reference rules on the very rows the local feed serves (the fixture + the old demo actives), Kanata as the area test */
  const ref = await import(path.join(S, "..", "evals", "accuracy-2026-11-23", "cma_rank_reference.mjs")), fx = await import(path.join(S, "..", "evals", "accuracy-2026-11-23", "mock_feed_fixture.mjs"));
  const all = fx.buildFixture().ALL, subj = ref.agCmaLocate(all, "251 Tofino Private, Ottawa, ON");
  const pick = ref.agCmaPick(subj, all, { areaTest: (p) => /^90\d{2}\b/.test(String((p.mls || {}).area || "")) });
  const want = pick.comps.map((c) => c.p.address.full), ours = (comps1 || []).map((c) => c.replace(/ \(.*$/, ""));
  ok(want.join("|") === ours.join("|") && pick.reach_label === sel1.reach_label && pick.stats_comps.length === cma1.d.stats.n, "B1 comps equal ai-model's reference implementation on the same rows, in order", { want, ours }); }
{ const t = await pdfText(cma1.d.doc.url, C, "cma1.pdf"); ok(t.v.ok && /Kanata - Bridlewood/.test(t.v.text) && /within 2 km/.test(t.v.text) && /same street/.test(t.v.text) && !/Orleans/.test(t.v.text) && /sales on the same street in the last 24 months are always listed/.test(t.v.text), "B1 PDF names the district, the reach and the same-street rule; no Orleans", (t.v.text || "").slice(0, 300)); }
r = await j("/api/documents/cma", { address: "77 Geo Test Road" }, C);
ok(r.d && r.d.ok && r.d.selection.subject_found === false && /Bridlewood|Kanata/.test(r.d.selection.district || ""), "B1 home not in the feed: located on the map, comps around it", r.d && r.d.selection);
{ const geo = r.d; ok(geo && geo.comps_used && !geo.comps_used.some((c) => /211 Main Street/.test(c)), "QA4 home of unknown type: no vacant land among the comps", geo && geo.comps_used);
  const land = (await j("/api/documents/cma", { address: "77 Geo Test Road", type: "land" }, C)).d;
  ok(land && land.ok && land.comps_used.some((c) => /211 Main Street/.test(c)), "QA4 land is compared only when the type asked is land", land); }
r = await j("/api/documents/cma", { address: "9 Nowhere Lane, Ottawa," }, C);
ok(r.status === 400 && /couldn't find 9 Nowhere Lane/.test(r.d.error) && /neighbourhood/.test(r.d.error), "B1 unknown address and no usable area: asks for the neighbourhood (never the whole region)", r.d);
r = await j("/api/chat", { message: "cma for 251 Tofino Private in Orleans" }, C);
const cmaCard = cardOf(r, "document");
ok(cmaCard && cmaCard.doc.kind === "cma" && cmaCard.stats.n === 9, "B1 chat → cma_report card (Orleans hint ignored)", r.d);

// ===== B2: sold / pending / new counts with a window =====
s = await signin(JT, "246811"); const JC = s.cookie;
r = await j("/api/setup/feed", { key: "mock-key", secret: "mock-secret" }, JC);
const run = async (input) => (await j("/api/tools/run", { name: "search_listings", input }, JC)).d;
let sold = await run({ status: "sold", days: 1 }), pend = await run({ status: "pending", days: 1 }), act = await run({ status: "active", days: 1 }), sold7 = await run({ status: "sold", days: 7 });
ok(sold && sold.ok && sold.result.count >= 2 && sold.result.status === "sold" && sold.result.window.label === "last 24 h" && /reported/.test(sold.result.window.basis) && sold.result.listings.every((l) => l.sold_price), "B2 sold in the last 24 h counts sales on old listings (by the sale date)", sold);
ok(sold && sold.result.listings.some((l) => l.address === "31 Elm Grove") && !sold.result.listings.some((l) => l.address === "400 Trim Road"), "B2 sold window uses the sale-reported date, not the listing date or the closing date", sold && sold.result.listings.map((l) => l.address));
ok(pend && pend.result.count >= 1 && pend.result.status === "pending" && pend.result.listings.some((l) => l.address === "9 Cedar Court") && pend.result.listings.every((l) => /9 Cedar Court|44 Oak Path|6 New Street/.test(l.address)), "B2 pending = Pending + ActiveUnderContract only (never actives)", pend); /* 44 Oak Path changed 'one day ago' at 15:00 UTC: inside the 24 h window only before 15:00 UTC */
ok(pend && /conditional sales/.test(pend.result.reply_rule) && /last change/.test(pend.result.reply_rule) && /agreed price isn't public/.test(pend.result.reply_rule) && pend.result.listings.every((l) => l.sold_price == null), "B2 pending reply (2026-12-01: conditional sales are in the feed): count with the last-change note, list price only", pend && pend.result.reply_rule);
{ const pend7 = (await run({ status: "pending", days: 7 })).result; ok(pend7.count === 3 && pend7.listings.every((l) => /9 Cedar Court|44 Oak Path|6 New Street/.test(l.address)), "B2 pending over 7 days = the three fixture conditional sales (Pending + ActiveUnderContract, escape included; the leased conditional stays out)", pend7); }
ok(act && act.result.count > 0 && act.result.listings.every((l) => !l.sold_price), "B2 new listings stay actives", act);
ok(sold7 && sold7.result.count > sold.result.count, "B2 7-day sold count is larger", { d1: sold.result.count, d7: sold7.result.count });
ok(/'2 sales in Ottawa \(OREB\) in the last 24 h'|Say '\d+ sales/.test(sold.result.reply_rule), "B2 reply rule = ai-model's (count + scope + window)", sold.result.reply_rule);
let zero = await run({ status: "sold", days: 1, area: "Barrhaven" });
ok(zero && zero.result.count === 0 && zero.result.wider && zero.result.wider.label === "last 7 days" && /Never say there were no sales/.test(zero.result.reply_rule) && /no 'not posted yet'/.test(zero.result.reply_rule), "B2 zero result: wider 7-day count + never 'no sales' / never a guessed reason", zero);
r = await j("/api/chat", { message: "sold today" }, C);
let lc = cardOf(r, "listings");
ok(lc && lc.title === "Sold · last 24 h · Ottawa (OREB)" && lc.total >= 2, "B2 sold card title names the window", lc && { title: lc.title, total: lc.total });
ok(lc && lc.listings.every((l) => !l.sold_price || (l.price === l.sold_price && l.list_price)), "QA2 sold card rows show the sold price (list price kept as list_price)", lc && lc.listings.map((l) => [l.price, l.sold_price, l.list_price]));
ok(sold && !sold.result.listings.some((l) => l.address === "5 Lease Lane") && !sold7.result.listings.some((l) => l.address === "5 Lease Lane"), "QA3 a Closed/Leased row priced like a sale is not counted as a sale", sold && sold.result.listings.map((l) => l.address));
r = await j("/api/chat", { message: "pending today in Barrhaven" }, C);
ok(r.d && r.d.ok && cardOf(r, "listings") && cardOf(r, "listings").total === 0, "QA1 (2026-12-01) an empty pending search shows its 0 card like any other status", r.d && r.d.cards);
r = await j("/api/chat", { message: "pending today in Kanata" }, C); lc = cardOf(r, "listings");
ok(lc && lc.title === "Sold conditional · last 24 h · Kanata", "B2 pending card title", lc && lc.title);

// ===== B3: document facts from the feed and from the conversation =====
r = await j("/api/chat", { message: "document: Comparison for Priya Shah: compare 18 Juniper Ridge, 42 Fernbrook Way and 7 Larkspur Private" }, C);
let w = await (await fetch(APP + "/__local/writer")).json();
const byAddr = (a) => (w.facts && w.facts.listings || []).filter((l) => l.address === a)[0] || {};
ok(w.facts && w.facts.listings.length === 3 && byAddr("18 Juniper Ridge").price === 724900 && byAddr("42 Fernbrook Way").type === "Att/Row/Townhouse" && byAddr("7 Larkspur Private").beds === 2 && byAddr("18 Juniper Ridge").mls === "X9900101", "B3 writer input has facts.listings for the three homes (looked up in the feed)", w.facts);
let dc = cardOf(r, "document");
let t = dc && await pdfText(dc.doc.url, C, "compare.pdf");
ok(t && t.v.ok && /\$724,900/.test(t.v.text) && /\$649,000/.test(t.v.text) && /\$529,900/.test(t.v.text) && /X9900102/.test(t.v.text) && !/\[confirm\]/.test(t.v.text.split("Bathrooms")[0]), "B3 PDF carries prices, MLS® numbers, beds; no [confirm] in price/beds/MLS rows", t && (t.v.text || "").slice(0, 500));
r = await j("/api/chat", { message: "listings in Kanata" }, C);
const shown = (cardOf(r, "listings") || { listings: [] }).listings;
r = await j("/api/chat", { message: "document: Kanata shortlist for Priya Shah: compare these homes" }, C);
w = await (await fetch(APP + "/__local/writer")).json();
ok(shown.length > 0 && w.facts && w.facts.listings.length === Math.min(12, shown.length) && w.facts.listings[0].mls === shown[0].mls && w.facts.listings[0].price === shown[0].price, "B3 a later turn ('compare these') gets the listings from the previous card", { shown: shown.length, facts: w.facts && w.facts.listings.length });
r = await j("/api/chat", { message: "document: Note for Priya Shah: about 999 Imaginary Crescent" }, C);
w = await (await fetch(APP + "/__local/writer")).json();
ok(!w.facts || !w.facts.listings.length, "B3 an address that isn't in the feed adds no facts (nothing invented)", w.facts);
r = await j("/api/documents/create", { title: "Named", brief: "about these", addresses: ["999 Imaginary Crescent"], mls_numbers: ["X9900103"] }, C);
w = await (await fetch(APP + "/__local/writer")).json();
ok(w.facts && w.facts.unresolved[0] === "999 Imaginary Crescent" && w.facts.listings[0].mls === "X9900103", "B3 named-but-unknown home goes to facts.unresolved; MLS® number lookup works", w.facts);

// ===== street matching (QA): units, Pv/Private, directional suffixes =====
{ const src = fs.readFileSync(path.join(S, "..", "src", "b0_agent_app.js"), "utf8"), pick = (n) => { const a = src.indexOf(n); return src.slice(a, src.indexOf("\n}\n", a) + 3); }, line = (n) => src.split("\n").find((l) => l.startsWith(n));
  const f = new Function([line("const AG_STREET_SUFFIX"), line("const AG_STREET_DIRS"), pick("function agStreetKey(text)"), line("function agSameStreet"), line("function agSameAddress")].join("\n") + "\nreturn { agStreetKey, agSameStreet, agSameAddress };")();
  const k = f.agStreetKey, same = (a, b) => f.agSameAddress(k(a), k(b));
  ok(k("Unit 5, 251 Tofino Private").num === "251" && k("Unit 5, 251 Tofino Private").name === "tofino", "street: 'Unit 5, 251 Tofino Private' = 251 Tofino", k("Unit 5, 251 Tofino Private"));
  ok(k("5-251 Tofino Private").num === "251" && same("5-251 Tofino Private", "251 Tofino Pvt"), "street: '5-251 Tofino Private' = 251 Tofino Pvt", k("5-251 Tofino Private"));
  ok(same("251 Tofino Pv", "251 TOFINO PRIVATE, Ottawa, ON"), "street: Pv = Private");
  const sd = new Function([line("function agFeedTime"), pick("function agSaleDate(p)")].join("\n") + "\nreturn agSaleDate;")();
  const now = Date.now(), iso = (ms) => new Date(ms).toISOString();
  ok(sd({ sales: { contractDate: "2026-11-02T00:00:00Z", closeDate: iso(now + 60 * 86400000) }, modified: iso(now - 3600000) }) === Date.parse(iso(now - 3600000)), "sale date (live probe): the feed's contractDate (listing contract) is ignored; a firm sale is dated by its last change while closing is ahead");
  ok(same("16 Haywood Crescent N", "16 Haywood Cres N") && !same("16 Haywood Crescent N", "16 Haywood Crescent S") && same("16 Haywood Crescent N", "16 Haywood Crescent"), "street: directional suffix N kept (N != S, missing = unknown)"); }
r = await j("/api/documents/cma", { address: "Unit 5, 251 Tofino Private" }, C);
ok(r.d && r.d.ok && JSON.stringify(r.d.comps_used) === JSON.stringify(comps1) && r.d.selection.subject_found, "B1 'Unit 5, 251 Tofino Private' finds the same home and the same comps", r.d && r.d.selection);
// ===== B4b/B4a: turn context + action log; a failure is one plain sentence =====
{ const hist = sql("SELECT cards_json FROM ag_messages WHERE user_id = ? AND cards_json LIKE '%\"type\":\"document\"%' ORDER BY id DESC LIMIT 1", [uid.id]); ok(hist.length === 1, "documents are stored as cards for the next turn"); }

// ===== B6: attachments, never app links =====
{ const st = await j("/api/connect/microsoft", null, C); const state = /state=([a-f0-9]+)/.exec(st.headers.get("location") || ""); await j("/api/connect/microsoft/callback?code=mockcode&state=" + state[1], null, C); }
const cmaId = cma1.d.doc.id;
r = await j("/api/chat", { message: "email the link to document " + cmaId + " to client@example.com" }, C);
let dr = cardOf(r, "draft");
ok(dr && dr.attach.length === 1 && dr.attach[0].doc === cmaId && !/api\/documents/.test(dr.body) && /Here is your CMA/.test(dr.body), "B6 a pasted /api/documents link becomes an attachment and leaves the body", dr);
r = await j("/api/mail/send", { to: dr.to, subject: dr.subject, body: dr.body, attach: dr.attach }, C);
{ const sent = await (await fetch(APP + "/__local/sent")).json(); const last = sent.filter((x) => /sendMail/.test(x.path)).pop(); const msg = JSON.parse(last.body).message; const a = msg.attachments && msg.attachments[0];
  ok(r.d.ok && a && /CMA-251-Tofino-Private/.test(a.name) && a.contentType === "application/pdf" && Buffer.from(a.contentBytes, "base64").slice(0, 5).toString() === "%PDF-" && !/api\/documents/.test(msg.body.content), "B6 Outlook (mock) got the PDF as a file and no app link", a && { name: a.name, type: a.contentType }); }
r = await j("/api/chat", { message: "draft an email to buyer.agent@example.com about 251 Tofino Private" }, C);
dr = cardOf(r, "draft");
ok(dr && dr.attach.length === 0, "B6 (QA) a reply about the same address with no ask attaches nothing (no guessing from history)", dr);
{ const tr = (await j("/api/tools/run", { name: "draft_message", input: { channel: "email", to: "x@example.com", subject: "Re: Offer on 251 Tofino Pvt", body: "Thanks, we will review the offer tonight." } }, JC)).d.result;
  ok(tr && tr.ok && (tr.attached || []).length === 0 && /nothing attached; pass attach_document_ids/.test(tr.note || ""), "B6 draft result says nothing was attached and how to attach", tr); }
r = await j("/api/mail/send", { to: "client@example.com", subject: "Your CMA", body: "Open it here: https://app.nrgtech.ca/api/documents/" + cmaId + "/file?dl=1 thanks" }, C);
{ const sent = await (await fetch(APP + "/__local/sent")).json(); const last = sent.filter((x) => /sendMail/.test(x.path)).pop(); const msg = JSON.parse(last.body).message;
  ok(r.d.ok && msg.attachments && msg.attachments.length === 1 && !/api\/documents/.test(msg.body.content), "B6 /api/mail/send (bypassing draft_message) still turns the app link into the file" /* 2026-11-30: the CASL footer now carries an app.nrgtech.ca unsubscribe link, so only a document link is a failure */, { att: msg.attachments && msg.attachments.length }); }
sql("UPDATE ag_documents SET size = ? WHERE id = ?", [4 * 1024 * 1024, cmaId]);
r = await j("/api/chat", { message: "email the link to document " + cmaId + " to client@example.com" }, C);
dr = cardOf(r, "draft");
ok(dr && dr.attach.length === 0 && /too large to attach/.test(dr.body) && !/api\/documents/.test(dr.body), "B6 a file over 3 MB: visible note, no app link", dr && dr.body);
sql("UPDATE ag_documents SET size = length(spec_json) WHERE id = ?", [cmaId]);

// ===== B5: the website bridge (lead key) =====
const key = "nrgl_" + crypto.randomBytes(16).toString("hex");
sql("INSERT INTO ag_connections (tenant_id, user_id, kind, status, account, scopes, meta_json, connected_at, created_at, updated_at) VALUES (?, NULL, 'website', 'connected', 'local-site', ?, '{}', ?, ?, ?)", [uid.tenant_id, crypto.createHash("sha256").update("lead:" + key).digest("hex"), "2026-11-24T00:00:00Z", "2026-11-24T00:00:00Z", "2026-11-24T00:00:00Z"]);
const B = { authorization: "Bearer " + key.toUpperCase() + " " };
r = await j("/api/leads/documents?address=" + encodeURIComponent("251 Tofino Pvt"), null, null, "GET", { authorization: "Bearer " + key.toUpperCase() });
ok(r.status === 200 && r.d.ok && r.d.documents.length >= 4 && r.d.documents.every((d) => d.kind === "cma" && d.address && /tofino/i.test(d.address) && d.oihInquiryId === null && typeof d.createdAt === "number" && d.contentType === "application/pdf" && d.bytes > 0), "B5 list by address (key case-tolerant): the Tofino CMAs, agreed fields", r.d);
r = await j("/api/leads/documents?email=" + encodeURIComponent(em.toUpperCase()), null, null, "GET", { authorization: "Bearer " + key });
ok(r.status === 200 && r.d.documents.some((d) => d.kind === "cma" && !d.clientEmail), "B5 list by a tenant user's own email: documents with no client", r.d && r.d.documents.length);
r = await j("/api/leads/documents?email=priya.shah%40example.com&limit=2", null, null, "GET", { authorization: "Bearer " + key });
ok(r.status === 200 && r.d.documents.length <= 2 && r.d.documents.every((d) => d.clientEmail === "priya.shah@example.com" || d.clientEmail === null), "B5 list by client email honours limit", r.d);
r = await j("/api/leads/documents", null, null, "GET", { authorization: "Bearer " + key }); ok(r.status === 400, "B5 no params → 400");
r = await j("/api/leads/documents?email=a%40b.c", null, null, "GET", { authorization: "Bearer nrgl_" + "f".repeat(32) }); ok(r.status === 401, "B5 unknown key → 401");
t = await pdfText("/api/leads/documents/" + cmaId + "/file?download=1", null, "bridge.pdf", { authorization: "Bearer " + key });
ok(t.status === 200 && t.head === "%PDF-" && /attachment/.test(t.disp), "B5 file by id (download=1 → attachment)", t);
{ const other = sql("SELECT d.id FROM ag_documents d WHERE d.tenant_id <> ? LIMIT 1", [uid.tenant_id]); if (other.length) { r = await j("/api/leads/documents/" + other[0].id + "/file", null, null, "GET", { authorization: "Bearer " + key }); ok(r.status === 404, "B5 another tenant's document → 404"); } else ok(true, "B5 (no other tenant's document locally to probe)"); }
ok(sql("SELECT COUNT(*) AS c FROM ag_events WHERE type = 'docs_bridge'")[0].c >= 6, "B5 calls are logged as docs_bridge events");
for (let i = 0; i < 60; i++) await j("/api/leads/documents?email=a%40b.c", null, null, "GET", { authorization: "Bearer " + key });
r = await j("/api/leads/documents?email=a%40b.c", null, null, "GET", { authorization: "Bearer " + key }); ok(r.status === 429, "B5 rate limit: 60 list calls / 10 min per key", r.status);
sql("DELETE FROM ag_events WHERE type = 'docs_bridge'");

console.log(fails ? "\n" + fails + " FAILED" : "\nALL PASSED"); console.log("files in " + TMP); process.exit(fails ? 1 : 0);
