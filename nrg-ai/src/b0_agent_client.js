/* NRG Agent app shell (HTML + CSS) and browser code. The browser code is served from /app.js via agentAppClient.toString(),
   so it never sits inside a template literal. No backslashes anywhere in AG_APP_CSS / AG_APP_HTML. */
const AG_APP_CSS = `
:root {
  --bg: #f6f7f9; --surface: #ffffff; --surface-2: #eef2f5; --ink: #13131a; --ink-2: #3b3d48; --muted: #6b6e7a;
  --line: rgba(19,19,26,.10); --teal: #1f7d90; --teal-2: #4fa7b8; --teal-soft: rgba(79,167,184,.15); --indigo: #6b79d6; --indigo-soft: rgba(107,121,214,.13);
  --red: #b4432f; --red-soft: rgba(196,80,60,.12); --amber: #a5670f; --amber-soft: rgba(214,150,40,.14); --me: #1f7d90; --me-ink: #ffffff;
  --font: "Inter", -apple-system, "Segoe UI", system-ui, sans-serif; --mono: "IBM Plex Mono", ui-monospace, Menlo, monospace;
  color-scheme: light;
}
@media (prefers-color-scheme: dark) {
  :root { --bg: #0d0f12; --surface: #16191d; --surface-2: #1d2126; --ink: #eef0f3; --ink-2: #c6cad1; --muted: #9196a0; --line: rgba(255,255,255,.10);
    --teal: #63bccb; --teal-soft: rgba(79,167,184,.18); --indigo: #8f9bea; --indigo-soft: rgba(124,140,224,.16); --red: #e58a78; --red-soft: rgba(229,138,120,.13);
    --amber: #e3a84a; --amber-soft: rgba(227,168,74,.14); --me: #2c8ea1; color-scheme: dark; }
}
* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
html, body { height: 100%; margin: 0; }
body { background: var(--bg); color: var(--ink); font-family: var(--font); font-size: 15.5px; line-height: 1.45; -webkit-font-smoothing: antialiased; overscroll-behavior: none; }
button, input, textarea { font: inherit; color: inherit; }
button { cursor: pointer; }
#app { height: 100%; display: flex; flex-direction: column; max-width: 680px; margin: 0 auto; }
.top { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: calc(env(safe-area-inset-top, 0px) + 10px) max(16px, env(safe-area-inset-right, 0px)) 10px max(16px, env(safe-area-inset-left, 0px)); border-bottom: 1px solid var(--line); background: var(--bg); }
.brand { display: flex; align-items: center; gap: 8px; font-weight: 700; font-size: 17px; }
.brand svg { width: 22px; height: 22px; }
.avatar { width: 32px; height: 32px; border-radius: 50%; background: var(--teal-soft); color: var(--teal); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; border: 0; }
.view { flex: 1; min-height: 0; overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 14px max(16px, env(safe-area-inset-right, 0px)) 18px max(16px, env(safe-area-inset-left, 0px)); }
.tabs { flex: none; display: grid; grid-template-columns: repeat(4, 1fr); border-top: 1px solid var(--line); background: var(--surface); padding: 6px max(8px, env(safe-area-inset-right, 0px)) calc(env(safe-area-inset-bottom, 0px) + 6px) max(8px, env(safe-area-inset-left, 0px)); }
.tab { background: none; border: 0; padding: 6px 0 4px; display: flex; flex-direction: column; align-items: center; gap: 3px; font-size: 11.5px; font-weight: 600; color: var(--muted); }
.tab svg { width: 22px; height: 22px; }
.tab.on { color: var(--teal); }
.tab .badge { position: absolute; margin-left: 20px; margin-top: -2px; min-width: 16px; height: 16px; border-radius: 8px; background: var(--red); color: #fff; font-size: 10px; line-height: 16px; padding: 0 4px; }
/* chat */
.chat { display: flex; flex-direction: column; gap: 10px; }
.better { align-self: flex-start; margin: -4px 0 2px 4px; font: 500 12.5px/1.3 inherit; color: var(--teal, #1f7d90); background: none; border: 0; padding: 4px 2px; cursor: pointer; }
.better:disabled { opacity: .5; }
.pill { align-self: flex-end; font-size: 12px; color: var(--muted, #676a76); background: var(--card, #fff); border: 1px solid var(--line, #e3e5ea); border-radius: 999px; padding: 3px 10px; }
.msg { max-width: 86%; padding: 10px 13px; border-radius: 18px; white-space: pre-wrap; word-wrap: break-word; }
.msg.ai { background: var(--surface); border: 1px solid var(--line); border-bottom-left-radius: 6px; align-self: flex-start; }
.msg.me { background: var(--me); color: var(--me-ink); border-bottom-right-radius: 6px; align-self: flex-end; }
.msg.err { background: var(--red-soft); color: var(--red); align-self: flex-start; }
.typing { align-self: flex-start; color: var(--muted); font-size: 13.5px; padding: 4px 6px; }
.cards { display: flex; flex-direction: column; gap: 8px; align-self: stretch; }
.card { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 12px 13px; display: flex; flex-direction: column; gap: 6px; }
.card .k { font-family: var(--mono); font-size: 10.5px; letter-spacing: 1.4px; text-transform: uppercase; color: var(--teal); font-weight: 600; }
.card .t { font-weight: 650; }
.card .sub { color: var(--muted); font-size: 13.5px; }
.card .body { white-space: pre-wrap; font-size: 14.5px; color: var(--ink-2); }
.card table { width: 100%; border-collapse: collapse; font-size: 14px; }
.card td { padding: 4px 0; border-bottom: 1px solid var(--line); }
.card td.n { text-align: right; font-family: var(--mono); font-variant-numeric: tabular-nums; }
.card tr:last-child td { border-bottom: 0; font-weight: 700; }
.row-btns { display: flex; gap: 8px; flex-wrap: wrap; }
.btn { border: 1px solid var(--teal); background: none; color: var(--teal); border-radius: 999px; padding: 8px 14px; font-weight: 650; font-size: 14px; }
.btn.pri { background: var(--teal); color: #fff; }
.btn.block { width: 100%; padding: 13px; font-size: 15.5px; }
.btn:disabled { opacity: .5; }
.chips { display: flex; gap: 8px; overflow-x: auto; padding: 2px 0 4px; scrollbar-width: none; }
.chips button { flex: none; border: 1px solid var(--line); background: var(--surface); border-radius: 999px; padding: 7px 12px; font-size: 13.5px; color: var(--ink-2); }
.composer { flex: none; display: flex; gap: 8px; align-items: flex-end; padding: 8px max(12px, env(safe-area-inset-right, 0px)) 8px max(12px, env(safe-area-inset-left, 0px)); border-top: 1px solid var(--line); background: var(--bg); }
.composer textarea { flex: 1; resize: none; border: 1px solid var(--line); background: var(--surface); border-radius: 20px; padding: 10px 14px; max-height: 140px; min-height: 42px; outline: none; font-size: 16px; }
.composer textarea:focus { border-color: var(--teal-2); }
.send { flex: none; width: 42px; height: 42px; border-radius: 50%; border: 0; background: var(--teal); color: #fff; display: flex; align-items: center; justify-content: center; }
.send svg { width: 20px; height: 20px; }
/* lists */
h2.sec { font-size: 13px; font-family: var(--mono); letter-spacing: 1.6px; text-transform: uppercase; color: var(--muted); font-weight: 600; margin: 18px 0 8px; }
.hello { font-size: 24px; font-weight: 750; letter-spacing: -.4px; margin: 4px 0 4px; }
.summary { color: var(--ink-2); }
.list { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; overflow: hidden; }
.item { display: flex; gap: 12px; align-items: center; padding: 12px 13px; border-bottom: 1px solid var(--line); width: 100%; background: none; border-left: 0; border-right: 0; border-top: 0; text-align: left; }
.item:last-child { border-bottom: 0; }
.item .grow { flex: 1; min-width: 0; }
.item .t { font-weight: 600; overflow: hidden; text-overflow: ellipsis; }
.item .sub { color: var(--muted); font-size: 13px; }
.check { flex: none; width: 24px; height: 24px; border-radius: 7px; border: 2px solid var(--muted); background: none; display: flex; align-items: center; justify-content: center; padding: 0; }
.check.done { background: var(--teal); border-color: var(--teal); }
.check.done::after { content: ""; width: 10px; height: 5px; border-left: 2px solid #fff; border-bottom: 2px solid #fff; transform: rotate(-45deg) translate(1px, -1px); }
.done-t { text-decoration: line-through; color: var(--muted); }
.due { flex: none; font-family: var(--mono); font-size: 12px; color: var(--muted); }
.due.hot { color: var(--red); font-weight: 600; }
.pill { display: inline-block; font-size: 12px; padding: 2px 8px; border-radius: 999px; background: var(--surface-2); color: var(--ink-2); margin: 2px 4px 2px 0; }
.pill.ok { background: var(--teal-soft); color: var(--teal); }
.pill.warn { background: var(--amber-soft); color: var(--amber); }
.empty { color: var(--muted); padding: 14px 2px; font-size: 14.5px; }
.search { width: 100%; border: 1px solid var(--line); background: var(--surface); border-radius: 12px; padding: 11px 13px; outline: none; font-size: 16px; }
.back { background: none; border: 0; color: var(--teal); font-weight: 650; padding: 4px 0 10px; }
.field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; }
.field label { font-size: 13px; font-weight: 600; color: var(--ink-2); }
.field input { border: 1px solid var(--line); background: var(--surface); border-radius: 12px; padding: 12px 13px; outline: none; font-size: 16px; }
.field input:focus { border-color: var(--teal-2); }
.status-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--muted); opacity: .5; flex: none; }
.status-dot.pending { background: var(--amber); opacity: 1; }
.prog { height: 6px; background: var(--surface-2); border-radius: 999px; overflow: hidden; margin: 8px 0 14px; }
.prog > i { display: block; height: 100%; background: var(--teal); border-radius: 999px; transition: width .3s; }
.code { font-family: var(--mono); font-size: 13px; background: var(--surface-2); padding: 8px 10px; border-radius: 10px; word-break: break-all; user-select: all; -webkit-user-select: all; }
.steps { margin: 0; padding-left: 18px; color: var(--ink-2); font-size: 14px; }
.steps li { margin: 4px 0; }
.setup-banner { background: var(--indigo-soft); color: var(--ink); border-radius: 14px; padding: 11px 14px; font-size: 14px; display: flex; gap: 10px; align-items: center; justify-content: space-between; margin-bottom: 12px; cursor: pointer; border: 0; width: 100%; text-align: left; font: inherit; }
.status-dot.on { background: var(--teal); opacity: 1; }
/* sign-in */
.auth { flex: 1; display: flex; flex-direction: column; justify-content: center; padding: 24px max(20px, env(safe-area-inset-right, 0px)) calc(env(safe-area-inset-bottom, 0px) + 24px) max(20px, env(safe-area-inset-left, 0px)); gap: 18px; }
.auth h1 { font-size: 30px; font-weight: 800; letter-spacing: -.6px; margin: 0; line-height: 1.15; }
.auth h1 span { color: var(--teal); }
.auth p { margin: 0; color: var(--ink-2); }
.auth .logo svg { width: 46px; height: 46px; }
.note { font-size: 13.5px; color: var(--muted); }
.error { color: var(--red); font-size: 14px; min-height: 20px; }
.install { background: var(--teal-soft); color: var(--ink); border-radius: 14px; padding: 12px 14px; font-size: 14px; display: flex; gap: 10px; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.install button { flex: none; }
:focus-visible { outline: 2px solid var(--teal-2); outline-offset: 2px; }
@media (prefers-reduced-motion: no-preference) { .msg, .card { animation: rise .18s ease-out; } @keyframes rise { from { opacity: .4; transform: translateY(4px); } to { opacity: 1; transform: none; } } }
`;

const AG_APP_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#f6f7f9" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0d0f12" media="(prefers-color-scheme: dark)">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="NRG Agent">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<title>NRG Agent</title>
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" type="image/png" href="/icon-192.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@500;600&display=swap" rel="stylesheet">
<style>${AG_APP_CSS}</style>
</head>
<body>
<div id="app"><div class="auth"><p class="note">Loading NRG Agent…</p></div></div>
<script src="/app.js" defer></script>
</body>
</html>`;

function agentAppClient() {
  var window = globalThis, document = window.document, navigator = window.navigator;
  var state = { user: null, access: null, setup: null, setupOpen: null, tab: "chat", messages: [], busy: false, installEvt: null, clientId: null, todayCount: 0, notice: null, replyMail: null };
  (function() {
    try {
      var q = new URLSearchParams(window.location.search);
      if (q.get("connected")) { state.tab = "more"; state.notice = { ok: true, text: { microsoft: "Outlook is connected. New mail is triaged for you every few minutes; your calendar shows on Today.", google: "Google Calendar is connected. Your appointments show on Today and in the morning brief. While NRG Agent is in Google's test phase the connection lasts 7 days; reconnect here when it expires." }[q.get("connected")] || "Connected." }; }
      else if (q.get("connect_error")) { state.tab = "more"; state.notice = { ok: false, text: q.get("connect_error") }; }
      else if (q.get("tab")) state.tab = q.get("tab");
      if (q.get("connected") || q.get("connect_error") || q.get("tab")) window.history.replaceState({}, "", "/");
    } catch (e) { /* ignore */ }
  })();
  var MESH = '<svg viewBox="11 9 44.5 48" aria-hidden="true"><line x1="18" y1="16" x2="48" y2="22" stroke="#6b79d6" stroke-width="3"/><line x1="48" y1="22" x2="28" y2="50" stroke="#1f7d90" stroke-width="3"/><line x1="28" y1="50" x2="18" y2="16" stroke="#1f7d90" stroke-width="3"/><circle cx="18" cy="16" r="6" fill="#1f7d90"/><circle cx="48" cy="22" r="6.5" fill="#6b79d6"/><circle cx="28" cy="50" r="6" fill="#1f7d90"/></svg>';
  var ICONS = {
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4M8.5 14.5l2 2 4-4"/></svg>',
    clients: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.8 14.2c2.3.2 4 1.8 4.7 4.8"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>'
  };
  var app = document.getElementById("app");

  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function(k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "class") el.className = v;
      else if (k === "html") el.innerHTML = v;
      else if (k.indexOf("on") === 0) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    });
    (Array.isArray(kids) ? kids : [kids]).forEach(function(c) { if (c === null || c === undefined || c === false) return; el.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c); });
    return el;
  }
  function api(path, body) {
    var opts = body === undefined ? { credentials: "same-origin" } : { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(body) };
    return fetch(path, opts).then(function(r) {
      return r.json().catch(function() { return { ok: false, error: "Unexpected reply (" + r.status + ")." }; }).then(function(d) {
        if (r.status === 401 && path !== "/api/me" && path.indexOf("/api/auth/") !== 0) { state.user = null; render(); }
        if (r.status === 402 && d.paywall) { state.access = d.access; render(); }
        return d;
      });
    }).catch(function() { return { ok: false, error: "You seem to be offline. Check your connection and try again." }; });
  }
  function money(n) { var x = Number(n) || 0; return (x < 0 ? "-$" : "$") + Math.abs(x).toLocaleString("en-CA", { minimumFractionDigits: Math.abs(x % 1) > 0.001 ? 2 : 0, maximumFractionDigits: 2 }); }
  function localDate(offset) { var d = new Date(); d.setDate(d.getDate() + (offset || 0)); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function dueLabel(t) {
    if (!t.due_date) return "";
    var label = t.due_date === localDate(0) ? "Today" : t.due_date === localDate(1) ? "Tomorrow" : new Date(t.due_date + "T12:00:00").toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" });
    return label + (t.due_time ? " " + t.due_time : "");
  }
  function isStandalone() { return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; }

  /* ---------- sign-in ---------- */
  function renderAuth() {
    var email = h("input", { id: "email", type: "email", autocomplete: "email", inputmode: "email", placeholder: "you@brokerage.ca" });
    var err = h("div", { class: "error", role: "status" });
    var btn = h("button", { class: "btn pri block", type: "submit" }, "Email me a code");
    var form = h("form", { onsubmit: function(e) {
      e.preventDefault(); err.textContent = ""; btn.disabled = true; btn.textContent = "Sending…";
      api("/api/auth/start", { email: email.value.trim() }).then(function(d) {
        btn.disabled = false; btn.textContent = "Email me a code";
        if (d.ok) renderCode(email.value.trim().toLowerCase()); else err.textContent = d.error || "Something went wrong.";
      });
    } }, [h("div", { class: "field" }, [h("label", { for: "email" }, "Email"), email]), err, btn]);
    app.innerHTML = "";
    app.appendChild(h("div", { class: "auth" }, [
      h("div", { class: "logo", html: MESH }),
      h("h1", { html: "Your real estate PA, <span>in your pocket.</span>" }),
      h("p", {}, "Sign in with the email you used for your trial or subscription. We'll send you a 6-digit code."),
      form,
      h("p", { class: "note" }, "New here? Start the free 14-day trial at nrgtech.ca/nrg-agent, no card needed.")
    ]));
    email.focus();
  }
  function renderCode(email) {
    var code = h("input", { id: "code", inputmode: "numeric", autocomplete: "one-time-code", maxlength: "6", placeholder: "123456" });
    var err = h("div", { class: "error", role: "status" });
    var btn = h("button", { class: "btn pri block", type: "submit" }, "Sign in");
    var form = h("form", { onsubmit: function(e) {
      e.preventDefault(); err.textContent = ""; btn.disabled = true;
      api("/api/auth/verify", { email: email, code: code.value }).then(function(d) {
        btn.disabled = false;
        if (d.ok) { state.user = d.user; state.access = d.access || null; state.tab = "chat"; if (d.access && d.access.allowed === false) render(); else loadSetup(function(s) { if (s.ok && !s.hidden && !s.complete) state.tab = "setup"; loadHistory(); }); } else err.textContent = d.error || "Something went wrong.";
      });
    } }, [h("div", { class: "field" }, [h("label", { for: "code" }, "6-digit code"), code]), err, btn]);
    app.innerHTML = "";
    app.appendChild(h("div", { class: "auth" }, [
      h("div", { class: "logo", html: MESH }),
      h("h1", {}, "Check your email"),
      h("p", {}, "We sent a code to " + email + ". It expires in 10 minutes."),
      form,
      h("button", { class: "back", onclick: renderAuth }, "Use a different email")
    ]));
    code.focus();
  }

  /* ---------- shell ---------- */
  function renderPaywall() {
    var a = state.access || {};
    var ended = a.reason === "trial_ended", sub = a.reason === "subscription_ended";
    var busy = h("span", { class: "note" });
    app.innerHTML = "";
    app.appendChild(h("div", { class: "auth" }, [
      h("div", { class: "logo", html: MESH }),
      h("h1", { html: ended ? "Your free trial <span>has ended.</span>" : sub ? "Your subscription <span>has ended.</span>" : "This account <span>isn't active.</span>" }),
      h("p", {}, ended ? "Pick a plan and you're back in within minutes. Everything you added is kept for 30 days: clients, notes, to-dos, drafts and your connections."
        : sub ? "Restart your plan and everything is still here: clients, notes, to-dos, drafts and your connections."
        : "Start the free 14-day trial at nrgtech.ca/nrg-agent or pick a plan, and sign in again with this email."),
      h("a", { class: "btn pri block", href: a.pricing_url || "https://nrgtech.ca/pricing?tab=agent", target: "_blank", rel: "noopener" }, "See the plans"),
      h("button", { class: "btn block", style: "margin-top:10px", onclick: function() { busy.textContent = "Checking…"; api("/api/me?recheck=1").then(function(d) { if (d.ok && d.access && d.access.allowed) { state.access = d.access; state.user = d.user || state.user; loadHistory(); } else busy.textContent = "Not active yet. If you just subscribed, give it a minute and tap again."; }); } }, "I've subscribed, let me in"),
      busy,
      h("p", { class: "note", style: "margin-top:14px" }, [sub ? h("a", { href: a.billing_url || "https://nrgtech.ca/billing", target: "_blank", rel: "noopener" }, "Manage billing") : "Questions? Email info@nrgtech.ca", " · ", h("a", { href: "#", onclick: function(e) { e.preventDefault(); api("/api/auth/logout", {}).then(function() { state.user = null; state.access = null; render(); }); } }, "Sign out")])
    ]));
  }
  function planCard() {
    var a = state.access || {};
    var u = state.user || {};
    var until = a.until ? new Date(a.until).toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" }) : "";
    var line = a.plan === "trial" ? "Free trial · " + (a.days_left || 1) + (a.days_left === 1 ? " day" : " days") + " left" + (until ? " (ends " + until + ")" : "")
      : a.plan === "internal" ? "NRGTech account · all features"
      : a.via_owner ? (a.label || "Plan") + " · seat on " + ((u.tenant && u.tenant.name) || a.via_owner)
      : a.status === "canceling" || a.status === "canceled" ? (a.label || "Plan") + " · ends " + (until || "at the end of this period")
      : (a.label || "Plan") + (a.billing === "annual" ? " · yearly" : a.billing === "monthly" ? " · monthly" : "");
    var kids = [h("div", { class: "t" }, line), h("div", { class: "sub" }, a.mls ? "Includes the MLS® feed: listing search and alerts." : "No MLS® feed on this plan. NRG Agent Pro adds listing search and alerts.")];
    var btns = [];
    if (a.plan === "trial") btns.push(h("a", { class: "btn pri", href: a.pricing_url, target: "_blank", rel: "noopener" }, "Choose a plan"));
    else if (a.plan && a.plan !== "internal" && a.plan !== "invited" && !a.via_owner) btns.push(h("a", { class: "btn", href: a.billing_url, target: "_blank", rel: "noopener" }, "Manage billing"));
    if (a.plan === "trial" || (a.plan && !a.mls)) btns.push(h("a", { class: "btn", href: a.pricing_url, target: "_blank", rel: "noopener" }, a.plan === "trial" ? "Compare plans" : "Upgrade"));
    if (btns.length) kids.push(h("div", { class: "row-btns", style: "margin-top:8px" }, btns));
    return h("div", { class: "card" }, kids);
  }
  function render() {
    if (!state.user) { renderAuth(); return; }
    if (state.access && state.access.allowed === false) { renderPaywall(); return; }
    app.innerHTML = "";
    var initials = (state.user.name || state.user.email).split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(function(s) { return s[0].toUpperCase(); }).join("");
    app.appendChild(h("div", { class: "top" }, [
      h("div", { class: "brand", html: MESH + "<span>" + { chat: "NRG Agent", today: "Today", clients: "Clients", more: "More", setup: "Set up" }[state.tab] + "</span>" }),
      h("button", { class: "avatar", "aria-label": "Profile and settings", onclick: function() { go("more"); } }, initials)
    ]));
    var view = h("div", { class: "view", id: "view" });
    app.appendChild(view);
    if (state.tab === "chat") renderChat(view);
    else if (state.tab === "setup") renderSetup(view);
    else if (state.tab === "today") renderToday(view);
    else if (state.tab === "clients") renderClients(view);
    else renderMore(view);
    app.appendChild(h("nav", { class: "tabs", "aria-label": "Main" }, ["chat", "today", "clients", "more"].map(function(t) {
      return h("button", { class: "tab" + (state.tab === t ? " on" : ""), "aria-current": state.tab === t ? "page" : null, onclick: function() { go(t); } },
        [h("span", { html: ICONS[t] }), { chat: "Chat", today: "Today", clients: "Clients", more: "More" }[t]]);
    })));
  }
  function go(t) { state.tab = t; state.clientId = null; render(); }
  function loadSetup(cb) { api("/api/setup").then(function(d) { if (d.ok) state.setup = d; if (cb) cb(d); }); }
  function openSetup(kind) { state.setupOpen = kind || null; state.tab = "setup"; state.clientId = null; render(); }
  function setupBanner() {
    var s = state.setup;
    if (!s || s.hidden || s.complete) return h("span", {});
    return h("button", { class: "setup-banner", onclick: function() { openSetup(null); } }, [h("span", {}, "Set up NRG Agent · " + s.done + " of " + s.total + " done"), h("span", { style: "font-weight:600;color:var(--teal)" }, "Continue →")]);
  }
  /* ---------- Set up: the owner's checklist and self-serve connections ---------- */
  function setupSteps(lines) { return h("ol", { class: "steps" }, lines.map(function(l) { return h("li", {}, l); })); }
  function setupForm(kind, onDone) {
    var note = h("div", { class: "note", role: "status" });
    var post = function(path, body, btn, after) { btn.disabled = true; note.textContent = "Working…"; api(path, body).then(function(d) { btn.disabled = false; note.textContent = d.text || d.error || (d.ok ? "Done." : "Something went wrong."); if (d.ok) { loadSetup(); if (after) after(d); else if (onDone) onDone(d); } else if (after && d.choose) after(d); }); };
    if (kind === "fub") {
      var fk = h("input", { type: "password", autocomplete: "off", placeholder: "Paste the API key" }), fb = h("button", { class: "btn pri", type: "submit" }, "Connect Follow Up Boss");
      return h("form", { class: "card", onsubmit: function(e) { e.preventDefault(); post("/api/setup/fub", { api_key: fk.value.trim() }, fb); } }, [
        h("div", { class: "t" }, "Follow Up Boss"), h("div", { class: "sub" }, "Read-only: your contacts, their stage and notes come in; nothing is written back. Your CRM stays in charge."),
        setupSteps(["In Follow Up Boss on a computer, click your name (top right) → Admin → API.", "Click Create API key, name it NRG Agent, click Create.", "Copy the key (it is shown once) and paste it here."]),
        h("div", { class: "field" }, [h("label", {}, "API key"), fk]), h("div", { class: "row-btns" }, [fb]), note]);
    }
    if (kind === "mailchimp") {
      var mk = h("input", { type: "password", autocomplete: "off", placeholder: "Paste the API key" }), ml = h("select", { style: "display:none" }), mb = h("button", { class: "btn pri", type: "submit" }, "Connect Mailchimp");
      return h("form", { class: "card", onsubmit: function(e) { e.preventDefault(); post("/api/setup/mailchimp", { api_key: mk.value.trim(), list_id: ml.style.display === "none" ? "" : ml.value }, mb, function(d) {
        if (d.choose && d.lists) { ml.innerHTML = ""; d.lists.forEach(function(l) { ml.appendChild(h("option", { value: l.id }, l.name + " (" + l.members + " members)")); }); ml.style.display = ""; mb.textContent = "Use this audience"; }
        else if (d.ok && onDone) onDone(d); }); } }, [
        h("div", { class: "t" }, "Mailchimp"), h("div", { class: "sub" }, "Keeps each client's email consent current from your audience: subscribed means express consent, unsubscribed means none."),
        setupSteps(["In Mailchimp, click your profile (bottom left) → Account & billing → Extras → API keys.", "Click Create A Key, name it NRG Agent, click Generate Key.", "Copy the key and paste it here."]),
        h("div", { class: "field" }, [h("label", {}, "API key"), mk]), h("div", { class: "field" }, [ml]), h("div", { class: "row-btns" }, [mb]), note]);
    }
    if (kind === "sms") {
      var area = h("select", {}, [["613", "613 (Ottawa)"], ["343", "343 (Ottawa)"], ["416", "416 (Toronto)"], ["647", "647 (Toronto)"], ["437", "437 (Toronto)"], ["905", "905 (GTA)"], ["289", "289 (GTA)"], ["365", "365 (GTA)"], ["519", "519 (SW Ontario)"], ["226", "226 (SW Ontario)"], ["705", "705 (Central/North Ontario)"], ["249", "249 (Central/North Ontario)"], ["514", "514 (Montréal)"], ["438", "438 (Montréal)"], ["450", "450 (Montréal area)"], ["819", "819 (Gatineau)"], ["604", "604 (Vancouver)"], ["778", "778 (BC)"], ["403", "403 (Calgary)"], ["587", "587 (Alberta)"], ["780", "780 (Edmonton)"], ["204", "204 (Manitoba)"], ["306", "306 (Saskatchewan)"], ["902", "902 (NS/PEI)"], ["506", "506 (New Brunswick)"], ["709", "709 (Newfoundland)"]].map(function(x) { return h("option", { value: x[0] }, x[1]); }));
      var sb = h("button", { class: "btn pri", type: "submit" }, "Get my number");
      return h("form", { class: "card", onsubmit: function(e) { e.preventDefault(); post("/api/setup/sms", { area_code: area.value }, sb); } }, [
        h("div", { class: "t" }, "Your texting number"), h("div", { class: "sub" }, "A local number that belongs to your NRG Agent. Clients text it, you see the text on Today with a drafted reply, and you tap Send. Included in your plan; it takes about 10 seconds."),
        h("div", { class: "field" }, [h("label", {}, "Area code"), area]), h("div", { class: "row-btns" }, [sb]), note]);
    }
    if (kind === "website") {
      var wl = h("input", { placeholder: "My website", value: "My website" }), wb = h("button", { class: "btn pri", type: "submit" }, "Create my lead key"), out = h("div", {});
      return h("form", { class: "card", onsubmit: function(e) { e.preventDefault(); post("/api/setup/website", { label: wl.value.trim() }, wb, function(d) {
        out.innerHTML = ""; out.appendChild(h("div", { class: "sub", style: "margin-top:8px" }, "Your lead key (shown once; copy it now):")); out.appendChild(h("div", { class: "code" }, d.key));
        out.appendChild(h("div", { class: "sub", style: "margin-top:8px" }, "Send each new lead as a POST to " + d.endpoint + " with the header Authorization: Bearer <your key> and JSON fields name, email, phone, message, source."));
        out.appendChild(setupSteps(["WordPress: in WPForms / Gravity Forms / Contact Form 7, add a Webhooks add-on, set the URL above, method POST, format JSON, and the Authorization header.", "Squarespace, Wix, Zapier or Make: create a Webhook / HTTP action with the same URL, header and fields.", "Not sure? Email info@nrgtech.ca with your website platform and we wire it up for you."]));
        wb.textContent = "Rotate key"; }); } }, [
        h("div", { class: "t" }, "Website leads"), h("div", { class: "sub" }, "Every form lead from your website lands here within a minute, with a first reply drafted for you. After 9 pm it can send itself when you switch that on in Autopilot."),
        h("div", { class: "field" }, [h("label", {}, "Website name"), wl]), h("div", { class: "row-btns" }, [wb]), out, note]);
    }
    if (kind === "feed") {
      var board = h("select", {}, [["OREB (Ottawa Real Estate Board)", "OREB (Ottawa)"], ["PropTx / TRREB (Toronto)", "PropTx / TRREB (Toronto)"], ["Other Ontario board", "Other Ontario board"], ["Outside Ontario", "Outside Ontario"]].map(function(x) { return h("option", { value: x[0] }, x[1]); }));
      var notes = h("input", { placeholder: "Optional: brokerage, board member ID, or anything we should know" });
      var own = h("input", { type: "checkbox" }), ownBox = h("div", { style: "display:none" }), fkey = h("input", { autocomplete: "off", placeholder: "SimplyRETS key" }), fsec = h("input", { type: "password", autocomplete: "new-password", placeholder: "SimplyRETS secret" });
      own.onchange = function() { ownBox.style.display = own.checked ? "" : "none"; };
      ownBox.appendChild(h("div", { class: "field" }, [h("label", {}, "Key"), fkey])); ownBox.appendChild(h("div", { class: "field" }, [h("label", {}, "Secret"), fsec]));
      var fb2 = h("button", { class: "btn pri", type: "submit" }, "Request my feed");
      return h("form", { class: "card", onsubmit: function(e) { e.preventDefault(); post("/api/setup/feed", own.checked ? { key: fkey.value.trim(), secret: fsec.value.trim() } : { board: board.value, notes: notes.value.trim() }, fb2); } }, [
        h("div", { class: "t" }, "MLS® feed"), h("div", { class: "sub" }, "Listing search and alerts use your own board feed, licensed to you. We request it from your board's data provider on your behalf and set it up within one business day; your board may ask you to sign its data agreement."),
        h("div", { class: "field" }, [h("label", {}, "Your board"), board]), h("div", { class: "field" }, [h("label", {}, "Notes"), notes]),
        h("label", { style: "display:flex;gap:10px;align-items:center;margin-bottom:10px" }, [own, h("span", { class: "sub" }, "I already have SimplyRETS credentials")]), ownBox,
        h("div", { class: "row-btns" }, [fb2]), note]);
    }
    if (kind === "team") {
      var list = h("div", { class: "list" }), tn = h("input", { placeholder: "Name", autocomplete: "name" }), te = h("input", { type: "email", placeholder: "Email", autocomplete: "email" }), tb = h("button", { class: "btn pri", type: "submit" }, "Add teammate");
      var refresh = function() { api("/api/setup/team").then(function(d) { list.innerHTML = ""; (d.members || []).forEach(function(m) {
        list.appendChild(h("div", { class: "item" }, [h("span", { class: "status-dot" + (m.last_seen_at ? " on" : "") }), h("div", { class: "grow" }, [h("div", { class: "t" }, (m.name || m.email) + (m.me ? " (you)" : "")), h("div", { class: "sub" }, m.email + " · " + (m.role === "owner" ? "owner" : m.last_seen_at ? "active" : "invited, not signed in yet"))]),
          m.me || m.role === "owner" ? null : h("button", { class: "btn", onclick: function() { if (!window.confirm("Remove " + (m.name || m.email) + " from your team?")) return; api("/api/setup/team/remove", { user_id: m.id }).then(function(r) { note.textContent = r.text || r.error || ""; refresh(); loadSetup(); }); } }, "Remove")])); }); }); };
      refresh();
      var seats = state.setup && state.setup.seats ? state.setup.seats : null;
      return h("div", { class: "card" }, [h("div", { class: "t" }, "Your team"), h("div", { class: "sub" }, seats ? seats.used + " of " + seats.included + " included seats used (up to " + seats.max + " on this plan). Each teammate signs in with their own email and connects their own calendar; clients and connections are shared." : "Each teammate signs in with their own email."),
        list, h("form", { style: "margin-top:10px", onsubmit: function(e) { e.preventDefault(); post("/api/setup/team/invite", { name: tn.value.trim(), email: te.value.trim() }, tb, function() { tn.value = ""; te.value = ""; refresh(); }); } }, [h("div", { class: "field" }, [h("label", {}, "Name"), tn]), h("div", { class: "field" }, [h("label", {}, "Email"), te]), h("div", { class: "row-btns" }, [tb]), note])]);
    }
    return h("div", {});
  }
  function renderSetup(view) {
    var s = state.setup;
    if (!s) { view.appendChild(h("div", { class: "empty" }, "Loading…")); loadSetup(function() { render(); }); return; }
    view.appendChild(h("div", { class: "hello" }, s.complete ? "You're set up." : "Set up NRG Agent"));
    view.appendChild(h("p", { class: "summary" }, s.complete ? "Everything that matters is connected. Come back here any time to add more." : s.done + " of " + s.total + " done. Each step takes a minute; do them in any order."));
    view.appendChild(h("div", { class: "prog" }, h("i", { style: "width:" + Math.round(100 * s.done / Math.max(1, s.total)) + "%" })));
    var list = h("div", { class: "list" });
    s.items.forEach(function(it) {
      var open = state.setupOpen === (it.go || "").replace("setup:", "") && /^setup:/.test(it.go || "");
      var action = it.done ? h("span", { class: "due" }, "Done") : it.pending ? h("span", { class: "due" }, "Pending NRGTech")
        : it.go === "more" ? h("button", { class: "btn", onclick: function() { go("more"); } }, "Open")
        : it.go === "chat" ? h("button", { class: "btn", onclick: function() { go("chat"); setTimeout(function() { var ta = document.getElementById("chatInput"); if (ta) { ta.value = it.prompt || ""; ta.focus(); } }, 60); } }, "Open")
        : h("button", { class: "btn" + (open ? "" : " pri"), onclick: function() { state.setupOpen = open ? null : it.go.replace("setup:", ""); render(); } }, open ? "Close" : "Set up");
      list.appendChild(h("div", { class: "item", style: "flex-wrap:wrap" }, [h("span", { class: "status-dot" + (it.done ? " on" : it.pending ? " pending" : "") }), h("div", { class: "grow", style: "min-width:55%" }, [h("div", { class: "t" }, it.label + (it.optional && !it.done ? " (optional)" : "")), h("div", { class: "sub" }, it.why)]), action,
        open ? h("div", { style: "width:100%;margin-top:10px" }, setupForm(it.go.replace("setup:", ""), function() { state.setupOpen = null; loadSetup(function() { render(); }); })) : null]));
    });
    view.appendChild(list);
    view.appendChild(h("div", { class: "row-btns", style: "margin-top:16px" }, [h("button", { class: "btn pri", onclick: function() { go("chat"); } }, s.complete ? "Go to chat" : "Continue to chat"),
      s.hidden ? null : h("button", { class: "btn", onclick: function() { api("/api/setup/dismiss", { hidden: true }).then(function() { loadSetup(function() { go("chat"); }); }); } }, "Hide this checklist")]));
    view.appendChild(h("p", { class: "note", style: "margin-top:14px" }, "Stuck on any step? Reply to any NRG Agent email or write to info@nrgtech.ca and a person helps."));
  }

  /* ---------- chat ---------- */
  var SUGGESTIONS = ["What's due today?", "Add a client", "Draft a follow-up", "Land transfer tax on $800K in Toronto", "Mortgage on $750K with 10% down at 4.5%"];
  function renderChat(view) {
    var list = h("div", { class: "chat", id: "chatList" });
    view.appendChild(installBanner());
    view.appendChild(setupBanner());
    if (!state.messages.length) {
      var first = (state.user.name || "").split(" ")[0];
      list.appendChild(h("div", { class: "msg ai" }, "Hi" + (first ? " " + first : "") + ". I'm NRG Agent. Tell me about a client, a showing or anything you need to remember, and I'll keep track of it. I can also draft messages and work out land transfer tax or mortgage numbers."));
    }
    state.messages.forEach(function(m) { appendMessage(list, m); });
    var last = state.messages[state.messages.length - 1], prev = state.messages[state.messages.length - 2];
    if (!state.busy && last && last.role === "assistant" && !(prev && prev.text === BETTER_TEXT)) list.appendChild(h("button", { class: "better", onclick: function() { sendBetter(); } }, "Try a better answer"));
    if (state.busy) list.appendChild(h("div", { class: "typing", id: "typing" }, "Working on it…"));
    view.appendChild(list);
    var ta = h("textarea", { id: "chatInput", rows: "1", placeholder: "Message NRG Agent", "aria-label": "Message", enterkeyhint: "send" });
    ta.addEventListener("input", function() { ta.style.height = "auto"; ta.style.height = Math.min(140, ta.scrollHeight) + "px"; });
    ta.addEventListener("keydown", function(e) { if (e.key === "Enter" && !e.shiftKey && !("ontouchstart" in window)) { e.preventDefault(); send(ta.value); } });
    var chips = h("div", { class: "chips" }, SUGGESTIONS.map(function(s) { return h("button", { onclick: function() { send(s); } }, s); }));
    var comp = h("div", { class: "composer" }, [ta, h("button", { class: "send", "aria-label": "Send", html: ICONS.send, onclick: function() { send(ta.value); } })]);
    app.appendChild(h("div", { style: "flex:none;padding:0 max(12px, env(safe-area-inset-right, 0px)) 0 max(12px, env(safe-area-inset-left, 0px));background:var(--bg)" }, state.messages.length < 2 ? chips : null));
    app.appendChild(comp);
    setTimeout(function() { view.scrollTop = view.scrollHeight; }, 0);
  }
  var BETTER_TEXT = "Please give me a better, more complete answer to my previous message. Do not redo anything the app notes say you already did; improve the wording or add what was missing.";
  function appendMessage(list, m) {
    if (m.role === "user" && m.text === BETTER_TEXT) { list.appendChild(h("span", { class: "pill" }, "Asked for a better answer")); return; }
    if (m.text) list.appendChild(h("div", { class: "msg " + (m.role === "user" ? "me" : m.role === "error" ? "err" : "ai") }, m.text));
    if (m.cards && m.cards.length) list.appendChild(h("div", { class: "cards" }, m.cards.map(renderCard)));
  }
  function send(text, mailId, smsId, approvalId) {
    text = String(text || "").trim();
    if (!text || state.busy) return;
    state.messages.push({ role: "user", text: text });
    state.busy = true; render();
    api("/api/chat", approvalId ? { message: text, approval_id: approvalId } : smsId ? { message: text, sms_id: smsId } : mailId ? { message: text, mail_id: mailId } : { message: text }).then(function(d) {
      state.busy = false;
      if (d.ok) state.messages.push({ role: "assistant", text: d.reply, cards: d.cards || [] });
      else state.messages.push({ role: "error", text: d.error || "Something went wrong." });
      if (state.tab === "chat") render();
    });
  }
  function sendBetter() {
    if (state.busy) return;
    state.messages.push({ role: "user", text: BETTER_TEXT });
    state.busy = true; render();
    api("/api/chat", { better: true }).then(function(d) {
      state.busy = false;
      if (d.ok) state.messages.push({ role: "assistant", text: d.reply, cards: d.cards || [] });
      else state.messages.push({ role: "error", text: d.error || "Something went wrong." });
      if (state.tab === "chat") render();
    });
  }
  function loadHistory() {
    api("/api/chat/history").then(function(d) { state.messages = d.ok ? d.messages : []; render(); });
  }

  /* ---------- cards ---------- */
  function taskRow(t, onToggle) {
    var title;
    var done = t.status === "done";
    var hot = t.due_date && t.due_date <= localDate(0) && !done;
    return h("div", { class: "item" }, [
      h("button", { class: "check" + (done ? " done" : ""), "aria-label": done ? "Mark as not done" : "Mark as done", onclick: function(e) {
        var b = e.currentTarget; var next = done ? "open" : "done";
        api("/api/tasks/" + t.id, { status: next }).then(function(d) { if (d.ok) { t.status = next; done = next === "done"; b.className = "check" + (done ? " done" : ""); title.className = "t" + (done ? " done-t" : ""); if (onToggle) onToggle(); } });
      } }),
      h("div", { class: "grow" }, [title = h("div", { class: "t" + (done ? " done-t" : "") }, t.title), t.client ? h("div", { class: "sub" }, t.client) : null]),
      t.due_date ? h("span", { class: "due" + (hot ? " hot" : "") }, dueLabel(t)) : null
    ]);
  }
  function renderCard(c) {
    if (c.type === "task") return h("div", { class: "card" }, [h("span", { class: "k" }, c.task.status === "done" ? "To-do done" : "To-do added"), h("div", { class: "list", style: "border:0" }, taskRow(c.task))]);
    if (c.type === "tasks") return h("div", { class: "card" }, [h("span", { class: "k" }, c.title + " · " + c.tasks.length), c.tasks.length ? h("div", { class: "list", style: "border:0" }, c.tasks.map(function(t) { return taskRow(t); })) : h("div", { class: "sub" }, "Nothing here.")]);
    if (c.type === "client") {
      var cl = c.client;
      return h("button", { class: "card", style: "text-align:left", onclick: function() { state.tab = "clients"; state.clientId = cl.id; render(); } }, [
        h("span", { class: "k" }, "Client saved"), h("div", { class: "t" }, cl.name),
        h("div", {}, [cl.kind ? h("span", { class: "pill" }, cl.kind) : null, cl.stage ? h("span", { class: "pill" }, cl.stage) : null, cl.areas ? h("span", { class: "pill" }, cl.areas) : null, cl.budget ? h("span", { class: "pill" }, cl.budget) : null,
          h("span", { class: "pill " + (cl.consent === "express" ? "ok" : "warn") }, "CASL: " + (cl.consent || "unknown"))])
      ]);
    }
    if (c.type === "note") return h("div", { class: "card" }, [h("span", { class: "k" }, "Note saved" + (c.client ? " · " + c.client : "")), h("div", { class: "body" }, c.text)]);
    if (c.type === "draft") {
      var full = (c.subject ? "Subject: " + c.subject + "\n\n" : "") + c.body;
      var copyBtn = h("button", { class: "btn pri", onclick: function() {
        (navigator.clipboard ? navigator.clipboard.writeText(full) : Promise.reject()).then(function() { copyBtn.textContent = "Copied"; }).catch(function() { copyBtn.textContent = "Select the text to copy"; });
      } }, "Copy");
      var note = h("span", { class: "note" });
      var isText = c.channel === "text";
      var sendBtn = c.can_send ? h("button", { class: "btn pri", onclick: function() {
        if (!window.confirm(isText ? "Send this text" + (c.to ? " to " + c.to : "") + " from your NRG Agent number?" : "Send this email" + (c.to ? " to " + c.to : "") + " from your Outlook?")) return;
        sendBtn.disabled = true; note.textContent = "Sending…";
        (isText ? api("/api/sms/send", { to: c.to, body: c.body, reply_to: c.reply_to_sms || "" }) : api("/api/mail/send", { to: c.to, subject: c.subject, body: c.body, reply_to: c.reply_to || "", attach: c.attach || [] })).then(function(d) {
          if (d.ok) { sendBtn.textContent = "Sent"; note.textContent = "Sent to " + (d.to || c.to) + "."; c.sent = true; }
          else { sendBtn.disabled = false; note.textContent = d.error || "Couldn't send."; }
        });
      } }, c.sent ? "Sent" : "Send") : null;
      if (sendBtn && c.sent) sendBtn.disabled = true;
      if (c.can_send) copyBtn.className = "btn";
      return h("div", { class: "card" }, [h("span", { class: "k" }, "Draft " + (c.channel || "message") + (c.to ? " · to " + c.to : "") + (c.reply_to ? " · reply" : "")), c.subject ? h("div", { class: "t" }, c.subject) : null, h("div", { class: "body" }, c.body),
        c.attach && c.attach.length ? h("div", { class: "sub" }, "Attached: " + c.attach.map(function(a) { return a.name; }).join(", ")) : null,
        h("div", { class: "row-btns", style: "align-items:center" }, [sendBtn, copyBtn, note]), c.can_send ? null : h("div", { class: "sub" }, c.channel === "email" ? "Connect Outlook under More to send email from here." : c.channel === "text" ? "Texting from NRG Agent needs your number set up by NRGTech, and the client's mobile on file." : "Sending from NRG Agent comes with your messaging connections.")]);
    }
    if (c.type === "route") return h("div", { class: "card" }, [h("span", { class: "k" }, "Route · " + c.stops.length + " stops · " + c.total_minutes + " min · " + c.total_km + " km" + (c.reordered ? " · reordered" : "")),
      h("div", { class: "list", style: "border:0" }, c.stops.map(function(s, i) { var leg = i > 0 ? c.legs[i - 1] : null; return h("div", { class: "item" }, [h("span", { class: "due" }, leg ? "+" + leg.minutes + " min" : "start"), h("div", { class: "grow" }, [h("div", { class: "t" }, (i + 1) + ". " + s), leg ? h("div", { class: "sub" }, leg.km + " km from the previous stop") : null])]); })),
      h("div", { class: "row-btns" }, [h("a", { class: "btn pri", href: c.link, target: "_blank", rel: "noopener", style: "text-decoration:none" }, "Open in Google Maps")]), c.traffic ? h("div", { class: "sub" }, "Times include current traffic.") : null]);
    if (c.type === "files") return h("div", { class: "card" }, [h("span", { class: "k" }, "OneDrive · " + c.query + " · " + c.files.length), c.files.length ? h("div", { class: "list", style: "border:0" }, c.files.map(function(f) {
      var kids = [h("div", { class: "grow" }, [h("div", { class: "t" }, f.name), h("div", { class: "sub" }, [f.folder, f.size ? Math.round(f.size / 1024) + " KB" : null, f.modified].filter(Boolean).join(" · "))])];
      return f.url ? h("a", { class: "item", href: f.url, target: "_blank", rel: "noopener", style: "text-decoration:none;color:inherit" }, kids) : h("div", { class: "item" }, kids);
    })) : h("div", { class: "sub" }, "Nothing found with that name.")]);
    if (c.type === "texts") return h("div", { class: "card" }, [h("span", { class: "k" }, c.title + " · " + c.texts.length), c.texts.length ? h("div", { class: "list", style: "border:0" }, c.texts.map(function(t) { return textRow(t, null); })) : h("div", { class: "sub" }, "Nothing waiting.")]);
    if (c.type === "__never__") { return null;
    }
    if (c.type === "listings") {
      var rows = c.listings.map(function(l) {
        var facts = [l.beds != null ? l.beds + " bd" : null, l.baths != null ? l.baths + " ba" : null, l.sqft ? l.sqft.toLocaleString("en-CA") + " sqft" : null, l.type].filter(Boolean).join(" · ");
        var kids = [l.photo ? h("img", { src: l.photo, alt: "", loading: "lazy", style: "width:64px;height:48px;object-fit:cover;border-radius:8px;flex:none;background:var(--surface-2)" }) : null,
          h("div", { class: "grow" }, [h("div", { class: "t" }, (l.price ? "$" + l.price.toLocaleString("en-CA") + " · " : "") + (l.address || "")), h("div", { class: "sub" }, facts), h("div", { class: "sub", style: "font-family:var(--mono);font-size:12px" }, "MLS® " + (l.mls || "") + (l.area ? " · " + l.area : "") + (l.dom != null ? " · " + l.dom + " d" : ""))])];
        return l.url ? h("a", { class: "item", href: l.url, target: "_blank", rel: "noopener", style: "text-decoration:none;color:inherit" }, kids) : h("div", { class: "item" }, kids);
      });
      return h("div", { class: "card" }, [h("span", { class: "k" }, c.title + " · " + (c.total || c.listings.length) + (c.truncated ? "+" : "")), c.listings.length ? h("div", { class: "list", style: "border:0" }, rows) : h("div", { class: "sub" }, "Nothing matched."), c.site && c.listings.length ? h("div", { class: "sub" }, "Tap a home to open it on " + c.site + ".") : null]);
    }
    if (c.type === "mail") return h("div", { class: "card" }, [h("span", { class: "k" }, c.title + " · " + c.mail.length), c.mail.length ? h("div", { class: "list", style: "border:0" }, c.mail.map(function(m) { return mailRow(m, null); })) : h("div", { class: "sub" }, "Nothing waiting.")]);
    if (c.type === "events") return h("div", { class: "card" }, [h("span", { class: "k" }, "Calendar · " + c.date + " · " + c.events.length), c.events.length ? h("div", { class: "list", style: "border:0" }, c.events.map(eventRow)) : h("div", { class: "sub" }, "Nothing booked.")]);
    if (c.type === "calc") return h("div", { class: "card" }, [h("span", { class: "k" }, c.title), h("table", {}, c.rows.map(function(r) { return h("tr", {}, [h("td", {}, r[0]), h("td", { class: "n" }, money(r[1]))]); })), c.note ? h("div", { class: "sub" }, c.note) : null]);
    return h("div", { class: "card" }, JSON.stringify(c));
  }

  /* ---------- inbox + calendar rows (Outlook) ---------- */
  function eventRow(e) {
    return h("div", { class: "item" }, [h("span", { class: "due" + (e.all_day ? "" : " hot") }, e.all_day ? "all day" : e.start), h("div", { class: "grow" }, [h("div", { class: "t" }, e.subject), (e.end || e.location) ? h("div", { class: "sub" }, (e.end ? "until " + e.end : "") + (e.end && e.location ? " · " : "") + (e.location || "")) : null])]);
  }
  function textRow(t, onDone) {
    var btns = [h("button", { class: "btn pri", onclick: function() { state.tab = "chat"; render(); send("Reply to the text from " + t.client, null, t.id); } }, "Reply"),
      onDone ? h("button", { class: "btn", onclick: function() { api("/api/sms/" + encodeURIComponent(t.id) + "/status", { status: "done" }).then(function() { onDone(); }); } }, "Done") : null];
    return h("div", { class: "item", style: "flex-wrap:wrap" }, [h("div", { class: "grow", style: "min-width:60%" }, [h("div", { class: "t" }, t.client), h("div", { class: "sub", style: "white-space:pre-wrap" }, t.body), h("div", { class: "sub" }, String(t.at).slice(0, 16).replace("T", " "))]), h("div", { class: "row-btns", style: "width:100%;margin-top:6px" }, btns)]);
  }
  function mailRow(m, onDone) {
    var urg = m.urgency === "now" ? "Now" : m.urgency === "today" ? "Today" : m.urgency === "this week" ? "This week" : "";
    var btns = [
      h("button", { class: "btn pri", onclick: function() { state.tab = "chat"; render(); send("Reply to " + (m.from_name || m.from_email) + " about \"" + m.subject + "\"", m.id); } }, "Reply"),
      m.link ? h("a", { class: "btn", href: m.link, target: "_blank", rel: "noopener", style: "text-decoration:none" }, "Open") : null,
      onDone ? h("button", { class: "btn", onclick: function() { api("/api/mail/" + encodeURIComponent(m.id) + "/status", { status: "done" }).then(function() { onDone(); }); } }, "Done") : null
    ];
    return h("div", { class: "item", style: "flex-wrap:wrap" }, [h("div", { class: "grow", style: "min-width:60%" }, [h("div", { class: "t" }, (m.who || m.from_name || m.from_email) + (urg ? " · " + urg : "")), h("div", { class: "sub" }, m.what || m.subject), m.next_step ? h("div", { class: "sub", style: "color:var(--teal)" }, "Next: " + m.next_step) : null]),
      h("div", { class: "row-btns", style: "width:100%;margin-top:6px" }, btns)]);
  }

  /* ---------- today ---------- */
  function renderToday(view) {
    view.appendChild(h("div", { class: "empty" }, "Loading…"));
    api("/api/today").then(function(d) {
      view.innerHTML = "";
      if (!d.ok) { view.appendChild(h("div", { class: "msg err" }, d.error || "Couldn't load today.")); return; }
      view.appendChild(installBanner());
      view.appendChild(setupBanner());
      view.appendChild(h("div", { class: "hello" }, d.greeting));
      view.appendChild(h("p", { class: "summary" }, d.summary));
      var sec = function(title, items) {
        if (!items.length) return;
        view.appendChild(h("h2", { class: "sec" }, title));
        view.appendChild(h("div", { class: "list" }, items.map(function(t) { return taskRow(t); })));
      };
      if (d.calendar) {
        view.appendChild(h("h2", { class: "sec" }, "Calendar"));
        view.appendChild(d.events.length ? h("div", { class: "list" }, d.events.map(eventRow)) : h("div", { class: "empty" }, d.calendar_error ? "Couldn't read your calendar: " + d.calendar_error : "Nothing booked today."));
      }
      sec("Overdue", d.overdue); sec("Today", d.today); sec("Next 7 days", d.upcoming); sec("No date", d.undated);
      if (d.approvals && d.approvals.length) {
        view.appendChild(h("h2", { class: "sec" }, "Waiting for you"));
        view.appendChild(h("div", { class: "list" }, d.approvals.map(function(a) {
          var note = h("span", { class: "note" });
          var sendBtn = h("button", { class: "btn pri", onclick: function() {
            if (!window.confirm("Send this " + (a.kind === "email" ? "email" : "text") + " to " + (a.client || a.to) + "?")) return;
            sendBtn.disabled = true; note.textContent = "Sending…";
            api("/api/approvals/" + a.id + "/send", {}).then(function(r) { if (r.ok) render(); else { sendBtn.disabled = false; note.textContent = r.error || "Couldn't send."; } });
          } }, "Send");
          return h("div", { class: "item", style: "flex-wrap:wrap" }, [h("div", { class: "grow", style: "min-width:60%" }, [h("div", { class: "t" }, (a.kind === "email" ? "Email to " : "Text to ") + (a.client || a.to)), h("div", { class: "sub" }, a.context || ""), a.subject ? h("div", { class: "sub", style: "font-weight:600;margin-top:4px" }, a.subject) : null, h("div", { class: "sub", style: "white-space:pre-wrap;color:var(--ink-2);margin-top:4px" }, a.body)]),
            h("div", { class: "row-btns", style: "width:100%;margin-top:6px;align-items:center" }, [sendBtn,
              h("button", { class: "btn", onclick: function() { api("/api/approvals/" + a.id + "/dismiss", {}).then(function() { state.tab = "chat"; render(); send("Rework the reply to " + (a.client || a.to), null, null, a.id); }); } }, "Edit in chat"),
              h("button", { class: "btn", onclick: function() { if (!window.confirm("Dismiss this draft? The to-do stays.")) return; api("/api/approvals/" + a.id + "/dismiss", {}).then(function() { render(); }); } }, "Dismiss"), note])]);
        })));
      }
      if (d.sms) {
        view.appendChild(h("h2", { class: "sec" }, "Texts"));
        view.appendChild(d.texts.length ? h("div", { class: "list" }, d.texts.map(function(t) { return textRow(t, function() { render(); }); })) : h("div", { class: "empty" }, "No new texts."));
      }
      if (d.outlook) {
        var sync = h("button", { class: "btn", style: "font-size:13px;padding:5px 11px", onclick: function() { sync.disabled = true; sync.textContent = "Checking…"; api("/api/mail/sync", {}).then(function() { render(); }); } }, "Check mail");
        view.appendChild(h("h2", { class: "sec", style: "display:flex;justify-content:space-between;align-items:center" }, ["Inbox", sync]));
        view.appendChild(d.inbox.length ? h("div", { class: "list" }, d.inbox.map(function(m) { return mailRow(m, function() { render(); }); })) : h("div", { class: "empty" }, "Nothing new needs you."));
      }
      if (d.followups.length) {
        view.appendChild(h("h2", { class: "sec" }, "Follow up"));
        view.appendChild(h("div", { class: "list" }, d.followups.map(function(c) {
          return h("button", { class: "item", onclick: function() { state.tab = "clients"; state.clientId = c.id; render(); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, c.name), h("div", { class: "sub" }, (c.kind || "") + " · no contact since " + String(c.last_contact_at || c.created_at).slice(0, 10))])]);
        })));
      }
      if (!d.overdue.length && !d.today.length && !d.upcoming.length && !d.undated.length) {
        view.appendChild(h("div", { class: "card", style: "margin-top:16px" }, [h("span", { class: "k" }, "Try saying"), h("div", { class: "body" }, "Remind me to call the Hendersons Friday at 10.\nMet Priya Shah at the open house, buyer in Orleans, 600–700K, pre-approved.\nFinancing condition on 18 Elm is due Thursday 5 pm.")]));
      }
    });
  }

  /* ---------- clients ---------- */
  function renderClients(view) {
    if (state.clientId) { renderClientDetail(view, state.clientId); return; }
    var q = h("input", { class: "search", type: "search", placeholder: "Search clients", "aria-label": "Search clients" });
    var list = h("div", { style: "margin-top:12px" });
    var load = function() {
      api("/api/clients" + (q.value ? "?q=" + encodeURIComponent(q.value) : "")).then(function(d) {
        list.innerHTML = "";
        var rows = d.ok ? d.clients : [];
        if (!rows.length) { list.appendChild(h("div", { class: "empty" }, q.value ? "No matches." : "No clients yet. Tell NRG Agent about someone in Chat and they'll appear here.")); return; }
        list.appendChild(h("div", { class: "list" }, rows.map(function(c) {
          return h("button", { class: "item", onclick: function() { state.clientId = c.id; render(); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, c.name), h("div", { class: "sub" }, [c.kind, c.stage, c.areas].filter(Boolean).join(" · "))]), c.source === "fub" ? h("span", { class: "due" }, "FUB") : null]);
        })));
      });
    };
    var timer; q.addEventListener("input", function() { clearTimeout(timer); timer = setTimeout(load, 250); });
    view.appendChild(q); view.appendChild(list); load();
  }
  function renderClientDetail(view, id) {
    view.appendChild(h("button", { class: "back", onclick: function() { state.clientId = null; render(); } }, "‹ All clients"));
    var box = h("div", {}, h("div", { class: "empty" }, "Loading…"));
    view.appendChild(box);
    api("/api/clients/" + id).then(function(d) {
      box.innerHTML = "";
      if (!d.ok) { box.appendChild(h("div", { class: "msg err" }, d.error || "Not found.")); return; }
      var c = d.client;
      box.appendChild(h("div", { class: "hello" }, c.name));
      box.appendChild(h("div", {}, [c.kind ? h("span", { class: "pill" }, c.kind) : null, c.stage ? h("span", { class: "pill" }, c.stage) : null, c.areas ? h("span", { class: "pill" }, c.areas) : null, c.budget ? h("span", { class: "pill" }, c.budget) : null,
        h("span", { class: "pill " + (c.consent_type === "express" ? "ok" : "warn") }, "CASL: " + (c.consent_type || "unknown"))]));
      var contact = [c.email, c.phone].filter(Boolean).join(" · ");
      if (contact) box.appendChild(h("p", { class: "summary", style: "margin-top:8px" }, contact));
      if (c.details) { box.appendChild(h("h2", { class: "sec" }, "What NRG Agent knows")); box.appendChild(h("div", { class: "card" }, h("div", { class: "body" }, c.details))); }
      if (d.fub) {
        var f = d.fub, facts = [["Stage in FUB", f.stage], ["Source", f.source], ["Assigned to", f.assigned_to], ["Price", f.price ? "$" + Number(f.price).toLocaleString("en-CA") : null], ["Address", f.address], ["Tags", (f.tags || []).join(", ") || null], ["Last activity", f.last_activity ? String(f.last_activity).slice(0, 10) : null]];
        Object.keys(f.custom || {}).forEach(function(k) { facts.push([k.replace(/([a-z])([A-Z])/g, "$1 $2"), f.custom[k]]); });
        box.appendChild(h("h2", { class: "sec" }, "From Follow Up Boss"));
        box.appendChild(h("div", { class: "card" }, [h("table", {}, facts.filter(function(r) { return r[1]; }).map(function(r) { return h("tr", {}, [h("td", {}, r[0]), h("td", { style: "text-align:right" }, String(r[1]))]); })),
          h("div", { class: "sub" }, "Imported read-only; Follow Up Boss stays the record. Changes you make here stay in NRG Agent."),
          f.link ? h("a", { class: "btn", href: f.link, target: "_blank", rel: "noopener", style: "text-decoration:none;align-self:flex-start" }, "Open in Follow Up Boss") : null]));
      }
      if (c.consent_note) { box.appendChild(h("h2", { class: "sec" }, "Consent record")); box.appendChild(h("div", { class: "card" }, h("div", { class: "body" }, c.consent_note + (c.consent_at ? " (" + String(c.consent_at).slice(0, 10) + ")" : "")))); }
      box.appendChild(h("h2", { class: "sec" }, "To-dos"));
      box.appendChild(d.tasks.length ? h("div", { class: "list" }, d.tasks.map(function(t) { return taskRow(t); })) : h("div", { class: "empty" }, "None."));
      box.appendChild(h("h2", { class: "sec" }, "Notes"));
      box.appendChild(d.notes.length ? h("div", { class: "list" }, d.notes.map(function(n) { return h("div", { class: "item" }, h("div", { class: "grow" }, [h("div", { class: "body", style: "white-space:pre-wrap" }, n.text), h("div", { class: "sub" }, String(n.created_at).slice(0, 10))])); })) : h("div", { class: "empty" }, "None yet."));
      box.appendChild(h("button", { class: "btn block", style: "margin-top:16px", onclick: function() { state.tab = "chat"; render(); var ta = document.getElementById("chatInput"); if (ta) { ta.value = "About " + c.name + ": "; ta.focus(); } } }, "Ask NRG Agent about " + c.name.split(" ")[0]));
    });
  }

  /* ---------- more ---------- */
  /* Connections the server models come from /api/connections (with live status); these are the ones still on the roadmap. */
  var LATER_CONNECTIONS = [["Gmail", "launch"], ["Canva", "launch"], ["Instagram and Facebook", "launch"], ["Slack", "launch"], ["Todoist, Notion, To Do", "launch"]];
  function stageText(stage) { return stage === "next" ? "Coming next" : stage === "beta" ? "In the beta" : "By launch"; }
  var CONNECTABLE = { microsoft: "/api/connect/microsoft", google: "/api/connect/google" };
  var SETUP_KINDS = { fub: "fub", mailchimp: "mailchimp", twilio: "sms", website: "website", simplyrets: "feed" };
  function connectionRow(c) {
    var on = c.status === "connected", err = c.status === "error";
    var right = on && c.kind === "fub" ? h("button", { class: "btn", onclick: function(ev) { var b = ev.currentTarget; b.disabled = true; b.textContent = "Syncing…"; api("/api/fub/sync", {}).then(function(d) { b.textContent = d.ok ? "Synced" : "Try again"; setTimeout(function() { render(); }, 900); }); } }, "Sync now")
      : on && c.managed && !state.connOwner ? h("span", { class: "due" }, "Connected")
      : on ? h("button", { class: "btn", onclick: function() { if (!window.confirm("Disconnect " + c.label + "?")) return; api("/api/connections/" + c.kind + "/disconnect", {}).then(function() { loadSetup(); render(); }); } }, "Disconnect")
      : CONNECTABLE[c.kind] ? h("button", { class: "btn pri", onclick: function() { window.location.href = CONNECTABLE[c.kind]; } }, err ? "Reconnect" : "Connect")
      : c.requested ? h("span", { class: "due" }, "Pending NRGTech")
      : SETUP_KINDS[c.kind] && state.connOwner ? h("button", { class: "btn pri", onclick: function() { openSetup(SETUP_KINDS[c.kind]); } }, "Set up")
      : SETUP_KINDS[c.kind] ? h("span", { class: "due" }, "Ask your account owner")
      : h("span", { class: "due" }, err ? "Needs attention" : stageText(c.stage));
    if (on && c.kind === "microsoft" && /reconnect to add OneDrive/.test(c.account || "")) right = h("button", { class: "btn pri", onclick: function() { window.location.href = CONNECTABLE.microsoft; } }, "Reconnect");
    var sub = on ? (c.account ? "Connected as " + c.account : "Connected") + (c.last_sync_at ? " · synced " + String(c.last_sync_at).slice(0, 10) : "") : err ? (c.error || "Reconnect to continue.") : c.requested ? "Requested " + String(c.requested.at).slice(0, 10) + " (" + c.requested.board + "); NRGTech is setting it up" : c.status === "disconnected" ? "Disconnected" : null;
    return h("div", { class: "item" }, [h("span", { class: "status-dot" + (on ? " on" : "") }), h("div", { class: "grow" }, [h("div", { class: "t" }, c.label), sub ? h("div", { class: "sub" }, sub) : null]), right]);
  }
  /* ---------- notifications (Web Push) ---------- */
  function b64uToBytes(s) { s = (s + "===".slice((s.length + 3) % 4)).replace(/-/g, "+").replace(/_/g, "/"); var raw = atob(s), out = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i); return out; }
  function pushSupported() { return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; }
  function notificationsCard() {
    var card = h("div", { class: "card" }, h("div", { class: "sub" }, "Checking…"));
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    function show(kids) { card.innerHTML = ""; kids.forEach(function(k) { if (k) card.appendChild(k); }); }
    if (!pushSupported()) { show([h("div", { class: "body" }, ios && !isStandalone() ? "Add NRG Agent to your home screen first (Share, then Add to Home Screen), then turn notifications on from the installed app." : "This browser doesn't support notifications. Try Safari on iPhone or Chrome on Android.")]); return card; }
    api("/api/push/key").then(function(d) {
      if (!d.ok || !d.key) { show([h("div", { class: "body" }, "Notifications aren't switched on for the app yet.")]); return; }
      navigator.serviceWorker.ready.then(function(reg) { return reg.pushManager.getSubscription().then(function(sub) { return { reg: reg, sub: sub }; }); }).then(function(r) {
        var note = h("span", { class: "note" });
        if (r.sub) {
          show([h("div", { class: "body" }, "On for this device" + (d.devices > 1 ? " and " + (d.devices - 1) + " other" + (d.devices > 2 ? "s" : "") : "") + ". You'll get the morning brief and reminders for timed to-dos."),
            h("div", { class: "row-btns", style: "align-items:center" }, [
              h("button", { class: "btn pri", onclick: function() { note.textContent = "Sending…"; api("/api/push/test", {}).then(function(x) { note.textContent = x.ok ? "Sent. Check your notifications." : (x.error || "Couldn't send."); }); } }, "Send a test"),
              h("button", { class: "btn", onclick: function() { r.sub.unsubscribe().then(function() { return api("/api/push/unsubscribe", { endpoint: r.sub.endpoint }); }).then(function() { render(); }); } }, "Turn off"), note])]);
        } else {
          show([h("div", { class: "body" }, "Get your morning brief and reminders for timed to-dos as notifications on this " + (ios ? "iPhone" : "device") + "."),
            h("div", { class: "row-btns", style: "align-items:center" }, [h("button", { class: "btn pri", onclick: function() {
              note.textContent = "";
              Notification.requestPermission().then(function(perm) {
                if (perm !== "granted") { note.textContent = "Notifications were not allowed. You can change that in your phone's settings."; return; }
                return r.reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(d.key) }).then(function(sub) { return api("/api/push/subscribe", sub.toJSON()); }).then(function(x) { if (x.ok) render(); else note.textContent = x.error || "Couldn't save the subscription."; });
              }).catch(function() { note.textContent = "Couldn't turn notifications on. Try again from the installed app."; });
            } }, "Turn on notifications"), note])]);
        }
      });
    });
    return card;
  }
  function briefCard() {
    var u = state.user, cur = (u.settings && u.settings.brief_time) || "07:30";
    var opts = [["off", "Off"], ["06:00", "6:00 am"], ["06:30", "6:30 am"], ["07:00", "7:00 am"], ["07:30", "7:30 am"], ["08:00", "8:00 am"], ["08:30", "8:30 am"], ["09:00", "9:00 am"]];
    var sel = h("select", { id: "briefTime", style: "font:inherit;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:inherit" }, opts.map(function(o) { var e = h("option", { value: o[0] }, o[1]); if (o[0] === cur) e.selected = true; return e; }));
    var note = h("span", { class: "note" });
    sel.onchange = function() { api("/api/settings", { brief_time: sel.value }).then(function(d) { if (d.ok) { u.settings = d.settings; note.textContent = "Saved"; } }); };
    var wrap = h("input", { type: "checkbox", id: "wrapOn" }); wrap.checked = !(u.settings && u.settings.evening_wrap === false);
    wrap.onchange = function() { api("/api/settings", { evening_wrap: wrap.checked }).then(function(d) { if (d.ok) { u.settings = d.settings; note.textContent = "Saved"; } }); };
    return h("div", { class: "card" }, [h("div", { class: "body" }, "Every morning NRG Agent writes a short brief of what's overdue, due today and who's waiting on a follow-up. It appears in the chat and as a notification."),
      h("div", { class: "row-btns", style: "align-items:center" }, [h("label", { for: "briefTime" }, "Send it at"), sel, note]),
      h("label", { for: "wrapOn", style: "display:flex;gap:10px;align-items:center;margin-top:4px" }, [wrap, h("span", {}, "Evening wrap at 9 pm: what got done, what's still open, tomorrow's first appointment")])]);
  }
  function renderMore(view) {
    var u = state.user;
    view.appendChild(installBanner(true));
    if (state.notice) { var n = state.notice; state.notice = null; view.appendChild(h("div", { class: "msg " + (n.ok ? "ai" : "err"), style: "max-width:none;margin-bottom:12px" }, n.text)); }
    view.appendChild(h("h2", { class: "sec", style: "margin-top:4px" }, "Your profile"));
    var name = h("input", { id: "pName", value: u.name || "", autocomplete: "name" });
    var brk = h("input", { id: "pBrk", value: u.brokerage || "", autocomplete: "organization" });
    var saved = h("span", { class: "note" });
    view.appendChild(h("div", { class: "card" }, [
      h("div", { class: "field" }, [h("label", { for: "pName" }, "Name"), name]),
      h("div", { class: "field" }, [h("label", { for: "pBrk" }, "Brokerage"), brk]),
      h("div", { class: "row-btns", style: "align-items:center" }, [h("button", { class: "btn pri", onclick: function() { api("/api/profile", { name: name.value, brokerage: brk.value }).then(function(d) { if (d.ok) { u.name = name.value; u.brokerage = brk.value; saved.textContent = "Saved"; } }); } }, "Save"), saved]),
      h("div", { class: "sub" }, u.email + (u.tenant && u.tenant.name !== u.email ? " · " + u.tenant.name + (u.tenant.role === "owner" ? " (owner)" : "") : ""))
    ]));
    view.appendChild(h("h2", { class: "sec" }, "Your plan"));
    view.appendChild(planCard());
    view.appendChild(h("button", { class: "item", onclick: function() { openSetup(null); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, "Set-up checklist"), h("div", { class: "sub" }, state.setup ? state.setup.done + " of " + state.setup.total + " done" : "Connections, texting number, MLS® feed, team")]), h("span", { class: "due" }, "Open")]));
    view.appendChild(h("h2", { class: "sec" }, "Notifications"));
    view.appendChild(notificationsCard());
    view.appendChild(h("h2", { class: "sec" }, "Morning brief"));
    view.appendChild(briefCard());
    view.appendChild(h("h2", { class: "sec" }, "Connections"));
    var connList = h("div", { class: "list" }, LATER_CONNECTIONS.map(function(c) {
      return h("div", { class: "item" }, [h("span", { class: "status-dot" }), h("div", { class: "grow" }, h("div", { class: "t" }, c[0])), h("span", { class: "due" }, stageText(c[1]))]);
    }));
    view.appendChild(connList);
    api("/api/connections").then(function(d) {
      if (!d.ok || !connList.isConnected) return;
      state.connOwner = !!d.owner;
      d.connections.slice().reverse().forEach(function(c) { connList.insertBefore(connectionRow(c), connList.firstChild); });
    });
    if (state.setup && state.setup.owner && state.setup.seats && state.setup.seats.max > 1) { view.appendChild(h("h2", { class: "sec" }, "Team")); view.appendChild(setupForm("team")); }
    view.appendChild(h("h2", { class: "sec" }, "Autopilot"));
    var ap = h("input", { type: "checkbox", id: "apAfter" }); ap.checked = !!(u.settings && u.settings.autopilot_after_hours);
    var apNote = h("span", { class: "note" });
    ap.onchange = function() { api("/api/settings", { autopilot_after_hours: ap.checked }).then(function(d) { if (d.ok) { u.settings = d.settings; apNote.textContent = ap.checked ? "On: between 9 pm and 8 am the first reply to a new web lead goes out by itself." : "Off: every reply waits for your tap."; } }); };
    view.appendChild(h("div", { class: "card" }, [
      h("div", { class: "body" }, "Does on its own: to-dos, notes, client records and drafts.\nAsks first: anything a client would see.\nAlways asks: posts, ads and bulk messages.\nNever: signing, offers or money."),
      h("label", { for: "apAfter", style: "display:flex;gap:10px;align-items:center;margin-top:6px" }, [ap, h("span", {}, "Send the first reply to a new web lead by itself after 9 pm")]),
      h("div", { class: "sub" }, "The only automatic client message. It goes out only to leads who wrote in through your site, never to anyone whose consent is none, and it is logged."), apNote
    ]));
    view.appendChild(h("h2", { class: "sec" }, "Help"));
    var helpTa = h("textarea", { rows: "3", placeholder: "What happened, or what do you need? A person answers by email.", style: "width:100%;font:inherit;border:1px solid var(--line);background:var(--surface);border-radius:12px;padding:10px 12px;resize:vertical" });
    var helpNote = h("div", { class: "note", role: "status" }), helpBtn = h("button", { class: "btn pri" }, "Send to NRGTech");
    helpBtn.onclick = function() { helpBtn.disabled = true; helpNote.textContent = "Sending…"; api("/api/support", { message: helpTa.value.trim() }).then(function(d) { helpBtn.disabled = false; helpNote.textContent = d.text || d.error || ""; if (d.ok) helpTa.value = ""; }); };
    view.appendChild(h("div", { class: "card" }, [helpTa, h("div", { class: "row-btns", style: "align-items:center" }, [helpBtn, helpNote]), h("div", { class: "sub" }, "Or email info@nrgtech.ca. Replies come to " + u.email + ".")]));
    view.appendChild(h("h2", { class: "sec" }, "Your data"));
    var delNote = h("div", { class: "note", role: "status" });
    view.appendChild(h("div", { class: "card" }, [
      h("div", { class: "sub" }, "Everything you add belongs to you. Export it as a file any time, or delete the account and all of it" + (u.tenant && u.tenant.role === "owner" ? ", including your connections, texting number and any teammates" : "") + ". A deleted account cancels its subscription at the end of the paid period."),
      h("div", { class: "row-btns", style: "margin-top:6px" }, [
        h("a", { class: "btn", href: "/api/account/export", download: "" }, "Export my data"),
        h("button", { class: "btn", style: "color:var(--red)", onclick: function() {
          var typed = window.prompt("This deletes your NRG Agent account and all its data" + (u.tenant && u.tenant.role === "owner" ? ", including teammates," : "") + " and cannot be undone. Type your email address to confirm:");
          if (typed === null) return;
          delNote.textContent = "Deleting…";
          api("/api/account/delete", { confirm: typed.trim() }).then(function(d) { if (d.ok) { state.user = null; state.access = null; state.setup = null; state.messages = []; render(); window.alert("Your account has been deleted. Thank you for trying NRG Agent."); } else delNote.textContent = d.error || "Couldn't delete."; });
        } }, "Delete my account")]), delNote]));
    view.appendChild(h("button", { class: "btn block", style: "margin-top:20px", onclick: function() { api("/api/auth/logout", {}).then(function() { state.user = null; state.messages = []; render(); }); } }, "Sign out"));
    view.appendChild(h("p", { class: "note", style: "margin-top:14px;text-align:center" }, "NRG Agent · by NRGTech"));
  }

  /* ---------- install ---------- */
  function installBanner(always) {
    if (isStandalone()) return h("span", {});
    var dismissed = false; try { dismissed = window.localStorage.getItem("agInstallDismissed") === "1"; } catch (e) { dismissed = false; }
    if (dismissed && !always) return h("span", {});
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    var text = state.installEvt ? "Install NRG Agent on your home screen for full-screen use and notifications." : ios ? "Add NRG Agent to your home screen: tap Share, then Add to Home Screen." : "Add NRG Agent to your home screen from your browser's menu.";
    var box = h("div", { class: "install" }, [h("span", {}, text),
      state.installEvt ? h("button", { class: "btn pri", onclick: function() { state.installEvt.prompt(); state.installEvt = null; } }, "Install") : null,
      always ? null : h("button", { class: "btn", "aria-label": "Dismiss", onclick: function() { try { window.localStorage.setItem("agInstallDismissed", "1"); } catch (e) { /* ignore */ } box.remove(); } }, "×")]);
    return box;
  }
  window.addEventListener("beforeinstallprompt", function(e) { e.preventDefault(); state.installEvt = e; });

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(function() { /* app works without it */ });
  api("/api/me").then(function(d) { if (d.ok) { state.user = d.user; state.access = d.access || null; if (d.access && d.access.allowed === false) render(); else { loadSetup(function() { if (state.tab !== "setup") render(); }); loadHistory(); } } else render(); });
}
