// cma_revise + CMA website links harness (2026-11-29). Self-contained: no local server, no shared DB, no network, nothing sent.
// It assembles a temporary build in the scratchpad: callClaudeModel + the app-state helpers sliced read-only from src/worker.js, then
// b0_deals + b0_agent_app (with hooks H1-H5 of scripts/cma_revise_hooks.md applied in memory) + b0_brand + b0_docs + b0_library + b0_team
// (b0_showings is left out: the app guards it with typeof, and another chat is editing it). It runs on an in-memory node:sqlite D1 stand-in
// and an in-memory R2, and replaces global fetch: SimplyRETS answers from the rows below (status / type / subtype / q / points filters),
// the Anthropic endpoint answers the CMA narrative and the rewrite prompts from MODE, and every other URL throws (photos included).
// PDFs are opened with pypdf (scripts/validate_doc.py) and their link annotations read with pypdf too.
// Run: node scripts/test_cma_revise_local.mjs          one run, prints PASS/FAIL per check, exit 1 on any FAIL
//      node scripts/test_cma_revise_local.mjs --mutants   runs once per mutant (a deliberately broken b0_docs.js); each must FAIL
import fs from "fs"; import os from "os"; import path from "path"; import crypto from "crypto"; import { execFileSync, spawnSync } from "child_process";
import { DatabaseSync } from "node:sqlite"; import { pathToFileURL, fileURLToPath } from "url";

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, ".."), SRC = process.env.CMA_SRC_DIR || path.join(ROOT, "src"); /* CMA_SRC_DIR: test a patched copy (2026-12-10) */
const SCRATCH = "/private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/8be6abe4-22de-47d1-a808-26c599cfbdd2/scratchpad";
const BUILD = process.env.CMA_BUILD_DIR || (fs.existsSync(SCRATCH) ? path.join(SCRATCH, "cma-revise-build") : path.join(os.tmpdir(), "nrg-cma-revise-build"));
fs.mkdirSync(BUILD, { recursive: true });

/* ---------- mutants: each is a deliberate break of one operation in b0_docs.js; --mutants expects every one to fail a check ---------- */
const MUTANTS = {
  remove_ignored: ["if (hit) { sel.comps = sel.comps.filter(function(l) { return l !== hit; });", "if (hit) { sel.comps = sel.comps.filter(function(l) { return true; });"],
  add_status_unchecked: ["if (st !== \"Closed\") { refused.push(", "if (false) { refused.push("],
  add_distance_unchecked: ["if (km != null && km > AG_CMA_REVISE.ADD_MAX_KM) {", "if (false) {"],
  radius_ignored: ["const radius = hasPoint && opts && Number(opts.radius_km) > 0 ? Number(opts.radius_km) : null;", "const radius = null;"],
  window_widened: ["concat(opts && opts.strict_months ? [] : [[mRetry, R.BEDS_TOLERANCE[1]]])", "concat([[mRetry, R.BEDS_TOLERANCE[1]]])"],
  range_unlabelled: ["agentLabel = \"Agent's opinion of price (not computed)\"", "agentLabel = \"Suggested list price\""],
  range_replaces_computed: ["const rangeText = ranged ? money(lo) + \" – \" + money(hi) : \"not enough sales\";", "const rangeText = rev && rev.price_range ? money(rev.price_range.low) + \" – \" + money(rev.price_range.high) : ranged ? money(lo) + \" – \" + money(hi) : \"not enough sales\";"],
  facts_unlabelled: ["tag = \" (agent-provided)\"", "tag = \"\""],
  text_guard_off: ["function agCmaTextProblems(text, factsSource, agentWords) {", "function agCmaTextProblems(text, factsSource, agentWords) { return [];"],
  owner_unchecked: ["const r = await env.DB.prepare(\"SELECT * FROM ag_documents WHERE id = ? AND tenant_id = ? AND user_id = ?\").bind(id, tenant.id, user.id).first();", "const r = await env.DB.prepare(\"SELECT * FROM ag_documents WHERE id = ?\").bind(id).first();"],
  old_version_overwritten: ["const doc = await agDocRow(env, user, stored.id);", "await env.DB.prepare(\"DELETE FROM ag_documents WHERE id = ?\").bind(row.id).run(); const doc = await agDocRow(env, user, stored.id);"],
  not_idempotent: ["if (same) { const d1 = await agDocRow(env, user, same.row.id);", "if (false) { const d1 = await agDocRow(env, user, same.row.id);"],
  figures_stale: ["const fig = agCmaFigures(sel.comps, sel.actives, sel.enough_for_range), stats = fig.stats;\n  if (!fig.inWin.length)", "const fig = agCmaFigures(prev ? prev.sel.comps : sel.comps, sel.actives, sel.enough_for_range), stats = fig.stats;\n  if (!fig.inWin.length)"],
  link_uses_listing_id: ["(sel.comps || []).forEach(function(l) { l.url = agCmaLink(tpl, l.mlsId, l.mls); l.url_src = l.url ? \"site\" : null; });", "(sel.comps || []).forEach(function(l) { l.url = tpl ? tpl.split(\"{mlsId}\").join(String(l.mls)) : null; l.url_src = l.url ? \"site\" : null; });"],
  sold_to_realtor: ["l.url_src = l.url ? \"site\" : null; });", "l.url = l.url || agCmaMlsSiteLink(l.mls); l.url_src = l.url ? \"site\" : null; });"],
  docx_links_dropped: ["link: (function(lk) { return Array.isArray(lk) && lk[0] === ci", "link: (function(lk) { return false && Array.isArray(lk) && lk[0] === ci"],
  pptx_links_dropped: ["s += tableXml(left, y, width, b.columns, rows, rows.length > 6 || b.columns.length > 5 ? 1000 : 1200, rels, b.links)", "s += tableXml(left, y, width, b.columns, rows, rows.length > 6 || b.columns.length > 5 ? 1000 : 1200, rels, [])"],
  link_guessed: ["return m && m[2] === AG_CMA_BRIDGE_PATH ? m[1].toLowerCase() + \"/search?mlsId={mlsId}\" : null;", "return m && m[2] === AG_CMA_BRIDGE_PATH ? m[1].toLowerCase() + \"/search?mlsId={mlsId}\" : \"https://ottawaidealhomes.ca/search?mlsId={mlsId}\";"],
  pdf_links_dropped: ["if (linked) annots.push(", "if (false) annots.push("],
  adjust_off: ["if (!subject || !AG_CMA_ADJ.ON) return 0;", "if (true) return 0;"],
  adjust_uncapped: ["cap = function(x) { return Math.max(-A.LINE_CAP, Math.min(A.LINE_CAP, x)); };", "cap = function(x) { return x; };"],
  condition_sign: ["A.COND * (s.cond - (f.cond || 0))", "A.COND * ((f.cond || 0) - s.cond)"],
  old_lot_text_trusted: ["String(p.modified || \"\") >= AG_CMA_ADJ.LOT_FEET_SINCE ?", "true ?"],
  range_narrowed: ["AG_CMA_ADJ.KEEP_WIDTH && adjusted ?", "false ?"],
  agent_lot_ignored: ["subject.lot = lotIn != null ? lotIn : found", "subject.lot = false ? lotIn : found"],
  range_on_raw: ["const basis = inWin.map(function(l) { return l.adj_price || l.sold_price || l.price; })", "const basis = inWin.map(function(l) { return l.sold_price || l.price; })"],
  area_guess_back: ["if (subject.lat == null) return { error: \"I couldn't place \"", "if (false) return { error: \"I couldn't place \""],
  type_mixing_back: ["if (!subject.group) return { error: address + \" isn't in the MLS® feed", "if (false) return { error: address + \" isn't in the MLS® feed"],
  spread_guard_off: ["!(spread && spread > AG_CMA_SPREAD_MAX)", "true"],
  geocode_silent: ["if (sel.geocode_errors && sel.geocode_errors.length) await agLog(", "if (false) await agLog("],
  osm_street_only: ["return x && x.address && x.address.house_number && inside(", "return x && x.address && inside("],
  price_ask_allowed: ["if (agCmaHasPrice(text)) { errors.push(AG_CMA_PRICE_ASK); return; }", ""],
  agent_words_as_facts: ["const bad = agCmaTextProblems(text, JSON.stringify({ current: payload.current, figures: payload.figures }), words);", "const bad = agCmaTextProblems(text, JSON.stringify(payload), words);"],
  add_type_unchecked: ["if (want ? grp !== want : grp === \"land\") {", "if (false) {"],
  add_window_unchecked: ["if (sold < winStart) {", "if (false) {"],
  double_tap_unclaimed: ["if (!(await agDocClaimVersion(env, user, stored.id, storedRow && storedRow.key, state.root, version, row.id))) {", "if (!(await agDocClaimVersion(env, user, stored.id, storedRow && storedRow.key, state.root, version, row.id)) && false) {"],
  convert_breaks_chain: ["const chain = r.kind === \"cma\" && spec._cma ?", "const chain = false && r.kind === \"cma\" && spec._cma ?"],
  data_date_today: ["history: state.history, footer: footer, dataLabel: state.data_label });", "history: state.history, footer: footer, dataLabel: facts.date });"],
  notes_price_allowed: ["if (t && agCmaHasPrice(t)) { errors.push(AG_CMA_PRICE_ASK); return; } if (t) f.notes = t;", "if (t) f.notes = t;"],
  notes_in_facts: ["sqft: subj.sqft }; /* what models see: never the agent's notes (QA R1) */", "sqft: subj.sqft, notes: notes };"],
  create_notes_price_allowed: ["if (agentNotes && agCmaHasPrice(agentNotes)) return {", "if (false) return {"],
  bridge_all_unscoped: ["WHERE d.tenant_id = ? AND (? = 0 OR d.id < ?) ORDER BY d.id DESC LIMIT ?", "WHERE d.tenant_id = d.tenant_id AND ? >= 0 AND (? = 0 OR d.id < ?) ORDER BY d.id DESC LIMIT ?"],
  bridge_all_cursor_overlap: ["WHERE d.tenant_id = ? AND (? = 0 OR d.id < ?) ORDER BY d.id DESC LIMIT ?", "WHERE d.tenant_id = ? AND (? = 0 OR d.id <= ?) ORDER BY d.id DESC LIMIT ?"]
};
if (process.argv.includes("--mutants")) {
  const out = [];
  for (const name of Object.keys(MUTANTS)) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { env: Object.assign({}, process.env, { CMA_MUTANT: name, CMA_BUILD_DIR: path.join(BUILD, "m-" + name) }), encoding: "utf8" });
    const fails = (r.stdout.match(/^FAIL .*$/gm) || []);
    out.push({ name, killed: r.status !== 0 && fails.length > 0, first: fails[0] ? fails[0].slice(5, 120) : (r.stderr || "").split("\n")[0].slice(0, 120) });
  }
  out.forEach((m) => console.log((m.killed ? "KILLED  " : "SURVIVED") + "  " + m.name.padEnd(26) + " " + m.first));
  const alive = out.filter((m) => !m.killed).length;
  console.log("\nmutants: " + out.length + ", killed: " + (out.length - alive) + ", survived: " + alive); process.exit(alive ? 1 : 0);
}

let fails = 0, passes = 0;
const ok = (c, m, extra) => { if (c) passes++; else fails++; console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 500)))); };

/* ---------- 1. the build: sources read only; hooks applied in memory ---------- */
const read = (f) => fs.readFileSync(path.join(SRC, f), "utf8");
const worker = read("worker.js");
const slice = (marker) => { const i = worker.indexOf(marker); if (i < 0) throw new Error("not found in worker.js: " + marker); const j = worker.indexOf("\n}\n", i); return worker.slice(i, j + 3); };
const callClaude = slice("async function callClaudeModel(");
const appState = worker.slice(worker.indexOf("let a5AppStateReady = false;"), worker.indexOf("\n}\n", worker.indexOf("async function a5AppStateSet(")) + 3);
const HOOKS = fs.readFileSync(path.join(HERE, "cma_revise_hooks.md"), "utf8");
const hookPairs = (n) => { const a = HOOKS.indexOf("## H" + n + "."), b = HOOKS.indexOf("## H" + (n + 1) + "."), sec = HOOKS.slice(a, b < 0 ? HOOKS.indexOf("\n---", a + 10) : b); const out = [], re = /```find\n([\s\S]*?)\n```\s*```replace\n([\s\S]*?)\n```/g; let m; while ((m = re.exec(sec))) out.push([m[1], m[2]]); return out; };
/* CMA_PREHOOKED=1: the tree was already hooked (release_cma_bundle.py output); each hook's replace text must then be there exactly once */
const applyHooks = process.env.CMA_PREHOOKED ? (text, nums, label) => { nums.forEach((n) => hookPairs(n).forEach(([f, r]) => { const c = text.split(r).length - 1; if (c !== 1) throw new Error(label + " H" + n + ": replace text occurs " + c + " times in the pre-hooked tree"); })); return text; } : (text, nums, label) => { let t = text; nums.forEach((n) => { const pairs = hookPairs(n); if (!pairs.length) throw new Error("hook H" + n + " has no find/replace"); pairs.forEach(([f, r]) => { const c = t.split(f).length - 1; if (c !== 1) throw new Error(label + " H" + n + ": find text occurs " + c + " times: " + f.slice(0, 80)); t = t.split(f).join(r); }); }); return t; };
let docsSrc = read("b0_docs.js");
if (process.env.CMA_MUTANT) { const mu = MUTANTS[process.env.CMA_MUTANT]; if (!mu || docsSrc.split(mu[0]).length !== 2) { console.log("FAIL mutant " + process.env.CMA_MUTANT + " does not apply"); process.exit(1); } docsSrc = docsSrc.split(mu[0]).join(mu[1]); }
const appHooked = applyHooks(read("b0_agent_app.js"), [1, 2, 3, 4, 5, 9], "b0_agent_app.js");
const clientHooked = applyHooks(read("b0_agent_client.js"), [6], "b0_agent_client.js");
const journeyHooked = applyHooks(fs.readFileSync(path.join(HERE, "journey_test.py"), "utf8"), [7, 8], "journey_test.py");
ok(true, "hooks H1-H9 apply: every find text occurs exactly once (b0_agent_app.js, b0_agent_client.js, journey_test.py)");
{ const cf = path.join(BUILD, "client_hooked.js"); fs.writeFileSync(cf, clientHooked); let e = null; try { execFileSync(process.execPath, ["--check", cf], { stdio: "pipe" }); } catch (x) { e = String(x.stderr || x.message).slice(0, 300); }
  ok(!e, "hooked b0_agent_client.js passes node --check", e);
  const jf = path.join(BUILD, "journey_hooked.py"); fs.writeFileSync(jf, journeyHooked); let pe = null; try { execFileSync("python3", ["-c", "import ast,sys; ast.parse(open(sys.argv[1]).read())", jf], { stdio: "pipe" }); } catch (x) { pe = String(x.stderr || x.message).slice(0, 300); }
  ok(!pe, "hooked journey_test.py parses", pe);
  ok(clientHooked.indexOf("`") === clientHooked.indexOf("`") && !/\\u[0-9a-f]{4}/i.test(hookPairs(6).map((p) => p[1]).join("")), "client hook text has no \\u escapes"); }
const EXPORTS = ["AG_CMA_ADJ", "agCmaFacts", "agCmaLotIn", "agCmaStoreysIn", "agCmaCondIn", "agCmaFigures", "agDocConvert", "agCmaTextProblems", "AG_CMA_PRICE_ASK", "agEnsureTables", "agConnectionSave", "agTenantFor", "agRunTool", "AG_TOOLS", "agSha256", "agCmaCreate", "agCmaRevise", "agDocsBridge", "agDocsApi", "agDocList", "agCmaChangesClean", "agCmaForeignNumbers", "agCmaSiteTemplate"];
const MODS = [["b0_deals.js", read("b0_deals.js")], ["b0_agent_app.js", appHooked], ["b0_brand.js", read("b0_brand.js")], ["b0_docs.js", docsSrc], ["b0_library.js", read("b0_library.js")], ["b0_team.js", read("b0_team.js")]];
const BUILD_FILE = path.join(BUILD, "build.mjs");
fs.writeFileSync(BUILD_FILE, ["/* temporary cma_revise harness build " + new Date().toISOString() + " (never deployed) */", callClaude, appState].concat(MODS.map((m) => "/* ---- " + m[0] + " ---- */\n" + m[1])).concat(["export { " + EXPORTS.join(", ") + " };"]).join("\n\n"));

/* ---------- 2. feed rows (SimplyRETS shape) around 12 Elm Street, Kanata ---------- */
const DAY = 86400000, now = Date.now(), dayIso = (ago) => new Date(now - ago * DAY).toISOString();
const S = { lat: 45.3, lng: -75.9 }, kmLat = 1 / 111.2;
let seq = 0;
const row = (o) => { seq++; const st = o.status || "Closed", sold = st === "Closed";
  return { mlsId: 770000 + seq, listingId: o.mls, listPrice: o.list, modified: dayIso(o.ago || 0), listDate: null, photos: [],
    address: { full: o.addr, streetNumberText: o.addr.split(" ")[0], streetName: o.addr.split(" ").slice(1).join(" "), city: "Kanata" },
    property: { type: o.type || "RES", subType: o.sub || "SingleFamilyResidence", subTypeText: o.subText || "Detached", bedrooms: o.beds, bathsFull: o.baths || 2, bathsHalf: 0, area: null, style: o.style || null, lotSizeArea: o.lotArea || null, lotSize: o.lotText || null }, remarks: o.remarks || null,
    mls: { status: st, statusText: o.statusText || (sold ? "Sold" : "New"), area: o.district || "9004 - Kanata - Bridlewood", daysOnMarket: sold ? (o.dom || 15) : 5, originalEntryTimestamp: dayIso((o.ago || 0) + 30) },
    geo: { lat: S.lat + (o.dn || 0) * kmLat, lng: S.lng, county: "Ottawa" }, sales: sold ? { closePrice: o.sold, closeDate: dayIso(o.ago || 0).slice(0, 10) } : null, leaseType: o.lease ? "Lease" : null }; };
const ROWS = [
  row({ mls: "X1000001", addr: "12 Elm Street", status: "Closed", list: 640000, sold: 630000, ago: 1200, beds: 3, dn: 0 }), /* the subject's old sale: locates it, never a comp */
  row({ mls: "X1000002", addr: "14 Elm Street", list: 735000, sold: 742000, ago: 40, beds: 3, dn: 0.05, style: "2-Storey", lotArea: 5500, remarks: "Fully renovated, move-in ready." }),
  row({ mls: "X1000003", addr: "3 Birch Way", list: 700000, sold: 705000, ago: 20, beds: 3, dn: 0.3, style: "Bungalow", lotArea: 6000, remarks: "Bright bungalow close to parks." }),
  row({ mls: "X1000004", addr: "5 Cedar Court", list: 720000, sold: 712000, ago: 55, beds: 3, dn: -0.4, style: "2-Storey", lotArea: 5000, remarks: "Handyman special, sold as is." }),
  row({ mls: "X1000005", addr: "7 Maple Drive", list: 760000, sold: 768000, ago: 75, beds: 4, dn: 0.6, style: "2-Storey", lotArea: 7000 }),
  row({ mls: "X1000006", addr: "9 Oak Avenue", list: 690000, sold: 681000, ago: 100, beds: 3, dn: -0.7, style: "2-Storey", lotArea: 800 }),
  row({ mls: "X1000007", addr: "11 Pine Road", list: 745000, sold: 751000, ago: 130, beds: 3, dn: 0.8, style: "2-Storey", lotText: "50 X 100" }),
  row({ mls: "X1000008", addr: "13 Spruce Lane", list: 710000, sold: 699000, ago: 160, beds: 4, dn: -0.9 }),
  row({ mls: "X1000009", addr: "21 Willow Crescent", list: 799000, sold: 805000, ago: 30, beds: 3, dn: 1.6 }),
  row({ mls: "X1000010", addr: "23 Aspen Gate", list: 655000, sold: 662000, ago: 65, beds: 3, dn: -2.2 }),
  row({ mls: "X1000011", addr: "25 Hemlock Place", list: 820000, sold: 812000, ago: 45, beds: 4, dn: 3.1 }),
  row({ mls: "X1000012", addr: "40 Far Away Road", list: 900000, sold: 905000, ago: 25, beds: 3, dn: 15 }),
  row({ mls: "X1000013", addr: "6 Listed Street", status: "Active", list: 749000, ago: 3, beds: 3, dn: 0.5 }),
  row({ mls: "X1000014", addr: "8 Rented Row", list: 2900, sold: 2900, ago: 20, beds: 3, dn: 0.4, statusText: "Leased", lease: true }),
  row({ mls: "X1000015", addr: "10 Ancient Avenue", list: 500000, sold: 510000, ago: 900, beds: 3, dn: 0.6 }),
  row({ mls: "X1000017", addr: "15 Older Street", list: 700000, sold: 702000, ago: 250, beds: 3, dn: 0.5 }),
  row({ mls: "X1000018", addr: "30 Row Lane", sub: "Townhouse", subText: "Att/Row/Townhouse", list: 560000, sold: 566000, ago: 30, beds: 3, dn: 0.7 }),
  row({ mls: "X1000016", addr: "2 Condo Court", type: "CND", sub: "Apartment", subText: "Condo Apt", list: 420000, sold: 415000, ago: 30, beds: 2, dn: 0.2 })
];

/* ---------- 3. network mock ---------- */
const MODE = { narrative: "good", rewrite: "good", google: "denied", osm: "ok" }, NET = { feed: 0, narrative: 0, rewrite: 0, blocked: [], lastNarrative: null };
const jsonRes = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: { "content-type": "application/json" } });
const claude = (text) => jsonRes({ content: [{ type: "text", text }], stop_reason: "end_turn", usage: { input_tokens: 1800, output_tokens: 200 } });
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input.url;
  if (url.indexOf("https://api.simplyrets.com/properties?") === 0) {
    NET.feed++; const u = new URL(url), g = (k) => u.searchParams.getAll(k), st = g("status"), ty = g("type"), sub = u.searchParams.get("subtype"), qq = String(u.searchParams.get("q") || "").toLowerCase();
    const pts = g("points").map((p) => p.split(",").map(Number)), box = pts.length ? { n: Math.max(...pts.map((p) => p[0])), s: Math.min(...pts.map((p) => p[0])), e: Math.max(...pts.map((p) => p[1])), w: Math.min(...pts.map((p) => p[1])) } : null;
    let rows = ROWS.filter((p) => (!st.length || st.indexOf(p.mls.status) >= 0) && (!ty.length || ty.indexOf(p.property.type) >= 0) && (!sub || p.property.subType === sub) && (!qq || p.address.full.toLowerCase().indexOf(qq) >= 0 || String(p.listingId).toLowerCase().indexOf(qq) >= 0 || String(p.mlsId) === qq) && (!box || (p.geo.lat <= box.n && p.geo.lat >= box.s && p.geo.lng <= box.e && p.geo.lng >= box.w)));
    rows = rows.slice().sort((a, b) => Date.parse(b.modified) - Date.parse(a.modified));
    const off = Number(u.searchParams.get("offset")) || 0, lim = Number(u.searchParams.get("limit")) || 100;
    return jsonRes(JSON.parse(JSON.stringify(rows.slice(off, off + lim))));
  }
  if (url === "https://api.anthropic.com/v1/messages") {
    const b = JSON.parse(init.body), sys = String(b.system || (Array.isArray(b.system) ? b.system.map((x) => x.text).join("") : "")), sysText = Array.isArray(b.system) ? b.system.map((x) => x.text).join("") : sys, inp = JSON.parse(String(b.messages[0].content));
    if (sysText.indexOf("You write the narrative of a comparative market analysis") === 0) {
      NET.narrative++; NET.lastNarrative = inp; const m = inp.stats.median;
      if (MODE.narrative === "price900") return claude(JSON.stringify({ summary: "Recent sales support a list price of $900,000.", comparables: "The sales sit " + inp.selection.reach_label + ".", pricing: "The seller is confident about $900,000.", next_steps: ["Walk the home."] }));
      return claude(JSON.stringify({ summary: "Across " + inp.stats.n + " recent sales the median was $" + Number(m).toLocaleString("en-CA") + "." + (MODE.narrative === "lie" ? " Homes here fetch $1,234,567." : ""), comparables: "The sales sit " + inp.selection.reach_label + " in " + inp.selection.district + ".", pricing: "Price inside the range.", next_steps: ["Walk the home.", MODE.narrative === "lie" ? "List at $999,999." : "Agree on the price."] }));
    }
    if (sysText.indexOf("You rewrite one paragraph") === 0) {
      NET.rewrite++; NET.lastRewrite = inp;
      if (MODE.rewrite === "price900") return claude(JSON.stringify({ text: "Recent sales support a list price of $900,000." }));
      if (MODE.rewrite === "fail") return jsonRes({ error: { message: "overloaded" } }, 529);
      if (MODE.rewrite === "echo") return claude(JSON.stringify({ text: inp.current + " " + inp.agent_words }));
      const extra = MODE.rewrite === "invent" ? " With it the home is worth $999,000." : "";
      return claude(JSON.stringify({ text: (inp.target === "summary" ? inp.current + " The seller has just put on a new roof, which buyers will notice." : "Per the agent: " + inp.agent_words) + extra }));
    }
    return claude("{}");
  }
  /* CMA-QUALITY: geocoders. Google answers REQUEST_DENIED unless MODE.google = "ok"; OSM places "50 Unlisted Road" 200 m north of the subject */
  if (url.indexOf("https://maps.googleapis.com/maps/api/geocode/json?") === 0) { NET.google = (NET.google || 0) + 1;
    if (MODE.google === "ok" && /Unlisted Road/.test(decodeURIComponent(url))) return jsonRes({ status: "OK", results: [{ formatted_address: "50 Unlisted Road, Ottawa, ON", geometry: { location: { lat: S.lat + 0.2 * kmLat, lng: S.lng }, location_type: "ROOFTOP" } }] });
    return jsonRes(MODE.google === "ok" ? { status: "ZERO_RESULTS", results: [] } : { status: "REQUEST_DENIED", error_message: "This API key is not authorized to use this service or API.", results: [] }); }
  if (url.indexOf("https://nominatim.openstreetmap.org/search?") === 0) { NET.osm = (NET.osm || 0) + 1; const ua = init && init.headers && init.headers["User-Agent"]; NET.osmUa = ua;
    if (MODE.osm === "ok" && /Unlisted Road/.test(decodeURIComponent(url))) return jsonRes([{ lat: String(S.lat + 0.2 * kmLat), lon: String(S.lng), display_name: "50, Unlisted Road, Kanata, Ottawa", address: { house_number: "50", road: "Unlisted Road" } }, { lat: "45.5", lon: "-75.5", display_name: "Unlisted Road (street only)", address: { road: "Unlisted Road" } }]);
    if (MODE.osm === "ok" && /Ghost Lane/.test(decodeURIComponent(url))) return jsonRes([{ lat: "45.5", lon: "-75.5", display_name: "Ghost Lane (street only)", address: { road: "Ghost Lane" } }]);
    return jsonRes([]); }
  NET.blocked.push(url); throw new Error("network blocked in the harness: " + url);
};

/* ---------- 4. D1 + R2 stand-ins ---------- */
const sqlite = new DatabaseSync(":memory:");
const plain = (o) => o ? Object.assign({}, o) : null;
const stmt = (sql, args) => ({ bind: (...a) => stmt(sql, a), first: async () => plain(sqlite.prepare(sql).get(...(args || []))) || null, all: async () => ({ results: sqlite.prepare(sql).all(...(args || [])).map(plain) }), run: async () => { const r = sqlite.prepare(sql).run(...(args || [])); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; } });
const BLOBS = new Map();
const env = { DB: { prepare: (sql) => stmt(sql, []) }, FILES: { put: async (k, v) => { if (MODE.putDelay) await new Promise((r) => setTimeout(r, MODE.putDelay)); BLOBS.set(k, Buffer.from(v)); }, get: async (k) => BLOBS.has(k) ? { body: new Uint8Array(BLOBS.get(k)), arrayBuffer: async () => new Uint8Array(BLOBS.get(k)).buffer } : null, delete: async (k) => { BLOBS.delete(k); }, list: async () => ({ objects: [] }) }, ANTHROPIC_API_KEY: "harness-mock-key", GOOGLE_MAPS_API_KEY: "harness-maps-key", AG_TOKEN_KEY: crypto.randomBytes(32).toString("hex") };
const q = (sql, ...a) => sqlite.prepare(sql).all(...a).map(plain), q1 = (sql, ...a) => plain(sqlite.prepare(sql).get(...a));

const B = await import(pathToFileURL(BUILD_FILE).href + "?t=" + Date.now());
await B.agEnsureTables(env);
const mkUser = async (email, name, tenantId) => { const at = new Date().toISOString(); sqlite.prepare("INSERT INTO ag_users (email, name, segment, brokerage, settings_json, created_at) VALUES (?,?,?,?,?,?)").run(email, name, "solo", "Maple Lane Realty, Brokerage", "{}", at); if (tenantId) sqlite.prepare("UPDATE ag_users SET tenant_id = ? WHERE email = ?").run(tenantId, email); const u = q1("SELECT * FROM ag_users WHERE email = ?", email); const t = await B.agTenantFor(env, u); const u2 = q1("SELECT * FROM ag_users WHERE email = ?", email); u2._tenant = t; return { u: u2, t }; };
const feed = async (t, meta) => B.agConnectionSave(env, t, { id: null }, "simplyrets", { credentials: { key: "mock-feed-key", secret: "mock-feed-secret" }, account: "mock-feed-key", scopes: "properties", meta: Object.assign({ vendor: "simplyrets", preset: "ottawa", listing_url: null, site_label: "Mock board" }, meta || {}) });
const SITE = "https://homes.example.ca/search?mlsId={mlsId}";
const A = await mkUser("cma-revise-owner@nrgtech.ca", "Jordan Test"); await feed(A.t, { listing_url: SITE });
const O = await mkUser("cma-revise-other@nrgtech.ca", "Other Tenant"); await feed(O.t);
const M = await mkUser("cma-revise-mate@nrgtech.ca", "Team Mate", A.t.id);
const N = await mkUser("cma-revise-noweb@nrgtech.ca", "No Website"); await feed(N.t);
const L = await mkUser("cma-revise-libweb@nrgtech.ca", "Library Site"); await feed(L.t);
await B.agConnectionSave(env, L.t, { id: null }, "library", { credentials: { url: "https://lib-site.example.ca/api/nrg-agent/library", key: "k" }, account: "lib", scopes: "library", meta: { label: "site" } });
const W = await mkUser("cma-revise-wrongpath@nrgtech.ca", "Odd Bridge"); await feed(W.t);
await B.agConnectionSave(env, W.t, { id: null }, "library", { credentials: { url: "https://odd.example.ca/files/api", key: "k" }, account: "lib", scopes: "library", meta: { label: "site" } });

/* ---------- helpers ---------- */
const TMP = fs.mkdtempSync(path.join(BUILD, "pdf-"));
const fileOf = (docId) => { const r = q1("SELECT key FROM ag_documents WHERE id = ?", docId); return r && BLOBS.has(r.key) ? BLOBS.get(r.key) : null; };
const pdf = (docId) => { const buf = fileOf(docId); if (!buf) return { ok: false, text: "", uris: [] }; const f = path.join(TMP, "d" + docId + ".pdf"); fs.writeFileSync(f, buf);
  let v; try { v = JSON.parse(execFileSync("python3", [path.join(HERE, "validate_doc.py"), f], { encoding: "utf8" })); } catch (e) { v = { ok: false, text: "", error: String(e.stdout || e.message).slice(0, 200) }; }
  try { v.uris = JSON.parse(execFileSync("python3", ["-c", "import sys,json\nfrom pypdf import PdfReader\nr=PdfReader(sys.argv[1]); out=[]\nfor pg in r.pages:\n  for a in (pg.get('/Annots') or []):\n    a=a.get_object(); act=a.get('/A')\n    if act is not None and act.get('/URI'): out.append(str(act['/URI']))\nprint(json.dumps(out))", f], { encoding: "utf8" })); } catch (e) { v.uris = ["ERR " + String(e.stderr || e.message).slice(0, 120)]; }
  v.text = String(v.text || "").replace(/\s+/g, " "); return v; };
const stateOf = (docId) => { const r = q1("SELECT spec_json FROM ag_documents WHERE id = ?", docId); return r ? JSON.parse(r.spec_json)._cma : null; };
const docCount = (uid) => q1("SELECT COUNT(*) AS c FROM ag_documents WHERE user_id = ?", uid).c;
const median = (a) => { const s = a.slice().sort((x, y) => x - y), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const pct = (a, p) => { const s = a.slice().sort((x, y) => x - y), i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
/* an independent recomputation of the CMA figures from the comparables stored with the version */
/* CMA-ADJUST: an independent re-implementation of the grid (only the coefficients are read from the build) */
const adjOf = (s, f, lotMed) => { const A = B.AG_CMA_ADJ, cap = (x) => Math.max(-A.LINE_CAP, Math.min(A.LINE_CAP, x)), r3 = (x) => Math.round(x * 1000) / 1000; if (!f) return 0; let sum = 0;
  if (s.baths != null && f.baths != null) sum += r3(cap(A.BATH * (s.baths - f.baths)));
  if (s.beds != null && f.beds != null) sum += r3(cap(A.BED * (s.beds - f.beds)));
  if (A.STOREY && s.storeys != null && f.storeys != null) sum += r3(cap(A.STOREY * (s.storeys - f.storeys)));
  if (A.COND && s.cond != null) sum += r3(cap(A.COND * (s.cond - (f.cond || 0))));
  const lok = (v) => v != null && lotMed && v >= lotMed / A.LOT_SPREAD && v <= lotMed * A.LOT_SPREAD;
  if (A.LOT && lok(s.lot) && lok(f.lot)) { const x = A.LOT * Math.log(s.lot / f.lot); if (Math.abs(x) >= 0.005) sum += r3(cap(x)); }
  return Math.max(-A.TOTAL_CAP, Math.min(A.TOTAL_CAP, sum)); };
const recompute = (docId) => { const st = stateOf(docId), inWin = st.sel.comps.filter((l) => l.in_window), prices = inWin.map((l) => l.sold_price || l.price), r5 = (x) => Math.round(x / 5000) * 5000, ranged = inWin.length >= 3;
  const lots = inWin.map((l) => l.f && l.f.lot).filter(Boolean), lotMed = lots.length >= 3 ? median(lots) : null, s = st.sel.subject;
  const basis = inWin.map((l) => { const a = adjOf(s, l.f, lotMed), b0 = l.sold_price || l.price; return a ? Math.round(b0 * (1 + a) / 1000) * 1000 : b0; });
  const adjN = inWin.filter((l) => adjOf(s, l.f, lotMed)).length, halfW = basis.length >= 4 ? Math.max((pct(basis, 0.75) - pct(basis, 0.25)) / 2, B.AG_CMA_ADJ.KEEP_WIDTH && adjN ? (pct(prices, 0.75) - pct(prices, 0.25)) / 2 : 0) : median(basis) * 0.05, mid = basis.length >= 4 ? (pct(basis, 0.25) + pct(basis, 0.75)) / 2 : median(basis);
  const lo = ranged ? r5(mid - halfW) : null, hi = ranged ? r5(mid + halfW) : null;
  const doms = inWin.map((l) => l.dom).filter((x) => x != null);
  return { n: inWin.length, median: Math.round(median(prices) / 1000) * 1000, low: Math.min(...prices), high: Math.max(...prices), range_low: lo, range_high: hi, avg_dom: Math.round(doms.reduce((a, b) => a + b, 0) / doms.length) }; };
const sameFigures = (stats, rc) => ["n", "median", "low", "high", "range_low", "range_high", "avg_dom"].every((k) => stats[k] === rc[k]);
const revise = (who, document_id, changes) => B.agCmaRevise(env, who.t, who.u, { document_id, changes });
const comps = (r) => (r.comparables || []).map((c) => c.address);

/* ---------- 5. v1 through the chat tool (hooked agRunTool) ---------- */
ok(B.AG_TOOLS.some((t) => t.name === "cma_revise" && t.input_schema.properties.changes.items.properties.op.enum.length === 7 && t.input_schema.properties.changes.items.additionalProperties === false), "AG_TOOLS has cma_revise with the strict 7-operation schema (hook H1+H2)");
let cards = [];
const t1 = await B.agRunTool(env, A.u, "cma_report", { address: "12 Elm Street, Ottawa" }, cards);
const card1 = cards.filter((c) => c.type === "document")[0], v1 = card1 && card1.doc.id;
ok(t1.ok && card1 && card1.doc.kind === "cma" && card1.stats.n >= 6, "cma_report via the tool runner makes v1 with a document card", t1);
ok(card1 && Array.isArray(card1.comparables) && card1.comparables.length === t1.comparables && card1.comparables.every((c) => c.url === "https://homes.example.ca/search?mlsId=" + c.mls_id && /^\d+$/.test(c.mls_id) && /^X\d+$/.test(c.mls)), "links: every comparable in the card has url = the tenant site + the NUMERIC mlsId (MLS® number kept separately)", card1 && card1.comparables);
ok(card1 && card1.subject_url === "https://homes.example.ca/search?mlsId=770001", "links: the subject's link uses its numeric mlsId (hook H3 carries comparables + subject_url)", card1 && card1.subject_url);
const P1 = pdf(v1);
ok(P1.ok && P1.uris.length === card1.comparables.length + 1 + stateOf(v1).sel.actives.length && stateOf(v1).sel.actives.length > 0 && P1.uris.every((u) => /^https:\/\/homes\.example\.ca\/search\?mlsId=77\d{4}$/.test(u)) && !P1.uris.some((u) => /X\d/.test(u)), "links: the PDF has one link annotation per sold comparable + the subject + each active listing (CMA-MLS-LINK), all numeric-id site links (pypdf)", P1.uris);
ok(P1.ok && /MLS® X1000002/.test(P1.text) && /MLS® X1000001/.test(P1.text) && /14 Elm Street/.test(P1.text), "PDF shows the MLS® number (listingId) under each address", P1.text.slice(0, 300));
ok(sameFigures(t1.comparables ? card1.stats : {}, recompute(v1)), "v1 figures equal an independent recomputation from its stored comparables", { stats: card1.stats, rc: recompute(v1) });
ok(stateOf(v1) && stateOf(v1).v === 1 && stateOf(v1).sel.comps.length === card1.comparables.length, "v1 stores its comparable set for revisions (spec._cma)");
{ const nb = []; const tn = await B.agRunTool(env, N.u, "cma_report", { address: "12 Elm Street, Ottawa" }, nb); const cn = nb[0];
  const PN = pdf(cn.doc.id), actN = stateOf(cn.doc.id).sel.actives, soldNos = stateOf(cn.doc.id).sel.comps.map((l) => l.mls);
  ok(tn.ok && cn.comparables.every((c) => c.url === null) && !cn.subject_url, "links: a tenant with no website gets no site link for the sold comparables or the subject (card)", cn && cn.comparables && cn.comparables[0]);
  ok(actN.length > 0 && PN.uris.length === actN.filter((l) => l.mls).length && PN.uris.every((u) => /^https:\/\/www\.realtor\.ca\/map#ReferenceNumber=X\d+&view=list$/.test(u)) && !PN.uris.some((u) => soldNos.some((n) => u.indexOf("=" + n + "&") >= 0)), "CMA-MLS-LINK: no website → each ACTIVE listing opens on REALTOR.ca by its MLS® number; sold comparables get no REALTOR.ca link (sold homes leave REALTOR.ca)", { uris: PN.uris, actives: actN.map((l) => l.mls) });
  ok(/open on REALTOR\.ca by MLS® number; sold homes leave REALTOR\.ca/.test(PN.text) && !/agent's website/.test(PN.text.split("Method and notes")[1] || ""), "CMA-MLS-LINK: the method note says where the links open (no website wording)", (PN.text.split("Method and notes")[1] || "").slice(0, 600));
  ok(/Addresses open each listing on the agent's website\./.test(P1.text), "CMA-MLS-LINK: the method note says the addresses open on the agent's website", (P1.text.split("Method and notes")[1] || "").slice(0, 400));
  /* Word and PowerPoint: real hyperlinks (relationship TargetMode External) on the tables, opened with python-docx / python-pptx and zipfile */
  const ox = (docId, ext) => { const buf = fileOf(docId); if (!buf) return { ok: false }; const f = path.join(TMP, "d" + docId + "." + ext); fs.writeFileSync(f, buf);
    let v; try { v = JSON.parse(execFileSync("python3", [path.join(HERE, "validate_doc.py"), f], { encoding: "utf8" })); } catch (e) { v = { ok: false, error: String(e.stdout || e.message).slice(0, 200) }; }
    v.links = JSON.parse(execFileSync("python3", ["-c", "import sys,json,zipfile,re\nz=zipfile.ZipFile(sys.argv[1]); out=[]\nfor n in z.namelist():\n  if n.endswith('.rels'):\n    x=z.read(n).decode()\n    for m in re.finditer(r'<Relationship [^>]*/>', x):\n      r=m.group(0)\n      if '/hyperlink\"' in r and 'TargetMode=\"External\"' in r: out.append(re.search(r'Target=\"([^\"]*)\"', r).group(1).replace('&amp;','&'))\nprint(json.dumps(out))", f], { encoding: "utf8" })); return v; };
  for (const fmt of ["docx", "pptx"]) {
    const rs = await B.agCmaCreate(env, L.t, L.u, { address: "12 Elm Street, Ottawa", format: fmt }); const V = rs.ok ? ox(rs.doc.id, fmt) : { ok: false, links: [] }; const stL = rs.ok ? stateOf(rs.doc.id) : null;
    const want = stL ? stL.sel.comps.length + stL.sel.actives.length + 1 : -1;
    ok(rs.ok && V.ok && V.links.length === want && V.links.every((u) => /^https:\/\/lib-site\.example\.ca\/search\?mlsId=77\d{4}$/.test(u)), "CMA-MLS-LINK: the " + fmt + " CMA opens cleanly and carries a real hyperlink per linked address (every sold comparable, active listing and the subject)", { ok: rs.ok, err: rs.error || V.error, n: V.links && V.links.length, want, first: V.links && V.links[0] });
    const rn = await B.agCmaCreate(env, N.t, N.u, { address: "12 Elm Street, Ottawa", format: fmt }); const VN = rn.ok ? ox(rn.doc.id, fmt) : { ok: false, links: [] };
    ok(rn.ok && VN.ok && VN.links.length > 0 && VN.links.every((u) => /^https:\/\/www\.realtor\.ca\/map#ReferenceNumber=X\d+&view=list$/.test(u)), "CMA-MLS-LINK: the " + fmt + " CMA of a tenant with no website links its active listings to REALTOR.ca (XML-escaped & reads back)", VN.links); }
  const lb = []; await B.agRunTool(env, L.u, "cma_report", { address: "12 Elm Street, Ottawa" }, lb);
  ok(lb[0] && lb[0].comparables.every((c) => c.url === "https://lib-site.example.ca/search?mlsId=" + c.mls_id), "links: no feed template but an NRGTech library bridge → that site's origin + /search?mlsId=", lb[0] && lb[0].comparables[0]);
  const wb = []; await B.agRunTool(env, W.u, "cma_report", { address: "12 Elm Street, Ottawa" }, wb);
  ok(wb[0] && wb[0].comparables.every((c) => c.url === null), "links: a library bridge at another path is not guessed into a link", wb[0] && wb[0].comparables[0]); }

/* ---------- CMA-QUALITY (2026-12-14, Brookbend): locate, never mix types, never guess across the area, spread guard ---------- */
{ const Q = await mkUser("cma-quality@nrgtech.ca", "Quality Check"); await feed(Q.t);
  const evs = () => q("SELECT detail FROM ag_events WHERE user_id = ? AND type = 'cma_error' ORDER BY id", Q.u.id).map((r) => r.detail);
  MODE.google = "denied"; MODE.osm = "ok";
  let r = await B.agCmaCreate(env, Q.t, Q.u, { address: "77 Ghost Lane, Ottawa", area: "Kanata" });
  ok(!r.ok && /couldn't place 77 Ghost Lane/.test(r.error || "") && docCount(Q.u.id) === 0, "CMA-QUALITY B: a home that is neither in the feed nor on the map gets NO report (no area-wide guess), the agent is asked for a nearby street; a street-only OSM answer is not a position", r);
  ok(evs().some((d) => /geocode 77 Ghost Lane/.test(d) && /google REQUEST_DENIED/.test(d)), "CMA-QUALITY A: Google's refusal is logged as cma_error (never silent again)", evs());
  r = await B.agCmaCreate(env, Q.t, Q.u, { address: "50 Unlisted Road, Ottawa" });
  ok(!r.ok && /isn't in the MLS® feed/.test(r.error || "") && /detached, semi-detached, a townhouse or a condo apartment/.test(r.error || "") && docCount(Q.u.id) === 0, "CMA-QUALITY B: not in the feed and no type → the agent is asked the type (and beds/baths) before anything is built", r);
  r = await B.agCmaCreate(env, Q.t, Q.u, { address: "50 Unlisted Road, Ottawa", type: "detached", beds: 3 });
  const sq = r.ok ? stateOf(r.doc.id) : null, P = r.ok ? pdf(r.doc.id) : { text: "" };
  ok(r.ok && sq && /OpenStreetMap/.test(sq.sel.subject.located_by) && sq.sel.comps.every((l) => l.km != null && l.km <= 4) && NET.osmUa && /NRG Agent/.test(NET.osmUa), "CMA-QUALITY A: Google refused → OpenStreetMap places the home (house-number answer, own User-Agent); every comparable has a distance", sq && { lb: sq.sel.subject.located_by, km: sq.sel.comps.map((l) => l.km) });
  ok(sq && sq.sel.comps.length >= 6 && sq.sel.comps.every((l) => !/Row Lane|Condo Court/.test(l.address)), "CMA-QUALITY B: a detached home is compared only with detached sales (the nearby townhouse and condo are left out)", sq && sq.sel.comps.map((l) => l.address));
  ok(sq && sq.sel.subject.district === "9004 - Kanata - Bridlewood" && /The home has no MLS® record; type \(the agent\), bedrooms \(the agent\) came from outside the feed; bathrooms, storeys, lot and condition unknown/.test(P.text) && /Interior size is not in the feed and is not reflected in the figures/.test(P.text), "CMA-QUALITY D+E: district from comparables within 1 km; the method note says which facts came from the agent and which were unknown", { d: sq && sq.sel.subject.district, note: (P.text.split("Method and notes")[1] || "").slice(0, 700) });
  MODE.google = "ok";
  r = await B.agCmaCreate(env, Q.t, Q.u, { address: "50 Unlisted Road, Ottawa", type: "detached" });
  ok(r.ok && /its address on the map \(50 Unlisted Road, Ottawa, ON\)/.test(stateOf(r.doc.id).sel.subject.located_by), "CMA-QUALITY A: with Google working, Google places the home first", r.ok && stateOf(r.doc.id).sel.subject.located_by);
  MODE.google = "denied"; MODE.osm = "none";
  r = await B.agCmaCreate(env, Q.t, Q.u, { address: "99 Elm Street, Ottawa" });
  const se = r.ok ? stateOf(r.doc.id) : null;
  ok(r.ok && se && /listings? on its street in the MLS® feed/.test(se.sel.subject.located_by) && se.sel.subject.group === "detached" && se.sel.facts.type === "street", "CMA-QUALITY A+B: no geocoder → the street's own feed listings place the home, and their agreeing sales give its type", r.ok ? { lb: se.sel.subject.located_by, g: se.sel.subject.group, f: se.sel.facts } : r);
  MODE.osm = "ok";
  /* C: the spread guard, on the figures function itself */
  const mk = (p) => ({ in_window: true, sold_price: p, price: p, dom: 10 });
  const wide = B.agCmaFigures([348000, 315000, 365000, 470000, 500000, 607900, 652000, 724900, 736000, 990000].map(mk), [], true);
  const tight = B.agCmaFigures([592000, 700000, 700000, 795000, 815000, 836000, 840000, 970000].map(mk), [], true);
  ok(!wide.ranged && wide.no_range === "spread" && wide.lo === null && tight.ranged && tight.lo === 700000 && tight.hi === 835000, "CMA-QUALITY C: Brookbend's mixed set (P75/P25 ≈ 1.9) gets no suggested range; the real Crystal Beach detached set (≈ 1.2) gets $700,000–$835,000", { wide: [wide.ranged, wide.no_range, wide.spread], tight: [tight.ranged, tight.lo, tight.hi, tight.spread] });
}

/* ---------- CMA-ADJUST (2026-12-14): facts, the agent's words, the capped grid, the range ---------- */
{ ok(B.agCmaStoreysIn("2-storey") === 2 && B.agCmaStoreysIn("bungalow") === 1 && B.agCmaStoreysIn("1.5") === 1.5 && B.agCmaStoreysIn(3) === 3 && B.agCmaStoreysIn("side split") === 1.5, "CMA-ADJUST: storeys from the agent's words (2-storey, bungalow, 1.5, 3, split)", [B.agCmaStoreysIn("2-storey"), B.agCmaStoreysIn("bungalow"), B.agCmaStoreysIn("1.5"), B.agCmaStoreysIn("side split")]);
  ok(B.agCmaLotIn("50 x 110 ft") === 5500 && B.agCmaLotIn("6,000 sq ft") === 6000 && B.agCmaLotIn("0.5 acre") === 21780 && B.agCmaLotIn("15 x 30 m") === 4844 && B.agCmaLotIn("40") === null, "CMA-ADJUST: lot from the agent's words (feet, sq ft, acres, metres; nonsense refused)", [B.agCmaLotIn("50 x 110 ft"), B.agCmaLotIn("0.5 acre"), B.agCmaLotIn("15 x 30 m"), B.agCmaLotIn("40")]);
  ok(B.agCmaCondIn("fully renovated") === 1 && B.agCmaCondIn("needs work") === -1 && B.agCmaCondIn("original") === 0 && B.agCmaCondIn("") === null, "CMA-ADJUST: condition from the agent's words");
  const fx = (o) => B.agCmaFacts({ property: Object.assign({ bedrooms: 3, bathsFull: 2 }, o.pr), remarks: o.rem || null, modified: o.mod || "2026-12-01T00:00:00Z" });
  ok(fx({ pr: { lotSize: "50 X 100" }, mod: "2026-08-01T00:00:00Z" }).lot === null && fx({ pr: { lotSize: "50 X 100" } }).lot === 5000 && fx({ pr: { lotSizeArea: 800 } }).lot === null && fx({ pr: { style: "1 1/2 Storey" } }).storeys === 1.5 && fx({ rem: "Handyman special" }).cond === -1 && fx({ rem: "Renovated kitchen" }).cond === 1, "CMA-ADJUST: sale facts: bare lot text only after the feed's 2026-09-14 fix, implausible lots dropped, 1½ storey, condition from remarks");
  const C = (p, f, w) => ({ sold_price: p, price: p, in_window: w !== false, f: f });
  const raw = [C(700000, null), C(720000, null), C(740000, null), C(760000, null)], fr = B.agCmaFigures(raw, [], true, { beds: 4, baths: 3 });
  ok(fr.adjusted === 0 && fr.lo === 715000 && fr.hi === 745000, "CMA-ADJUST: sales without facts (documents made before the adjustments) keep their unadjusted range", { a: fr.adjusted, lo: fr.lo, hi: fr.hi });
  const big = B.agCmaFigures([C(500000, { beds: 1, baths: 1, storeys: null, lot: null, cond: 0 }), C(510000, { beds: 3, baths: 2, storeys: null, lot: null, cond: 0 }), C(520000, { beds: 3, baths: 2, storeys: null, lot: null, cond: 0 }), C(530000, { beds: 3, baths: 2, storeys: null, lot: null, cond: 0 })], [], true, { beds: 9, baths: 9, cond: 1 });
  const l0 = big.inWin[0];
  ok(l0.adj.every((a) => Math.abs(a.pct) <= B.AG_CMA_ADJ.LINE_CAP + 1e-9) && l0.adj_pct === B.AG_CMA_ADJ.TOTAL_CAP && l0.adj.some((a) => a.k === "condition" && a.pct > 0), "CMA-ADJUST: each line capped at 8%, a sale's total at 15%; a renovated home adjusts an average sale UP", l0.adj && { lines: l0.adj, total: l0.adj_pct });
  const sp = [C(600000, { beds: 3, baths: 1, cond: 0 }), C(700000, { beds: 3, baths: 2, cond: 0 }), C(800000, { beds: 3, baths: 3, cond: 0 }), C(900000, { beds: 3, baths: 4, cond: 0 })], fw = B.agCmaFigures(sp, [], true, { beds: 3, baths: 2.5 });
  ok(fw.adjusted === 4 && fw.hi - fw.lo >= 150000 - 10000, "CMA-ADJUST: the adjusted range is never narrower than the raw sales' middle half (backtest: narrower ranges caught fewer real sale prices)", { lo: fw.lo, hi: fw.hi });
  const Q2 = await mkUser("cma-adjust@nrgtech.ca", "Adjust Check"); await feed(Q2.t); MODE.google = "denied"; MODE.osm = "ok";
  const r = await B.agCmaCreate(env, Q2.t, Q2.u, { address: "50 Unlisted Road, Ottawa", type: "detached", beds: 3, baths: 2.5, storeys: "2-storey", lot: "60 x 110 ft", condition: "renovated" });
  const st = r.ok ? stateOf(r.doc.id) : null, s = st && st.sel.subject, P = r.ok ? pdf(r.doc.id) : { text: "" }, by = (a) => st && st.sel.comps.filter((l) => l.address === a)[0];
  ok(s && s.storeys === 2 && s.lot === 6600 && s.cond === 1 && st.sel.facts.storeys === "agent" && st.sel.facts.lot === "agent" && st.sel.facts.cond === "agent", "CMA-ADJUST: the agent's storeys, lot and condition are kept and labelled as the agent's", s && { st: s.storeys, lot: s.lot, c: s.cond, f: st.sel.facts });
  const birch = by("3 Birch Way"), elm = by("14 Elm Street"), oak = by("9 Oak Avenue"), cedar = by("5 Cedar Court"), pine = by("11 Pine Road");
  const k = (l, key) => l && l.adj ? (l.adj.filter((a) => a.k === key)[0] || {}).pct : undefined;
  ok(birch && k(birch, "condition") === 0.05 && k(birch, "storeys") === -0.03 && k(birch, "baths") === 0.025 && k(birch, "lot") > 0 && elm && k(elm, "condition") === undefined && cedar && k(cedar, "condition") === 0.08 && oak && k(oak, "lot") === undefined && pine && k(pine, "lot") === undefined,
    "CMA-ADJUST: per-sale lines: average bungalow vs renovated 2-storey (+5% condition, −3% storeys, +2.5% half bath, + lot); a renovated sale gets no condition line; a handyman sale gets the capped 8%; an implausible or pre-fix lot is never used", { birch: birch && birch.adj, elm: elm && elm.adj, cedar: cedar && cedar.adj, oak: oak && oak.adj, pine: pine && pine.adj });
  ok(r.ok && sameFigures(r.stats, recompute(r.doc.id)) && r.stats.adjusted >= 4, "CMA-ADJUST: the range equals an independent recomputation of the adjusted prices", { s: r.stats, rc: r.ok && recompute(r.doc.id) });
  ok(/Adjustments to each sale/.test(P.text) && /Storeys \(agent-provided\) 2/.test(P.text) && /Lot \(agent-provided\) 6,600 sq ft/.test(P.text) && /Condition \(agent-provided\) updated \/ renovated/.test(P.text) && /middle half of the adjusted sale prices/.test(P.text) && /Interior size isn't in the MLS® feed/.test(P.text), "CMA-ADJUST: the report shows the agent's facts, the adjustments table and the method", (P.text.split("Adjustments to each sale")[1] || P.text.slice(0, 400)).slice(0, 600));
  const rv = await revise(Q2, r.doc.id, [{ op: "set_subject_facts", baths: 4 }]);
  ok(rv.ok && sameFigures(rv.stats, recompute(rv.doc.id)) && rv.stats.range_low !== r.stats.range_low, "CMA-ADJUST: a revision with new bathrooms re-adjusts every sale and recomputes the range", { before: r.stats, after: rv.stats });
}

/* ---------- 6. each operation ---------- */
const n0 = docCount(A.u.id);
let r = await revise(A, v1, [{ op: "remove_comp", address: "3 Birch Way" }]);
const v2 = r.doc && r.doc.id;
ok(r.ok && r.version === 2 && r.parent_id === v1 && r.doc.version === 2 && r.doc.parent_id === v1 && comps(r).indexOf("3 Birch Way") < 0 && docCount(A.u.id) === n0 + 1, "remove_comp by address → v2 (parent v1) without it", r);
ok(r.ok && sameFigures(r.stats, recompute(v2)) && r.stats.n === card1.stats.n - 1, "v2 figures equal the recomputation (one sale fewer)", { s: r.stats, rc: recompute(v2) });
ok(fileOf(v1) && q1("SELECT id FROM ag_documents WHERE id = ?", v1) && pdf(v1).text.indexOf("3 Birch Way") >= 0, "the old version v1 is kept, file and row, unchanged");
{ const p2 = pdf(v2); ok(p2.ok && /Revised \(version 2\): removed 3 Birch Way/.test(p2.text) && /version 2/.test(p2.text) && p2.text.indexOf("3 Birch Way (") < 0, "v2 PDF has the 'Revised (version 2): …' footer line", p2.text.slice(-400)); }
r = await revise(A, v2, [{ op: "remove_comp", mls: "X1000004" }]); const v3 = r.doc && r.doc.id;
ok(r.ok && r.version === 3 && comps(r).indexOf("5 Cedar Court") < 0 && comps(r).indexOf("3 Birch Way") < 0, "remove_comp by MLS® → v3; the earlier removal still stands", comps(r));
let before = docCount(A.u.id);
r = await revise(A, v3, [{ op: "remove_comp", address: "99 Nowhere Street" }]);
ok(!r.ok && /isn't one of the comparables/.test(r.error) && docCount(A.u.id) === before, "remove_comp of a home that isn't a comparable → refused, nothing stored", r);
r = await revise(A, v3, [{ op: "add_comp", mls: "X1000009" }]); const v4 = r.doc && r.doc.id;
ok(r.ok && comps(r).indexOf("21 Willow Crescent") >= 0 && r.comparables.filter((c) => c.address === "21 Willow Crescent")[0].added === true && r.comparables.filter((c) => c.address === "21 Willow Crescent")[0].in_figures && sameFigures(r.stats, recompute(v4)), "add_comp by MLS® (sold, 1.6 km) → in the comparables and in the figures, recomputed", r.stats);
ok(/21 Willow Crescent \(added by the agent\)/.test(pdf(v4).text), "the added comparable is marked 'added by the agent' in the PDF");
before = docCount(A.u.id);
const refusals = [["X9999999", /isn't in the MLS® feed/], ["X1000013", /still for sale/], ["X1000012", /km from the home/], ["X1000014", /lease/], ["X1000015", /months ago/], ["X1000001", /the home itself/]];
for (const [mls, re] of refusals) { const rr = await revise(A, v4, [{ op: "add_comp", mls }]); ok(!rr.ok && re.test(rr.error), "add_comp " + mls + " refused: " + re.source.replace(/\\/g, ""), rr); }
ok(docCount(A.u.id) === before, "no refused add_comp stored anything");
r = await revise(A, v4, [{ op: "remove_comp", mls: "X1000006" }, { op: "add_comp", mls: "X1000013" }]);
ok(!r.ok && /still for sale/.test(r.error) && docCount(A.u.id) === before && comps({ comparables: stateOf(v4).sel.comps }).indexOf("9 Oak Avenue") >= 0, "atomic: one refused change in a list → nothing stored, the valid change not applied either", r);
r = await revise(A, v4, [{ op: "set_radius_km", km: 3.5 }]); const v5 = r.doc && r.doc.id;
ok(r.ok && r.selection.reach_label === "within 3.5 km" && r.comparables.every((c) => c.km == null || c.km <= 3.5 || c.added) && comps(r).indexOf("25 Hemlock Place") >= 0 && comps(r).indexOf("3 Birch Way") < 0 && comps(r).indexOf("5 Cedar Court") < 0 && comps(r).indexOf("21 Willow Crescent") >= 0 && sameFigures(r.stats, recompute(v5)), "set_radius_km 3.5 → comparables re-picked within 3.5 km (3.1 km sale now in), earlier removals and additions kept, figures recomputed", { c: comps(r), sel: r.selection });
r = await revise(A, v5, [{ op: "set_radius_km", km: 1 }]); const v5b = r.doc && r.doc.id;
ok(r.ok && r.comparables.filter((c) => !c.added).every((c) => c.km <= 1) && comps(r).indexOf("25 Hemlock Place") < 0 && sameFigures(r.stats, recompute(v5b)), "set_radius_km 1 → nothing beyond 1 km except the agent's own addition; never widened", comps(r));
r = await revise(A, v5, [{ op: "set_date_window_months", months: 2 }]); const v6 = r.doc && r.doc.id;
{ const cut = new Date(now - Math.round(2 * 30.4) * DAY).toISOString().slice(0, 10), st6 = v6 && stateOf(v6);
  ok(r.ok && st6.sel.months === 2 && st6.sel.comps.filter((l) => l.in_window && !l.added).every((l) => l.sold_date >= cut) && !comps(r).some((a) => a === "9 Oak Avenue" || a === "13 Spruce Lane") && sameFigures(r.stats, recompute(v6)), "set_date_window_months 2 → only sales of the last 2 months in the figures, not widened to 12, recomputed", { months: st6 && st6.sel.months, c: comps(r) }); }
const narBefore = NET.narrative;
r = await revise(A, v5, [{ op: "set_price_range", low: "$720K", high: 760000 }]); const v7 = r.doc && r.doc.id;
{ const p7 = pdf(v7), s5 = stateOf(v5);
  ok(r.ok && sameFigures(r.stats, recompute(v5)) && r.stats.range_low === recompute(v5).range_low && NET.narrative === narBefore, "set_price_range keeps every computed figure (no re-pick, no new narrative)", r.stats);
  ok(/Agent's opinion of price \(not computed\)/.test(p7.text) && /\$720,000 – \$760,000/.test(p7.text) && p7.text.indexOf("$" + Number(s5 && recompute(v5).range_low).toLocaleString("en-CA")) >= 0 && /is not computed from the sales above/.test(p7.text), "the agent's range shows labelled as their opinion, next to the computed range (both in the PDF)", p7.text.slice(0, 500)); }
r = await revise(A, v7, [{ op: "set_subject_facts", beds: 4, sqft: 2100, notes: "New furnace in 2025" }]); const v8 = r.doc && r.doc.id;
{ const p8 = pdf(v8); ok(r.ok && /Bedrooms \(agent-provided\) 4/.test(p8.text) && /Approx\. size \(agent-provided\) 2,100 sq ft/.test(p8.text) && /Agent's notes New furnace in 2025/.test(p8.text) && !/Notes \(agent-provided\)/.test(p8.text) && stateOf(v8).sel.subject.beds === 4 && sameFigures(r.stats, recompute(v8)) && /\$720,000 – \$760,000/.test(p8.text), "set_subject_facts → beds/size labelled agent-provided, notes in their own 'Agent's notes' block, comparables re-ranked for 4 beds, agent range carried over", p8.text.slice(0, 600)); }
const rwBefore = NET.rewrite;
r = await revise(A, v8, [{ op: "edit_text", target: "summary", text: "mention the new roof" }]); const v9 = r.doc && r.doc.id;
ok(r.ok && /new roof/.test(pdf(v9).text) && NET.rewrite === rwBefore + 1 && sameFigures(r.stats, recompute(v9)), "edit_text summary → reworded by the writer, figures untouched", r.changes_text);
MODE.rewrite = "invent"; before = docCount(A.u.id);
r = await revise(A, v9, [{ op: "edit_text", target: "summary", text: "say the roof is new" }]);
ok(!r.ok && /aren't in the CMA's facts \(\$999,000\)/.test(r.error) && docCount(A.u.id) === before, "edit_text: a rewrite that invents a number ($999,000) is refused, nothing stored", r);
MODE.rewrite = "good";
{ const rw0 = NET.rewrite, nr0 = NET.narrative;
r = await revise(A, v9, [{ op: "edit_text", target: "notes", text: "the roof was replaced in 2025 and the basement is finished" }]); }
const v10 = r.doc && r.doc.id;
ok(r.ok && /Agent's notes the roof was replaced in 2025 and the basement is finished/.test(pdf(v10).text) && !/Per the agent/.test(pdf(v10).text) && /new roof/.test(pdf(v10).text), "edit_text notes → shown exactly as written in the 'Agent's notes' block (no model rewording); the reworded summary stays", r.changes_text);
MODE.narrative = "lie";
r = await revise(A, v10, [{ op: "remove_comp", address: "7 Maple Drive" }]); const v11 = r.doc && r.doc.id;
ok(r.ok && pdf(v11).text.indexOf("1,234,567") < 0 && pdf(v11).text.indexOf("999,999") < 0 && /new roof/.test(pdf(v11).text), "a regenerated narrative that invents numbers loses those paragraphs (plain wording used); the agent's summary edit is re-applied", pdf(v11).text.slice(0, 300));
MODE.narrative = "good";

/* ---------- 7. strict schema, ownership, idempotency, ordering, tool card ---------- */
for (const [bad, why] of [[[{ op: "set_everything", km: 2 }], /isn't a change I can make/], [[{ op: "set_radius_km", km: 2, months: 3 }], /fields it doesn't take: months/], [[{ op: "set_radius_km", km: 90 }], /between 0.2 and 25 km/], [[{ op: "set_price_range", low: 800000, high: 700000 }], /low first/], [[{ op: "add_comp", address: "3 Birch Way" }], /fields it doesn't take: address/], [[{ op: "edit_text", target: "pricing", text: "x" }], /only the summary or the notes/], [[], /Say what to change/]]) {
  const rr = await revise(A, v11, bad); ok(!rr.ok && why.test(rr.error), "strict schema refuses " + JSON.stringify(bad).slice(0, 70), rr); }
before = docCount(A.u.id);
r = await revise(O, v11, [{ op: "set_price_range", low: 700000, high: 750000 }]);
ok(!r.ok && /isn't one of yours/.test(r.error), "another tenant's user can't revise the CMA", r);
r = await revise(M, v11, [{ op: "set_price_range", low: 700000, high: 750000 }]);
ok(!r.ok && /isn't one of yours/.test(r.error) && docCount(M.u.id) === 0 && docCount(A.u.id) === before, "a teammate in the same tenant can't revise it either (ownership = tenant AND user)", r);
r = await B.agCmaRevise(env, O.t, O.u, { address: "12 Elm Street", changes: [{ op: "set_price_range", low: 700000, high: 750000 }] });
ok(!r.ok && /no CMA for 12 Elm Street/.test(r.error), "by address, another user only ever finds their own CMAs", r);
before = docCount(A.u.id);
r = await revise(A, v11, [{ op: "set_price_range", low: 720000, high: 760000 }]);
ok(r.ok && r.unchanged === true && docCount(A.u.id) === before && r.doc.id === v11, "idempotent: the same price range again → no new version", r);
r = await revise(A, v4, [{ op: "set_radius_km", km: 3.5 }]);
ok(r.ok && r.unchanged === true && r.doc.id === v5 && docCount(A.u.id) === before, "idempotent: re-running v4 → radius 3.5 returns the existing v5, no duplicate", r);
r = await revise(A, v11, [{ op: "remove_comp", address: "7 Maple Drive" }]);
ok(r.ok && r.unchanged === true && docCount(A.u.id) === before, "idempotent: removing an already-removed comparable changes nothing", r);
r = await B.agCmaRevise(env, A.t, A.u, { address: "12 Elm St", changes: [{ op: "set_price_range", low: 725000, high: 765000 }] }); const v12 = r.doc && r.doc.id;
ok(r.ok && r.parent_id === v12 - 1 && r.version === 13, "by address → the newest CMA for that home is revised (version numbers keep counting up)", { parent: r.parent_id, v: r.version });
{ const list = await B.agDocList(env, A.u, null, null), cmas = list.filter((d) => d.kind === "cma");
  ok(cmas[0].id === v12 && cmas[0].version === 13 && cmas.every((d, i) => i === 0 || d.id < cmas[i - 1].id), "Documents list: newest version first", cmas.slice(0, 3).map((d) => [d.id, d.version])); }
{ const key = "nrgl_" + "a".repeat(32); await B.agConnectionSave(env, A.t, { id: null }, "website", { credentials: { key }, account: "site", scopes: await B.agSha256("lead:" + key), meta: { label: "site" } });
  const u = new URL("https://app.nrgtech.ca/api/leads/documents?address=" + encodeURIComponent("12 Elm Street") + "&limit=5");
  const res = await B.agDocsBridge(new Request(u.toString(), { headers: { authorization: "Bearer " + key } }), env, u, "/api/leads/documents"), d = await res.json();
  ok(d.ok && d.documents[0].id === v12 && d.documents[1].id < v12 && d.documents.every((x) => x.kind === "cma") && Object.keys(d.documents[0]).sort().join(",") === "address,bytes,clientEmail,clientName,contentType,createdAt,id,kind,oihInquiryId,title", "OIH documents bridge lists the newest version first, unchanged (same 10 fields the journey pins)", d.documents && d.documents.slice(0, 3)); }
cards = [];
const t2 = await B.agRunTool(env, A.u, "cma_revise", { document_id: v12, changes: [{ op: "remove_comp", mls: "X1000011" }] }, cards);
ok(t2.ok && t2.version === 14 && t2.previous_document_id === v12 && /removed 25 Hemlock Place/.test(t2.changes) && /version N/.test(t2.reply_rule) && cards[0] && cards[0].type === "document" && cards[0].doc.version === 14 && /removed 25 Hemlock Place/.test(cards[0].revised) && cards[0].comparables.every((c) => c.url && /mlsId=\d+$/.test(c.url)), "chat tool cma_revise (hook H4): document card for the new version + one 'Revised' line + linked comparables", { t2, card: cards[0] && { v: cards[0].doc.version, rev: cards[0].revised } });
cards = [];
const t3 = await B.agRunTool(env, A.u, "cma_revise", { document_id: v12, changes: [{ op: "add_comp", mls: "X1000013" }] }, cards);
ok(t3.error && /still for sale/.test(t3.error) && cards.length === 0, "chat tool: a refused change returns the plain reason and no card", t3);
/* a CMA made before revisions existed (no spec._cma): rebuilt from the feed, then changed */
{ const st = stateOf(v1), legacyRow = q1("SELECT * FROM ag_documents WHERE id = ?", v1), spec = JSON.parse(legacyRow.spec_json); delete spec._cma;
  const ins = sqlite.prepare("INSERT INTO ag_documents (tenant_id, user_id, client_id, kind, title, format, key, size, spec_json, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)").run(A.t.id, A.u.id, null, "cma", "CMA – 12 Elm Street, Ottawa", "pdf", legacyRow.key, legacyRow.size, JSON.stringify(spec), new Date().toISOString());
  const lid = Number(ins.lastInsertRowid); const rr = await revise(A, lid, [{ op: "set_price_range", low: 700000, high: 740000 }]);
  ok(st && rr.ok && rr.version === 2 && /picked again from today's feed/.test(rr.changes_text) && sameFigures(rr.stats, recompute(rr.doc.id)), "a CMA from before this feature (no stored comparables) is revised after re-picking from the feed, and says so", rr.changes_text || rr.error); }
/* ---------- 8. docs bridge all=1 (the OIH admin's "NRG Agent" tab) ---------- */
{ const keyA = "nrgl_" + "a".repeat(32), keyO = "nrgl_" + "b".repeat(32);
  await B.agConnectionSave(env, O.t, { id: null }, "website", { credentials: { key: keyO }, account: "site-o", scopes: await B.agSha256("lead:" + keyO), meta: { label: "site-o" } });
  const mc = []; await B.agRunTool(env, M.u, "cma_report", { address: "12 Elm Street, Ottawa" }, mc); /* a teammate's document: same tenant, other user */
  const oc = []; await B.agRunTool(env, O.u, "cma_report", { address: "12 Elm Street, Ottawa" }, oc); /* another tenant's document */
  const bridge = async (key, qs) => { const u = new URL("https://app.nrgtech.ca/api/leads/documents" + qs); const res = await B.agDocsBridge(new Request(u.toString(), { headers: { authorization: "Bearer " + key } }), env, u, "/api/leads/documents"); return { status: res.status, d: await res.json() }; };
  const tenantIds = q("SELECT id FROM ag_documents WHERE tenant_id = ? ORDER BY id DESC", A.t.id).map((x) => x.id), oIds = q("SELECT id FROM ag_documents WHERE tenant_id = ?", O.t.id).map((x) => x.id);
  const all = await bridge(keyA, "?all=1&limit=100"), ids = all.d.documents ? all.d.documents.map((x) => x.id) : [];
  ok(all.status === 200 && ids.length === Math.min(100, tenantIds.length) && ids.join(",") === tenantIds.slice(0, 100).join(",") && ids.indexOf(mc[0].doc.id) >= 0, "bridge all=1: every document of the tenant (both users, every kind), newest first", { n: ids.length, want: tenantIds.length });
  ok(!ids.some((id) => oIds.indexOf(id) >= 0) && oIds.length > 0, "bridge all=1: another tenant's documents never appear", { oIds });
  { const o = await bridge(keyO, "?all=1"); ok(o.d.ok && o.d.documents.length === oIds.length && o.d.documents.every((x) => oIds.indexOf(x.id) >= 0), "bridge all=1 with the other tenant's key: only its own documents", o.d.documents && o.d.documents.map((x) => x.id)); }
  const top = all.d.documents.filter((x) => x.id === v12)[0];
  ok(top && Object.keys(top).sort().join(",") === "address,bytes,clientEmail,clientName,contentType,createdAt,id,kind,oihInquiryId,parent_id,title,version" && top.version === 13 && top.parent_id === v12 - 1 && /^12 Elm Street/.test(top.address), "bridge all=1 rows: the 10 agreed fields + version + parent_id", top);
  const walk = []; let cur = "", pages = 0, overlap = false;
  for (;;) { const pg = await bridge(keyA, "?all=1&limit=4" + cur); pages++; pg.d.documents.forEach((x) => { if (walk.indexOf(x.id) >= 0) overlap = true; walk.push(x.id); }); if (!pg.d.next_before) break; cur = "&before=" + pg.d.next_before; if (pages > 50) break; }
  ok(!overlap && walk.join(",") === tenantIds.join(",") && pages === Math.ceil(tenantIds.length / 4), "bridge all=1 paging (limit 4, before cursor): every document exactly once, in order, next_before null on the last page", { pages, n: walk.length, want: tenantIds.length });
  const exact = await bridge(keyA, "?all=1&limit=" + tenantIds.length), less = await bridge(keyA, "?all=1&limit=" + (tenantIds.length - 1));
  const tail = less.d.next_before ? await bridge(keyA, "?all=1&limit=" + (tenantIds.length - 1) + "&before=" + less.d.next_before) : null;
  ok(exact.d.next_before === null && exact.d.documents.length === tenantIds.length && less.d.next_before === tenantIds[tenantIds.length - 2] && tail && tail.d.documents.length === 1 && tail.d.documents[0].id === tenantIds[tenantIds.length - 1] && tail.d.next_before === null, "bridge all=1 paging boundary: limit = total → no next page; limit = total - 1 → one more row, then none", { exact: exact.d.next_before, less: less.d.next_before, tail: tail && tail.d });
  const big = await bridge(keyA, "?all=1&limit=500"), dflt = await bridge(keyA, "?all=1");
  ok(big.d.documents.length === Math.min(100, tenantIds.length) && dflt.d.documents.length === Math.min(50, tenantIds.length), "bridge all=1 limit: default 50, max 100", { big: big.d.documents.length, dflt: dflt.d.documents.length, total: tenantIds.length });
  const wins = await bridge(keyA, "?all=1&address=" + encodeURIComponent("99 Nowhere Street") + "&email=nobody%40example.com&limit=100");
  ok(wins.d.documents.length === ids.length && "next_before" in wins.d, "bridge: all=1 wins over email/address", wins.d.documents.length);
  const byAddr = await bridge(keyA, "?address=" + encodeURIComponent("12 Elm Street")), byMail = await bridge(keyA, "?email=" + encodeURIComponent(A.u.email)), none = await bridge(keyA, "");
  ok(byAddr.d.ok && byAddr.d.documents.length > 0 && byAddr.d.documents.every((x) => Object.keys(x).length === 10 && !("version" in x)) && !("next_before" in byAddr.d) && byMail.d.ok && byMail.d.documents.every((x) => Object.keys(x).length === 10) && none.status === 400, "bridge old modes unchanged: address and email keep the 10 fields, no cursor; no params → 400", { a: byAddr.d.documents && byAddr.d.documents[0], s: none.status });
  ok(q("SELECT COUNT(*) AS c FROM ag_events WHERE type = 'docs_bridge' AND detail LIKE '%· all%'")[0].c >= pages, "bridge all=1 calls are logged as docs_bridge events"); }
/* ---------- 9. QA 2026-11-29 fixes: strict text guard, add_comp type/window, double tap, convert chain, data date ---------- */
const capReset = () => sqlite.prepare("UPDATE ag_documents SET created_at = '2026-01-01T00:00:00.000Z' WHERE user_id = ?").run(A.u.id); /* the harness makes more than 25 documents in a day; the cap check itself is section 9's last block */
capReset();
{ const facts = JSON.stringify({ current: "The 7 sold homes within 1 km of the home in Kanata - Bridlewood range from $681,000 to $768,000.", figures: { stats: { n: 7, median: 712000, range_low: 695000, range_high: 735000 }, selection: { district: "Kanata - Bridlewood" } } });
  const probe = (out, words) => B.agCmaTextProblems(out, facts, words);
  ok(probe("Recent sales support a list price of $900,000.", "say the market supports $900,000").length > 0 && probe("Recent sales support a list price of $900K.", "say the market supports $900K").length > 0, "QA B1 probe: a price from the agent's own words is refused in model text ($900,000 and $900K)");
  ok(probe("This appraisal confirms the home's market value.", "make it warmer").indexOf("appraisal wording") >= 0 && probe("It is an opinion of value, not an appraisal.", "x").length === 0, "QA S4 probe: appraisal wording refused; 'not an appraisal' allowed");
  ok(probe("Buyers here are paying around nine hundred thousand dollars.", "make it warmer").length >= 2, "QA S4 probe: spelled-out money refused", probe("Buyers here are paying around nine hundred thousand dollars.", "x"));
  ok(probe("Prices here track closely with Westboro and the Glebe.", "make it warmer").join(",") === "Westboro,Glebe" && probe("Sales in Kanata - Bridlewood stay steady.", "x").length === 0, "QA S4 probe: neighbourhoods not in the facts refused; the CMA's own district allowed", probe("Prices here track closely with Westboro and the Glebe.", "x"));
  ok(probe("A price of $999,000 is achievable.", "make it warmer").length > 0 && probe("The median was $712,000.", "x").length === 0, "QA control probe: an invented $999,000 refused; a computed figure allowed");
  ok(probe("The roof was replaced in 2022 and 3 rooms were painted.", "new roof in 2022, 3 rooms painted").length === 0 && probe("The roof cost $2,022.", "new roof in 2022").length > 0 && probe("86 groups came through.", "86 groups came through").length > 0, "guard: the agent's year and small count pass only when not shaped like money; a larger count does not");
  for (const words of ["say the market supports $900,000", "say it's worth 900K", "mention nine hundred thousand", "add that it should list at 905000"]) { const c = B.agCmaChangesClean([{ op: "edit_text", target: "summary", text: words }]); ok(c.errors.length === 1 && c.errors[0] === B.AG_CMA_PRICE_ASK, "edit_text asking for a price (" + words + ") → exactly: " + B.AG_CMA_PRICE_ASK, c.errors); }
  const env0 = { DB: { prepare: () => ({ bind: function() { return this; }, first: async () => null, all: async () => ({ results: [] }) }) } };
  for (const tpl of ["http://homes.example.ca/search?mlsId={mlsId}", "javascript:alert(1)//{mlsId}", "https://homes.example.ca/search?mlsId={mlsId}&x=\"onmouseover", "https://homes.example.ca/search?id=123"]) { let v; try { v = await B.agCmaSiteTemplate(env0, { id: 1 }, { meta: { listing_url: tpl } }); } catch (e) { v = "THREW"; } ok(v === null, "QA link probe: template " + JSON.stringify(tpl).slice(0, 60) + " → no link", v); } }
let latest = q1("SELECT id FROM ag_documents WHERE user_id = ? AND kind = 'cma' ORDER BY id DESC LIMIT 1", A.u.id).id;
{ const rwN = NET.rewrite, n1 = docCount(A.u.id);
  const r1 = await revise(A, latest, [{ op: "edit_text", target: "summary", text: "say the market supports $900,000" }]);
  ok(!r1.ok && r1.error.indexOf(B.AG_CMA_PRICE_ASK) >= 0 && NET.rewrite === rwN && docCount(A.u.id) === n1, "QA B1 through revise: a price request in edit_text is refused with the set_price_range steer, no model call, nothing stored", r1);
  MODE.rewrite = "echo";
  const r2 = await revise(A, latest, [{ op: "edit_text", target: "summary", text: "say that 86 groups came through the open house" }]);
  ok(!r2.ok && /86/.test(r2.error) && docCount(A.u.id) === n1, "edit_text: a number only the agent gave (86) can't enter model text", r2);
  const r3 = await revise(A, latest, [{ op: "edit_text", target: "summary", text: "mention the new roof from 2022" }]);
  ok(r3.ok && /new roof from 2022/.test(pdf(r3.doc.id).text), "edit_text: the agent's year (2022, not money) may stay", r3.error || r3.changes_text);
  MODE.rewrite = "good"; latest = r3.doc.id; }
{ const n1 = docCount(A.u.id);
  const t1x = await revise(A, latest, [{ op: "add_comp", mls: "X1000018" }]);
  ok(!t1x.ok && /townhouse home, and this CMA compares detached homes/.test(t1x.error) && docCount(A.u.id) === n1, "QA S1: add_comp of a townhouse to a detached CMA is refused (same type class rules)", t1x);
  const w1 = await revise(A, latest, [{ op: "add_comp", mls: "X1000017" }]);
  ok(!w1.ok && /outside this CMA's 6-month window/.test(w1.error) && /set_date_window_months \(up to 24\)/.test(w1.error), "QA S1: add_comp of a sale outside the window is refused and says how to widen it", w1);
  const w2 = await revise(A, latest, [{ op: "set_date_window_months", months: 12 }, { op: "add_comp", mls: "X1000017" }]);
  ok(w2.ok && comps(w2).indexOf("15 Older Street") >= 0 && w2.comparables.filter((c) => c.address === "15 Older Street")[0].in_figures && stateOf(w2.doc.id).sel.months === 12, "after widening to 12 months the same sale is in, and in the figures", w2.error || comps(w2));
  latest = w2.doc.id; }
{ const n1 = docCount(A.u.id), ch = [{ op: "set_price_range", low: 731000, high: 771000 }];
  MODE.putDelay = 40; /* the file write takes a while (as R2 does), so both requests are past their duplicate check before either row exists: a real overlap */
  const [a, b] = await Promise.all([revise(A, latest, ch), revise(A, latest, ch)]);
  const ids = [a, b].map((x) => x.doc && x.doc.id);
  ok(a.ok && b.ok && ids[0] === ids[1] && docCount(A.u.id) === n1 + 1 && [a, b].filter((x) => x.unchanged).length === 1, "QA S2 (P1): a double tap makes ONE new version; the second request returns it", { a: [a.ok, a.version, ids[0], a.unchanged], b: [b.ok, b.version, ids[1], b.unchanged], added: docCount(A.u.id) - n1 });
  const base = ids[0], n2 = docCount(A.u.id);
  const [c, d] = await Promise.all([revise(A, base, [{ op: "set_price_range", low: 740000, high: 780000 }]), revise(A, base, [{ op: "remove_comp", address: "14 Elm Street" }])]);
  const dup = q("SELECT root_id, version, format, COUNT(*) AS n FROM ag_documents WHERE root_id IS NOT NULL GROUP BY root_id, version, format HAVING n > 1");
  ok(dup.length === 0 && (c.ok || d.ok) && docCount(A.u.id) - n2 === [c, d].filter((x) => x.ok && !x.unchanged).length && [c, d].every((x) => x.ok || /saved at the same moment/.test(x.error)), "QA S2 (P2): two different simultaneous revisions never share a version number", { dup, c: c.ok ? c.version : c.error, d: d.ok ? d.version : d.error });
  MODE.putDelay = 0; { const keys = new Set(q("SELECT key FROM ag_documents").map((x) => x.key)), orphans = [...BLOBS.keys()].filter((k) => !keys.has(k)); ok(orphans.length === 0, "the losing write of a double tap leaves no orphan file in storage", orphans); }
  latest = q1("SELECT id FROM ag_documents WHERE user_id = ? AND kind = 'cma' ORDER BY id DESC LIMIT 1", A.u.id).id; }
{ const v2row = q1("SELECT id, version, parent_id FROM ag_documents WHERE id = ?", v2), root = v1;
  const cv = await B.agDocConvert(env, A.t, A.u, v2, "docx"), crow = cv.doc && q1("SELECT version, parent_id, root_id, format FROM ag_documents WHERE id = ?", cv.doc.id);
  ok(cv.ok && crow.version === 2 && crow.parent_id === v1 && crow.root_id === root && crow.format === "docx", "QA S3 (P3): a converted copy keeps version 2, its parent and its chain", crow);
  const n1 = docCount(A.u.id), cv2 = await B.agDocConvert(env, A.t, A.u, v2, "docx");
  ok(cv2.ok && cv2.doc.id === cv.doc.id && docCount(A.u.id) === n1, "converting the same version to the same format again returns the existing copy");
  const maxV = q1("SELECT MAX(version) AS v FROM ag_documents WHERE id = ? OR root_id = ?", root, root).v;
  const rc = await revise(A, cv.doc.id, [{ op: "set_price_range", low: 701000, high: 741000 }]);
  ok(rc.ok && rc.version === maxV + 1 && rc.parent_id === cv.doc.id && rc.doc.format === "docx", "QA S3: revising the converted copy continues the chain (version " + (maxV + 1) + ", never a second 'version 1/2')", { got: rc.version, want: maxV + 1, err: rc.error });
  const c1 = await B.agDocConvert(env, A.t, A.u, v1, "docx"), c1row = c1.doc && q1("SELECT version, root_id FROM ag_documents WHERE id = ?", c1.doc.id);
  const r1 = c1.ok ? await revise(A, c1.doc.id, [{ op: "set_radius_km", km: 3 }]) : null;
  ok(c1.ok && c1row.version === 1 && c1row.root_id === v1 && r1 && r1.ok && r1.version === maxV + 2, "QA S3 (P3b): a converted first version stays in the same chain; its revision is the next number, not a second version 2", { c1row, v: r1 && (r1.version || r1.error) });
  const key = "nrgl_" + "a".repeat(32), u = new URL("https://app.nrgtech.ca/api/leads/documents?all=1&limit=100"), res = await B.agDocsBridge(new Request(u.toString(), { headers: { authorization: "Bearer " + key } }), env, u, "/api/leads/documents"), d = await res.json();
  const conv = d.documents && d.documents.filter((x) => x.id === cv.doc.id)[0];
  ok(conv && conv.version === 2 && conv.parent_id === v1, "bridge all=1 reports the converted copy as version 2 (not 1)", conv); }
capReset();
{ const tz = "America/Toronto", today = new Date().toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: tz });
  const row0 = q1("SELECT id, spec_json FROM ag_documents WHERE user_id = ? AND kind = 'cma' AND format = 'pdf' ORDER BY id DESC LIMIT 1", A.u.id), sp = JSON.parse(row0.spec_json);
  sp._cma.data_label = "January 5, 2026"; sp._cma.data_iso = "2026-01-05"; sqlite.prepare("UPDATE ag_documents SET spec_json = ? WHERE id = ?").run(JSON.stringify(sp), row0.id);
  const r1 = await revise(A, row0.id, [{ op: "set_price_range", low: 702000, high: 742000 }]), t1 = r1.ok ? pdf(r1.doc.id).text : "";
  ok(r1.ok && /Comparables as of January 5, 2026\./.test(t1) && /\) as of January 5, 2026;/.test(t1) && t1.indexOf(") as of " + today + ";") < 0, "QA S6: a revision without a re-pick shows the ORIGINAL pull date ('Comparables as of January 5, 2026'), never today's", r1.ok ? (t1.match(/as of [A-Z][a-z]+ \d+, \d{4}/g) || []) : r1);
  const r2 = await revise(A, r1.doc.id, [{ op: "set_radius_km", km: 2.7 }]), t2 = r2.ok ? pdf(r2.doc.id).text : "";
  ok(r2.ok && t2.indexOf("Comparables as of " + today + ".") >= 0 && t2.indexOf("January 5, 2026") < 0, "QA S6: a re-pick (radius) pulls again and shows the new date", (t2.match(/as of [A-Z][a-z]+ \d+, \d{4}/g) || [])); }
{ const before = NET.narrative, fb = NET.feed, lat = q1("SELECT id FROM ag_documents WHERE user_id = ? AND kind = 'cma' ORDER BY id DESC LIMIT 1", A.u.id).id;
  for (let i = 0; i < 30; i++) sqlite.prepare("INSERT INTO ag_documents (tenant_id, user_id, kind, title, format, key, size, created_at) VALUES (?,?,?,?,?,?,?,?)").run(A.t.id, A.u.id, "report", "filler", "html", "docs/x/filler" + i, 1, new Date().toISOString());
  const rc = await revise(A, lat, [{ op: "set_radius_km", km: 1.9 }]);
  ok(!rc.ok && /documents today/.test(rc.error) && NET.narrative === before && NET.feed === fb, "QA N1: past the daily cap a revise is refused before any feed or model call", { err: rc.error, feed: NET.feed - fb, nar: NET.narrative - before });
  sqlite.prepare("DELETE FROM ag_documents WHERE title = 'filler'").run(); }
/* ---------- 10. QA R1: the two-step price route through the agent's notes ---------- */
capReset();
{ const n1 = docCount(A.u.id), lat = q1("SELECT id FROM ag_documents WHERE user_id = ? AND kind = 'cma' AND format = 'pdf' ORDER BY id DESC LIMIT 1", A.u.id).id;
  for (const notes of ["Seller is confident the market supports $900,000", "seller thinks nine hundred thousand is fair", "a seven-figure home", "worth 905000 to them", "they want 900K"]) {
    const rr = await revise(A, lat, [{ op: "set_subject_facts", notes }]); ok(!rr.ok && rr.error.indexOf(B.AG_CMA_PRICE_ASK) >= 0 && docCount(A.u.id) === n1, "R1: set_subject_facts notes with a price (" + notes + ") → refused with the set_price_range steer", rr); }
  const rn = await revise(A, lat, [{ op: "edit_text", target: "notes", text: "list it at $900K" }]);
  ok(!rn.ok && rn.error.indexOf(B.AG_CMA_PRICE_ASK) >= 0, "R1: edit_text notes with a price → refused the same way", rn);
  const fd = NET.feed, rc = await B.agCmaCreate(env, A.t, A.u, { address: "12 Elm Street, Ottawa", notes: "Seller wants $900,000" });
  ok(!rc.ok && rc.error.indexOf(B.AG_CMA_PRICE_ASK) >= 0 && NET.feed === fd, "R1: cma_report with a price in its notes → refused before any feed call", rc); }
{ /* a version whose notes hold a price anyway (made before this fix): the notes must never become a fact for the writer or the narrative */
  const row0 = q1("SELECT id, spec_json FROM ag_documents WHERE user_id = ? AND kind = 'cma' AND format = 'pdf' ORDER BY id DESC LIMIT 1", A.u.id), sp = JSON.parse(row0.spec_json);
  sp._cma.rev.facts.notes = "Seller is confident the market supports $900,000"; sp._cma.sig = "injected"; sqlite.prepare("UPDATE ag_documents SET spec_json = ? WHERE id = ?").run(JSON.stringify(sp), row0.id);
  MODE.rewrite = "price900"; const n1 = docCount(A.u.id);
  const ra = await revise(A, row0.id, [{ op: "edit_text", target: "summary", text: "make it warmer and mention the seller's confidence" }]);
  ok(!ra.ok && /\$900,000/.test(ra.error) && docCount(A.u.id) === n1, "R1 two-step (notes → reword): the writer's '$900,000' is refused even though the notes hold it", ra);
  ok(NET.lastRewrite && !/900,?000|confident/.test(JSON.stringify(NET.lastRewrite)) && !NET.lastRewrite.figures.subject.notes, "R1: the rewrite request never carries the agent's notes", NET.lastRewrite && NET.lastRewrite.figures && NET.lastRewrite.figures.subject);
  MODE.rewrite = "good"; MODE.narrative = "price900";
  const rb = await revise(A, row0.id, [{ op: "set_radius_km", km: 2.2 }]);
  const spB = rb.ok ? JSON.parse(q1("SELECT spec_json FROM ag_documents WHERE id = ?", rb.doc.id).spec_json) : null, model = spB ? JSON.stringify(spB.sections.filter((x) => x.heading !== "Subject property")) : "";
  ok(rb.ok && model.indexOf("900,000") < 0 && NET.lastNarrative && !/900,?000|confident/.test(JSON.stringify(NET.lastNarrative)) && NET.lastNarrative.subject.notes === undefined, "R1 two-step (notes → re-pick → narrative): the narrative never sees the notes, and its '$900,000' is dropped by the guard", rb.ok ? { lastNarrativeSubject: NET.lastNarrative.subject } : rb);
  ok(rb.ok && /Agent's notes Seller is confident the market supports \$900,000/.test(pdf(rb.doc.id).text) && (pdf(rb.doc.id).text.match(/900,000/g) || []).length === 1, "R1: an old note appears only verbatim, once, in its Agent's notes block", (pdf(rb.doc.id).text.match(/.{40}900,000.{20}/g) || []));
  MODE.narrative = "good";
  const ch = await B.agDocConvert(env, A.t, A.u, rb.doc.id, "html"), html = ch.ok ? fileOf(ch.doc.id).toString("utf8") : "";
  ok(ch.ok && /<h3>Agent(&#39;|&#x27;|&apos;|')s notes<\/h3><p>Seller is confident the market supports \$900,000<\/p>/.test(html), "R1: the HTML version shows the notes verbatim in the same labelled block", (html.match(/.{30}notes<\/h3>.{60}/) || [])[0]); }
{ const rw0 = NET.rewrite, nr0 = NET.narrative, lat = q1("SELECT id FROM ag_documents WHERE user_id = ? AND kind = 'cma' AND format = 'pdf' ORDER BY id DESC LIMIT 1", A.u.id).id;
  const rr = await revise(A, lat, [{ op: "set_subject_facts", notes: "Furnace replaced in 2024; finished basement" }]);
  ok(rr.ok && NET.rewrite === rw0 && NET.narrative === nr0 && /Agent's notes Furnace replaced in 2024; finished basement/.test(pdf(rr.doc.id).text), "R1: a notes change costs no model call and shows exactly as typed", { ok: rr.ok, rewrite: NET.rewrite - rw0, narrative: NET.narrative - nr0 }); }
if (process.env.CMA_HOOK_TREE) { const tree = process.env.CMA_HOOK_TREE, files = { 1: "b0_agent_app.js", 2: "b0_agent_app.js", 3: "b0_agent_app.js", 4: "b0_agent_app.js", 5: "b0_agent_app.js", 9: "b0_agent_app.js", 6: "b0_agent_client.js" }, counts = [];
  Object.keys(files).forEach((n) => { const txt = fs.readFileSync(path.join(tree, files[n]), "utf8"); hookPairs(Number(n)).forEach(([f]) => counts.push("H" + n + ":" + (txt.split(f).length - 1))); });
  ok(counts.every((c) => /:1$/.test(c)), "hook anchors on the tree in CMA_HOOK_TREE (" + path.basename(tree) + "): each occurs exactly once", counts); }
ok(NET.blocked.length === 0, "no network call left the harness", NET.blocked.slice(0, 3));

console.log("\n" + (fails ? fails + " FAILED, " : "ALL PASSED, ") + passes + " passed (" + (passes + fails) + " checks)" + (process.env.CMA_MUTANT ? " [mutant " + process.env.CMA_MUTANT + "]" : ""));
process.exit(fails ? 1 : 0);
