#!/usr/bin/env python3
"""Slice 1: Shift+Enter multiline in public chat + admin revision chat; portal/document price layout fix
(price basis on its own line, long explanations split into a note)."""
import os, sys, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_SLICE1 */"
if MARK in src: print("already applied"); sys.exit(0)
def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count: raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

# ---------- public chat: textarea + Enter/Shift+Enter ----------
rep('<input type="text" id="aiChatInput" placeholder="Type your answer, or pick an option above..." autocomplete="off">',
    '<textarea id="aiChatInput" rows="1" placeholder="Type your answer, or pick an option above... (Enter to send, Shift+Enter for a new line)"></textarea>')
rep("""  .ai-chat-form input {
    flex: 1; min-width: 0; background: var(--bg-raised); border: 1px solid var(--border-strong); border-radius: var(--radius-pill);
    padding: 12px 18px; color: var(--text); font-family: var(--font-sans); font-size: 14.5px; outline: none;
  }
  .ai-chat-form input:focus { border-color: var(--accent); }""",
"""  .ai-chat-form input, .ai-chat-form textarea {
    flex: 1; min-width: 0; background: var(--bg-raised); border: 1px solid var(--border-strong); border-radius: 22px;
    padding: 12px 18px; color: var(--text); font-family: var(--font-sans); font-size: 14.5px; outline: none;
    resize: none; line-height: 1.4; max-height: 160px; overflow-y: auto;
  }
  .ai-chat-form input:focus, .ai-chat-form textarea:focus { border-color: var(--accent); }
  .ai-chat-form { align-items: flex-end; }""")
rep("""  if (form) {
    form.addEventListener('submit', function(e) {
      e.preventDefault();
      if (stage !== 'chat') return;""",
"""  if (inputEl) {
    inputEl.addEventListener('keydown', function(e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        if (form && typeof form.requestSubmit === 'function') form.requestSubmit();
        else if (form) form.dispatchEvent(new Event('submit', { cancelable: true }));
      }
    });
    inputEl.addEventListener('input', function() {
      inputEl.style.height = 'auto';
      inputEl.style.height = Math.min(inputEl.scrollHeight, 160) + 'px';
    });
  }

  if (form) {
    form.addEventListener('submit', function(e) {
      e.preventDefault();
      if (stage !== 'chat') return;""")
rep("""      inputEl.value = '';
      sendToServer();
    });
  }
})();""",
"""      inputEl.value = '';
      inputEl.style.height = 'auto';
      sendToServer();
    });
  }
})();""")

# ---------- admin revision modal: textarea + Enter/Shift+Enter ----------
rep('<input type="text" id="revisionInput" placeholder="What should change about this proposal?" autocomplete="off">',
    '<textarea id="revisionInput" rows="1" placeholder="What should change? (Enter to send, Shift+Enter for a new line)"></textarea>', 2)
m = re.search(r"  \.revision-modal-footer input \{([^}]*)\}\n", src)
if not m: raise SystemExit("revision input css not found")
src = src.replace(m.group(0), m.group(0) + "  .revision-modal-footer textarea {" + m.group(1).rstrip() + " resize: none; line-height: 1.4; max-height: 180px; overflow-y: auto; }\n  .revision-modal-footer textarea:focus { border-color: #4fa7b8; }\n  .revision-modal-footer textarea:disabled { opacity: .5; }\n  .revision-modal-footer form { align-items: flex-end; }\n")
rep("""        input = i; sendBtn = s; form = f;
        f.addEventListener('submit', function(e){
          e.preventDefault();
          var text = (i.value || '').trim();
          if (!text) return;
          addMsg('user', text);
          history.push({ role: 'user', content: text });
          i.value = '';
          sendToServer();
        });""",
"""        input = i; sendBtn = s; form = f;
        i.addEventListener('keydown', function(e){
          if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
            e.preventDefault();
            if (typeof f.requestSubmit === 'function') f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true }));
          }
        });
        i.addEventListener('input', function(){ i.style.height = 'auto'; i.style.height = Math.min(i.scrollHeight, 180) + 'px'; });
        f.addEventListener('submit', function(e){
          e.preventDefault();
          var text = (i.value || '').trim();
          if (!text) return;
          addMsg('user', text);
          history.push({ role: 'user', content: text });
          i.value = '';
          i.style.height = 'auto';
          sendToServer();
        });""")

# ---------- price basis normalization ----------
rep("function computeDownpaymentAmount(cp) {",
MARK + """
function splitPriceBasis(basis) {
  var s = String(basis || "").trim();
  if (!s) return { basis: "", note: "" };
  var m = s.match(/^(.{2,40}?)\\s*(?:—|–|;|\\(|:|,\\s(?=[a-z]))\\s*(.+)$/);
  if (m && s.length > 32) return { basis: m[1].replace(/[\\s,]+$/, ""), note: m[2].replace(/\\)$/, "").trim() };
  if (s.length > 40) return { basis: s.slice(0, 38).replace(/\\s+\\S*$/, "") + "…", note: s };
  return { basis: s, note: "" };
}
function computeDownpaymentAmount(cp) {""")

# portal: price column wraps, basis under the amount, note under the description
rep("""  .portal-service-row .price { font-family: var(--font-mono); font-size: 13.5px; color: var(--accent); white-space: nowrap; flex: none; }""",
"""  .portal-service-row .price { font-family: var(--font-mono); font-size: 13.5px; color: var(--accent); white-space: normal; flex: 0 0 auto; max-width: 38%; text-align: right; }
  .portal-service-row .basis { font-family: var(--font-sans); font-size: 11.5px; color: var(--text-secondary); margin-top: 3px; }
  .portal-service-row .pnote { font-size: 12px; color: var(--text-secondary); margin-top: 6px; font-style: italic; }""")
rep("""    const priceStr = fmtRange(s.price_low, s.price_high, s.price_basis ? " " + s.price_basis : "");
    return `<div class="portal-service-row">
      <div><div class="name">${escapeHtml(s.headline || s.category || "")}</div><div class="desc">${escapeHtml(s.description || "")}</div></div>
      <div class="price">${escapeHtml(priceStr)}</div>
    </div>`;""",
"""    const pb = splitPriceBasis(s.price_basis);
    const priceStr = fmtRange(s.price_low, s.price_high, "");
    return `<div class="portal-service-row">
      <div><div class="name">${escapeHtml(s.headline || s.category || "")}</div><div class="desc">${escapeHtml(s.description || "")}</div>${pb.note ? `<div class="pnote">${escapeHtml(pb.note)}</div>` : ""}</div>
      <div class="price">${escapeHtml(priceStr)}${pb.basis ? `<div class="basis">${escapeHtml(pb.basis)}</div>` : ""}</div>
    </div>`;""")
# document: same treatment
rep("""        ) + " <span class=\\"pdoc-price-basis\\">" + escapeHtml(s.price_basis || "") + "</span>"
      : "Included in package";""",
"""        ) + " <span class=\\"pdoc-price-basis\\">" + escapeHtml(splitPriceBasis(s.price_basis).basis) + "</span>" + (splitPriceBasis(s.price_basis).note ? "<div class=\\"pdoc-price-note\\">" + escapeHtml(splitPriceBasis(s.price_basis).note) + "</div>" : "")
      : "Included in package";""")
rep("""  .pdoc-price { font-size: 15px; font-weight: 700; color: var(--accent); }""",
"""  .pdoc-price { font-size: 15px; font-weight: 700; color: var(--accent); }
  .pdoc-price-note { font-size: 12.5px; font-weight: 400; color: var(--text-secondary); margin-top: 4px; font-style: italic; }""")

open(W, "w", encoding="utf-8").write(src)
print("slice 1 applied")
