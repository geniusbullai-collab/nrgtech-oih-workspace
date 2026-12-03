/* ---------- Document library (2026-11-11): the guides, forms and checklists an agent already has ----------
   Two sources, searched together by find_files and attachable to email drafts:
   1. Uploads: any member of the tenant adds PDFs/Word/etc. in More → Library; stored in the FILES bucket under library/<tenant>/… with a row
      in ag_library. Shared by the whole tenant.
   2. A "website library" connection (kind `library`, tenant-scoped): the client's own backend exposes GET <url>/api/nrg-agent/library
      (catalogue: [{id, title, category, filename, bytes}]) and GET <url>/api/nrg-agent/library/<id> (the file), both with
      Authorization: Bearer <the tenant's website lead key> (the same key the site already holds for posting leads), so nothing new to
      configure for an NRGTech-built site. Ottawa Ideal Homes (tenant 1) is seeded with https://ottawaidealhomes.ca; its Worker serves the
      21-document DOC_LIBRARY it already emails from the admin panel.
   OneDrive (when the Outlook connection carries Files.Read) stays the third source. Google Drive is not read: Google's Drive scopes
   need a restricted-scope review, so Google users upload instead. */
const AG_LIB_MAX = 8 * 1024 * 1024;
const AG_LIB_TYPES = { pdf: "application/pdf", doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ppt: "application/vnd.ms-powerpoint", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", txt: "text/plain", csv: "text/csv", zip: "application/zip" };
const AG_LIB_CACHE_MS = 10 * 60 * 1000;
let agLibRemoteCache = {};
function agLibName(name) { const s = String(name || "").replace(/[^A-Za-z0-9 ._()&'-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120); return s || "file"; }
function agLibTokens(q) { return String(q || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(function(t) { return t.length > 1 && ["the", "and", "for", "our", "my", "pdf", "file", "document", "guide", "form", "send", "please", "with"].indexOf(t) < 0; }); }
function agLibScore(text, tokens, raw) {
  const t = String(text || "").toLowerCase(); if (!tokens.length) return 1;
  if (raw && t.indexOf(raw) >= 0) return 100;
  let n = 0; tokens.forEach(function(k) { if (t.indexOf(k) >= 0) n++; else if (k.length > 4 && t.indexOf(k.slice(0, -1)) >= 0) n += 0.7; });
  return n;
}
/* The tenant's website lead key (sealed in the website connection) doubles as the bearer for its library endpoints. */
async function agLibRemoteConn(env, tenant) {
  const c = await agConnectionGet(env, tenant, { id: null }, "library");
  if (!c || !c.credentials || !c.credentials.url) return null;
  let key = c.credentials.key || null;
  if (!key) { try { const w = await agConnectionGet(env, tenant, { id: null }, "website"); key = w && w.credentials ? w.credentials.key : null; } catch (e) { key = null; } }
  return { url: String(c.credentials.url).replace(/\/+$/, ""), key: key, label: (c.meta && c.meta.label) || "website library", conn: c };
}
async function agLibRemoteFetch(remote, path, raw) {
  if (!remote.key) throw new Error("No key for the website library: make a website lead key first (Set up → Website leads).");
  const r = await fetch(remote.url + path, { headers: { "Authorization": "Bearer " + remote.key, "Accept": raw ? "*/*" : "application/json", "User-Agent": "NRG Agent library" }, signal: AbortSignal.timeout(12000) });
  if (r.status === 401 || r.status === 403) { const e = new Error("The website refused the key."); e.status = r.status; throw e; }
  if (!r.ok) { const e = new Error("The website library answered HTTP " + r.status + "."); e.status = r.status; throw e; }
  return raw ? r : await r.json();
}
async function agLibRemoteList(env, tenant, force) {
  const remote = await agLibRemoteConn(env, tenant);
  if (!remote) return { items: [], remote: null };
  const cached = agLibRemoteCache[tenant.id];
  if (!force && cached && cached.at > Date.now() - AG_LIB_CACHE_MS) return { items: cached.items, remote: remote };
  const d = await agLibRemoteFetch(remote, "/api/nrg-agent/library", false);
  const items = (Array.isArray(d.documents) ? d.documents : Array.isArray(d) ? d : []).slice(0, 200).map(function(x) {
    const ext = String(x.filename || "").split(".").pop().toLowerCase();
    return { id: "api:" + agClip(x.id, 120), title: agClip(x.title, 160) || agClip(x.filename, 160), name: agLibName(x.filename || x.title), category: agClip(x.category, 60) || null, size: Number(x.bytes) || 0, type: AG_LIB_TYPES[ext] || "application/pdf", source: remote.label, pages: Number(x.pages) || null };
  });
  agLibRemoteCache[tenant.id] = { at: Date.now(), items: items };
  try { await env.DB.prepare("UPDATE ag_connections SET last_sync_at = ?, error = NULL, meta_json = ? WHERE id = ?").bind(agNow(), JSON.stringify(Object.assign({}, remote.conn.meta || {}, { count: items.length })), remote.conn.id).run(); } catch (e) { /* cosmetic */ }
  return { items: items, remote: remote };
}
async function agLibUploads(env, tenant) {
  const rows = ((await env.DB.prepare("SELECT l.*, u.name AS by_name FROM ag_library l LEFT JOIN ag_users u ON u.id = l.user_id WHERE l.tenant_id = ? ORDER BY l.id DESC LIMIT 300").bind(tenant.id).all()).results) || [];
  return rows.map(function(r) { return { id: "lib:" + r.id, title: r.title, name: r.name, category: r.category || null, size: r.size, type: r.type, source: "library", by: r.by_name || null, created_at: r.created_at, user_id: r.user_id }; });
}
/* Everything the agent can attach: uploads + website library, ranked by the query (empty query = all, newest uploads first). */
async function agLibSearch(env, tenant, query, opts) {
  opts = opts || {};
  const tokens = agLibTokens(query), raw = String(query || "").toLowerCase().trim();
  const uploads = await agLibUploads(env, tenant);
  let remote = { items: [], remote: null }, remoteError = null;
  try { remote = await agLibRemoteList(env, tenant, false); } catch (e) { remoteError = agClip(String(e && e.message || e), 160); }
  const all = uploads.concat(remote.items);
  const scored = all.map(function(f) { return { f: f, s: agLibScore(f.title + " " + f.name + " " + (f.category || ""), tokens, raw) }; }).filter(function(x) { return !tokens.length || x.s > 0; });
  scored.sort(function(a, b) { return b.s - a.s; });
  return { files: scored.slice(0, opts.limit || 20).map(function(x) { return x.f; }), total: all.length, remote: remote.remote ? { label: remote.remote.label, url: remote.remote.url, count: remote.items.length, error: remoteError } : null, remote_error: remoteError };
}
/* Bytes for one library id (lib:<n> or api:<id>). */
async function agLibContent(env, tenant, id) {
  const m = /^(lib|api):(.+)$/.exec(String(id || "")); if (!m) return null;
  if (m[1] === "lib") {
    const r = await env.DB.prepare("SELECT * FROM ag_library WHERE id = ? AND tenant_id = ?").bind(parseInt(m[2], 10) || 0, tenant.id).first();
    if (!r || !env.FILES) return null;
    const obj = await env.FILES.get(r.key); if (!obj) return null;
    const bytes = new Uint8Array(await obj.arrayBuffer());
    return { name: r.name, title: r.title, type: r.type, bytes: bytes, size: bytes.length };
  }
  const remote = await agLibRemoteConn(env, tenant); if (!remote) return null;
  const list = (await agLibRemoteList(env, tenant, false)).items, meta = list.filter(function(x) { return x.id === id; })[0];
  const r = await agLibRemoteFetch(remote, "/api/nrg-agent/library/" + encodeURIComponent(m[2]), true);
  const bytes = new Uint8Array(await r.arrayBuffer());
  const disp = /filename="([^"]+)"/.exec(r.headers.get("content-disposition") || "");
  return { name: (meta && meta.name) || (disp ? agLibName(disp[1]) : "document.pdf"), title: (meta && meta.title) || (disp ? disp[1] : "Document"), type: r.headers.get("content-type") || (meta && meta.type) || "application/pdf", bytes: bytes, size: bytes.length };
}
/* OIH is tenant 1: its website library is wired once, automatically (the key is the website lead key already in ag_connections). */
async function agLibrarySeed(env) {
  const t = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = 1").bind().first();
  if (!t) return;
  const existing = await agConnectionGet(env, t, { id: null }, "library");
  if (existing) return;
  const web = await agConnectionGet(env, t, { id: null }, "website");
  if (!web) return; /* until the OIH site has its lead key, there is nothing to authenticate with */
  await agConnectionSave(env, t, { id: null }, "library", { credentials: { url: "https://ottawaidealhomes.ca" }, account: "ottawaidealhomes.ca", scopes: "library:read", meta: { label: "ottawaidealhomes.ca library", seeded: agNow() } });
}

/* ---------- API: /api/library*, /api/setup/library ---------- */
async function agLibraryApi(request, env, user, path, url) {
  const tenant = await agTenantFor(env, user);
  if (path === "/api/library" && request.method === "GET") {
    const q = agClip(url.searchParams.get("q"), 80);
    const r = await agLibSearch(env, tenant, q, { limit: 200 });
    return agJson({ ok: true, files: r.files.map(function(f) { return Object.assign({}, f, { mine: f.user_id === user.id, url: "/api/library/" + encodeURIComponent(f.id) + "/file" }); }), total: r.total, remote: r.remote, owner: agIsOwner(tenant, user), drive: !!user._drive });
  }
  const fm = path.match(/^\/api\/library\/(lib:\d+|api:[^/]+)\/file$/);
  if (fm && request.method === "GET") {
    let c; try { c = await agLibContent(env, tenant, decodeURIComponent(fm[1])); } catch (e) { return agJson({ ok: false, error: agClip(String(e && e.message || e), 160) }, 502); }
    if (!c) return agJson({ ok: false, error: "Not found." }, 404);
    const inline = /^(application\/pdf|image\/)/.test(c.type) && url.searchParams.get("dl") !== "1";
    return new Response(c.bytes, { headers: { "content-type": c.type, "content-disposition": (inline ? "inline" : "attachment") + "; filename=\"" + c.name.replace(/"/g, "") + "\"", "cache-control": "private, no-store", "X-Robots-Tag": "noindex", "Content-Security-Policy": "default-src 'none'; sandbox" } });
  }
  if (path === "/api/library/file" && request.method === "PUT") {
    const name = agLibName(url.searchParams.get("name")), ext = name.split(".").pop().toLowerCase(), title = agClip(url.searchParams.get("title"), 160) || name.replace(/\.[a-z0-9]+$/i, ""), category = agClip(url.searchParams.get("category"), 60) || null;
    if (!AG_LIB_TYPES[ext]) return agJson({ ok: false, error: "That file type isn't accepted: PDF, Word, PowerPoint, Excel, images, text, CSV or ZIP." }, 400);
    const buf = await request.arrayBuffer();
    if (!buf.byteLength || buf.byteLength > AG_LIB_MAX) return agJson({ ok: false, error: "Empty, or over 8 MB." }, 400);
    if (!env.FILES) return agJson({ ok: false, error: "File storage isn't available right now." }, 503);
    const count = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_library WHERE tenant_id = ?").bind(tenant.id).first();
    if (count && count.c >= 300) return agJson({ ok: false, error: "The library holds 300 files; delete some first." }, 400);
    const key = "library/" + tenant.id + "/" + agRandomHex(6) + "-" + name.replace(/[^A-Za-z0-9._-]+/g, "-");
    await env.FILES.put(key, buf, { httpMetadata: { contentType: AG_LIB_TYPES[ext] } });
    const r = await env.DB.prepare("INSERT INTO ag_library (tenant_id, user_id, title, name, key, type, size, category, created_at) VALUES (?,?,?,?,?,?,?,?,?)").bind(tenant.id, user.id, title, name, key, AG_LIB_TYPES[ext], buf.byteLength, category, agNow()).run();
    await agLog(env, user.id, "library_upload", name + " " + buf.byteLength);
    return agJson({ ok: true, file: { id: "lib:" + r.meta.last_row_id, title: title, name: name, size: buf.byteLength, type: AG_LIB_TYPES[ext], category: category, source: "library", url: "/api/library/lib:" + r.meta.last_row_id + "/file" }, text: "Added. NRG Agent finds it when you ask to send it." });
  }
  const dm = path.match(/^\/api\/library\/lib:(\d+)\/delete$/);
  if (dm && request.method === "POST") {
    const r = await env.DB.prepare("SELECT * FROM ag_library WHERE id = ? AND tenant_id = ?").bind(parseInt(dm[1], 10), tenant.id).first();
    if (!r) return agJson({ ok: false, error: "Not found." }, 404);
    if (r.user_id !== user.id && !agIsOwner(tenant, user)) return agJson({ ok: false, error: "Only the person who added it, or the account owner, can delete it." }, 403);
    if (env.FILES) { try { await env.FILES.delete(r.key); } catch (e) { /* gone */ } }
    await env.DB.prepare("DELETE FROM ag_library WHERE id = ?").bind(r.id).run();
    return agJson({ ok: true });
  }
  if (path === "/api/library/refresh" && request.method === "POST") {
    try { const r = await agLibRemoteList(env, tenant, true); return agJson({ ok: true, count: r.items.length, remote: r.remote ? { label: r.remote.label, url: r.remote.url } : null, text: r.remote ? r.items.length + " documents found at " + r.remote.url.replace(/^https?:\/\//, "") + "." : "No website library connected." }); }
    catch (e) { return agJson({ ok: false, error: agClip(String(e && e.message || e), 160) }, 502); }
  }
  return agJson({ ok: false, error: "Not found." }, 404);
}
/* Owner connects their website's library: URL (+ optional key when the site uses one of its own). Verified with one catalogue call. */
async function agLibraryConnect(env, tenant, urlIn, keyIn) {
  let base = agClip(urlIn, 200).replace(/\/+$/, "");
  if (base && !/^https?:\/\//i.test(base)) base = "https://" + base;
  if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[^\s?#]*)?$/i.test(base)) return { ok: false, text: "Enter the website address, e.g. https://yourbrokerage.ca" };
  const key = agClip(keyIn, 200) || null;
  const probe = { url: base, key: key, label: base.replace(/^https?:\/\//, "") + " library" };
  if (!probe.key) { try { const w = await agConnectionGet(env, tenant, { id: null }, "website"); probe.key = w && w.credentials ? w.credentials.key : null; } catch (e) { probe.key = null; } }
  if (!probe.key) return { ok: false, text: "Make a website lead key first (Set up → Website leads); the site uses the same key for its library." };
  let d; try { d = await agLibRemoteFetch(probe, "/api/nrg-agent/library", false); } catch (e) { return { ok: false, text: e.status === 401 || e.status === 403 ? "The website refused the key. Its library must accept the same key you gave it for leads." : "Couldn't reach " + base + "/api/nrg-agent/library: " + agClip(String(e && e.message || e), 120) }; }
  const n = (Array.isArray(d.documents) ? d.documents : Array.isArray(d) ? d : []).length;
  await agConnectionSave(env, tenant, { id: null }, "library", { credentials: Object.assign({ url: base }, key ? { key: key } : {}), account: base.replace(/^https?:\/\//, ""), scopes: "library:read", meta: { label: probe.label, count: n, connected_by: "owner" } });
  delete agLibRemoteCache[tenant.id];
  return { ok: true, text: "Connected: " + n + " document" + (n === 1 ? "" : "s") + " at " + base.replace(/^https?:\/\//, "") + ". NRG Agent finds and attaches them on request.", count: n };
}
