#!/usr/bin/env python3
"""B5 (2026-11-24): "Documents" card in the OIH admin = OIH-made CMAs + documents from Narges's NRG Agent.

NOT applied to worker.js yet: NRG Agent's /api/leads/documents is agreed but not live, and B5 must not ride
along in an unrelated deploy. Apply it only when Rome says so.

Usage (the path is required on purpose, so worker.js is never patched by accident):
  python3 _checks/patch_b5_nrg_docs.py <path/to/worker.js>            apply (idempotent: re-running = same file)
  python3 _checks/patch_b5_nrg_docs.py <path/to/worker.js> --remove   take B5 back out (restores the original bytes)
  python3 _checks/patch_b5_nrg_docs.py <path/to/worker.js> --check    exit 0 if fully applied, 1 if not, 2 if partial

Every block sits between "B5-NRG-DOCS:BEGIN <name>" / "B5-NRG-DOCS:END <name>" marker lines. A re-run replaces
what is between the markers; --remove deletes the markers and what is between them.

What it adds to worker.js:
  - server: fetchNrgAgentDocuments (5 s timeout, 60 s in-memory cache per email+address, never KV),
    oihContactCmaDocuments (D1 valuations + inquiries.details_json report links), handleAdminNrgAgentDocuments
    (GET /api/admin/nrg-agent-documents?email=&address=), handleAdminNrgAgentDocumentFile
    (GET /api/admin/nrg-agent-documents/file?id=&download=1, streamed, admin-only, key never sent to the browser)
  - NRG_DOCS_ADMIN_JS: the card renderer + loader, injected into ADMIN_DASHBOARD_JS
  - Inbox inquiry detail: "Documents" just above Activity (passes the inquiry's address)
  - Subscribers contact detail: "Documents" just above History
"""
import sys

TAG = "B5-NRG-DOCS"

SERVER = r'''// --- Documents from NRG Agent (B5, 2026-11-24) ------------------------------------------------
// Admin "Documents" card on an inquiry or a contact: the CMAs this site made (D1 valuations + the inquiry's
// details_json report links, source "oih") merged with the documents Narges made in her NRG Agent
// (app.nrgtech.ca /api/leads/documents, source "nrg-agent"), newest first. The Worker calls NRG Agent
// server-side with NRG_AGENT_LEAD_KEY (the key never reaches the browser) and streams the files through
// /api/admin/nrg-agent-documents/file. NRG Agent down, not deployed yet (404), a wrong key (401) or a timeout
// never errors the card: the OIH rows still come back, with nrgAgent:"unavailable". NRG Agent's list is
// cached in memory for 60 s per email+address (their limit: 60 list calls / 10 min per key); never in KV.
// v1 matching is email + address only: NRG Agent's oihInquiryId is always null for now. Interface: nrg-ai/DOCUMENTS-BRIDGE.md
// (ids are numbers; envelope {ok:true, documents}; 429 + retry-after:600 past 60 list / 120 file calls per 10 min).
const NRG_AGENT_APP_ORIGIN = "https://app.nrgtech.ca";
const NRG_DOC_KINDS = ["cma", "report", "letter", "guide", "presentation", "checklist", "proposal", "newsletter", "listing", "deal", "other"];
const NRG_DOCS_CACHE_MS = 60 * 1000;
const nrgDocsCache = new Map();

function nrgDocRow(d) {
  if (!d || typeof d !== "object") return null;
  const id = String(d.id == null ? "" : d.id);
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) return null;
  const k = String(d.kind || "").toLowerCase();
  return {
    source: "nrg-agent",
    id,
    title: String(d.title || "Untitled document").slice(0, 200),
    kind: NRG_DOC_KINDS.indexOf(k) === -1 ? "other" : k,
    createdAt: Number(d.createdAt) || null,
    contentType: String(d.contentType || "").slice(0, 120),
    bytes: Number(d.bytes) || null,
    address: d.address ? String(d.address).slice(0, 200) : null,
    clientEmail: d.clientEmail ? String(d.clientEmail).slice(0, 200) : null,
    clientName: d.clientName ? String(d.clientName).slice(0, 120) : null,
  };
}

// { ok:true, documents:[...] } or { ok:false, reason }. Failures are cached too (60 s), so a not-yet-deployed
// endpoint is not called on every detail open; a 429 is cached for its retry-after (max 600 s).
async function fetchNrgAgentDocuments(env, { email, address }, { timeoutMs = 5000 } = {}) {
  if (!env.NRG_AGENT_LEAD_KEY) return { ok: false, reason: "not_configured" };
  const cacheKey = (email || "") + "|" + (address || "");
  const hit = nrgDocsCache.get(cacheKey);
  if (hit && Date.now() < hit.until) return hit.value;
  const qs = new URLSearchParams();
  if (email) qs.set("email", email);
  if (address) qs.set("address", address);
  qs.set("limit", "50");
  let timer = null;
  let value;
  let ttlMs = NRG_DOCS_CACHE_MS;
  try {
    const res = await Promise.race([
      fetch(`${NRG_AGENT_APP_ORIGIN}/api/leads/documents?${qs.toString()}`, {
        headers: { Authorization: "Bearer " + env.NRG_AGENT_LEAD_KEY, accept: "application/json" },
        ...(typeof AbortSignal !== "undefined" && AbortSignal.timeout ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
      }),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), timeoutMs); }),
    ]);
    if (!res.ok) {
      value = { ok: false, reason: "http_" + res.status };
      if (res.status === 429) ttlMs = Math.min(600, Math.max(60, parseInt(res.headers.get("retry-after"), 10) || 600)) * 1000;
    } else {
      const data = await res.json();
      value = data && data.ok !== false && Array.isArray(data.documents)
        ? { ok: true, documents: data.documents.map(nrgDocRow).filter(Boolean) }
        : { ok: false, reason: "bad_response" };
    }
  } catch (err) {
    value = { ok: false, reason: String((err && err.message) || err).slice(0, 80) };
  } finally {
    if (timer) clearTimeout(timer);
  }
  nrgDocsCache.set(cacheKey, { until: Date.now() + ttlMs, value });
  if (nrgDocsCache.size > 500) nrgDocsCache.delete(nrgDocsCache.keys().next().value);
  return value;
}

// CMAs and comparison reports this site made for the contact: every valuations version with a PDF
// (by email, or by the inquiry's address) plus the report links stored on their inquiries. Read-only.
function oihReportPath(u) {
  let p = typeof u === "string" ? u.trim() : "";
  if (p.startsWith(SITE_URL)) p = p.slice(SITE_URL.length);
  return /^\/downloads\/[A-Za-z0-9_.-]+\.pdf$/.test(p) ? p : null;
}
async function oihContactCmaDocuments(env, { email, address }) {
  if (!env.OIH_DB) return [];
  const docs = [];
  const seen = new Set();
  const add = (row) => { if (!row.url || seen.has(row.url)) return; seen.add(row.url); docs.push(row); };
  const addr = String(address || "").trim().toLowerCase();
  try {
    const r = await env.OIH_DB.prepare(
      "SELECT id, inquiry_id, version, address, report_url, created_at FROM valuations WHERE report_url IS NOT NULL AND ((? <> '' AND lower(email) = ?) OR (? <> '' AND lower(address) = ?)) ORDER BY created_at DESC LIMIT 50"
    ).bind(email || "", email || "", addr, addr).all();
    for (const v of r.results || []) {
      add({ source: "oih", id: "oih-v" + v.id, title: "Home Evaluation CMA" + (v.address ? " — " + v.address : "") + (v.version ? " (version " + v.version + ")" : ""), kind: "cma", createdAt: Number(v.created_at) || null, url: oihReportPath(v.report_url), address: v.address || null });
    }
  } catch (err) { /* no valuations table yet: nothing to add */ }
  if (email) {
    try {
      const r = await env.OIH_DB.prepare(
        "SELECT id, category, details_json, created_at FROM inquiries WHERE lower(email) = ? AND category IN ('home_evaluation', 'home_valuation_compare') ORDER BY created_at DESC LIMIT 50"
      ).bind(email).all();
      for (const q of r.results || []) {
        let d = {};
        try { d = JSON.parse(q.details_json || "{}") || {}; } catch (err) { d = {}; }
        const cmp = q.category === "home_valuation_compare";
        add({ source: "oih", id: "oih-i" + q.id, title: (cmp ? "Home Comparison report" : "Home Evaluation CMA") + (d.address ? " — " + d.address : ""), kind: cmp ? "report" : "cma", createdAt: Number(q.created_at) || null, url: oihReportPath(cmp ? (d.finalReportUrl || d.reportUrl) : d.reportUrl), address: d.address || null });
      }
    } catch (err) { /* best-effort */ }
  }
  return docs;
}

// NRG Agent's agStreetKey reads "251, Tofino Private, Kanata, ..." (the comma-after-number form this site's
// geocoder stores, e.g. Bill Meyer's "813, Maplecrest Avenue, ...") as a street called "251", so such an address
// never matched (QA 2026-11-24). Join the house number to the street before it goes upstream; Google-format
// addresses ("251 Tofino Private, ...") are unchanged. This site's own D1 match keeps the stored form.
function nrgDocsUpstreamAddress(address) {
  return String(address || "").replace(/^\s*(\d+[A-Za-z]?),\s+/, "$1 ").trim();
}

async function handleAdminNrgAgentDocuments(request, env, opts) {
  const admin = await getAdminSessionUser(request, env);
  if (!admin) return jsonResponse({ error: "unauthorized" }, 401);
  const u = new URL(request.url);
  const email = (u.searchParams.get("email") || "").trim().toLowerCase().slice(0, 200);
  const address = (u.searchParams.get("address") || "").trim().slice(0, 200);
  if (!email && !address) return jsonResponse({ documents: [], nrgAgent: "skipped" });
  const [oih, nrg] = await Promise.all([
    oihContactCmaDocuments(env, { email, address }).catch(() => []),
    fetchNrgAgentDocuments(env, { email, address: nrgDocsUpstreamAddress(address) }, opts),
  ]);
  const documents = oih.concat(nrg.ok ? nrg.documents : []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return jsonResponse({ documents, nrgAgent: nrg.ok ? "ok" : "unavailable", nrgAgentReason: nrg.ok ? null : nrg.reason });
}

// Streams one NRG Agent document to a signed-in admin (mirrors handleAdminDocumentView). The type and
// disposition pass through; ?download=1 forces attachment. Anything that is not a PDF is sandboxed
// (CSP sandbox, no fetches, only https/data images and inline styles) so an HTML document from NRG Agent can
// never run script or load anything on this admin's origin.
async function handleAdminNrgAgentDocumentFile(request, env) {
  const admin = await getAdminSessionUser(request, env);
  if (!admin) return new Response("Unauthorized", { status: 401 });
  const u = new URL(request.url);
  const id = (u.searchParams.get("id") || "").trim();
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) return new Response("Not found", { status: 404 });
  if (!env.NRG_AGENT_LEAD_KEY) return new Response("NRG Agent is not connected", { status: 503 });
  const download = u.searchParams.get("download") === "1";
  let res;
  try {
    res = await fetch(`${NRG_AGENT_APP_ORIGIN}/api/leads/documents/${encodeURIComponent(id)}/file${download ? "?download=1" : ""}`, {
      headers: { Authorization: "Bearer " + env.NRG_AGENT_LEAD_KEY },
      ...(typeof AbortSignal !== "undefined" && AbortSignal.timeout ? { signal: AbortSignal.timeout(30000) } : {}),
    });
  } catch (err) {
    return new Response("NRG Agent did not answer. Please try again.", { status: 502 });
  }
  if (res.status === 429) return new Response("NRG Agent is busy. Please try again in a few minutes.", { status: 429, headers: { "retry-after": res.headers.get("retry-after") || "600" } });
  if (!res.ok) return new Response(res.status === 404 ? "Not found" : "NRG Agent could not send this file. Please try again.", { status: res.status === 404 ? 404 : 502 });
  const type = res.headers.get("content-type") || "application/octet-stream";
  let disp = res.headers.get("content-disposition") || (download ? "attachment" : "inline");
  if (download && !/^\s*attachment/i.test(disp)) disp = disp.replace(/^\s*inline/i, "attachment");
  if (download && !/^\s*attachment/i.test(disp)) disp = "attachment";
  const headers = { "content-type": type, "content-disposition": disp, "cache-control": "private, no-store", "x-content-type-options": "nosniff" };
  if (!/^application\/pdf/i.test(type)) headers["content-security-policy"] = "sandbox; default-src 'none'; img-src https: data:; style-src 'unsafe-inline'";
  return new Response(res.body, { status: 200, headers });
}

// Client side of the card, injected into ADMIN_DASHBOARD_JS (so it must be defined above it). Template-literal
// rules: no backslashes, backticks or dollar-brace in here.
const NRG_DOCS_ADMIN_JS = `
  var NRG_DOC_KIND_LABELS = { cma: 'CMA', report: 'Report', letter: 'Letter', guide: 'Guide', presentation: 'Presentation', checklist: 'Checklist', proposal: 'Proposal', newsletter: 'Newsletter', listing: 'Listing', deal: 'Deal', other: 'Document' };
  function nrgDocEsc(s) {
    return String(s == null ? '' : s).split('&').join('&amp;').split('<').join('&lt;').split('>').join('&gt;').split('"').join('&quot;').split("'").join('&#39;');
  }
  function nrgDocDate(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' });
  }
  // Why NRG Agent's list is missing: busy (429), did not answer (timeout, 5xx, network), or not set up (401, 404, no key).
  function nrgDocUnavailableText(reason) {
    var r = String(reason || '');
    if (r === 'http_429') return 'NRG Agent is busy — try again in a few minutes.';
    if (r === 'timeout' || r.indexOf('http_5') === 0 || (r && r.indexOf('http_') !== 0 && r !== 'not_configured' && r !== 'bad_response')) return 'NRG Agent did not answer just now.';
    return 'NRG Agent documents not connected yet.';
  }
  function contactDocumentsHtml(data) {
    if (!data || data.error) return '<p class="panel-sub" style="margin:0;">Could not load documents.</p>';
    var docs = data.documents || [];
    var html = docs.length ? '' : '<p class="panel-sub" style="margin:0;">No documents for this contact yet.</p>';
    html += docs.map(function (d) {
      var isNrg = d.source === 'nrg-agent';
      var openUrl = isNrg ? '/api/admin/nrg-agent-documents/file?id=' + encodeURIComponent(d.id) : (d.url || '');
      var dlUrl = isNrg ? openUrl + '&download=1' : openUrl;
      var meta = [NRG_DOC_KIND_LABELS[d.kind] || 'Document', nrgDocDate(d.createdAt)].filter(Boolean).join(' · ');
      return '<div class="item-card" style="margin-bottom:10px;">'
        + '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">'
        + '<p style="font-size:14px;font-weight:600;color:#1d1d1f;margin:0;min-width:0;flex:1 1 180px;overflow-wrap:anywhere;">' + nrgDocEsc(d.title) + '</p>'
        + '<span class="badge" style="background:' + (isNrg ? '#eef0fb' : '#f5f5f7') + ';color:' + (isNrg ? '#3b4aa8' : '#3a3a3c') + ';">' + (isNrg ? 'NRG Agent' : 'Website') + '</span></div>'
        + '<p class="item-meta" style="margin:4px 0 0 0;">' + nrgDocEsc(meta) + '</p>'
        + '<div class="item-actions" style="margin-top:10px;">'
        + '<a href="' + nrgDocEsc(openUrl) + '" target="_blank" rel="noopener">Open</a>'
        + '<a href="' + nrgDocEsc(dlUrl) + '"' + (isNrg ? '' : ' download') + '>Download</a>'
        + '</div></div>';
    }).join('');
    if (data.nrgAgent === 'unavailable') html += '<p class="panel-sub" style="margin:6px 0 0 0;font-size:12px;color:#8a8a8f;">' + nrgDocUnavailableText(data.nrgAgentReason) + '</p>';
    return html;
  }
  function loadContactDocuments(el, email, address) {
    if (!el) return null;
    email = String(email || '').trim();
    address = String(address || '').trim();
    if (!email && !address) { el.innerHTML = '<p class="panel-sub" style="margin:0;">No email or address on file.</p>'; return null; }
    var key = email + '|' + address;
    el.setAttribute('data-docs-key', key);
    el.innerHTML = '<p class="panel-sub" style="margin:0;">Loading&hellip;</p>';
    var qs = 'email=' + encodeURIComponent(email) + (address ? '&address=' + encodeURIComponent(address) : '');
    return fetch('/api/admin/nrg-agent-documents?' + qs)
      .then(function (r) { return r.json(); })
      .then(function (d) { if (el.getAttribute('data-docs-key') === key) el.innerHTML = contactDocumentsHtml(d); })
      .catch(function () { if (el.getAttribute('data-docs-key') === key) el.innerHTML = '<p class="panel-sub" style="margin:0;">Could not load documents.</p>'; });
  }
`;
'''

ADMIN_JS_INJECT = "${NRG_DOCS_ADMIN_JS}\n"

INQUIRY_HTML = """    html += '<div style="margin-top:20px;"><h4 style="font-size:12px;font-weight:600;color:#6e6e73;text-transform:uppercase;letter-spacing:0.04em;margin:0 0 8px 0;">Documents</h4><div id="inquiry-detail-documents"><p class="panel-sub" style="margin:0;">Loading&hellip;</p></div></div>';
"""

INQUIRY_LOAD = """    loadContactDocuments(document.getElementById('inquiry-detail-documents'), it.email || '', (details && details.address) || '');
"""

SUB_HTML = """          <h4 style="font-size:13px;font-weight:600;color:#6e6e73;text-transform:uppercase;letter-spacing:0.04em;margin:0 0 10px 0;">Documents</h4>
          <div id="sub-detail-documents" style="margin-bottom:22px;"><div class="empty-state">Loading…</div></div>
"""

SUB_LOAD = """    loadContactDocuments(document.getElementById('sub-detail-documents'), record.email || '', '');
"""

ROUTES = """    if (url.pathname === "/api/admin/nrg-agent-documents" && request.method === "GET") return handleAdminNrgAgentDocuments(request, env);
    if (url.pathname === "/api/admin/nrg-agent-documents/file" && request.method === "GET") return handleAdminNrgAgentDocumentFile(request, env);
"""

# (name, anchor line the block is inserted directly ABOVE, comment style, content)
BLOCKS = [
    ("server", "// Page name restored 2026-09-15: /home-evaluation again", "js", SERVER),
    ("admin-js", "  function openInquiryDetail(it) {\n", "js", ADMIN_JS_INJECT),
    ("inquiry-docs-html", """    html += '<div style="margin-top:20px;"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><h4 style="font-size:12px;font-weight:600;color:#6e6e73;text-transform:uppercase;letter-spacing:0.04em;margin:0;">Activity</h4>'""", "js", INQUIRY_HTML),
    ("inquiry-docs-load", "    if (it.email) loadInquiryActivity(it.email, it.id);\n", "js", INQUIRY_LOAD),
    ("sub-docs-html", """          <h4 style="font-size:13px;font-weight:600;color:#6e6e73;text-transform:uppercase;letter-spacing:0.04em;margin:0 0 10px 0;">History</h4>\n          <div id="sub-detail-history\"""", "html", SUB_HTML),
    ("sub-docs-load", "    var historyEl = document.getElementById('sub-detail-history');\n", "js", SUB_LOAD),
    ("routes", """    if (url.pathname === "/api/admin/documents/view" && request.method === "GET") return handleAdminDocumentView(request, env);\n""", "js", ROUTES),
]


def markers(name, style, indent):
    if style == "html":
        return f"{indent}<!-- {TAG}:BEGIN {name} -->\n", f"{indent}<!-- {TAG}:END {name} -->\n"
    return f"{indent}// {TAG}:BEGIN {name}\n", f"{indent}// {TAG}:END {name}\n"


def find_block(s, name):
    b = s.find(f"{TAG}:BEGIN {name}")
    if b == -1:
        return None
    e = s.find(f"{TAG}:END {name}", b)
    assert e != -1, f"{name}: BEGIN without END"
    start = s.rfind("\n", 0, b) + 1
    end = s.find("\n", e) + 1
    return start, end


def apply(s):
    for name, anchor, style, content in BLOCKS:
        content = content if content.endswith("\n") else content + "\n"
        loc = find_block(s, name)
        if loc:
            start, end = loc
            first = s[start:s.find("\n", start) + 1]
            indent = first[: len(first) - len(first.lstrip())]
            b, e = markers(name, style, indent)
            s = s[:start] + b + content + e + s[end:]
            continue
        n = s.count(anchor)
        assert n == 1, f"{name}: anchor found {n} times (expected 1): {anchor[:90]!r}"
        at = s.index(anchor)
        line_start = s.rfind("\n", 0, at) + 1
        assert line_start == at, f"{name}: anchor does not start a line"
        indent = anchor[: len(anchor) - len(anchor.lstrip())]
        b, e = markers(name, style, indent)
        s = s[:at] + b + content + e + s[at:]
    return s


def remove(s):
    for name, _, _, _ in BLOCKS:
        loc = find_block(s, name)
        if loc:
            s = s[: loc[0]] + s[loc[1]:]
    return s


def status(s):
    found = [find_block(s, n) is not None for n, _, _, _ in BLOCKS]
    return "applied" if all(found) else ("absent" if not any(found) else "partial")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) != 1:
        print(__doc__)
        sys.exit(64)
    path = args[0]
    s = open(path, encoding="utf-8").read()
    if "--check" in flags:
        st = status(s)
        print(f"B5 {st}: {path}")
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    out = remove(s) if "--remove" in flags else apply(s)
    if out == s:
        print(f"B5 {'remove' if '--remove' in flags else 'apply'}: no change ({status(s)}): {path}")
        return
    open(path, "w", encoding="utf-8").write(out)
    print(f"B5 {'removed from' if '--remove' in flags else 'applied to'} {path} ({status(out)})")


if __name__ == "__main__":
    main()
