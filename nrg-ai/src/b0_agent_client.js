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
.pill.bad { background: var(--red-soft); color: var(--red); }
.card table.facts tr:last-child td { font-weight: 400; }
.row-btns.tap .btn { min-height: 44px; }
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
.brand img.tmark { width: 24px; height: 24px; object-fit: contain; border-radius: 6px; }
.tile { background: #ffffff; border: 1px solid var(--line); border-radius: 12px; min-height: 96px; display: flex; align-items: center; justify-content: center; padding: 10px; }
.tile img { max-width: 100%; max-height: 110px; object-fit: contain; }
.chip { border: 1px solid var(--line); background: var(--surface); border-radius: 999px; padding: 7px 12px; font-size: 13.5px; color: var(--ink-2); flex: none; }
.chip.on { border-color: var(--teal); color: var(--teal); background: var(--teal-soft); }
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
/* 2026-11-24 (UX spec 2026-11-23): document viewer, bottom sheet, toast, update bar, pull to refresh, inbox select + swipe */
.row-btns .btn { min-height: 44px; }
.btn.ico { width: 44px; padding: 0; display: inline-flex; align-items: center; justify-content: center; margin-left: auto; }
.btn.ico svg { width: 19px; height: 19px; }
.linkbtn { background: none; border: 0; color: var(--teal); font-weight: 650; font-size: 13.5px; min-height: 44px; padding: 0 6px; font-family: var(--font); letter-spacing: 0; text-transform: none; }
.updated { display: flex; align-items: center; gap: 6px; font-size: 13.5px; color: var(--muted); margin: 2px 0 4px; }
/* P1 Today v2 */
/* P2 Team Today */
/* P4 goals + GCI */
/* P5 office */
.teamcard { display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; padding: 10px 13px; border-bottom: 1px solid var(--line); width: 100%; background: none; border-left: 0; border-right: 0; border-top: 0; text-align: left; }
.teamcard:last-child { border-bottom: 0; }
.teamcard .t { font-weight: 600; }
.teamcard .n { font-size: 12.5px; color: var(--muted); grid-column: 1 / -1; }
.audit .item .t { font-weight: 500; font-size: 13.5px; }
.ndot.green { background: var(--teal); opacity: 1; }
.tiles .tile.wide { grid-column: 1 / -1; }
.amt-toggle { font-size: 12.5px; color: var(--teal); font-weight: 600; background: none; border: 0; padding: 0; min-height: 0; font-family: var(--font); }
.nums.six { grid-template-columns: repeat(6, 1fr); }
input.money { font: inherit; border: 1px solid var(--line); background: var(--surface); border-radius: 10px; padding: 8px 10px; color: inherit; width: 140px; max-width: 100%; }
.seg { display: inline-flex; background: var(--surface-2); border-radius: 999px; padding: 3px; }
.segb { border: 0; background: none; border-radius: 999px; padding: 6px 13px; font-size: 13.5px; font-weight: 650; color: var(--muted); min-height: 36px; }
.segb.on { background: var(--surface); color: var(--ink); box-shadow: 0 1px 2px rgba(0,0,0,.10); }
.row2 { display: flex; flex-wrap: wrap; gap: 8px 10px; align-items: center; justify-content: space-between; margin: 4px 0 6px; }
.agent { padding: 10px 13px; border-bottom: 1px solid var(--line); }
.agent:last-child { border-bottom: 0; }
.agent .name { display: flex; justify-content: space-between; gap: 4px 8px; font-weight: 600; flex-wrap: wrap; }
.agent .name span { font-size: 12.5px; color: var(--muted); font-weight: 500; white-space: nowrap; }
.nums { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; margin-top: 6px; }
.nums div { font-size: 10.5px; color: var(--muted); line-height: 1.2; min-width: 0; }
.nums b { display: block; font-size: 14.5px; color: var(--ink); font-variant-numeric: tabular-nums; }
.nums b.bad { color: var(--red); } .nums b.ok { color: var(--teal); }
.perf-table { display: none; overflow-x: auto; }
.tbl { width: 100%; border-collapse: collapse; font-size: 13.5px; font-variant-numeric: tabular-nums; }
.tbl th { text-align: left; font-size: 11px; color: var(--muted); font-weight: 600; letter-spacing: .03em; padding: 8px 10px; border-bottom: 1px solid var(--line); white-space: nowrap; }
.tbl td { padding: 9px 10px; border-top: 1px solid var(--line); }
.tbl td.bad { color: var(--red); font-weight: 600; } .tbl td.ok { color: var(--teal); }
.tbl tr.total td { font-weight: 700; background: var(--surface-2); }
.who { font-size: 12px; color: var(--teal); font-weight: 600; }
textarea#teamFacts { font: inherit; border: 1px solid var(--line); background: var(--surface); border-radius: 12px; padding: 10px 12px; color: inherit; resize: vertical; }
@media (min-width: 1000px) { .perf-cards { display: none; } .perf-table { display: block; } }
.tab { position: relative; }
.tiles { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 6px 0 2px; }
.tile { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 10px 12px; text-align: left; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; font-family: var(--font); color: var(--ink); }
.tile > * { min-width: 0; max-width: 100%; text-align: left; }
.tile .k { font-size: 12px; color: var(--muted); font-weight: 600; }
.tile .v { font-size: 24px; font-weight: 700; letter-spacing: -.3px; font-variant-numeric: tabular-nums; line-height: 1.1; }
.tile .s { font-size: 12.5px; color: var(--ink-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ndot { width: 9px; height: 9px; border-radius: 50%; flex: none; background: var(--muted); opacity: .55; }
.ndot.red { background: var(--red); opacity: 1; } .ndot.amber { background: var(--amber); opacity: 1; } .ndot.green { background: var(--teal); opacity: 1; }
.word { font-size: 11.5px; font-weight: 700; letter-spacing: .3px; text-transform: uppercase; color: var(--muted); white-space: nowrap; }
.word.red { color: var(--red); } .word.amber { color: var(--amber); } .word.green { color: var(--teal); }
.item .btn.sm { padding: 6px 11px; font-size: 13px; min-height: 36px; }
.strip { display: flex; gap: 6px; overflow-x: auto; padding: 2px 0 4px; scrollbar-width: none; }
.strip::-webkit-scrollbar { display: none; }
.stage { flex: none; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 7px 11px; font-size: 12.5px; color: var(--muted); text-align: left; font-family: var(--font); }
.stage b { display: block; font-size: 17px; color: var(--ink); font-variant-numeric: tabular-nums; }
.tsec { min-width: 0; }
.sechead { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.sechead .linkbtn { min-height: 0; padding: 0; }
@media (min-width: 1000px) {
  #app[data-tab="today"] { max-width: 1120px; }
  .today.wide { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr); column-gap: 22px; align-items: start; }
  #app[data-tab="today"] .tiles { grid-template-columns: repeat(4, 1fr); }
}
.hintbox { background: var(--indigo-soft); border-radius: 12px; padding: 10px 12px; font-size: 14px; margin-bottom: 10px; }
.btn.danger { border-color: var(--red); color: var(--red); }
.card table.market td { vertical-align: top; padding: 6px 0; }
.card table.market td.n { font-size: 16px; font-weight: 700; white-space: nowrap; padding-left: 10px; }
.arch-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 18px; }
.arch-actions .btn { min-height: 44px; }
.viewer { position: fixed; inset: 0; z-index: 50; display: flex; flex-direction: column; background: var(--surface-2); }
.vbar { flex: none; display: grid; grid-template-columns: 44px 1fr 44px; align-items: center; gap: 8px; padding: calc(env(safe-area-inset-top, 0px) + 6px) 8px 6px; background: var(--surface); border-bottom: 1px solid var(--line); }
.vbtn { width: 44px; height: 44px; border: 0; background: none; border-radius: 12px; display: flex; align-items: center; justify-content: center; color: var(--teal); padding: 0; }
.vbtn svg { width: 24px; height: 24px; }
.vtitle { min-width: 0; text-align: center; }
.vtitle .t { font-weight: 650; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.vtitle .s { font-family: var(--mono); font-size: 11px; letter-spacing: 1px; text-transform: uppercase; color: var(--muted); }
.vbody { flex: 1; min-height: 0; overflow: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; touch-action: pan-x pan-y; padding: 12px 10px 90px; display: flex; flex-direction: column; align-items: center; gap: 12px; }
.vpages { width: 100%; max-width: 640px; display: flex; flex-direction: column; gap: 12px; flex: none; align-self: flex-start; margin: 0 auto; }
.vpage { width: 100%; max-width: 640px; background: #fff; border-radius: 4px; box-shadow: 0 1px 3px rgba(19,19,26,.12), 0 6px 20px rgba(31,125,144,.08); overflow: hidden; }
.vpages .vpage { max-width: none; }
.vpage canvas { display: block; width: 100%; height: auto; }
.skel { background: linear-gradient(90deg, #fff 0%, #f1f3f6 50%, #fff 100%); background-size: 200% 100%; }
.zoom { position: absolute; left: 50%; transform: translateX(-50%); bottom: calc(env(safe-area-inset-bottom, 0px) + 14px); display: flex; align-items: center; background: var(--surface); border: 1px solid var(--line); border-radius: 999px; box-shadow: 0 4px 16px rgba(19,19,26,.12); }
.zoom button { width: 44px; height: 44px; border: 0; background: none; font-size: 20px; color: var(--teal); }
.zoom span { font-family: var(--mono); font-size: 12px; color: var(--ink-2); min-width: 136px; text-align: center; white-space: nowrap; }
.vstate { margin: auto 8px; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 18px 16px; text-align: center; max-width: 420px; width: 100%; display: flex; flex-direction: column; gap: 10px; align-items: center; }
.vstate .t { font-weight: 650; }
.vstate .sub { color: var(--muted); font-size: 13.5px; }
.vstate .row-btns { justify-content: center; }
iframe.vhtml { width: 100%; max-width: 640px; flex: 1; min-height: 70vh; border: 1px solid var(--line); border-radius: 8px; background: #fff; }
img.vimg { max-width: 100%; height: auto; background: #fff; border-radius: 4px; }
.sheet-back { position: fixed; inset: 0; z-index: 45; background: rgba(19,19,26,.35); display: flex; align-items: flex-end; justify-content: center; }
.sheet { width: 100%; max-width: 680px; max-height: 85dvh; overflow-y: auto; background: var(--surface); border-radius: 18px 18px 0 0; padding: 6px 16px calc(env(safe-area-inset-bottom, 0px) + 16px); }
.sheet .handle { width: 36px; height: 5px; border-radius: 3px; background: var(--line); margin: 4px auto 10px; }
.sheet h3 { margin: 0 0 10px; font-size: 18px; }
.sheet .field input { width: 100%; }
/* 2026-12-07 Today sheet: a Needs-you row opens in full (lead, listing, draft, to-do) with every action */
.sheet .field textarea { width: 100%; border: 1px solid var(--line); background: var(--surface); border-radius: 12px; padding: 12px 13px; outline: none; font: inherit; font-size: 16px; resize: vertical; min-height: 96px; }
.sheet .field textarea:focus { border-color: var(--teal-2); }
.sheet .sheetnote { color: var(--muted); font-size: 13.5px; margin: -4px 0 10px; }
.sheet .quote { white-space: pre-wrap; font-size: 14.5px; color: var(--ink-2); background: var(--surface-2); border-radius: 12px; padding: 10px 12px; margin-bottom: 10px; }
.needtap { flex: 1; min-width: 0; background: none; border: 0; padding: 0; text-align: left; color: inherit; font: inherit; cursor: pointer; }
.needtap:focus-visible { outline: 2px solid var(--teal); outline-offset: 2px; border-radius: 6px; }
.needtap .t, .needtap .sub { pointer-events: none; }
.lead-home { display: flex; gap: 10px; align-items: center; text-decoration: none; color: inherit; padding: 8px 0; }
.lead-home img { width: 72px; height: 54px; object-fit: cover; border-radius: 8px; flex: none; background: var(--surface-2); }
.lead-home .grow { flex: 1; min-width: 0; }
.lead-home .t { font-weight: 650; }
.lead-home .sub { color: var(--muted); font-size: 13px; }
a.lead-home .t { color: var(--teal); }
.radio-row { display: flex; gap: 12px; align-items: center; min-height: 56px; padding: 6px 2px; width: 100%; background: none; border: 0; border-bottom: 1px solid var(--line); text-align: left; }
.radio-row .grow { flex: 1; min-width: 0; }
.radio-row .t { font-weight: 600; }
.radio-row .sub { color: var(--muted); font-size: 13px; }
.radio-row .dot { width: 22px; height: 22px; border-radius: 50%; border: 2px solid var(--muted); flex: none; }
.radio-row[aria-checked="true"] .dot { border-color: var(--teal); background: var(--teal); box-shadow: inset 0 0 0 4px var(--surface); }
.radio-row[aria-disabled="true"] { opacity: .5; cursor: default; }
.toast { position: fixed; left: 12px; right: 12px; bottom: calc(env(safe-area-inset-bottom, 0px) + 74px); z-index: 60; max-width: 656px; margin: 0 auto; background: var(--ink); color: var(--bg); border-radius: 14px; padding: 4px 6px 4px 14px; min-height: 48px; display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 14px; box-shadow: 0 8px 24px rgba(19,19,26,.25); }
.toast button { border: 0; background: none; color: var(--teal-2); font-weight: 700; min-height: 44px; padding: 0 12px; }
.updbar { position: fixed; left: 12px; right: 12px; bottom: calc(env(safe-area-inset-bottom, 0px) + 74px); z-index: 55; max-width: 656px; margin: 0 auto; background: var(--surface); border: 1px solid var(--teal); border-radius: 14px; padding: 6px 6px 6px 14px; display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 14px; font-weight: 600; box-shadow: 0 8px 24px rgba(19,19,26,.15); }
.updbar.attop, .toast.attop { top: calc(env(safe-area-inset-top, 0px) + 60px); bottom: auto; }
.ptr { height: 0; overflow: hidden; display: flex; align-items: center; justify-content: center; color: var(--muted); font-size: 13px; transition: height .15s; }
.selbar { position: sticky; bottom: -18px; z-index: 5; margin: 10px -16px -18px; padding: 10px 16px; background: var(--surface); border-top: 1px solid var(--line); display: flex; align-items: center; justify-content: space-between; gap: 10px; box-shadow: 0 -6px 18px rgba(19,19,26,.06); }
.selbar .n { font-weight: 650; }
.item[role="checkbox"] { cursor: pointer; min-height: 56px; }
.selchk { width: 24px; height: 24px; border-radius: 7px; border: 2px solid var(--muted); flex: none; margin: 10px; }
.item[aria-checked="true"] .selchk { background: var(--teal); border-color: var(--teal); }
.swipe { position: relative; overflow: hidden; border-bottom: 1px solid var(--line); }
.swipe:last-child { border-bottom: 0; }
.swipe > .item { position: relative; background: var(--surface); border-bottom: 0; transition: transform .18s; }
.swipe-bg { position: absolute; inset: 0; background: var(--teal); color: #fff; display: none; align-items: center; justify-content: flex-end; gap: 8px; padding-right: 22px; font-weight: 650; }
.swipe.swiping .swipe-bg { display: flex; }
.swipe-bg svg { width: 20px; height: 20px; }
@media (prefers-reduced-motion: reduce) { .swipe > .item, .ptr { transition: none; } }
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
  var state = { user: null, access: null, setup: null, setupOpen: null, brand: null, tab: "chat", messages: [], busy: false, installEvt: null, clientId: null, todayCount: 0, notice: null, replyMail: null, seg: "clients", dealId: null, dealFrom: null, dealFilter: "active", fillFocus: null };
  (function() {
    try {
      var q = new URLSearchParams(window.location.search);
      if (q.get("connected")) { state.tab = "more"; state.notice = { ok: true, text: { microsoft: "Outlook is connected. New mail is triaged for you every few minutes; your calendar shows on Today.", google: "Google Calendar is connected. Your appointments show on Today and in the morning brief. While NRG Agent is in Google's test phase the connection lasts 7 days; reconnect here when it expires." }[q.get("connected")] || "Connected." }; }
      else if (q.get("connect_error")) { state.tab = "more"; state.notice = { ok: false, text: q.get("connect_error") }; }
      else if (q.get("tab")) state.tab = q.get("tab");
      if (q.get("seg") === "deals") state.seg = "deals"; /* deep link /?tab=clients&seg=deals&deal=<id> (push notifications) */
      if (q.get("deal") && /^\d+$/.test(q.get("deal"))) { state.tab = "clients"; state.seg = "deals"; state.dealId = parseInt(q.get("deal"), 10); }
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
        if (d.ok) { state.user = d.user; state.access = d.access || null; state.tab = "chat"; applyBrandLinks(); if (d.access && d.access.allowed === false) render(); else loadSetup(function(s) { if (s.ok && !s.hidden && !s.complete) state.tab = "setup"; loadHistory(); }); } else err.textContent = d.error || "Something went wrong.";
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
      h("a", { class: "btn block", style: "margin-top:10px;text-decoration:none;text-align:center", href: "/api/account/export?format=zip", download: "" }, "Export my data (ZIP)") /* QA 7 */,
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
    app.setAttribute("data-tab", state.tab); /* P1: the Today tab widens on a desktop */
    var initials = (state.user.name || state.user.email).split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(function(s) { return s[0].toUpperCase(); }).join("");
    app.appendChild(h("div", { class: "top" }, [
      h("div", { class: "brand", html: (state.user.brand && state.user.brand.mark_url ? "<img class=\"tmark\" alt=\"\" src=\"" + bu(state.user.brand.mark_url) + "\">" : MESH) + "<span>" + { chat: "NRG Agent", today: "Today", clients: "Clients", more: "More", setup: "Set up", brand: "Brand", docs: "Documents", library: "Library", dealfill: "Clients", team: "Team" }[state.tab] + "</span>" }),
      h("button", { class: "avatar", "aria-label": "Profile and settings", onclick: function() { go("more"); } }, initials)
    ]));
    var view = h("div", { class: "view", id: "view" });
    app.appendChild(view);
    if (state.tab === "chat") renderChat(view);
    else if (state.tab === "setup") renderSetup(view);
    else if (state.tab === "brand") renderBrand(view);
    else if (state.tab === "docs") renderDocs(view);
    else if (state.tab === "library") renderLibrary(view);
    else if (state.tab === "dealfill") renderDealFill(view);
    else if (state.tab === "team") renderTeam(view);
    else if (state.tab === "today") renderToday(view);
    else if (state.tab === "clients") renderClients(view);
    else renderMore(view);
    Array.prototype.forEach.call(document.querySelectorAll(".updbar, .toast"), function(el) { el.classList.toggle("attop", state.tab === "chat"); }); /* never over the composer */
    app.appendChild(h("nav", { class: "tabs", "aria-label": "Main" }, ["chat", "today", "clients", "more"].map(function(t) {
      return h("button", { class: "tab" + (state.tab === t ? " on" : ""), "data-tab": t, "aria-current": state.tab === t ? "page" : null, onclick: function() { go(t); } },
        [h("span", { html: ICONS[t] }), { chat: "Chat", today: "Today", clients: "Clients", more: "More" }[t], t === "today" && state.todayCount > 0 ? h("span", { class: "badge", "aria-label": state.todayCount + " things need you" }, String(state.todayCount)) : null]); /* P1 badge */
    })));
  }
  function go(t) { state.tab = t; state.clientId = null; state.dealId = null; state.clientArch = false; state.dealFrom = null; inbox.select = false; inbox.picked = {}; if (sheetOpen) dismissSheet(); render(); }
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
        h("div", { class: "t" }, "Follow Up Boss"), h("div", { class: "sub" }, "Your contacts, their stage and notes come in. Clients you add in NRG Agent are added to Follow Up Boss too, tagged NRG Agent. Your CRM stays in charge."),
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
    if (kind === "library") {
      var lu = h("input", { placeholder: "https://yourbrokerage.ca", autocomplete: "off", inputmode: "url" }), lk = h("input", { type: "password", autocomplete: "off", placeholder: "Only if the site uses a key of its own" }), lb = h("button", { class: "btn pri", type: "submit" }, "Connect my website's library");
      return h("form", { class: "card", onsubmit: function(e) { e.preventDefault(); post("/api/setup/library", { url: lu.value.trim(), key: lk.value.trim() }, lb); } }, [
        h("div", { class: "t" }, "Your website's document library"), h("div", { class: "sub" }, "Sites built by NRGTech keep their guides and forms in a library; connect it and NRG Agent attaches those files on request, always current. Any site can offer the same two endpoints; ask info@nrgtech.ca for the one-page spec."),
        h("div", { class: "field" }, [h("label", {}, "Website"), lu]), h("div", { class: "field" }, [h("label", {}, "Key (optional)"), lk]), h("div", { class: "row-btns" }, [lb]), note,
        h("div", { class: "sub" }, "No website library? Upload files under More → Library instead.")]);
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
        : it.go === "brand" ? h("button", { class: "btn pri", onclick: function() { state.brand = null; go("brand"); } }, "Open")
        : it.go === "library" ? h("button", { class: "btn pri", onclick: function() { go("library"); } }, "Open")
        : it.go === "setup:team" ? h("button", { class: "btn pri", onclick: function() { go("team"); } }, "Open")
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
    try { var draft = window.sessionStorage.getItem("agDraft"); if (draft) { state.restoredDraft = draft; window.sessionStorage.removeItem("agDraft"); } } catch (e) { /* ignore */ }
    if (state.restoredDraft && !ta.value) { ta.value = state.restoredDraft; setTimeout(function() { ta.style.height = "auto"; ta.style.height = Math.min(140, ta.scrollHeight) + "px"; }, 0); } /* kept in memory until sent or edited: boot renders Chat twice */
    ta.addEventListener("input", function() { state.restoredDraft = null; });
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
    state.restoredDraft = null;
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
        if (!window.confirm(c.channel === "whatsapp" ? "Send this WhatsApp message" + (c.to ? " to " + c.to : "") + "?" : isText ? "Send this text" + (c.to ? " to " + c.to : "") + " from your NRG Agent number?" : "Send this email" + (c.to ? " to " + c.to : "") + " from your " + (c.via === "gmail" ? "Gmail" : "Outlook") + "?")) return;
        sendBtn.disabled = true; note.textContent = "Sending…";
        var go = function(ack) { return (c.channel === "whatsapp" ? api("/api/whatsapp/send", { to: c.to, body: c.body, template: c.template || null, vars: c.template_vars || null }) : isText ? api("/api/sms/send", { to: c.to, body: c.body, reply_to: c.reply_to_sms || "" }) : api("/api/mail/send", { to: c.to, subject: c.subject, body: c.body, reply_to: c.reply_to || "", attach: c.attach || [], replaces_approval_id: c.replaces_approval_id || null, casl_ack: ack === true })).then(function(d) {
          if (d.ok) { sendBtn.textContent = "Sent"; note.textContent = "Sent to " + (d.to || c.to) + (d.via === "gmail" ? " from Gmail." : "."); c.sent = true; return; }
          if (d.code === "casl_opted_out" && !isText && !ack && window.confirm((d.error || "This person opted out.") + "\n\nSend it anyway because it is only about a deal or showing they agreed to?")) return go(true); /* part 1: logged on the server; the unsubscribe line stays */
          sendBtn.disabled = false; note.textContent = d.error || "Couldn't send.";
        }); };
        go(false);
      } }, c.sent ? "Sent" : "Send") : null;
      if (sendBtn && c.sent) sendBtn.disabled = true;
      if (c.can_send) copyBtn.className = "btn";
      return h("div", { class: "card" }, [h("span", { class: "k" }, "Draft " + (c.channel || "message") + (c.to ? " · to " + c.to : "") + (c.reply_to ? " · reply" : "")), c.subject ? h("div", { class: "t" }, c.subject) : null, h("div", { class: "body" }, c.body),
        c.attach && c.attach.length ? h("div", { class: "sub" }, "Attached: " + c.attach.map(function(a) { return a.name; }).join(", ")) : null,
        c.casl_opted_out ? h("div", { class: "sub", style: "color:var(--amber)" }, "This person opted out of your " + (isText ? "texts" : "emails") + " (CASL). NRG Agent sends it only if you confirm it's about a deal or showing they agreed to.") : null,
        h("div", { class: "row-btns", style: "align-items:center" }, [sendBtn, copyBtn, note]), c.can_send ? null : h("div", { class: "sub" }, c.channel === "whatsapp" ? (c.wa && !c.wa.connected ? "WhatsApp isn't set up for your account yet." : c.wa && !c.wa.live ? "Your WhatsApp number is waiting for Meta's approval." : c.template ? "This template needs Meta's approval and the client's WhatsApp consent on record." : "WhatsApp only allows a normal message within 24 hours of the client's last WhatsApp message. " + (c.wa && c.wa.templates_pending ? "Templates are pending approval, so send a text or an email instead." : "Use an approved template, a text or an email.")) : c.channel === "email" ? (c.reply_to ? "Replying to an inbox email needs Outlook connected under More." : "Connect Outlook or Google under More to send email from here.") : c.channel === "text" ? "Texting from NRG Agent needs your number set up by NRGTech, and the client's mobile on file." : "Sending from NRG Agent comes with your messaging connections.")]);
    }
    if (c.type === "event") return eventCard(c); /* part 5a: Add / Update on the agent's own calendar */
    if (c.type === "route") return h("div", { class: "card" }, [h("span", { class: "k" }, "Route · " + c.stops.length + " stops · " + c.total_minutes + " min · " + c.total_km + " km" + (c.reordered ? " · reordered" : "")),
      h("div", { class: "list", style: "border:0" }, c.stops.map(function(s, i) { var leg = i > 0 ? c.legs[i - 1] : null; return h("div", { class: "item" }, [h("span", { class: "due" }, leg ? "+" + leg.minutes + " min" : "start"), h("div", { class: "grow" }, [h("div", { class: "t" }, (i + 1) + ". " + s), leg ? h("div", { class: "sub" }, leg.km + " km from the previous stop") : null])]); })),
      h("div", { class: "row-btns" }, [h("a", { class: "btn pri", href: c.link, target: "_blank", rel: "noopener", style: "text-decoration:none" }, "Open in Google Maps")]), c.traffic ? h("div", { class: "sub" }, "Times include current traffic.") : null]);
    if (c.type === "files") return h("div", { class: "card" }, [h("span", { class: "k" }, "Files · " + c.query + " · " + c.files.length), c.files.length ? h("div", { class: "list", style: "border:0" }, c.files.map(function(f) {
      var href = f.url || (/^(lib|api):/.test(f.id) ? "/api/library/" + encodeURIComponent(f.id) + "/file" : null);
      var kids = [h("div", { class: "grow" }, [h("div", { class: "t" }, f.title || f.name), h("div", { class: "sub" }, [f.source, f.folder, f.size ? Math.round(f.size / 1024) + " KB" : null, f.modified].filter(Boolean).join(" · "))])];
      return href && isOwnUrl(href) ? docLink("item", { url: href, title: f.title || f.name, name: f.name, size: f.size }, kids, "color:inherit") : href ? h("a", { class: "item", href: href, target: "_blank", rel: "noopener", style: "text-decoration:none;color:inherit" }, kids) : h("div", { class: "item" }, kids);
    })) : h("div", { class: "sub" }, "Nothing found with that name. Add guides and forms under More → Library.")]);
    if (c.type === "texts") return h("div", { class: "card" }, [h("span", { class: "k" }, c.title + " · " + c.texts.length), c.texts.length ? h("div", { class: "list", style: "border:0" }, c.texts.map(function(t) { return textRow(t, null); })) : h("div", { class: "sub" }, "Nothing waiting.")]);
    if (c.type === "document") return docCard(c.doc, c.stats, c);
    if (c.type === "deal") return dealCard(c);
    if (c.type === "deals") return h("div", { class: "card" }, [h("span", { class: "k" }, c.title + " · " + c.deals.length), c.deals.length ? h("div", { class: "list", style: "border:0" }, c.deals.map(function(d) { return dealRow(d, "chat"); })) : h("div", { class: "sub" }, DEAL_EMPTY.all)]);
    if (c.type === "documents") return h("div", { class: "card" }, [h("span", { class: "k" }, c.title + " · " + c.documents.length), c.documents.length ? h("div", { class: "list", style: "border:0" }, c.documents.map(function(d) { return docRow(d); })) : h("div", { class: "sub" }, "No documents yet. Ask for one: a buyer guide, a listing presentation, a CMA for an address.")]);
    if (c.type === "brand") return h("div", { class: "card" }, [h("span", { class: "k" }, "Brand kit · " + c.name), c.tagline ? h("div", { class: "t" }, c.tagline) : null, c.rationale ? h("div", { class: "body" }, c.rationale) : null,
      h("div", { style: "display:flex;gap:6px;align-items:center;flex-wrap:wrap" }, [c.mark_url ? h("img", { src: bu(c.mark_url), alt: "", style: "width:44px;height:44px;object-fit:contain" }) : null].concat((c.palette || []).map(function(hex) { return h("span", { style: "display:inline-block;width:26px;height:26px;border-radius:50%;background:" + hex + ";border:1px solid var(--line)" }); }))),
      c.fonts ? h("div", { class: "sub" }, c.fonts.heading + " / " + c.fonts.body) : null,
      h("div", { class: "row-btns" }, [h("button", { class: "btn pri", onclick: function() { state.brand = null; go("brand"); } }, "Open Brand")])]);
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
    if (c.type === "lead") { /* 2026-12-07: a website inquiry with the home it is about, posted when the lead lands and by recent_leads */
      var ls = c.listing || {}, when = c.at ? String(c.at).slice(0, 10) : "";
      var st = c.status === "waiting" ? "First reply drafted, waiting for your tap on Today." : c.status === "sent" ? "First reply sent from NRG Agent." : c.status === "handled" ? "Answered " + (c.replied && c.replied.via ? "from " + c.replied.via : "outside NRG Agent") + (c.replied && c.replied.at ? " on " + String(c.replied.at).slice(0, 10) : "") + "." : c.status === "dismissed" ? "The drafted reply was dismissed." : "";
      var kids = [h("span", { class: "k" }, "Website inquiry" + (c.source ? " · " + c.source : "") + (when ? " · " + when : "")), h("div", { class: "t" }, c.name + (c.request ? " · " + c.request : ""))];
      if (ls.address || ls.mls) kids.push(leadHome(ls, c.url));
      if (c.message) kids.push(h("div", { class: "body" }, c.message));
      if (st) kids.push(h("div", { class: "sub" }, st));
      kids.push(h("div", { class: "row-btns" }, [c.status === "waiting" ? h("button", { class: "btn pri", onclick: function() { go("today"); } }, "Open the draft on Today") : null, c.client_id ? h("button", { class: "btn", onclick: function() { state.tab = "clients"; state.seg = "clients"; state.clientId = c.client_id; render(); } }, "Open client") : null]));
      return h("div", { class: "card" }, kids);
    }
    if (c.type === "mail") return h("div", { class: "card" }, [h("span", { class: "k" }, c.title + " · " + c.mail.length), c.mail.length ? h("div", { class: "list", style: "border:0" }, c.mail.map(function(m) { return mailRow(m, null); })) : h("div", { class: "sub" }, "Nothing waiting.")]);
    if (c.type === "events") return h("div", { class: "card" }, [h("span", { class: "k" }, "Calendar · " + c.date + " · " + c.events.length), c.events.length ? h("div", { class: "list", style: "border:0" }, c.events.map(eventRow)) : h("div", { class: "sub" }, "Nothing booked.")]);
    if (c.type === "market") { /* Narges 2026-11-29 item 18: market numbers as one table, no property cards */
      return h("div", { class: "card" }, [h("span", { class: "k" }, c.title), c.window ? h("div", { class: "sub" }, c.window) : null,
        h("table", { class: "facts market" }, (c.rows || []).map(function(r) { return h("tr", {}, [h("td", {}, [h("div", { style: "font-weight:650" }, r[0]), r[2] ? h("div", { class: "sub" }, r[2]) : null]), h("td", { class: "n" }, r[1])]); })),
        c.foot ? h("div", { class: "sub" }, c.foot) : null]);
    }
    if (c.type === "client_archived") { /* item 10: archived by chat, with Undo */
      var an = h("div", { class: "sub" }, "Off your Clients list, Today and listing alerts. Notes, to-dos and documents are kept.");
      var ub = h("button", { class: "btn", onclick: function() { ub.disabled = true; api("/api/clients/" + c.client.id + "/unarchive", {}).then(function(r) { if (r.ok) { an.textContent = c.client.name + " is back in your clients."; ub.remove(); fresh.clients.json = null; } else { ub.disabled = false; an.textContent = r.error || "Couldn't undo."; } }); } }, "Undo");
      return h("div", { class: "card" }, [h("span", { class: "k" }, "Client archived"), h("div", { class: "t" }, c.client.name), an, h("div", { class: "row-btns" }, [ub, h("button", { class: "btn", onclick: function() { state.tab = "clients"; state.clientId = c.client.id; render(); } }, "Open")])]);
    }
    if (c.type === "client_delete") { /* item 10: permanent delete only on the agent's own tap */
      var dn = h("div", { class: "sub" }, "Deletes " + c.client.name + ", their notes and listing alerts. To-dos and documents stay, without the link. This can't be undone. Archiving instead keeps everything.");
      var db = h("button", { class: "btn danger", onclick: function() {
        if (!window.confirm("Delete " + c.client.name + " permanently? This can't be undone.")) return;
        db.disabled = true; api("/api/clients/" + c.client.id + "/delete", { confirm: true }).then(function(r) { if (r.ok) { dn.textContent = r.text || "Deleted."; db.remove(); fresh.clients.json = null; } else { db.disabled = false; dn.textContent = r.error || "Couldn't delete."; } });
      } }, "Delete permanently");
      return h("div", { class: "card" }, [h("span", { class: "k" }, "Delete client?"), h("div", { class: "t" }, c.client.name), dn, h("div", { class: "row-btns" }, [db])]);
    }
    if (c.type === "calc") return h("div", { class: "card" }, [h("span", { class: "k" }, c.title), h("table", {}, c.rows.map(function(r) { return h("tr", {}, [h("td", {}, r[0]), h("td", { class: "n" }, money(r[1]))]); })), c.note ? h("div", { class: "sub" }, c.note) : null]);
    return c && c.doc ? docCard(c.doc, c.stats) : c && (c.title || c.url) ? h("div", { class: "card" }, [h("span", { class: "k" }, String(c.title || "Card")), c.url ? h("div", { class: "row-btns" }, [isOwnUrl(c.url) ? docLink("btn pri", { url: c.url, title: c.title || "Document" }, "Open") : h("a", { class: "btn pri", href: c.url, target: "_blank", rel: "noopener", style: "text-decoration:none" }, "Open")]) : null]) : h("div", { class: "card" }, [h("div", { class: "sub" }, "This card needs the newest app version. Close the app and open it again.")]); /* B4b (2026-11-24): never raw JSON */
  }

  /* ---------- inbox + calendar rows (Outlook) ---------- */
  function eventRow(e) {
    return h("div", { class: "item" }, [h("span", { class: "due" + (e.all_day ? "" : " hot") }, e.all_day ? "all day" : e.start), h("div", { class: "grow" }, [h("div", { class: "t" }, e.subject), (e.end || e.location) ? h("div", { class: "sub" }, (e.end ? "until " + e.end : "") + (e.end && e.location ? " · " : "") + (e.location || "")) : null])]);
  }
  /* part 7: a WhatsApp message on Today, labelled, with an inline reply while the 24-hour window is open */
  function waRow(w, onDone) {
    var open = String(w.window_closes_at || "") > new Date().toISOString();
    var ta = h("textarea", { rows: "2", placeholder: open ? "Reply on WhatsApp" : "The 24-hour window has closed", "aria-label": "WhatsApp reply", style: "width:100%;margin-top:6px" }), note = h("div", { class: "note", role: "status", style: "width:100%" });
    if (!open) ta.disabled = true;
    var sendB = h("button", { class: "btn pri", onclick: function() { var v = ta.value.trim(); if (!v) return; sendB.disabled = true; note.textContent = "Sending…"; api("/api/whatsapp/send", { reply_to: w.id, body: v }).then(function(r) { if (r.ok) { note.textContent = "Sent on WhatsApp."; if (onDone) setTimeout(onDone, 600); } else { sendB.disabled = false; note.textContent = r.error || "Couldn't send."; } }); } }, "Send");
    if (!open) sendB.disabled = true;
    return h("div", { class: "item", style: "flex-wrap:wrap" }, [h("div", { class: "grow", style: "min-width:60%" }, [h("div", { class: "t" }, [h("span", { class: "pill ok" }, "WhatsApp"), " " + w.client]), h("div", { class: "sub", style: "white-space:pre-wrap" }, w.body), h("div", { class: "sub" }, String(w.at).slice(0, 16).replace("T", " ") + (open ? " · you can reply until " + new Date(w.window_closes_at).toLocaleString("en-CA", { weekday: "short", hour: "numeric", minute: "2-digit" }) : " · reply window closed: use a text, an email or an approved template"))]),
      ta, h("div", { class: "row-btns", style: "width:100%;align-items:center" }, [sendB, onDone ? h("button", { class: "btn", onclick: function() { api("/api/whatsapp/" + encodeURIComponent(w.id) + "/status", { status: "done" }).then(function() { onDone(); }); } }, "Done") : null]), note]);
  }
  function textRow(t, onDone) {
    var btns = [h("button", { class: "btn pri", onclick: function() { state.tab = "chat"; render(); send("Reply to the text from " + t.client, null, t.id); } }, "Reply"),
      onDone ? h("button", { class: "btn", onclick: function() { api("/api/sms/" + encodeURIComponent(t.id) + "/status", { status: "done" }).then(function() { onDone(); }); } }, "Done") : null];
    return h("div", { class: "item", style: "flex-wrap:wrap" }, [h("div", { class: "grow", style: "min-width:60%" }, [h("div", { class: "t" }, t.client), h("div", { class: "sub", style: "white-space:pre-wrap" }, t.body), h("div", { class: "sub" }, String(t.at).slice(0, 16).replace("T", " "))]), h("div", { class: "row-btns", style: "width:100%;margin-top:6px" }, btns)]);
  }
  function mailRow(m, opts) {
    opts = opts || {};
    var urg = m.urgency === "now" ? "Now" : m.urgency === "today" ? "Today" : m.urgency === "this week" ? "This week" : "";
    var grow = h("div", { class: "grow", style: "min-width:60%" }, [h("div", { class: "t" }, (m.who || m.from_name || m.from_email) + (urg ? " · " + urg : "")), h("div", { class: "sub" }, m.what || m.subject), m.next_step ? h("div", { class: "sub", style: "color:var(--teal)" }, "Next: " + m.next_step) : null]);
    if (opts.select) return h("div", { class: "item", role: "checkbox", "aria-checked": opts.picked ? "true" : "false", tabindex: "0", onclick: opts.toggle, onkeydown: function(e) { if (e.key === " " || e.key === "Enter") { e.preventDefault(); opts.toggle(); } } }, [h("span", { class: "selchk", "aria-hidden": "true" }), grow]);
    var rowNote = h("div", { class: "note", role: "status", style: "width:100%" + (opts.error ? ";color:var(--red)" : "") }, opts.error || "");
    var item;
    var archiveHere = function() { item.style.display = "none"; archiveMail([m.id], function() { item.style.display = ""; }).then(function(r) { if (!r.ok) { item.style.display = ""; rowNote.textContent = "Couldn't archive. Try again."; } }); };
    var btns = [
      h("button", { class: "btn pri", onclick: function() { state.tab = "chat"; render(); send("Reply to " + (m.from_name || m.from_email) + " about \"" + m.subject + "\"", m.id); } }, "Reply"),
      opts.done ? h("button", { class: "btn", onclick: function() { opts.done(rowNote); } }, "Done") : null,
      h("button", { class: "btn", onclick: function() { if (opts.archive) opts.archive(rowNote); else archiveHere(); } }, "Archive"),
      m.link ? h("a", { class: "btn ico", href: m.link, target: "_blank", rel: "noopener", "aria-label": "Open in Outlook", html: ICON_EXT }) : null
    ];
    item = h("div", { class: "item", style: "flex-wrap:wrap" }, [grow, h("div", { class: "row-btns", style: "width:100%;margin-top:6px;flex-wrap:nowrap" }, btns), rowNote]);
    if (opts.swipe && opts.archive && "ontouchstart" in window) { var wrap = h("div", { class: "swipe" }, [h("div", { class: "swipe-bg", "aria-hidden": "true", html: ICON_ARCHIVE + "<span>Archive</span>" }), item]); attachSwipe(wrap, item, function() { opts.archive(rowNote); }); return wrap; }
    return item;
  }

  /* ---------- today ---------- */
  /* P2: the owner of a team can switch Today to "Team" (remembered on this device) and pick a period for the team numbers. */
  /* P4: dollar amounts stay hidden until the agent taps Show amounts (per device) */
  function showAmounts() { try { return window.localStorage.getItem("agShowAmounts") === "1"; } catch (e) { return false; } }
  function amt(n) { return showAmounts() ? money(n) : "••••"; }
  function amtToggle() { return h("button", { class: "amt-toggle", onclick: function() { try { window.localStorage.setItem("agShowAmounts", showAmounts() ? "0" : "1"); } catch (e) { /* ignore */ } render(); } }, showAmounts() ? "Hide amounts" : "Show amounts"); }
  function gciTile(g, label) {
    if (!g) return null;
    var pct = g.goal ? Math.round(100 * g.gci / g.goal) : null;
    return h("div", { class: "tile wide" }, [h("span", { class: "k" }, [label, " ", amtToggle()]), h("span", { class: "v" }, pct != null ? pct + "%" + (g.pace && g.pace.label ? " · " + g.pace.label : "") : (showAmounts() ? money(g.gci) : "••••")),
      h("span", { class: "s" }, (g.goal ? amt(g.gci) + " of " + amt(g.goal) + " goal" : amt(g.gci) + " this year, no goal set") + (g.pending ? " · " + amt(g.pending) + " pending" : "")), g.goal ? h("span", { class: "prog", style: "margin:6px 0 0;width:100%" }, h("i", { style: "width:" + Math.min(100, pct) + "%" })) : null]);
  }
  function todayScope() { var sc = "me"; try { sc = window.localStorage.getItem("agTodayScope") || "me"; } catch (e) { sc = "me"; } return sc === "team" || sc === "office" ? sc : "me"; }
  function todayGroup() { var g = ""; try { g = window.localStorage.getItem("agTodayGroup") || ""; } catch (e) { g = ""; } return /^\d+$/.test(g) ? g : ""; }
  function todayPeriod() { var p = "month"; try { p = window.localStorage.getItem("agTodayPeriod") || "month"; } catch (e) { p = "month"; } return ["week", "month", "quarter"].indexOf(p) >= 0 ? p : "month"; }
  function todayUrl() { var sc = todayScope(); return sc === "office" ? "/api/today?scope=office&period=" + todayPeriod() : sc === "team" ? "/api/today?scope=team&period=" + todayPeriod() + (todayGroup() ? "&group=" + todayGroup() : "") : "/api/today"; }
  function setTodayPref(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* ignore */ } fresh.today = { at: 0, json: null, url: null }; }
  function renderToday(view) {
    var cached = fresh.today.json && fresh.today.url === todayUrl() ? JSON.parse(fresh.today.json) : null;
    if (cached) { drawToday(view, cached); attachPull(view); setTimeout(function() { quietRefresh({ force: true }); }, 0); return; }
    view.appendChild(h("div", { class: "empty" }, "Loading…"));
    var tu = todayUrl();
    api(tu).then(function(d) {
      if (state.tab !== "today") return;
      if (!d.ok && tu !== "/api/today") { setTodayPref("agTodayScope", "me"); view.innerHTML = ""; renderToday(view); return; } /* not an owner any more, or the team shrank */
      view.innerHTML = "";
      if (d.ok) fresh.today = { at: Date.now(), json: JSON.stringify(d), url: tu };
      drawToday(view, d); attachPull(view);
    });
  }
  /* P1 Today v2 (2026-12-03): tiles, one ranked "Needs you today" list, today's schedule, pipeline, Active buyers, Closing soon,
     Stay in touch, then every live section as before. Two columns from 1000 px (sections are moved, not re-made, on resize).
     Older payloads (no d.v2) draw the v1 layout untouched. */
  /* P2 helpers: the two-column grid (sections move, never re-made), the Me / Team switch, the period chips, the team layout. */
  function todayGrid(view, wide2) {
    var grid = h("div", { class: "today" }), secs = [];
    view.appendChild(grid);
    var part = function(side, id) { var el = h("section", { class: "tsec", id: id || null }); secs.push({ side: side, el: el }); return el; };
    grid._place = function() {
      var wide = wide2 && window.innerWidth >= 1000;
      grid.innerHTML = ""; grid.className = "today" + (wide ? " wide" : "");
      if (!wide) { secs.forEach(function(x) { grid.appendChild(x.el); }); return; }
      var a = h("div", { class: "tcol" }), b = h("div", { class: "tcol" });
      secs.forEach(function(x) { (x.side === "b" ? b : a).appendChild(x.el); });
      grid.appendChild(a); grid.appendChild(b);
    };
    return { grid: grid, part: part };
  }
  function scopeRow(d) {
    var sc = d.scope === "office" ? "office" : d.team ? "team" : "me", office = !!(d.office || (d.scope === "office")), groups = d.groups || d.office_groups || [];
    if (d.lead_group && !d.office) { /* a team lead: Me / Team */
      var opts = [["me", "Me"], ["team", "Team · " + (d.team_name || d.lead_group.name)]];
    } else if (office) { opts = [["me", "Me"], ["office", "Office"], ["team", d.team_name ? "Team · " + d.team_name : "Team"]]; }
    else opts = [["me", "Me"], ["team", "Team · " + (d.team_size || 0)]];
    var seg = h("div", { class: "seg", role: "group", "aria-label": "Me, team or office" }, opts.map(function(o) {
      return h("button", { class: "segb" + (sc === o[0] ? " on" : ""), "aria-pressed": sc === o[0] ? "true" : "false", onclick: function() { if (sc === o[0] && o[0] !== "team") return; if (o[0] === "team" && office && !todayGroup() && groups.length) setTodayPref("agTodayGroup", String(groups[0].id)); setTodayPref("agTodayScope", o[0]); render(); } }, o[1]);
    }));
    var row = h("div", { class: "row2" }, [seg]);
    if (d.team || d.scope === "office") row.appendChild(periodChips(d));
    if (sc === "team" && office && groups.length > 1) row.appendChild(h("div", { class: "chips", role: "group", "aria-label": "Which team", style: "padding:0;width:100%" }, groups.map(function(g) {
      return h("button", { class: "chip" + (String(g.id) === todayGroup() ? " on" : ""), onclick: function() { setTodayPref("agTodayGroup", String(g.id)); render(); } }, g.name + (g.agents != null ? " · " + g.agents : ""));
    })));
    return row;
  }
  function periodChips(d) {
    return h("div", { class: "chips", role: "group", "aria-label": "Period", style: "padding:0" }, [["week", "This week"], ["month", "This month"], ["quarter", "This quarter"]].map(function(o) {
      return h("button", { class: "chip" + (d.period === o[0] ? " on" : ""), "aria-pressed": d.period === o[0] ? "true" : "false", onclick: function() { setTodayPref("agTodayPeriod", o[0]); render(); } }, o[1]);
    }));
  }
  function teamTiles(d) {
    var t = d.tiles || {}, tile = function(k, label, on) { var x = t[k] || { n: 0, sub: "" }; return h("button", { class: "tile", onclick: on }, [h("span", { class: "k" }, label), h("span", { class: "v" }, String(x.n)), h("span", { class: "s" }, x.sub || "")]); };
    if (d.scope === "office") return h("div", { class: "tiles" }, [tile("review", "Review queue", function() { jumpTo("ag-needs"); }), tile("active", "Agents active today", function() { go("team"); }), tile("speed", "Office speed to lead", function() { jumpTo("ag-perf"); }), tile("unassigned", "Unassigned leads", function() { try { window.localStorage.setItem("agClientScope", "team"); } catch (e) { /* ignore */ } state.seg = "clients"; go("clients"); }), d.gci && (d.gci.goal || d.gci.gci || d.gci.pending) ? gciTile(d.gci, "Office GCI vs goal") : null]); /* P5 */
    return h("div", { class: "tiles" }, [tile("unassigned", "Unassigned leads", function() { try { window.localStorage.setItem("agClientScope", "team"); } catch (e) { /* ignore */ } state.seg = "clients"; go("clients"); }), tile("speed", "Speed to lead", function() { jumpTo("ag-perf"); }),
      tile("leads", "New leads · " + (d.period_label || "this month").toLowerCase(), function() { jumpTo("ag-perf"); }), tile("closings", "Closing · 30 days", function() { state.tab = "clients"; state.seg = "deals"; state.clientId = null; state.dealId = null; render(); }), d.gci && (d.gci.goal || d.gci.gci || d.gci.pending) ? gciTile(d.gci, "Team GCI vs goal") : null]);
  }
  function perfSection(box, d, opts) {
    opts = opts || {};
    var rows = d.performance || [], tot = d.totals || {};
    if (!opts.noHead) secHead(box, "Agent performance", "Team page", function() { go("team"); });
    var seen = function(p) { return p.role === "owner" ? "Owner" : p.role === "lead" ? "Team lead" : "Member"; };
    var live = function(p) { return p.me ? "active now" : lastSeenText(p.last_seen_at); };
    var gciOn = !!d.has_gci, gciCell = function(p) { return p.gci_pct != null ? p.gci_pct + "%" : (p.gci ? amt(p.gci) : "—"); };
    var cards = h("div", { class: "list perf-cards" }, rows.map(function(p, i) {
      return h("div", { class: "agent" }, [h("div", { class: "name" }, [h("span", { style: "color:var(--ink);font-size:inherit;font-weight:600" }, (p.rank || (i + 1)) + ". " + (p.me ? "You" : p.name) + (opts.office && p.team ? " · " + p.team : "")), h("span", {}, seen(p) + " · " + live(p))]),
        h("div", { class: "nums" + (gciOn ? " six" : "") }, [h("div", {}, [h("b", {}, String(p.new_leads)), "New leads"]), h("div", {}, [h("b", { class: p.not_contacted ? " bad" : " ok" }, String(p.not_contacted)), "Not contacted"]), h("div", {}, [h("b", { class: p.speed_min != null && p.speed_min > 60 ? " bad" : "" }, speedText(p.speed_min)), "Speed"]), h("div", {}, [h("b", {}, String(p.showings)), "Showings"]), h("div", {}, [h("b", {}, String(p.under_contract)), "Under contract"]), gciOn ? h("div", {}, [h("b", {}, gciCell(p)), "GCI vs goal"]) : null])]);
    }));
    var tr = function(cells, cls) { return h("tr", { class: cls || null }, cells.map(function(c) { return h("td", { class: c.cls || null }, c.t); })); };
    var teamCol = !!(opts.office && rows.some(function(p) { return p.team; }));
    var table = h("div", { class: "list perf-table" }, h("table", { class: "tbl" }, [h("thead", {}, h("tr", {}, ["Agent"].concat(teamCol ? ["Team"] : []).concat(["New leads", "Not contacted", "Speed to lead", "Showings", "Under contract"]).concat(gciOn ? ["GCI vs goal"] : []).map(function(x) { return h("th", {}, x); }))),
      h("tbody", {}, rows.map(function(p) { return tr([{ t: (p.rank ? p.rank + ". " : "") + (p.me ? p.name + " (you)" : p.name) }].concat(teamCol ? [{ t: p.team || "" }] : []).concat([{ t: String(p.new_leads) }, { t: String(p.not_contacted), cls: p.not_contacted ? "bad" : "ok" }, { t: speedText(p.speed_min), cls: p.speed_min != null && p.speed_min > 60 ? "bad" : null }, { t: String(p.showings) }, { t: String(p.under_contract) }]).concat(gciOn ? [{ t: gciCell(p) + (showAmounts() && p.goal ? " · " + money(p.gci) + " of " + money(p.goal) : "") }] : [])); })
        .concat([tr([{ t: opts.office ? "Office" : "Team" }].concat(teamCol ? [{ t: "" }] : []).concat([{ t: String(tot.new_leads || 0) }, { t: String(tot.not_contacted || 0) }, { t: speedText(tot.speed_min) }, { t: String(tot.showings || 0) }, { t: String(tot.under_contract || 0) }]).concat(gciOn ? [{ t: tot.goal ? Math.round(100 * (tot.gci || 0) / tot.goal) + "%" + (showAmounts() ? " · " + money(tot.gci || 0) + " of " + money(tot.goal) : "") : amt(tot.gci || 0) }] : []), "total")]))]));
    if (gciOn) box.appendChild(h("div", { class: "row2", style: "margin:4px 0 2px" }, [h("span", { class: "note" }, "Ranked by GCI this year, then new leads."), amtToggle()]));
    box.appendChild(cards); box.appendChild(table);
    box.appendChild(h("div", { class: "note", style: "margin-top:6px" }, "New leads = clients created or handed over in the period, newsletter and Follow Up Boss imports excluded. Not contacted = no reply sent yet. Speed to lead = median time from a drafted first reply to its send from NRG Agent; calls and texts from a personal phone are not counted. Showings from ShowingTime. Under contract = deals Conditional or Firm."));
  }
  function speedText(m) { return m == null ? "—" : m < 60 ? m + " min" : m < 1440 ? Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0") : Math.round(m / 1440) + " d"; }
  function teamNeedsSection(box, d) {
    var rows = d.needs || [];
    secHead(box, "Needs the team lead", null);
    if (!rows.length) { box.appendChild(h("div", { class: "empty" }, "Nothing is waiting on you as the lead. Leads without a reply, deal deadlines, stale listings and unopened hand-overs show up here.")); return; }
    var list = h("div", { class: "list" }), more = rows.slice(6);
    rows.slice(0, 6).forEach(function(r) { list.appendChild(needRow(r)); });
    box.appendChild(list);
    if (more.length) { var mb = h("button", { class: "linkbtn", onclick: function() { more.forEach(function(r) { list.appendChild(needRow(r)); }); mb.remove(); } }, "Show " + more.length + " more"); box.appendChild(mb); }
  }
  function teamScheduleSection(box, d) {
    secHead(box, "Team schedule today", null);
    var items = d.schedule || [];
    if (!items.length) { box.appendChild(h("div", { class: "empty" }, "Nothing booked today across the team. Calendars show here once each teammate connects Outlook or Google under More.")); return; }
    box.appendChild(h("div", { class: "list" }, items.map(function(e) { return h("div", { class: "item" }, [h("span", { class: "due" + (e.all_day ? "" : " hot") }, e.all_day ? "all day" : e.start), h("div", { class: "grow" }, [h("div", { class: "t" }, e.title), h("div", { class: "sub" }, [h("span", { class: "who" }, e.who === "you" ? "You" : e.who), e.sub ? " · " + e.sub : null])])]); })));
  }
  function knowledgeSection(box, k) {
    k = k || {};
    secHead(box, "Team knowledge", "Edit", function() { go("team"); });
    box.appendChild(h("div", { class: "list" }, [
      h("button", { class: "item", onclick: function() { go("library"); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, "Team library · " + (k.library_count || 0) + (k.library_count === 1 ? " file" : " files")), h("div", { class: "sub" }, "Shared with every teammate already")])]),
      h("button", { class: "item", onclick: function() { go("team"); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, "Team facts and clauses"), h("div", { class: "sub" }, k.facts ? k.facts.slice(0, 90).replace(/\s+/g, " ") + (k.facts.length > 90 ? "…" : "") : "Not set yet. Office address, lawyer and lender contacts, standard clauses: every teammate's assistant uses them.")])])]));
  }
  function routingSection(box, r) {
    if (!r) return;
    secHead(box, "Lead routing", "Edit rules", function() { go("team"); });
    box.appendChild(h("div", { class: "list" }, (r.lines || []).map(function(l) { return h("div", { class: "item" }, [h("div", { class: "grow" }, [h("div", { class: "t" }, l.when), h("div", { class: "sub" }, l.to)])]); })));
  }
  function teamsSection(box, d) {
    if (!d.teams || !d.teams.length) return;
    secHead(box, "Teams at a glance", "Office report", function() { go("team"); });
    box.appendChild(h("div", { class: "list" }, d.teams.map(function(t) {
      return h("button", { class: "teamcard", onclick: function() { if (t.id) { setTodayPref("agTodayGroup", String(t.id)); setTodayPref("agTodayScope", "team"); render(); } } }, [h("span", { class: "t" }, t.name), h("span", { class: "sub" }, t.agents + (t.agents === 1 ? " agent" : " agents") + (t.lead ? " · lead " + t.lead.split(" ")[0] : "")),
        h("span", { class: "n" }, t.new_leads + " new leads · " + t.not_contacted + " not contacted · speed " + speedText(t.speed_min) + " · " + t.showings + " showings · " + t.under_contract + " under contract" + (t.goal || t.gci ? " · GCI " + (t.goal ? Math.round(100 * t.gci / t.goal) + "% of goal" : amt(t.gci)) : ""))]);
    })));
  }
  function auditSection(box, d) {
    if (!d.audit) return;
    secHead(box, "Audit log", "Full log", function() { go("team"); });
    if (!d.audit.length) { box.appendChild(h("div", { class: "empty" }, "No events yet.")); return; }
    box.appendChild(h("div", { class: "list audit" }, d.audit.map(function(e) { return h("div", { class: "item" }, [h("div", { class: "grow" }, [h("div", { class: "t" }, e.who + " · " + e.type.replace(/_/g, " ")), h("div", { class: "sub" }, (e.detail ? e.detail.slice(0, 80) + (e.detail.length > 80 ? "…" : "") + " · " : "") + sinceText(e.at))])]); })));
  }
  function drawTeamToday(view, d) {
    if (d.scope === "office") { drawOfficeToday(view, d); return; } /* P5 */
    view.appendChild(scopeRow(d));
    view.appendChild(h("div", { class: "hello" }, d.greeting));
    view.appendChild(h("p", { class: "summary" }, d.summary));
    view.appendChild(updatedLine("today"));
    view.appendChild(teamTiles(d));
    var tg = todayGrid(view, true);
    teamNeedsSection(tg.part("b", "ag-needs"), d);
    routingSection(tg.part("b", "ag-routing"), d.routing); /* P3 */
    perfSection(tg.part("a", "ag-perf"), d);
    teamScheduleSection(tg.part("a", "ag-schedule"), d);
    knowledgeSection(tg.part("b", "ag-knowledge"), d.knowledge);
    tg.grid._place();
  }
  function drawOfficeToday(view, d) {
    view.appendChild(scopeRow(d));
    view.appendChild(h("div", { class: "hello" }, d.greeting));
    view.appendChild(h("p", { class: "summary" }, d.summary));
    view.appendChild(updatedLine("today"));
    view.appendChild(teamTiles(d));
    var tg = todayGrid(view, true);
    var nb = tg.part("b", "ag-needs"); secHead(nb, "Needs the broker", null);
    if (!(d.needs || []).length) nb.appendChild(h("div", { class: "empty" }, "Nothing is waiting on you: the review queue is empty and every lead has a reply."));
    else { var list = h("div", { class: "list" }), more = d.needs.slice(8); d.needs.slice(0, 8).forEach(function(r) { list.appendChild(needRow(r)); }); nb.appendChild(list); if (more.length) { var mb = h("button", { class: "linkbtn", onclick: function() { more.forEach(function(r) { list.appendChild(needRow(r)); }); mb.remove(); } }, "Show " + more.length + " more"); nb.appendChild(mb); } }
    teamsSection(tg.part("a", "ag-teams"), d);
    perfSection(tg.part("a", "ag-perf"), d, { office: true });
    teamScheduleSection(tg.part("a", "ag-schedule"), d);
    routingSection(tg.part("b", "ag-routing"), d.routing);
    auditSection(tg.part("b", "ag-audit"), d);
    knowledgeSection(tg.part("b", "ag-knowledge"), d.knowledge);
    tg.grid._place();
  }
  function syncBadge() { var b = document.querySelector('.tab[data-tab="today"]'); if (!b) return; var old = b.querySelector(".badge"); if (old) old.remove(); if (state.todayCount > 0) b.appendChild(h("span", { class: "badge", "aria-label": state.todayCount + " things need you" }, String(state.todayCount))); }
  window.addEventListener("resize", function() { if (state.tab !== "today") return; var g = document.querySelector(".today"); if (g && g._place) g._place(); });
  function jumpTo(id) { var el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }
  function secHead(box, title, linkText, onLink) { box.appendChild(h("h2", { class: "sec sechead" }, [h("span", {}, title), linkText ? h("button", { class: "linkbtn", onclick: onLink }, linkText) : null])); }
  function tilesRow(d) {
    var t = d.tiles, tile = function(k, label, on) { var x = t[k] || { n: 0, sub: "" }; return h("button", { class: "tile", onclick: on }, [h("span", { class: "k" }, label), h("span", { class: "v" }, String(x.n)), h("span", { class: "s" }, x.sub || "")]); };
    return h("div", { class: "tiles" }, [tile("needs", "Needs you", function() { jumpTo("ag-needs"); }), tile("schedule", "Schedule", function() { jumpTo("ag-schedule"); }),
      tile("leads", "New leads · 7 days", function() { state.seg = "clients"; go("clients"); }), tile("closings", "Closing · 30 days", function() { state.tab = "clients"; state.seg = "deals"; state.clientId = null; state.dealId = null; render(); }), gciTile(d.gci, "GCI this year")]);
  }
  function needAct(r, btn, note) {
    var a = r.action || {}, show = function(t) { note.style.display = ""; note.textContent = t; };
    if (a.kind === "approval") {
      if (!window.confirm("Send this " + (a.mkind === "email" ? "email" : "text") + " to " + (a.to || "the client") + "?")) return;
      btn.disabled = true; show("Sending…");
      api("/api/approvals/" + a.id + "/send", {}).then(function(res) { if (res.ok) { toast("Sent."); render(); } else { btn.disabled = false; show(res.error || "Couldn't send."); } });
    } else if (a.kind === "task") {
      btn.disabled = true; api("/api/tasks/" + a.id, { status: "done" }).then(function(res) { if (res.ok) { toast("Done."); render(); } else { btn.disabled = false; show(res.error || "Couldn't update."); } });
    } else if (a.kind === "client") { state.tab = "clients"; state.seg = "clients"; state.clientId = a.id; render(); }
    else if (a.kind === "deal") { state.tab = "clients"; state.seg = "deals"; state.clientId = null; state.dealId = a.id; render(); }
    else if (a.kind === "review") { btn.disabled = true; show("Approving…"); api("/api/deals/" + a.id + "/review", { approved: true }).then(function(res) { if (res.ok) { toast(res.text || "Reviewed."); render(); } else { btn.disabled = false; show(res.error || "Couldn't approve."); } }); } /* P5 */
    else if (a.kind === "team") { go("team"); }
    else if (a.kind === "reassign") { if (!window.confirm("Move " + (a.name || "this lead") + " to the next agent? The drafted reply moves with them.")) return; btn.disabled = true; show("Moving…"); api("/api/team/reassign", { client_id: a.id }).then(function(res) { if (res.ok) { toast(res.text || "Moved."); render(); } else { btn.disabled = false; show(res.error || "Couldn't move it."); } }); } /* P3 */
    else if (a.kind === "nudge") { btn.disabled = true; show("Sending…"); api("/api/team/nudge", { user_id: a.user_id, text: a.text }).then(function(res) { if (res.ok) { show(res.text || "Sent."); toast(res.text || "Sent."); } else { btn.disabled = false; show(res.error || "Couldn't send."); } }); }
    else if (a.kind === "chat") { state.tab = "chat"; render(); send(a.text, null, null, null); }
    else jumpTo({ texts: "ag-texts", whatsapp: "ag-whatsapp", mail: "ag-inbox" }[a.kind] || "ag-needs");
  }
  /* 2026-12-07: the home a website inquiry is about (photo, address, price, MLS®, link to the listing page) */
  function leadHome(ls, url) {
    var facts = [ls.price ? "$" + Number(ls.price).toLocaleString("en-CA") : null, ls.beds != null ? ls.beds + " bd" : null, ls.baths != null ? ls.baths + " ba" : null].filter(Boolean).join(" · ");
    var kids = [ls.photo ? h("img", { src: ls.photo, alt: "", loading: "lazy" }) : null, h("div", { class: "grow" }, [h("div", { class: "t" }, (ls.address || "The listing") + (ls.city ? ", " + ls.city : "")), facts ? h("div", { class: "sub" }, facts) : null, h("div", { class: "sub", style: "font-family:var(--mono);font-size:12px" }, [ls.mls ? "MLS® " + ls.mls : null, url ? "Open the listing" : null].filter(Boolean).join(" · "))])];
    return url ? h("a", { class: "lead-home", href: url, target: "_blank", rel: "noopener" }, kids) : h("div", { class: "lead-home" }, kids);
  }
  function leadBlock(l) {
    var kids = [h("span", { class: "k" }, "The inquiry" + (l.source ? " · " + l.source : ""))];
    kids.push(h("div", { class: "sub" }, [l.request, l.at ? "came in " + sinceText(l.at) : null].filter(Boolean).join(" · ")));
    if (l.listing) kids.push(leadHome(l.listing, l.url));
    if (l.message) kids.push(h("div", { class: "body" }, l.message));
    return h("div", { class: "card", style: "margin-bottom:12px" }, kids);
  }
  /* The sheet behind a Needs-you row: everything about it and every action (send, edit, rework, already replied, dismiss; done, snooze, edit, delete; reply, archive) */
  function needSheet(r, d) {
    var a = r.action || {}, kind = a.kind, box = h("div", {}), note = h("div", { class: "note", role: "status", style: "margin-top:8px" });
    var fin = function(msg) { dismissSheet(); if (msg) toast(msg); fresh.today = { at: 0, json: null, url: null }; render(); };
    var openClient = a.client_id ? h("button", { class: "btn", onclick: function() { dismissSheet(); state.tab = "clients"; state.seg = "clients"; state.clientId = a.client_id; render(); } }, "Open client") : null;
    var gone = function(what) { box.appendChild(h("h3", {}, r.title)); box.appendChild(h("div", { class: "sheetnote" }, what + " Pull down on Today to refresh.")); box.appendChild(h("div", { class: "row-btns tap" }, [openClient])); return box; };
    if (kind === "approval") {
      var ap = (d.approvals || []).filter(function(x) { return x.id === a.id; })[0];
      if (!ap) return gone("This draft is no longer waiting.");
      var isMail = ap.kind === "email";
      box.appendChild(h("h3", {}, r.title));
      box.appendChild(h("div", { class: "sheetnote" }, (isMail ? "Email to " : ap.kind === "whatsapp" ? "WhatsApp to " : "Text to ") + (ap.to || "") + (ap.source ? " · from " + ap.source : "") + (ap.at ? " · drafted " + sinceText(ap.at) : "")));
      if (ap.lead) box.appendChild(leadBlock(ap.lead)); else if (ap.context) box.appendChild(h("div", { class: "quote" }, ap.context));
      var subjIn = isMail ? h("input", { type: "text", value: ap.subject || "", "aria-label": "Subject" }) : null;
      var bodyTa = h("textarea", { rows: "8", "aria-label": isMail ? "Message" : "Text" }); bodyTa.value = ap.body || "";
      if (subjIn) box.appendChild(h("div", { class: "field" }, [h("label", {}, "Subject"), subjIn]));
      box.appendChild(h("div", { class: "field" }, [h("label", {}, isMail ? "Message (edit it here if you like)" : "Text (edit it here if you like)"), bodyTa]));
      var changed = function() { return (subjIn && subjIn.value !== (ap.subject || "")) || bodyTa.value !== (ap.body || ""); };
      var save = function() { if (!changed()) return Promise.resolve({ ok: true }); var p = { body: bodyTa.value }; if (subjIn) p.subject = subjIn.value; return api("/api/approvals/" + ap.id + "/edit", p).then(function(res) { if (res.ok) { ap.subject = res.subject; ap.body = res.body; } return res; }); };
      var sendB = h("button", { class: "btn pri", onclick: function() {
        if (!window.confirm("Send this " + (isMail ? "email" : "message") + " to " + (ap.client || ap.to) + "?")) return;
        sendB.disabled = true; note.textContent = "Sending…";
        save().then(function(res) { if (!res.ok) { sendB.disabled = false; note.textContent = res.error || "Couldn't save your changes."; return; } return api("/api/approvals/" + ap.id + "/send", {}).then(function(r2) { if (r2.ok) fin("Sent."); else { sendB.disabled = false; note.textContent = r2.error || "Couldn't send."; } }); });
      } }, "Send");
      var saveB = h("button", { class: "btn", onclick: function() { saveB.disabled = true; save().then(function(res) { saveB.disabled = false; note.textContent = res.ok ? "Saved. It stays on Today until you send it." : (res.error || "Couldn't save."); if (res.ok) fresh.today = { at: 0, json: null, url: null }; }); } }, "Save changes");
      var reworkB = h("button", { class: "btn", onclick: function() { var ask = window.prompt("What should change in this draft?", ""); if (!ask || !ask.trim()) return; dismissSheet(); state.tab = "chat"; render(); send(ask.trim(), null, null, ap.id); } }, "Rework in chat");
      var handledB = h("button", { class: "btn", onclick: function() { if (!window.confirm("Mark this as already answered? The draft leaves Today and " + (ap.client || "the lead") + " counts as contacted.")) return; handledB.disabled = true; api("/api/approvals/" + ap.id + "/handled", { how: "marked as already replied on Today" }).then(function(res) { if (res.ok) fin("Marked as replied."); else { handledB.disabled = false; note.textContent = res.error || "Couldn't update."; } }); } }, "Already replied");
      var dismissB = h("button", { class: "btn danger", onclick: function() { if (!window.confirm("Dismiss this draft? Nothing is sent and it leaves Today.")) return; dismissB.disabled = true; api("/api/approvals/" + ap.id + "/dismiss", {}).then(function(res) { if (res.ok) fin("Dismissed."); else { dismissB.disabled = false; note.textContent = res.error || "Couldn't dismiss."; } }); } }, "Dismiss");
      box.appendChild(h("div", { class: "row-btns tap" }, [sendB, saveB, reworkB, handledB, dismissB, openClient]));
      box.appendChild(note);
      return box;
    }
    if (kind === "task") {
      var t = (d.overdue || []).concat(d.today || [], d.upcoming || [], d.undated || []).filter(function(x) { return x.id === a.id; })[0];
      if (!t) return gone("This to-do is no longer open.");
      box.appendChild(h("h3", {}, "To-do"));
      box.appendChild(h("div", { class: "sheetnote" }, [t.client ? "For " + t.client : null, t.due_date ? "due " + dueLabel(t) : "no date", t.source === "lead" ? "from a website lead" : t.source === "chat" ? "added in chat" : null].filter(Boolean).join(" · ")));
      var link = /https:\/\/\S+/.exec(t.notes || "");
      var titleIn = h("input", { type: "text", value: t.title || "", "aria-label": "Title" });
      var notesTa = h("textarea", { rows: "4", "aria-label": "Notes", placeholder: "Notes" }); notesTa.value = t.notes || "";
      var dateIn = h("input", { type: "date", value: t.due_date || "", "aria-label": "Due date" }), timeIn = h("input", { type: "time", value: t.due_time || "", "aria-label": "Due time" });
      box.appendChild(h("div", { class: "field" }, [h("label", {}, "Title"), titleIn]));
      box.appendChild(h("div", { class: "field" }, [h("label", {}, "Notes"), notesTa]));
      if (link) box.appendChild(h("div", { class: "sheetnote" }, h("a", { href: link[0], target: "_blank", rel: "noopener" }, "Open the link in the notes")));
      box.appendChild(h("div", { style: "display:flex;gap:10px" }, [h("div", { class: "field", style: "flex:1" }, [h("label", {}, "Due date"), dateIn]), h("div", { class: "field", style: "flex:1" }, [h("label", {}, "Time"), timeIn])]));
      var busy = false, upd = function(patch, msg) { if (busy) return; busy = true; note.textContent = "Saving…"; api("/api/tasks/" + t.id, patch).then(function(res) { busy = false; if (res.ok) fin(msg); else note.textContent = res.error || "Couldn't update."; }); };
      box.appendChild(h("div", { class: "row-btns tap" }, [
        h("button", { class: "btn pri", onclick: function() { upd({ status: "done" }, "Done."); } }, "Done"),
        h("button", { class: "btn", onclick: function() { if (!titleIn.value.trim()) { note.textContent = "Give it a title."; return; } upd({ title: titleIn.value.trim(), notes: notesTa.value, due_date: dateIn.value || "", due_time: timeIn.value || "" }, "Saved."); } }, "Save"),
        h("button", { class: "btn", onclick: function() { upd({ due_date: localDate(1) }, "Moved to tomorrow."); } }, "Tomorrow"),
        h("button", { class: "btn", onclick: function() { upd({ due_date: localDate(7) }, "Moved a week out."); } }, "Next week"),
        h("button", { class: "btn danger", onclick: function() { if (!window.confirm("Delete this to-do? This can't be undone.")) return; upd({ status: "deleted" }, "Deleted."); } }, "Delete"),
        openClient]));
      box.appendChild(note);
      return box;
    }
    if (kind === "texts") {
      var tx = (d.texts || []).filter(function(x) { return x.id === a.id; })[0];
      if (!tx) return gone("This text is no longer waiting.");
      box.appendChild(h("h3", {}, "Text from " + tx.client));
      box.appendChild(h("div", { class: "sheetnote" }, (tx.from || "") + (tx.at ? " · " + sinceText(tx.at) : "")));
      box.appendChild(h("div", { class: "quote" }, tx.body || ""));
      var tdone = h("button", { class: "btn", onclick: function() { tdone.disabled = true; api("/api/sms/" + encodeURIComponent(tx.id) + "/status", { status: "done" }).then(function(res) { if (res.ok) fin("Done."); else { tdone.disabled = false; note.textContent = res.error || "Couldn't update."; } }); } }, "Done, no reply needed");
      box.appendChild(h("div", { class: "row-btns tap" }, [h("button", { class: "btn pri", onclick: function() { dismissSheet(); state.tab = "chat"; render(); send("Reply to the text from " + tx.client, null, tx.id); } }, "Reply"), tdone, openClient]));
      box.appendChild(note);
      return box;
    }
    if (kind === "whatsapp") {
      var w = (d.whatsapp || []).filter(function(x) { return x.id === a.id; })[0];
      if (!w) return gone("This WhatsApp message is no longer waiting.");
      box.appendChild(h("h3", {}, "WhatsApp from " + w.client));
      box.appendChild(h("div", { class: "list" }, waRow(w, function() { fin("Done."); })));
      if (openClient) box.appendChild(h("div", { class: "row-btns tap", style: "margin-top:10px" }, [openClient]));
      return box;
    }
    if (kind === "mail") {
      var m = (d.inbox || []).filter(function(x) { return x.id === a.id; })[0];
      if (!m) return gone("This email is no longer in the list.");
      box.appendChild(h("h3", {}, "Email from " + (m.who || m.from_name || m.from_email)));
      box.appendChild(h("div", { class: "sheetnote" }, [m.from_email, m.received_at ? sinceText(m.received_at) : null, m.urgency ? m.urgency : null].filter(Boolean).join(" · ")));
      if (m.subject) box.appendChild(h("div", { class: "t", style: "margin-bottom:6px" }, m.subject));
      box.appendChild(h("div", { class: "quote" }, m.preview || m.what || ""));
      if (m.what && m.preview) box.appendChild(h("div", { class: "sheetnote" }, "In short: " + m.what));
      if (m.next_step) box.appendChild(h("div", { class: "sheetnote", style: "color:var(--teal)" }, "Next: " + m.next_step));
      var arcB = h("button", { class: "btn", onclick: function() { arcB.disabled = true; archiveMail([m.id], function() { fresh.today = { at: 0, json: null, url: null }; render(); }).then(function(res) { if (res.ok) fin("Archived."); else { arcB.disabled = false; note.textContent = "Couldn't archive. Try again."; } }); } }, "Archive");
      box.appendChild(h("div", { class: "row-btns tap" }, [h("button", { class: "btn pri", onclick: function() { dismissSheet(); state.tab = "chat"; render(); send("Reply to " + (m.from_name || m.from_email) + " about \"" + m.subject + "\"", m.id); } }, "Reply"), arcB, m.link ? h("a", { class: "btn", href: m.link, target: "_blank", rel: "noopener", style: "text-decoration:none" }, "Open in Outlook") : null, openClient]));
      box.appendChild(note);
      return box;
    }
    return gone("");
  }
  function needRow(r, d) {
    var note = h("div", { class: "note", role: "status", style: "width:100%;display:none" }), btn = null;
    if (r.action && r.action.kind !== "showings") btn = h("button", { class: "btn sm" + (r.tone === "red" ? " pri" : ""), onclick: function() { needAct(r, btn, note); } }, r.btn);
    var body = [h("div", { class: "t" }, r.title), h("div", { class: "sub" }, [h("span", { class: "word " + r.tone }, r.word), r.sub ? " · " + r.sub : null])];
    /* 2026-12-07: a tap on the row itself opens it in full (drafts, to-dos, texts, WhatsApp, emails) or goes where the button goes (clients, deals) */
    var k = r.action ? r.action.kind : null, sheetKinds = { approval: 1, task: 1, texts: 1, whatsapp: 1, mail: 1 }, navKinds = { client: 1, deal: 1, team: 1 };
    var grow = sheetKinds[k] && d ? h("button", { class: "needtap", "aria-label": "Open: " + r.title, onclick: function() { openSheet("need", needSheet(r, d), { label: r.title }); } }, body)
      : navKinds[k] ? h("button", { class: "needtap", "aria-label": "Open: " + r.title, onclick: function() { needAct(r, btn, note); } }, body) : h("div", { class: "grow" }, body);
    return h("div", { class: "item", style: "flex-wrap:wrap" }, [h("span", { class: "ndot " + r.tone }), grow, btn, note]);
  }
  function needsSection(box, d) {
    var rows = d.needs || [];
    secHead(box, "Needs you today", null);
    if (!rows.length) { box.appendChild(h("div", { class: "empty" }, "You're all caught up. New texts, replies, deadlines and overdue to-dos show up here.")); return; }
    var list = h("div", { class: "list" }), more = rows.slice(6);
    rows.slice(0, 6).forEach(function(r) { list.appendChild(needRow(r, d)); });
    box.appendChild(list);
    if (more.length) { var mb = h("button", { class: "linkbtn", onclick: function() { more.forEach(function(r) { list.appendChild(needRow(r, d)); }); mb.remove(); } }, "Show " + more.length + " more"); box.appendChild(mb); }
    box.appendChild(h("div", { class: "note", style: "margin-top:6px" }, "Tap a line to open it with every option: read and change a draft, mark it already replied or dismiss it; snooze, edit or delete a to-do."));
  }
  function scheduleSection(box, d) {
    secHead(box, "Today's schedule", null);
    var items = d.schedule || [];
    if (!items.length) { box.appendChild(h("div", { class: "empty" }, d.calendar_error ? "Couldn't read your calendar: " + d.calendar_error : d.calendar ? "Nothing booked today." : "Connect Outlook or Google under More to see your day here.")); return; }
    box.appendChild(h("div", { class: "list" }, items.map(function(e) { return h("div", { class: "item" }, [h("span", { class: "due" + (e.all_day ? "" : " hot") }, e.all_day ? "all day" : e.start), h("div", { class: "grow" }, [h("div", { class: "t" }, e.title), e.sub ? h("div", { class: "sub" }, e.sub) : null])]); })));
    if (d.calendar_error) box.appendChild(h("div", { class: "note" }, "Couldn't read your calendar: " + d.calendar_error));
  }
  function pipelineSection(box, d) {
    if (!d.pipeline || !d.pipeline.length) return;
    secHead(box, "Pipeline", "Clients", function() { state.seg = "clients"; go("clients"); });
    box.appendChild(h("div", { class: "strip" }, d.pipeline.map(function(p) {
      return h("button", { class: "stage", onclick: function() { state.tab = "clients"; state.seg = p.go === "deals" ? "deals" : "clients"; state.clientId = null; state.dealId = null; if (p.go === "deals") state.dealFilter = p.key === "closed" ? "closed" : "active"; render(); } }, [h("b", {}, String(p.n)), p.label]);
    })));
  }
  function buyersSection(box, d) {
    if (!d.buyers || !d.buyers.length) return;
    secHead(box, "Active buyers", "All", function() { state.seg = "clients"; go("clients"); });
    box.appendChild(h("div", { class: "list" }, d.buyers.map(function(b) { return h("button", { class: "item", onclick: function() { state.tab = "clients"; state.seg = "clients"; state.clientId = b.id; render(); } }, [h("div", { class: "grow" }, h("div", { class: "t" }, b.name)), h("span", { class: "word " + (b.tone || "grey") }, b.word)]); })));
  }
  function closingsSection(box, d) {
    if (!d.closings || !d.closings.length) return;
    secHead(box, "Closing soon", "Deals", function() { state.tab = "clients"; state.seg = "deals"; state.clientId = null; state.dealId = null; render(); });
    box.appendChild(h("div", { class: "list" }, d.closings.map(function(c) {
      var tone = c.status === "firm" ? "green" : c.status === "conditional" ? "amber" : "grey", when = c.when ? c.when.charAt(0).toUpperCase() + c.when.slice(1) : c.date;
      return h("button", { class: "item", onclick: function() { state.tab = "clients"; state.seg = "deals"; state.clientId = null; state.dealId = c.id; render(); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, when + " · " + (c.client || c.address || "deal")), h("div", { class: "sub" }, [c.client && c.address ? c.address : null, c.next_line].filter(Boolean).join(" · "))]), h("span", { class: "word " + tone }, c.status_label)]);
    })));
  }
  function touchSection(box, d) {
    var t = d.touch; if (!t || (!t.birthdays && !t.anniversaries && !t.past_quiet)) return;
    secHead(box, "Stay in touch", null);
    var parts = [];
    if (t.birthdays) parts.push(t.birthdays + (t.birthdays === 1 ? " birthday" : " birthdays") + " this week");
    if (t.anniversaries) parts.push(t.anniversaries + " home " + (t.anniversaries === 1 ? "anniversary" : "anniversaries"));
    if (t.past_quiet) parts.push(t.past_quiet + " past client" + (t.past_quiet === 1 ? "" : "s") + " quiet 90+ days");
    var kids = [h("div", { class: "body" }, parts.join(" · "))];
    (t.items || []).slice(0, 4).forEach(function(o) { kids.push(h("div", { class: "sub" }, o.name + " · " + (o.kind === "birthday" ? "birthday" : o.kind) + " " + o.when + (o.kind !== "birthday" && o.years ? " (" + o.years + " yr" + (o.years === 1 ? "" : "s") + ")" : ""))); });
    if ((t.items || []).length) kids.push(h("div", { class: "row-btns", style: "margin-top:4px" }, h("button", { class: "btn", onclick: function() { var names = t.items.slice(0, 3).map(function(o) { return o.name; }); state.tab = "chat"; render(); send("Draft a short check-in message for " + names.join(" and ") + " for their " + (t.items[0].kind === "birthday" ? "birthday" : "home anniversary") + ".", null, null, null); } }, "Draft a check-in")));
    box.appendChild(h("div", { class: "card" }, kids));
  }
  function drawToday(view, d) {
    if (!d.ok) { view.appendChild(h("div", { class: "msg err" }, d.error || "Couldn't load today.")); return; }
    if (d.needs_count != null) { state.todayCount = d.needs_count; syncBadge(); }
    if (d.team) { drawTeamToday(view, d); return; } /* P2 */
    view.appendChild(installBanner());
    view.appendChild(setupBanner());
    if ((d.team_size > 1 && d.owner) || d.lead_group) view.appendChild(scopeRow(d)); /* P2 + P5 */
    view.appendChild(h("div", { class: "hello" }, d.greeting));
    view.appendChild(h("p", { class: "summary" }, d.summary));
    view.appendChild(updatedLine("today"));
    var v2 = !!d.v2;
    if (v2 && d.tiles) view.appendChild(tilesRow(d));
    var tg = todayGrid(view, v2), grid = tg.grid, part = tg.part;
    var sec = function(box, title, items) {
      if (!items.length) return;
      box.appendChild(h("h2", { class: "sec" }, title));
      box.appendChild(h("div", { class: "list" }, items.map(function(t) { return taskRow(t); })));
    };
    if (v2) { needsSection(part("a", "ag-needs"), d); scheduleSection(part("a", "ag-schedule"), d); pipelineSection(part("b"), d); buyersSection(part("b"), d); closingsSection(part("b"), d); touchSection(part("b"), d); }
    if (d.assigned && d.assigned.length) {
      var asb = part("b");
      asb.appendChild(h("h2", { class: "sec" }, "Assigned to you"));
      asb.appendChild(h("div", { class: "list" }, d.assigned.map(function(a) { return h("button", { class: "item", onclick: function() { state.tab = "clients"; state.seg = "clients"; state.clientId = a.id; render(); } }, h("div", { class: "grow" }, [h("div", { class: "t" }, "Assigned to you: " + a.name + ", from " + a.from), h("div", { class: "sub" }, [a.kind ? a.kind.charAt(0).toUpperCase() + a.kind.slice(1) : null, a.areas, sinceText(a.assigned_at)].filter(Boolean).join(" · "))])); })));
    }
    if (!v2 && d.calendar) {
      var cb = part("a", "ag-schedule");
      cb.appendChild(h("h2", { class: "sec" }, "Calendar"));
      cb.appendChild(d.events.length ? h("div", { class: "list" }, d.events.map(eventRow)) : h("div", { class: "empty" }, d.calendar_error ? "Couldn't read your calendar: " + d.calendar_error : "Nothing booked today."));
    }
    var tdb = part("a", "ag-todos");
    sec(tdb, "Overdue", d.overdue); sec(tdb, "Today", d.today); sec(tdb, "Next 7 days", d.upcoming); sec(tdb, "No date", d.undated);
    if (d.approvals && d.approvals.length) {
      var apb = part("a", "ag-approvals");
      apb.appendChild(h("h2", { class: "sec" }, "Waiting for you"));
      apb.appendChild(h("div", { class: "list" }, d.approvals.map(function(a) {
        var note = h("span", { class: "note", role: "status" });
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
    if (d.whatsapp && d.whatsapp.length) { var wab = part("a", "ag-whatsapp"); wab.appendChild(h("h2", { class: "sec" }, "WhatsApp")); wab.appendChild(h("div", { class: "list" }, d.whatsapp.map(function(w) { return waRow(w, function() { render(); }); }))); } /* part 7 */
    if (d.sms) {
      var smb = part("a", "ag-texts");
      smb.appendChild(h("h2", { class: "sec" }, "Texts"));
      smb.appendChild(d.texts.length ? h("div", { class: "list" }, d.texts.map(function(t) { return textRow(t, function() { render(); }); })) : h("div", { class: "empty" }, "No new texts."));
    }
    if (d.outlook) inboxSection(part("a", "ag-inbox"), d.inbox.slice()); /* B10: Done / Archive / swipe / select, redrawn in place */
    if (d.followups.length) {
      var fub = part("b", "ag-followup");
      fub.appendChild(h("h2", { class: "sec" }, "Follow up"));
      fub.appendChild(h("div", { class: "list" }, d.followups.map(function(c) {
        return h("button", { class: "item", onclick: function() { state.tab = "clients"; state.clientId = c.id; render(); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, c.name), h("div", { class: "sub" }, (c.kind || "") + " · no contact since " + String(c.last_contact_at || c.created_at).slice(0, 10))])]);
      })));
    }
    if (!d.overdue.length && !d.today.length && !d.upcoming.length && !d.undated.length) {
      part("b").appendChild(h("div", { class: "card", style: "margin-top:16px" }, [h("span", { class: "k" }, "Try saying"), h("div", { class: "body" }, "Remind me to call the Hendersons Friday at 10.\nMet Priya Shah at the open house, buyer in Orleans, 600–700K, pre-approved.\nFinancing condition on 18 Elm is due Thursday 5 pm.")]));
    }
    grid._place();
  }

  /* ---------- clients ---------- */
  function renderClients(view) {
    if (state.clientId) { renderClientDetail(view, state.clientId); return; }
    if (state.seg === "deals" && state.dealId) { renderDealDetail(view, state.dealId); return; }
    var cached = fresh.clients.json ? JSON.parse(fresh.clients.json) : null;
    if (state.seg !== "deals" && cached && cached.scope === clientScope() && !!cached.archived === !!state.clientArch && (cached.view || "clients") === (state.clientArch ? "clients" : state.clientView || "clients")) { drawClients(view, cached); attachPull(view); setTimeout(function() { quietRefresh({ force: true }); }, 0); return; }
    if (state.seg === "deals") { drawClients(view, null); return; }
    view.appendChild(h("div", { class: "empty" }, "Loading…"));
    api(clientsUrl()).then(function(d) { if (screenKey() !== "clients") return; view.innerHTML = ""; if (d.ok) fresh.clients = { at: Date.now(), json: JSON.stringify(d) }; drawClients(view, d); attachPull(view); });
  }
  function clientScope() { var sc = "mine"; try { sc = window.localStorage.getItem("agClientScope") || "mine"; } catch (e) { sc = "mine"; } return sc === "team" && state.clientsOwner ? "team" : "mine"; }
  function clientsUrl(offset) { return "/api/clients?scope=" + clientScope() + (state.clientArch ? "&archived=1" : state.clientView === "subscribers" ? "&view=subscribers" : "") + (state.clientQ ? "&q=" + encodeURIComponent(state.clientQ) : "") + (offset ? "&offset=" + offset : ""); } /* part 8: subscribers view + paging */
  /* Clients · Deals segment, search, Updated line, Mine / Team (owners with teammates), the list. d = /api/clients reply (null on the Deals segment). */
  function drawClients(view, d) {
    /* segment: Clients · n / Deals · n (UX spec §1) */
    var segBtn = function(key, label) { return h("button", { class: "chip" + (state.seg === key ? " on" : ""), "aria-pressed": state.seg === key ? "true" : "false", onclick: function() { state.seg = key; state.dealId = null; render(); } }, label); };
    var cBtn = segBtn("clients", "Clients"), dBtn = segBtn("deals", "Deals");
    view.appendChild(h("div", { class: "chips", role: "group", "aria-label": "Clients or deals" }, [cBtn, dBtn]));
    api("/api/deals?filter=active").then(function(d) { if (d.ok && d.counts) dBtn.textContent = "Deals · " + d.counts.all; });
    if (state.seg === "deals") { api("/api/clients").then(function(x) { if (x.ok) cBtn.textContent = "Clients · " + (x.counts ? x.counts.mine : x.clients.length); }); renderDealsList(view); return; }
    var subView = state.clientView === "subscribers" && !state.clientArch, ph = subView ? "Search subscribers" : state.clientArch ? "Search archived clients" : "Search clients and subscribers";
    var q = h("input", { class: "search", type: "search", placeholder: ph, "aria-label": ph, style: "margin-top:10px", value: state.clientQ || "" });
    var scopeRow = h("div", {}), list = h("div", { style: "margin-top:12px" });
    var drawList = function(x) {
      scopeRow.innerHTML = ""; list.innerHTML = "";
      if (!x || !x.ok) { list.appendChild(h("div", { class: "msg err" }, (x && x.error) || "Couldn't load clients.")); return; }
      state.clientsOwner = !!((x.owner || x.lead) && x.team_size > 1); /* P5: a team lead sees their team's clients */
      var sc = x.scope || "mine";
      if (state.clientsOwner) scopeRow.appendChild(h("div", { class: "chips", role: "group", "aria-label": "Whose clients", style: "margin-top:8px" }, [["mine", "Mine · " + (x.counts.mine || 0)], ["team", "Team · " + (x.counts.team || 0)]].map(function(o) {
        return h("button", { class: "chip" + (sc === o[0] ? " on" : ""), "aria-pressed": sc === o[0] ? "true" : "false", onclick: function() { try { window.localStorage.setItem("agClientScope", o[0]); } catch (e) { /* ignore */ } api(clientsUrl()).then(function(y) { fresh.clients = { at: Date.now(), json: JSON.stringify(y) }; drawList(y); }); } }, o[1]);
      })));
      var rows = x.clients || [];
      if (!state.clientQ) cBtn.textContent = "Clients · " + (x.counts ? x.counts.mine : rows.length);
      /* item 10 (2026-11-29): archived clients have their own list, reached from the link under the list */
      var archLink = function() { var n = (x.counts && x.counts.archived) || 0; return state.clientArch ? h("button", { class: "linkbtn", style: "margin-top:6px", onclick: function() { state.clientArch = false; api(clientsUrl()).then(function(y) { fresh.clients = { at: Date.now(), json: JSON.stringify(y) }; drawList(y); }); } }, "‹ Back to clients")
        : n ? h("button", { class: "linkbtn", style: "margin-top:6px", onclick: function() { state.clientArch = true; api(clientsUrl()).then(function(y) { fresh.clients = { at: Date.now(), json: JSON.stringify(y) }; drawList(y); }); } }, "Archived · " + n) : null; };
      if (state.clientArch) list.appendChild(h("div", { class: "hintbox" }, "Archived clients. Open one to restore it."));
      /* part 8 (spec 2026-11-29 §3): newsletter subscribers sit in their own folder, reached from one row at the top */
      var reload = function() { api(clientsUrl()).then(function(y) { fresh.clients = { at: Date.now(), json: JSON.stringify(y) }; drawList(y); }); };
      var subs = (x.counts && x.counts.subscribers) || 0, inSubs = state.clientView === "subscribers" && !state.clientArch;
      if (inSubs) {
        var back = h("button", { class: "linkbtn", onclick: function() { state.clientView = "clients"; state.clientQ = ""; q.value = ""; q.placeholder = "Search clients and subscribers"; reload(); } }, "‹ Back to clients");
        list.appendChild(back); setTimeout(function() { try { back.focus(); } catch (e) { /* ignore */ } }, 0);
        list.appendChild(h("div", { class: "hintbox" }, "People on your Mailchimp newsletter. They become clients when they reach out or you make them one."));
      } else if (sc === "mine" && !state.clientQ && !state.clientArch && subs > 0) {
        list.appendChild(h("div", { class: "list", style: "margin-bottom:10px" }, h("button", { class: "item", style: "min-height:56px", "aria-label": "Newsletter subscribers, " + subs.toLocaleString("en-CA"), onclick: function() { state.clientView = "subscribers"; state.clientQ = ""; q.value = ""; q.placeholder = "Search subscribers"; reload(); } },
          [h("div", { class: "grow" }, [h("div", { class: "t" }, "Newsletter subscribers"), h("div", { class: "sub" }, subs.toLocaleString("en-CA") + " from Mailchimp")]), h("span", { class: "due", "aria-hidden": "true" }, "›")])));
      }
      if (!rows.length) { list.appendChild(h("div", { class: "empty" }, state.clientQ ? "No matches." : state.clientArch ? "Nobody is archived." : inSubs ? "No newsletter subscribers." : sc === "team" ? "Nobody on your team has clients yet." : "No clients yet. Tell NRG Agent about someone in Chat and they'll appear here.")); var al0 = archLink(); if (al0) list.appendChild(al0); return; }
      var rowOf = function(c) {
        var tagLine = String(c.tags || "").split(",").map(function(t) { return t.trim(); }).filter(function(t) { return t && t !== "Newsletter" && t !== "New"; }).join(", ");
        var sub = c.subscriber ? [tagLine, c.email].filter(Boolean).join(" · ") : (state.clientArch && c.archived_at ? ["archived " + String(c.archived_at).slice(0, 10)] : []).concat([c.kind, c.stage, c.areas]).filter(Boolean).join(" · ");
        var right = c.subscriber ? h("span", { class: "pill" + (c.consent_type === "none" ? " bad" : ""), style: "align-self:center;flex:none" }, c.consent_type === "none" ? "Unsubscribed" : "Subscriber") : c.holder ? h("span", { class: "due" }, c.holder.first) : c.source === "fub" ? h("span", { class: "due" }, "FUB") : null;
        return h("button", { class: "item", onclick: function() { state.clientId = c.id; state.clientFrom = inSubs ? "subscribers" : "clients"; render(); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, c.name), h("div", { class: "sub", style: "overflow-wrap:anywhere" }, sub)]), right]);
      };
      var listEl = h("div", { class: "list" }, rows.map(rowOf));
      list.appendChild(listEl);
      if (x.more) { var shown = rows.length, moreBtn = h("button", { class: "btn block", style: "margin-top:10px", onclick: function() { moreBtn.disabled = true; api(clientsUrl(shown)).then(function(y) { if (!y.ok) { moreBtn.disabled = false; return; } (y.clients || []).forEach(function(c) { listEl.appendChild(rowOf(c)); }); shown += (y.clients || []).length; if (y.more) moreBtn.disabled = false; else moreBtn.remove(); }); } }, "Show more"); list.appendChild(moreBtn); }
      var al = archLink(); if (al) list.appendChild(al);
    };
    var timer; q.addEventListener("input", function() { clearTimeout(timer); timer = setTimeout(function() { state.clientQ = q.value.trim(); api(clientsUrl()).then(function(y) { fresh.clients = { at: Date.now(), json: JSON.stringify(y) }; drawList(y); }); }, 250); });
    view.appendChild(q); view.appendChild(updatedLine("clients")); view.appendChild(scopeRow); view.appendChild(list); drawList(d);
  }
  function renderClientDetail(view, id) {
    view.appendChild(h("button", { class: "back", onclick: function() { state.clientId = null; render(); } }, state.clientFrom === "subscribers" ? "‹ Subscribers" : "‹ All clients")); /* part 8: back to the view the person came from */
    var box = h("div", {}, h("div", { class: "empty" }, "Loading…"));
    view.appendChild(box);
    api("/api/clients/" + id).then(function(d) {
      box.innerHTML = "";
      if (!d.ok) { box.appendChild(h("div", { class: "msg err" }, d.error || "Not found.")); return; }
      var c = d.client;
      if (c.archived_at) box.appendChild(h("div", { class: "hintbox" }, "Archived " + String(c.archived_at).slice(0, 10) + ". Not on your Clients list, Today or listing alerts."));
      box.appendChild(h("div", { class: "hello" }, c.name));
      box.appendChild(h("div", {}, [c.kind ? h("span", { class: "pill" }, c.kind) : null, c.stage ? h("span", { class: "pill" }, c.stage) : null, c.areas ? h("span", { class: "pill" }, c.areas) : null, c.budget ? h("span", { class: "pill" }, c.budget) : null,
        h("span", { class: "pill " + (c.consent_type === "express" ? "ok" : "warn") }, "CASL: " + (c.consent_type || "unknown"))]));
      if (d.team && d.team.team_size > 1) box.appendChild(ownerRow(c, d.team, function() { fresh.clients.json = null; render(); })); /* Q2 hand-over */
      var subCard = clientSubscriberCard(c, d); if (subCard) box.appendChild(subCard); /* part 8 A */
      box.appendChild(clientDupCard(c)); /* part 8 B */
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
      if (c.phone) { var waNote = h("span", { class: "note", role: "status" }); var waSet = function(v) { api("/api/whatsapp/consent", { client_id: c.id, consent: v }).then(function(r) { waNote.textContent = r.ok ? "Saved." : (r.error || "Couldn't save."); if (r.ok) { c.wa_consent = v; } }); }; /* part 7 */
        box.appendChild(h("div", { class: "row-btns", style: "align-items:center;margin-top:6px" }, [h("span", { class: "pill " + (c.wa_consent === "express" ? "ok" : c.wa_consent === "none" ? "bad" : "") }, "WhatsApp consent: " + (c.wa_consent || "not recorded")),
          c.wa_consent !== "express" ? h("button", { class: "btn", onclick: function() { if (window.confirm(c.name + " agreed to get WhatsApp messages from you?")) waSet("express"); } }, "They agreed to WhatsApp") : h("button", { class: "btn", onclick: function() { waSet("none"); } }, "Stop WhatsApp"), waNote])); }
      if (c.consent_note) { box.appendChild(h("h2", { class: "sec" }, "Consent record")); box.appendChild(h("div", { class: "card" }, h("div", { class: "body" }, c.consent_note + (c.consent_at ? " (" + String(c.consent_at).slice(0, 10) + ")" : "")))); }
      if (d.deals && d.deals.length) { box.appendChild(h("h2", { class: "sec" }, "Deals")); box.appendChild(h("div", { class: "list" }, d.deals.map(function(x) { return dealRow(x, c.name, c.id); }))); }
      if (d.documents && d.documents.length) { box.appendChild(h("h2", { class: "sec" }, "Documents")); box.appendChild(h("div", { class: "list" }, d.documents.map(function(doc) { return docRow(doc); }))); }
      box.appendChild(h("h2", { class: "sec" }, "To-dos"));
      box.appendChild(d.tasks.length ? h("div", { class: "list" }, d.tasks.map(function(t) { return taskRow(t); })) : h("div", { class: "empty" }, "None."));
      box.appendChild(h("h2", { class: "sec" }, "Notes"));
      box.appendChild(d.notes.length ? h("div", { class: "list" }, d.notes.map(function(n) { return h("div", { class: "item" }, h("div", { class: "grow" }, [h("div", { class: "body", style: "white-space:pre-wrap" }, n.text), h("div", { class: "sub" }, String(n.created_at).slice(0, 10))])); })) : h("div", { class: "empty" }, "None yet."));
      box.appendChild(h("button", { class: "btn block", style: "margin-top:16px", onclick: function() { state.tab = "chat"; render(); var ta = document.getElementById("chatInput"); if (ta) { ta.value = "About " + c.name + ": "; ta.focus(); } } }, "Ask NRG Agent about " + c.name.split(" ")[0]));
      box.appendChild(clientArchiveRow(c));
    });
  }
  /* part 8 A: a newsletter-only person: what they are, and Make a client (kind picker -> POST /api/clients/<id>/kind) */
  function clientSubscriberCard(c, d) {
    if (c.kind !== "subscriber") return null;
    var since = String((/on (\d{4}-\d{2}-\d{2})/.exec(c.consent_note || "") || [])[1] || c.created_at || "").slice(0, 10);
    var sel = h("select", { "aria-label": "Kind of client", style: "min-height:44px" }, ["lead", "buyer", "seller", "buyer and seller", "landlord", "tenant", "investor", "past client", "sphere"].map(function(k) { return h("option", { value: k }, k); }));
    var note = h("span", { class: "note", role: "status" });
    return h("div", { class: "card" }, [h("span", { class: "pill" + (c.consent_type === "none" ? " bad" : "") }, (c.consent_type === "none" ? "Unsubscribed newsletter subscriber" : "Newsletter subscriber") + (since ? " · since " + since : "")),
      h("div", { class: "sub" }, "On your Mailchimp newsletter, not a client yet. Make them one to see them in Clients, Today and listing alerts."),
      h("div", { class: "row-btns", style: "align-items:center" }, [sel, h("button", { class: "btn pri", onclick: function(ev) { var b = ev.currentTarget; b.disabled = true; api("/api/clients/" + c.id + "/kind", { kind: sel.value }).then(function(r) { if (!r.ok) { b.disabled = false; note.textContent = r.error || "Couldn't change it."; return; } fresh.clients.json = null; state.clientFrom = "clients"; toast(r.text || "Done."); render(); }); } }, "Make a client"), note])]);
  }
  /* part 8 B: possible duplicates (same full name, different email) and the merge sheet; nothing merges without the Merge tap */
  function clientDupCard(c) {
    var box = h("div", {});
    api("/api/clients/" + c.id + "/duplicates").then(function(r) {
      if (!r.ok) return;
      var list = (r.candidates || []).filter(function(x) { return x.suggest || c.kind === "subscriber"; });
      list.forEach(function(x) {
        var sheet = h("div", {}), note = h("div", { class: "sub", role: "status" });
        var open = function() {
          sheet.innerHTML = "";
          if (x.blocked) { sheet.appendChild(h("div", { class: "msg err" }, x.blocked)); return; }
          var row = function(label, a, b) { return h("tr", {}, [h("td", {}, label), h("td", {}, a || "–"), h("td", {}, b || "–")]); };
          sheet.appendChild(h("table", { style: "width:100%;font-size:13px" }, [h("tr", {}, [h("td", {}, ""), h("td", {}, h("b", {}, "This one")), h("td", {}, h("b", {}, "The other"))]), row("Name", c.name, x.name), row("Email", c.email, x.email), row("Phone", c.phone, x.phone), row("Kind", c.kind, x.kind), row("From", c.source, x.source)]));
          sheet.appendChild(h("div", { class: "sub" }, "A real client is kept over a subscriber, then the one linked to Follow Up Boss, then the older record. To-dos, notes, deals, documents and texts move to it; the other email and phone are kept so imports find it. Consent: if either says none, none wins. Mailchimp and Follow Up Boss are not changed."));
          sheet.appendChild(h("div", { class: "row-btns", style: "align-items:center" }, [h("button", { class: "btn pri", onclick: function(ev) { var b = ev.currentTarget; if (!window.confirm("Merge " + c.name + " and " + x.name + " into one client? This can't be undone in the app.")) return; b.disabled = true;
            api("/api/clients/" + c.id + "/merge", { other_id: x.id, confirm: true }).then(function(m) { if (!m.ok) { b.disabled = false; note.textContent = m.error || "Couldn't merge."; return; } fresh.clients.json = null; state.clientId = m.kept_id; toast(m.text || "Merged."); render(); }); } }, "Merge"), note]));
        };
        box.appendChild(h("div", { class: "card" }, [h("span", { class: "k" }, x.strength === "likely" ? "Likely the same person" : "Possible duplicate"), h("div", { class: "t" }, x.name), h("div", { class: "sub" }, [x.email, x.subscriber ? "Subscriber" : x.kind].filter(Boolean).join(" · ")),
          h("div", { class: "row-btns" }, h("button", { class: "btn", onclick: open }, "Review")), sheet]));
      });
    });
    return box;
  }
  /* item 10 (2026-11-29): Archive (default, Undo in the toast) / Restore / Delete permanently (archived only, with a confirm) */
  function clientArchiveRow(c) {
    var note = h("div", { class: "sub", role: "status" });
    var post = function(what, body) { return api("/api/clients/" + c.id + "/" + what, body || {}); };
    var after = function() { fresh.clients.json = null; };
    var kids = [];
    if (!c.archived_at) kids.push(h("button", { class: "btn", onclick: function(ev) {
      var b = ev.currentTarget; b.disabled = true;
      post("archive").then(function(r) {
        if (!r.ok) { b.disabled = false; note.textContent = r.error || "Couldn't archive."; return; }
        after(); state.clientId = null; render();
        toast(c.name + " archived.", function() { post("unarchive").then(function() { after(); state.clientId = c.id; render(); }); });
      });
    } }, "Archive client"));
    else {
      kids.push(h("button", { class: "btn pri", onclick: function(ev) { var b = ev.currentTarget; b.disabled = true; post("unarchive").then(function(r) { if (!r.ok) { b.disabled = false; note.textContent = r.error || "Couldn't restore."; return; } after(); toast(c.name + " is back in your clients."); render(); }); } }, "Restore"));
      kids.push(h("button", { class: "btn danger", onclick: function(ev) {
        if (!window.confirm("Delete " + c.name + " permanently? Their notes and listing alerts go too; to-dos and documents stay. This can't be undone.")) return;
        var b = ev.currentTarget; b.disabled = true;
        post("delete", { confirm: true }).then(function(r) { if (!r.ok) { b.disabled = false; note.textContent = r.error || "Couldn't delete."; return; } after(); state.clientId = null; render(); toast(r.text || "Deleted."); });
      } }, "Delete permanently"));
    }
    return h("div", {}, [h("div", { class: "arch-actions" }, kids), note]);
  }

  /* ---------- more ---------- */
  /* Connections the server models come from /api/connections (with live status); these are the ones still on the roadmap. */
  var LATER_CONNECTIONS = [["Canva", "launch"], ["Instagram and Facebook", "launch"], ["Slack", "launch"], ["Todoist, Notion, To Do", "launch"]];
  function stageText(stage) { return stage === "next" ? "Coming next" : stage === "beta" ? "In the beta" : "By launch"; }
  var CONNECTABLE = { microsoft: "/api/connect/microsoft", google: "/api/connect/google" };
  var SETUP_KINDS = { fub: "fub", mailchimp: "mailchimp", twilio: "sms", website: "website", simplyrets: "feed", library: "library" };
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
    if (on && c.kind === "google" && /reconnect to enable Gmail sending/.test(c.account || "")) right = h("button", { class: "btn pri", onclick: function() { window.location.href = CONNECTABLE.google; } }, "Reconnect");
    if (c.kind === "google") { var gsub = on ? (c.account ? "Connected as " + c.account : "Connected") : err ? (c.error || "Reconnect to continue.") : null; return h("div", { class: "item" }, [h("span", { class: "status-dot" + (on ? " on" : "") }), h("div", { class: "grow" }, [h("div", { class: "t" }, c.label), gsub ? h("div", { class: "sub" }, gsub) : null, h("div", { class: "sub" }, "NRG Agent will see your calendar events, add the ones you approve, and send the emails you approve from your Gmail. It never reads your inbox.")]), right]); } /* parts 4-5: what Google access is for, shown before the Connect tap */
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
  /* P4: the agent's own GCI goal for the year, and where they stand */
  function goalCard() {
    var card = h("div", { class: "card" }, h("div", { class: "empty" }, "Loading…"));
    api("/api/goals").then(function(g) {
      card.innerHTML = "";
      if (!g.ok) { card.appendChild(h("div", { class: "sub" }, g.error || "")); return; }
      var inp = h("input", { class: "money", type: "number", inputmode: "numeric", min: "0", step: "1000", id: "gciGoal", placeholder: "0", "aria-label": "GCI goal for " + g.year }); if (g.goal) inp.value = String(g.goal);
      var note = h("div", { class: "note", role: "status" });
      var save = h("button", { class: "btn pri", onclick: function() { save.disabled = true; note.textContent = "Saving…"; api("/api/settings", { gci_goal: { year: g.year, amount: Number(inp.value) || 0 } }).then(function(x) { save.disabled = false; note.textContent = x.ok ? "Saved. Today shows your pace against it." : (x.error || "Couldn't save."); if (x.ok) state.user.settings = x.settings; }); } }, "Save goal");
      card.appendChild(h("div", { class: "body" }, ["GCI so far in " + g.year + ": ", h("b", {}, amt(g.gci)), g.closed_deals ? " from " + g.closed_deals + " closed deal" + (g.closed_deals === 1 ? "" : "s") : "", g.pending ? ", " + amt(g.pending) + " pending" : "", g.goal && g.pace && g.pace.label ? " · " + g.pace.label : "", " ", amtToggle()]));
      card.appendChild(h("div", { class: "sub" }, "Your gross commission goal for " + g.year + ", before the brokerage split. Set the commission on each deal's page; closed deals count."));
      card.appendChild(h("div", { class: "row-btns", style: "align-items:center" }, [h("span", { class: "sub" }, "$"), inp, save])); card.appendChild(note);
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
    var reco = h("input", { id: "pReco", value: u.reco_number || "", autocomplete: "off", placeholder: "RECO registration number" });
    var bLegal = h("input", { id: "pBLegal", value: u.brokerage_legal || "", autocomplete: "off", placeholder: "Legal name as it goes on forms" });
    var bAddr = h("input", { id: "pBAddr", value: u.brokerage_address || "", autocomplete: "off", placeholder: "Street, city, province, postal code" });
    var bPhone = h("input", { id: "pBPhone", value: u.brokerage_phone || "", autocomplete: "off", inputmode: "tel", placeholder: "Brokerage phone" });
    var saved = h("span", { class: "note" });
    view.appendChild(h("div", { class: "card" }, [
      h("div", { class: "field" }, [h("label", { for: "pName" }, "Name"), name]),
      h("div", { class: "field" }, [h("label", { for: "pBrk" }, "Brokerage"), brk]),
      h("div", { class: "field" }, [h("label", { for: "pReco" }, "RECO registration number"), reco]),
      h("div", { class: "field" }, [h("label", { for: "pBLegal" }, "Brokerage legal name (for forms)"), bLegal]),
      h("div", { class: "field" }, [h("label", { for: "pBAddr" }, "Brokerage address"), bAddr]),
      h("div", { class: "field" }, [h("label", { for: "pBPhone" }, "Brokerage phone"), bPhone]),
      h("div", { class: "row-btns", style: "align-items:center" }, [h("button", { class: "btn pri", onclick: function() { api("/api/profile", { name: name.value, brokerage: brk.value, reco_number: reco.value, brokerage_legal: bLegal.value, brokerage_address: bAddr.value, brokerage_phone: bPhone.value }).then(function(d) { if (d.ok) { u.name = name.value; u.brokerage = brk.value; u.reco_number = reco.value; u.brokerage_legal = bLegal.value; u.brokerage_address = bAddr.value; u.brokerage_phone = bPhone.value; saved.textContent = "Saved"; } }); } }, "Save"), saved]),
      h("div", { class: "sub" }, u.email + (u.tenant && u.tenant.name !== u.email ? " · " + u.tenant.name + (u.tenant.role === "owner" ? " (owner)" : "") : ""))
    ]));
    view.appendChild(h("button", { class: "item", style: "margin-top:8px;border:1px solid var(--line);border-radius:14px", onclick: function() { state.brand = null; go("brand"); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, "Brand and signature"), h("div", { class: "sub" }, (u.signature === "unset" ? "Set up your email signature" : "Signature " + (u.signature === "none" ? "off" : "on")) + " · logo, colours, fonts, brand kit, app icon")]), h("span", { class: "due" }, "Open")]));
    view.appendChild(h("button", { class: "item", style: "margin-top:8px;border:1px solid var(--line);border-radius:14px", onclick: function() { go("docs"); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, "Documents"), h("div", { class: "sub" }, "PDFs, Word, slides and CMAs NRG Agent made for you")]), h("span", { class: "due" }, "Open")]));
    view.appendChild(h("button", { class: "item", style: "margin-top:8px;border:1px solid var(--line);border-radius:14px", onclick: function() { go("library"); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, "Library"), h("div", { class: "sub" }, "Your guides, forms and checklists, ready to attach")]), h("span", { class: "due" }, "Open")]));
    if (state.setup && state.setup.owner && state.setup.seats && state.setup.seats.max > 1) view.appendChild(h("button", { class: "item", style: "margin-top:8px;border:1px solid var(--line);border-radius:14px", onclick: function() { go("team"); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, "Team"), h("div", { class: "sub" }, state.setup.seats.used + " of " + state.setup.seats.included + " seats · invite, rename, remove")]), h("span", { class: "due" }, "Open")]));
    view.appendChild(h("h2", { class: "sec" }, "Your plan"));
    view.appendChild(planCard());
    view.appendChild(h("button", { class: "item", onclick: function() { openSetup(null); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, "Set-up checklist"), h("div", { class: "sub" }, state.setup ? state.setup.done + " of " + state.setup.total + " done" : "Connections, texting number, MLS® feed, team")]), h("span", { class: "due" }, "Open")]));
    view.appendChild(h("h2", { class: "sec" }, "Notifications"));
    view.appendChild(notificationsCard());
    view.appendChild(h("h2", { class: "sec" }, "Morning brief"));
    view.appendChild(briefCard());
    view.appendChild(h("h2", { class: "sec" }, "Yearly goal"));
    view.appendChild(goalCard()); /* P4 */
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
    view.appendChild(h("h2", { class: "sec" }, "Autopilot"));
    var ap = h("input", { type: "checkbox", id: "apAfter" }); ap.checked = !!(u.settings && u.settings.autopilot_after_hours);
    var apNote = h("span", { class: "note" });
    ap.onchange = function() { api("/api/settings", { autopilot_after_hours: ap.checked }).then(function(d) { if (d.ok) { u.settings = d.settings; apNote.textContent = ap.checked ? "On: between 9 pm and 8 am the first reply to a new web lead goes out by itself." : "Off: every reply waits for your tap."; } }); };
    view.appendChild(h("div", { class: "card" }, [
      h("div", { class: "body" }, "Does on its own: to-dos, notes, client records and drafts.\nAsks first: anything a client would see.\nAlways asks: posts, ads and bulk messages.\nNever: signing, offers or money."),
      h("label", { for: "apAfter", style: "display:flex;gap:10px;align-items:center;margin-top:6px" }, [ap, h("span", {}, "Send the first reply to a new web lead by itself after 9 pm")]),
      h("div", { class: "sub" }, "It goes out only to leads who wrote in through your site, never to anyone whose consent is none, and it is logged. Follow-up steps your account owner sets to send by themselves are the only other automatic client messages."), apNote
    ]));
    view.appendChild(h("button", { class: "item", style: "margin-top:8px;border:1px solid var(--line);border-radius:14px", onclick: function() { location.href = "/forms"; } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, "Checklists and forms"), h("div", { class: "sub" }, "Branded buyer and seller checklists and a dream home questionnaire for your clients")]), h("span", { class: "due" }, "Open")])); /* ONBOARD-B6 */
    view.appendChild(h("button", { class: "item", style: "margin-top:8px;border:1px solid var(--line);border-radius:14px", onclick: function() { location.href = "/import-dates"; } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, "Import birthdays"), h("div", { class: "sub" }, "Birthdays and home anniversaries from a spreadsheet, for your brief and Today")]), h("span", { class: "due" }, "Open")])); /* ONBOARD-B5 */
    if (u.tenant && u.tenant.role === "owner") view.appendChild(h("button", { class: "item", style: "margin-top:8px;border:1px solid var(--line);border-radius:14px", onclick: function() { location.href = "/follow-ups"; } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, "Follow-ups"), h("div", { class: "sub" }, "Steps after the first reply to a new lead: drafts on Today or sent by themselves, stopped by any reply")]), h("span", { class: "due" }, "Open")])); /* ONBOARD-B4 */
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
        h("a", { class: "btn", href: "/api/account/export?format=zip", download: "" }, u.tenant && u.tenant.role === "owner" ? "Export account data (ZIP)" : "Export my data (ZIP)"), /* part 2: CSV + JSON + document files; owner = whole account */
        h("button", { class: "btn", style: "color:var(--red)", onclick: function() {
          var typed = window.prompt("This deletes your NRG Agent account and all its data" + (u.tenant && u.tenant.role === "owner" ? ", including teammates," : "") + " and cannot be undone. Type your email address to confirm:");
          if (typed === null) return;
          delNote.textContent = "Deleting…";
          api("/api/account/delete", { confirm: typed.trim() }).then(function(d) { if (d.ok) { state.user = null; state.access = null; state.setup = null; state.messages = []; render(); window.alert("Your account has been deleted. Thank you for trying NRG Agent."); } else delNote.textContent = d.error || "Couldn't delete."; });
        } }, "Delete my account")]), delNote]));
    view.appendChild(h("button", { class: "btn block", style: "margin-top:20px", onclick: function() { api("/api/auth/logout", {}).then(function() { state.user = null; state.messages = []; render(); }); } }, "Sign out"));
    view.appendChild(h("p", { class: "note", style: "margin-top:14px;text-align:center" }, "NRG Agent · by NRGTech"));
  }

  /* ---------- Documents (2026-11-10) ---------- */
  var FORMAT_LABEL = { pdf: "PDF", docx: "Word", pptx: "PowerPoint", html: "Web page" };
  function kb(n) { return n > 900000 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB"; }
  /* ---------- Deals (Phase 1, 2026-11-20; UX spec _team/reports/2026-11-20-forms-ux-spec.md): second segment of Clients, deal page, fill page ---------- */
  var DEAL_GUARD = "NRG Agent never signs or sends an offer by itself. It prepares; you review and tap Send.";
  var DEAL_EMPTY = { active: "No active deals. Say \"offer on 18 Elm for Priya at 815\" in Chat and NRG Agent starts the record.", waiting: "Nothing out for signature.", closed: "Nothing closed yet.", all: "No deals yet. Tell me about an offer or a listing agreement and I'll start one." };
  function pill(text, cls) { return h("span", { class: "pill" + (cls ? " " + cls : "") }, text); }
  function openDeal(id, from, fromClientId) { state.dealId = id; state.dealFrom = from || null; state.dealFromClient = fromClientId || null; state.clientId = null; state.tab = "clients"; state.seg = "deals"; render(); }
  /* back from a deal page goes to where it was opened from: chat, the client's page, or the Deals list */
  function dealBack() { var cid = state.dealFromClient; state.dealId = null; if (state.dealFrom === "chat") { go("chat"); return; } state.dealFrom = null; state.dealFromClient = null; if (cid) { state.seg = "clients"; state.clientId = cid; } render(); }
  function openFill(id, focus, from) { state.dealId = id; state.fillFocus = focus || null; if (from) state.dealFrom = from; state.tab = "dealfill"; render(); }
  function chatWith(text) { go("chat"); setTimeout(function() { var ta = document.getElementById("chatInput"); if (ta) { ta.value = text; ta.focus(); } }, 60); }
  function focusBack(view) { setTimeout(function() { var b = view.querySelector(".back"); if (b) b.focus(); }, 30); }
  function dealRow(d, from, fromClientId) {
    var lead = [d.kind_label, d.parties_label || d.client].filter(Boolean).join(" · ");
    return h("button", { class: "item", onclick: function() { openDeal(d.id, from, fromClientId); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, d.title || d.address), h("div", { class: "sub" }, [lead, d.next_line ? h("span", { class: d.next_overdue ? "due hot" : d.next_hot ? "due" : "" }, (lead ? " · " : "") + d.next_line) : null])]), pill(d.status_label, d.pill)]);
  }
  function dealPills(d) { return [d.parties_pill || d.client ? pill(d.parties_pill || d.client) : null, pill(d.status_label, d.pill), d.price_label ? pill(d.price_label) : null, d.mls ? pill("MLS® " + d.mls) : null]; }
  function dealCard(c) {
    var d = c.deal, miss = d.missing || [], missText = miss.slice(0, 5).join(", ") + (miss.length > 5 ? " and " + (miss.length - 5) + " more" : "");
    var kids = [h("span", { class: "k" }, (c.form_type ? "Form checklist · " + (c.form_title || c.form_type) : (c.updated ? "Deal updated" : "Deal saved") + " · " + d.kind_label)), h("div", { class: "t" }, d.address), h("div", {}, dealPills(d)),
      h("div", { class: "sub" }, d.facts_filled + " of " + d.facts_total + " facts on file" + (miss.length ? " · " + miss.length + " missing: " + missText : " · nothing missing"))];
    if (c.form_type) {
      var fm = c.form_missing || [];
      kids.push(h("div", { class: "body" }, fm.length ? "The " + (c.form_title || "form").replace(/ \(OREA.*$/, "") + " still needs " + fm.length + (fm.length === 1 ? " line: " : " lines: ") + fm.slice(0, 5).join(", ") + (fm.length > 5 ? " and " + (fm.length - 5) + " more" : "") + "." : "Every line of the " + (c.form_title || "form").replace(/ \(OREA.*$/, "") + " has a value. You still review each one on the form."));
      if (c.doc_error) kids.push(h("div", { class: "sub" }, "Deal sheet not made: " + c.doc_error));
    }
    kids.push(h("div", { class: "row-btns tap", style: "align-items:center" }, [h("button", { class: "btn pri", onclick: function() { openDeal(d.id, "chat"); } }, "Open deal"), miss.length ? h("button", { class: "btn", onclick: function() { openFill(d.id, null, "chat"); } }, "Fill in the rest") : null,
      c.doc ? docLink("btn", c.doc, "Open deal sheet") : null, c.doc ? h("a", { class: "btn", href: c.doc.download, download: c.doc.name, style: "text-decoration:none" }, "Download") : null]));
    if (c.form_type) kids.push(h("div", { class: "sub" }, DEAL_GUARD));
    return h("div", { class: "card" }, kids);
  }
  /* Clients tab, seg = "deals" */
  function renderDealsList(view) {
    var filters = [["active", "Active"], ["waiting", "Waiting on signatures"], ["closed", "Closed"], ["all", "All"]];
    state.dealFilter = state.dealFilter || "active";
    view.appendChild(h("div", { class: "chips", role: "group", "aria-label": "Filter deals", style: "margin-top:8px" }, filters.map(function(f) { return h("button", { class: "chip" + (state.dealFilter === f[0] ? " on" : ""), "aria-pressed": state.dealFilter === f[0] ? "true" : "false", onclick: function() { state.dealFilter = f[0]; render(); } }, f[1]); })));
    var list = h("div", { style: "margin-top:12px" }, h("div", { class: "empty" }, "Loading…"));
    view.appendChild(list);
    api("/api/deals?filter=" + state.dealFilter).then(function(d) {
      list.innerHTML = "";
      if (!d.ok) { list.appendChild(h("div", { class: "msg err" }, d.error || "Couldn't load deals.")); return; }
      if (!d.deals.length) { list.appendChild(h("div", { class: "empty" }, DEAL_EMPTY[state.dealFilter])); return; }
      list.appendChild(h("div", { class: "list" }, d.deals.map(function(x) { return dealRow(x, "deals"); })));
    });
  }
  function dealFormRow(f) {
    return h("div", { class: "item", style: "flex-wrap:wrap" }, [h("div", { class: "grow", style: "min-width:55%" }, [h("div", { class: "t" }, f.title), h("div", { class: "sub" }, "Started " + String(f.created_at).slice(0, 10) + " · " + f.missing + " facts missing" + (f.document_url ? " · deal sheet" : ""))]),
      f.document_url ? docLink("btn", { url: f.document_url, format: "pdf", title: (f.title || "Form") + " · deal sheet" }, "Deal sheet") : null, pill(f.status_label, f.status === "signed" ? "ok" : f.status === "sent" || f.status === "viewed" ? "warn" : f.status === "declined" || f.status === "expired" ? "bad" : "")]);
  }
  /* Deal page: state.dealId (UX spec §3 Deal page, §5 Next step) */
  /* P4: the gross-side commission and its split; counts in GCI when the deal is Closed, pending while Conditional or Firm */
  function commissionCard(box, d) {
    box.appendChild(h("h2", { class: "sec" }, "Commission"));
    var card = h("div", { class: "card" }, h("div", { class: "empty" }, "Loading…")); box.appendChild(card);
    api("/api/deals/" + d.id + "/commission").then(function(c) {
      card.innerHTML = "";
      if (!c.ok) { card.appendChild(h("div", { class: "sub" }, c.error || "")); return; }
      var amount = h("input", { class: "money", type: "number", inputmode: "numeric", min: "0", step: "1", id: "dealCommission", placeholder: "0", "aria-label": "Commission, your gross side in dollars" }); if (c.amount != null) amount.value = String(c.amount);
      var split = c.split.map(function(x) { return { user_id: x.user_id, pct: x.pct }; }), members = c.members || [], note = h("div", { class: "note", role: "status" });
      var splitBox = h("div", { style: "display:flex;flex-direction:column;gap:6px" });
      var drawSplit = function() {
        splitBox.innerHTML = "";
        if (members.length < 2) return;
        split.forEach(function(sh, i) {
          var who = h("select", { "aria-label": "Teammate", style: "font:inherit;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:inherit" }, members.map(function(m) { var o = h("option", { value: String(m.id) }, m.me ? "Me" : m.name); if (m.id === sh.user_id) o.selected = true; return o; }));
          who.onchange = function() { sh.user_id = Number(who.value); };
          var pct = h("input", { class: "money", type: "number", min: "0", max: "100", step: "0.5", value: String(sh.pct), "aria-label": "Share in percent", style: "width:90px" }); pct.oninput = function() { sh.pct = Number(pct.value); };
          splitBox.appendChild(h("div", { class: "row-btns", style: "align-items:center" }, [who, pct, h("span", { class: "sub" }, "%"), split.length > 1 ? h("button", { class: "linkbtn", onclick: function() { split.splice(i, 1); drawSplit(); } }, "Remove") : null]));
        });
        splitBox.appendChild(h("div", {}, h("button", { class: "linkbtn", onclick: function() { split.push({ user_id: members.filter(function(m) { return !split.some(function(x) { return x.user_id === m.id; }); })[0] ? members.filter(function(m) { return !split.some(function(x) { return x.user_id === m.id; }); })[0].id : members[0].id, pct: 0 }); drawSplit(); } }, "Add a teammate's share")));
      };
      drawSplit();
      var save = h("button", { class: "btn pri", onclick: function() { save.disabled = true; note.textContent = "Saving…"; api("/api/deals/" + d.id + "/commission", { amount: amount.value === "" ? null : Number(amount.value), split: members.length > 1 ? split : null }).then(function(x) { save.disabled = false; note.textContent = x.text || x.error || ""; }); } }, "Save");
      card.appendChild(h("div", { class: "sub" }, "Your gross side, before the brokerage split, in dollars. " + (c.counts === "closed" ? "This deal is Closed, so it counts in this year's GCI." : c.counts === "pending" ? "It shows as pending GCI until the deal closes." : "It counts once the deal is Conditional, Firm or Closed.")));
      card.appendChild(h("div", { class: "row-btns", style: "align-items:center" }, [h("span", { class: "sub" }, "$"), amount]));
      if (members.length > 1) card.appendChild(h("div", { class: "sub", style: "margin-top:4px" }, "Split between teammates (shares add up to 100%):"));
      card.appendChild(splitBox);
      card.appendChild(h("div", { class: "row-btns", style: "align-items:center" }, [save])); card.appendChild(note);
    });
  }
  function renderDealDetail(view, id) {
    var backText = state.dealFrom === "chat" ? "Chat" : state.dealFrom && state.dealFrom !== "deals" ? state.dealFrom : "Deals";
    view.appendChild(h("button", { class: "back", onclick: dealBack }, "‹ " + backText));
    var box = h("div", {}, h("div", { class: "empty" }, "Loading…"));
    view.appendChild(box); focusBack(view);
    api("/api/deals/" + id).then(function(r) {
      box.innerHTML = "";
      if (!r.ok) { box.appendChild(h("div", { class: "msg err" }, r.error || "This deal isn't here any more.")); return; }
      var d = r.deal, next = r.next || { text: "", actions: [] };
      box.appendChild(h("div", { class: "hello" }, d.title));
      box.appendChild(h("div", {}, [pill(d.kind_label)].concat(dealPills(d).slice(1))));
      box.appendChild(h("p", { class: "summary", style: "margin-top:8px" }, d.summary));
      box.appendChild(h("div", { class: "card" }, [h("span", { class: "k" }, "Next step"), h("div", { class: "t" }, next.text), h("div", { class: "row-btns tap", style: "align-items:center" }, (next.actions || []).map(function(a, i) {
        return h("button", { class: "btn" + (i === 0 ? " pri" : ""), onclick: function() { if (a.action === "fill") openFill(d.id, null, null); else chatWith(a.message || ("About the deal at " + d.short + ": ")); } }, a.label);
      })), h("div", { class: "sub" }, DEAL_GUARD)]));
      box.appendChild(h("h2", { class: "sec" }, "Key dates"));
      box.appendChild(r.tasks && r.tasks.length ? h("div", { class: "list" }, r.tasks.map(function(t) { return taskRow(t); })) : h("div", { class: "empty" }, "No dates yet. Add the irrevocable, condition and completion dates under Fill in the rest."));
      if (d.forms && d.forms.length) { box.appendChild(h("h2", { class: "sec" }, "Forms")); box.appendChild(h("div", { class: "list" }, d.forms.map(dealFormRow))); }
      box.appendChild(h("h2", { class: "sec" }, "Facts"));
      var rows = [];
      (r.facts || []).forEach(function(g) {
        rows.push(h("tr", {}, h("td", { colspan: "2", class: "k", style: "padding-top:10px" }, g.group)));
        g.facts.forEach(function(f) {
          var tr = h("tr", { role: "button", tabindex: "0", "aria-label": f.label + ": " + (f.value ? (f.display || f.value) : "missing, tap to fill in"), style: "cursor:pointer", onclick: function() { openFill(d.id, f.key, null); }, onkeydown: function(e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openFill(d.id, f.key, null); } } },
            [h("td", {}, f.label + (f.required ? "" : " (optional)")), h("td", { style: "text-align:right" + (f.missing ? ";color:var(--amber)" : "") }, f.value ? (f.display || f.value) : (f.missing ? "— missing" : "—"))]);
          rows.push(tr);
        });
      });
      box.appendChild(h("div", { class: "card" }, [h("table", { class: "facts" }, rows), h("div", { class: "sub" }, "Tap a line to change it. Everything here came from you, your client records or the MLS® listing.")]));
      commissionCard(box, d); /* P4 */
      box.appendChild(h("h2", { class: "sec" }, "Documents"));
      box.appendChild(r.documents && r.documents.length ? h("div", { class: "list" }, r.documents.map(function(doc) { return docRow(doc); })) : h("div", { class: "empty" }, "No deal sheet yet. Ask in Chat: \"prefill the APS for " + d.short + "\"."));
      box.appendChild(h("h2", { class: "sec" }, "Notes"));
      box.appendChild(r.notes && r.notes.length ? h("div", { class: "list" }, r.notes.map(function(n) { return h("div", { class: "item" }, [h("div", { class: "grow" }, [h("div", { class: "body" }, n.text), h("div", { class: "sub" }, String(n.created_at).slice(0, 10))])]); })) : h("div", { class: "empty" }, "None."));
      var st = h("select", { "aria-label": "Deal status", class: "chip" }, ["draft", "offer", "conditional", "firm", "closed", "dead"].map(function(s) { return h("option", { value: s, selected: s === d.status ? "selected" : null }, s.charAt(0).toUpperCase() + s.slice(1)); }));
      var stNote = h("span", { class: "note", role: "status" });
      st.onchange = function() { api("/api/deals/" + d.id + "/status", { status: st.value }).then(function(x) { if (x.ok) { stNote.textContent = "Status: " + x.status_label; render(); } else stNote.textContent = x.error || "Couldn't change the status."; }); };
      box.appendChild(h("div", { class: "row-btns", style: "align-items:center;margin-top:12px" }, [h("label", { for: "", class: "sub" }, "Status"), st, stNote]));
      box.appendChild(h("button", { class: "btn block", style: "margin-top:12px", onclick: function() { chatWith("About the deal at " + d.short + ": "); } }, "Ask NRG Agent about " + d.short));
    });
  }
  /* Fill page: state.tab = "dealfill" (UX spec Screen 4; Phase 1 = the facts form, no refill step) */
  function renderDealFill(view) {
    var id = state.dealId;
    view.appendChild(h("button", { class: "back", onclick: function() { state.tab = "clients"; state.seg = "deals"; render(); } }, "‹ Back"));
    var box = h("div", {}, h("div", { class: "empty" }, "Loading…"));
    view.appendChild(box); focusBack(view);
    api("/api/deals/" + id).then(function(r) {
      box.innerHTML = "";
      if (!r.ok) { box.appendChild(h("div", { class: "msg err" }, r.error || "This deal isn't here any more.")); return; }
      var d = r.deal, c = r.counts, formName = d.kind === "buy" ? "Agreement of Purchase and Sale" : d.kind === "lease" ? "lease agreement" : "Listing Agreement";
      view.querySelector(".back").textContent = "‹ " + d.short;
      box.appendChild(h("div", { class: "hello" }, "Fill in the rest"));
      box.appendChild(h("p", { class: "summary" }, (c.missing.length ? c.missing.length + " facts the " + formName + " needs. Skip anything you don't have yet." : "Nothing is missing. Change any line below and save.")));
      box.appendChild(h("div", { class: "prog", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(c.facts_total), "aria-valuenow": String(c.facts_filled), "aria-label": c.facts_filled + " of " + c.facts_total + " facts" }, h("i", { style: "width:" + (c.facts_total ? Math.round(100 * c.facts_filled / c.facts_total) : 0) + "%" })));
      box.appendChild(h("div", { class: "sub", style: "margin:-8px 0 12px" }, c.facts_filled + " of " + c.facts_total));
      var inputs = {}, errs = {}, all = [];
      (r.facts || []).forEach(function(g) { g.facts.forEach(function(f) { if (f.missing || f.key === state.fillFocus || (!f.value && !f.required && f.group !== "Brokerage" && state.fillFocus === null && false)) all.push(f); }); });
      if (!all.length) (r.facts || []).forEach(function(g) { g.facts.forEach(function(f) { if (f.group !== "Brokerage") all.push(f); }); });
      var groups = []; all.forEach(function(f) { var g = groups.filter(function(x) { return x.group === f.group; })[0]; if (!g) { g = { group: f.group, facts: [] }; groups.push(g); } g.facts.push(f); });
      groups.sort(function(a, b) { return (a.group === "Brokerage" ? 1 : 0) - (b.group === "Brokerage" ? 1 : 0); });
      var seq = 0, total = all.length;
      groups.forEach(function(g) {
        box.appendChild(h("h2", { class: "sec" }, g.group === "Brokerage" ? "Your brokerage" : g.group));
        if (g.group === "Brokerage") box.appendChild(h("div", { class: "sub", style: "margin-bottom:8px" }, "Saved to your profile. You won't be asked again."));
        g.facts.forEach(function(f) {
          seq++; var fid = "f_" + f.key, last = seq === total, hint = last ? "done" : "next", el;
          var label = f.type === "money" && !/\(\$\)/.test(f.label) ? f.label + " ($)" : f.label;
          if (f.type === "select") el = h("select", { id: fid }, [h("option", { value: "" }, "Choose…")].concat((f.options || []).map(function(o) { return h("option", { value: o, selected: f.value === o ? "selected" : null }, o); })));
          else if (f.type === "textarea") { el = h("textarea", { id: fid, rows: "2", enterkeyhint: hint, style: "border:1px solid var(--line);background:var(--surface);border-radius:12px;padding:12px 13px;font-size:16px;font-family:inherit" }); el.value = f.value || ""; }
          else el = h("input", Object.assign({ id: fid, value: f.type === "datetime" ? String(f.value || "").replace(" ", "T") : (f.value || ""), enterkeyhint: hint, autocomplete: "off" },
            f.type === "money" ? { inputmode: "decimal" } : f.type === "number" ? { inputmode: "numeric" } : f.type === "tel" ? { type: "tel" } : f.type === "email" ? { type: "email", autocapitalize: "off" } : f.type === "date" ? { type: "date" } : f.type === "datetime" ? { type: "datetime-local" } : { type: "text", autocapitalize: /name/i.test(f.label) ? "words" : "sentences" }));
          inputs[f.key] = el;
          var err = h("div", { class: "error", style: "color:var(--red);font-size:13px;display:none" }); errs[f.key] = err;
          box.appendChild(h("div", { class: "field" }, [h("label", { for: fid }, label), el, f.note ? h("div", { class: "sub" }, f.note) : null, err]));
          if (f.key === state.fillFocus) setTimeout(function() { el.focus(); }, 80);
        });
      });
      var note = h("div", { class: "note", role: "status", style: "margin-top:8px" });
      var validate = function() {
        var today = localDate(0);
        if (inputs.irrevocable_at && inputs.irrevocable_at.value && inputs.irrevocable_at.value.slice(0, 10) < today) { errs.irrevocable_at.textContent = "That's already passed. Still use it?"; errs.irrevocable_at.style.display = ""; } else if (errs.irrevocable_at) errs.irrevocable_at.style.display = "none";
        var price = Number(inputs.price ? inputs.price.value : d.price) || 0, dep = Number(inputs.deposit_amount ? inputs.deposit_amount.value : 0) || 0;
        if (inputs.deposit_amount && dep && price && dep > price) { errs.deposit_amount.textContent = "Deposit is higher than the price. Still use it?"; errs.deposit_amount.style.display = ""; } else if (errs.deposit_amount) errs.deposit_amount.style.display = "none";
      };
      Object.keys(inputs).forEach(function(k) { inputs[k].addEventListener("input", validate); });
      var save = function(btn, after) {
        validate();
        var facts = {}; Object.keys(inputs).forEach(function(k) { facts[k] = inputs[k].value; });
        btn.disabled = true; note.textContent = "Saving…";
        api("/api/deals/" + id + "/facts", { facts: facts }).then(function(x) {
          btn.disabled = false;
          if (!x.ok) { note.textContent = (x.error || "Couldn't save.") + " Your entries are still here."; return; }
          note.textContent = "Saved. " + x.facts_filled + " of " + x.facts_total + " facts on file.";
          after();
        }).catch(function() { btn.disabled = false; note.textContent = "Couldn't save: no connection. Your entries are still here."; });
      };
      var b1 = h("button", { class: "btn block pri", style: "margin-top:14px" }, "Save"); b1.onclick = function() { save(b1, function() { state.tab = "clients"; state.seg = "deals"; render(); }); };
      var b2 = h("button", { class: "btn block", style: "margin-top:8px" }, "Save for later"); b2.onclick = function() { save(b2, function() { if (state.dealFrom === "chat") { state.dealId = null; go("chat"); } else { state.tab = "clients"; state.seg = "deals"; render(); } }); };
      box.appendChild(b1); box.appendChild(b2); box.appendChild(note);
      box.appendChild(h("p", { class: "note", style: "margin-top:10px" }, "Nothing is sent by saving. " + DEAL_GUARD));
    });
  }
  function docRow(d, onChange) {
    return h("div", { class: "item", style: "flex-wrap:wrap" }, [h("div", { class: "grow", style: "min-width:55%" }, [h("div", { class: "t" }, d.title), h("div", { class: "sub" }, (FORMAT_LABEL[d.format] || d.format) + " · " + (d.kind || "document") + (d.client ? " · " + d.client : "") + " · " + String(d.created_at).slice(0, 10) + (d.size ? " · " + kb(d.size) : ""))]),
      h("div", { class: "row-btns" }, [docLink("btn", d, "Open"), h("a", { class: "btn", href: d.download, download: d.name, style: "text-decoration:none" }, "Download"), onChange ? h("button", { class: "btn", style: "color:var(--red)", onclick: function() { if (!window.confirm("Delete \"" + d.title + "\"?")) return; api("/api/documents/" + d.id + "/delete", {}).then(function() { onChange(); }); } }, "Delete") : null])]);
  }
  function eventCard(c) {
    var e = c.event || {}, note = h("span", { class: "note" }), provs = c.providers || [];
    var when = String(e.start_at || "").slice(0, 10) + " · " + String(e.start_at || "").slice(11, 16) + "–" + (String(e.end_at || "").slice(0, 10) === String(e.start_at || "").slice(0, 10) ? String(e.end_at || "").slice(11, 16) : String(e.end_at || "").replace(" ", " "));
    var label = function(p) { return p === "google" ? "Google" : "Outlook"; };
    var btns = (c.done ? [] : provs).map(function(p) { var b = h("button", { class: "btn pri", onclick: function() {
      b.disabled = true; note.textContent = "Saving…";
      var body = { provider: p, title: e.title, date: String(e.start_at).slice(0, 10), start: String(e.start_at).slice(11, 16), end: String(e.end_at).slice(0, 10) === String(e.start_at).slice(0, 10) ? String(e.end_at).slice(11, 16) : undefined, duration_min: String(e.end_at).slice(0, 10) === String(e.start_at).slice(0, 10) ? undefined : Math.round((Date.parse(String(e.end_at).replace(" ", "T") + ":00Z") - Date.parse(String(e.start_at).replace(" ", "T") + ":00Z")) / 60000), location: e.location || "", notes: e.notes || "", client_id: e.client_id || null };
      api(e.event_id ? "/api/calendar/events/" + e.event_id + "/update" : "/api/calendar/events", body).then(function(d) {
        if (d.ok) { c.done = true; e.event_id = d.event_id; note.textContent = (d.updated ? "Updated in " : "Added to ") + label(d.provider) + "."; b.textContent = d.updated ? "Updated" : "Added"; }
        else { b.disabled = false; note.textContent = d.error || "Couldn't save it."; }
      }); } }, (e.event_id ? "Update in " : "Add to ") + label(p)); return b; });
    return h("div", { class: "card" }, [h("span", { class: "k" }, (e.event_id ? "Change event" : "Calendar event") + (e.client ? " · " + e.client : "")), h("div", { class: "t" }, e.title || ""), h("div", { class: "sub" }, when + (e.location ? " · " + e.location : "")),
      e.notes ? h("div", { class: "body" }, e.notes) : null,
      h("div", { class: "row-btns", style: "align-items:center" }, btns.concat([note])),
      provs.length ? h("div", { class: "sub" }, "Nothing is on your calendar until you tap. No one is invited.") : h("div", { class: "sub" }, "Connect Outlook or Google under More to add events.")]);
  }
  function docCard(d, stats, c) {
    var note = h("span", { class: "note" });
    var comps = c && Array.isArray(c.comparables) ? c.comparables.slice(0, 12) : [];
    var compKids = []; comps.forEach(function(x, i) { var label = x.address + (x.mls ? " (MLS® " + x.mls + ")" : ""); if (i) compKids.push(" · "); compKids.push(x.url ? h("a", { href: x.url, target: "_blank", rel: "noopener" }, label) : label); });
    var extra = [d.version > 1 ? h("div", { class: "sub" }, "Version " + d.version + (c && c.revised ? " · Revised: " + c.revised : "")) : null, compKids.length ? h("div", { class: "sub" }, ["Comparables: "].concat(compKids)) : null];
    return h("div", { class: "card" }, [h("span", { class: "k" }, (FORMAT_LABEL[d.format] || d.format) + " · " + (d.kind === "cma" ? "CMA" : d.kind || "document") + (d.client ? " · " + d.client : "")), h("div", { class: "t" }, d.title),
      stats ? h("div", { class: "sub" }, "Suggested range " + money(stats.range_low) + " – " + money(stats.range_high) + " · median sold " + money(stats.median) + " · " + stats.n + " comparables" + (stats.avg_dom != null ? " · " + stats.avg_dom + " days on market" : "")) : null,
      extra[0], extra[1],
      h("div", { class: "sub" }, d.name + (d.size ? " · " + kb(d.size) : "")),
      h("div", { class: "row-btns", style: "align-items:center" }, [docLink("btn pri", d, "Open"), h("a", { class: "btn", href: d.download, download: d.name, style: "text-decoration:none" }, "Download"),
        h("button", { class: "btn", onclick: function() { go("chat"); setTimeout(function() { var ta = document.getElementById("chatInput"); if (ta) { ta.value = "Email the document \"" + d.title + "\" (id " + d.id + ") to " + (d.client || ""); ta.focus(); } }, 60); } }, "Email it"), note])]);
  }
  function renderDocs(view) {
    view.appendChild(h("button", { class: "back", onclick: function() { go("more"); } }, "‹ More"));
    view.appendChild(h("div", { class: "hello" }, "Documents"));
    view.appendChild(h("p", { class: "summary" }, "Everything NRG Agent has written and built for you: PDFs, Word files, slides and CMAs. Ask for a new one in chat, for example \"make a buyer guide for first-time buyers in Barrhaven\" or \"CMA for 12 Elm Street, Kanata, 3 beds\"."));
    var q = h("input", { class: "search", placeholder: "Search documents", autocomplete: "off" }), list = h("div", { class: "list", style: "margin-top:10px" }), note = h("div", { class: "note", role: "status", style: "margin-top:8px" });
    var load = function() { api("/api/documents" + (q.value.trim() ? "?q=" + encodeURIComponent(q.value.trim()) : "")).then(function(d) { list.innerHTML = ""; if (!d.ok) { list.appendChild(h("div", { class: "empty", style: "padding:12px" }, d.error || "Couldn't load.")); return; } if (!d.documents.length) { list.appendChild(h("div", { class: "empty", style: "padding:12px" }, "Nothing yet.")); return; }
      d.documents.forEach(function(doc) { var row = docRow(doc, load); var conv = h("div", { class: "row-btns", style: "width:100%;margin-top:6px" }, ["pdf", "docx", "pptx", "html"].filter(function(f) { return f !== doc.format && doc.kind !== "cma" || (doc.kind === "cma" && f !== doc.format && f !== "html"); }).map(function(f) { return h("button", { class: "btn", style: "font-size:12.5px;padding:5px 10px", onclick: function() { note.textContent = "Making the " + FORMAT_LABEL[f] + " version…"; api("/api/documents/" + doc.id + "/convert", { format: f }).then(function(r) { note.textContent = r.ok ? "Done." : (r.error || "Couldn't convert."); if (r.ok) load(); }); } }, FORMAT_LABEL[f] + " version"); })); row.appendChild(conv); list.appendChild(row); }); }); };
    q.oninput = function() { clearTimeout(q._t); q._t = setTimeout(load, 300); };
    view.appendChild(q); view.appendChild(list); view.appendChild(note); load();
  }

  /* ---------- Library (2026-11-11): the agent's own guides, forms and checklists ---------- */
  function renderLibrary(view) {
    view.appendChild(h("button", { class: "back", onclick: function() { go("more"); } }, "‹ More"));
    view.appendChild(h("div", { class: "hello" }, "Library"));
    view.appendChild(h("p", { class: "summary" }, "Guides, forms and checklists you already have. Ask in chat to send one (\"email Priya the buyer guide\") and NRG Agent finds it here, on your website's library when connected, or in OneDrive, and attaches it."));
    var q = h("input", { class: "search", placeholder: "Search the library", autocomplete: "off" }), list = h("div", { class: "list", style: "margin-top:10px" }), note = h("div", { class: "note", role: "status", style: "margin-top:8px" }), remoteBox = h("div", {});
    var load = function() { api("/api/library" + (q.value.trim() ? "?q=" + encodeURIComponent(q.value.trim()) : "")).then(function(d) {
      list.innerHTML = ""; remoteBox.innerHTML = "";
      if (!d.ok) { list.appendChild(h("div", { class: "empty", style: "padding:12px" }, d.error || "Couldn't load.")); return; }
      if (d.remote) remoteBox.appendChild(h("div", { class: "card", style: "margin-bottom:10px" }, [h("div", { class: "t" }, d.remote.label), h("div", { class: "sub" }, d.remote.error ? "Couldn't reach it: " + d.remote.error : d.remote.count + " document" + (d.remote.count === 1 ? "" : "s") + " at " + d.remote.url.replace(/^https?:\/\//, "") + ", always current."), h("div", { class: "row-btns" }, [h("button", { class: "btn", onclick: function() { note.textContent = "Checking…"; api("/api/library/refresh", {}).then(function(r) { note.textContent = r.text || r.error || ""; load(); }); } }, "Refresh"), d.owner ? h("button", { class: "btn", onclick: function() { if (!window.confirm("Disconnect the website library?")) return; api("/api/connections/library/disconnect", {}).then(function() { load(); loadSetup(); }); } }, "Disconnect") : null])]));
      else if (d.owner) remoteBox.appendChild(setupForm("library", function() { load(); }));
      if (!d.files.length) { list.appendChild(h("div", { class: "empty", style: "padding:12px" }, q.value.trim() ? "Nothing matches." : "Nothing uploaded yet.")); return; }
      d.files.forEach(function(f) { list.appendChild(h("div", { class: "item", style: "flex-wrap:wrap" }, [h("div", { class: "grow", style: "min-width:55%" }, [h("div", { class: "t" }, f.title), h("div", { class: "sub" }, [f.source, f.category, f.name !== f.title ? f.name : null, f.size ? Math.round(f.size / 1024) + " KB" : null, f.by ? "added by " + f.by : null].filter(Boolean).join(" · "))]),
        h("div", { class: "row-btns" }, [isOwnUrl(f.url) ? docLink("btn", { url: f.url, title: f.title, name: f.name, size: f.size }, "Open") : h("a", { class: "btn", href: f.url, target: "_blank", rel: "noopener", style: "text-decoration:none" }, "Open"), /^lib:/.test(f.id) && (f.mine || d.owner) ? h("button", { class: "btn", style: "color:var(--red)", onclick: function() { if (!window.confirm("Delete \"" + f.title + "\"?")) return; api("/api/library/" + f.id + "/delete", {}).then(function(r) { note.textContent = r.error || "Deleted."; load(); loadSetup(); }); } }, "Delete") : null])])); });
    }); };
    q.oninput = function() { clearTimeout(q._t); q._t = setTimeout(load, 300); };
    var upBtn = h("button", { class: "btn pri", onclick: function() { pickFile(".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.webp,.txt,.csv,.zip", function(f) { var title = window.prompt("Name this document as clients should see it:", f.name.replace(/\.[a-z0-9]+$/i, "")); if (title === null) return; note.textContent = "Uploading…"; putFile("/api/library/file?name=" + encodeURIComponent(f.name) + "&title=" + encodeURIComponent(title.trim() || f.name), f, f.type).then(function(r) { note.textContent = r.text || r.error || ""; if (r.ok) { load(); loadSetup(); } }); }); } }, "Upload a file");
    view.appendChild(remoteBox); view.appendChild(h("div", { class: "row-btns", style: "align-items:center;margin-bottom:8px" }, [upBtn, note])); view.appendChild(q); view.appendChild(list);
    view.appendChild(h("p", { class: "note", style: "margin-top:14px" }, "PDF, Word, PowerPoint, Excel, images, up to 8 MB each. Files over 3 MB are shared as links rather than attachments. Everyone on your account can use them."));
    load();
  }

  /* ---------- Brand and signature (2026-11-10) ---------- */
  function bu(u) { return u ? String(u).replace(/^https:\/\/app\.nrgtech\.ca/, "") : u; }
  function loadBrand(cb) { api("/api/brand").then(function(d) { if (d.ok) { state.brand = d; if (state.user) { state.user.brand = state.user.brand || {}; state.user.brand.mark_url = d.brand.mark ? d.brand.mark.url : d.brand.logo ? d.brand.logo.url : null; state.user.brand.icon = !!(d.brand.icon && d.brand.icon.on); applyBrandLinks(); } } if (cb) cb(d); }); }
  function putFile(path, blob, type) {
    return fetch(path, { method: "PUT", credentials: "same-origin", headers: { "content-type": type || blob.type || "application/octet-stream" }, body: blob }).then(function(r) { return r.json(); }).catch(function() { return { ok: false, error: "Upload failed. Check your connection." }; });
  }
  function pickFile(accept, cb) { var inp = h("input", { type: "file", accept: accept, style: "display:none" }); inp.onchange = function() { if (inp.files && inp.files[0]) cb(inp.files[0]); inp.remove(); }; document.body.appendChild(inp); inp.click(); }
  function safeName(name) { return String(name || "file").toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^[^a-z0-9]+/, "").slice(0, 80) || "file"; }
  function brandFontsReady(b, cb) {
    var css = b.fonts && b.fonts.google_css, old = document.getElementById("brandFonts");
    if (!css) { if (old) old.remove(); cb(); return; }
    if (!old || old.getAttribute("href") !== css) { if (old) old.remove(); document.head.appendChild(h("link", { id: "brandFonts", rel: "stylesheet", href: css })); }
    var fam = b.fonts.heading || b.fonts.body;
    (document.fonts && fam ? document.fonts.load("700 40px '" + fam + "'").catch(function() {}) : Promise.resolve()).then(function() { setTimeout(cb, 80); });
  }
  function loadImage(url, cb) { if (!url) { cb(null); return; } var img = document.createElement("img"); img.crossOrigin = "anonymous"; img.onload = function() { cb(img); }; img.onerror = function() { cb(null); }; img.src = bu(url) + (url.indexOf("?") < 0 ? "?v=" + Date.now() : ""); }
  /* Composes one PNG on a canvas: optional background, the mark fitted into a box, optional wordmark text in the brand's heading font. */
  function compose(spec, cb) {
    var c = document.createElement("canvas"); c.width = spec.w; c.height = spec.h; var x = c.getContext("2d");
    if (spec.bg) { x.fillStyle = spec.bg; x.fillRect(0, 0, spec.w, spec.h); }
    var tw = 0;
    if (spec.text) {
      var size = spec.text.size; x.textBaseline = "middle";
      do { x.font = spec.text.weight + " " + size + "px '" + spec.text.font + "', Georgia, serif"; if ("letterSpacing" in x) x.letterSpacing = Math.round(spec.text.ls * size) + "px"; tw = x.measureText(spec.text.str).width + (spec.text.ls * size * spec.text.str.length); size -= 4; } while (tw > spec.text.maxw && size > 12);
    }
    var box = spec.box;
    if (spec.img && box) {
      var iw = spec.img.naturalWidth || spec.img.width || 1, ih = spec.img.naturalHeight || spec.img.height || 1, s = Math.min(box.w / iw, box.h / ih), dw = iw * s, dh = ih * s;
      var bx = box.x, by = box.y;
      if (spec.text && spec.text.centre) { var total = dw + spec.text.gap + tw; bx = (spec.w - total) / 2; spec.text.x = bx + dw + spec.text.gap; }
      x.drawImage(spec.img, bx + (box.w - dw) / 2 * (spec.text && spec.text.centre ? 0 : 1), by + (box.h - dh) / 2, dw, dh);
    }
    if (spec.text) { x.fillStyle = spec.text.color; x.textAlign = spec.text.align || "left"; x.fillText(spec.text.str, spec.text.x, spec.text.y); }
    c.toBlob(function(b) { cb(b, c); }, "image/png");
  }
  function downloadBlob(blob, name) { var a = h("a", { href: URL.createObjectURL(blob), download: name }); document.body.appendChild(a); a.click(); setTimeout(function() { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
  function brandColours(b) { var d = { primary: "#1f7d90", accent: "#6b79d6", ink: "#13131a", muted: "#6b6e7a", surface: "#ffffff" }, out = {}; Object.keys(d).forEach(function(k) { out[k] = (b.colors && b.colors[k]) || d[k]; }); return out; }
  function wordmarkSpec(b) { var k = b.kit; var str = k && k.wordmark && k.wordmark.text ? k.wordmark.text : b.name; if (!k || k.wordmark.case === "upper") str = str.toUpperCase(); return { str: str, font: b.fonts.heading || "Inter", weight: k && k.wordmark ? k.wordmark.weight : 700, ls: k && k.wordmark ? k.wordmark.letter_spacing : 0.04, color: brandColours(b).ink }; }
  /* The set of images a brand needs, composed from the mark and the wordmark. Each returns a PNG blob. */
  function brandRenders(b, img, cb) {
    var col = brandColours(b), wm = wordmarkSpec(b), jobs = [], out = {};
    var text = function(extra) { return Object.assign({}, wm, extra); };
    jobs.push(["logo.png", { w: 2400, h: 600, bg: null, img: img, box: { x: 0, y: 60, w: 480, h: 480 }, text: text({ size: 220, maxw: 1800, x: 560, y: 300 }) }]);
    jobs.push(["profile-light.png", { w: 1080, h: 1080, bg: col.surface, img: img, box: { x: 190, y: 190, w: 700, h: 700 } }]);
    jobs.push(["profile-colour.png", { w: 1080, h: 1080, bg: col.primary, img: img, box: { x: 190, y: 190, w: 700, h: 700 } }]);
    jobs.push(["cover-linkedin.png", { w: 1584, h: 396, bg: col.surface, img: img, box: { x: 0, y: 98, w: 200, h: 200 }, text: text({ size: 96, maxw: 1000, y: 198, centre: true, gap: 40 }) }]);
    jobs.push(["cover-facebook.png", { w: 820, h: 312, bg: col.surface, img: img, box: { x: 0, y: 86, w: 140, h: 140 }, text: text({ size: 64, maxw: 540, y: 156, centre: true, gap: 28 }) }]);
    jobs.push(["story-instagram.png", { w: 1080, h: 1920, bg: col.primary, img: img, box: { x: 240, y: 560, w: 600, h: 600 }, text: text({ size: 80, maxw: 900, x: 540, y: 1300, align: "center", color: col.surface }) }]);
    jobs.push(["email-header.png", { w: 1200, h: 240, bg: col.surface, img: img, box: { x: 0, y: 50, w: 140, h: 140 }, text: text({ size: 72, maxw: 820, y: 120, centre: true, gap: 32 }) }]);
    jobs.push(["siglogo.png", { w: 256, h: 256, bg: null, img: img, box: { x: 8, y: 8, w: 240, h: 240 } }]);
    var i = 0;
    (function next() { if (i >= jobs.length) { cb(out); return; } var j = jobs[i++]; compose(j[1], function(blob) { out[j[0]] = blob; next(); }); })();
  }
  function iconRenders(img, bg, cb) {
    var out = {}, sizes = [512, 192, 180], i = 0;
    (function next() { if (i >= sizes.length) { cb(out); return; } var s = sizes[i++], pad = Math.round(s * 0.17); compose({ w: s, h: s, bg: bg, img: img, box: { x: pad, y: pad, w: s - 2 * pad, h: s - 2 * pad } }, function(blob) { out["icon-" + s + ".png"] = blob; next(); }); })();
  }
  function applyBrandLinks() {
    var b = state.user && state.user.brand, t = state.user && state.user.tenant ? state.user.tenant.id : 0;
    var man = document.querySelector("link[rel=manifest]"), ico = document.querySelector("link[rel=icon]"), touch = document.querySelector("link[rel=apple-touch-icon]");
    if (b && b.icon && t) {
      if (man) man.setAttribute("href", "/manifest.webmanifest?t=" + t);
      if (ico) ico.setAttribute("href", "/brand/" + t + "/icon-192.png");
      if (touch) touch.setAttribute("href", "/brand/" + t + "/icon-180.png");
    } else {
      if (man) man.setAttribute("href", "/manifest.webmanifest");
      if (ico) ico.setAttribute("href", "/icon-192.png");
      if (touch) touch.setAttribute("href", "/apple-touch-icon.png");
    }
  }
  function sigPreviewFrame(html) {
    var f = h("iframe", { sandbox: "allow-same-origin", title: "Signature preview", /* no scripts; same-origin only so the hosted logo loads */ style: "width:100%;height:170px;border:1px solid var(--line);border-radius:12px;background:#fff" });
    f.srcdoc = "<!DOCTYPE html><html><head><meta charset=\"UTF-8\"><meta name=\"color-scheme\" content=\"light\"><style>body{margin:14px;background:#fff;color:#1d1d1f;font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:15px}</style></head><body>" + (html ? html.replace(/https:\/\/app\.nrgtech\.ca\//g, "/") : "<p style=\"color:#6e6e73;font-size:13px;margin:0\">No signature yet.</p>") + "</body></html>"; /* bu(): same-origin image paths so the preview also works on the local server */
    return f;
  }
  function renderBrand(view) {
    var d = state.brand;
    view.appendChild(h("button", { class: "back", onclick: function() { go("more"); } }, "‹ More"));
    if (!d) { view.appendChild(h("div", { class: "empty" }, "Loading…")); loadBrand(function() { render(); }); return; }
    var b = d.brand, owner = d.owner, col = brandColours(b), note = h("div", { class: "note", role: "status" });
    var refresh = function(resp) { if (resp && resp.ok && resp.brand) { d.brand = resp.brand; } if (resp && resp.ok && resp.preview !== undefined) d.preview = resp.preview; if (resp && resp.ok && resp.signature) d.signature = resp.signature; loadBrand(function() { render(); }); };
    view.appendChild(h("div", { class: "hello" }, "Brand and signature"));
    view.appendChild(h("p", { class: "summary" }, "Your logo, colours, fonts and email signature, used on everything NRG Agent writes and sends for you." + (owner ? "" : " Your account owner manages the brand; the signature is yours.")));
    /* ----- email signature (every user) ----- */
    view.appendChild(h("h2", { class: "sec" }, "Email signature"));
    var sig = d.signature, fields = Object.assign({}, sig.fields), layout = sig.layout;
    var sigCard = h("div", { class: "card" });
    var modeText = sig.mode === "generated" ? "On: made by NRG Agent (" + layout + ")." : sig.mode === "upload" ? "On: your uploaded image." : sig.mode === "html" ? "On: your own HTML signature." : sig.mode === "none" ? "Off: no signature is added." : "Not set yet: emails go out without a signature.";
    sigCard.appendChild(h("div", { class: "sub" }, modeText + " Added under every email NRG Agent sends from your mailbox."));
    var frame = sigPreviewFrame(d.preview); sigCard.appendChild(frame);
    var chips = h("div", { class: "chips", style: "margin-top:4px" }), chipEls = {};
    var previewTimer = null, livePreview = function() { clearTimeout(previewTimer); previewTimer = setTimeout(function() { api("/api/signature/preview", { layout: layout, fields: fields }).then(function(r) { if (r.ok) { frame.remove(); frame = sigPreviewFrame(r.html); sigCard.insertBefore(frame, chips); } }); }, 350); };
    (d.layouts || ["classic", "stacked", "minimal"]).forEach(function(l) { var c = h("button", { class: "chip" + (l === layout ? " on" : ""), onclick: function() { layout = l; Object.keys(chipEls).forEach(function(k) { chipEls[k].className = "chip" + (k === layout ? " on" : ""); }); livePreview(); } }, l.charAt(0).toUpperCase() + l.slice(1)); chipEls[l] = c; chips.appendChild(c); });
    sigCard.appendChild(chips);
    var fld = function(key, label, ph) { var inp = h("input", { value: fields[key] || "", placeholder: ph || "", autocomplete: "off" }); inp.oninput = function() { fields[key] = inp.value; livePreview(); }; return h("div", { class: "field" }, [h("label", {}, label), inp]); };
    sigCard.appendChild(h("div", { class: "sub" }, "Name " + (d.me.name || "(add it under Your profile)") + " · " + d.me.email + (d.me.brokerage ? " · " + d.me.brokerage : " · add your brokerage under Your profile")));
    sigCard.appendChild(fld("title", "Title", "REALTOR®, Broker, Sales Representative…"));
    sigCard.appendChild(fld("phone", "Phone", "(613) 555 0100"));
    sigCard.appendChild(fld("website", "Website", "yourbrokerage.ca"));
    sigCard.appendChild(fld("address", "Office address", "123 Main Street, Ottawa"));
    sigCard.appendChild(fld("extra", "Extra line", "Licence number, team name, languages…"));
    var useBtn = h("button", { class: "btn pri", onclick: function() { useBtn.disabled = true; note.textContent = "Saving…"; api("/api/signature", { mode: "generated", layout: layout, fields: fields }).then(function(r) { useBtn.disabled = false; note.textContent = r.text || r.error || ""; if (r.ok) refresh(r); }); } }, "Use this signature");
    var upBtn = h("button", { class: "btn", onclick: function() { pickFile(".png,.jpg,.jpeg,.gif,.html,.htm", function(f) { note.textContent = "Uploading…"; putFile("/api/signature/file?name=" + encodeURIComponent(safeName(f.name)), f, f.type).then(function(r) { note.textContent = r.text || r.error || ""; if (r.ok) refresh(r); }); }); } }, "Upload my own");
    var pasteBox = h("div", { style: "display:none;width:100%" }), ta = h("textarea", { rows: "5", placeholder: "Paste the HTML of your signature (from Outlook, Gmail or a signature tool)", style: "width:100%;font:inherit;font-size:13px;border:1px solid var(--line);background:var(--surface);border-radius:12px;padding:10px 12px;resize:vertical" });
    pasteBox.appendChild(ta); pasteBox.appendChild(h("div", { class: "row-btns", style: "margin-top:8px" }, [h("button", { class: "btn pri", onclick: function() { note.textContent = "Saving…"; api("/api/signature", { mode: "html", html: ta.value }).then(function(r) { note.textContent = r.text || r.error || ""; if (r.ok) refresh(r); }); } }, "Save HTML")]));
    var pasteBtn = h("button", { class: "btn", onclick: function() { pasteBox.style.display = pasteBox.style.display === "none" ? "" : "none"; } }, "Paste HTML");
    var offBtn = h("button", { class: "btn", onclick: function() { api("/api/signature", { mode: "none" }).then(function(r) { note.textContent = r.text || r.error || ""; if (r.ok) refresh(r); }); } }, "No signature");
    sigCard.appendChild(h("div", { class: "row-btns", style: "align-items:center" }, [useBtn, upBtn, pasteBtn, offBtn]));
    sigCard.appendChild(pasteBox);
    sigCard.appendChild(h("div", { class: "sub" }, b.siglogo || b.mark || b.logo ? "The logo in it is your signature logo (a PNG made from your mark)." : "Add a mark or logo below and it appears in the signature."));
    sigCard.appendChild(note);
    view.appendChild(sigCard);
    /* ----- the brand ----- */
    view.appendChild(h("h2", { class: "sec" }, "Your brand"));
    var bnote = h("div", { class: "note", role: "status" });
    var bcard = h("div", { class: "card" });
    var tile = function(label, rec, kind, accept) {
      var box = h("div", { class: "tile" }, rec ? h("img", { src: bu(rec.url), alt: label }) : h("span", { class: "sub" }, "None yet"));
      var btns = owner ? h("div", { class: "row-btns" }, [h("button", { class: "btn", onclick: function() { pickFile(accept, function(f) { bnote.textContent = "Uploading " + label.toLowerCase() + "…"; putFile("/api/brand/file?kind=" + kind + "&name=" + encodeURIComponent(kind + "." + (safeName(f.name).split(".").pop() || "png")), f, f.type).then(function(r) { bnote.textContent = r.error || (label + " saved."); if (r.ok) refresh(r); }); }); } }, rec ? "Replace" : "Upload"),
        rec ? h("button", { class: "btn", onclick: function() { if (!window.confirm("Remove the " + label.toLowerCase() + "?")) return; api("/api/brand/file/delete", { name: rec.name }).then(function(r) { if (r.ok) refresh(r); }); } }, "Remove") : null]) : null;
      return h("div", { style: "flex:1 1 150px;display:flex;flex-direction:column;gap:6px" }, [h("div", { class: "k" }, label), box, btns]);
    };
    bcard.appendChild(h("div", { style: "display:flex;gap:12px;flex-wrap:wrap" }, [tile("Logo", b.logo, "logo", ".png,.svg,.jpg,.jpeg,.webp"), tile("Mark", b.mark, "mark", ".png,.svg,.jpg,.jpeg,.webp")]));
    bcard.appendChild(h("div", { class: "sub" }, "Logo: the full logo (mark + name). Mark: the square symbol alone, used for the app icon, profile pictures and the signature. PNG with a transparent background or SVG."));
    var nameIn = h("input", { value: b.name || "", placeholder: "Business or team name", disabled: !owner }), tagIn = h("input", { value: b.tagline || "", placeholder: "Tagline", disabled: !owner });
    bcard.appendChild(h("div", { class: "field" }, [h("label", {}, "Name"), nameIn])); bcard.appendChild(h("div", { class: "field" }, [h("label", {}, "Tagline"), tagIn]));
    var colInputs = {}, sw = h("div", { style: "display:flex;gap:10px;flex-wrap:wrap" });
    ["primary", "accent", "ink", "muted", "surface"].forEach(function(k) {
      var ci = h("input", { type: "color", value: col[k], disabled: !owner, style: "width:44px;height:36px;border:1px solid var(--line);border-radius:8px;background:none;padding:2px" }), tx = h("input", { value: b.colors[k] || "", placeholder: col[k], disabled: !owner, style: "width:92px;font-family:var(--mono);font-size:13px;border:1px solid var(--line);border-radius:8px;padding:6px 8px;background:var(--surface)" });
      ci.oninput = function() { tx.value = ci.value; }; tx.oninput = function() { if (/^#[0-9a-f]{6}$/i.test(tx.value)) ci.value = tx.value; };
      colInputs[k] = tx; sw.appendChild(h("div", { style: "display:flex;flex-direction:column;gap:4px;align-items:flex-start" }, [h("span", { class: "k" }, k), h("div", { style: "display:flex;gap:6px;align-items:center" }, [ci, tx])]));
    });
    bcard.appendChild(h("div", { class: "field" }, [h("label", {}, "Colours"), sw]));
    var fh = h("input", { value: b.fonts.heading || "", placeholder: "Headline font (Google Fonts name)", disabled: !owner }), fb = h("input", { value: b.fonts.body || "", placeholder: "Body font (Google Fonts name)", disabled: !owner });
    bcard.appendChild(h("div", { class: "field" }, [h("label", {}, "Fonts"), fh, fb]));
    if (owner) bcard.appendChild(h("div", { class: "row-btns", style: "align-items:center" }, [h("button", { class: "btn pri", onclick: function() { var colors = {}; Object.keys(colInputs).forEach(function(k) { colors[k] = colInputs[k].value.trim(); }); bnote.textContent = "Saving…"; api("/api/brand", { name: nameIn.value, tagline: tagIn.value, colors: colors, fonts: { heading: fh.value, body: fb.value } }).then(function(r) { bnote.textContent = r.text || r.error || ""; if (r.ok) refresh(r); }); } }, "Save brand"), bnote]));
    view.appendChild(bcard);
    /* ----- create a kit ----- */
    if (owner) {
      view.appendChild(h("h2", { class: "sec" }, b.kit ? "Make a new brand kit" : "Create a brand kit"));
      var kin = function(ph, rows) { return rows ? h("textarea", { rows: String(rows), placeholder: ph, style: "width:100%;font:inherit;border:1px solid var(--line);background:var(--surface);border-radius:12px;padding:10px 12px;resize:vertical" }) : h("input", { placeholder: ph }); };
      var kName = kin("Business or team name"), kTag = kin("A tagline idea (optional)"), kAbout = kin("What you do, who for, your areas, what makes you different", 3), kStyle = kin("Three style words: warm, modern, luxury, minimal, bold…"), kCol = kin("Colour wishes (optional)"), kAvoid = kin("Anything to avoid (optional)");
      kName.value = b.name || ""; kTag.value = b.tagline || "";
      var kNote = h("div", { class: "note", role: "status" }), kBtn = h("button", { class: "btn pri" }, b.kit ? "Make another kit" : "Create my brand kit");
      kBtn.onclick = function() { if (!kName.value.trim()) { kNote.textContent = "The business name is needed."; return; } kBtn.disabled = true; kNote.textContent = "Designing… this takes about a minute."; api("/api/brand/generate", { business_name: kName.value.trim(), tagline: kTag.value.trim(), about: kAbout.value.trim(), style: kStyle.value.trim(), colours: kCol.value.trim(), avoid: kAvoid.value.trim() }).then(function(r) { kBtn.disabled = false; kNote.textContent = r.text || r.error || ""; if (r.ok) { state.brandJustMade = true; refresh(r); } }); };
      view.appendChild(h("div", { class: "card" }, [h("div", { class: "sub" }, "NRG Agent's designer makes a palette, a type pairing, a vector mark, a wordmark, voice rules and a social bio from a short brief. You can also ask for it in chat. " + (d.limits ? d.limits.kits_per_day + " kits a day." : "")),
        h("div", { class: "field" }, [h("label", {}, "Name"), kName]), h("div", { class: "field" }, [h("label", {}, "Tagline idea"), kTag]), h("div", { class: "field" }, [h("label", {}, "About the business"), kAbout]), h("div", { class: "field" }, [h("label", {}, "Style"), kStyle]), h("div", { class: "field" }, [h("label", {}, "Colours"), kCol]), h("div", { class: "field" }, [h("label", {}, "Avoid"), kAvoid]),
        h("div", { class: "row-btns", style: "align-items:center" }, [kBtn, kNote])]));
    }
    if (b.kit) {
      var k = b.kit;
      view.appendChild(h("h2", { class: "sec" }, "Your kit"));
      view.appendChild(h("div", { class: "card" }, [h("div", { class: "t" }, k.name + (k.tagline ? " · " + k.tagline : "")), k.rationale ? h("div", { class: "body" }, k.rationale) : null,
        h("div", { style: "display:flex;gap:6px;flex-wrap:wrap" }, Object.keys(k.palette).map(function(key) { return h("span", { class: "pill", style: "background:" + k.palette[key].hex + ";color:" + (key === "surface" || key === "muted" ? "#111" : "#fff") + ";border:1px solid var(--line)" }, key + " " + k.palette[key].hex); })),
        h("div", { class: "sub" }, "Fonts: " + k.fonts.heading + " for headlines, " + k.fonts.body + " for text."), k.voice && k.voice.length ? h("div", { class: "sub" }, "Voice: " + k.voice.join(" ")) : null,
        h("div", { class: "row-btns" }, [docLink("btn", { url: "/api/brand/kit", format: "html", title: "Brand kit" }, "Open the brand kit page")])]));
    }
    /* ----- downloads + saving renders ----- */
    var markRec = b.mark || b.logo;
    if (markRec) {
      view.appendChild(h("h2", { class: "sec" }, "Logo, social and email images"));
      var dNote = h("div", { class: "note", role: "status" }), dBtns = h("div", { class: "row-btns" });
      var withRenders = function(cb) { dNote.textContent = "Rendering…"; brandFontsReady(b, function() { loadImage(markRec.url, function(img) { if (!img) { dNote.textContent = "Couldn't load the mark."; return; } brandRenders(b, img, function(out) { dNote.textContent = ""; cb(out); }); }); }); };
      [["logo.png", "Logo PNG"], ["profile-light.png", "Profile (light)"], ["profile-colour.png", "Profile (colour)"], ["cover-linkedin.png", "LinkedIn cover"], ["cover-facebook.png", "Facebook cover"], ["story-instagram.png", "Instagram story"], ["email-header.png", "Email header"]].forEach(function(x) {
        dBtns.appendChild(h("button", { class: "btn", onclick: function() { withRenders(function(out) { if (out[x[0]]) downloadBlob(out[x[0]], safeName(b.name) + "-" + x[0]); }); } }, x[1]));
      });
      var dCard = h("div", { class: "card" }, [h("div", { class: "sub" }, "Made in your browser from the mark" + (b.fonts.heading ? " and " + b.fonts.heading : "") + ": the sizes LinkedIn, Facebook, Instagram and email need."), dBtns]);
      if (owner) dCard.appendChild(h("div", { class: "row-btns", style: "align-items:center;margin-top:4px" }, [h("button", { class: "btn pri", onclick: function() { withRenders(function(out) { dNote.textContent = "Saving the logo and signature logo…"; putFile("/api/brand/file?kind=siglogo&name=siglogo.png", out["siglogo.png"], "image/png").then(function(r1) { return (b.logo && b.logo.name !== "logo.png") ? r1 : putFile("/api/brand/file?kind=logo&name=logo.png", out["logo.png"], "image/png"); }).then(function(r) { dNote.textContent = r.ok ? "Saved: the signature now shows your mark, and logo.png is in your files." : (r.error || "Couldn't save."); if (r.ok) refresh(r); }); }); } }, "Use the mark in my signature"), dNote]));
      else dCard.appendChild(dNote);
      view.appendChild(dCard);
    }
    /* ----- app icon ----- */
    if (owner) {
      view.appendChild(h("h2", { class: "sec" }, "App icon"));
      var iNote = h("div", { class: "note", role: "status" }), on = !!(b.icon && b.icon.on), t = state.user.tenant ? state.user.tenant.id : 0;
      var iBg = h("select", {}, [["surface", "Light"], ["primary", "Brand colour"], ["ink", "Dark"]].map(function(o) { return h("option", { value: o[0] }, o[1]); }));
      var cur = h("div", { style: "display:flex;gap:12px;align-items:center" }, [h("img", { src: on ? "/brand/" + t + "/icon-192.png?v=" + Date.now() : "/icon-192.png", alt: "icon", style: "width:64px;height:64px;border-radius:14px;border:1px solid var(--line)" }), h("div", { class: "sub" }, on ? "Your mark is the app icon." : "The NRG Agent icon is in use.")]);
      var mkBtn = h("button", { class: "btn pri", disabled: !markRec, onclick: function() { iNote.textContent = "Rendering icons…"; loadImage(markRec.url, function(img) { if (!img) { iNote.textContent = "Couldn't load the mark."; return; } iconRenders(img, col[iBg.value], function(out) { var names = Object.keys(out), i = 0; (function next() { if (i >= names.length) { api("/api/brand/icon", { on: true }).then(function(r) { iNote.textContent = r.text || r.error || ""; if (r.ok) { refresh(r); applyBrandLinks(); } }); return; } var n = names[i++]; putFile("/api/brand/file?kind=icon&name=" + n, out[n], "image/png").then(function(r) { if (!r.ok) { iNote.textContent = r.error || "Upload failed."; return; } next(); }); })(); }); }); } }, "Use my mark as the app icon");
      var offBtn2 = on ? h("button", { class: "btn", onclick: function() { api("/api/brand/icon", { on: false }).then(function(r) { iNote.textContent = r.text || r.error || ""; if (r.ok) { refresh(r); applyBrandLinks(); } }); } }, "Back to the NRG Agent icon") : null;
      view.appendChild(h("div", { class: "card" }, [cur, h("div", { class: "row-btns", style: "align-items:center" }, [h("label", {}, "Background"), iBg]), h("div", { class: "row-btns", style: "align-items:center" }, [mkBtn, offBtn2, iNote]),
        h("div", { class: "sub" }, markRec ? "Three sizes are made from your mark and saved. Phones that already have NRG Agent on the home screen show the new icon after you remove it and add it again." : "Upload a mark first.")]));
    }
    /* ----- files ----- */
    view.appendChild(h("h2", { class: "sec" }, "Brand files"));
    var fNote = h("div", { class: "note", role: "status" }), flist = h("div", { class: "list" });
    (b.files || []).slice().reverse().forEach(function(f) {
      flist.appendChild(h("div", { class: "item" }, [h("div", { class: "grow" }, [h("div", { class: "t" }, f.name), h("div", { class: "sub" }, f.kind + (f.size ? " · " + Math.round(f.size / 1024) + " KB" : "") + (f.at ? " · " + String(f.at).slice(0, 10) : ""))]),
        docLink("btn", { url: bu(f.url), name: f.name, title: f.name, size: f.size }, "Open"),
        owner ? h("button", { class: "btn", onclick: function() { if (!window.confirm("Delete " + f.name + "?")) return; api("/api/brand/file/delete", { name: f.name }).then(function(r) { fNote.textContent = r.error || "Deleted."; if (r.ok) refresh(r); }); } }, "Delete") : null]));
    });
    if (!(b.files || []).length) flist.appendChild(h("div", { class: "empty", style: "padding:12px" }, "Nothing uploaded yet."));
    view.appendChild(flist);
    if (owner) view.appendChild(h("div", { class: "row-btns", style: "align-items:center;margin-top:8px" }, [h("button", { class: "btn", onclick: function() { pickFile(".png,.jpg,.jpeg,.webp,.gif,.svg,.pdf,.ttf,.otf,.woff,.woff2,.zip,.ai,.eps", function(f) { fNote.textContent = "Uploading…"; var ext = safeName(f.name).split(".").pop(); putFile("/api/brand/file?kind=" + (/^(ttf|otf|woff|woff2)$/.test(ext) ? "font" : "file") + "&name=" + encodeURIComponent(safeName(f.name)), f, f.type).then(function(r) { fNote.textContent = r.error || "Saved."; if (r.ok) refresh(r); }); }); } }, "Add a file (fonts, brand guide, logo variants)"), fNote]));
    view.appendChild(h("p", { class: "note", style: "margin-top:14px" }, "Everything here is used by NRG Agent when it writes and sends for you; nothing is shared with anyone else."));
  }

  /* ---------- 2026-11-24 (UX spec _team/reports/2026-11-23-nrg-agent-app-ux-spec.md): sheet + toast, document viewer (B8), quiet refresh +
     update bar (B9), inbox archive (B10), hand a client to a teammate (Q2), Team page (Q1). Same vocabulary as the rest of the app. */
  var ICON_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var ICON_SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 7.5L12 3l4.5 4.5"/><path d="M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8"/></svg>';
  var ICON_EXT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';
  var ICON_ARCHIVE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/></svg>';

  /* ----- sheet stack: one bottom sheet or full-screen viewer at a time; Back / Escape / Close all close it ----- */
  var sheetOpen = null;
  function openSheet(kind, content, opts) {
    opts = opts || {};
    var opener = sheetOpen ? sheetOpen.opener : document.activeElement;
    if (sheetOpen) { sheetOpen.el.remove(); if (sheetOpen.onClose) sheetOpen.onClose(); sheetOpen = null; try { window.history.replaceState({ nrgSheet: kind }, ""); } catch (e) { /* ignore */ } }
    else { try { window.history.pushState({ nrgSheet: kind }, ""); } catch (e) { /* ignore */ } }
    var el = kind === "viewer" ? content : h("div", { class: "sheet-back", onclick: function(e) { if (e.target === el) dismissSheet(); } },
      h("div", { class: "sheet", role: "dialog", "aria-modal": "true", "aria-label": opts.label || "" }, [h("div", { class: "handle", "aria-hidden": "true" }), content]));
    document.body.appendChild(el);
    app.inert = true;
    sheetOpen = { kind: kind, el: el, opener: opener, onClose: opts.onClose || null };
    setTimeout(function() { var f = el.querySelector(opts.focus || "button:not([disabled]), [href], input, select, textarea"); if (f) f.focus(); }, 30);
    return el;
  }
  function closeSheet() {
    if (!sheetOpen) return;
    var s = sheetOpen; sheetOpen = null;
    s.el.remove(); app.inert = false;
    if (s.onClose) s.onClose();
    if (s.opener && s.opener.focus && document.contains(s.opener)) s.opener.focus();
  }
  function dismissSheet() { if (!sheetOpen) return; if (window.history.state && window.history.state.nrgSheet) window.history.back(); else closeSheet(); }
  window.addEventListener("popstate", function() { if (sheetOpen) closeSheet(); });
  document.addEventListener("keydown", function(e) { if (e.key === "Escape" && sheetOpen) dismissSheet(); });

  /* ----- toast: 5 s, one at a time, optional Undo ----- */
  var toastEl = null, toastTimer = null;
  function toast(text, undoFn) {
    if (toastEl) toastEl.remove(); clearTimeout(toastTimer);
    var t = h("div", { class: "toast", role: "status" }, [h("span", {}, text), undoFn ? h("button", { onclick: function() { t.remove(); toastEl = null; clearTimeout(toastTimer); undoFn(); } }, "Undo") : null]);
    if (state.tab === "chat") t.classList.add("attop");
    document.body.appendChild(t); toastEl = t;
    toastTimer = setTimeout(function() { if (toastEl === t) { t.remove(); toastEl = null; } }, 5000);
  }

  /* ----- B8: documents open inside the app with Close; PDFs through PDF.js ----- */
  var PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";
  var pdfjsPromise = null;
  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (!pdfjsPromise) pdfjsPromise = new Promise(function(res, rej) {
      var s = document.createElement("script"); s.src = PDFJS + "pdf.min.js"; s.async = true;
      s.onload = function() { if (window.pdfjsLib) { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.js"; res(window.pdfjsLib); } else { pdfjsPromise = null; rej(new Error("PDF.js missing")); } };
      s.onerror = function() { pdfjsPromise = null; rej(new Error("PDF.js didn't load")); };
      document.head.appendChild(s);
    });
    return pdfjsPromise;
  }
  function docFormat(d) {
    var f = String(d.format || "").toLowerCase();
    if (!f) { var m = /\.([a-z0-9]+)(?:$|[?#])/i.exec(d.name || "") || /\.([a-z0-9]+)(?:$|[?#])/i.exec(d.url || ""); f = m ? m[1].toLowerCase() : ""; }
    if (!f && /\/api\/brand\/kit$/.test(d.url || "")) f = "html";
    return f === "htm" ? "html" : f === "jpeg" ? "jpg" : f;
  }
  /* A same-origin link that opens in the viewer; the href stays for long-press and middle-click. */
  function docLink(cls, d, label, style) {
    return h("a", { class: cls, href: d.url, target: "_blank", rel: "noopener", style: "text-decoration:none" + (style ? ";" + style : ""), onclick: function(e) { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; e.preventDefault(); openDoc(d); } }, label);
  }
  function isOwnUrl(u) { return /^\/(?!\/)/.test(String(u || "")); }
  function openDoc(d) {
    var fmt = docFormat(d), title = d.title || d.name || "Document";
    var label = { pdf: "PDF", docx: "Word", doc: "Word", pptx: "PowerPoint", ppt: "PowerPoint", html: "Web page", png: "Image", jpg: "Image", gif: "Image", webp: "Image", svg: "Image" }[fmt] || (fmt ? fmt.toUpperCase() : "File");
    var sub = h("div", { class: "s" }, label + (d.size ? " · " + kb(d.size) : ""));
    var body = h("div", { class: "vbody" }), blob = null, blobWait = null;
    var fetchBlob = function() { if (!blobWait) blobWait = fetch(d.url, { credentials: "same-origin" }).then(function(r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.blob(); }).then(function(b) { blob = b; return b; }); return blobWait; };
    var name = d.name || (title.replace(/[^A-Za-z0-9 _-]+/g, "").trim().replace(/\s+/g, "-") || "document") + (fmt ? "." + fmt : "");
    var share = function() {
      var fallback = function() { var a = h("a", { href: d.download || d.url, download: name }); document.body.appendChild(a); a.click(); a.remove(); };
      var file = null;
      try { file = blob ? new File([blob], name, { type: blob.type || "application/octet-stream" }) : null; } catch (e) { file = null; }
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: title }).catch(function(e) { if (!e || e.name !== "AbortError") fallback(); });
      else fallback();
    };
    var titleId = "vt" + Date.now();
    var shareBtn = h("button", { class: "vbtn", "aria-label": "Share or save", html: ICON_SHARE, onclick: share });
    var v = h("div", { class: "viewer", role: "dialog", "aria-modal": "true", "aria-labelledby": titleId }, [
      h("div", { class: "vbar" }, [h("button", { class: "vbtn", "aria-label": "Close", html: ICON_X, onclick: dismissSheet }), h("div", { class: "vtitle" }, [h("div", { class: "t", id: titleId }, title), sub]), shareBtn]), body]);
    openSheet("viewer", v, { focus: ".vbtn" });
    var stateCard = function(t, s, btns) { body.innerHTML = ""; body.appendChild(h("div", { class: "vstate" }, [h("div", { class: "t" }, t), s ? h("div", { class: "sub" }, s) : null, btns && btns.length ? h("div", { class: "row-btns" }, btns) : null])); };
    var shareCta = function() { return h("button", { class: "btn pri", onclick: share }, "Share or save"); };
    if (fmt === "pdf") { viewPdf(d, v, body, sub, fetchBlob, stateCard, shareCta); return; }
    fetchBlob().catch(function() { /* share falls back to a download */ });
    if (fmt === "html") { body.appendChild(h("iframe", { class: "vhtml", src: d.url, sandbox: "allow-same-origin", title: title })); sub.textContent = "Web page"; return; }
    if (["png", "jpg", "gif", "webp", "svg"].indexOf(fmt) >= 0) { body.appendChild(h("img", { class: "vimg", src: d.url, alt: title })); return; }
    var word = fmt === "docx" || fmt === "doc", ppt = fmt === "pptx" || fmt === "ppt";
    var convert = d.id && /^\/api\/documents\/\d+\/file/.test(d.url || "") ? h("button", { class: "btn", onclick: function(e) {
      var b = e.currentTarget; b.disabled = true; b.textContent = "Making the PDF…";
      api("/api/documents/" + d.id + "/convert", { format: "pdf" }).then(function(r) { if (r.ok && r.doc) { closeSheet(); try { window.history.replaceState({}, ""); } catch (x) { /* ignore */ } openDoc(r.doc); } else { b.disabled = false; b.textContent = "Make a PDF version"; toast(r.error || "Couldn't make the PDF."); } });
    } }, "Make a PDF version") : null;
    stateCard(word ? "Word files open in your phone's apps." : ppt ? "PowerPoint files open in your phone's apps." : "This file opens in your phone's apps.", "Tap Share or save, then pick " + (word ? "Word" : ppt ? "PowerPoint" : "an app") + ", Files or Mail.", [shareCta(), convert]);
  }
  function viewPdf(d, v, body, sub, fetchBlob, stateCard, shareCta) {
    var status = h("div", { class: "note", role: "status", style: "text-align:center" }, "Opening the PDF…");
    body.appendChild(h("div", { class: "vpage skel", style: "aspect-ratio:8.5/11" })); body.appendChild(status);
    var done = false, timer = setTimeout(function() { if (!done) fail(); }, 20000);
    var fail = function() { done = true; clearTimeout(timer); if (!v.isConnected) return; if (navigator.onLine === false) stateCard("You're offline. Open it again when you have a connection.", null, []); else stateCard("Couldn't show this PDF here.", "You can still share it or save it to Files.", [shareCta(), h("button", { class: "btn", onclick: function() { closeSheet(); try { window.history.replaceState({}, ""); } catch (x) { /* ignore */ } openDoc(d); } }, "Try again")]); };
    Promise.all([loadPdfJs(), fetchBlob()]).then(function(r) { return r[1].arrayBuffer().then(function(buf) { return r[0].getDocument({ data: new Uint8Array(buf) }).promise; }); }).then(function(pdf) {
      if (done || !v.isConnected) return; done = true; clearTimeout(timer);
      var n = pdf.numPages, zoom = 1, slots = [], pageNow = 1;
      sub.textContent = "PDF · " + n + (n === 1 ? " page" : " pages");
      body.innerHTML = "";
      var pages = h("div", { class: "vpages" }); body.appendChild(pages);
      var live = h("span", { "aria-live": "polite" }, "");
      var label = function() { live.textContent = "Page " + pageNow + " of " + n + " · " + Math.round(zoom * 100) + "%"; };
      var setZoom = function(z) { var top = body.scrollTop / Math.max(1, body.scrollHeight); zoom = z; pages.style.width = (zoom * 100) + "%"; slots.forEach(function(s) { s.free(); }); body.scrollTop = top * body.scrollHeight; label(); check(); };
      v.appendChild(h("div", { class: "zoom" }, [h("button", { "aria-label": "Zoom out", onclick: function() { if (zoom > 1) setZoom(zoom === 2 ? 1.5 : 1); } }, "−"), live, h("button", { "aria-label": "Zoom in", onclick: function() { if (zoom < 2) setZoom(zoom === 1 ? 1.5 : 2); } }, "+")]));
      pdf.getPage(1).then(function(p1) {
        var vp1 = p1.getViewport({ scale: 1 }), ratio = vp1.width + " / " + vp1.height;
        for (var i = 1; i <= n; i++) (function(i) {
          var slot = h("div", { class: "vpage", style: "aspect-ratio:" + ratio }), drawn = false, task = null;
          slot.draw = function() {
            if (drawn) return; drawn = true;
            pdf.getPage(i).then(function(p) {
              var dpr = Math.min(window.devicePixelRatio || 1, 2), w = slot.clientWidth || body.clientWidth, base = p.getViewport({ scale: 1 }), vp = p.getViewport({ scale: w / base.width * dpr });
              var c = document.createElement("canvas"); c.width = Math.floor(vp.width); c.height = Math.floor(vp.height); c.setAttribute("role", "img"); c.setAttribute("aria-label", "Page " + i + " of " + n);
              task = p.render({ canvasContext: c.getContext("2d"), viewport: vp });
              return task.promise.then(function() { if (drawn) { slot.innerHTML = ""; slot.appendChild(c); } });
            }).catch(function() { drawn = false; });
          };
          slot.free = function() { if (task && task.cancel) { try { task.cancel(); } catch (e) { /* ignore */ } } task = null; drawn = false; var c = slot.querySelector("canvas"); if (c) { c.width = 0; c.height = 0; } slot.innerHTML = ""; };
          slots.push(slot); pages.appendChild(slot);
        })(i);
        check(); label();
      });
      /* lazy pages: draw the visible page and one either side, free the rest (iOS canvas memory) */
      var check = function() {
        var top = body.scrollTop, hgt = body.clientHeight, best = 1, bestD = Infinity;
        slots.forEach(function(s, idx) { var y = s.offsetTop - pages.offsetTop, sh = s.offsetHeight, near = y + sh > top - hgt && y < top + 2 * hgt; if (near) s.draw(); else s.free(); var dd = Math.abs(y - top); if (dd < bestD) { bestD = dd; best = idx + 1; } });
        if (best !== pageNow) { pageNow = best; label(); }
      };
      var tick = null; body.addEventListener("scroll", function() { if (tick) return; tick = setTimeout(function() { tick = null; check(); }, 80); }, { passive: true });
      var lastTap = 0; body.addEventListener("touchend", function(e) { if (e.touches && e.touches.length) return; var t = Date.now(); if (t - lastTap < 300) { setZoom(zoom === 1 ? 2 : 1); lastTap = 0; } else lastTap = t; });
      body.addEventListener("dblclick", function() { setZoom(zoom === 1 ? 2 : 1); });
    }).catch(fail);
  }

  /* ----- B10: archive from the inbox (Today + the chat mail card) ----- */
  function archiveToastText(n, inOutlook) {
    if (n === 1) return inOutlook ? "Archived in Outlook too." : "Archived in NRG Agent. It's still in your Outlook inbox.";
    var kept = n - inOutlook;
    if (!kept) return n + " archived in Outlook too.";
    if (kept === n) return n + " archived in NRG Agent. They're still in your Outlook inbox.";
    return n + " archived. " + kept + (kept === 1 ? " is" : " are") + " still in your Outlook inbox.";
  }
  function archiveMail(ids, onUndone) {
    return api(ids.length === 1 ? "/api/mail/" + encodeURIComponent(ids[0]) + "/archive" : "/api/mail/archive", ids.length === 1 ? {} : { ids: ids }).then(function(r) {
      if (!r.ok) return r;
      try { window.localStorage.setItem("agArchiveHint", "1"); } catch (e) { /* ignore */ }
      var n = ids.length === 1 ? (r.archived || 1) : r.archived, moved = ids.length === 1 ? (r.outlook ? 1 : 0) : (r.outlook || 0);
      toast(archiveToastText(n, moved), function() { api("/api/mail/unarchive", { ids: ids }).then(function() { if (onUndone) onUndone(); }); });
      return r;
    });
  }
  /* Swipe left past 96 px or 35 % archives; vertical scroll wins; nothing within 24 px of the left edge (iOS back). */
  function attachSwipe(wrap, row, onArchive) {
    var sx = null, sy = 0, dx = 0, lock = null;
    row.addEventListener("touchstart", function(e) { if (inbox.select) { sx = null; return; } var t = e.touches[0]; if (t.clientX < 24) { sx = null; return; } sx = t.clientX; sy = t.clientY; dx = 0; lock = null; }, { passive: true });
    row.addEventListener("touchmove", function(e) {
      if (sx === null) return; var t = e.touches[0], mx = t.clientX - sx, my = t.clientY - sy;
      if (!lock) { if (Math.abs(mx) < 10 && Math.abs(my) < 10) return; lock = Math.abs(mx) > 1.5 * Math.abs(my) && mx < 0 ? "x" : "y"; if (lock === "x") { state.swiping = true; wrap.classList.add("swiping"); } }
      if (lock !== "x") return; e.preventDefault(); dx = Math.min(0, mx); row.style.transition = "none"; row.style.transform = "translateX(" + dx + "px)";
    }, { passive: false });
    var end = function() { if (lock === "x") { row.style.transition = ""; if (-dx > 96 || -dx > 0.35 * wrap.clientWidth) { row.style.transform = "translateX(-100%)"; onArchive(); } else { row.style.transform = ""; setTimeout(function() { wrap.classList.remove("swiping"); }, 200); } } sx = null; lock = null; setTimeout(function() { state.swiping = false; }, 50); };
    row.addEventListener("touchend", end); row.addEventListener("touchcancel", end);
  }
  var inbox = { select: false, picked: {}, err: {} }; /* err: a failed archive keeps the row and says so in it */
  /* The Inbox section of Today, drawn from the list Today fetched; archive / undo redraw it in place. */
  function inboxSection(view, items) {
    var box = h("div", {});
    var draw = function() {
      box.innerHTML = "";
      var head = h("h2", { class: "sec", style: "display:flex;justify-content:space-between;align-items:center;gap:6px" }, ["Inbox"]);
      var acts = h("span", { style: "display:flex;gap:2px" });
      if (inbox.select) {
        acts.appendChild(h("button", { class: "linkbtn", onclick: function() { items.forEach(function(m) { inbox.picked[m.id] = true; }); draw(); } }, "Select all"));
        acts.appendChild(h("button", { class: "linkbtn", onclick: function() { inbox.select = false; inbox.picked = {}; draw(); } }, "Cancel"));
      } else {
        if (items.length >= 2) acts.appendChild(h("button", { class: "linkbtn", onclick: function() { inbox.select = true; inbox.picked = {}; draw(); } }, "Select"));
        var sync = h("button", { class: "linkbtn", onclick: function() { sync.disabled = true; sync.textContent = "Checking…"; api("/api/mail/sync", {}).then(function() { quietRefresh({ force: true }); }); } }, "Check mail");
        acts.appendChild(sync);
      }
      head.appendChild(acts); box.appendChild(head);
      var hint = false; try { hint = window.localStorage.getItem("agArchiveHint") !== "1"; } catch (e) { hint = false; }
      if (hint && items.length && !inbox.select) box.appendChild(h("div", { class: "hintbox" }, "Done means you handled it. Archive means no action needed; it leaves this list."));
      if (!items.length) { box.appendChild(h("div", { class: "empty" }, "All clear. Nothing new needs you.")); return; }
      var remove = function(ms, undoBack) { var pos = ms.map(function(m) { return items.indexOf(m); }); items = items.filter(function(m) { return ms.indexOf(m) < 0; }); draw(); return function() { pos.forEach(function(p, k) { items.splice(Math.min(p, items.length), 0, ms[k]); }); draw(); if (undoBack) undoBack(); }; };
      box.appendChild(h("div", { class: "list" }, items.map(function(m) {
        return mailRow(m, {
          done: function(rowNote) { api("/api/mail/" + encodeURIComponent(m.id) + "/status", { status: "done" }).then(function(r) { if (!r.ok) { rowNote.textContent = "Couldn't mark it done: " + (r.error || "try again") + "."; return; } var back = remove([m]); toast("Marked done.", function() { api("/api/mail/" + encodeURIComponent(m.id) + "/status", { status: "new" }).then(function() { back(); }); }); }); },
          archive: function() { delete inbox.err[m.id]; var back = remove([m]); archiveMail([m.id], function() { back(); }).then(function(r) { if (!r.ok) { inbox.err[m.id] = "Couldn't archive. Try again."; back(); } }); },
          swipe: true, select: inbox.select, picked: !!inbox.picked[m.id], toggle: function() { inbox.picked[m.id] = !inbox.picked[m.id]; draw(); }, error: inbox.err[m.id] || null
        });
      })));
      if (inbox.select) {
        var ids = items.filter(function(m) { return inbox.picked[m.id]; }).map(function(m) { return m.id; });
        box.appendChild(h("div", { class: "selbar" }, [h("span", { class: "n", role: "status" }, ids.length + " selected"), h("button", { class: "btn pri", disabled: !ids.length, onclick: function() {
          var ms = items.filter(function(m) { return inbox.picked[m.id]; }); inbox.select = false; inbox.picked = {};
          var back = remove(ms); archiveMail(ids, function() { back(); }).then(function(r) { if (!r.ok) { ms.forEach(function(m) { inbox.err[m.id] = "Couldn't archive. Try again."; }); back(); } });
        } }, "Archive " + ids.length)]));
      }
    };
    draw(); view.appendChild(box);
  }

  /* ----- B9: quiet refresh, polling while visible, pull to refresh, push while open, update bar ----- */
  var fresh = { today: { at: 0, json: null }, clients: { at: 0, json: null }, chat: { at: 0 } };
  function updatedLine(key) {
    var t = fresh[key].at ? new Date(fresh[key].at) : new Date();
    var txt = h("span", { "aria-live": "polite" }, "Updated " + t.toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" }));
    var btn = h("button", { class: "linkbtn", onclick: function() { txt.textContent = "Refreshing…"; quietRefresh({ force: true, label: txt }); } }, "Refresh");
    return h("div", { class: "updated", "data-updated": key }, [txt, btn]);
  }
  function screenKey() { return state.tab === "today" ? "today" : state.tab === "clients" && !state.clientId && !state.dealId && state.seg !== "deals" ? "clients" : state.tab === "chat" ? "chat" : null; }
  function uiBusy() {
    var a = document.activeElement;
    if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.tagName === "SELECT" || a.isContentEditable)) return true;
    if (sheetOpen || inbox.select || state.swiping || state.busy) return true;
    var v = document.getElementById("view"); if (!v) return true;
    return Array.prototype.some.call(v.querySelectorAll("button, .note"), function(b) { return /(Sending|Checking|Saving|Working|Uploading|Deleting)…$/.test(b.textContent || ""); });
  }
  /* Fetch the active screen's data; redraw only when it changed, keeping scroll and any open detail. */
  function quietRefresh(opts) {
    opts = opts || {};
    var key = screenKey(); if (!key || document.visibilityState !== "visible") return;
    if (!opts.force && Date.now() - fresh[key].at < 20000) return;
    if (uiBusy() && !opts.label) return;
    if (key === "chat") {
      var ta = document.getElementById("chatInput"); if (state.busy || (ta && ta.value.trim())) return;
      fresh.chat.at = Date.now();
      api("/api/chat/history").then(function(d) { if (!d.ok || state.tab !== "chat" || state.busy) return; if (JSON.stringify(d.messages) !== JSON.stringify(state.messages)) { state.messages = d.messages; render(); } });
      return;
    }
    var url = key === "today" ? todayUrl() : clientsUrl();
    api(url).then(function(d) {
      fresh[key].at = Date.now();
      if (screenKey() !== key || !d.ok) { if (opts.label) opts.label.textContent = d.ok ? "Updated just now" : (d.error || "Couldn't refresh."); return; }
      var j = JSON.stringify(d), v = document.getElementById("view");
      if (j === fresh[key].json || !v || (uiBusy() && !opts.force)) { setUpdated(v, key, opts.label ? "Updated just now" : null); return; }
      fresh[key].json = j; fresh[key].url = url;
      var top = v.scrollTop, tmp = h("div", {}), ptr = v.querySelector(".ptr");
      if (key === "today") drawToday(tmp, d); else drawClients(tmp, d);
      v.replaceChildren.apply(v, Array.prototype.slice.call(tmp.childNodes));
      if (ptr) v.insertBefore(ptr, v.firstChild); /* the pull indicator and its listeners stay */
      v.scrollTop = top;
      setUpdated(v, key, opts.label ? "Updated just now" : null);
    });
  }
  function setUpdated(v, key, text) { var line = v && v.querySelector("[data-updated=" + key + "] span"); if (line) line.textContent = text || "Updated " + new Date(fresh[key].at || Date.now()).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" }); }
  /* Pull to refresh (touch, Today + Clients list): starts only at the top, prevents default only after 8 px of pull. */
  function attachPull(view) {
    var y0 = null, pull = 0, ind = h("div", { class: "ptr", "aria-hidden": "true" }, "Pull to refresh");
    view.insertBefore(ind, view.firstChild);
    view.addEventListener("touchstart", function(e) { y0 = view.scrollTop <= 0 && !sheetOpen && !inbox.select ? e.touches[0].clientY : null; pull = 0; }, { passive: true });
    view.addEventListener("touchmove", function(e) {
      if (y0 === null) return; var dy = e.touches[0].clientY - y0;
      if (dy <= 0 || view.scrollTop > 0) { y0 = null; ind.style.height = "0px"; return; }
      if (dy > 8) { e.preventDefault(); pull = Math.min(72, dy / 2); ind.style.height = pull + "px"; ind.textContent = pull >= 28 ? "Release to refresh" : "Pull to refresh"; }
    }, { passive: false });
    view.addEventListener("touchend", function() {
      if (y0 === null) return; y0 = null;
      if (pull >= 28) { ind.textContent = "Refreshing…"; ind.style.height = "36px"; var lab = view.querySelector("[data-updated] span"); quietRefresh({ force: true, label: lab || ind }); setTimeout(function() { ind.style.height = "0px"; }, 900); }
      else ind.style.height = "0px";
      pull = 0;
    });
  }
  /* New build: /app.js carries AG_APP_BUILD; /api/health says what is live. A window left open on an old build gets the bar. */
  var BOOT_BUILD = window.AG_APP_BUILD || null, buildCheckedAt = 0, hiddenSince = 0, updLater = false;
  function checkBuild(reason) {
    if (!BOOT_BUILD || Date.now() - buildCheckedAt < (reason === "tick" ? 600000 : 30000)) return;
    buildCheckedAt = Date.now();
    fetch("/api/health", { cache: "no-store" }).then(function(r) { return r.json(); }).then(function(d) {
      if (!d || !d.build || d.build === BOOT_BUILD) return;
      var ta = document.getElementById("chatInput"), typing = (ta && ta.value.trim()) || uiBusy();
      if (reason === "return-long" && !typing && !sheetOpen) { reloadApp(); return; }
      if (!updLater) showUpdateBar();
    }).catch(function() { /* offline: try again later */ });
  }
  function reloadApp() { try { var ta = document.getElementById("chatInput"); if (ta && ta.value) window.sessionStorage.setItem("agDraft", ta.value); } catch (e) { /* ignore */ } window.location.reload(); }
  function showUpdateBar() {
    if (document.querySelector(".updbar")) return;
    var bar = h("div", { class: "updbar", role: "status" }, [h("span", {}, "NRG Agent was updated."), h("span", { style: "display:flex;gap:4px" }, [h("button", { class: "btn pri", onclick: reloadApp }, "Reload"), h("button", { class: "btn", onclick: function() { updLater = true; bar.remove(); } }, "Later")])]);
    if (state.tab === "chat") bar.classList.add("attop");
    document.body.appendChild(bar);
  }
  document.addEventListener("visibilitychange", function() {
    if (document.visibilityState === "hidden") { hiddenSince = Date.now(); return; }
    var away = hiddenSince ? Date.now() - hiddenSince : 0; hiddenSince = 0; updLater = false;
    checkBuild(away > 600000 ? "return-long" : "return");
    quietRefresh({});
  });
  window.addEventListener("focus", function() { checkBuild("return"); quietRefresh({}); });
  setInterval(function() {
    if (document.visibilityState !== "visible" || !state.user) return;
    checkBuild("tick");
    var key = screenKey(); if (key === "today" && Date.now() - fresh.today.at >= 60000) quietRefresh({}); else if (key === "clients" && Date.now() - fresh.clients.at >= 120000) quietRefresh({});
  }, 15000);
  function openUrl(u) {
    try {
      var q = new URL(u, window.location.origin).searchParams;
      if (sheetOpen) dismissSheet();
      if (q.get("deal") && /^\d+$/.test(q.get("deal"))) { state.tab = "clients"; state.seg = "deals"; state.dealId = parseInt(q.get("deal"), 10); state.clientId = null; render(); return; }
      if (q.get("client") && /^\d+$/.test(q.get("client"))) { state.tab = "clients"; state.seg = "clients"; state.clientId = parseInt(q.get("client"), 10); render(); return; }
      go(q.get("tab") || "today");
    } catch (e) { go("today"); }
  }
  if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", function(e) {
    var m = e.data || {};
    if (m.type === "nrg:push") { checkBuild("push"); quietRefresh({ force: true }); }
    if (m.type === "nrg:open") openUrl(m.url || "/");
  });

  /* ----- Q2: hand a client to a teammate ----- */
  function sinceText(iso) { var ms = Date.now() - new Date(iso).getTime(), m = Math.round(ms / 60000); if (m < 2) return "just now"; if (m < 60) return m + " min ago"; var hh = Math.round(m / 60); if (hh < 24) return hh + " h ago"; var dd = Math.round(hh / 24); return dd === 1 ? "yesterday" : dd + " days ago"; }
  function shortDate(iso) { return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }); } /* "24 Nov", as the spec writes it */
  function lastSeenText(iso) {
    if (!iso) return "invited, not signed in yet";
    var t = new Date(iso), ms = Date.now() - t.getTime();
    if (ms < 300000) return "active now";
    if (t.toDateString() === new Date().toDateString()) return "last seen today " + t.toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" });
    if (ms < 6 * 86400000) return "last seen " + t.toLocaleDateString("en-CA", { weekday: "short" });
    return "last seen " + shortDate(iso);
  }
  function ownerRow(c, team, onChanged) {
    var holder = team.holder, sub = holder.me ? (team.assigned_by && team.assigned_at ? "Assigned to you by " + team.assigned_by.first + ", " + shortDate(team.assigned_at) : "You") : holder.name;
    return h("div", { class: "list", style: "margin-top:10px" }, h("div", { class: "item" }, [h("div", { class: "grow" }, [h("div", { class: "t" }, "Owner"), h("div", { class: "sub" }, sub)]),
      team.can_change ? h("button", { class: "btn", onclick: function() { assignSheet(c, team, onChanged); } }, "Change") : null]));
  }
  function assignSheet(c, team, onChanged) {
    var first = c.name.split(" ")[0], pick = team.holder.id, btn, note = h("div", { class: "note" }), group = h("div", { role: "radiogroup", "aria-label": "Hand " + c.name + " to" });
    var body = h("div", {}, [h("h3", {}, "Hand " + c.name + " to…"), group, note]);
    var members = [];
    var paint = function() {
      group.innerHTML = "";
      members.forEach(function(m) {
        var signed = !!m.last_seen_at || m.me, on = m.id === pick;
        var row = h("button", { class: "radio-row", role: "radio", "aria-checked": on ? "true" : "false", "aria-disabled": signed ? null : "true", onclick: function() { if (!signed) return; pick = m.id; paint(); } }, [h("span", { class: "dot", "aria-hidden": "true" }),
          h("span", { class: "grow" }, [h("span", { class: "t", style: "display:block" }, (m.me ? "You · " : "") + (m.name || m.email) + " · " + (m.role === "owner" ? "Owner" : "Member")), h("span", { class: "sub", style: "display:block" }, signed ? (m.me ? (m.id === team.holder.id ? "has " + first + " now" : "") : lastSeenText(m.last_seen_at)) : "Can be assigned after they sign in")])]);
        group.appendChild(row);
      });
      var target = members.filter(function(m) { return m.id === pick; })[0];
      var tname = target ? (target.me ? "you" : (target.name || target.email).split(" ")[0]) : "";
      note.textContent = !target || pick === team.holder.id ? "" : (target.me ? first + " comes back to your list" : first + " moves to " + tname + "'s list") + " with the notes, open to-dos, waiting drafts and listing alerts that go with " + first + ". Emails stay in the mailbox they arrived in; deals stay with whoever started them." + (target.me ? "" : " You still see " + first + " under Clients → Team.");
      btn.disabled = !target || pick === team.holder.id;
      btn.textContent = target && pick !== team.holder.id ? "Hand to " + (target.me ? "me" : tname) : "Hand over";
    };
    btn = h("button", { class: "btn pri block", style: "margin-top:12px", disabled: true, onclick: function() {
      btn.disabled = true; btn.textContent = "Saving…";
      api("/api/clients/" + c.id + "/assign", { user_id: pick }).then(function(r) { if (!r.ok) { btn.disabled = false; note.textContent = r.error || "Couldn't hand over."; paint(); return; } dismissSheet(); toast(r.text || (c.name + " handed over.")); if (onChanged) onChanged(r); });
    } }, "Hand over");
    body.appendChild(btn); body.appendChild(h("button", { class: "btn block", style: "margin-top:8px", onclick: dismissSheet }, "Cancel"));
    openSheet("assign", body, { label: "Hand " + c.name + " to someone on your team" });
    api("/api/setup/team").then(function(d) { members = (d.members || []).slice().sort(function(a, b) { return (b.me ? 1 : 0) - (a.me ? 1 : 0); }); paint(); });
  }

  /* ----- Q1: Team page (More → Team, owners on plans with seats) ----- */
  function renderTeam(view) {
    view.appendChild(h("button", { class: "back", onclick: function() { go("more"); } }, "‹ More"));
    var box = h("div", {}, h("div", { class: "empty" }, "Loading…")); view.appendChild(box);
    var load = function() { loadSetup(function(s) { api("/api/setup/team").then(function(d) { state.teamGroups = d.groups || []; state.teamCanEdit = !!d.can_edit; draw(s, d.members || []); }); }); };
    var draw = function(s, members) {
      box.innerHTML = "";
      var seats = (s && s.seats) || { used: members.length, included: members.length, max: members.length }, full = seats.used >= seats.included; /* Rome 2026-11-24: extra seats are not billed yet, so the cap is the included seats */
      box.appendChild(h("div", { class: "hello" }, "Team"));
      box.appendChild(h("p", { class: "summary" }, seats.used + " of " + seats.included + " seats used. Each teammate signs in with their own email and connects their own calendar."));
      box.appendChild(h("div", { class: "prog", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(seats.included), "aria-valuenow": String(seats.used), "aria-label": "Seats used" }, h("i", { style: "width:" + Math.min(100, Math.round(100 * seats.used / Math.max(1, seats.included))) + "%" })));
      box.appendChild(h("div", { class: "list" }, members.map(function(m) {
        var live = m.last_seen_at && Date.now() - new Date(m.last_seen_at).getTime() < 300000;
        return h("div", { class: "item" }, [h("span", { class: "status-dot" + (m.me || live ? " on" : m.last_seen_at ? "" : " pending") }), h("div", { class: "grow" }, [h("div", { class: "t" }, (m.name || m.email) + (m.me ? " (you)" : "")), h("div", { class: "sub" }, m.email + " · " + (m.role === "owner" ? "Owner" : m.role === "lead" ? "Team lead" : "Member") + (m.group ? " · " + m.group : "") + " · " + (m.me ? "active now" : lastSeenText(m.last_seen_at)))]),
          h("button", { class: "btn", onclick: function() { manageSheet(m, load); } }, "Manage")]);
      })));
      var form = h("div", { class: "card", style: "margin-top:12px;display:none" }), note = h("div", { class: "note", role: "status" });
      var tn = h("input", { id: "tName", autocomplete: "name" }), te = h("input", { id: "tEmail", type: "email", autocomplete: "off" }), send = h("button", { class: "btn pri" }, "Send invite");
      send.onclick = function() { send.disabled = true; note.textContent = "Sending…"; api("/api/setup/team/invite", { name: tn.value.trim(), email: te.value.trim() }).then(function(r) { send.disabled = false; note.textContent = r.text || r.error || ""; if (r.ok) { tn.value = ""; te.value = ""; load(); } }); };
      form.appendChild(h("div", { class: "field" }, [h("label", { for: "tName" }, "Name"), tn])); form.appendChild(h("div", { class: "field" }, [h("label", { for: "tEmail" }, "Email"), te]));
      form.appendChild(h("div", { class: "note" }, "They get an email with sign-in steps. They sign in at app.nrgtech.ca with this email and a 6-digit code; there is no password."));
      form.appendChild(h("div", { class: "row-btns", style: "align-items:center" }, [send])); form.appendChild(note);
      if (full) box.appendChild(h("p", { class: "note", style: "margin-top:12px" }, "All " + seats.included + " seats are in use."));
      box.appendChild(h("button", { class: "btn block pri", style: "margin-top:12px", disabled: full, onclick: function() { form.style.display = ""; tn.focus(); } }, "Invite a teammate"));
      box.appendChild(form);
      /* P2: performance for a period (owner of a team) + the shared facts every teammate's assistant uses */
      var isOwner = members.some(function(m) { return m.me && m.role === "owner"; });
      if (isOwner && members.length > 1) {
        var pbox = h("div", { id: "ag-perf" }); box.appendChild(pbox);
        api("/api/today?scope=team&period=" + todayPeriod()).then(function(t) { if (!t.ok) return; pbox.appendChild(h("div", { class: "row2", style: "margin-top:18px" }, [h("h2", { class: "sec", style: "margin:0" }, "Performance"), periodChips(t)])); perfSection(pbox, t, { noHead: true }); });
      }
      if (isOwner && members.length > 1) { teamsEditor(box, members); routingEditor(box); goalsEditor(box, members); auditLog(box); } /* P3, P4, P5 */
      box.appendChild(h("h2", { class: "sec" }, "Team knowledge"));
      var ta = h("textarea", { id: "teamFacts", rows: "6", style: "width:100%", placeholder: "Office address, lawyer and lender contacts, standard clauses, how the team signs off…", "aria-label": "Team facts" }), fnote = h("div", { class: "note", role: "status" });
      var fsave = h("button", { class: "btn pri", onclick: function() { fsave.disabled = true; fnote.textContent = "Saving…"; api("/api/setup/team/facts", { text: ta.value }).then(function(r) { fsave.disabled = false; fnote.textContent = r.text || r.error || ""; }); } }, "Save facts");
      var fcard = h("div", { class: "card" }, [h("div", { class: "sub" }, "Facts and clauses the assistant uses in every teammate's drafts and answers."), ta, h("div", { class: "row-btns", style: "align-items:center" }, [fsave]), fnote]);
      box.appendChild(fcard);
      api("/api/setup/team/facts").then(function(f) { if (!f.ok) { fnote.textContent = f.error || ""; return; } ta.value = f.facts || ""; if (!f.can_edit) { ta.disabled = true; fsave.style.display = "none"; } fnote.textContent = (f.library_count ? f.library_count + " shared file" + (f.library_count === 1 ? "" : "s") + " in the library. " : "") + (f.can_edit ? (f.updated_at ? "Last saved " + String(f.updated_at).slice(0, 10) + "." : "Nothing saved yet.") : "Set by the account owner."); });
    };
    load();
  }
  /* P3: where new website and portal leads land. Rules run top to bottom; the first match wins. */
  /* P4: team goal, each teammate's goal, the Monday team brief, the CSV export */
  function goalsEditor(box, members) {
    var wrap = h("div", { id: "ag-goals" }); box.appendChild(wrap);
    api("/api/setup/team/goals").then(function(g) {
      if (!g.ok) { wrap.appendChild(h("div", { class: "note" }, g.error || "")); return; }
      wrap.appendChild(h("h2", { class: "sec" }, "Goals and GCI · " + g.year));
      var teamInp = h("input", { class: "money", type: "number", inputmode: "numeric", min: "0", step: "1000", id: "teamGoal", placeholder: "0", "aria-label": "Team GCI goal" }); if (g.team_goal) teamInp.value = String(g.team_goal);
      var agentInps = {}, rows = h("div", { class: "list" }, (g.agents || []).map(function(a) { var inp = h("input", { class: "money", type: "number", inputmode: "numeric", min: "0", step: "1000", placeholder: "0", "aria-label": "Goal for " + a.name, style: "width:120px" }); if (a.goal) inp.value = String(a.goal); agentInps[a.id] = inp;
        return h("div", { class: "item", style: "flex-wrap:wrap" }, [h("div", { class: "grow" }, [h("div", { class: "t" }, a.me ? "You" : a.name), h("div", { class: "sub" }, "GCI " + amt(a.gci) + (a.pct != null ? " · " + a.pct + "% of goal" : "") + (a.pending ? " · " + amt(a.pending) + " pending" : ""))]), h("span", { class: "sub" }, "$"), inp]); }));
      var briefCb = h("input", { type: "checkbox", id: "teamBrief" }); briefCb.checked = g.team_brief !== false;
      var note = h("div", { class: "note", role: "status" });
      var save = h("button", { class: "btn pri", onclick: function() { var agents = {}; Object.keys(agentInps).forEach(function(id) { agents[id] = Number(agentInps[id].value) || 0; }); save.disabled = true; note.textContent = "Saving…"; api("/api/setup/team/goals", { year: g.year, team_goal: Number(teamInp.value) || 0, agents: agents, team_brief: briefCb.checked }).then(function(x) { save.disabled = false; note.textContent = x.text || x.error || ""; if (x.ok) toast("Goals saved."); }); } }, "Save goals");
      var period = todayPeriod();
      wrap.appendChild(h("div", { class: "card" }, [h("div", { class: "body" }, ["Team GCI so far: ", h("b", {}, amt(g.team_gci)), g.team_goal ? " of " + amt(g.team_goal) + " · " + (g.pace && g.pace.label || "") : "", g.team_pending ? " · " + amt(g.team_pending) + " pending" : "", " ", amtToggle()]),
        h("div", { class: "sub" }, "Gross commission before the brokerage split; a deal counts when it is Closed with a completion date this year. Set each deal's commission on its page."),
        h("div", { class: "row-btns", style: "align-items:center" }, [h("label", { for: "teamGoal", class: "sub" }, "Team goal $"), teamInp]), h("div", { class: "sub", style: "margin-top:4px" }, "Each teammate's goal:"), rows,
        h("label", { style: "display:flex;gap:8px;align-items:center;font-size:14px" }, [briefCb, "Send me a team brief every Monday at my brief time"]),
        h("div", { class: "row-btns", style: "align-items:center" }, [save, h("a", { class: "btn", href: "/api/team/export.csv?period=" + period, download: "nrg-agent-team-" + period + ".csv" }, "Export CSV · " + { week: "this week", month: "this month", quarter: "this quarter" }[period])]), note]));
    });
  }
  function routingEditor(box) {
    var wrap = h("div", { id: "ag-routing-editor" }); box.appendChild(wrap);
    api("/api/setup/team/routing").then(function(r) {
      if (!r.ok) { wrap.appendChild(h("div", { class: "note" }, r.error || "")); return; }
      wrap.appendChild(h("h2", { class: "sec" }, "Lead routing"));
      var cfg = r.config || {}, rules = (r.rules || []).map(function(x) { return { source: x.source, language: x.language || "any", to: x.to, pool: x.pool || null }; }), members = r.members || [];
      var sel = function(opts, val, onch, label) { var e = h("select", { "aria-label": label, style: "font:inherit;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:inherit;max-width:100%" }, opts.map(function(o) { var op = h("option", { value: String(o[0]) }, o[1]); if (String(o[0]) === String(val)) op.selected = true; return op; })); e.onchange = function() { onch(e.value); }; return e; };
      var toOpts = [["round_robin", "Round robin (teammates who signed in)"]].concat((r.groups || []).map(function(g) { return ["group:" + g.id, g.name + " · round robin"]; })).concat(members.map(function(m) { return ["user:" + m.id, (m.me ? "Me" : m.name) + (m.owner ? " (owner)" : "") + (m.signed_in ? "" : " · not signed in yet")]; }));
      var list = h("div", { class: "list" });
      var drawRules = function() {
        list.innerHTML = "";
        if (!rules.length) { list.appendChild(h("div", { class: "empty" }, "No rules: every lead lands with you.")); return; }
        rules.forEach(function(rule, i) {
          list.appendChild(h("div", { class: "item", style: "flex-wrap:wrap;gap:6px 8px;align-items:center" }, [h("div", { class: "sub", style: "width:100%" }, "Rule " + (i + 1) + (i === 0 ? " · checked first" : "")),
            sel(r.sources, rule.source, function(v) { rule.source = v; }, "Which leads"), sel(r.languages, rule.language, function(v) { rule.language = v; }, "Language"), h("span", { class: "sub" }, "go to"), sel(toOpts, rule.to, function(v) { rule.to = v; }, "Send to"),
            h("button", { class: "linkbtn", onclick: function() { rules.splice(i, 1); drawRules(); } }, "Remove")]));
        });
      };
      drawRules();
      var mode = sel([["auto", "Automatic: on once 2 teammates have signed in"], ["on", "On"], ["off", "Off: every lead lands with me"]], cfg.on === true ? "on" : cfg.on === false ? "off" : "auto", function(v) { cfg.on = v === "on" ? true : v === "off" ? false : null; }, "Routing");
      var wait = sel([[0, "Never move it"], [10, "After 10 min, move it to the next agent"], [15, "After 15 min, move it to the next agent"], [30, "After 30 min, move it to the next agent"], [60, "After 60 min, move it to the next agent"]], cfg.no_reply_min, function(v) { cfg.no_reply_min = Number(v); }, "No reply");
      var alertCb = h("input", { type: "checkbox", id: "rtAlert" }); alertCb.checked = cfg.alert_owner !== false;
      var note = h("div", { class: "note", role: "status" }, r.effective ? "Routing is on." : (cfg.on === false ? "Routing is off: every lead lands with you." : "Routing starts once two teammates have signed in."));
      var save = h("button", { class: "btn pri", onclick: function() { save.disabled = true; note.textContent = "Saving…"; api("/api/setup/team/routing", { on: cfg.on, no_reply_min: cfg.no_reply_min, alert_owner: alertCb.checked, rules: rules }).then(function(x) { save.disabled = false; note.textContent = x.text || x.error || ""; if (x.ok) toast(x.text || "Saved."); }); } }, "Save routing");
      wrap.appendChild(h("div", { class: "card" }, [h("div", { class: "sub" }, "Where a new website or portal lead lands. Rules run top to bottom, the first match wins; a lead from someone already on the team's list stays with whoever holds them. Round robin skips teammates who have never signed in."),
        h("div", { class: "field" }, [h("label", {}, "Routing"), mode]), list, h("div", { class: "row-btns" }, [h("button", { class: "btn", onclick: function() { rules.push({ source: "any", language: "any", to: "round_robin", pool: null }); drawRules(); } }, "Add rule")]),
        h("div", { class: "field" }, [h("label", {}, "When the agent hasn't replied"), wait]), h("label", { style: "display:flex;gap:8px;align-items:center;font-size:14px" }, [alertCb, "Alert me when a lead is moved"]), h("div", { class: "row-btns", style: "align-items:center" }, [save]), note]));
      if (r.log && r.log.length) { wrap.appendChild(h("h2", { class: "sec" }, "Routing log")); wrap.appendChild(h("div", { class: "list" }, r.log.map(function(l) { return h("div", { class: "item" }, [h("div", { class: "grow" }, [h("div", { class: "t" }, l.line), h("div", { class: "sub" }, sinceText(l.at))])]); }))); }
    });
  }
  /* P5: teams inside the account (owner) */
  function teamsEditor(box, members) {
    var wrap = h("div", { id: "ag-teams" }); box.appendChild(wrap);
    api("/api/setup/team/groups").then(function(g) {
      if (!g.ok) return;
      wrap.appendChild(h("h2", { class: "sec" }, "Teams"));
      var note = h("div", { class: "note", role: "status" });
      var list = h("div", { class: "list" }, (g.groups || []).map(function(t) {
        return h("div", { class: "item", style: "flex-wrap:wrap" }, [h("div", { class: "grow" }, [h("div", { class: "t" }, t.name), h("div", { class: "sub" }, (t.members.length ? t.members.map(function(m) { return (m.role === "lead" ? "★ " : "") + m.name.split(" ")[0]; }).join(", ") : "No agents yet") + (t.lead ? "" : " · no lead yet"))]),
          h("button", { class: "btn sm", onclick: function() { var nn = window.prompt("Team name", t.name); if (nn == null || !nn.trim()) return; api("/api/setup/team/groups", { action: "rename", id: t.id, name: nn.trim() }).then(function(r) { note.textContent = r.text || r.error || ""; if (r.ok) render(); }); } }, "Rename"),
          h("button", { class: "btn sm danger", onclick: function() { if (!window.confirm("Remove the team " + t.name + "? Its agents stay on the account, on no team.")) return; api("/api/setup/team/groups", { action: "delete", id: t.id }).then(function(r) { note.textContent = r.text || r.error || ""; if (r.ok) render(); }); } }, "Remove")]);
      }));
      if (!(g.groups || []).length) list.appendChild(h("div", { class: "empty" }, "No teams yet. Add one, then move agents into it from Manage and pick a team lead."));
      var nameIn = h("input", { id: "newTeam", placeholder: "Team name, e.g. Kanata", autocomplete: "off", style: "flex:1;min-width:160px" });
      var add = h("button", { class: "btn pri", onclick: function() { if (!nameIn.value.trim()) { nameIn.focus(); return; } add.disabled = true; api("/api/setup/team/groups", { action: "create", name: nameIn.value.trim() }).then(function(r) { add.disabled = false; note.textContent = r.text || r.error || ""; if (r.ok) { toast(r.text); render(); } }); } }, "Add team");
      wrap.appendChild(h("div", { class: "card" }, [h("div", { class: "sub" }, "Teams inside your account. A team lead sees their team's Today and clients and can hand clients around inside the team; routing rules can send leads to a team. ★ marks the lead."), list, h("div", { class: "row-btns", style: "align-items:center;margin-top:6px" }, [nameIn, add]), note]));
    });
  }
  /* P5: the audit log (owner) */
  function auditLog(box) {
    var wrap = h("div", { id: "ag-audit-log" }); box.appendChild(wrap);
    var type = state.auditType || "all";
    api("/api/team/audit?type=" + type + "&limit=30").then(function(a) {
      if (!a.ok) return;
      wrap.appendChild(h("h2", { class: "sec" }, "Audit log"));
      wrap.appendChild(h("div", { class: "chips", role: "group", "aria-label": "Event type" }, ["all"].concat(a.groups || []).map(function(t) { return h("button", { class: "chip" + (t === type ? " on" : ""), onclick: function() { state.auditType = t; render(); } }, t === "all" ? "All" : t.charAt(0).toUpperCase() + t.slice(1)); })));
      wrap.appendChild(a.events.length ? h("div", { class: "list audit" }, a.events.map(function(e) { return h("div", { class: "item" }, [h("div", { class: "grow" }, [h("div", { class: "t" }, e.who + " · " + e.type.replace(/_/g, " ")), h("div", { class: "sub" }, (e.detail ? e.detail + " · " : "") + new Date(e.at).toLocaleString("en-CA", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }))])]); })) : h("div", { class: "empty" }, "No events of this kind yet."));
      wrap.appendChild(h("div", { class: "row-btns", style: "margin-top:8px" }, h("a", { class: "btn", href: "/api/team/audit.csv?type=" + type, download: "nrg-agent-audit-" + type + ".csv" }, "Export audit CSV")));
    });
  }
  function manageSheet(m, after) {
    var nm = h("input", { id: "mName", value: m.name || "", autocomplete: "off" }), note = h("div", { class: "note", role: "status" });
    var save = h("button", { class: "btn pri", onclick: function() { save.disabled = true; note.textContent = "Saving…"; api("/api/setup/team/rename", { user_id: m.id, name: nm.value.trim() }).then(function(r) { save.disabled = false; note.textContent = r.text || r.error || ""; if (r.ok) { dismissSheet(); toast(r.text || "Saved."); after(); } }); } }, "Save name");
    var kids = [h("h3", {}, m.name || m.email), h("div", { class: "sub", style: "margin-bottom:10px" }, m.email), h("div", { class: "field" }, [h("label", { for: "mName" }, "Name"), nm]), h("div", { class: "row-btns", style: "align-items:center" }, [save]), note];
    if (state.teamCanEdit && (state.teamGroups || []).length) { /* P5: team + role */
      var gsel = h("select", { "aria-label": "Team", style: "font:inherit;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:inherit" }, [["", "No team"]].concat(state.teamGroups.map(function(g) { return [String(g.id), g.name]; })).map(function(o) { var e = h("option", { value: o[0] }, o[1]); if (String(m.group_id || "") === o[0]) e.selected = true; return e; }));
      gsel.onchange = function() { api("/api/setup/team/groups", { action: "move", user_id: m.id, group_id: gsel.value ? Number(gsel.value) : null }).then(function(r) { note.textContent = r.text || r.error || ""; if (r.ok) after(); }); };
      kids.push(h("div", { class: "field", style: "margin-top:10px" }, [h("label", {}, "Team"), gsel]));
      if (m.role !== "owner" && !m.me) kids.push(h("button", { class: "btn block", style: "margin-top:8px", onclick: function() { api("/api/setup/team/groups", { action: "role", user_id: m.id, role: m.role === "lead" ? "member" : "lead" }).then(function(r) { note.textContent = r.text || r.error || ""; if (r.ok) { toast(r.text); dismissSheet(); after(); } }); } }, m.role === "lead" ? "Make a member again" : "Make team lead"));
    }
    if (!m.me && m.role !== "owner") {
      kids.push(h("button", { class: "btn block", style: "margin-top:14px", onclick: function() { note.textContent = "Sending…"; api("/api/setup/team/invite", { name: m.name || "", email: m.email }).then(function(r) { note.textContent = r.text || r.error || ""; }); } }, "Send the invite again"));
      kids.push(h("button", { class: "btn block", style: "margin-top:8px;color:var(--red);border-color:var(--red)", onclick: function() {
        if (!window.confirm("Remove " + (m.name || m.email) + " from your team? They're signed out now. Their clients come back to you.")) return;
        api("/api/setup/team/remove", { user_id: m.id }).then(function(r) { if (r.ok) { dismissSheet(); toast(r.text || "Removed."); after(); } else note.textContent = r.text || r.error || "Couldn't remove."; });
      } }, "Remove from team"));
    }
    openSheet("manage", h("div", {}, kids), { label: "Manage " + (m.name || m.email), focus: "#mName" });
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
  api("/api/me").then(function(d) { if (d.ok) { state.user = d.user; state.access = d.access || null; applyBrandLinks(); if (d.access && d.access.allowed === false) render(); else { loadSetup(function() { if (state.tab !== "setup") render(); }); loadHistory(); } } else render(); });
}
