/* ---------- B5 Birthdays and home anniversaries on every client, imported from a CSV (ONBOARD-B5, 2026-12-17; Andrade Phase 1 plan; generic) ----------
   Two columns on ag_clients: birthday ("YYYY-MM-DD", or "--MM-DD" when the year isn't known) and home_anniversary (the day they got the
   keys, "YYYY-MM-DD" or "--MM-DD"). The occasions engine (agOccasions: morning brief, Today's "stay in touch", the upcoming_occasions tool)
   now reads them next to Follow Up Boss custom fields (FUB wins when it has the same kind of date); dob (forms) counts as a birthday too.
   The agent sets them in chat (save_client birthday / home_anniversary) or imports a CSV at app.nrgtech.ca/import-dates (More → Import
   birthdays): upload → preview with the column mapping, date order and outcome per row → import. Only the agent's own clients; matched by
   email, then phone, then exact name; blanks never erase a date; dates already on file are kept unless "replace" is ticked; rows that match
   no client are skipped unless "add them as new clients" is ticked (kind chosen on the page, source csv, no consent recorded). Nothing is
   sent to anyone: the dates only feed the brief, Today and the chat (a greeting is drafted when the agent asks for one). */
const AG_OCC_MAX_BYTES = 2 * 1024 * 1024, AG_OCC_MAX_ROWS = 5000;
const AG_OCC_FIELDS = [["name", "Full name"], ["first", "First name"], ["last", "Last name"], ["email", "Email"], ["phone", "Phone"], ["birthday", "Birthday"], ["anniversary", "Home anniversary (closing date)"]];
const AG_OCC_KINDS = [["past client", "Past clients"], ["sphere", "Sphere (friends, family, contacts)"], ["other", "Other"]];
const AG_OCC_MONTHS = { jan: 1, janv: 1, janvier: 1, january: 1, feb: 2, fev: 2, fevr: 2, february: 2, fevrier: 2, mar: 3, mars: 3, march: 3, apr: 4, avr: 4, april: 4, avril: 4, may: 5, mai: 5, jun: 6, juin: 6, june: 6, jul: 7, juil: 7, july: 7, juillet: 7, aug: 8, aout: 8, august: 8, sep: 9, sept: 9, september: 9, septembre: 9, oct: 10, october: 10, octobre: 10, nov: 11, november: 11, novembre: 11, dec: 12, december: 12, decembre: 12 };
let agOccReady = false;
async function agOccEnsure(env) {
  if (agOccReady) return;
  const cols = ((await env.DB.prepare("SELECT name FROM pragma_table_info('ag_clients')").all()).results || []).map(function(r) { return r.name; });
  if (cols.indexOf("birthday") < 0) { try { await env.DB.prepare("ALTER TABLE ag_clients ADD COLUMN birthday TEXT").run(); } catch (e) { /* added by another request */ } }
  if (cols.indexOf("home_anniversary") < 0) { try { await env.DB.prepare("ALTER TABLE ag_clients ADD COLUMN home_anniversary TEXT").run(); } catch (e) { /* added by another request */ } }
  agOccReady = true;
}
/* One date cell → "YYYY-MM-DD", "--MM-DD" or null. order: "mdy" (US, BoldTrail) or "dmy" for 03/04 style dates. kind: birthday | anniversary. */
function agOccDate(raw, order, kind) {
  let s = String(raw == null ? "" : raw).trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/(\d)(st|nd|rd|th|er)\b/g, "$1").replace(/[.,]/g, " ").replace(/\s+/g, " ").trim();
  if (!s) return null;
  s = s.replace(/[ t]\d{1,2}:\d{2}(:\d{2})?( ?[ap]m)?$/, "").trim(); /* a time after the date */
  let y = null, m = null, d = null, mm;
  if ((mm = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(s))) { y = +mm[1]; m = +mm[2]; d = +mm[3]; }
  else if ((mm = /^--(\d{2})-(\d{2})$/.exec(s))) { m = +mm[1]; d = +mm[2]; }
  else if ((mm = /^(\d{1,2})[-/](\d{1,2})(?:[-/](\d{2}|\d{4}))?$/.exec(s))) {
    const a = +mm[1], b = +mm[2];
    if (a > 12 && b <= 12) { d = a; m = b; } else if (b > 12 && a <= 12) { m = a; d = b; } else if (order === "dmy") { d = a; m = b; } else { m = a; d = b; }
    if (mm[3]) y = mm[3].length === 2 ? (+mm[3] > (new Date().getFullYear() % 100) ? 1900 + +mm[3] : 2000 + +mm[3]) : +mm[3];
  } else {
    const parts = s.split(" "), month = function(w) { return AG_OCC_MONTHS[w] || AG_OCC_MONTHS[String(w).slice(0, 3)] || null; };
    if (parts.length >= 2 && parts.length <= 3) {
      if (month(parts[0]) && /^\d{1,2}$/.test(parts[1])) { m = month(parts[0]); d = +parts[1]; if (parts[2]) y = /^\d{4}$/.test(parts[2]) ? +parts[2] : NaN; }
      else if (/^\d{1,2}$/.test(parts[0]) && month(parts[1])) { d = +parts[0]; m = month(parts[1]); if (parts[2]) y = /^\d{4}$/.test(parts[2]) ? +parts[2] : NaN; }
    }
  }
  if (!m || !d || m > 12 || d < 1 || y !== null && isNaN(y)) return null;
  const leap = y === null ? true : (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0, dim = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  if (d > dim) return null;
  const nowY = new Date().getFullYear();
  if (y !== null && (y < 1900 || y > nowY + (kind === "anniversary" ? 1 : 0))) return null;
  const md = String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  return y === null ? "--" + md : y + "-" + md;
}
/* agOccasions hook: the client's own fields, unless their FUB record already has that kind of date */
function agOccMerge(custom, c) {
  const out = Object.assign({}, custom || {}), kinds = Object.keys(out).map(function(k) { return agOccasionKind(k); });
  const b = c.birthday || c.dob;
  if (b && kinds.indexOf("birthday") < 0) out.Birthday = b;
  if (c.home_anniversary && !kinds.some(function(k) { return k && k !== "birthday"; })) out.HomeAnniversary = c.home_anniversary;
  return Object.keys(out).length ? out : null;
}
/* save_client hook: birthday / home_anniversary from the chat */
async function agOccSaveFields(env, clientId, input) {
  const b = input.birthday ? agOccDate(input.birthday, "mdy", "birthday") : null, a = input.home_anniversary ? agOccDate(input.home_anniversary, "mdy", "anniversary") : null;
  if (!b && !a) return null;
  await agOccEnsure(env);
  await env.DB.prepare("UPDATE ag_clients SET birthday = COALESCE(?, birthday), home_anniversary = COALESCE(?, home_anniversary) WHERE id = ?").bind(b, a, clientId).run();
  return { birthday: b, home_anniversary: a };
}

/* ---------- CSV ---------- */
function agOccCsv(text) {
  let s = String(text || "").replace(/^﻿/, "");
  const firstLine = s.split(/\r?\n/)[0] || "", count = function(ch) { return firstLine.split(ch).length - 1; };
  const sep = count("\t") > count(",") && count("\t") >= count(";") ? "\t" : count(";") > count(",") ? ";" : ",";
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === "\"") { if (s[i + 1] === "\"") { cell += "\""; i++; } else q = false; } else cell += ch; continue; }
    if (ch === "\"" && cell === "") { q = true; continue; }
    if (ch === sep) { row.push(cell); cell = ""; continue; }
    if (ch === "\n" || ch === "\r") { if (ch === "\r" && s[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some(function(v) { return String(v).trim() !== ""; })) rows.push(row); row = []; if (rows.length > AG_OCC_MAX_ROWS + 1) break; continue; }
    cell += ch;
  }
  row.push(cell); if (row.some(function(v) { return String(v).trim() !== ""; })) rows.push(row);
  return { header: (rows[0] || []).map(function(h) { return agClip(String(h).trim(), 80); }), rows: rows.slice(1, AG_OCC_MAX_ROWS + 1), more: rows.length > AG_OCC_MAX_ROWS + 1 };
}
function agOccGuess(header) {
  const norm = header.map(function(h) { return String(h).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim(); });
  const find = function(re, not) { for (let i = 0; i < norm.length; i++) if (re.test(norm[i]) && !(not && not.test(norm[i]))) return i; return -1; };
  const map = {
    name: find(/^(full name|name|contact name|display name|contact|nom complet)$/),
    first: find(/^(first name|first|given name|prenom|firstname)$/),
    last: find(/^(last name|last|surname|family name|nom de famille|nom|lastname)$/),
    email: (function() { const p = find(/(e ?mail|courriel).*(primary|1|principal)|^(primary )?e ?mail( address)?$|^courriel$/); return p >= 0 ? p : find(/e ?mail|courriel/); })(),
    phone: (function() { const p = find(/(mobile|cell)/); return p >= 0 ? p : find(/phone|telephone|tel$/); })(),
    birthday: find(/birth|^dob$|date of birth|naissance/),
    anniversary: (function() { const p = find(/home anniv|house anniv|closing|close date|purchase date|possession|move in|key date|anniversaire d achat/); return p >= 0 ? p : find(/anniv/, /birth|wedding|mariage/); })()
  };
  return map;
}
/* the shared plan for preview and import: one entry per CSV row */
async function agOccPlan(env, user, csv, opts) {
  const cell = function(r, k) { const i = opts.map[k]; return i >= 0 && i < r.length ? String(r[i] || "").trim() : ""; };
  const clients = ((await env.DB.prepare("SELECT id, name, email, phone, birthday, dob, home_anniversary, fub_id, archived_at FROM ag_clients WHERE user_id = ?").bind(user.id).all()).results) || [];
  const byEmail = {}, byPhone = {}, byName = {};
  clients.forEach(function(c) {
    if (c.email) byEmail[String(c.email).toLowerCase()] = c;
    const p = agDigits(c.phone); if (p.length === 10) (byPhone[p] = byPhone[p] || []).push(c);
    const n = String(c.name || "").trim().toLowerCase(); if (n) (byName[n] = byName[n] || []).push(c);
  });
  const seen = {}, plan = [];
  csv.rows.forEach(function(r, idx) {
    const first = cell(r, "first"), last = cell(r, "last"), name = agClip(cell(r, "name") || [first, last].filter(Boolean).join(" "), 120);
    const emailRaw = cell(r, "email").toLowerCase(), email = emailRaw && agEmailOk(emailRaw) && !agPlaceholderEmail(emailRaw) ? agClip(emailRaw, 160) : null;
    const phoneRaw = cell(r, "phone"), phone = agDigits(phoneRaw).length === 10 ? agClip(phoneRaw, 40) : null;
    const bRaw = cell(r, "birthday"), aRaw = cell(r, "anniversary");
    const b = bRaw ? agOccDate(bRaw, opts.order, "birthday") : null, a = aRaw ? agOccDate(aRaw, opts.order, "anniversary") : null;
    const p = { row: idx + 2, name: name, email: email, birthday: b, anniversary: a, bad: [], outcome: "", client: null };
    if (bRaw && !b) p.bad.push("birthday “" + agClip(bRaw, 24) + "”");
    if (aRaw && !a) p.bad.push("anniversary “" + agClip(aRaw, 24) + "”");
    if (!b && !a) { p.outcome = "skip"; p.why = p.bad.length ? "date not understood" : "no dates"; plan.push(p); return; }
    let c = email ? byEmail[email] : null, how = c ? "email" : "";
    if (!c && phone) { const l = byPhone[agDigits(phone)] || []; if (l.length === 1) { c = l[0]; how = "phone"; } }
    if (!c && name) { const l = byName[name.toLowerCase()] || []; if (l.length === 1) { c = l[0]; how = "name"; } else if (l.length > 1) { p.outcome = "skip"; p.why = l.length + " clients are called " + name; plan.push(p); return; } }
    const key = c ? "c" + c.id : email ? "e" + email : name ? "n" + name.toLowerCase() : null;
    if (key && seen[key]) { p.outcome = "skip"; p.why = "same person as row " + seen[key]; plan.push(p); return; }
    if (key) seen[key] = p.row;
    if (c) {
      p.client = c; p.how = how;
      const curB = c.birthday || null, curA = c.home_anniversary || null;
      p.setB = b && (!curB || (opts.replace && curB !== b)) ? b : null;
      p.setA = a && (!curA || (opts.replace && curA !== a)) ? a : null;
      p.outcome = p.setB || p.setA ? "update" : "skip";
      if (!p.setB && !p.setA) p.why = "dates already on file";
    } else if (!name) { p.outcome = "skip"; p.why = "no name"; }
    else if (!opts.create) { p.outcome = "skip"; p.why = "no matching client"; p.unmatched = true; }
    else { p.outcome = "new"; p.phone = phone; }
    plan.push(p);
  });
  return plan;
}
async function agOccApply(env, user, plan, opts) {
  const now = agNow(), out = { updated: 0, created: 0 }, stmts = [];
  plan.forEach(function(p) {
    if (p.outcome === "update") { stmts.push(env.DB.prepare("UPDATE ag_clients SET birthday = COALESCE(?, birthday), home_anniversary = COALESCE(?, home_anniversary), updated_at = ? WHERE id = ? AND user_id = ?").bind(p.setB, p.setA, now, p.client.id, user.id)); out.updated++; }
    else if (p.outcome === "new") {
      stmts.push(env.DB.prepare("INSERT INTO ag_clients (user_id, name, email, phone, kind, stage, source, consent_type, consent_note, birthday, home_anniversary, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(user.id, p.name, p.email, p.phone || null, opts.kind, opts.kind === "past client" ? "closed" : "nurture", "csv", null, "Imported from a CSV of birthdays and anniversaries on " + now.slice(0, 10) + "; no consent record in the file", p.birthday, p.anniversary, now, now));
      out.created++;
    }
  });
  for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));
  return out;
}

/* ---------- the page: app.nrgtech.ca/import-dates ---------- */
function agOccShell(title, inner) { return typeof agCadPageShell === "function" ? agCadPageShell(title, inner) : "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>" + agEsc(title) + "</title></head><body>" + inner + "</body></html>"; }
function agOccShow(v) { return !v ? "" : v.indexOf("--") === 0 ? new Date("2000-" + v.slice(2) + "T12:00:00Z").toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" }) : new Date(v + "T12:00:00Z").toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }); }
function agOccUploadHtml(notice, stats) {
  const e = agEsc;
  return agOccShell("Import birthdays", "<a class=\"back\" href=\"/\">‹ Back to NRG Agent</a><h1>Birthdays and home anniversaries</h1>" +
    "<div class=\"sub\">Bring in your clients' birthdays and home anniversaries from a spreadsheet (a CSV export from your CRM, Excel or Google Sheets). They show in your morning brief and on Today a week ahead, and you can ask the chat to draft a note. Nothing is sent to anyone.</div>" +
    (notice ? "<div class=\"note " + (notice.ok ? "ok" : "err") + "\" role=\"status\">" + e(notice.text) + "</div>" : "") +
    "<div class=\"card\"><b>Your clients now</b><div class=\"sub\">" + stats.total + " clients · " + stats.birthdays + " with a birthday · " + stats.anniversaries + " with a home anniversary" + (stats.fub ? " · " + stats.fub + " with dates from Follow Up Boss" : "") + "</div></div>" +
    "<form method=\"POST\" action=\"/import-dates\" enctype=\"multipart/form-data\"><input type=\"hidden\" name=\"action\" value=\"preview\">" +
    "<div class=\"card\"><b>Choose the file</b><div class=\"row\" style=\"margin-top:8px\"><input type=\"file\" name=\"file\" accept=\".csv,.txt,text/csv\"></div>" +
    "<div class=\"sub\" style=\"margin-top:10px\">or paste the rows (first line = column names):</div><textarea name=\"csv\" rows=\"5\" placeholder=\"First Name,Last Name,Email,Birthday,Home Anniversary\"></textarea>" +
    "<div class=\"sub\" style=\"margin-top:6px\">CSV up to 2 MB and 5,000 rows. Columns are matched by their names (name, email, phone, birthday, closing or home anniversary date); you check them on the next screen before anything changes.</div></div>" +
    "<div class=\"row\"><button class=\"btn pri\" type=\"submit\">Preview</button></div></form>" +
    "<div class=\"sub\" style=\"margin-top:16px\">One client at a time? Tell the chat, e.g. “Maya Chen's birthday is March 4” or “the Patels got their keys on 2021-06-30”.</div>");
}
function agOccPreviewHtml(csvText, csv, opts, plan) {
  const e = agEsc, n = function(o) { return plan.filter(function(p) { return p.outcome === o; }).length; };
  const unmatched = plan.filter(function(p) { return p.unmatched; }).length, bad = plan.filter(function(p) { return p.bad.length; }).length;
  const sel = function(k) { return "<select name=\"map_" + k + "\"><option value=\"-1\">(none)</option>" + csv.header.map(function(h, i) { return "<option value=\"" + i + "\"" + (opts.map[k] === i ? " selected" : "") + ">" + e(h || "column " + (i + 1)) + "</option>"; }).join("") + "</select>"; };
  const rows = plan.slice(0, 25).map(function(p) {
    const what = p.outcome === "update" ? "<span class=\"pill on\">update</span><div class=\"sub\">" + e(p.client.name) + " (by " + e(p.how) + ")</div>" : p.outcome === "new" ? "<span class=\"pill on\">new client</span>" : "<span class=\"pill\">skip</span><div class=\"sub\">" + e(p.why || "") + "</div>";
    return "<tr><td>" + p.row + "</td><td>" + e(p.name || p.email || "") + "</td><td>" + e(agOccShow(p.birthday)) + "</td><td>" + e(agOccShow(p.anniversary)) + (p.bad.length ? "<div class=\"sub\" style=\"color:var(--red)\">not understood: " + e(p.bad.join(", ")) + "</div>" : "") + "</td><td>" + what + "</td></tr>";
  }).join("");
  const willDo = n("update") + n("new");
  return agOccShell("Import birthdays", "<a class=\"back\" href=\"/import-dates\">‹ Start again</a><h1>Check the import</h1>" +
    "<form method=\"POST\" action=\"/import-dates\"><textarea name=\"csv\" hidden>" + e(csvText) + "</textarea>" +
    "<div class=\"card\"><b>" + csv.rows.length + " rows" + (csv.more ? " (only the first " + AG_OCC_MAX_ROWS + " are read)" : "") + "</b><div class=\"sub\">" + n("update") + " clients get dates · " + n("new") + " new clients · " + n("skip") + " skipped" + (unmatched ? " (" + unmatched + " match no client)" : "") + (bad ? " · " + bad + " with a date not understood" : "") + "</div></div>" +
    "<div class=\"card\"><b>Columns</b>" + AG_OCC_FIELDS.map(function(f) { return "<div class=\"row\" style=\"margin-top:6px\"><label style=\"min-width:190px\">" + e(f[1]) + "</label>" + sel(f[0]) + "</div>"; }).join("") +
    "<div class=\"row\" style=\"margin-top:10px\"><label style=\"min-width:190px\">Dates like 03/04/1980 mean</label><select name=\"order\"><option value=\"mdy\"" + (opts.order === "mdy" ? " selected" : "") + ">March 4 (month first)</option><option value=\"dmy\"" + (opts.order === "dmy" ? " selected" : "") + ">3 April (day first)</option></select></div></div>" +
    "<div class=\"card\"><label style=\"display:flex;gap:8px;align-items:center;color:var(--ink)\"><input type=\"checkbox\" name=\"replace\" value=\"1\"" + (opts.replace ? " checked" : "") + "> Replace dates already on file (otherwise only empty dates are filled)</label>" +
    "<label style=\"display:flex;gap:8px;align-items:center;color:var(--ink);margin-top:8px\"><input type=\"checkbox\" name=\"create\" value=\"1\"" + (opts.create ? " checked" : "") + "> Add rows that match no client as new clients</label>" +
    "<div class=\"row\" style=\"margin-top:6px;padding-left:26px\"><label>as</label><select name=\"kind\">" + AG_OCC_KINDS.map(function(k) { return "<option value=\"" + e(k[0]) + "\"" + (opts.kind === k[0] ? " selected" : "") + ">" + e(k[1]) + "</option>"; }).join("") + "</select></div>" +
    "<div class=\"sub\" style=\"margin-top:6px;padding-left:26px\">New clients get no consent on record, aren't copied to any CRM, and never get an automatic message.</div></div>" +
    "<div class=\"card\"><table><thead><tr><th>Row</th><th>Name</th><th>Birthday</th><th>Home anniversary</th><th>What happens</th></tr></thead><tbody>" + rows + "</tbody></table>" + (plan.length > 25 ? "<div class=\"sub\" style=\"margin-top:6px\">First 25 of " + plan.length + " rows.</div>" : "") + "</div>" +
    "<div class=\"row\"><button class=\"btn\" type=\"submit\" name=\"action\" value=\"preview\">Update the preview</button><button class=\"btn pri\" type=\"submit\" name=\"action\" value=\"import\"" + (willDo ? "" : " disabled") + ">Import " + willDo + " client" + (willDo === 1 ? "" : "s") + "</button></div></form>");
}
async function agOccStats(env, user) {
  const r = await env.DB.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN birthday IS NOT NULL OR dob IS NOT NULL THEN 1 ELSE 0 END) AS b, SUM(CASE WHEN home_anniversary IS NOT NULL THEN 1 ELSE 0 END) AS a, SUM(CASE WHEN fub_json LIKE '%\"custom\"%' AND (fub_json LIKE '%irth%' OR fub_json LIKE '%nniv%') THEN 1 ELSE 0 END) AS f FROM ag_clients WHERE user_id = ? AND archived_at IS NULL").bind(user.id).first();
  return { total: (r && r.total) || 0, birthdays: (r && r.b) || 0, anniversaries: (r && r.a) || 0, fub: (r && r.f) || 0 };
}
async function agOccImportPage(request, env, url) {
  if (!env.DB) return new Response("Not available right now.", { status: 503 });
  await agEnsureTables(env); await agOccEnsure(env);
  const html = function(s, st) { return new Response(s, { status: st || 200, headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store", "X-Robots-Tag": "noindex", "X-Frame-Options": "DENY", "Referrer-Policy": "same-origin" } }); };
  const user = await agSessionUser(request, env);
  if (!user) return Response.redirect(url.origin + "/", 302);
  const access = await agAccessFor(env, user, false);
  if (!access.allowed) return Response.redirect(url.origin + "/", 302);
  if (request.method !== "POST") return html(agOccUploadHtml(null, await agOccStats(env, user)));
  if (request.headers.get("origin") && request.headers.get("origin") !== url.origin) return html("Forbidden.", 403);
  if (Number(request.headers.get("content-length") || 0) > AG_OCC_MAX_BYTES + 200000) return html(agOccUploadHtml({ ok: false, text: "That file is over 2 MB. Export only the name, email, phone and date columns, or split it." }, await agOccStats(env, user)), 413);
  let form; try { form = await request.formData(); } catch (e) { return html(agOccUploadHtml({ ok: false, text: "The upload didn't come through. Try again." }, await agOccStats(env, user)), 400); }
  let text = String(form.get("csv") || "");
  const file = form.get("file");
  if (file && typeof file === "object" && typeof file.text === "function" && file.size) { if (file.size > AG_OCC_MAX_BYTES) return html(agOccUploadHtml({ ok: false, text: "That file is over 2 MB. Export only the name, email, phone and date columns, or split it." }, await agOccStats(env, user)), 413); text = await file.text(); }
  if (text.length > AG_OCC_MAX_BYTES) return html(agOccUploadHtml({ ok: false, text: "That is over 2 MB. Export only the name, email, phone and date columns, or split it." }, await agOccStats(env, user)), 413);
  if (/^PK\u0003\u0004/.test(text) || /\u0000/.test(text.slice(0, 2000))) return html(agOccUploadHtml({ ok: false, text: "That looks like an Excel file. In Excel or Google Sheets choose File → Save as / Download → CSV, then upload the CSV." }, await agOccStats(env, user)), 400);
  const csv = agOccCsv(text);
  if (!csv.header.length || !csv.rows.length) return html(agOccUploadHtml({ ok: false, text: "No rows found. The first line should hold the column names, then one client per line." }, await agOccStats(env, user)), 400);
  const guess = agOccGuess(csv.header), map = {};
  AG_OCC_FIELDS.forEach(function(f) { const v = form.get("map_" + f[0]); const i = v === null ? guess[f[0]] : parseInt(v, 10); map[f[0]] = i >= 0 && i < csv.header.length ? i : -1; });
  const kind = AG_OCC_KINDS.map(function(k) { return k[0]; }).indexOf(String(form.get("kind") || "")) >= 0 ? String(form.get("kind")) : "past client";
  let order = form.get("order") === "dmy" ? "dmy" : form.get("order") === "mdy" ? "mdy" : null;
  if (!order) { /* first look: a value like 25/03 decides it, else month first */ order = "mdy"; for (let i = 0; i < csv.rows.length && i < 500; i++) { [map.birthday, map.anniversary].forEach(function(ci) { const m = ci >= 0 ? /^(\d{1,2})[-/](\d{1,2})/.exec(String(csv.rows[i][ci] || "").trim()) : null; if (m && +m[1] > 12 && +m[2] <= 12) order = "dmy"; }); } }
  const opts = { map: map, order: order, replace: form.get("replace") === "1", create: form.get("create") === "1", kind: kind };
  if (map.birthday < 0 && map.anniversary < 0) return html(agOccPreviewHtml(text, csv, opts, []).replace("<h1>Check the import</h1>", "<h1>Check the import</h1><div class=\"note err\" role=\"status\">No birthday or anniversary column was recognised. Pick them under Columns, then Update the preview.</div>"));
  const plan = await agOccPlan(env, user, csv, opts);
  if (form.get("action") !== "import") return html(agOccPreviewHtml(text, csv, opts, plan));
  const r = await agOccApply(env, user, plan, opts);
  await agLog(env, user.id, "occasions_import", JSON.stringify({ rows: csv.rows.length, updated: r.updated, created: r.created, skipped: plan.length - r.updated - r.created, order: order, replace: opts.replace, create: opts.create, kind: opts.create ? kind : null }));
  return html(agOccUploadHtml({ ok: true, text: "Imported: " + r.updated + " client" + (r.updated === 1 ? "" : "s") + " got dates" + (r.created ? ", " + r.created + " new client" + (r.created === 1 ? "" : "s") + " added" : "") + ", " + (plan.length - r.updated - r.created) + " row" + (plan.length - r.updated - r.created === 1 ? "" : "s") + " skipped. Upcoming dates appear in your morning brief and on Today." }, await agOccStats(env, user)));
}
