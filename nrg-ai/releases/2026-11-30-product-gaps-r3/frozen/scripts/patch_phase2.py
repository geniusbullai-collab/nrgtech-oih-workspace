#!/usr/bin/env python3
"""Phase 2: tool use (website audit, catalog lookup, Calendly booking) + tool notes memory."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_PHASE2 */"
if MARK in src: print("phase 2 already applied"); sys.exit(0)
def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count: raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

tools_js = MARK + r'''
var NRG_AI_TOOLS = [
  {
    name: "audit_website",
    description: "Fetch and analyze a real estate professional's public website: platform, HTTPS, mobile viewport, page speed (Google PageSpeed mobile score when available), listing search/IDX presence, lead capture forms, contact details, analytics/pixels, SEO basics. Use as soon as the visitor shares a site address.",
    input_schema: { type: "object", properties: { url: { type: "string", description: "The website address, e.g. janedoe.ca or https://www.janedoe.ca" } }, required: ["url"], additionalProperties: false }
  },
  {
    name: "lookup_catalog",
    description: "Look up NRGTech's service catalog and package tiers: what a package includes and what a service covers. Returns inclusions and scope only, never prices.",
    input_schema: { type: "object", properties: { query: { type: "string", description: "Free-text search across service names and categories, e.g. 'IDX', 'nurture', 'branding'" }, package_id: { type: "string", description: "A tier id such as solo-starter, solo-growth, solo-pro, team-starter, team-growth, team-pro, brokerage-essentials, brokerage-growth, brokerage-enterprise" }, segment: { type: "string", description: "solo, team or brokerage, to list that segment's packages" } }, additionalProperties: false }
  },
  {
    name: "offer_booking",
    description: "Get NRGTech's discovery-call booking link (and the next available times when known) so the visitor can book directly. The link is rendered by the page; do not paste it.",
    input_schema: { type: "object", properties: {}, additionalProperties: false }
  }
];

function nrgAiStripMoney(s) { return String(s || "").replace(/\$\s?[\d,.]+(\s?-\s?\$?[\d,.]+)?(\s?\/\s?mo)?/g, "[amount]"); }

function nrgAiLookupCatalog(input) {
  input = input || {};
  var out = {};
  var q = (input.query || "").toLowerCase().trim();
  var terms = q ? q.split(/[\s,\/]+/).filter(function(t) { return t.length > 2; }) : [];
  if (terms.length) {
    out.services = PRICING_CATALOG.services.filter(function(s) {
      var hay = (s.name + " " + s.category + " " + (s.note || "")).toLowerCase();
      return terms.some(function(t) { return hay.indexOf(t) !== -1; });
    }).slice(0, 12).map(function(s) { return { id: s.id, name: s.name, category: s.category, billing: s.type === "monthly" ? "ongoing monthly" : "one-time", scope_note: nrgAiStripMoney(s.note), pass_through: !!s.passthrough }; });
  }
  var tiers = PRICING_CATALOG.tiers.filter(function(t) {
    if (input.package_id) return t.id === input.package_id;
    if (input.segment) return t.segment === input.segment;
    return !terms.length;
  });
  if (tiers.length) {
    out.packages = tiers.map(function(t) {
      return { id: t.id, name: t.name, segment: t.segment, tagline: t.tagline,
        includes: (t.services || []).map(function(id) { var s = pricingCatalogServiceById(id); return s ? s.name : id; }) };
    });
  }
  if (!out.services && !out.packages) out.message = "No match. Categories: " + PRICING_CATALOG.services.map(function(s) { return s.category; }).filter(function(c, i, a) { return a.indexOf(c) === i; }).join("; ");
  out.reminder = "Inclusions only. Never state a price, range, or number to the visitor.";
  return out;
}

function nrgAiNormalizeUrl(raw) {
  var u = String(raw || "").trim();
  if (!u) return null;
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  var parsed;
  try { parsed = new URL(u); } catch (e) { return null; }
  var host = parsed.hostname.toLowerCase();
  if (!/\./.test(host) || /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[)/.test(host) || host.endsWith(".local")) return null;
  return parsed.toString();
}

async function nrgAiFetchWithTimeout(url, ms, opts) {
  var ctrl = new AbortController();
  var timer = setTimeout(function() { ctrl.abort(); }, ms);
  try { return await fetch(url, Object.assign({ signal: ctrl.signal }, opts || {})); }
  finally { clearTimeout(timer); }
}

var NRG_AI_PLATFORM_SIGS = [
  ["WordPress", /wp-content|wp-includes/i], ["Wix", /wix\.com|wixstatic|_wix/i], ["Squarespace", /squarespace/i],
  ["Webflow", /webflow/i], ["GoDaddy Website Builder", /wsimg\.com|godaddy/i], ["Shopify", /cdn\.shopify/i],
  ["kvCORE / BoldTrail", /kvcore|insiderealestate|kunversion|boldtrail/i], ["Placester", /placester/i], ["AgentFire", /agentfire/i],
  ["Real Geeks", /realgeeks/i], ["Lofty (Chime)", /chime\.me|lofty\.com|chimeroi/i], ["Ylopo", /ylopo/i],
  ["BoomTown", /boomtownroi/i], ["Sierra Interactive", /sierrainteractive|sierrastatic/i], ["Luxury Presence", /luxurypresence/i],
  ["myRealPage", /myrealpage/i], ["Ubertor", /ubertor/i], ["RealtyNinja", /realtyninja/i], ["Brixwork", /brixwork/i],
  ["GoHighLevel funnel", /leadconnectorhq|msgsndr/i], ["Brokerage-provided site (Royal LePage)", /royallepage\.ca/i],
  ["Brokerage-provided site (RE/MAX)", /remax\.ca/i], ["Brokerage-provided site (eXp)", /exprealty/i],
  ["Brokerage-provided site (Century 21)", /century21\.ca/i], ["Brokerage-provided site (Keller Williams)", /kw\.com|kwrealty/i]
];
var NRG_AI_IDX_SIGS = [["IDX Broker", /idxbroker/i], ["iHomefinder", /ihomefinder|ihf-/i], ["Showcase IDX", /showcaseidx/i], ["Realtyna", /realtyna/i],
  ["Repliers", /repliers/i], ["myRealPage listings", /myrealpage/i], ["CREA DDF", /ddf|crea\.ca/i], ["RealtyNinja listings", /realtyninja/i], ["Generic listing search", /\/listings?\b|property-search|mls-search|idx/i]];

async function nrgAiAuditWebsite(env, input) {
  var url = nrgAiNormalizeUrl(input && input.url);
  if (!url) return { ok: false, error: "That does not look like a valid public website address." };
  var cacheKey = url.replace(/\/$/, "").toLowerCase();
  if (env && env.DB) {
    try {
      await ensureNrgAiTables(env);
      var cached = await env.DB.prepare("SELECT result_json, created_at FROM nrg_ai_audits WHERE url = ? ORDER BY id DESC LIMIT 1").bind(cacheKey).first();
      if (cached && Date.now() - new Date(cached.created_at).getTime() < 7 * 24 * 60 * 60 * 1000) {
        var c = JSON.parse(cached.result_json); c.cached_from = cached.created_at; return c;
      }
    } catch (e) {}
  }
  var started = Date.now();
  var pagePromise = (async function() {
    var res = await nrgAiFetchWithTimeout(url, 10000, { redirect: "follow", headers: { "User-Agent": "Mozilla/5.0 (compatible; NRGTechSiteAudit/1.0; +https://nrgtech.ca)", "Accept": "text/html,application/xhtml+xml" } });
    var text = await res.text();
    return { status: res.status, finalUrl: res.url || url, html: text.slice(0, 600000), ms: Date.now() - started, contentType: res.headers.get("content-type") || "" };
  })();
  var psiUrl = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=" + encodeURIComponent(url) + "&strategy=mobile&category=performance" + (env.PAGESPEED_API_KEY ? "&key=" + encodeURIComponent(env.PAGESPEED_API_KEY) : "");
  var psiPromise = (async function() {
    try {
      var r = await nrgAiFetchWithTimeout(psiUrl, 24000, {});
      if (!r.ok) return null;
      var j = await r.json();
      var lr = j && j.lighthouseResult;
      if (!lr) return null;
      var score = lr.categories && lr.categories.performance ? Math.round(lr.categories.performance.score * 100) : null;
      var a = lr.audits || {};
      return { performance_score_mobile: score,
        largest_contentful_paint: a["largest-contentful-paint"] ? a["largest-contentful-paint"].displayValue : null,
        cumulative_layout_shift: a["cumulative-layout-shift"] ? a["cumulative-layout-shift"].displayValue : null,
        total_blocking_time: a["total-blocking-time"] ? a["total-blocking-time"].displayValue : null };
    } catch (e) { return null; }
  })();
  var page;
  try { page = await pagePromise; } catch (e) {
    return { ok: false, error: "Could not reach " + url + " (" + (e && e.name === "AbortError" ? "timed out after 10s" : String(e && e.message || e)) + ")." };
  }
  var h = page.html || "";
  var grab = function(re) { var m = h.match(re); return m ? m[1].replace(/\s+/g, " ").trim().slice(0, 200) : null; };
  var finalHost = "";
  try { finalHost = new URL(page.finalUrl).hostname.toLowerCase(); } catch (e) {}
  var platforms = NRG_AI_PLATFORM_SIGS.filter(function(p) {
    if (p[0].indexOf("Brokerage-provided") === 0) return p[1].test(finalHost);
    return p[1].test(h);
  }).map(function(p) { return p[0]; });
  var idx = NRG_AI_IDX_SIGS.filter(function(p) { return p[1].test(h); }).map(function(p) { return p[0]; });
  var imgs = h.match(/<img\b[^>]*>/gi) || [];
  var imgsNoAlt = imgs.filter(function(t) { return !/\balt\s*=\s*"[^"]+"/i.test(t) && !/\balt\s*=\s*'[^']+'/i.test(t); }).length;
  var textOnly = h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  var result = {
    ok: true,
    url: page.finalUrl, http_status: page.status, https: /^https:/i.test(page.finalUrl), response_ms: page.ms,
    html_kb: Math.round(h.length / 1024),
    title: grab(/<title[^>]*>([\s\S]*?)<\/title>/i),
    meta_description: grab(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) || grab(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i),
    h1_count: (h.match(/<h1\b/gi) || []).length,
    mobile_viewport_meta: /<meta[^>]+name=["']viewport["']/i.test(h),
    platform_signals: platforms.length ? platforms : ["none recognized"],
    listing_search_signals: idx.length ? idx : ["none detected"],
    forms_count: (h.match(/<form\b/gi) || []).length,
    forms_note: "Counts static <form> tags only; forms rendered by JavaScript or embedded widgets may not be detected, so treat 0 as \"none found in the HTML\" rather than \"none exists\".",
    site_own_domain: finalHost && !/(royallepage|remax|exprealty|century21|kw)\./i.test(finalHost),
    has_phone_link: /href=["']tel:/i.test(h), has_email_link: /href=["']mailto:/i.test(h),
    analytics: { google_analytics_or_tag_manager: /gtag\(|googletagmanager|google-analytics/i.test(h), meta_pixel: /fbq\(|fbevents\.js/i.test(h), other_pixels: /tiktok|linkedin\.com\/insight|hotjar|clarity\.ms/i.test(h) },
    seo: { canonical: /<link[^>]+rel=["']canonical["']/i.test(h), schema_jsonld: /application\/ld\+json/i.test(h), open_graph: /property=["']og:/i.test(h), french_hreflang: /hreflang=["']fr/i.test(h) },
    images: { total: imgs.length, missing_alt: imgsNoAlt },
    approx_word_count: textOnly.split(" ").filter(Boolean).length,
    mentions_casl_or_privacy: /privacy|casl|consent/i.test(textOnly)
  };
  var psi = await psiPromise;
  result.pagespeed = psi || { performance_score_mobile: null, note: "PageSpeed result not available within the time limit" };
  if (env && env.DB) {
    try {
      await env.DB.prepare("INSERT INTO nrg_ai_audits (url, created_at, result_json) VALUES (?,?,?)").bind(cacheKey, new Date().toISOString(), JSON.stringify(result)).run();
    } catch (e) {}
  }
  return result;
}

function nrgAiAuditNote(r) {
  if (!r || !r.ok) return null;
  var psi = r.pagespeed && typeof r.pagespeed.performance_score_mobile === "number" ? (r.pagespeed.performance_score_mobile + "/100 mobile") : "n/a";
  return "Website audit " + r.url + ": platform " + r.platform_signals.join("/") + "; https " + (r.https ? "yes" : "no") +
    "; mobile viewport " + (r.mobile_viewport_meta ? "yes" : "no") + "; PageSpeed " + psi + "; response " + r.response_ms + "ms; listing search " +
    r.listing_search_signals.join("/") + "; forms " + r.forms_count + "; phone link " + (r.has_phone_link ? "yes" : "no") + "; analytics " +
    (r.analytics.google_analytics_or_tag_manager ? "GA/GTM" : "none") + (r.analytics.meta_pixel ? "+Meta pixel" : "") + "; H1s " + r.h1_count +
    "; meta description " + (r.meta_description ? "yes" : "missing") + "; images missing alt " + r.images.missing_alt + "/" + r.images.total +
    "; title \"" + (r.title || "") + "\"";
}

async function nrgAiOfferBooking(env) {
  var link = env.CALENDLY_EVENT_URL || null;
  if (!link) return { configured: false, message: "Booking is not configured yet. Offer that the NRGTech team will reach out by email within one business day." };
  var out = { configured: true, booking_url: link, label: "Book a discovery call" };
  if (env.CALENDLY_TOKEN && env.CALENDLY_EVENT_TYPE_URI) {
    try {
      var start = new Date(Date.now() + 60 * 60 * 1000), end = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      var r = await nrgAiFetchWithTimeout("https://api.calendly.com/event_type_available_times?event_type=" + encodeURIComponent(env.CALENDLY_EVENT_TYPE_URI) +
        "&start_time=" + encodeURIComponent(start.toISOString()) + "&end_time=" + encodeURIComponent(end.toISOString()), 6000,
        { headers: { "Authorization": "Bearer " + env.CALENDLY_TOKEN } });
      if (r.ok) {
        var j = await r.json();
        var slots = (j.collection || []).filter(function(s) { return s.status === "available"; }).slice(0, 6).map(function(s) {
          return new Date(s.start_time).toLocaleString("en-CA", { timeZone: "America/Toronto", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
        });
        if (slots.length) out.next_available_times_toronto = slots;
      }
    } catch (e) {}
  }
  return out;
}

async function nrgAiExecuteTool(env, name, input) {
  if (name === "lookup_catalog") { var c = nrgAiLookupCatalog(input); return { result: c, note: null, booking: null }; }
  if (name === "audit_website") { var a = await nrgAiAuditWebsite(env, input); return { result: a, note: nrgAiAuditNote(a), booking: null }; }
  if (name === "offer_booking") { var b = await nrgAiOfferBooking(env); return { result: b, note: b.configured ? "Visitor was offered the discovery-call booking link." : null, booking: b.configured ? { url: b.booking_url, label: b.label } : null }; }
  return { result: { error: "Unknown tool " + name }, note: null, booking: null };
}

async function callClaudeWithTools(env, systemBlocks, messages, maxTokens) {
  var convo = messages.slice();
  var notes = [], booking = null, toolCalls = [], usageTotal = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  var lastText = "";
  for (var round = 0; round < 4; round++) {
    var resp = null, attempt = 0, bodyText = "";
    while (attempt < 3) {
      resp = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: "claude-sonnet-5", max_tokens: maxTokens, system: systemBlocks, thinking: { type: "disabled" }, tools: NRG_AI_TOOLS, messages: convo })
      });
      if (resp.ok) break;
      bodyText = "";
      try { bodyText = (await resp.text()).slice(0, 300); } catch (e) {}
      if (resp.status === 429 || resp.status === 529 || resp.status >= 500) {
        attempt++;
        if (attempt < 3) { await new Promise(function(r) { setTimeout(r, 700 * attempt); }); continue; }
      }
      throw new Error("Claude API error: " + resp.status + " " + bodyText);
    }
    var data = await resp.json();
    if (data && data.usage) {
      usageTotal.input += data.usage.input_tokens || 0; usageTotal.output += data.usage.output_tokens || 0;
      usageTotal.cacheRead += data.usage.cache_read_input_tokens || 0; usageTotal.cacheWrite += data.usage.cache_creation_input_tokens || 0;
    }
    var content = Array.isArray(data.content) ? data.content : [];
    var texts = content.filter(function(b) { return b.type === "text" && typeof b.text === "string"; }).map(function(b) { return b.text; });
    if (texts.length) lastText = texts.join("\n").trim();
    var uses = content.filter(function(b) { return b.type === "tool_use"; });
    if (data.stop_reason !== "tool_use" || !uses.length) {
      return { text: lastText, truncated: data.stop_reason === "max_tokens", usage: usageTotal, toolNotes: notes, booking: booking, toolCalls: toolCalls };
    }
    var results = [];
    for (var i = 0; i < uses.length; i++) {
      var u = uses[i], exec;
      try { exec = await nrgAiExecuteTool(env, u.name, u.input || {}); }
      catch (e) { exec = { result: { error: String(e && e.message || e) }, note: null, booking: null }; }
      toolCalls.push({ name: u.name, ok: !(exec.result && exec.result.error) });
      if (exec.note) notes.push(exec.note);
      if (exec.booking) booking = exec.booking;
      results.push({ type: "tool_result", tool_use_id: u.id, content: JSON.stringify(exec.result).slice(0, 12000), is_error: !!(exec.result && exec.result.error && exec.result.ok === false) });
    }
    convo.push({ role: "assistant", content: content });
    convo.push({ role: "user", content: results });
  }
  return { text: lastText || "Sorry, I got stuck for a moment. Could you say that again?", truncated: false, usage: usageTotal, toolNotes: notes, booking: booking, toolCalls: toolCalls };
}

function nrgAiSanitizeNotes(body) {
  return (body && Array.isArray(body.notes) ? body.notes : [])
    .filter(function(n) { return typeof n === "string" && n.trim(); })
    .map(function(n) { return n.trim().slice(0, 700); }).slice(0, 12);
}
function nrgAiNotesBlock(notes) {
  if (!notes || !notes.length) return null;
  return { type: "text", text: "\n\nFACTS GATHERED BY YOUR TOOLS EARLIER IN THIS CONVERSATION (already shared with the visitor; reuse, do not re-run the same audit):\n- " + notes.join("\n- ") };
}

'''
rep("async function callClaude(env, systemPrompt, messages, maxTokens) {", tools_js + "async function callClaude(env, systemPrompt, messages, maxTokens) {")

# chat handler: notes + tools
rep("""  const systemBlocks = buildNrgAiSystemBlocks(kbDocs);
  const startedAt = Date.now();
  let aiReply, usage = null;
  try {
    const result = await callClaude(env, systemBlocks, messages, 1100);
    aiReply = result.text;
    usage = result.usage;
  } catch (e) {""",
"""  const systemBlocks = buildNrgAiSystemBlocks(kbDocs);
  const priorNotes = nrgAiSanitizeNotes(body);
  const notesBlock = nrgAiNotesBlock(priorNotes);
  if (notesBlock) systemBlocks.push(notesBlock);
  const startedAt = Date.now();
  let aiReply, usage = null, toolNotes = [], booking = null, toolCalls = [];
  try {
    const result = await callClaudeWithTools(env, systemBlocks, messages, 1400);
    aiReply = result.text;
    usage = result.usage;
    toolNotes = result.toolNotes || [];
    booking = result.booking || null;
    toolCalls = result.toolCalls || [];
  } catch (e) {""")
rep("""    meta: { options: parsed.options ? parsed.options.type : null, openQuestions: oq.openQuestions.length, replyChars: parsed.text.length, usage: usage }
  });

  return new Response(JSON.stringify({ reply: parsed.text, done: done, options: parsed.options, openQuestions: oq.openQuestions }), {""",
"""    meta: { options: parsed.options ? parsed.options.type : null, openQuestions: oq.openQuestions.length, replyChars: parsed.text.length, usage: usage, tools: toolCalls }
  });

  return new Response(JSON.stringify({ reply: parsed.text, done: done, options: parsed.options, openQuestions: oq.openQuestions, toolNotes: toolNotes, booking: booking }), {""")

# finalize: notes into transcript + proposal
rep("""    .slice(0, 20);
  const finalizeStartedAt = Date.now();""",
"""    .slice(0, 20);
  const finalizeNotes = nrgAiSanitizeNotes(body);
  const finalizeStartedAt = Date.now();""")
rep("""  const transcriptText = safeHistory.map(function(m) {
    return (m.role === "user" ? "Visitor: " : "NRG AI: ") + m.content;
  }).join("\\n");

  let proposal = await generateProposal(env, transcriptText);""",
"""  const transcriptText = safeHistory.map(function(m) {
    return (m.role === "user" ? "Visitor: " : "NRG AI: ") + m.content;
  }).join("\\n") + (finalizeNotes.length ? "\\n\\n[Findings from NRG AI's tools during the conversation]\\n- " + finalizeNotes.join("\\n- ") : "");

  let proposal = await generateProposal(env, transcriptText);""")
rep("""  proposal.open_questions = openQuestions;""",
"""  proposal.open_questions = openQuestions;
  proposal.tool_notes = finalizeNotes;""")

# page render: booking url for done panel
rep("const mainContent = aiEnabled ? renderNrgAiChatContent(q, qSafe, segment, tier, customServiceIds) : renderNrgAiFallbackContent(qSafe);",
    "const mainContent = aiEnabled ? renderNrgAiChatContent(q, qSafe, segment, tier, customServiceIds, (env && env.CALENDLY_EVENT_URL) || \"\") : renderNrgAiFallbackContent(qSafe);")
rep("function renderNrgAiChatContent(q, qSafe, segment, tier, customServiceIds) {\n  const qJson = JSON.stringify(q).replace(/</g, \"\\u003c\");",
    "function renderNrgAiChatContent(q, qSafe, segment, tier, customServiceIds, bookingUrl) {\n  const bookingSafe = bookingUrl && /^https:\\/\\/calendly\\.com\\//.test(bookingUrl) ? escapeHtml(bookingUrl) : \"\";\n  const qJson = JSON.stringify(q).replace(/</g, \"\\u003c\");")
rep("""        <p>Your information is with our team now. We'll review it and follow up with a tailored plan within 24 hours.</p>
        <a href="/" class="btn btn-primary">Back To Home</a>""",
"""        <p>Your information is with our team now. We'll review it and follow up with a tailored plan within 24 hours.</p>
        ${bookingSafe ? `<p style="margin-top:6px;">Want to talk it through sooner? Pick a time that suits you.</p><div class="ai-summary-actions" style="margin-top:12px;"><a href="${bookingSafe}" target="_blank" rel="noopener" class="btn btn-primary">Book A Discovery Call &rarr;</a><a href="/" class="btn">Back To Home</a></div>` : `<a href="/" class="btn btn-primary">Back To Home</a>`}""")

# frontend: notes state, booking render, send notes
rep("""  var openQuestions = [];
  var sessionId = (function() {""",
"""  var openQuestions = [];
  var toolNotes = [];
  function renderBooking(booking) {
    if (!booking || !booking.url || String(booking.url).indexOf('https://calendly.com/') !== 0) return;
    var wrap = document.createElement('div');
    wrap.className = 'ai-options-wrap';
    var a = document.createElement('a');
    a.className = 'btn btn-primary';
    a.href = booking.url; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = (booking.label || 'Book a discovery call') + ' \\u2192';
    wrap.appendChild(a);
    messagesEl.appendChild(wrap);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }
  var sessionId = (function() {""")
rep("body: JSON.stringify({ history: history, sessionId: sessionId, segment: history.length ? undefined : initialSegment, tierId: history.length ? undefined : initialTier, customServiceIds: history.length ? undefined : initialCustomServices })",
    "body: JSON.stringify({ history: history, sessionId: sessionId, notes: toolNotes, segment: history.length ? undefined : initialSegment, tierId: history.length ? undefined : initialTier, customServiceIds: history.length ? undefined : initialCustomServices })")
rep("      if (data.openQuestions && data.openQuestions.length) { openQuestions = openQuestions.concat(data.openQuestions); }\n      if (data.done) {",
    "      if (data.openQuestions && data.openQuestions.length) { openQuestions = openQuestions.concat(data.openQuestions); }\n      if (data.toolNotes && data.toolNotes.length) { toolNotes = toolNotes.concat(data.toolNotes).slice(-12); }\n      if (data.booking) { renderBooking(data.booking); }\n      if (data.done) {")
rep("body: JSON.stringify({ history: history, sessionId: sessionId, openQuestions: openQuestions, marketingConsent: !!(consentMarketing && consentMarketing.checked) })",
    "body: JSON.stringify({ history: history, sessionId: sessionId, openQuestions: openQuestions, notes: toolNotes, marketingConsent: !!(consentMarketing && consentMarketing.checked) })")

rep("    }).catch(function() {\n      hideTyping();\n      errorEl.style.display = 'block';\n    });\n  }\n\n  function fetchSummary() {", '    }).catch(function() {\n      hideTyping();\n      if (history.length && history[history.length - 1].role === \'user\') {\n        var lastUser = history.pop();\n        addMessage(\'ai\', "Sorry, something hiccuped on my end. Could you send that again?");\n        if (lastUser && lastUser.content) { inputEl.value = lastUser.content; }\n        setInputEnabled(true);\n        inputEl.focus();\n      } else {\n        errorEl.style.display = \'block\';\n      }\n    });\n  }\n\n  function fetchSummary() {')
open(W, "w", encoding="utf-8").write(src)
print("phase 2 patch applied")
