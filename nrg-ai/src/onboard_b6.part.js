/* ---------- B6 Branded checklists and intake forms (ONBOARD-B6, 2026-12-17; Andrade Phase 1 plan; generic) ----------
   Three forms every tenant has: a buyer checklist, a seller checklist and a "dream home" questionnaire. The agent sends one to a client
   (chat: send_form, or More → Checklists and forms at app.nrgtech.ca/forms). That makes a private link app.nrgtech.ca/f/<token> for that
   client and, for email or text, a DRAFT on Today with the link: nothing goes out until the agent approves it. The client opens a page with
   the tenant's logo, colours and the agent's name, ticks items or answers questions, saves as they go and sends it back. Then: the answers
   are on the client's record (dream home: budget and areas when empty, a summary in details), a to-do "Review ...", a push notification,
   and a PDF of the answers in the client's documents. Links expire after 120 days, the agent can withdraw one, and a finished form is
   read-only. A tenant can carry its own wording in settings_json.forms.templates[key] (same shape as AG_FORM_TEMPLATES); English only for now. */
const AG_FORM_DAYS = 120, AG_FORM_MAX_ANSWERS = 20000, AG_FORM_MAX_SAVES = 300;
const AG_FORM_TEMPLATES = {
  buyer_checklist: { title: "Buyer checklist", kind: "checklist", intro: "Your path from first showing to getting the keys. Tick what's done as you go; your progress is saved and {agent_first_name} can see it.", sections: [
    { title: "Getting ready", items: [["pre", "Talk to a mortgage specialist and get pre-approved"], ["budget", "Set your budget, including closing costs (land transfer tax, legal fees, moving)"], ["funds", "Have your down payment and deposit funds ready and documented"], ["lawyer", "Choose a real estate lawyer"], ["bra", "Sign the buyer representation agreement with your agent"]] },
    { title: "Finding the home", items: [["list", "Write down your must-haves and nice-to-haves"], ["areas", "Pick the areas you want to see"], ["showings", "Book showings and keep notes or photos of each home"], ["around", "Check the commute, schools and services near your favourites"]] },
    { title: "Making an offer", items: [["terms", "Decide price, deposit, closing date and conditions with your agent"], ["inspect", "Book a home inspection if your offer depends on one"], ["lender", "Send your lender the signed agreement for final approval"], ["cond", "Meet every condition deadline (or waive with your agent's advice)"]] },
    { title: "Before closing", items: [["ins", "Arrange home insurance from the closing date"], ["sign", "Meet your lawyer and sign the closing documents"], ["util", "Set up hydro, gas, water, internet and mail forwarding"], ["movers", "Book movers"], ["visit", "Visit the home before closing, if your agreement allows it"]] }
  ] },
  seller_checklist: { title: "Seller checklist", kind: "checklist", intro: "Everything to get your home sold and handed over smoothly. Tick what's done as you go; your progress is saved and {agent_first_name} can see it.", sections: [
    { title: "Getting ready", items: [["price", "Agree on the pricing strategy with your agent"], ["listing", "Sign the listing agreement"], ["docs", "Gather documents: property tax bill, utility costs, survey, mortgage statement, warranties and receipts for upgrades (condo: status certificate)"], ["mortgage", "Tell your lender you are selling and ask about any penalty"]] },
    { title: "Preparing the home", items: [["declutter", "Declutter and put away personal photos"], ["repairs", "Fix small things: leaky taps, burned-out bulbs, scuffed walls"], ["clean", "Deep clean, windows included"], ["curb", "Tidy the yard, the entrance and the driveway"], ["photos", "Get the home ready for photo day"]] },
    { title: "Showings and offers", items: [["away", "Plan where you (and any pets) go during showings"], ["valuables", "Keep valuables and medication out of sight"], ["offers", "Review offers with your agent"], ["help", "Help with conditions: inspection access, papers the buyer's lender asks for"]] },
    { title: "Before closing", items: [["lawyer", "Choose a lawyer and send them the agreement"], ["movers", "Book movers"], ["util", "Cancel or transfer utilities, insurance and internet from the closing date"], ["keys", "Leave the keys, manuals, garage remotes and codes"], ["condition", "Leave the home clean and in the condition agreed"]] }
  ] },
  dream_home: { title: "Your dream home", kind: "questions", intro: "A few questions so {agent_first_name} knows exactly what to look for. Answer what you can; you can save and come back.", sections: [
    { title: "About your move", items: [["timeline", "When would you like to move?", "choice", ["As soon as possible", "In 1 to 3 months", "In 3 to 6 months", "In 6 to 12 months", "Just looking for now"]], ["with", "Who is buying with you?", "text"], ["now", "Where do you live now?", "choice", ["Renting", "I own and will sell", "I own and will keep it", "With family", "Other"]], ["preapproved", "Are you pre-approved for a mortgage?", "choice", ["Yes", "In progress", "Not yet", "Paying cash"]]] },
    { title: "The home", items: [["price", "Price range", "text", null, "budget"], ["areas", "Areas or neighbourhoods", "text", null, "areas"], ["type", "Type of home", "choice", ["Detached", "Semi-detached", "Townhouse", "Condo apartment", "Open to any"]], ["beds", "Bedrooms", "choice", ["1", "2", "3", "4", "5 or more"]], ["baths", "Bathrooms", "choice", ["1", "1.5", "2", "2.5", "3 or more"]], ["parking", "Parking", "choice", ["Not needed", "One spot", "A garage", "Two or more"]], ["must", "Must-haves", "long"], ["nice", "Nice-to-haves", "long"], ["never", "Deal-breakers", "long"]] },
    { title: "Your days", items: [["commute", "Where do you commute to, and how?", "text"], ["schools", "Schools or services you want close by", "text"], ["notes", "Anything else {agent_first_name} should know?", "long"]] }
  ] }
};
const AG_FORM_KEYS = ["buyer_checklist", "seller_checklist", "dream_home"];
let agFormReady = false;
async function agFormEnsure(env) {
  if (agFormReady) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS ag_form_links (id INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id INTEGER, user_id INTEGER NOT NULL, client_id INTEGER, template TEXT NOT NULL, token TEXT NOT NULL UNIQUE, status TEXT NOT NULL DEFAULT 'sent', answers_json TEXT, done_count INTEGER DEFAULT 0, total INTEGER DEFAULT 0, saves INTEGER DEFAULT 0, approval_id INTEGER, doc_id INTEGER, created_at TEXT, opened_at TEXT, updated_at TEXT, completed_at TEXT, expires_at TEXT)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS ag_form_links_user ON ag_form_links (user_id, id)").run();
  agFormReady = true;
}
/* The template for a tenant: its own wording when settings_json.forms.templates[key] is well-formed, else ours. Items become {id, text, type, options, maps}. */
function agFormTemplate(tenant, key) {
  if (AG_FORM_KEYS.indexOf(key) < 0) return null;
  let own = null; try { const ts = agTenantSettings(tenant); own = ts.forms && ts.forms.templates && ts.forms.templates[key]; } catch (e) { own = null; }
  const base = AG_FORM_TEMPLATES[key], src = own && Array.isArray(own.sections) && own.sections.length ? own : base;
  const seen = {};
  const sections = (src.sections || []).slice(0, 12).map(function(s) {
    const items = (Array.isArray(s.items) ? s.items : []).slice(0, 30).map(function(it) {
      const a = Array.isArray(it) ? it : [it && it.id, it && it.text, it && it.type, it && it.options, it && it.maps];
      const id = String(a[0] || "").replace(/[^a-z0-9_]/gi, "").slice(0, 24), text = agClip(a[1], 300);
      if (!id || !text || seen[id]) return null; seen[id] = 1;
      const type = base.kind === "checklist" ? "check" : (["text", "long", "choice"].indexOf(a[2]) >= 0 ? a[2] : "text");
      return { id: id, text: text, type: type, options: type === "choice" && Array.isArray(a[3]) ? a[3].map(function(o) { return agClip(o, 80); }).filter(Boolean).slice(0, 12) : null, maps: a[4] === "budget" || a[4] === "areas" ? a[4] : null };
    }).filter(Boolean);
    return items.length ? { title: agClip(s.title, 120), items: items } : null;
  }).filter(Boolean);
  return { key: key, title: agClip(src.title, 120) || base.title, kind: base.kind, intro: agClip(src.intro, 600) || base.intro, sections: sections };
}
function agFormItems(tpl) { const out = []; tpl.sections.forEach(function(s) { s.items.forEach(function(it) { out.push(it); }); }); return out; }
function agFormFill(text, user) { const first = String(user.name || "").trim().split(/\s+/)[0] || "your agent"; return String(text || "").split("{agent_first_name}").join(first).split("{agent_name}").join(user.name || "your agent"); }
function agFormUrl(token) { return "https://" + AG_HOST + "/f/" + token; }
function agFormCount(tpl, ans) {
  const items = agFormItems(tpl); let done = 0;
  items.forEach(function(it) { const v = ans[it.id]; if (it.type === "check" ? v === true : (v != null && String(v).trim() !== "")) done++; });
  return { done: done, total: items.length };
}
function agFormLabel(key) { return (AG_FORM_TEMPLATES[key] || { title: key }).title.toLowerCase().replace(/^your /, ""); }
/* Read the posted answers against the template: checkboxes on/off, text clipped, choices only from the list. */
function agFormReadAnswers(tpl, form) {
  const ans = {};
  agFormItems(tpl).forEach(function(it) {
    const v = form.get("q_" + it.id);
    if (it.type === "check") ans[it.id] = v === "1";
    else if (it.type === "choice") { if (v && it.options.indexOf(String(v)) >= 0) ans[it.id] = String(v); }
    else if (v != null && String(v).trim()) ans[it.id] = agClip(String(v).trim(), it.type === "long" ? 2000 : 300);
  });
  const c = form.get("comment"); if (c && String(c).trim()) ans._comment = agClip(String(c).trim(), 2000);
  return ans;
}
/* Make (or reuse) the client's link for a form. Reuses one that is still open for the same client and form. */
async function agFormLinkFor(env, tenant, user, client, key) {
  await agFormEnsure(env);
  const open = await env.DB.prepare("SELECT * FROM ag_form_links WHERE user_id = ? AND client_id = ? AND template = ? AND status IN ('sent','opened','started') AND expires_at > ? ORDER BY id DESC LIMIT 1").bind(user.id, client.id, key, agNow()).first();
  if (open) return { link: open, reused: true };
  const tpl = agFormTemplate(tenant, key), now = agNow(), token = agRandomHex(12);
  const r = await env.DB.prepare("INSERT INTO ag_form_links (tenant_id, user_id, client_id, template, token, status, answers_json, done_count, total, created_at, updated_at, expires_at) VALUES (?,?,?,?,?, 'sent', '{}', 0, ?, ?, ?, ?)")
    .bind(tenant ? tenant.id : null, user.id, client.id, key, token, agFormItems(tpl).length, now, now, new Date(Date.now() + AG_FORM_DAYS * 86400000).toISOString()).run();
  await agLog(env, user.id, "form_link", key + " client " + client.id);
  return { link: await env.DB.prepare("SELECT * FROM ag_form_links WHERE id = ?").bind(r.meta.last_row_id).first(), reused: false };
}
/* A draft on Today with the link (email or text). Never sends. */
async function agFormDraft(env, tenant, user, client, link, channel) {
  const tpl = agFormTemplate(tenant, link.template), first = String(client.name || "").trim().split(/\s+/)[0] || "there", me = String(user.name || "").trim().split(/\s+/)[0] || "";
  const email = client.email && !agPlaceholderEmail(client.email) && agEmailOk(String(client.email).toLowerCase()) ? client.email : null;
  let kind = channel === "text" ? "text" : "email";
  if (kind === "text" && !(client.phone && await agSmsConn(env, tenant))) kind = email ? "email" : null;
  if (kind === "email" && !email) kind = null;
  if (!kind) return { error: client.phone ? "No email on file for " + client.name + ", and texting isn't connected. Share the link yourself: " + agFormUrl(link.token) : "No email or mobile number on file for " + client.name + ". Share the link yourself: " + agFormUrl(link.token) };
  const what = tpl.kind === "checklist" ? "your " + tpl.title.toLowerCase() : "a few questions about the home you're looking for";
  const body = kind === "text"
    ? "Hi " + first + ", here's " + what + ": " + agFormUrl(link.token) + " You can save as you go. " + (me ? "- " + me : "")
    : "Hi " + first + ",\n\nHere is " + what + ". It takes a few minutes, you can save as you go and come back any time:\n\n" + agFormUrl(link.token) + "\n\nWhen you're done, press \"Send to " + (me || "me") + "\" at the bottom and I'll get your answers right away.\n\n" + (me || "");
  const now = agNow();
  const r = await env.DB.prepare("INSERT INTO ag_approvals (user_id, kind, to_addr, subject, body, context, client_id, lead_source, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
    .bind(user.id, kind, kind === "email" ? email : client.phone, kind === "email" ? tpl.title : null, agClip(body, kind === "text" ? 600 : 4000), agClip(tpl.title + " link for " + client.name + ". Their answers come back to you as a to-do and a PDF on their record.", 600), client.id, "form", "waiting", now, now).run();
  await env.DB.prepare("UPDATE ag_form_links SET approval_id = ?, updated_at = ? WHERE id = ?").bind(r.meta.last_row_id, now, link.id).run();
  return { ok: true, approval_id: r.meta.last_row_id, channel: kind, to: kind === "email" ? email : client.phone };
}
function agFormStatusText(l) {
  if (l.status === "done") return "finished " + String(l.completed_at || "").slice(0, 10);
  if (l.status === "withdrawn") return "withdrawn";
  if (l.expires_at && l.expires_at < agNow()) return "expired";
  if (l.status === "started") return l.done_count + " of " + l.total + " so far";
  if (l.status === "opened") return "opened, nothing filled in yet";
  return "not opened yet";
}
/* Chat tools send_form + form_status; undefined for every other tool. */
async function agFormTool(env, user, name, input, cards) {
  if (name !== "send_form" && name !== "form_status") return undefined;
  await agFormEnsure(env);
  const tenant = await agTenantFor(env, user);
  if (name === "form_status") {
    const c = input.client_name ? await agFindClient(env, user.id, input.client_name) : null;
    if (input.client_name && !c) return { error: "No client called " + agClip(input.client_name, 80) + "." };
    const rows = ((await (c ? env.DB.prepare("SELECT l.*, c.name AS client_name FROM ag_form_links l LEFT JOIN ag_clients c ON c.id = l.client_id WHERE l.user_id = ? AND l.client_id = ? ORDER BY l.id DESC LIMIT 20").bind(user.id, c.id)
      : env.DB.prepare("SELECT l.*, c.name AS client_name FROM ag_form_links l LEFT JOIN ag_clients c ON c.id = l.client_id WHERE l.user_id = ? ORDER BY l.id DESC LIMIT 20").bind(user.id)).all()).results) || [];
    return { count: rows.length, forms: rows.map(function(l) { return { client: l.client_name, form: agFormLabel(l.template), status: agFormStatusText(l), link: agFormUrl(l.token), pdf_document_id: l.doc_id || null }; }), note: rows.length ? "Finished forms are saved as a PDF on the client's record (list_documents)." : "No forms sent yet. send_form sends a buyer checklist, seller checklist or dream home questionnaire." };
  }
  const key = AG_FORM_KEYS.indexOf(input.form) >= 0 ? input.form : /seller/i.test(input.form || "") ? "seller_checklist" : /dream|question|intake|wish/i.test(input.form || "") ? "dream_home" : /buyer/i.test(input.form || "") ? "buyer_checklist" : null;
  if (!key) return { error: "Which form: buyer_checklist, seller_checklist or dream_home?" };
  const client = await agFindClient(env, user.id, input.client_name || "");
  if (!client) return { error: "No client called " + agClip(input.client_name, 80) + ". Save them first (save_client), with their email or mobile." };
  const got = await agFormLinkFor(env, tenant, user, client, key);
  const link = got.link, url = agFormUrl(link.token);
  if (input.channel === "link") return { ok: true, client: client.name, form: agFormLabel(key), link: url, reused: got.reused, note: "Nothing was sent; share the link yourself." };
  const d = await agFormDraft(env, tenant, user, client, link, input.channel === "text" ? "text" : "email");
  if (d.error) return { ok: false, link: url, error: d.error };
  return { ok: true, client: client.name, form: agFormLabel(key), link: url, reused: got.reused, drafted: d.channel, to: d.to, note: "The " + d.channel + " with the link is a draft on Today; nothing goes out until the agent approves it. When the client sends the form back, the agent gets a to-do, a notification and a PDF of the answers on the client's record." };
}
/* ---------- the client's page: app.nrgtech.ca/f/<token> (public, private link) ---------- */
function agFormPageShell(brand, title, inner) {
  const col = brand.colors || {}, pri = col.primary || AG_BRAND_DEFAULT_COLORS.primary, ink = col.ink || AG_BRAND_DEFAULT_COLORS.ink;
  const fontCss = brand.fonts && brand.fonts.google_css ? "<link rel=\"stylesheet\" href=\"" + agEsc(brand.fonts.google_css) + "\">" : "";
  const ff = (brand.fonts && brand.fonts.body ? "'" + brand.fonts.body.replace(/'/g, "") + "'," : "") + "Inter,-apple-system,Segoe UI,Arial,sans-serif", fh = (brand.fonts && brand.fonts.heading ? "'" + brand.fonts.heading.replace(/'/g, "") + "'," : "") + ff;
  return "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" + agEsc(title) + " · " + agEsc(brand.name || "") + "</title><meta name=\"robots\" content=\"noindex,nofollow\">" + fontCss +
    "<style>:root{--pri:" + pri + ";--ink:" + ink + ";--sub:#5f6470;--line:#e3e5ea;--bg:#f6f7f9}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 " + ff + "}" +
    ".top{background:#fff;border-bottom:3px solid var(--pri)}.top .in{max-width:720px;margin:0 auto;padding:14px 16px;display:flex;align-items:center;gap:12px}.top img{max-height:44px;max-width:180px}.top b{font-family:" + fh + ";font-size:17px}" +
    ".wrap{max-width:720px;margin:0 auto;padding:18px 16px 60px}h1{font-family:" + fh + ";font-size:26px;margin:6px 0 6px}h2{font-family:" + fh + ";font-size:17px;margin:0 0 10px;color:var(--pri)}.sub{color:var(--sub);font-size:14px}" +
    ".card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:16px;margin:12px 0}.ck{display:flex;gap:12px;align-items:flex-start;padding:9px 0;border-top:1px solid var(--line);cursor:pointer}.ck:first-of-type{border-top:0}.ck input{width:22px;height:22px;margin-top:1px;accent-color:var(--pri);flex:none}" +
    ".q{padding:9px 0;border-top:1px solid var(--line)}.q:first-of-type{border-top:0}.q label{display:block;font-weight:600;font-size:15px;margin-bottom:6px}input[type=text],select,textarea{font:inherit;width:100%;border:1px solid var(--line);border-radius:10px;padding:9px 11px;background:#fff;color:var(--ink)}textarea{resize:vertical}" +
    ".bar{height:8px;background:#e9ebef;border-radius:8px;overflow:hidden;margin:8px 0 2px}.bar i{display:block;height:100%;background:var(--pri)}.btns{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}" +
    ".btn{font:inherit;border:1px solid var(--line);background:#fff;border-radius:980px;padding:11px 20px;cursor:pointer;color:var(--ink)}.btn.pri{background:var(--pri);border-color:var(--pri);color:#fff;font-weight:600}.note{padding:11px 13px;border-radius:10px;margin:12px 0;font-size:15px;background:#e8f5ef}.note.err{background:#fdecea}" +
    ".agent{font-size:14px;color:var(--sub);margin-top:24px;border-top:1px solid var(--line);padding-top:12px}.yes{color:var(--pri);font-weight:700}.foot{font-size:12px;color:var(--sub);margin-top:18px}</style></head><body>" +
    "<div class=\"top\"><div class=\"in\">" + (brand.logo_url ? "<img src=\"" + agEsc(brand.logo_url) + "\" alt=\"" + agEsc(brand.name || "") + "\">" : "<b>" + agEsc(brand.name || "") + "</b>") + "</div></div><div class=\"wrap\">" + inner + "</div></body></html>";
}
function agFormBrand(tenant) {
  const b = agBrand(tenant || { name: "", settings_json: "{}" });
  return { name: b.name, colors: b.colors, fonts: b.fonts, logo_url: b.logo ? b.logo.url : b.mark ? b.mark.url : null };
}
function agFormPageHtml(tpl, user, link, ans, notice, opts) {
  const e = agEsc, done = link.status === "done", ro = done || opts.preview, cnt = agFormCount(tpl, ans);
  const first = String(user.name || "").trim().split(/\s+/)[0] || "your agent", sig = typeof agSigGet === "function" ? agSigGet(user) : { fields: {} };
  const sections = tpl.sections.map(function(s) {
    return "<div class=\"card\"><h2>" + e(agFormFill(s.title, user)) + "</h2>" + s.items.map(function(it) {
      const v = ans[it.id], name = "q_" + it.id, t = e(agFormFill(it.text, user));
      if (it.type === "check") return ro ? "<div class=\"ck\"><span class=\"" + (v === true ? "yes" : "sub") + "\" style=\"width:22px;flex:none\">" + (v === true ? "✓" : "○") + "</span><span>" + t + "</span></div>"
        : "<label class=\"ck\"><input type=\"checkbox\" name=\"" + name + "\" value=\"1\"" + (v === true ? " checked" : "") + "><span>" + t + "</span></label>";
      if (ro) return "<div class=\"q\"><label>" + t + "</label><div class=\"" + (v ? "" : "sub") + "\" style=\"white-space:pre-wrap\">" + e(v || "Not answered") + "</div></div>";
      if (it.type === "choice") return "<div class=\"q\"><label for=\"" + name + "\">" + t + "</label><select id=\"" + name + "\" name=\"" + name + "\"><option value=\"\">Choose</option>" + it.options.map(function(o) { return "<option" + (v === o ? " selected" : "") + ">" + e(o) + "</option>"; }).join("") + "</select></div>";
      if (it.type === "long") return "<div class=\"q\"><label for=\"" + name + "\">" + t + "</label><textarea id=\"" + name + "\" name=\"" + name + "\" rows=\"3\" maxlength=\"2000\">" + e(v || "") + "</textarea></div>";
      return "<div class=\"q\"><label for=\"" + name + "\">" + t + "</label><input type=\"text\" id=\"" + name + "\" name=\"" + name + "\" maxlength=\"300\" value=\"" + e(v || "") + "\"></div>";
    }).join("") + "</div>";
  }).join("");
  const comment = tpl.kind === "checklist" ? (ro ? (ans._comment ? "<div class=\"card\"><h2>Notes for " + e(first) + "</h2><div style=\"white-space:pre-wrap\">" + e(ans._comment) + "</div></div>" : "")
    : "<div class=\"card\"><h2>Questions or notes for " + e(first) + "</h2><textarea name=\"comment\" rows=\"3\" maxlength=\"2000\">" + e(ans._comment || "") + "</textarea></div>") : "";
  const pct = cnt.total ? Math.round(100 * cnt.done / cnt.total) : 0;
  const head = "<h1>" + e(tpl.title) + "</h1>" + (opts.client ? "<div class=\"sub\">For " + e(opts.client) + "</div>" : "") +
    (opts.preview ? "<div class=\"note\" role=\"status\">Preview: this is what your client sees. Nothing here is saved.</div>" : "") +
    (notice ? "<div class=\"note" + (notice.ok ? "" : " err") + "\" role=\"status\">" + e(notice.text) + "</div>" : "") +
    (done ? "" : "<p>" + e(agFormFill(tpl.intro, user)) + "</p>") +
    "<div class=\"sub\">" + (tpl.kind === "checklist" ? cnt.done + " of " + cnt.total + " done" : cnt.done + " of " + cnt.total + " answered") + "</div><div class=\"bar\"><i style=\"width:" + pct + "%\"></i></div>";
  const agent = "<div class=\"agent\">Your agent: <b>" + e(user.name || "") + "</b>" + (user.brokerage ? ", " + e(user.brokerage) : "") + (sig.fields && sig.fields.phone ? " · " + e(sig.fields.phone) : "") + (user.email ? " · " + e(user.email) : "") + "</div>" +
    "<div class=\"foot\">This page is private to you. Your answers go only to " + e(first) + " and stay on your client record with them.</div>";
  if (ro) return head + sections + comment + agent;
  return head + "<form method=\"POST\" action=\"/f/" + e(link.token) + "\">" + sections + comment +
    "<div class=\"btns\"><button class=\"btn\" type=\"submit\" name=\"action\" value=\"save\">Save my progress</button><button class=\"btn pri\" type=\"submit\" name=\"action\" value=\"submit\">Send to " + e(first) + "</button></div></form>" + agent;
}
async function agFormPublic(request, env, url, path) {
  const html = function(s, st) { return new Response(s, { status: st || 200, headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store", "X-Robots-Tag": "noindex, nofollow", "X-Frame-Options": "DENY", "Referrer-Policy": "same-origin" /* not no-referrer: browsers then post Origin: null and the save is refused; same-origin still keeps the link out of other sites' logs */ } }); };
  const gone = function(text, st) { return html(agFormPageShell({ name: "NRG Agent", colors: {}, fonts: {} }, "Form", "<h1>This link isn't active</h1><p class=\"sub\">" + agEsc(text) + "</p>"), st || 404); };
  if (!env.DB) return gone("Please try again in a minute.", 503);
  await agEnsureTables(env); await agFormEnsure(env);
  const pv = /^\/f\/preview\/([a-z_]+)$/.exec(path);
  if (pv) { /* the agent's own preview, signed in */
    const me = await agSessionUser(request, env); if (!me) return Response.redirect(url.origin + "/", 302);
    const tenant = await agTenantFor(env, me), tpl = agFormTemplate(tenant, pv[1]); if (!tpl) return gone("No such form.");
    return html(agFormPageShell(agFormBrand(tenant), tpl.title, agFormPageHtml(tpl, me, { token: "preview", status: "sent" }, {}, null, { preview: true, client: "your client" })));
  }
  const m = /^\/f\/([a-f0-9]{24})$/.exec(path);
  if (!m) return gone("Check the link in your message, or ask your agent for a new one.");
  const link = await env.DB.prepare("SELECT * FROM ag_form_links WHERE token = ?").bind(m[1]).first();
  if (!link || link.status === "withdrawn") return gone("Ask your agent for a new one.");
  if (link.status !== "done" && link.expires_at && link.expires_at < agNow()) return gone("It has expired. Ask your agent for a new one.", 410);
  const user = await env.DB.prepare("SELECT * FROM ag_users WHERE id = ?").bind(link.user_id).first();
  if (!user) return gone("Ask your agent for a new one.");
  const tenant = await agTenantFor(env, user), tpl = agFormTemplate(tenant, link.template), brand = agFormBrand(tenant);
  const client = link.client_id ? await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ? AND user_id = ?").bind(link.client_id, user.id).first() : null;
  let ans = {}; try { ans = JSON.parse(link.answers_json || "{}") || {}; } catch (e) { ans = {}; }
  const page = function(notice, st) { return html(agFormPageShell(brand, tpl.title, agFormPageHtml(tpl, user, link, ans, notice, { client: client ? client.name : null })), st); };
  if (request.method !== "POST") {
    if (link.status === "sent") { await env.DB.prepare("UPDATE ag_form_links SET status = 'opened', opened_at = ?, updated_at = ? WHERE id = ? AND status = 'sent'").bind(agNow(), agNow(), link.id).run(); link.status = "opened"; await agLog(env, user.id, "form_opened", link.template + " link " + link.id); }
    return page(link.status === "done" ? { ok: true, text: "Thank you. " + (String(user.name || "").split(" ")[0] || "Your agent") + " has your answers." } : null);
  }
  if (request.headers.get("origin") && request.headers.get("origin") !== url.origin) return gone("Please use the page from your message.", 403);
  if (link.status === "done") return page({ ok: true, text: "This was already sent. Thank you." });
  if ((link.saves || 0) >= AG_FORM_MAX_SAVES) return page({ ok: false, text: "This form has been saved too many times. Please contact your agent." }, 429);
  if (Number(request.headers.get("content-length") || 0) > AG_FORM_MAX_ANSWERS * 3) return page({ ok: false, text: "That is too long to save. Please shorten your notes." }, 413);
  let form; try { form = await request.formData(); } catch (e) { return page({ ok: false, text: "That didn't come through. Please try again." }, 400); }
  ans = agFormReadAnswers(tpl, form);
  const js = JSON.stringify(ans); if (js.length > AG_FORM_MAX_ANSWERS) return page({ ok: false, text: "That is too long to save. Please shorten your notes." }, 413);
  const cnt = agFormCount(tpl, ans), now = agNow(), submit = form.get("action") === "submit";
  await env.DB.prepare("UPDATE ag_form_links SET answers_json = ?, done_count = ?, total = ?, saves = COALESCE(saves, 0) + 1, status = ?, updated_at = ?, completed_at = ?, opened_at = COALESCE(opened_at, ?) WHERE id = ? AND status <> 'done'")
    .bind(js, cnt.done, cnt.total, submit ? "done" : "started", now, submit ? now : null, now, link.id).run();
  link.status = submit ? "done" : "started"; link.done_count = cnt.done; link.total = cnt.total; link.completed_at = submit ? now : null;
  if (!submit) return page({ ok: true, text: "Saved. You can close this page and come back with the same link." });
  let res = {}; try { res = await agFormFinish(env, tenant, user, link, tpl, ans, client); } catch (e) { await agLog(env, user.id, "form_error", agClip(String(e && e.message || e), 200)); }
  await agLog(env, user.id, "form_done", link.template + " link " + link.id + " " + cnt.done + "/" + cnt.total + (res.doc_id ? " pdf " + res.doc_id : ""));
  return page({ ok: true, text: "Thank you, it's sent. " + (String(user.name || "").split(" ")[0] || "Your agent") + " has your answers." });
}
/* After the client sends it: client details, a PDF on their record, a to-do and a push. Each step is best effort. */
async function agFormFinish(env, tenant, user, link, tpl, ans, client) {
  const out = {}, now = agNow(), day = new Date().toLocaleDateString("en-CA", { timeZone: AG_TZ }), items = agFormItems(tpl), cnt = agFormCount(tpl, ans);
  const open = items.filter(function(it) { return it.type === "check" && ans[it.id] !== true; }).map(function(it) { return agFormFill(it.text, user); });
  const summary = tpl.kind === "checklist" ? tpl.title + " sent back " + day + ": " + cnt.done + " of " + cnt.total + " done" + (open.length ? "; still open: " + open.slice(0, 6).join("; ") + (open.length > 6 ? " and " + (open.length - 6) + " more" : "") : "") + (ans._comment ? ". Their note: " + ans._comment : "") + "."
    : tpl.title + " (" + day + "): " + items.filter(function(it) { return ans[it.id]; }).map(function(it) { return agFormFill(it.text, user).replace(/\?$/, "") + ": " + ans[it.id]; }).join("; ") + ".";
  if (client) {
    try {
      const sets = ["details = ?", "updated_at = ?"], binds = [agClip((client.details ? client.details + "\n" : "") + agClip(summary, 1500), 4000), now];
      items.forEach(function(it) { if (it.maps && ans[it.id] && !client[it.maps]) { sets.push(it.maps + " = ?"); binds.push(agClip(ans[it.id], 200)); } });
      const st = env.DB.prepare("UPDATE ag_clients SET " + sets.join(", ") + " WHERE id = ?");
      await st.bind.apply(st, binds.concat([client.id])).run();
    } catch (e) { /* the rest still happens */ }
  }
  try {
    const spec = { title: tpl.title, subtitle: (client ? client.name + " · " : "") + "sent back " + day, client: client ? client.name : "", date: day, cover: false, sections: [{ heading: client ? client.name : tpl.title, blocks: [{ type: "p", text: (tpl.kind === "checklist" ? tpl.title : "Answers") + " sent back " + day + " · " + cnt.done + " of " + cnt.total + (tpl.kind === "checklist" ? " done" : " answered") }] }].concat(tpl.sections.map(function(s) {
      return { heading: agFormFill(s.title, user), blocks: [tpl.kind === "checklist" ? { type: "table", columns: ["Item", "Done"], align: ["l", "l"], rows: s.items.map(function(it) { return [agFormFill(it.text, user), ans[it.id] === true ? "Yes" : "Not yet"]; }) }
        : { type: "table", columns: ["Question", "Answer"], align: ["l", "l"], rows: s.items.map(function(it) { return [agFormFill(it.text, user), ans[it.id] || "-"]; }) }] };
    })).concat(ans._comment ? [{ heading: "Their notes", blocks: [{ type: "p", text: ans._comment }] }] : []) };
    const bytes = await agDocBytes(env, tenant, user, spec, "pdf");
    const doc = await agDocStore(env, tenant, user, { title: tpl.title + (client ? " - " + client.name : ""), kind: "checklist", format: "pdf", client_id: client ? client.id : null, spec: spec, bytes: bytes });
    out.doc_id = doc && doc.id;
    if (out.doc_id) await env.DB.prepare("UPDATE ag_form_links SET doc_id = ? WHERE id = ?").bind(out.doc_id, link.id).run();
  } catch (e) { await agLog(env, user.id, "form_error", "pdf: " + agClip(String(e && e.message || e), 160)); }
  try {
    await env.DB.prepare("INSERT INTO ag_tasks (user_id, title, notes, due_date, due_time, client_id, status, source, created_at) VALUES (?,?,?,?,?,?,?,?,?)")
      .bind(user.id, agClip("Review " + (client ? client.name + "'s " : "the ") + tpl.title.toLowerCase().replace(/^your /, ""), 200), agClip(summary, 1000), day, null, client ? client.id : null, "open", "form", now).run();
  } catch (e) { /* the form is still saved */ }
  if (typeof agPushUser === "function") { try { await agPushUser(env, user.id, { title: (client ? client.name : "A client") + " sent back the " + agFormLabel(link.template), body: (tpl.kind === "checklist" ? cnt.done + " of " + cnt.total + " done" : cnt.done + " of " + cnt.total + " answered") + ". The PDF is on their record.", url: "/?tab=today", tag: "form-" + link.id, ttl: 24 * 3600 }); } catch (e) { /* push is best effort */ } }
  return out;
}
/* ---------- the agent's page: app.nrgtech.ca/forms (More → Checklists and forms) ---------- */
function agFormsListHtml(tenant, user, rows, clients, notice, made) {
  const e = agEsc;
  const opts = AG_FORM_KEYS.map(function(k) { return "<option value=\"" + k + "\">" + e(agFormTemplate(tenant, k).title) + "</option>"; }).join("");
  const rowHtml = rows.map(function(l) {
    const live = l.status !== "done" && l.status !== "withdrawn" && !(l.expires_at && l.expires_at < agNow());
    return "<tr><td>" + e(l.client_name || "-") + "</td><td>" + e(agFormTemplate(tenant, l.template).title) + "</td><td>" + (l.status === "done" ? "<span class=\"pill on\">finished</span>" : "<span class=\"pill\">" + e(agFormStatusText(l)) + "</span>") + "<div class=\"sub\">sent " + e(String(l.created_at || "").slice(0, 10)) + "</div></td><td>" +
      (live ? "<input readonly value=\"" + e(agFormUrl(l.token)) + "\" style=\"width:100%;font-size:12px\" aria-label=\"Link\"><form method=\"POST\" action=\"/forms\" class=\"row\" style=\"margin-top:6px\"><input type=\"hidden\" name=\"link\" value=\"" + l.id + "\"><button class=\"btn\" name=\"action\" value=\"draft_email\">Draft email</button><button class=\"btn\" name=\"action\" value=\"draft_text\">Draft text</button><button class=\"btn\" name=\"action\" value=\"withdraw\">Withdraw</button></form>"
        : l.doc_id ? "<a href=\"/api/documents/" + l.doc_id + "/file\">Open the PDF</a>" : "") + "</td></tr>";
  }).join("");
  return agCadPageShell("Checklists and forms", "<a class=\"back\" href=\"/\">‹ Back to NRG Agent</a><h1>Checklists and forms</h1>" +
    "<div class=\"sub\">Send a client a branded buyer checklist, seller checklist or dream home questionnaire. They get a private page with your logo, save as they go and send it back; you get a to-do, a notification and a PDF of their answers on their record. Drafts wait on Today for your OK; nothing is sent by itself. You can also ask in chat: \"send the Smiths the buyer checklist\".</div>" +
    (notice ? "<div class=\"note " + (notice.ok ? "ok" : "err") + "\" role=\"status\">" + e(notice.text) + "</div>" : "") +
    (made ? "<div class=\"card\"><b>Link for " + e(made.client) + "</b><input readonly value=\"" + e(made.url) + "\" style=\"width:100%;margin-top:6px\" aria-label=\"New link\"></div>" : "") +
    "<form method=\"POST\" action=\"/forms\" class=\"card\"><b>Send a form</b><div class=\"row\" style=\"margin-top:8px\"><label>Client <select name=\"client\">" + (clients.length ? clients.map(function(c) { return "<option value=\"" + c.id + "\">" + e(c.name) + "</option>"; }).join("") : "<option value=\"\">No clients yet</option>") + "</select></label>" +
    "<label>Form <select name=\"form\">" + opts + "</select></label></div><div class=\"row\" style=\"margin-top:10px\"><button class=\"btn pri\" name=\"action\" value=\"create_email\">Draft an email</button><button class=\"btn\" name=\"action\" value=\"create_text\">Draft a text</button><button class=\"btn\" name=\"action\" value=\"create_link\">Just the link</button></div></form>" +
    "<div class=\"sub\">See what clients see: " + AG_FORM_KEYS.map(function(k) { return "<a style=\"color:var(--teal)\" href=\"/f/preview/" + k + "\">" + e(agFormTemplate(tenant, k).title) + "</a>"; }).join(" · ") + "</div>" +
    "<h2>Sent</h2>" + (rowHtml ? "<div class=\"card\"><table><thead><tr><th>Client</th><th>Form</th><th>Progress</th><th></th></tr></thead><tbody>" + rowHtml + "</tbody></table></div>" : "<div class=\"sub\">None yet.</div>"));
}
async function agFormsPage(request, env, url) {
  if (!env.DB) return new Response("Not available right now.", { status: 503 });
  await agEnsureTables(env); await agFormEnsure(env);
  const html = function(s, st) { return new Response(s, { status: st || 200, headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store", "X-Robots-Tag": "noindex", "X-Frame-Options": "DENY", "Referrer-Policy": "same-origin" } }); };
  const user = await agSessionUser(request, env);
  if (!user) return Response.redirect(url.origin + "/", 302);
  const access = await agAccessFor(env, user, false);
  if (!access.allowed) return Response.redirect(url.origin + "/", 302);
  const tenant = await agTenantFor(env, user);
  const load = async function() {
    const rows = ((await env.DB.prepare("SELECT l.*, c.name AS client_name FROM ag_form_links l LEFT JOIN ag_clients c ON c.id = l.client_id WHERE l.user_id = ? ORDER BY l.id DESC LIMIT 100").bind(user.id).all()).results) || [];
    const clients = ((await env.DB.prepare("SELECT id, name FROM ag_clients WHERE user_id = ? AND archived_at IS NULL ORDER BY name COLLATE NOCASE LIMIT 1000").bind(user.id).all()).results) || [];
    return { rows: rows, clients: clients };
  };
  const show = async function(notice, made, st) { const d = await load(); return html(agFormsListHtml(tenant, user, d.rows, d.clients, notice, made), st); };
  if (request.method !== "POST") return show(null, null);
  if (request.headers.get("origin") && request.headers.get("origin") !== url.origin) return html("Forbidden.", 403);
  let form; try { form = await request.formData(); } catch (e) { return show({ ok: false, text: "That didn't come through. Try again." }, null, 400); }
  const action = String(form.get("action") || "");
  if (/^create_/.test(action)) {
    const key = AG_FORM_KEYS.indexOf(String(form.get("form"))) >= 0 ? String(form.get("form")) : null;
    const client = await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ? AND user_id = ?").bind(parseInt(form.get("client"), 10) || 0, user.id).first();
    if (!key || !client) return show({ ok: false, text: "Pick a client and a form." }, null, 400);
    const got = await agFormLinkFor(env, tenant, user, client, key), made = { client: client.name, url: agFormUrl(got.link.token) };
    if (action === "create_link") return show({ ok: true, text: (got.reused ? "Their open link is below" : "Link made") + ". Nothing was sent; copy it into your own message." }, made);
    const d = await agFormDraft(env, tenant, user, client, got.link, action === "create_text" ? "text" : "email");
    return show(d.error ? { ok: false, text: d.error } : { ok: true, text: "The " + d.channel + " to " + client.name + " is a draft on Today. Nothing is sent until you approve it." }, made);
  }
  const link = await env.DB.prepare("SELECT * FROM ag_form_links WHERE id = ? AND user_id = ?").bind(parseInt(form.get("link"), 10) || 0, user.id).first();
  if (!link) return show({ ok: false, text: "That form isn't on your list." }, null, 404);
  if (action === "withdraw") {
    await env.DB.prepare("UPDATE ag_form_links SET status = 'withdrawn', updated_at = ? WHERE id = ? AND status <> 'done'").bind(agNow(), link.id).run();
    await agLog(env, user.id, "form_withdrawn", "link " + link.id);
    return show({ ok: true, text: "Withdrawn: the link no longer opens." });
  }
  if (action === "draft_email" || action === "draft_text") {
    const client = await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ? AND user_id = ?").bind(link.client_id, user.id).first();
    if (!client) return show({ ok: false, text: "That client isn't on your list any more." }, null, 404);
    const d = await agFormDraft(env, tenant, user, client, link, action === "draft_text" ? "text" : "email");
    return show(d.error ? { ok: false, text: d.error } : { ok: true, text: "The " + d.channel + " to " + client.name + " is a draft on Today. Nothing is sent until you approve it." });
  }
  return show(null, null);
}
