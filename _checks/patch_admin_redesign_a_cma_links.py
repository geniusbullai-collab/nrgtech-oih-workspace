#!/usr/bin/env python3
"""OIH admin redesign, phase A (2026-11-29): every CMA comparable links to its listing page on ottawaidealhomes.ca.

Roozbeh, 2026-11-28 (Narges's request, test item 12): wherever a CMA lists comparables, each one links to that home on
our own site. Rule from project_mls_number_display: SHOW the MLS(R) number (listingId, e.g. X14141344), LINK by the
numeric SimplyRETS mlsId: https://ottawaidealhomes.ca/search?mlsId=<mlsId>&mls=<listingId> (mls is display-only, for
the "no longer available" card). Sold comps open behind the VOW gate (_checks/patch_vow_listing_api_gate.py, which
must be applied first); Narges's admin session counts as signed in.

Build order (Rome, 2026-11-29): worker.js -> patch_b5b_owner_docs.py -> patch_vow_listing_api_gate.py
[-> patch_oih_cleanup_2026_11_28.py] -> this script. It refuses to run without the VOW gate. Never root worker.js by
accident: the path argument is required.

Usage:
  python3 _checks/patch_admin_redesign_a_cma_links.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_admin_redesign_a_cma_links.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_admin_redesign_a_cma_links.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
  python3 _checks/patch_admin_redesign_a_cma_links.py <path/to/worker.js> --without-docs   apply all but the
        Documents-card presentation hunks (docs-js, docs-card), which wait for Rome after the item-13 chat

Blocks sit between "ADMIN-REDESIGN-A:BEGIN <name>" / "...:END <name>" markers. Kinds: above/below (insert only),
replace (whole lines, original kept in this file), subst (one substring on one line, reversed on --remove).

What it changes (hunks):
  server        helpers above handleAdminValuationVersions: compListingUrl, compLinkFillMlsIds (fills a missing
                mlsId from D1 learning_sales by MLS number, one read, never a write), cmaCompAddressHtml,
                cmaCompNoteCaption, handleAdminValuationComps (GET /api/admin/valuations/comps?valuationId=N, admin
                only, the comps a stored CMA version used).
  cand-mlsid    valuationCompactCandidate carries mlsId (admin editor, regenerate answer, HAIPA input).
  lookup-mlsid  "Look up on MLS" answer carries mlsId, so a sale added from the feed links too.
  versions-fill handleAdminValuationVersions fills missing mlsIds before answering.
  engine-fill   computeEngineValuation fills them once after the engine runs (client web report, snapshot, PDF).
  pdf-fill      generateHomeCmaPdf fills missing mlsIds before rendering (manual feed comps from older lookups).
  pdf-css, pdf-banner, pdf-grid, pdf-grid-note, pdf-also, pdf-also-note, pdf-summary, pdf-summary-note, pdf-map
                CMA PDF: comp card banner, Adjustment Grid, Also Considered and Comparable Properties addresses are
                absolute links; MLS(R) number beside each; agent-supplied sales plain with "Agent-supplied sale"; a note
                line under each table (HTML caption, caption-side bottom); the map page's address table links too.
                Two pre-existing grid faults fixed on the way (Rome, 2026-11-29): the Adjustment Grid's last
                column (Weight) was clipped on a letter page (tighter cells, 8.5 px, wrapping headers), and an
                agent-supplied sale with no distance printed "null km" (now "107d" alone; "—" when no days).
  client-mlsid  engineSummaryForClient's comps carry mlsId (the "Sold Homes Behind This Estimate" cards).
  eval-hew-sold, eval-page-sold, eval-confirm-sold
                those sold cards (VOW-signed-in clients only): the address is a link to the listing (new tab, screen-
                reader suffix), MLS(R) number beside it; agent-supplied sales stay plain.
  eval-hew-card, eval-page-card, eval-confirm-card, eval-hew-note, eval-page-note, eval-confirm-note
                Home Evaluation result cards (widget, page, confirm page): the address is a real link (long-press /
                copy / keyboard); on pages with the listing popup a plain tap still opens it in place, on the confirm page
                (no popup there) the link opens the listing; one short note under the grid.
  search-date   /search sold-results card: the sale month is read in UTC (2027-03-01T00:00Z showed "Feb 2027" in
                Ottawa).
  admin-js      admin helpers: valCompHref, valCompAddrLink, valCompSubHtml, the phone card markup and the
                Documents-card comps disclosure (oihCmaCompsDisclosureHtml + one delegated click handler).
  admin-hint, admin-comps, admin-manual
                Edit & Regenerate: the address is the link (new tab, arrow, screen-reader suffix), MLS(R) number
                under it, agent-supplied badge or "No listing page found"; at <= 860 px the table becomes cards with a
                44 px "Use" toggle apart from the link (uiux spec A3); 32 px hit area for the desktop checkbox.
  routes        GET /api/admin/valuations/comps.
  docs-card     Documents card (B5): presentation only, one line in contactDocumentsHtml calls
                oihCmaCompsDisclosureHtml(d). The card's own fetch and endpoint are untouched.
"""
import json
import sys

TAG = "ADMIN-REDESIGN-A"
GATE_MARK = "VOW-LISTING-GATE:BEGIN server"

# ---- User-facing strings (Content, OIH/Admin-Redesign/copy/2026-11-29-microcopy.md, incl. "Built placeholders") ----
COPY = {
    "admin_link_title": "Open this listing on ottawaidealhomes.ca",        # a.admin.comp_link_title
    "admin_link_sr": "(opens the listing in a new tab)",                   # a.admin.comp_link_sr
    "mls": "MLS® {listingId}",                                             # a.admin.comp_mls / a.report.comp_mls
    "admin_agent": "agent-supplied",                                       # a.admin.agent_supplied
    "admin_agent_title": "You added this sale. It has no MLS® listing to link to.",  # a.admin.agent_supplied_title
    "admin_no_link": "No listing page found",                              # a.admin.no_link
    "admin_hint_add": "Tap an address to open its listing.",               # a.admin.table_hint_add
    "admin_use": "Use",                                                    # uiux A3
    "admin_use_aria": "Use {address} in the estimate",                     # uiux A3
    "admin_not_used": "Not used",                                          # uiux A3 ("Not used · {reason}")
    "admin_unticked": "unticked by you",                                   # Rome 2026-11-29 (QA phase A 4), Content to confirm
    "admin_added_by_you": "Added by you",                                  # Rome 2026-11-29 (QA phase A 4), Content to confirm
    "admin_sold": "Sold",                                                  # a.admin.card_sold
    "admin_match": "Match",                                                # a.admin.card_match
    "admin_match_line": "Match {score} · {label}",                         # a.admin.card_match_line
    "admin_match_line_nolabel": "Match {score}",                           # a.admin.card_match_line_nolabel
    "admin_of_estimate": "{n}% of estimate",                               # live wording
    "report_note": "Each address opens that home on ottawaidealhomes.ca. Sold prices show once you’re signed in to your free account.",  # a.report.table_note
    "report_note_short": "Tap an address to see that home. Sold prices need your free account.",  # a.report.table_note_short
    "report_agent": "Agent-supplied sale",                                     # a.report.agent_supplied
    "report_agent_note": "Sales marked “Agent-supplied sale” come from Narges’s own records and have no listing page.",  # a.report.agent_supplied_note
    "report_link_sr": "(opens on ottawaidealhomes.ca)",                    # a.report.link_sr
    "docs_show": "Show comparables",                                       # a.docs.show
    "docs_count_one": "1 comparable",                                      # a.docs.count.one
    "docs_count_other": "{n} comparables",                                 # a.docs.count.other
    "docs_hide": "Hide comparables",                                       # a.docs.hide
    "docs_row": "{address} · sold {price} · {month}",                      # a.docs.row
    "docs_row_agent": "{address} · agent-supplied",                        # a.docs.row_agent
    "docs_older": "Comparables not stored for this older report.",         # a.docs.older
    "docs_loading": "Loading comparables…",                                # a.docs.loading
    "docs_error": "Couldn’t load the comparables right now. Try again in a minute.",  # a.docs.error
}


def page_json(obj):
    out = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    assert "\\" not in out and "`" not in out and "${" not in out, "strings must not need escapes inside a template literal"
    return out


C = COPY
SERVER = r'''// --- OIH admin redesign phase A (2026-11-29): CMA comparables link to their listing page --------------
// Show the MLS number (listingId), link by the numeric mlsId; the mls= parameter is display-only (the popup's
// "no longer available" card). Agent-supplied sales (no mlsId) stay plain text. Sold comps open behind the VOW gate.
const COMP_LINK_COPY = __COPY_SERVER__;
function compMlsNumber(c) {
  const v = c && c.id != null ? String(c.id) : "";
  if (/^[A-Za-z]\d{4,12}$/.test(v)) return v.toUpperCase();
  const w = c && c.listingId != null ? String(c.listingId) : "";
  return /^[A-Za-z]\d{4,12}$/.test(w) ? w.toUpperCase() : null;
}
function compListingUrl(c, { absolute = true } = {}) {
  const id = c && c.mlsId != null ? String(c.mlsId) : "";
  if (!/^\d{3,15}$/.test(id)) return null;
  const no = compMlsNumber(c);
  return (absolute ? SITE_URL : "") + "/search?mlsId=" + id + (no ? "&mls=" + encodeURIComponent(no) : "");
}
// Older comps (a sale added by address before the lookup carried mlsId, or a snapshot from before mlsId was kept)
// get it from learning_sales by MLS number. One D1 read for the whole list; never written.
async function compLinkFillMlsIds(env, list) {
  const need = (list || []).filter((c) => c && (c.mlsId == null || c.mlsId === "") && compMlsNumber(c));
  if (!need.length || !env.OIH_DB) return 0;
  // listing_id is the table's primary key; bind each number as given and upper-cased so the lookup uses the key.
  const ids = [...new Set(need.flatMap((c) => [compMlsNumber(c), String(c.id != null ? c.id : c.listingId || "")]).filter((v) => /^[A-Za-z]\d{4,12}$/.test(v)))].slice(0, 90);
  try {
    const rs = await env.OIH_DB.prepare(`SELECT listing_id, mls_id FROM learning_sales WHERE listing_id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all();
    const map = new Map();
    for (const r of rs.results || []) if (r.mls_id && /^\d{3,15}$/.test(String(r.mls_id))) map.set(String(r.listing_id).toUpperCase(), String(r.mls_id));
    let n = 0;
    for (const c of need) { const m = map.get(compMlsNumber(c)); if (m) { c.mlsId = m; n++; } }
    return n;
  } catch (err) {
    return 0;
  }
}
function cmaCompAddressHtml(c, { city = false } = {}) {
  const text = escapeHtml((c && c.address) || "") + (city && c.city ? `, ${escapeHtml(c.city)}` : "");
  const url = compListingUrl(c);
  const no = compMlsNumber(c);
  let h = url ? `<a class="cma-comp-link" href="${escapeHtml(url)}">${text}<svg class="cma-comp-arrow" viewBox="0 0 12 12" aria-hidden="true"><path d="M4.5 2.5h5v5M9.3 2.7 2.8 9.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></a>` : text;
  if (url && no) h += ` <span class="cma-comp-mls">${escapeHtml(COMP_LINK_COPY.mls.replace("{listingId}", no))}</span>`;
  else if (!url && c && c.manual) h += ` <span class="cma-comp-agent">${escapeHtml(COMP_LINK_COPY.agent)}</span>`;
  else if (no) h += ` <span class="cma-comp-mls">${escapeHtml(COMP_LINK_COPY.mls.replace("{listingId}", no))}</span>`;
  return h;
}
function cmaCompNoteCaption(list) {
  const arr = list || [];
  if (!arr.length) return "";
  const agent = arr.some((c) => c && c.manual && !compListingUrl(c));
  return `<caption class="cma-comp-note">${escapeHtml(COMP_LINK_COPY.note)}${agent ? " " + escapeHtml(COMP_LINK_COPY.agentNote) : ""}</caption>`;
}
// Documents card (B5): the comparables a stored CMA version used, for the "N comparables" disclosure. Admin only, so
// the sold price may show. Order = the report's (engine-selected, as in the Adjustment Grid).
async function handleAdminValuationComps(request, env) {
  const admin = await getAdminSessionUser(request, env);
  if (!admin) return jsonResponse({ error: "unauthorized" }, 401);
  const id = parseInt(new URL(request.url).searchParams.get("valuationId") || "", 10);
  if (!id || !env.OIH_DB) return jsonResponse({ error: "bad_request" }, 400);
  let row = null;
  try { row = await env.OIH_DB.prepare("SELECT snapshot_json FROM valuations WHERE id = ?").bind(id).first(); } catch (err) { row = null; }
  if (!row) return jsonResponse({ error: "not_found" }, 404);
  let snap = null;
  try { snap = JSON.parse(row.snapshot_json || "null"); } catch (err) { snap = null; }
  const eng = snap && snap.engine;
  let comps = [];
  if (eng && Array.isArray(eng.candidates)) {
    const sel = Array.isArray(eng.selectedIds) ? eng.selectedIds : null;
    comps = eng.candidates.filter((c) => (sel ? sel.includes(c.id) : c.status === "selected"));
  } else if (snap && Array.isArray(snap.soldComps)) {
    comps = snap.soldComps;
  }
  if (!comps.length) return jsonResponse({ comps: [], stored: false });
  comps = comps.slice(0, 40).map((c) => ({ id: c.id ?? null, mlsId: c.mlsId ?? null, address: c.address || "", city: c.city || null, closePrice: c.closePrice ?? null, closeDate: c.closeDate || null, contractDate: c.contractDate || null, manual: !!c.manual }));
  await compLinkFillMlsIds(env, comps);
  return jsonResponse({ stored: true, comps: comps.map((c) => Object.assign(c, { url: compListingUrl(c, { absolute: false }), mlsNumber: compMlsNumber(c) })) });
}
'''.replace("__COPY_SERVER__", json.dumps({"mls": C["mls"], "agent": C["report_agent"], "note": C["report_note"], "agentNote": C["report_agent_note"]}, ensure_ascii=False))

VERSIONS_FILL = "  await compLinkFillMlsIds(env, candidates);\n"
PDF_FILL = "    await compLinkFillMlsIds(env, [...(soldComps || []), ...(competition || []), ...((engineResult && engineResult.candidates) || [])]);\n"

PDF_CSS = '''  .cma-comp-link { color:#1d1d1f; font-weight:600; text-decoration:underline; text-decoration-color:#1d1d1f; text-decoration-thickness:0.75px; text-underline-offset:2px; }
  .cma-comp-arrow { width:8px; height:8px; margin-left:2px; vertical-align:0; color:#1d1d1f; }
  .cma-comp-addr .cma-comp-link { font-size:14px; }
  .cma-comp-mls { color:#6e6e73; font-size:0.85em; font-weight:400; white-space:nowrap; margin-left:4px; }
  .cma-comp-agent { color:#6e6e73; font-size:0.85em; font-weight:400; white-space:nowrap; margin-left:6px; }
  .cma-grid .cma-comp-mls, .cma-grid .cma-comp-agent { display:block; white-space:normal; font-size:8px; margin-left:0; }
  .cma-table.cma-grid { table-layout:auto; }
  .cma-table.cma-grid th, .cma-table.cma-grid td { padding:5px 3px; font-size:8.5px; }
  .cma-table.cma-grid th { white-space:normal; line-height:1.2; }
  .cma-table caption.cma-comp-note { caption-side:bottom; text-align:left; font-size:10px; color:#6e6e73; padding:6px 2px 0 2px; }
'''

# Home Evaluation result cards: a real link on the address; the card's own click handler still opens the popup.
def eval_card(esc):
    return ("        + '<p class=\"lc-addr\">' + (l.mlsId ? '<a class=\"lc-addr-link\" href=\"/search?mlsId=' + encodeURIComponent(l.mlsId) + (l.id ? '&amp;mls=' + encodeURIComponent(l.id) : '') + '\" onclick=\"if (window.__openListingModal) event.preventDefault()\" style=\"color:inherit;text-decoration:underline;text-decoration-color:#d2d2d7;text-underline-offset:3px;\">' + " + esc + "(addr) + '</a>' : " + esc + "(addr)) + '</p>'\n"
            "        + (l.id ? '<p class=\"lc-meta lc-mls\">MLS&reg; ' + " + esc + "(String(l.id)) + '</p>' : '')\n")


def eval_card_old(esc):
    return ("        + '<p class=\"lc-addr\">' + " + esc + "(addr) + '</p>'\n"
            "        + (l.id ? '<p class=\"lc-meta lc-mls\">MLS&reg; ' + " + esc + "(String(l.id)) + '</p>' : '')\n")


# "Sold Homes Behind This Estimate" (widget, page, confirm page; VOW-signed-in clients only): plain cards, so the
# address is an ordinary link to the listing in a new tab, with the MLS(R) number beside it.
def sold_line(esc, size):
    return ("        + '<div style=\"font-size:" + size + ";color:#1d1d1f;\">' + " + esc + "(c.address || '') + '</div>'\n")


def sold_line_new(esc, size):
    return ("        + '<div style=\"font-size:" + size + ";color:#1d1d1f;\">' + (c.mlsId ? '<a href=\"/search?mlsId=' + encodeURIComponent(c.mlsId) + (c.id ? '&amp;mls=' + encodeURIComponent(c.id) : '') + '\" target=\"_blank\" rel=\"noopener\" style=\"color:inherit;text-decoration:underline;text-decoration-color:#d2d2d7;text-underline-offset:3px;\">' + " + esc + "(c.address || '') + '<span style=\"position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;\"> " + C["report_link_sr"] + "</span></a> <span style=\"color:#6e6e73;font-size:12px;\">MLS&reg; ' + " + esc + "(String(c.id || '')) + '</span>' : " + esc + "(c.address || '')) + '</div>'\n")


NOTE_P = '<p class="lc-comp-note" style="font-size:12.5px;color:#6e6e73;margin:10px 0 0 0;">' + C["report_note_short"] + '</p>'

ADMIN_JS = '''  // OIH admin redesign phase A (2026-11-29): comparable links in Edit & Regenerate and the Documents card.
  var VAL_COMP_COPY = __COPY_ADMIN__;
  function valCompMlsNo(c) {
    var v = c && c.id != null ? String(c.id) : '';
    if (/^[A-Za-z][0-9]{4,12}$/.test(v)) return v.toUpperCase();
    var w = c && (c.mlsNumber || c.listingId) ? String(c.mlsNumber || c.listingId) : '';
    return /^[A-Za-z][0-9]{4,12}$/.test(w) ? w.toUpperCase() : '';
  }
  function valCompHref(c) {
    var id = c && c.mlsId != null ? String(c.mlsId) : '';
    if (!/^[0-9]{3,15}$/.test(id)) return '';
    var no = valCompMlsNo(c);
    return '/search?mlsId=' + id + (no ? '&mls=' + encodeURIComponent(no) : '');
  }
  function valCompAddrLink(c) {
    var addr = escHtmlAdmin((c && c.address) || '');
    var href = valCompHref(c);
    if (!href) return addr;
    return '<a class="val-comp-link" href="' + escHtmlAdmin(href) + '" target="_blank" rel="noopener" title="' + escHtmlAdmin(VAL_COMP_COPY.admin_link_title) + '">' + addr + '<svg class="val-comp-arrow" viewBox="0 0 12 12" aria-hidden="true"><path d="M4.5 2.5h5v5M9.3 2.7 2.8 9.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="val-sr"> ' + escHtmlAdmin(VAL_COMP_COPY.admin_link_sr) + '</span></a>';
  }
  function valCompSubHtml(c) {
    if (!valCompHref(c) && c && c.manual) return '<span class="val-comp-agent" title="' + escHtmlAdmin(VAL_COMP_COPY.admin_agent_title) + '">' + escHtmlAdmin(VAL_COMP_COPY.admin_agent) + '</span>';
    var no = valCompMlsNo(c);
    if (no) return '<span class="val-comp-mls">' + escHtmlAdmin(VAL_COMP_COPY.mls.split('{listingId}').join(no)) + '</span>';
    return '<span class="val-comp-mls">' + escHtmlAdmin(VAL_COMP_COPY.admin_no_link) + '</span>';
  }
  var VAL_COMP_CSS = '<style>'
    + '.val-comp-link{color:#1d1d1f;text-decoration:underline;text-decoration-color:#d2d2d7;text-decoration-thickness:1px;text-underline-offset:3px;font-weight:600;}'
    + '.val-comp-link:hover,.val-comp-link:focus-visible{text-decoration-color:#1d1d1f;}'
    + '.val-comp-link:focus-visible{outline:2px solid #1d1d1f;outline-offset:2px;border-radius:4px;}'
    + '.val-comp-arrow{width:12px;height:12px;margin-left:3px;vertical-align:-1px;color:#6e6e73;}'
    + '.val-comp-agent{display:inline-block;font-size:11px;font-weight:600;letter-spacing:.02em;color:#6e6e73;border:1px solid #d2d2d7;border-radius:980px;padding:0 8px;line-height:18px;margin-top:2px;white-space:nowrap;}'
    + '.val-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;}'
    + '.val-comp-mls{display:block;font-size:11.5px;color:#6e6e73;margin-top:2px;}'
    + '.val-comp-usebox{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;cursor:pointer;}'
    + '.val-comp-cards{display:flex;flex-direction:column;gap:8px;}'
    + '.val-comp-card{display:flex;gap:12px;align-items:flex-start;background:#ffffff;border:1px solid #ebebed;border-radius:12px;padding:12px;min-width:0;}'
    + '.val-comp-card.is-off .val-comp-body{color:#6e6e73;}'
    + '.val-comp-toggle{flex:0 0 44px;display:flex;flex-direction:column;align-items:center;justify-content:center;width:44px;min-height:44px;font-size:11px;color:#6e6e73;cursor:pointer;}'
    + '.val-comp-toggle input{width:22px;height:22px;margin:0 0 2px 0;}'
    + '.val-comp-body{flex:1 1 auto;min-width:0;font-size:13px;color:#1d1d1f;line-height:1.45;overflow-wrap:anywhere;}'
    + '.val-comp-body .val-comp-link{display:inline-block;min-height:44px;padding:11px 0 0 0;box-sizing:border-box;font-size:14px;}'
    + '.val-comp-l2{color:#6e6e73;}'
    + '.val-comp-l3{color:#6e6e73;font-size:12.5px;}'
    + '</style>';
  if (document.head && document.head.insertAdjacentHTML) document.head.insertAdjacentHTML('beforeend', VAL_COMP_CSS);
  function valCompCardHtml(c, checked, reason, showWeight) {
    var facts = [];
    if (c.closePrice != null) facts.push(VAL_COMP_COPY.admin_sold + ' ' + valMoney(c.closePrice));
    var when = valWhen(c);
    if (when) facts.push(when);
    if (c.distanceKm != null) facts.push(c.distanceKm + ' km');
    var l2 = [];
    l2.push((c.beds != null ? c.beds : '—') + ' bd / ' + (c.baths != null ? c.baths : '—') + ' ba');
    if (c.similarity != null) l2.push((c.matchLabel ? VAL_COMP_COPY.admin_match_line : VAL_COMP_COPY.admin_match_line_nolabel).split('{score}').join(String(Math.round(c.similarity))).split('{label}').join(c.matchLabel || ''));
    var l3 = checked ? (reason || '') : (VAL_COMP_COPY.admin_not_used + (reason ? ' · ' + reason : ''));
    if (c.weightShare && showWeight) l3 += (l3 ? ' · ' : '') + VAL_COMP_COPY.admin_of_estimate.split('{n}').join(String(c.weightShare));
    return '<div class="val-comp-card' + (checked ? '' : ' is-off') + '">'
      + '<label class="val-comp-toggle"><input type="checkbox" class="val-comp-use" data-id="' + escHtmlAdmin(c.id) + '"' + (checked ? ' checked' : '') + ' aria-label="' + escHtmlAdmin(VAL_COMP_COPY.admin_use_aria.split('{address}').join(c.address || '')) + '" /><span aria-hidden="true">' + escHtmlAdmin(VAL_COMP_COPY.admin_use) + '</span></label>'
      + '<div class="val-comp-body"><div>' + valCompAddrLink(c) + '</div>' + valCompSubHtml(c)
      + '<div>' + escHtmlAdmin(facts.join(' · ')) + '</div>'
      + '<div class="val-comp-l2">' + escHtmlAdmin(l2.join(' · ')) + '</div>'
      + (l3 ? '<div class="val-comp-l3">' + escHtmlAdmin(l3) + '</div>' : '')
      + '</div></div>';
  }
  // Documents card (B5): an OIH CMA entry gets a disclosure with the comparables its version used.
  function oihCmaCompsDisclosureHtml(d) {
    if (!d || d.source !== 'oih' || d.kind !== 'cma') return '';
    var m = /^oih-v([0-9]+)$/.exec(String(d.id || ''));
    if (!m) return '<p class="item-meta" style="margin:8px 0 0 0;">' + escHtmlAdmin(VAL_COMP_COPY.docs_older) + '</p>';
    return '<div class="oih-comps" style="margin-top:8px;"><button type="button" class="oih-comps-toggle" data-valuation="' + m[1] + '" aria-expanded="false" style="display:flex;align-items:center;justify-content:space-between;width:100%;min-height:44px;padding:0 4px;border:none;border-top:1px solid #ebebed;background:none;font:inherit;font-size:13.5px;color:#1d1d1f;cursor:pointer;text-align:left;"><span class="oih-comps-label">' + escHtmlAdmin(VAL_COMP_COPY.docs_show) + '</span><span aria-hidden="true" class="oih-comps-chev">›</span></button><div class="oih-comps-list" hidden></div></div>';
  }
  function oihCompsCountLabel(n) { return n === 1 ? VAL_COMP_COPY.docs_count_one : VAL_COMP_COPY.docs_count_other.split('{n}').join(String(n)); }
  function oihCompsMonth(c) {
    var d = c.closeDate || c.contractDate;
    var dt = d ? new Date(d) : null;
    return dt && !isNaN(dt.getTime()) ? dt.toLocaleDateString('en-CA', { month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';
  }
  function oihCompsListHtml(data) {
    if (!data || data.error) return '<p class="item-meta" style="margin:6px 0 0 0;">' + escHtmlAdmin(VAL_COMP_COPY.docs_error) + '</p>';
    if (!data.comps || !data.comps.length) return '<p class="item-meta" style="margin:6px 0 0 0;">' + escHtmlAdmin(VAL_COMP_COPY.docs_older) + '</p>';
    return data.comps.map(function (c) {
      var agent = !valCompHref(c) && c.manual;
      var row = agent
        ? escHtmlAdmin(VAL_COMP_COPY.docs_row_agent.split('{address}').join(c.address || ''))
        : valCompAddrLink(c) + ' ' + escHtmlAdmin(VAL_COMP_COPY.docs_row.split('{address} ').join('').split('{price}').join(c.closePrice != null ? valMoney(c.closePrice) : '—').split('{month}').join(oihCompsMonth(c)));
      return '<div style="padding:8px 4px;border-top:1px solid #f0f0f2;font-size:13px;line-height:1.45;overflow-wrap:anywhere;">' + row + (agent ? '' : valCompSubHtml(c)) + '</div>';
    }).join('');
  }
  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('.oih-comps-toggle') : null;
    if (!btn) return;
    var list = btn.parentNode.querySelector('.oih-comps-list');
    var label = btn.querySelector('.oih-comps-label');
    var open = btn.getAttribute('aria-expanded') === 'true';
    if (open) { btn.setAttribute('aria-expanded', 'false'); list.hidden = true; label.textContent = btn.getAttribute('data-count-label') || VAL_COMP_COPY.docs_show; return; }
    btn.setAttribute('aria-expanded', 'true');
    list.hidden = false;
    label.textContent = VAL_COMP_COPY.docs_hide;
    if (btn.getAttribute('data-loaded') === '1') return;
    list.innerHTML = '<p class="item-meta" style="margin:6px 0 0 0;">' + escHtmlAdmin(VAL_COMP_COPY.docs_loading) + '</p>';
    fetch('/api/admin/valuations/comps?valuationId=' + encodeURIComponent(btn.getAttribute('data-valuation')))
      .then(function (r) { return r.json(); })
      .then(function (data) {
        list.innerHTML = oihCompsListHtml(data);
        btn.setAttribute('data-loaded', '1');
        if (data && data.comps && data.comps.length) btn.setAttribute('data-count-label', oihCompsCountLabel(data.comps.length));
      })
      .catch(function () { list.innerHTML = oihCompsListHtml({ error: true }); });
  });
'''.replace("__COPY_ADMIN__", page_json(COPY))
# The admin script lives inside a template literal: write the arrow, em dash, middle dot and chevron as characters.

ADMIN_COMPS_OLD = '''    function renderComps() {
      var rows = state.candidates.map(function (c) {
        var isSelected = c.status === 'selected';
        var checked = isSelected ? state.excludes.indexOf(c.id) === -1 : state.pins.indexOf(c.id) !== -1;
        var reason = isSelected ? (c.statusReason || 'used by HAI') : (c.statusReason || c.status || '');
        return '<tr style="border-bottom:1px solid #f0f0f2;">'
          + '<td style="padding:6px 6px;"><input type="checkbox" class="val-comp-use" data-id="' + escHtmlAdmin(c.id) + '"' + (checked ? ' checked' : '') + ' /></td>'
          + '<td style="padding:6px 6px;">' + escHtmlAdmin(c.address || '') + (c.manual ? ' <span class="badge" style="background:#fbf3e4;color:#c9820a;">agent-supplied</span>' : '') + '</td>'
'''
ADMIN_COMPS_NEW = '''    // Phone (<= 860 px): one card per comp with a 44 px Use toggle apart from the address link (uiux A3).
    var valCompsMq = window.matchMedia ? window.matchMedia('(max-width: 860px)') : null;
    var valCompsToken = {};
    window.__valCompsActive = valCompsToken;
    if (valCompsMq && valCompsMq.addEventListener) valCompsMq.addEventListener('change', function () { if (window.__valCompsActive === valCompsToken && document.getElementById('val-comps')) renderComps(); });
    function renderComps() {
      if (valCompsMq && valCompsMq.matches && state.candidates.length) {
        var cardsEl = document.getElementById('val-comps');
        cardsEl.innerHTML = '<div class="val-comp-cards">' + state.candidates.map(function (c) {
          var isSel = c.status === 'selected';
          var on = isSel ? state.excludes.indexOf(c.id) === -1 : state.pins.indexOf(c.id) !== -1;
          // One honest line per state: HAI's reason and weight while used; "unticked by you" once she unticks a
          // sale HAI used; "Added by you" for a rejected sale she ticked in; the rejection reason otherwise.
          var why = isSel ? (on ? (c.statusReason || 'used by HAI') : VAL_COMP_COPY.admin_unticked) : (on ? VAL_COMP_COPY.admin_added_by_you : (c.statusReason || c.status || ''));
          return valCompCardHtml(c, on, why, isSel && on);
        }).join('') + '</div>';
        cardsEl.onchange = function (e) {
          var t = e.target;
          if (!t || !t.classList || !t.classList.contains('val-comp-use')) return;
          var id = t.getAttribute('data-id');
          renderComps();
          var again = [].filter.call(cardsEl.querySelectorAll('.val-comp-use'), function (x) { return x.getAttribute('data-id') === id; })[0];
          if (again && again.focus) again.focus();
        };
        valCompsBind();
        return;
      }
      var rows = state.candidates.map(function (c) {
        var isSelected = c.status === 'selected';
        var checked = isSelected ? state.excludes.indexOf(c.id) === -1 : state.pins.indexOf(c.id) !== -1;
        var reason = isSelected ? (c.statusReason || 'used by HAI') : (c.statusReason || c.status || '');
        return '<tr style="border-bottom:1px solid #f0f0f2;">'
          + '<td style="padding:2px 2px;"><label class="val-comp-usebox"><input type="checkbox" class="val-comp-use" data-id="' + escHtmlAdmin(c.id) + '"' + (checked ? ' checked' : '') + ' aria-label="' + escHtmlAdmin(VAL_COMP_COPY.admin_use_aria.split('{address}').join(c.address || '')) + '" /></label></td>'
          + '<td style="padding:6px 6px;">' + valCompAddrLink(c) + valCompSubHtml(c) + '</td>'
'''
ADMIN_BIND_OLD = '''      Array.prototype.slice.call(document.querySelectorAll('.val-comp-use')).forEach(function (cb) {
        cb.addEventListener('change', function () {
          var id = cb.getAttribute('data-id');
          var c = state.candidates.filter(function (x) { return x.id === id; })[0];
          if (!c) return;
          if (c.status === 'selected') { state.excludes = state.excludes.filter(function (x) { return x !== id; }); if (!cb.checked) state.excludes.push(id); }
          else { state.pins = state.pins.filter(function (x) { return x !== id; }); if (cb.checked) state.pins.push(id); }
        });
      });
    }
'''
ADMIN_BIND_NEW = '''      valCompsBind();
    }
    function valCompsBind() {
      Array.prototype.slice.call(document.querySelectorAll('.val-comp-use')).forEach(function (cb) {
        cb.addEventListener('change', function () {
          var id = cb.getAttribute('data-id');
          var c = state.candidates.filter(function (x) { return x.id === id; })[0];
          if (!c) return;
          if (c.status === 'selected') { state.excludes = state.excludes.filter(function (x) { return x !== id; }); if (!cb.checked) state.excludes.push(id); }
          else { state.pins = state.pins.filter(function (x) { return x !== id; }); if (cb.checked) state.pins.push(id); }
        });
      });
    }
'''
ADMIN_TABLE_KEY = "? '<div style=\"overflow-x:auto;border:1px solid #ebebed;border-radius:12px;\"><table style=\"width:100%;border-collapse:collapse;font-size:12.5px;\">"

DOCS_CARD_OLD = '''        + '<a href="' + nrgDocEsc(dlUrl) + '"' + (isNrg ? '' : ' download') + '>Download</a>'
        + '</div></div>';
'''
DOCS_CARD_NEW = '''        + '<a href="' + nrgDocEsc(dlUrl) + '"' + (isNrg ? '' : ' download') + '>Download</a>'
        + '</div>' + (typeof oihCmaCompsDisclosureHtml === 'function' ? oihCmaCompsDisclosureHtml(d) : '') + '</div>';
'''

ROUTE = '    if (url.pathname === "/api/admin/valuations/comps" && request.method === "GET") return handleAdminValuationComps(request, env);\n'

GEN_PDF_HEAD = '''async function generateHomeCmaPdf(env, { inputs, estimate, competition, soldComps, soldCompsMonthsBack, engineResult, marketBenchmark, preparedFor, point }) {
  if (!env.BLOG_KV || !env.CF_BROWSER_RENDERING_TOKEN || !env.CF_ACCOUNT_ID) return null;
  try {
'''

# (name, kind, style, spec, content)
#   above/below/replace: spec = anchor text (whole lines); replace may give spec as (anchor, allowed_counts)
#   subst: spec = (line_key, old, new); content unused
BLOCKS = [
    ("server", "above", "js", "async function handleAdminValuationVersions(request, env) {\n", SERVER),
    ("cand-mlsid", "subst", "js", ("    id: c.id, address: c.address, city: c.city || null,", "id: c.id, address:", "id: c.id, mlsId: c.mlsId != null ? String(c.mlsId) : null, address:"), None),
    ("lookup-mlsid", "subst", "js", ("return jsonResponse({ found: true, listing: { id: listing.id, address: listing.address,", "listing: { id: listing.id, address:", "listing: { id: listing.id, mlsId: listing.mlsId ?? null, address:"), None),
    ("versions-fill", "below", "js", "    ? engine.candidates.map(valuationCompactCandidate).sort((a, b) => (a.status === \"selected\" ? 0 : 1) - (b.status === \"selected\" ? 0 : 1) || (b.similarity || 0) - (a.similarity || 0)).slice(0, 40)\n    : [];\n", VERSIONS_FILL),
    ("pdf-fill", "below", "js", GEN_PDF_HEAD, PDF_FILL),
    # QA phase A finding 3: fill once where the engine runs, so the client web report (engineSummaryForClient), the
    # stored snapshot, the PDF and the admin all see the same mlsIds.
    ("engine-fill", "below", "js", "  const engine = runValuationEngine({ subject, pool: closedAnnotated, pins, excludes, manualComps, coefficients, flags, context });\n", "  if (engine && Array.isArray(engine.candidates)) await compLinkFillMlsIds(env, engine.candidates);\n"),
    ("pdf-css", "below", "css", "  .cma-comp-addr { font-size:13px; font-weight:600; color:#1d1d1f; }\n", PDF_CSS),
    ("pdf-banner", "subst", "html", ('<div class="cma-comp-addr">${escapeHtml(l.address)}', '${escapeHtml(l.address)}${l.city ? `, ${escapeHtml(l.city)}` : ""}', '${cmaCompAddressHtml(l, { city: true })}'), None),
    ("pdf-grid", "subst", "js", ("${i + 1}. ${escapeHtml(c.address)}", "${i + 1}. ${escapeHtml(c.address)}</td><td>${cmaMoneyFmt(c.closePrice)}</td><td>${c.daysAgo}d · ${c.distanceKm} km</td>", "${i + 1}. ${cmaCompAddressHtml(c)}</td><td>${cmaMoneyFmt(c.closePrice)}</td><td>${c.daysAgo != null ? `${c.daysAgo}d` : \"—\"}${c.distanceKm != null ? ` · ${c.distanceKm} km` : \"\"}</td>"), None),
    ("pdf-map", "subst", "js", ("    .map((l, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(l.address)}</td><td>${cmaMoneyFmt(l.closePrice ?? l.price)}</td>", "<td>${escapeHtml(l.address)}</td><td>${cmaMoneyFmt(l.closePrice ?? l.price)}</td>", "<td>${cmaCompAddressHtml(l)}</td><td>${cmaMoneyFmt(l.closePrice ?? l.price)}</td>"), None),
    ("pdf-grid-note", "subst", "html", ("<thead><tr><th>Comparable</th><th>Sold</th>", "<thead><tr><th>Comparable</th>", "${cmaCompNoteCaption(chunk)}<thead><tr><th>Comparable</th>"), None),
    ("pdf-also", "subst", "html", ("<tr><td>${escapeHtml(c.address)}</td>", "<tr><td>${escapeHtml(c.address)}</td>", "<tr><td>${cmaCompAddressHtml(c)}</td>"), None),
    ("pdf-also-note", "subst", "html", ("<thead><tr><th>Address</th><th>Sold</th><th>When</th><th>Dist.</th>", "<thead><tr><th>Address</th><th>Sold</th><th>When</th>", "${cmaCompNoteCaption(alsoConsidered)}<thead><tr><th>Address</th><th>Sold</th><th>When</th>"), None),
    ("pdf-summary", "subst", "html", ("      <td>${escapeHtml(l.address)}</td>", "<td>${escapeHtml(l.address)}</td>", "<td>${cmaCompAddressHtml(l)}</td>"), None),
    ("pdf-summary-note", "subst", "html", ("      ${summaryTableHead}", "${summaryTableHead}", "${cmaCompNoteCaption(allComps)}${summaryTableHead}"), None),
    ("eval-hew-card", "replace", "js", eval_card_old("escHtmlHew"), eval_card("escHtmlHew")),
    ("eval-page-card", "replace", "js", (eval_card_old("escapeHtmlClient"), (2,)), eval_card("escapeHtmlClient")),
    ("eval-confirm-card", "replace", "js", (eval_card_old("escapeHtmlClient"), (1,)), eval_card("escapeHtmlClient")),
    ("client-mlsid", "subst", "js", ("id: c.id, address: c.address, city: c.city, photo: cmaResizedPhotoUrl(c.photo, 300, 224) || c.photo || null,", "id: c.id, address:", "id: c.id, mlsId: c.mlsId ?? null, address:"), None),
    ("eval-hew-sold", "replace", "js", sold_line("escHtmlHew", "13px"), sold_line_new("escHtmlHew", "13px")),
    ("eval-page-sold", "replace", "js", (sold_line("escapeHtmlClient", "13.5px"), (2,)), sold_line_new("escapeHtmlClient", "13.5px")),
    ("eval-confirm-sold", "replace", "js", (sold_line("escapeHtmlClient", "13.5px"), (1,)), sold_line_new("escapeHtmlClient", "13.5px")),
    ("eval-hew-note", "subst", "html", ('data-hew="comps-grid"></div>', 'data-hew="comps-grid"></div>', 'data-hew="comps-grid"></div>' + NOTE_P), None),
    ("eval-page-note", "replace", "html", '        <div class="listing-grid" id="eval-comps-grid"></div>\n', '        <div class="listing-grid" id="eval-comps-grid"></div>\n        ' + NOTE_P + '\n'),
    ("eval-confirm-note", "replace", "html", '      <h3>Based On These Comparable Listings</h3>\n      <div class="listing-grid" id="eval-comps-grid"></div>\n', '      <h3>Based On These Comparable Listings</h3>\n      <div class="listing-grid" id="eval-comps-grid"></div>\n      ' + NOTE_P + '\n'),
    ("search-date", "subst", "js", ("? 'Sold $' + Math.round(l.closePrice).toLocaleString() + (l.closeDate ?", "{ month: 'short', year: 'numeric' })", "{ month: 'short', year: 'numeric', timeZone: 'UTC' })"), None),
    ("admin-js", "above", "js", "  // B5-NRG-DOCS:BEGIN admin-js\n", ADMIN_JS),
    ("admin-hint", "subst", "js", ("Ticked sales are used in the estimate. Untick one HAI chose", "labelled agent-supplied in the report.</p>';", "labelled agent-supplied in the report. " + C["admin_hint_add"] + "</p>';"), None),
    ("admin-comps", "replace", "js", ADMIN_COMPS_OLD, ADMIN_COMPS_NEW),
    ("admin-bind", "replace", "js", ADMIN_BIND_OLD, ADMIN_BIND_NEW),
    ("admin-manual", "subst", "js", ("<span>' + escHtmlAdmin(m.address) + ' · sold '", "<span>' + escHtmlAdmin(m.address) + ' · sold '", "<span>' + valCompAddrLink(m) + ' · sold '"), None),
    ("routes", "above", "js", "    // B5-NRG-DOCS:BEGIN routes\n", ROUTE),
    ("docs-card", "replace", "js", DOCS_CARD_OLD, DOCS_CARD_NEW),
]
DOCS_BLOCKS = {"docs-card"}


def markers(name, style, indent):
    if style == "html":
        return f"{indent}<!-- {TAG}:BEGIN {name} -->\n", f"{indent}<!-- {TAG}:END {name} -->\n"
    if style == "css":
        return f"{indent}/* {TAG}:BEGIN {name} */\n", f"{indent}/* {TAG}:END {name} */\n"
    return f"{indent}// {TAG}:BEGIN {name}\n", f"{indent}// {TAG}:END {name}\n"


def find_block(s, name):
    for b_mark, e_mark in ((f"// {TAG}:BEGIN {name}\n", f"// {TAG}:END {name}\n"),
                           (f"<!-- {TAG}:BEGIN {name} -->\n", f"<!-- {TAG}:END {name} -->\n"),
                           (f"/* {TAG}:BEGIN {name} */\n", f"/* {TAG}:END {name} */\n")):
        b = s.find(b_mark)
        if b != -1:
            e = s.find(e_mark, b)
            assert e != -1, f"{name}: BEGIN without END"
            return s.rfind("\n", 0, b) + 1, e + len(e_mark)
    return None


def inner(s, loc):
    start, end = loc
    body_start = s.find("\n", start) + 1
    body_end = s.rfind("\n", start, end - 1) + 1
    return body_start, body_end


def indent_of(line):
    return line[: len(line) - len(line.lstrip())]


def original_of(block, current_inner):
    name, kind, style, spec, content = block
    if kind == "subst":
        key, old, new = spec
        assert current_inner.count(new) == 1, f"{name}: substituted text not found once inside its markers"
        return current_inner.replace(new, old, 1)
    if kind == "replace":
        return spec[0] if isinstance(spec, tuple) else spec
    return ""


def apply_one(s, block):
    name, kind, style, spec, content = block
    if kind == "subst":
        key, old, new = spec
        lines = s.split("\n")
        hits = [i for i, l in enumerate(lines) if key in l]
        assert len(hits) == 1, f"{name}: line key found on {len(hits)} lines (expected 1): {key[:90]!r}"
        i = hits[0]
        assert lines[i].count(old) == 1, f"{name}: text to replace found {lines[i].count(old)} times on its line"
        new_line = lines[i].replace(old, new, 1)
        b, e = markers(name, style, indent_of(lines[i]))
        lines[i] = b.rstrip("\n") + "\n" + new_line + "\n" + e.rstrip("\n")
        return "\n".join(lines)
    anchor, allowed = (spec if isinstance(spec, tuple) else (spec, (1,)))
    content = content if content.endswith("\n") else content + "\n"
    n = s.count(anchor)
    assert n in allowed, f"{name}: anchor found {n} times (expected {allowed}): {anchor[:100]!r}"
    at = s.index(anchor)
    assert s.rfind("\n", 0, at) + 1 == at, f"{name}: anchor does not start a line"
    if kind == "below":
        b, e = markers(name, style, indent_of(content))
        at += len(anchor)
        return s[:at] + b + content + e + s[at:]
    b, e = markers(name, style, indent_of(content if kind == "above" else anchor))
    if kind == "above":
        return s[:at] + b + content + e + s[at:]
    assert anchor.endswith("\n"), f"{name}: a replace-anchor must be whole lines"
    return s[:at] + b + content + e + s[at + len(anchor):]


def apply(s, skip=()):
    assert GATE_MARK in s, "apply _checks/patch_vow_listing_api_gate.py first (phase A links sold comps through the VOW gate)"
    s = remove(s)  # every run starts from the original bytes, so re-runs and --without-docs -> full are exact
    for block in BLOCKS:
        if block[0] in skip:
            continue
        s = apply_one(s, block)
    return s


def remove(s):
    for block in reversed(BLOCKS):
        loc = find_block(s, block[0])
        if loc:
            bs, be = inner(s, loc)
            orig = original_of(block, s[bs:be])
            s = s[: loc[0]] + orig + s[loc[1]:]
    return s


def status(s):
    found = [find_block(s, b[0]) is not None for b in BLOCKS]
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
        print(f"{TAG} {st}: {path}")
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    out = remove(s) if "--remove" in flags else apply(s, DOCS_BLOCKS if "--without-docs" in flags else ())
    if out == s:
        print(f"{TAG} {'remove' if '--remove' in flags else 'apply'}: no change ({status(s)}): {path}")
        return
    open(path, "w", encoding="utf-8").write(out)
    print(f"{TAG} {'removed from' if '--remove' in flags else 'applied to'} {path} ({status(out)})")


if __name__ == "__main__":
    main()
