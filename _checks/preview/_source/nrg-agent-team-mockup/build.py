#!/usr/bin/env python3
"""Builds the NRG Agent Team-view mockup (sample data, mockup only).

Output: _checks/preview/nrg-agent-team-mockup.html (self-contained: fonts, icons, wordmark inlined)
        _checks/preview/nrg-agent-team-mockup-1280.png and -390.png (headless Chrome, full page)
Run:    python3 _checks/preview/_source/nrg-agent-team-mockup/build.py
"""
import base64, os, re, subprocess, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))
OUT_DIR = os.path.join(ROOT, "_checks", "preview")
OUT_HTML = os.path.join(OUT_DIR, "nrg-agent-team-mockup.html")
FONTS = os.path.join(ROOT, "NRGTech-Social-Media", "_source", "fonts")
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

# Same SVGs as the live app (nrg-ai/src/b0_agent_client.js:220-225)
MESH = ('<svg viewBox="11 9 44.5 48" aria-hidden="true"><line x1="18" y1="16" x2="48" y2="22" stroke="#6b79d6" stroke-width="3"/>'
        '<line x1="48" y1="22" x2="28" y2="50" stroke="#1f7d90" stroke-width="3"/><line x1="28" y1="50" x2="18" y2="16" stroke="#1f7d90" stroke-width="3"/>'
        '<circle cx="18" cy="16" r="6" fill="#1f7d90"/><circle cx="48" cy="22" r="6.5" fill="#6b79d6"/><circle cx="28" cy="50" r="6" fill="#1f7d90"/></svg>')
ICONS = {
    "I_CHAT": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    "I_TODAY": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4M8.5 14.5l2 2 4-4"/></svg>',
    "I_CLIENTS": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.8 14.2c2.3.2 4 1.8 4.7 4.8"/></svg>',
    "I_MORE": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
}


def b64(path):
    with open(path, "rb") as f:
        return base64.b64encode(f.read()).decode("ascii")


def font_faces():
    css = []
    for w in (400, 500, 600, 700, 800):
        css.append('@font-face{font-family:"Inter";font-weight:%d;font-style:normal;font-display:block;src:url(data:font/ttf;base64,%s) format("truetype");}'
                   % (w, b64(os.path.join(FONTS, "Inter-%d.ttf" % w))))
    for w in (500, 600):
        css.append('@font-face{font-family:"IBM Plex Mono";font-weight:%d;font-style:normal;font-display:block;src:url(data:font/woff2;base64,%s) format("woff2");}'
                   % (w, b64(os.path.join(FONTS, "IBMPlexMono-%d.woff2" % w))))
    # 750 / 650 weights used by the app snap to the nearest file
    return "\n".join(css)


def build_html():
    with open(os.path.join(HERE, "template.html"), encoding="utf-8") as f:
        s = f.read()
    s = s.replace("/*FONTS*/", font_faces())
    s = s.replace("<!--MESH-->", MESH)
    for k, v in ICONS.items():
        s = s.replace("<!--%s-->" % k, v)
    notes = re.findall(r'<div class="n">(<div class="note">.*?</div>)</div>', s, flags=re.S)
    assert len(notes) == 5, len(notes)
    s = s.replace("<!--SIDENOTES-->", "\n".join(notes))
    s = s.replace("/*WORDMARK*/", b64(os.path.join(HERE, "wordmark-teal-480.png")))
    assert "<!--" not in s.replace("<!-- =====", ""), "unreplaced placeholder"
    with open(OUT_HTML, "w", encoding="utf-8") as f:
        f.write(s)
    return s


CHROME_ARGS = ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", "--allow-file-access-from-files"]


def host_page(width, probe):
    """Headless Chrome will not make a window narrower than 500 px, so the page is framed in an iframe of the exact width."""
    js = ('<script>var f=document.getElementById("f");f.addEventListener("load",function(){var d=f.contentDocument;'
          'd.fonts.ready.then(function(){var h=d.documentElement.scrollHeight;f.style.height=h+"px";document.body.setAttribute("data-h",String(h));});});</script>') if probe else ""
    return ('<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#f6f7f9}iframe{display:block;border:0;width:%dpx;height:%s}</style></head>'
            '<body><iframe id="f" src="file://%s"></iframe>%s</body></html>') % (width, "100vh" if probe else "%dpx", OUT_HTML, js)


def run_host(html, args):
    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8", dir=HERE) as t:
        t.write(html)
        tmp = t.name
    try:
        return subprocess.run([CHROME] + CHROME_ARGS + args + ["file://" + tmp], capture_output=True, text=True, timeout=120).stdout
    finally:
        os.unlink(tmp)


def shoot(width, out_png):
    win = max(width, 500)
    dom = run_host(host_page(width, True), ["--window-size=%d,1200" % win, "--virtual-time-budget=5000", "--dump-dom"])
    m = re.search(r'data-h="(\d+)"', dom)
    if not m:
        raise SystemExit("could not measure page height at %d px" % width)
    h = int(m.group(1))
    run_host(host_page(width, False) % h, ["--window-size=%d,%d" % (win, h), "--virtual-time-budget=5000", "--screenshot=" + out_png])
    from PIL import Image
    im = Image.open(out_png)
    im.crop((0, 0, width, h)).save(out_png)
    print("%s  %dx%d" % (out_png, width, h))


if __name__ == "__main__":
    build_html()
    print("wrote", OUT_HTML, os.path.getsize(OUT_HTML), "bytes")
    shoot(1280, os.path.join(OUT_DIR, "nrg-agent-team-mockup-1280.png"))
    shoot(390, os.path.join(OUT_DIR, "nrg-agent-team-mockup-390.png"))
