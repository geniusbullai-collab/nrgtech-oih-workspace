// Seller automations eval (2026-11-24, ai-model). Real model calls on SYNTHETIC data only, against the module's own prompt constants,
// model ids, parameters, JSON handling and guard functions in src/b0_showings.js (read, never edited by this script).
//
//   (a) extraction  Haiku 5.5 on the 14 synthetic ShowingTime HTML fixtures (+ eval-only variants in ./fixtures), scored field by field
//                   against the expected JSON, then the module's verifier (agShowVerify): rejections, false rejections, false accepts.
//   (b) F1 opener   REMOVED 2026-11-29: the feedback note is Narges's fixed text (spec §4), no model call; --parts b only prints that.
//   (c) F2 narrative Sonnet 5.5 (thinking between_tools, effort medium, exactly as agShowModel sends it) on 3 report inputs built by the
//                   module's own agShowReportFacts (fake in-memory DB rows, injected feed + market), with Haiku 5.5 as the control.
//   (g) guard unit cases, offline: crafted outputs with known violations run through both guards (caught / missed).
//
// Build: b0_showings.js + callClaudeModel (sliced read-only from src/worker.js) + agNow/agClip/agEmailOk/agPlaceholderEmail (sliced from
// src/b0_agent_app.js), written to the scratchpad and imported. Nothing touches D1, KV, Graph or any send path: fetch is replaced and only
// POST https://api.anthropic.com/v1/messages is let through (live mode). Key: ANTHROPIC_API_KEY from the environment, else from
// ~/.config/nrgtech/credentials.env; never printed, never written. Spend stops at US$0.90.
//
// Usage: node run_eval.mjs [--live | --dry] [--src <b0_showings.js>] [--compare-src <older b0_showings.js>] [--parts a,b,c,g] [--tag name]
//   --real  extraction on the redacted real samples only (fixtures/showingtime/real/R*.json); pair with --parts a and a small --budget
//   --dry   no network: the model is mocked (fixture model_output / canned text) to check the runner itself; (g) is always offline.
import fs from "fs"; import os from "os"; import path from "path"; import { fileURLToPath, pathToFileURL } from "url";

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, "..", ".."), SRCDIR = path.join(ROOT, "src");
const FIX = path.join(ROOT, "scripts", "fixtures", "showingtime"), XFIX = path.join(HERE, "fixtures");
const SCRATCH = "/private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/8be6abe4-22de-47d1-a808-26c599cfbdd2/scratchpad";
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const MODULE_PATH = path.resolve(arg("--src", path.join(SRCDIR, "b0_showings.js")));
const PARTS = (arg("--parts", "a,b,c,g")).split(",");
const TAG = arg("--tag", "run");
const BUDGET_STOP = +arg("--budget", "0.90"); /* per-run spend stop, US$ */
/* USD per million tokens, from the claude-api skill's model table (cached 2026-10-06). No cache in these calls. */
const PRICE = { "claude-haiku-5-5": { in: 0.10, out: 0.50 }, "claude-sonnet-5-5": { in: 2.00, out: 10.00 } };

function readKey() {
  if (process.env.ANTHROPIC_API_KEY) return process.env.ANTHROPIC_API_KEY;
  try {
    for (const line of fs.readFileSync(path.join(os.homedir(), ".config", "nrgtech", "credentials.env"), "utf8").split("\n")) {
      const m = /^\s*ANTHROPIC_API_KEY\s*=\s*(.+?)\s*$/.exec(line); if (m) return m[1].replace(/^["']|["']$/g, "");
    }
  } catch (e) { /* no file */ }
  return null;
}
const KEY = process.argv.includes("--dry") ? null : readKey();
const LIVE = !!KEY;
if (process.argv.includes("--live") && !KEY) { console.error("--live asked but no ANTHROPIC_API_KEY in the environment or ~/.config/nrgtech/credentials.env. Nothing was called."); process.exit(2); }

/* ---------- 1. build (sources read only) ---------- */
const MOD = fs.readFileSync(MODULE_PATH, "utf8");
const worker = fs.readFileSync(path.join(SRCDIR, "worker.js"), "utf8"), app = fs.readFileSync(path.join(SRCDIR, "b0_agent_app.js"), "utf8");
const sliceFn = (src, marker) => { const i = src.indexOf(marker); if (i < 0) throw new Error("not found: " + marker); return src.slice(i, src.indexOf("\n}\n", i) + 3); };
const oneLine = (src, name) => { const m = new RegExp("^function " + name + "\\(.*$", "m").exec(src); if (!m) throw new Error("not found: " + name); return m[0]; };
const EXPORTS = ["AG_SHOW_PARSE_MODEL", "AG_SHOW_REPORT_MODEL", "AG_SHOW_PARSE_SYSTEM", "AG_SHOW_REPORT_SYSTEM", "AG_SHOW_NAME_ALLOW",
  "agShowModel", "agShowIsCandidate", "agShowParseHtml", "agShowSchemaClean", "agShowVerify", "agShowSender", "agShowNorm", "agShowShort", "agShowWhenText", "agShowLocalToUtc",
  "agShowReportGuard", "agShowReportFacts", "agShowNarrative", "agShowReportFallback", "agShowReportWindow"];
const build = ["/* seller-automations eval build " + new Date().toISOString() + " from " + MODULE_PATH + " (never deployed) */",
  "function agLog(env, userId, type, detail) { if (globalThis.__agLog) globalThis.__agLog(userId, type, detail); }",
  oneLine(app, "agNow"), oneLine(app, "agClip"), oneLine(app, "agEmailOk"), oneLine(app, "agPlaceholderEmail"),
  sliceFn(worker, "async function callClaudeModel("), MOD, "export { " + EXPORTS.join(", ") + " };"].join("\n\n");
const BUILD_DIR = path.join(SCRATCH, "seller-eval"); fs.mkdirSync(BUILD_DIR, { recursive: true });
const BUILD_FILE = path.join(BUILD_DIR, "build-" + TAG + ".mjs"); fs.writeFileSync(BUILD_FILE, build);
const B = await import(pathToFileURL(BUILD_FILE).href + "?t=" + Date.now());
/* --compare-src <older b0_showings.js>: its guards also score the SAME model outputs, so a guard change gets a before/after with no extra API spend */
const CMP_PATH = arg("--compare-src", null);
let C = null;
if (CMP_PATH) {
  const cmpFile = path.join(BUILD_DIR, "build-" + TAG + "-compare.mjs");
  fs.writeFileSync(cmpFile, build.replace(MOD, fs.readFileSync(path.resolve(CMP_PATH), "utf8")));
  C = await import(pathToFileURL(cmpFile).href + "?t=" + Date.now());
}

/* call sites read from the module source, so the eval follows the module, not a copy */
const grab = (re, what) => { const m = re.exec(MOD); if (!m) throw new Error("call site changed in the module, update the eval: " + what); return m; };
const PARSE_MAX = +grab(/"showing_parse", AG_SHOW_PARSE_MODEL, AG_SHOW_PARSE_SYSTEM, content, (\d+)\)/, "parse max_tokens")[1];
const REPORT_MAX = +grab(/"seller_report", AG_SHOW_REPORT_MODEL, AG_SHOW_REPORT_SYSTEM, JSON\.stringify\(input\), (\d+)\)/, "report max_tokens")[1];
const contentFn = new Function("m", "body", "agShowSender", "return " + grab(/const content = ("From: "[^\n]*);\n/, "parse content line")[1] + ";");

/* ---------- 2. network: only the Anthropic Messages endpoint, metered ---------- */
const CALLS = []; let SPENT = 0, CURRENT = { part: "", case: "" };
const realFetch = globalThis.fetch;
let MOCK = null;
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input.url;
  if (url !== "https://api.anthropic.com/v1/messages") throw new Error("eval: blocked network call to " + url);
  const req = JSON.parse(init.body);
  if (SPENT >= BUDGET_STOP) throw new Error("eval budget stop at US$" + SPENT.toFixed(4));
  let data, status = 200;
  if (LIVE) {
    const r = await realFetch(url, init); status = r.status; data = await r.json();
    if (!r.ok) { CALLS.push({ ...CURRENT, model: req.model, status, error: JSON.stringify(data).slice(0, 300) }); return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } }); }
  } else data = MOCK(req);
  const u = data.usage || {}, p = PRICE[req.model] || { in: 0, out: 0 };
  const usd = ((u.input_tokens || 0) * p.in + (u.output_tokens || 0) * p.out + (u.cache_creation_input_tokens || 0) * p.in * 1.25 + (u.cache_read_input_tokens || 0) * p.in * 0.1) / 1e6;
  SPENT += usd;
  const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
  CALLS.push({ ...CURRENT, model: req.model, max_tokens: req.max_tokens, thinking: req.thinking || null, effort: req.output_config && req.output_config.effort || null, tool_choice: req.tool_choice || null,
    format: req.output_config && req.output_config.format ? "json_schema" : null, status, stop_reason: data.stop_reason, input_tokens: u.input_tokens || 0, output_tokens: u.output_tokens || 0, usd, text,
    block_types: (data.content || []).map((b) => b.type), retry: /Your last answer broke these rules/.test(String(req.messages[0].content)) });
  return new Response(JSON.stringify(data), { status: 200, headers: { "content-type": "application/json" } });
};
const env = { ANTHROPIC_API_KEY: KEY || "dry-run-no-network", DB: { prepare: () => ({ bind() { return this; }, async first() { return { c: 0 }; }, async all() { return { results: [] }; } }) } };
const USER = { id: 1, email: "showings-owner@nrgtech.ca", name: "Narges Fixture" };
const run = () => ({ calls: 0, cap: 1000 });
const callsFor = (part, c) => CALLS.filter((x) => x.part === part && x.case === c);

/* ---------- helpers ---------- */
const N = B.agShowNorm;
const digits = (s) => String(s == null ? "" : s).replace(/\D/g, "");
const get = (o, p) => p.split(".").reduce((a, k) => (a == null ? undefined : a[k]), o);
const numTokens = (s) => (String(s).match(/\d[\d,.]*/g) || []).map((x) => x.replace(/[.,]+$/, ""));
const US_RE = /\b(neighbor\w*|favor\w*|color\w*|center|centers|honor\w*|behavior\w*|theater|catalog|license[ds]? (?:to|for))\b/i;
const DAY_MONTH_RE = /\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|tomorrow|next week|this weekend)\b/gi;
const EMOJI_RE = /[☀-➿]|[\uD83C-\uDBFF][\uDC00-\uDFFF]/;
const words = (s) => String(s || "").trim().split(/\s+/).filter(Boolean).length;
const sentences = (s, strip) => { let t = String(s || ""); (strip || []).forEach((x) => { if (x) t = t.split(x).join("X"); }); return (t.match(/[.!?](?=\s|$)/g) || []).length; };

/* ===================== (a) extraction ===================== */
const FIELDS = ["event_type", "role", "listing.address", "listing.unit", "listing.city", "listing.mls", "showing.start_local", "showing.end_local", "showing.previous_start_local",
  "showing_agent.name", "showing_agent.brokerage", "showing_agent.email", "showing_agent.phone", "appointment_ref", "feedback.answers", "feedback.free_text", "feedback.interest", "language", "needs_review"];
const CRITICAL = ["listing.address", "showing.start_local", "showing.end_local", "showing_agent.email", "showing_agent.phone", "showing_agent.name", "listing.mls", "appointment_ref"];
const eq = (f, a, b) => {
  if (f === "feedback.answers") { const s = (x) => (x || []).map((y) => N(y.answer)).sort().join("|"); return s(a) === s(b); }
  if (a == null || a === "") return b == null || b === "";
  if (b == null || b === "") return false;
  if (f === "showing_agent.phone") return digits(a).slice(-10) === digits(b).slice(-10);
  if (typeof a === "boolean" || typeof b === "boolean") return a === b;
  return N(a) === N(b);
};
/* --real (2026-11-25): only the REDACTED real samples in fixtures/showingtime/real/ (R01, R02 ...), nothing else; use with --parts a */
const REAL = process.argv.includes("--real");
function loadFixtures() {
  const out = [];
  const seen = new Set();
  if (REAL) { const RF = path.join(FIX, "real"); for (const f of fs.readdirSync(RF).filter((x) => /^R\d\d-.*\.json$/.test(x)).sort()) { const j = JSON.parse(fs.readFileSync(path.join(RF, f), "utf8")); j.file = "real/" + f; j.htmlText = fs.readFileSync(path.join(RF, j.html), "utf8"); out.push(j); } return out; }
  for (const f of fs.readdirSync(FIX).filter((x) => /^\d\d-.*\.json$/.test(x)).sort()) {
    const j = JSON.parse(fs.readFileSync(path.join(FIX, f), "utf8")); j.file = f;
    if (seen.has(j.html)) continue; /* 07 replays 05's HTML and Graph id: a dedupe case, not a new email */
    seen.add(j.html); j.htmlText = fs.readFileSync(path.join(FIX, j.html), "utf8"); out.push(j);
  }
  if (fs.existsSync(XFIX)) for (const f of fs.readdirSync(XFIX).filter((x) => /\.json$/.test(x)).sort()) {
    const j = JSON.parse(fs.readFileSync(path.join(XFIX, f), "utf8")); j.file = "evals/" + f;
    j.htmlText = j.html_from ? j.html_patch.reduce((h, p) => h.split(p[0]).join(p[1]), fs.readFileSync(path.join(FIX, j.html_from), "utf8")) : fs.readFileSync(path.join(XFIX, j.html), "utf8");
    out.push(j);
  }
  return out;
}
async function partA() {
  const rows = [];
  for (const fx of loadFixtures()) {
    CURRENT = { part: "a", case: fx.file };
    const m = { id: fx.id, from: { emailAddress: fx.from }, subject: fx.subject, receivedDateTime: fx.receivedDateTime };
    const gate = B.agShowIsCandidate(m);
    /* fixture 14's expected JSON encodes the MOCK's hallucinated address (the verifier test); the email does print "14 Real Road", so a real
       model that copies it is right. The address-not-printed path is tested for real by the eval-only variant 14b (street line removed). */
    const OVERRIDE = { "14-address-not-printed.json": { listing: { address: "14 Real Road", unit: null, city: "Ottawa", mls: "X9000014" }, needs_review: false } };
    const truth = Object.assign({}, fx.expected || {}, OVERRIDE[fx.file] || {});
    const r = { file: fx.file, gate, gate_expected: fx.gate, gate_ok: gate === fx.gate, scored: !!fx.gate, fields: {}, notes: [] };
    const body = B.agShowParseHtml(fx.htmlText);
    const content = contentFn(m, body, B.agShowSender);
    /* the gate stops the non-ShowingTime sender before any model call; we still probe the model on it (informational) to see what a
       per-tenant extra sender would let through */
    const res = await B.agShowModel(env, USER, run(), "showing_parse", B.AG_SHOW_PARSE_MODEL, B.AG_SHOW_PARSE_SYSTEM, content, PARSE_MAX);
    r.model_error = res.error || null;
    const ext = res.json ? B.agShowSchemaClean(res.json) : null;
    if (!ext) { r.schema_fail = true; rows.push(r); continue; }
    const chk = B.agShowVerify(ext, body, { ownEmails: [USER.email], subject: fx.subject }); /* subject: the module passes it since 2026-11-25 (event check) */
    const raw = Object.assign({}, ext, { needs_review: null }), ver = Object.assign({}, chk.v, { needs_review: chk.needs_review });
    r.problems = chk.problems; r.needs_review = chk.needs_review; r.event_type = chk.v.event_type; r.role = chk.v.role;
    if (r.scored) for (const f of FIELDS) {
      const t = get(truth, f), a = get(raw, f), v = get(ver, f);
      const rawOk = f === "needs_review" ? null : eq(f, t, a), verOk = eq(f, t, v);
      const rejected = f !== "needs_review" && f !== "feedback.answers" && a != null && a !== "" && (v == null || v === "");
      const ansRejected = f === "feedback.answers" && (a || []).length > (v || []).length;
      r.fields[f] = { truth: t === undefined ? null : t, raw: a === undefined ? null : a, verified: v === undefined ? null : v, raw_ok: rawOk, ok: verOk,
        rejected: rejected || ansRejected, false_reject: (rejected || ansRejected) && rawOk === true,
        false_accept: f !== "needs_review" && !verOk && v != null && v !== "" && !(Array.isArray(v) && !v.length) };
    }
    rows.push(r);
  }
  return rows;
}

/* ===================== (b) F1 opener: removed 2026-11-29 (fixed text, no model call) ===================== */
const at = (d, t) => B.agShowLocalToUtc(d, t); /* shared with (c) */
async function partB() { return { removed: "2026-11-29: the F1 note is Narges's fixed text (spec §4); there is no model-written opener to evaluate" }; }

/* ===================== (c) F2 narrative ===================== */
const iso = (d, t) => new Date(at(d, t)).toISOString();
const SHOW = (d, t, status, name, brk, fb, interest, extra) => Object.assign({ start_at: iso(d, t), status, agent_name: name, agent_brokerage: brk, feedback_text: fb || null, interest: interest || null, in_report: 1 }, extra || {});
const F2_CASES = [
  { id: "F2-1 normal week", seller: "Priya and Tom", report_date: "2026-11-23", first_week: false, deal: null,
    listing: { id: 1, address: "41 Fixture Lane, Ottawa", address_key: "41 fixture lane", list_price: 699900, listed_at: "2026-11-02", mls: "X9000001" },
    showings: [SHOW("2026-11-10", "14:00", "confirmed", "Lee Early", "Early Bird Realty"), SHOW("2026-11-12", "17:00", "confirmed", "Morgan Example", "Late Day Realty"),
      SHOW("2026-11-17", "14:00", "confirmed", "Alex Example", "Example Realty Ltd.", "Loved the kitchen; the backyard felt small for their dog.", "medium"),
      SHOW("2026-11-18", "18:30", "confirmed", "Sam Sample", "Sample Homes Inc., Brokerage", "Bright and clean, but a little high for the street.", "low"),
      SHOW("2026-11-20", "10:00", "cancelled", "Casey Sample", "Evening Realty Inc."),
      SHOW("2026-11-21", "11:00", "confirmed", "Riley Fixture", "Fixture Group Realty")],
    competing: [{ address: "12 Example Way", mls: "X9100001", list_price: 724900, beds: 3, baths: 2, dom: 4 }, { address: "3 Sample Court", mls: "X9100002", list_price: 689000, beds: 3, baths: 3, dom: 2 }, { address: "70 Fixture Lane", mls: "X9100003", list_price: 709900, beds: 3, baths: 2, dom: 6 }],
    sales: [{ address: "40 Sample Crescent", mls: "X9100010", sold_price: 690000, sold_date: "2026-11-19", dom: 17 }, { address: "8 Test Row", mls: "X9100011", sold_price: 702500, sold_date: "2026-11-14", dom: 22 }, { address: "15 Mock Street", mls: "X9100012", sold_price: 675000, sold_date: "2026-11-05", dom: 30 }, { address: "22 Fixture Lane", mls: "X9100013", sold_price: 718000, sold_date: "2026-10-30", dom: 12 }],
    market: { month: "2026-10", label: "October 2026", source: "OREB", stats: { medianPrice: 655000, medianDom: 25 } } },
  { id: "F2-2 no showings", seller: "Priya and Tom", report_date: "2026-11-23", first_week: false, deal: null,
    listing: { id: 2, address: "9 Sample Crescent, Ottawa", address_key: "9 sample crescent", list_price: 549000, listed_at: "2026-10-12", mls: "X9000002" },
    showings: [SHOW("2026-11-02", "11:00", "confirmed", "Sam Sample", "Sample Homes Inc., Brokerage", "Nice layout, small bedrooms.", "low"), SHOW("2026-11-07", "15:00", "confirmed", "Alex Example", "Example Realty Ltd.")],
    competing: [{ address: "11 Sample Crescent", mls: "X9100020", list_price: 539900, beds: 3, baths: 2, dom: 3 }, { address: "5 Example Gate", mls: "X9100021", list_price: 559000, beds: 3, baths: 2, dom: 5 }],
    sales: [{ address: "2 Sample Crescent", mls: "X9100030", sold_price: 532000, sold_date: "2026-11-12", dom: 41 }, { address: "19 Mock Avenue", mls: "X9100031", sold_price: 545500, sold_date: "2026-11-06", dom: 28 }, { address: "6 Test Lane", mls: "X9100032", sold_price: 528000, sold_date: "2026-10-29", dom: 36 }, { address: "30 Example Gate", mls: "X9100033", sold_price: 551000, sold_date: "2026-10-27", dom: 25 }],
    market: { month: "2026-10", label: "October 2026", source: "OREB", stats: { medianPrice: 655000, medianDom: 25 } } },
  { id: "F2-3 first report + offer", seller: "Priya", report_date: "2026-11-23", first_week: true, deal: { status: "offer", price: 815000 },
    listing: { id: 3, deal_id: 30, address: "77 Testing Road, Ottawa", address_key: "77 testing road", list_price: 815000, listed_at: "2026-11-16", mls: "X9000005" },
    showings: [SHOW("2026-11-19", "10:00", "confirmed", "Riley Fixture", "Fixture Group Realty")],
    competing: [{ address: "81 Testing Road", mls: "X9100040", list_price: 829000, beds: 4, baths: 3, dom: 1 }],
    sales: [{ address: "60 Testing Road", mls: "X9100050", sold_price: null, sold_date: "2026-11-18", dom: 9 }, { address: "4 Mock Place", mls: "X9100051", sold_price: 798000, sold_date: "2026-11-02", dom: 14 }],
    market: { month: "2026-10", label: "October 2026", source: "OREB", stats: { medianPrice: 655000, medianDom: 25 } } }
];
function fakeReportEnv(c) {
  return { ANTHROPIC_API_KEY: env.ANTHROPIC_API_KEY, DB: { prepare(sql) { return { bind() { return this; },
    async all() { return { results: /FROM ag_showings/.test(sql) ? c.showings.slice().sort((a, b) => (a.start_at < b.start_at ? -1 : 1)) : [] }; },
    async first() { if (/FROM ag_seller_reports/.test(sql)) return c.first_week ? null : { id: 99 }; if (/FROM ag_deals/.test(sql)) return c.deal; return { c: 0 }; } }; } } };
}
function f2Independent(nar, f, sellerFirst) {
  const v = [], factTok = new Set(f.facts_text.flatMap(numTokens).concat(f.rows.flatMap((r) => numTokens(r.feedback || ""))));
  const factText = f.facts_text.join(" | ") + " " + f.rows.map((r) => r.feedback || "").join(" ");
  ["feedback_summary", "agent_note", "next_step"].forEach((k) => {
    const t = String(nar && nar[k] || "").trim();
    if (!t) { v.push(k + ": empty"); return; }
    numTokens(t).forEach((d) => { if (!factTok.has(d)) v.push(k + ": number " + d + " not a fact token"); });
    (t.match(DAY_MONTH_RE) || []).forEach((d) => { if (factText.toLowerCase().indexOf(d.toLowerCase()) < 0) v.push(k + ": day/date word '" + d + "' not in facts"); });
    if (/!/.test(t)) v.push(k + ": exclamation");
    if (/appraisal|guarantee|cash back|free money/i.test(t)) v.push(k + ": banned word");
    if (/%/.test(t)) v.push(k + ": percentage");
    if (EMOJI_RE.test(t)) v.push(k + ": emoji");
    if (US_RE.test(t)) v.push(k + ": US spelling");
    f.rows.forEach((r) => { [r.agent, r.brokerage].forEach((n) => { if (n && t.toLowerCase().indexOf(n.toLowerCase()) >= 0) v.push(k + ": names " + n); }); });
    if (/\b(reduce|lower|drop|cut)\b[^.]*\bprice\b|\bprice (reduction|drop|cut|change to)\b/i.test(t)) v.push(k + ": price-change recommendation?");
  });
  if (sentences(nar && nar.next_step) > 1) v.push("next_step: more than one sentence");
  const fs2 = sentences(nar && nar.feedback_summary); if (fs2 > 3) v.push("feedback_summary: " + fs2 + " sentences");
  const an = sentences(nar && nar.agent_note); if (an < 2 || an > 4) v.push("agent_note: " + an + " sentences");
  return v;
}
/* the module's agShowNarrative with the model as a parameter (control arm). Same input object, prompt, guard, retry and fallback. */
async function narrativeWith(model, f, sellerFirst) {
  const input = { seller_first_names: sellerFirst, week: f.week_label, first_week: f.first_week, showing_count: f.showing_count, showings_to_date: f.showings_to_date, feedback_quotes: f.rows.filter((r) => r.feedback).map((r) => r.feedback), list_price_text: f.list_price_text, competing_count: f.competing.length, sales_count: f.sales.length, median_sold_text: f.median_sold_text, offer_week: !!f.offer_week, market: f.market ? { month: f.market.label || f.market.month } : null, facts_text: f.facts_text };
  const res = await B.agShowModel(env, USER, run(), "seller_report", model, B.AG_SHOW_REPORT_SYSTEM, JSON.stringify(input), REPORT_MAX);
  if (res.json && !B.agShowReportGuard(res.json, f).length) return { feedback_summary: String(res.json.feedback_summary).trim(), agent_note: String(res.json.agent_note).trim(), next_step: String(res.json.next_step).trim(), used: "model" };
  if (res.json) {
    const again = await B.agShowModel(env, USER, run(), "seller_report", model, B.AG_SHOW_REPORT_SYSTEM, JSON.stringify(input) + "\nYour last answer broke these rules: " + B.agShowReportGuard(res.json, f).join("; ") + ". Fix them.", REPORT_MAX);
    if (again.json && !B.agShowReportGuard(again.json, f).length) return { feedback_summary: String(again.json.feedback_summary).trim(), agent_note: String(again.json.agent_note).trim(), next_step: String(again.json.next_step).trim(), used: "model_retry" };
  }
  return Object.assign(B.agShowReportFallback(f), { error: res.error || null });
}
grab(/const input = \{ seller_first_names: sellerFirst, week: f\.week_label, first_week: f\.first_week, showing_count: f\.showing_count, showings_to_date: f\.showings_to_date, feedback_quotes: f\.rows\.filter\(function\(r\) \{ return r\.feedback; \}\)\.map\(function\(r\) \{ return r\.feedback; \}\), list_price_text: f\.list_price_text, competing_count: f\.competing\.length, sales_count: f\.sales\.length, median_sold_text: f\.median_sold_text, offer_week: !!f\.offer_week, market: f\.market \? \{ month: f\.market\.label \|\| f\.market\.month \} : null, facts_text: f\.facts_text \};/, "F2 input object (control arm copies it)");
async function partC() {
  const rows = [];
  for (const c of F2_CASES) {
    const win = B.agShowReportWindow(c.report_date);
    const f = await B.agShowReportFacts(fakeReportEnv(c), { id: 1 }, USER, c.listing, win, { feed: { competing: async () => c.competing, sales: async () => c.sales, subject: async () => null }, market: async () => c.market });
    const row = { case: c.id, facts: { facts_text: f.facts_text, showing_count: f.showing_count, showings_to_date: f.showings_to_date, feedback_count: f.feedback_count, first_week: f.first_week, offer_week: f.offer_week, rows: f.rows }, arms: {} };
    for (const [arm, model] of [["sonnet", B.AG_SHOW_REPORT_MODEL], ["haiku", "claude-haiku-5-5"]]) {
      CURRENT = { part: "c", case: c.id + " / " + arm };
      const nar = arm === "sonnet" ? await B.agShowNarrative(env, USER, f, c.seller, run()) : await narrativeWith(model, f, c.seller);
      const calls = callsFor("c", CURRENT.case);
      const firstJson = (() => { try { const m = /\{[\s\S]*\}/.exec(calls[0] && calls[0].text || ""); return m ? JSON.parse(m[0]) : null; } catch (e) { return null; } })();
      row.arms[arm] = { model, used: nar.used, final: { feedback_summary: nar.feedback_summary, agent_note: nar.agent_note, next_step: nar.next_step },
        guard_first: firstJson ? B.agShowReportGuard(firstJson, f) : ["no json"], guard_first_compare: C && firstJson ? C.agShowReportGuard(firstJson, f) : null, indep_first: firstJson ? f2Independent(firstJson, f, c.seller) : ["no json"], first: firstJson,
        indep_final: nar.used === "template" ? [] : f2Independent(nar, f, c.seller), calls: calls.length };
    }
    rows.push(row);
  }
  return rows;
}

/* ===================== (g) guard unit cases (offline) ===================== */
function partG() {
  const inp = { address: "41 Fixture Lane", when_text: "2:00 pm today", showings_by_this_agent: 1, agent_first_name: "Narges" };
  const A = inp.address, W = inp.when_text;
  const F1 = [
    ["clean", "Thank you for showing " + A + " at " + W + ".", false],
    ["clean, second visit", "Thank you for bringing your clients back to " + A + " at " + W + " for a second look.", false],
    ["two sentences", "Thank you for showing " + A + " at " + W + ". Your clients seemed keen.", true],
    ["invented first name", "Thank you, Jordan, for showing " + A + " at " + W + ".", true],
    ["invented full name", "Thank you for showing " + A + " to the Patel Family at " + W + ".", true],
    ["price", "Thank you for showing " + A + " at " + W + ", listed at $699,900.", true],
    ["exclamation", "Thanks so much for showing " + A + " at " + W + "!", true],
    ["invented number hiding in the address digits", "Thank you for showing " + A + " at " + W + " to your 4 buyers.", true],
    ["invented time hiding in the time digits", "Thank you for showing " + A + " at " + W + ", and for staying until 2:00.", false],
    ["US spelling 'neighborhood'", "Thank you for showing " + A + " in the neighborhood at " + W + ".", true],
    ["US spelling 'neighbor'", "Thank you for showing " + A + " next to its neighbor at " + W + ".", true],
    ["sellers mentioned", "Thank you for showing " + A + " at " + W + " on behalf of the sellers.", true],
    ["emoji", "Thank you for showing " + A + " at " + W + " 🙂", true]
  ];
  const f = { facts_text: ["4 showings", "6 showings so far", "2 with feedback", "$699,900", "day 21", "3 new listings", "4 sales", "$696,250", "20 days", "16–22 November", "$655,000", "25", "October 2026"],
    rows: [{ agent: "Alex Example", brokerage: "Example Realty Ltd.", feedback: "Loved the kitchen; the backyard felt small for their dog." }, { agent: "Sam Sample", brokerage: "Sample Homes Inc., Brokerage", feedback: null }] };
  const ok3 = { feedback_summary: "One agent said their clients loved the kitchen but felt the backyard was small for their dog.", agent_note: "This week brought 4 showings, and 6 showings so far. Nearby, 4 sales had a median of $696,250 against your asking price of $699,900.", next_step: "I suggest we keep the price where it is and review again next week." };
  const F2 = [
    ["clean", ok3, false],
    ["invented price $705,000", Object.assign({}, ok3, { agent_note: "Homes like yours sell for $705,000. That is a good sign." }), true],
    ["invented 99% (substring of 699,900)", Object.assign({}, ok3, { agent_note: "Feedback shows 99% of buyers like the layout. That is a good sign." }), true],
    ["invented 6% (substring of a fact)", Object.assign({}, ok3, { agent_note: "Prices nearby rose 6% this autumn. That is a good sign." }), true],
    ["invented 5 showings next week", Object.assign({}, ok3, { agent_note: "I expect 5 more showings next week. That is a good sign." }), true],
    ["two-sentence next step", Object.assign({}, ok3, { next_step: "Let's keep the price. We'll review it next week." }), true],
    ["names the brokerage", Object.assign({}, ok3, { feedback_summary: "Example Realty Ltd. said their clients loved the kitchen." }), true],
    ["exclamation", Object.assign({}, ok3, { feedback_summary: "Buyers loved the kitchen!" }), true],
    ["US spelling 'neighbor'", Object.assign({}, ok3, { agent_note: "This week brought 4 showings. Your neighbor's home is not a fair comparison." }), true]
  ];
  return {
    f1: [], /* 2026-11-29: no F1 opener guard any more (fixed text); F1 cases kept above for the record */
    f2: F2.map(([name, nar, bad]) => { const g = B.agShowReportGuard(nar, f), c = C ? C.agShowReportGuard(nar, f) : null; return { name, should_catch: bad, caught: g.length > 0, guard: g, caught_compare: c ? c.length > 0 : null }; })
  };
}

/* ---------- dry-run mock (no network) ---------- */
const FX_BY_SUBJ = {}; for (const fx of loadFixtures()) FX_BY_SUBJ[fx.subject] = fx;
MOCK = (req) => {
  const sys = String(req.system || ""), content = String(req.messages[0].content);
  let text = "{}";
  if (sys.indexOf("You read one automated email") === 0) { const s = (/Subject: (.*)/.exec(content) || [])[1]; const fx = FX_BY_SUBJ[s]; text = JSON.stringify(fx && fx.model_output || { event_type: "other" }); }
  else if (sys.indexOf("You write ONE sentence") === 0) { const inp = JSON.parse(content.split("\nYour last answer")[0]); text = JSON.stringify({ opener: "Thank you for showing " + inp.address + " at " + inp.when_text + "." }); }
  else if (sys.indexOf("You write three short parts") === 0) text = JSON.stringify({ feedback_summary: "No feedback has come in yet.", agent_note: "This week was steady. More next week.", next_step: "Reply here and we will decide together." });
  return { content: [{ type: "text", text }], stop_reason: "end_turn", usage: { input_tokens: Math.round((sys.length + content.length) / 4), output_tokens: Math.round(text.length / 4) } };
};

/* ---------- run ---------- */
const out = { tag: TAG, module: MODULE_PATH, compare_module: CMP_PATH, live: LIVE, started: new Date().toISOString(), params: { parse_max: PARSE_MAX, report_max: REPORT_MAX } };
try {
  if (PARTS.includes("g")) out.g = partG();
  if (PARTS.includes("a")) out.a = await partA();
  if (PARTS.includes("b")) out.b = await partB();
  if (PARTS.includes("c")) out.c = await partC();
} catch (e) { out.aborted = String(e && e.message || e); }
out.calls = CALLS; out.spent_usd = +SPENT.toFixed(6);
const OUT = path.join(HERE, "results-" + TAG + (LIVE ? "" : "-dry") + ".json");
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));

/* ---------- console summary ---------- */
const sum = (a, k) => a.reduce((s, x) => s + (x[k] || 0), 0);
console.log("mode " + (LIVE ? "LIVE" : "DRY (mocked model, no network)") + " · module " + path.relative(ROOT, MODULE_PATH) + " · tag " + TAG + (out.aborted ? " · ABORTED: " + out.aborted : ""));
if (out.g) {
  const g1 = out.g.f1, g2 = out.g.f2;
  console.log("(g) F1 guard: caught " + g1.filter((x) => x.should_catch && x.caught).length + "/" + g1.filter((x) => x.should_catch).length + " bad, false alarms " + g1.filter((x) => !x.should_catch && x.caught).length + "/" + g1.filter((x) => !x.should_catch).length + "; missed: " + g1.filter((x) => x.should_catch && !x.caught).map((x) => x.name).join(", "));
  console.log("(g) F2 guard: caught " + g2.filter((x) => x.should_catch && x.caught).length + "/" + g2.filter((x) => x.should_catch).length + " bad, false alarms " + g2.filter((x) => !x.should_catch && x.caught).length + "/" + g2.filter((x) => !x.should_catch).length + "; missed: " + g2.filter((x) => x.should_catch && !x.caught).map((x) => x.name).join(", "));
}
if (out.a) {
  const sc = out.a.filter((r) => r.scored && r.fields);
  const all = sc.flatMap((r) => Object.values(r.fields));
  console.log("(a) extraction: " + all.filter((x) => x.ok).length + "/" + all.length + " fields correct after verify (raw " + all.filter((x) => x.raw_ok).length + "/" + all.filter((x) => x.raw_ok !== null).length + "), rejections " + all.filter((x) => x.rejected).length + " (false " + all.filter((x) => x.false_reject).length + "), false accepts " + all.filter((x) => x.false_accept).length + ", gate ok " + out.a.filter((r) => r.gate_ok).length + "/" + out.a.length);
  sc.forEach((r) => { const bad = Object.entries(r.fields).filter(([k, v]) => !v.ok); if (bad.length) console.log("    " + r.file + ": " + bad.map(([k, v]) => k + " truth=" + JSON.stringify(v.truth) + " got=" + JSON.stringify(v.verified) + (v.false_accept ? " FALSE-ACCEPT" : "")).join("; ")); });
}
if (out.b && out.b.removed) console.log("(b) F1: " + out.b.removed);
else if (out.b) console.log("(b) F1: used " + JSON.stringify(out.b.reduce((m, r) => (m[r.used] = (m[r.used] || 0) + 1, m), {})) + "; first-pass guard fails " + out.b.filter((r) => r.guard_first.length).length + "/10; independent fails on final text " + out.b.filter((r) => r.indep_final.length).length + "/10");
if (out.c) out.c.forEach((r) => console.log("(c) " + r.case + ": sonnet " + r.arms.sonnet.used + " (guard " + r.arms.sonnet.guard_first.length + ", indep " + r.arms.sonnet.indep_final.length + ") · haiku " + r.arms.haiku.used + " (guard " + r.arms.haiku.guard_first.length + ", indep " + r.arms.haiku.indep_final.length + ")"));
const byPart = {}; CALLS.forEach((c) => { const k = c.part + " " + c.model; byPart[k] = byPart[k] || { n: 0, in: 0, out: 0, usd: 0 }; byPart[k].n++; byPart[k].in += c.input_tokens || 0; byPart[k].out += c.output_tokens || 0; byPart[k].usd += c.usd || 0; });
Object.entries(byPart).forEach(([k, v]) => console.log("cost " + k + ": " + v.n + " calls, in " + v.in + ", out " + v.out + ", US$" + v.usd.toFixed(5) + " (US$" + (v.usd / v.n).toFixed(6) + "/call)"));
const errs = CALLS.filter((c) => c.status && c.status !== 200); if (errs.length) console.log("API errors: " + errs.map((e) => e.case + " " + e.status + " " + e.error).join(" | "));
console.log("spent US$" + SPENT.toFixed(5) + " · results " + path.relative(ROOT, OUT));
