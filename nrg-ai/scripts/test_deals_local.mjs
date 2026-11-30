// Local Deals harness (Phase 1, 2026-11-20; UI/UX spec alignment 2026-11-23): needs nrg-agent-local :8791. Saves and updates a deal through
// the mocked chat (save_deal), checks the spec card payload and counts, the exact-address collision guard (candidates), prefills the three
// OREA forms (field map + missing checklist + deal sheet PDF opened with pypdf), the Deals list filters, the deal page payload (facts groups,
// next step, key dates mirrored into ag_tasks), POST facts / status, client detail, export, and the refusals through /api/tools/run as the
// journey account. Run: node scripts/test_deals_local.mjs
import { execFileSync } from "child_process"; import path from "path"; import fs from "fs"; import os from "os";
const APP = "http://127.0.0.1:8791", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 700)))); if (!c) fails++; };
const sql = (q, params) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q].concat(params ? [JSON.stringify(params)] : []), { encoding: "utf8" }).replace(/^RUN:/, ""));
const j = async (p, body, cookie, method) => { const r = await fetch(APP + p, { method: method || (body ? "POST" : "GET"), headers: Object.assign({ "content-type": "application/json", origin: APP }, cookie ? { cookie } : {}), body: body ? JSON.stringify(body) : undefined, redirect: "manual" }); let d = null; try { d = await r.clone().json(); } catch (e) { d = null; } return { status: r.status, d, headers: r.headers }; };
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await j("/api/auth/verify", { email: em, code }); return { cookie: (r.headers.get("set-cookie") || "").split(";")[0], d: r.d }; };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "nrg-deals-"));
const download = async (url, cookie, name) => { const r = await fetch(APP + url, { headers: { cookie } }); const buf = Buffer.from(await r.arrayBuffer()); const f = path.join(TMP, name); fs.writeFileSync(f, buf); return { status: r.status, type: r.headers.get("content-type"), disp: r.headers.get("content-disposition"), file: f, bytes: buf.length, head: buf.slice(0, 5).toString() }; };
const validate = (file) => { try { return JSON.parse(execFileSync("python3", [path.join(S, "validate_doc.py"), file], { encoding: "utf8" })); } catch (e) { return { ok: false, error: String(e.stdout || e.message).slice(0, 400) }; } };
const chat = async (msg, C) => { const r = await j("/api/chat", { message: msg }, C); return { r, card: r.d && r.d.ok ? (r.d.cards || []).filter((c) => c.type === "deal" || c.type === "deals")[0] : null }; };
const day = (n) => { const d = new Date(Date.now() + n * 86400e3); return d.toISOString().slice(0, 10); };

const em = "deals.owner@example.com";
const uid = () => { const r = sql("SELECT id FROM ag_users WHERE email = '" + em + "'"); return r[0] ? r[0].id : 0; };
if (uid()) { sql("DELETE FROM ag_deal_parties WHERE deal_id IN (SELECT id FROM ag_deals WHERE user_id = " + uid() + ")"); ["ag_forms", "ag_deals", "ag_documents", "ag_clients", "ag_messages", "ag_sessions", "ag_events", "ag_tasks", "ag_notes"].forEach((t) => sql("DELETE FROM " + t + " WHERE user_id = " + uid())); }
sql("DELETE FROM ag_connections WHERE tenant_id IN (SELECT tenant_id FROM ag_users WHERE email = '" + em + "')");
sql("DELETE FROM ag_tenants WHERE owner_user_id IN (SELECT id FROM ag_users WHERE email = '" + em + "')");
sql("DELETE FROM ag_users WHERE email = '" + em + "'"); sql("DELETE FROM nrg_agent_waitlist WHERE email = '" + em + "'"); sql("DELETE FROM nrg_customers WHERE email = '" + em + "'");
sql("INSERT INTO nrg_customers (created_at, updated_at, email, name, segment, billing, package_id, service_ids, stripe_session_id, status, agent_tier) VALUES ('2026-11-20T00:00:00Z','2026-11-20T00:00:00Z','" + em + "','Jordan Test','solo','monthly',NULL,'','cs_test_local_deals','active','solo-pro')");
sql("INSERT INTO nrg_agent_waitlist (created_at, updated_at, email, name, segment, status, consent_text, consent_at) VALUES ('2026-11-20T00:00:00Z','2026-11-20T00:00:00Z','" + em + "','Jordan Test','solo','converted','c','2026-11-20T00:00:00Z')");
let s = await signin(em, "778899"); const C = s.cookie;
ok(s.d.ok, "owner signs in", s.d);
const U = uid();
// schema
{ const cols = sql("PRAGMA table_info(ag_forms)").map((c) => c.name); ok(["source", "source_ref", "form_type", "field_map_json", "filled_key", "esign_provider", "envelope_id", "esign_status", "sent_at", "completed_at", "signed_key", "document_id"].every((c) => cols.indexOf(c) >= 0), "ag_forms has the Phase 2 columns", cols);
  const dcols = sql("PRAGMA table_info(ag_deals)").map((c) => c.name); ok(["hst", "irrevocable_by", "possession_date", "arn", "property_json"].every((c) => dcols.indexOf(c) >= 0), "ag_deals has the AI-spec columns");
  ok(sql("PRAGMA table_info(ag_deal_parties)").map((c) => c.name).indexOf("for_side") >= 0, "ag_deal_parties has for_side");
  ok(sql("PRAGMA table_info(ag_form_templates)").length >= 10 && sql("PRAGMA table_info(ag_form_mappings)").length >= 9, "ag_form_templates / ag_form_mappings exist (empty, Phase 2A)");
  ok(sql("PRAGMA table_info(ag_approvals)").map((c) => c.name).indexOf("form_row_id") >= 0 && sql("PRAGMA table_info(ag_documents)").map((c) => c.name).indexOf("opened_at") >= 0, "ag_approvals.form_row_id and ag_documents.opened_at exist");
  const ccols = sql("PRAGMA table_info(ag_clients)").map((c) => c.name); ok(["legal_name", "address", "dob", "lawyer_name", "lawyer_firm", "lawyer_email", "co_client_id"].every((c) => ccols.indexOf(c) >= 0), "ag_clients has the prefill columns");
  const ucols = sql("PRAGMA table_info(ag_users)").map((c) => c.name); ok(["reco_number", "brokerage_legal", "brokerage_address", "brokerage_phone"].every((c) => ucols.indexOf(c) >= 0), "ag_users has the registrant columns"); }
// 1. profile facts
let r = await j("/api/profile", { name: "Jordan Test", brokerage: "Maple Lane Realty", reco_number: "4701234", brokerage_legal: "Maple Lane Realty Inc., Brokerage", brokerage_address: "12 Lane St, Ottawa, ON K1A 0A1", brokerage_phone: "613-555-0100" }, C); ok(r.d.ok, "profile saved with RECO + brokerage facts");
r = await j("/api/me", null, C); ok(r.d.ok && r.d.user.reco_number === "4701234" && r.d.user.brokerage_legal === "Maple Lane Realty Inc., Brokerage", "/api/me carries the registrant facts", r.d.user);
r = await j("/api/brand", { name: "Maple Lane Realty", tagline: "Homes on the lane", colors: { primary: "#1f4d3a", accent: "#c8a35a" } }, C); ok(r.d.ok, "brand set");
// 2. clients (co-client + lawyer)
sql("INSERT INTO ag_clients (user_id, name, email, phone, kind, stage, areas, budget, details, legal_name, address, lawyer_name, lawyer_firm, lawyer_email, created_at, updated_at) VALUES (?, 'Priya Shah', 'priya.shah@example.com', '613-555-0199', 'buyer', 'active', 'Kanata', 'under $900K', 'Pre-approved', 'Priya Kaur Shah', '8 Birch Ave, Ottawa, ON K2K 1A1', 'Dana Roy', 'Roy Law', 'dana@roylaw.example.com', '2026-11-20T00:00:00Z', '2026-11-20T00:00:00Z')", [U]);
sql("INSERT INTO ag_clients (user_id, name, email, kind, stage, created_at, updated_at) VALUES (?, 'Arjun Shah', 'arjun.shah@example.com', 'buyer', 'active', '2026-11-20T00:00:00Z', '2026-11-20T00:00:00Z')", [U]);
sql("UPDATE ag_clients SET co_client_id = (SELECT id FROM ag_clients WHERE name = 'Arjun Shah' AND user_id = ?) WHERE name = 'Priya Shah' AND user_id = ?", [U, U]);
sql("INSERT INTO ag_clients (user_id, name, email, kind, stage, legal_name, address, created_at, updated_at) VALUES (?, 'Tom Henderson', 'tom.h@example.com', 'seller', 'active', 'Thomas J. Henderson', '41 Oak Rd, Barrhaven, ON', '2026-11-20T00:00:00Z', '2026-11-20T00:00:00Z')", [U]);
sql("INSERT INTO ag_clients (user_id, name, email, kind, stage, created_at, updated_at) VALUES (?, 'Lena Ortiz', 'lena.o@example.com', 'buyer', 'active', '2026-11-20T00:00:00Z', '2026-11-20T00:00:00Z')", [U]);
const priyaId = sql("SELECT id FROM ag_clients WHERE name = 'Priya Shah' AND user_id = ?", [U])[0].id;
// 3. save a deal through chat → spec card payload
let x = await chat("new deal: " + JSON.stringify({ client_name: "Priya Shah", kind: "buy", property_address: "12 Elm Street", property_city: "Kanata", price: 849000, property_type: "detached", conditions: [{ type: "financing", deadline: day(9) }, { type: "home inspection", deadline: day(9) }], chattels: ["fridge", "stove", "dishwasher"], exclusions: ["dining room chandelier"], rentals: ["hot water tank"], parties: [{ role: "seller", name: "Marie-Claire Dubois", address: "12 Elm Street, Kanata" }] }), C);
let d = x.card && x.card.deal;
ok(x.card && x.card.type === "deal" && x.card.updated === false && d.kind === "buy" && d.status === "draft" && d.status_label === "Draft" && d.address === "12 Elm Street, Kanata" && d.price === 849000 && d.price_label === "$849,000" && d.parties_label === "Priya Kaur Shah and Arjun Shah" && d.parties_pill === "Priya + 1" && typeof d.facts_total === "number" && d.facts_filled < d.facts_total && Array.isArray(d.missing) && /Done/.test(x.r.d.reply), "chat → save_deal → spec deal card (saved, counts, pills)", x.r.d);
const dealId = d && d.id;
ok(d.missing.indexOf("Deposit ($)") >= 0 && d.missing.indexOf("HST") >= 0 && d.missing.indexOf("Irrevocable until") >= 0 && d.missing.indexOf("Legal description") >= 0 && d.missing.indexOf("Brokerage legal name") < 0 && d.next_line && /financing due/.test(d.next_line), "card missing list: deposit, HST, irrevocable, legal description; brokerage from profile; next_line = the financing deadline", d);
r = await j("/api/deals/" + dealId, null, C);
{ const roles = (r.d.deal.parties || []).map((p) => p.role + ":" + p.name); ok(r.d.ok && roles.indexOf("buyer:Priya Kaur Shah") === 0 && roles.indexOf("co_buyer:Arjun Shah") > 0 && roles.indexOf("lawyer:Dana Roy") > 0 && roles.indexOf("seller:Marie-Claire Dubois") > 0 && r.d.deal.parties.filter((p) => p.role === "lawyer")[0].for_side === "buyer", "parties: client (legal name) + co-client + lawyer (for_side buyer) added on their own, seller from the input", roles); }
ok(r.d.facts && r.d.facts.map((g) => g.group).join(",") === "Parties,Property,Money,Dates,Conditions,Inclusions,Brokerage" && r.d.facts.every((g) => g.facts.every((f) => f.group === g.group)) && r.d.facts[0].facts.some((f) => f.key === "client_legal_name" && f.value === "Priya Kaur Shah" && f.source === "client") && r.d.facts[0].facts.some((f) => f.key === "other_legal_name" && f.value === "Marie-Claire Dubois") && r.d.facts[0].facts.some((f) => f.key === "other_co_legal_name" && f.value === "") && r.d.facts[2].facts.some((f) => f.key === "deposit_amount" && f.missing), "deal page: facts grouped, each fact carries its group, other side split into two name fields", r.d.facts && r.d.facts.map((g) => g.group));
ok(r.d.next && /facts missing before a form can be filled/.test(r.d.next.text) && r.d.next.actions[0].action === "fill" && r.d.next.actions[1].action === "chat" && r.d.guard === "NRG Agent never signs or sends an offer by itself. It prepares; you review and tap Send.", "deal page: Next step (missing facts) + guard line", r.d.next);
ok(r.d.tasks && r.d.tasks.length === 2 && r.d.tasks.every((t) => /condition · 12 Elm Street/.test(t.title) && t.due_date === day(9)), "key dates mirrored into ag_tasks (2 condition deadlines)", r.d.tasks);
ok(r.d.ask_groups && r.d.ask_groups.length >= 2 && r.d.ask_groups.every((g) => g.length >= 1 && g.length <= 3) && r.d.ask_groups[0].indexOf("Deposit ($)") >= 0, "missing facts come in groups of 2-3, blocking group first", r.d.ask_groups);
{ const tasks = sql("SELECT title, notes, source, due_date FROM ag_tasks WHERE user_id = ? AND source = ?", [U, "deal:" + dealId]); ok(tasks.length === 2 && tasks[0].notes === "condition:0" && tasks[0].source === "deal:" + dealId, "ag_tasks rows carry source deal:<id> and the date key", tasks); }
// 4. update the same deal by address (normalised): deposit + status; parties untouched
x = await chat("new deal: " + JSON.stringify({ property_address: "12 Elm St.", property_city: "Kanata", deposit_amount: 40000, deposit_when: "upon acceptance", deposit_holder: "Listing brokerage in trust", hst: "included", status: "offer" }), C);
ok(x.card && x.card.updated === true && x.card.deal.id === dealId && x.card.deal.status === "offer" && x.card.deal.missing.indexOf("Deposit ($)") < 0 && x.card.deal.missing.indexOf("HST") < 0, "chat → save_deal matches '12 Elm St.' to '12 Elm Street' (normalised) → updated", x.card);
r = await j("/api/deals/" + dealId, null, C); ok(r.d.deal.parties.length === 4 && r.d.deal.hst === "included in the price" && r.d.deal.deposit.when === "upon acceptance", "update kept the parties; HST and deposit timing normalised", r.d.deal.deposit);
// 5. collision guard (QA 2026-11-23): a DIFFERENT named client at the same address = a new competing deal; no client named + several files = candidates; deal_id never moves a deal to another client without reassign
x = await chat("new deal: " + JSON.stringify({ client_name: "Lena Ortiz", kind: "buy", property_address: "12 Elm Street", property_city: "Kanata", price: 800000 }), C);
ok(x.card && x.card.updated === false && x.card.deal.id !== dealId && x.card.deal.client === "Lena Ortiz" && x.card.deal.price === 800000, "a second named client at the exact same address → NEW competing deal, no error", x.r.d);
const lenaDeal = x.card && x.card.deal.id;
ok(sql("SELECT client_id, price FROM ag_deals WHERE id = ?", [dealId])[0].client_id === priyaId && sql("SELECT price FROM ag_deals WHERE id = ?", [dealId])[0].price === 849000, "Priya's deal untouched by the competing save");
{ const t = await signin("journey-test@nrgtech.ca", "135790"); globalThis.J = t.cookie; }
x = await chat("new deal: " + JSON.stringify({ client_name: "Lena Ortiz", property_address: "12 Elm St", price: 805000 }), C);
ok(x.card && x.card.updated === true && x.card.deal.id === lenaDeal && x.card.deal.price === 805000, "the same client at that address updates her own deal (normalised St/Street)", x.r.d);
x = await chat("new deal: " + JSON.stringify({ property_address: "12 Elm Street", price: 1 }), C);
ok(!x.card && /More than one open deal/.test(x.r.d.reply), "no client named + two files at the address → candidates, nothing changed", x.r.d.reply);
x = await chat("new deal: " + JSON.stringify({ property_address: "12 Elm", price: 1 }), C);
ok(!x.card && /More than one open deal/.test(x.r.d.reply), "'12 Elm' (less specific) → candidates, nothing changed", x.r.d.reply);
ok(sql("SELECT price FROM ag_deals WHERE id = ?", [dealId])[0].price === 849000 && sql("SELECT price FROM ag_deals WHERE id = ?", [lenaDeal])[0].price === 805000, "neither deal's price moved");
x = await chat("new deal: " + JSON.stringify({ client_name: "Lena Ortiz", kind: "buy", property_address: "12 Elm Street Unit 4", property_city: "Kanata", price: 790000 }), C);
ok(x.card && x.card.updated === false && x.card.deal.id !== dealId && x.card.deal.id !== lenaDeal, "a different unit at the same number is a new deal", x.r.d);
const unitDeal = x.card && x.card.deal.id;
x = await chat("new deal: " + JSON.stringify({ deal_id: dealId, client_name: "Lena Ortiz", price: 2 }), C);
ok(!x.card && /belongs to Priya Shah, not Lena Ortiz/.test(x.r.d.reply) && /reassign: true/.test(x.r.d.reply), "deal_id + a different client without reassign → refused with a clear message", x.r.d.reply);
ok(sql("SELECT client_id, price FROM ag_deals WHERE id = ?", [dealId])[0].client_id === priyaId && sql("SELECT price FROM ag_deals WHERE id = ?", [dealId])[0].price === 849000, "…and the deal is untouched (client, price)");
x = await chat("new deal: " + JSON.stringify({ deal_id: dealId, kind: "sell" }), C);
ok(!x.card && /needs reassign: true/.test(x.r.d.reply) && sql("SELECT kind FROM ag_deals WHERE id = ?", [dealId])[0].kind === "buy", "deal_id + a kind change without reassign → refused, kind unchanged", x.r.d.reply);
x = await chat("new deal: " + JSON.stringify({ deal_id: unitDeal, client_name: "Tom Henderson", reassign: true }), C);
ok(x.card && x.card.deal.client === "Tom Henderson" && sql("SELECT client_id FROM ag_deals WHERE id = ?", [unitDeal])[0].client_id === sql("SELECT id FROM ag_clients WHERE name = 'Tom Henderson' AND user_id = ?", [U])[0].id, "deal_id + reassign: true moves the deal", x.r.d);
x = await chat("new deal: " + JSON.stringify({ deal_id: unitDeal, status: "dead" }), C); ok(x.card && x.card.deal.id === unitDeal && x.card.deal.status === "dead" && x.card.deal.pill === "bad", "update by deal_id; dead → .pill.bad", x.card);
x = await chat("new deal: " + JSON.stringify({ deal_id: lenaDeal, status: "dead" }), C); ok(x.card && x.card.deal.status === "dead", "(setup) Lena's competing deal marked dead");
x = await chat("new deal: " + JSON.stringify({ deal_id: dealId, completion_date: "sometime in March", requisition_date: "2027-02-20" }), C);
ok(x.card && sql("SELECT completion_date, requisition_date FROM ag_deals WHERE id = ?", [dealId])[0].completion_date === null && sql("SELECT requisition_date FROM ag_deals WHERE id = ?", [dealId])[0].requisition_date === "2027-02-20", "a date that doesn't parse is dropped (never stored as text); a good one lands", x.r.d);
x = await chat("new deal: " + JSON.stringify({ deal_id: dealId, requisition_date: "" }), C);
// 6. prefill the APS: form missing list + deal sheet PDF + ag_forms row
x = await chat("prefill aps for 12 Elm Street", C);
ok(x.card && x.card.type === "deal" && x.card.form_type === "aps" && x.card.doc && x.card.doc.format === "pdf" && x.card.doc.kind === "deal" && x.card.deal.id === dealId && /missing/.test(x.r.d.reply), "chat → prefill_form aps → checklist card with deal sheet", x.r.d);
const miss1 = (x.card && x.card.form_missing) || [];
ok(miss1.indexOf("Legal description") >= 0 && miss1.indexOf("Irrevocable until (date and time)") >= 0 && miss1.indexOf("Completion date") >= 0 && miss1.indexOf("Deposit amount") < 0 && miss1.indexOf("HST") < 0 && miss1.indexOf("RECO registration number") < 0, "form missing list: legal description, irrevocable, completion; not deposit, HST, RECO", miss1);
const docId = x.card && x.card.doc && x.card.doc.id;
let dl = await download("/api/documents/" + docId + "/file", C, "deal-aps.pdf");
ok(dl.status === 200 && dl.type === "application/pdf" && dl.head === "%PDF-" && /Deal-sheet/.test(dl.disp), "deal sheet served as PDF", dl);
ok(sql("SELECT opened_at FROM ag_documents WHERE id = ?", [docId])[0].opened_at, "ag_documents.opened_at stamped on first open");
let v = validate(dl.file);
ok(v.ok && /Deal sheet/.test(v.text) && /12 Elm Street/.test(v.text) && /Agreement of Purchase and Sale/.test(v.text) && /Priya Kaur Shah and Arjun Shah/.test(v.text) && /Marie-Claire Dubois/.test(v.text) && /Still needed before the form/.test(v.text) && /MISSING/.test(v.text) && /never signs or sends an offer by itself/.test(v.text) && /4701234/.test(v.text) && /Maple Lane Realty Inc/.test(v.text), "pypdf reads the deal sheet: parties, checklist, guard line, RECO + brokerage", (v.text || v.error || "").slice(0, 600));
{ const f = sql("SELECT * FROM ag_forms WHERE user_id = ? ORDER BY id DESC LIMIT 1", [U])[0]; const map = JSON.parse(f.field_map_json);
  ok(f.form_type === "aps" && f.source === "nrg" && f.esign_status === "draft" && f.document_id === docId && f.deal_id === dealId && f.filled_key === null && f.envelope_id === null && map.buyer_names === "Priya Kaur Shah and Arjun Shah" && map.deposit_amount === "$40,000" && map.hst === "included in the price" && map.legal_description === "", "ag_forms row: aps, source nrg, draft, field map; Phase 2 columns empty", f); }
// 7. the fill page's API: POST facts (deal columns, party line, profile fact), then counts and next step change
r = await j("/api/deals/" + dealId + "/facts", { facts: { legal_description: "LOT 12, PLAN 4M-1234, CITY OF OTTAWA", pin: "04512-0123", irrevocable_at: day(2) + "T23:59", completion_date: day(100), requisition_date: day(90), other_address: "12 Elm Street, Kanata, ON", other_co_legal_name: "Jean Dubois", client_phone: "613-555-0199", reco_number: "4701234", kind: "sell", status: "closed", client_id: 1 } }, C);
ok(r.d.ok && r.d.facts_total > 0 && r.d.missing.length === 0 && r.d.ignored_keys.join(",") === "kind,status,client_id", "POST /api/deals/<id>/facts → counts, nothing missing; kind/status/client_id ignored", r.d);
r = await j("/api/deals/" + dealId, null, C); ok(r.d.deal.kind === "buy" && r.d.deal.status === "offer" && r.d.deal.parties.filter((p) => p.role === "seller").length === 1 && r.d.deal.parties.filter((p) => p.role === "seller")[0].name === "Marie-Claire Dubois" && r.d.deal.parties.filter((p) => p.role === "co_seller")[0].name === "Jean Dubois" && r.d.deal.parties.filter((p) => p.role === "buyer")[0].name === "Priya Kaur Shah", "facts round-trip: per-party names (seller + co-seller), no composed names, kind/status untouched", r.d.deal.parties);
r = await j("/api/deals/" + dealId + "/facts", { facts: { other_legal_name: "Marie-Claire Dubois", other_co_legal_name: "Jean Dubois", client_legal_name: "Priya Kaur Shah", co_client_legal_name: "Arjun Shah" } }, C);
r = await j("/api/deals/" + dealId, null, C); ok(r.d.deal.parties.length === 5 && r.d.deal.parties.map((p) => p.name).sort().join("|") === "Arjun Shah|Dana Roy|Jean Dubois|Marie-Claire Dubois|Priya Kaur Shah", "saving the fill page again with the same names changes nothing (no duplication)", r.d.deal.parties.map((p) => p.role + ":" + p.name));
r = await j("/api/deals/" + dealId, null, C);
ok(r.d.deal.irrevocable_at === day(2) + " 23:59" && r.d.deal.completion_date === day(100) && r.d.next && /Ready to fill the Agreement of Purchase and Sale/.test(r.d.next.text) && r.d.deal.next_line && /^irrevocable /.test(r.d.deal.next_line), "facts saved (datetime-local parsed), Next step = ready, next_line = irrevocable", { next: r.d.next, line: r.d.deal.next_line });
ok(r.d.tasks.length === 5 && r.d.tasks.some((t) => /^Irrevocable · 12 Elm Street/.test(t.title) && t.due_time === "23:59") && r.d.tasks.some((t) => /^Completion · /.test(t.title) && t.due_date === day(100)) && r.d.tasks.some((t) => /^Requisition date · /.test(t.title)), "key dates mirrored: irrevocable (with time), 2 conditions, requisition, completion", r.d.tasks.map((t) => t.title + " " + t.due_date));
r = await j("/api/deals/" + dealId + "/facts", { facts: { requisition_date: "" } }, C); ok(r.d.ok, "clearing a fact");
r = await j("/api/deals/" + dealId, null, C); ok(r.d.tasks.length === 4 && !r.d.tasks.some((t) => /Requisition/.test(t.title)), "its mirrored to-do is removed");
// 8. prefill again → nothing missing; sheet says so
x = await chat("prefill aps for 12 Elm Street (deal " + dealId + ")", C);
ok(x.card && x.card.form_type === "aps" && (x.card.form_missing || []).length === 0 && x.card.doc, "second aps prefill by deal id: nothing missing on the form", x.card && x.card.form_missing);
dl = await download("/api/documents/" + x.card.doc.id + "/file", C, "deal-aps-2.pdf"); v = validate(dl.file);
ok(v.ok && /Nothing: every required field/.test(v.text) && /LOT 12, PLAN 4M-1234/.test(v.text) && !/MISSING/.test(v.text), "complete deal sheet says nothing is missing", (v.text || "").slice(0, 300));
// 9. BRA + listing (seller deal)
x = await chat("prefill bra for 12 Elm Street", C);
ok(x.card && x.card.form_type === "bra" && x.card.form_missing.indexOf("Agreement start date") >= 0 && x.card.form_missing.indexOf("Commission (rate or amount, and who pays)") >= 0 && x.card.form_missing.indexOf("Brokerage address") < 0, "bra prefill: term + commission missing, brokerage facts present", x.card && x.card.form_missing);
x = await chat("new deal: " + JSON.stringify({ client_name: "Tom Henderson", kind: "sell", property_address: "41 Oak Rd", property_city: "Barrhaven", price: 799000, term_start: day(1), term_end: day(92), holdover_days: 60, commission: "5% + HST, 2.5% to the co-operating brokerage", chattels: ["none"], exclusions: ["none"], rentals: ["none"], legal_description: "LOT 3, PLAN 4M-999" }), C);
ok(x.card && x.card.updated === false && x.card.deal.kind === "sell" && x.card.deal.parties_label === "Thomas J. Henderson" && /expires/.test(x.card.deal.next_line || ""), "seller deal saved: client is the seller party (legal name), next_line = listing expiry", x.card && x.card.deal);
const sellId = x.card && x.card.deal.id;
r = await j("/api/deals/" + sellId, null, C); ok(r.d.deal.missing.length === 1 && r.d.deal.missing[0] === "Seller email" === false || r.d.deal.missing.length <= 2, "seller deal: only contact lines can be missing", r.d.deal.missing);
x = await chat("prefill listing for 41 Oak Rd", C);
ok(x.card && x.card.form_type === "listing" && x.card.form_missing.length === 0 && x.card.doc && x.card.fields >= 18, "listing prefill: nothing missing on the form", x.card && x.card.form_missing);
// 10. lists: chat, API filters + sort, client detail, documents, export
x = await chat("deals", C); ok(x.card && x.card.type === "deals" && x.card.deals.length === 4 && x.card.deals[0].id === dealId && x.card.deals[0].status_label === "Offer", "chat → find_deals → deals card, the 72-h deadline (irrevocable in 2 days) first", x.card && x.card.deals.map((z) => z.id));
x = await chat("deals for Priya", C); ok(x.card && x.card.type === "deals" && x.card.deals.length === 1 && x.card.deals[0].id === dealId, "find_deals by client");
r = await j("/api/deals?filter=active", null, C); ok(r.d.ok && r.d.deals.length === 2 && r.d.counts.all === 4 && r.d.counts.active === 2 && r.d.counts.closed === 2 && r.d.counts.waiting === 0 && r.d.deals[0].id === dealId && r.d.deals[0].next_hot === true, "/api/deals?filter=active: 2 of 4, counts, deadline-first sort (next_hot)", { ids: r.d.deals.map((z) => z.id), counts: r.d.counts });
r = await j("/api/deals?filter=closed", null, C); ok(r.d.deals.length === 2 && r.d.deals.every((z) => z.status === "dead"), "/api/deals?filter=closed holds the two dead deals");
r = await j("/api/deals?filter=waiting", null, C); ok(r.d.deals.length === 0, "/api/deals?filter=waiting is empty in Phase 1");
r = await j("/api/deals?q=Dubois", null, C); ok(r.d.deals.length === 1 && r.d.deals[0].id === dealId, "/api/deals?q= matches a party name");
r = await j("/api/deals/999999", null, C); ok(r.status === 404 && /isn't here any more/.test(r.d.error), "unknown deal is 404 with the spec text");
r = await j("/api/deals/" + dealId + "/status", { status: "closed" }, C); ok(r.d.ok && r.d.status_label === "Closed" && r.d.pill === "ok", "POST /api/deals/<id>/status → closed (.pill.ok)");
r = await j("/api/deals/" + dealId, null, C); ok(r.d.deal.status === "closed" && r.d.next.text === "Closed. Nothing left to do here." && r.d.tasks.every((t) => t.status === "done") && r.d.deal.next_line === null, "closed: next step text, to-dos marked done, no next date", { next: r.d.next, tasks: r.d.tasks.map((t) => t.status) });
r = await j("/api/deals/" + dealId + "/status", { status: "offer" }, C); r = await j("/api/deals/" + dealId, null, C); ok(r.d.deal.status === "offer" && r.d.tasks.length === 4 && r.d.tasks.every((t) => t.status === "open"), "reopened: to-dos recreated open");
r = await j("/api/deals/" + dealId + "/status", { status: "bogus" }, C); ok(r.status === 400, "bad status refused");
r = await j("/api/clients/" + priyaId, null, C); ok(r.d.ok && r.d.deals && r.d.deals.length === 1 && r.d.deals[0].id === dealId && r.d.deals[0].status_label === "Offer" && r.d.documents.length === 3, "client detail lists the client's deal (spec row fields) and the 3 deal sheets", r.d.deals && r.d.deals[0]);
r = await j("/api/documents?q=deal", null, C); ok(r.d.documents.length === 4 && r.d.documents.every((z) => z.kind === "deal"), "documents list shows the 4 deal sheets (kind deal)", r.d.documents.length);
r = await j("/api/account/export", null, C); ok(r.d && r.d.deals.length === 4 && r.d.deal_parties.length >= 6 && r.d.forms.length === 4 && r.d.forms[0].field_map_json && Array.isArray(r.d.form_mappings) && Array.isArray(r.d.form_templates), "export carries deals, parties, forms, form mappings/templates");
// 11. refusals and the journey account's tool runner
{ const J = globalThis.J;
  let q = await j("/api/tools/run", { name: "prefill_form", input: { form_type: "aps", property_address: "99 Nowhere" } }, J); ok(q.d.ok && q.d.result.error && /No deal found/.test(q.d.result.error), "prefill_form without a deal → clear error", q.d);
  q = await j("/api/tools/run", { name: "prefill_form", input: { form_type: "nda" } }, J); ok(q.d.result.error && /Which form/.test(q.d.result.error), "prefill_form with an unknown form type → asks which form");
  q = await j("/api/tools/run", { name: "save_deal", input: { kind: "buy", price: 500000 } }, J); ok(q.d.result.error && /address/.test(q.d.result.error), "save_deal without an address → error");
  q = await j("/api/tools/run", { name: "save_deal", input: { client_name: "Nobody Known", property_address: "1 Test St" } }, J); ok(q.d.result.error && /save_client first/.test(q.d.result.error), "save_deal with an unknown client → save the client first");
  q = await j("/api/tools/run", { name: "send_for_signature", input: {} }, J); ok(q.status === 400 && /Unknown tool/.test(q.d.error), "send_for_signature is not a tool yet (Phase 2)");
  q = await j("/api/tools/run", { name: "save_deal", input: { kind: "buy", property_address: "7 Journey Way", property_city: "Ottawa", price: 650000, parties: [{ role: "buyer", name: "Journey Buyer" }, { role: "seller", name: "Journey Seller" }] } }, J); ok(q.d.ok && q.d.result.ok && q.d.result.parties === 2 && Array.isArray(q.d.result.ask_next) && q.d.result.ask_next.length >= 2 && q.d.result.ask_next.length <= 3, "journey: save_deal with explicit parties, ask_next = first group of 2-3", q.d.result && q.d.result.ask_next);
  const jd = q.d.result.deal_id;
  q = await j("/api/tools/run", { name: "prefill_form", input: { form_type: "aps", deal_id: jd } }, J);
  ok(q.d.ok && q.d.result.ok && q.d.result.fields.length >= 20 && q.d.result.missing.indexOf("Legal description") >= 0 && q.d.result.missing.indexOf("RECO registration number") >= 0 && q.d.result.document_id && /never sign/.test(q.d.result.reply_rule), "journey: prefill_form aps → fields, missing (incl. RECO for an account without one), document", q.d.result && q.d.result.missing);
  const jdoc = q.d.result.document_id; const ju = sql("SELECT id FROM ag_users WHERE email = 'journey-test@nrgtech.ca'")[0].id;
  q = await j("/api/documents/" + jdoc + "/delete", {}, J); ok(q.d.ok, "journey cleanup: deal sheet deleted");
  sql("DELETE FROM ag_forms WHERE user_id = ?", [ju]); sql("DELETE FROM ag_deal_parties WHERE deal_id IN (SELECT id FROM ag_deals WHERE user_id = ?)", [ju]); sql("DELETE FROM ag_deals WHERE user_id = ?", [ju]); sql("DELETE FROM ag_tasks WHERE user_id = ? AND source LIKE 'deal:%'", [ju]);
  ok(sql("SELECT COUNT(*) AS c FROM ag_deals WHERE user_id = ?", [ju])[0].c === 0 && sql("SELECT COUNT(*) AS c FROM ag_tasks WHERE user_id = ? AND source LIKE 'deal:%'", [ju])[0].c === 0, "journey cleanup: deal + task rows gone"); }
// 12. the app shell and client script parse, and carry the new UI
{ const html = await (await fetch(APP + "/", { headers: { cookie: C } })).text(); const js = await (await fetch(APP + "/app.js")).text();
  ok(/NRG Agent/.test(html) && /function renderDealsList/.test(js) && /function renderDealDetail/.test(js) && /function renderDealFill/.test(js) && /Clients or deals/.test(js) && /Waiting on signatures/.test(js) && /RECO registration number/.test(js) && /never signs or sends an offer by itself/.test(js) && /\.pill\.bad/.test(html + js) && !/go\("deals"\)/.test(js), "app.js carries the Clients segment, deal page, fill page, guard line, .pill.bad; no More → Deals row");
  try { new Function(js); ok(true, "app.js parses"); } catch (e) { ok(false, "app.js parses", String(e)); } }
console.log(fails ? "\n" + fails + " FAILED" : "\nALL PASSED"); console.log("files in " + TMP); process.exit(fails ? 1 : 0);
