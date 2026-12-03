#!/usr/bin/env python3
"""Top-level crash guard: any uncaught exception -> JSON error for /api/*, branded page otherwise,
logged to nrg_ai_events (request_exception) and emailed to info@nrgtech.ca (max one alert per 20 min).
Portal front-end messages made specific."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_SAFETY_NET */"
if MARK in src: print("already applied"); sys.exit(0)
def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count: raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

rep("export default {\n  async fetch(request, env, ctx) {\n    const url = new URL(request.url);",
    "const NRGTECH_APP = {\n  async fetch(request, env, ctx) {\n    const url = new URL(request.url);")
assert src.rstrip().endswith("};")
src = src.rstrip() + "\n\n" + MARK + r'''
async function handleUncaughtRequestError(request, env, ctx, err) {
  let path = "", method = "";
  try { const u = new URL(request.url); path = u.pathname; method = request.method; } catch (e) {}
  const message = String((err && err.message) || err).slice(0, 500);
  const stack = String((err && err.stack) || "").split("\n").slice(0, 6).join(" | ").slice(0, 900);
  const work = (async function() {
    try {
      if (!env || !env.DB) return;
      await ensureNrgAiTables(env);
      const now = new Date();
      await env.DB.prepare("INSERT INTO nrg_ai_events (created_at, event_type, meta) VALUES (?,?,?)")
        .bind(now.toISOString(), "request_exception", JSON.stringify({ path: path, method: method, error: message, stack: stack })).run();
      if (!env.RESEND_API_KEY) return;
      const since = new Date(now.getTime() - 20 * 60 * 1000).toISOString();
      const recent = await env.DB.prepare("SELECT id FROM nrg_ai_events WHERE event_type = 'request_exception_alert' AND created_at >= ? LIMIT 1").bind(since).first();
      if (recent) return;
      await env.DB.prepare("INSERT INTO nrg_ai_events (created_at, event_type, meta) VALUES (?,?,?)").bind(now.toISOString(), "request_exception_alert", JSON.stringify({ path: path })).run();
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "content-type": "application/json", "Authorization": "Bearer " + env.RESEND_API_KEY },
        body: JSON.stringify({
          from: env.RESEND_FROM_INTERNAL || "NRG AI <ai@send.nrgtech.ca>",
          to: [env.NOTIFY_EMAIL || "info@nrgtech.ca"],
          subject: "nrgtech.ca error: " + method + " " + path,
          html: "<p>A request on nrgtech.ca crashed and the visitor saw an error message.</p><p><b>" + escapeHtml(method + " " + path) + "</b></p><p>" + escapeHtml(message) + "</p><p style=\"color:#888;font-size:12px;\">" + escapeHtml(stack) + "</p><p>Further alerts are paused for 20 minutes. All occurrences are logged in nrg_ai_events (request_exception).</p>"
        })
      });
    } catch (e) {}
  })();
  if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(work);
  if (path.indexOf("/api/") === 0) {
    return new Response(JSON.stringify({ ok: false, error: "We hit a problem on our side and our team has been notified. Please try again in a minute, or email info@nrgtech.ca if it keeps happening." }), {
      status: 500, headers: { "content-type": "application/json", "cache-control": "no-store" }
    });
  }
  let html;
  try {
    html = getSharedChrome("Something Went Wrong — NRGTech", "A temporary problem.", `<section class="hero" style="padding:150px 0 110px;"><div class="hero-aurora"></div><div class="wrap hero-inner"><div class="eyebrow hero-eyebrow">Temporary Problem</div><h1>Something Went Wrong On Our Side.</h1><p class="lede">Our team has been notified automatically. Please refresh in a minute. Nothing you entered has been lost; if it keeps happening, email info@nrgtech.ca.</p><div class="hero-cta"><a href="javascript:location.reload()" class="btn btn-primary">Try Again</a><a href="/" class="btn btn-ghost">Back To Home</a></div></div></section>`);
  } catch (e) {
    html = "<!doctype html><title>Temporary problem</title><p style=\"font-family:sans-serif\">Something went wrong on our side. Our team has been notified. Please refresh in a minute or email info@nrgtech.ca.</p>";
  }
  return new Response(html, { status: 500, headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store" } });
}

export default {
  async fetch(request, env, ctx) {
    try {
      return await NRGTECH_APP.fetch(request, env, ctx);
    } catch (err) {
      return handleUncaughtRequestError(request, env, ctx, err);
    }
  }
};
'''
# clearer client-side network messages in the portal
src = src.replace("errEl.textContent = 'Something went wrong. Please try again.';", "errEl.textContent = 'We could not reach NRGTech just now. Check your connection and try again; your selections are still on screen.';")
open(W, "w", encoding="utf-8").write(src)
print("safety net applied")
