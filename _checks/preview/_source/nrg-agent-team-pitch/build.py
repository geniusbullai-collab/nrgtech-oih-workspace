#!/usr/bin/env python3
"""Builds the client-facing NRG Agent Team-view pitch page (sample data).

Derived from the internal review mockup (_source/nrg-agent-team-mockup/), which stays unchanged.
Output: _checks/preview/nrg-agent-team-pitch.html   (self-contained: fonts, icons, wordmark inlined)
        _checks/preview/nrg-agent-team-pitch-1280.png and -390.png (headless Chrome, full page)
        _checks/preview/nrg-agent-team-pitch.pdf     (2 pages, same size: 1 desktop view, 2 phone view in columns; vector, fonts embedded)
Run:    python3 _checks/preview/_source/nrg-agent-team-pitch/build.py
"""
import base64, json, os, re, statistics, subprocess, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))
OUT_DIR = os.path.join(ROOT, "_checks", "preview")
OUT_HTML = os.path.join(OUT_DIR, "nrg-agent-team-pitch.html")
OUT_PDF = os.path.join(OUT_DIR, "nrg-agent-team-pitch.pdf")
FONTS = os.path.join(ROOT, "NRGTech-Social-Media", "_source", "fonts")
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

# Same SVGs as the live app
MESH = ('<svg viewBox="11 9 44.5 48" aria-hidden="true"><line x1="18" y1="16" x2="48" y2="22" stroke="#6b79d6" stroke-width="3"/>'
        '<line x1="48" y1="22" x2="28" y2="50" stroke="#1f7d90" stroke-width="3"/><line x1="28" y1="50" x2="18" y2="16" stroke="#1f7d90" stroke-width="3"/>'
        '<circle cx="18" cy="16" r="6" fill="#1f7d90"/><circle cx="48" cy="22" r="6.5" fill="#6b79d6"/><circle cx="28" cy="50" r="6" fill="#1f7d90"/></svg>')
ICONS = {
    "I_CHAT": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    "I_TODAY": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4M8.5 14.5l2 2 4-4"/></svg>',
    "I_CLIENTS": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.8 14.2c2.3.2 4 1.8 4.7 4.8"/></svg>',
    "I_MORE": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
}

# SAMPLE DATA ONLY. Generic agents; the team lead is "You". No real people.
# (name, avatar, status, active, new leads, not contacted, speed min, appointments, under contract, gci, goal, flags)
AGENTS = [
    ("You (team lead)", "You", "Team lead · active now", True, 4, 0, 8, 6, 2, 96000, 200000, ""),
    ("Agent 1", "A1", "Member · active now", True, 9, 1, 11, 5, 2, 61500, 140000, ""),
    ("Agent 2", "A2", "Member · active now", True, 8, 2, 19, 4, 1, 48200, 120000, ""),
    ("Agent 3", "A3", "Member · seen 1 h ago", False, 7, 0, 9, 4, 1, 52800, 120000, ""),
    ("Agent 4", "A4", "Member · seen 2 h ago", False, 6, 1, 16, 3, 1, 37400, 100000, ""),
    ("Agent 5", "A5", "Member · active now", True, 6, 0, 12, 3, 1, 33900, 90000, ""),
    ("Agent 6", "A6", "Member · seen 3 h ago", False, 5, 1, 24, 3, 0, 28600, 90000, ""),
    ("Agent 7", "A7", "Member · seen yesterday", False, 5, 3, 125, 1, 0, 9800, 80000, "late slow"),
    ("Agent 8", "A8", "Member · seen 4 h ago", False, 4, 0, 14, 2, 1, 22400, 70000, ""),
    ("Agent 9", "A9", "Member · active now", True, 4, 1, 17, 2, 0, 15600, 60000, ""),
    ("Agent 10", "A10", "Member · seen yesterday", False, 3, 2, 48, 1, 0, 6200, 50000, "late slow"),
    ("Agent 11", "A11", "Member · seen 2 days ago", False, 2, 0, 21, 1, 0, 0, 40000, ""),
]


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
    return "\n".join(css)


def money(n):
    return "${:,.0f}".format(n)


def mins(m):
    return "%d h %02d" % (m // 60, m % 60) if m >= 60 else "%d min" % m


def avatar(a, lead):
    cls = "avatar" if lead else "avatar i2"
    style = ' style="font-size:10px"' if len(a) > 2 else ""
    return '<div class="%s"%s>%s</div>' % (cls, style, a)


def rows():
    table, cards, members = [], [], []
    for i, (name, av, status, active, new, nc, spd, appt, uc, gci, goal, flags) in enumerate(AGENTS):
        lead = i == 0
        pct = round(100 * gci / goal)
        dot = '<span class="status-dot on"></span>' if active else '<span class="status-dot"></span>'
        late = '<span class="flag">late</span>' if "late" in flags else ""
        slow = '<span class="flag">slow</span>' if "slow" in flags else ""
        who = '<div class="who">%s<div class="grow"><div class="t">%s</div><div class="sub">%s%s</div></div></div>' % (avatar(av, lead), name, dot, status)
        table.append('            <tr%s><td>%s</td><td>%d</td><td>%d%s</td><td>%s%s</td><td>%d</td><td>%d</td>'
                     '<td><div class="gci">%s<div class="prog"><i style="width:%d%%"></i></div><small>of %s</small></div></td></tr>'
                     % (' class="me"' if lead else "", who, new, nc, late, mins(spd), slow, appt, uc, money(gci), pct, money(goal)))
        cards.append(
            '        <div class="acard">%s<div class="mgrid">'
            '<div class="m"><div class="l">New leads</div><div class="v">%d</div></div>'
            '<div class="m"><div class="l">Not contacted</div><div class="v">%d%s</div></div>'
            '<div class="m"><div class="l">Speed to lead</div><div class="v">%s%s</div></div>'
            '<div class="m"><div class="l">Appointments</div><div class="v">%d</div></div>'
            '<div class="m"><div class="l">Under contract</div><div class="v">%d</div></div>'
            '<div class="m"><div class="l">GCI vs goal</div><div class="v">%d%%</div></div>'
            '</div><div class="gcirow"><span>%s</span><div class="prog"><i style="width:%d%%"></i></div><span>%s</span></div></div>'
            % (who, new, nc, late, mins(spd), slow, appt, uc, pct, money(gci), pct, money(goal)))
        mstatus = "Owner · " + status.split(" · ", 1)[1] if lead else status
        members.append('        <div class="item">%s<div class="grow"><div class="t">%s</div><div class="sub">%s</div></div><span class="btn sm">Manage</span></div>'
                       % (dot, name, mstatus))
    t_new = sum(a[4] for a in AGENTS); t_nc = sum(a[5] for a in AGENTS); t_appt = sum(a[7] for a in AGENTS)
    t_uc = sum(a[8] for a in AGENTS); t_gci = sum(a[9] for a in AGENTS); t_goal = sum(a[10] for a in AGENTS)
    t_speed = mins(round(statistics.median(a[6] for a in AGENTS)))
    t_pct = round(100 * t_gci / t_goal)
    table.append('            <tr class="tot"><td style="font-family:var(--font)">Team</td><td>%d</td><td>%d</td><td>%s</td><td>%d</td><td>%d</td>'
                 '<td><div class="gci">%s<small>of %s</small></div></td></tr>' % (t_new, t_nc, t_speed, t_appt, t_uc, money(t_gci), money(t_goal)))
    totals = {"T_GCI": money(t_gci), "T_GOAL": money(t_goal), "T_PCT": str(t_pct), "T_SPEED": t_speed}
    return "\n".join(table), "\n".join(cards), "\n".join(members), totals


def build_html():
    with open(os.path.join(HERE, "template.html"), encoding="utf-8") as f:
        s = f.read()
    table, cards, members, totals = rows()
    s = s.replace("<!--ROWS_TABLE-->", table).replace("<!--ROWS_CARDS-->", cards).replace("<!--ROWS_MEMBERS-->", members)
    for k, v in totals.items():
        s = s.replace("<!--%s-->" % k, v)
    s = s.replace("<!--N_AGENTS-->", str(len(AGENTS))).replace("<!--N_MEMBERS-->", str(len(AGENTS) - 1))
    s = s.replace("/*FONTS*/", font_faces())
    s = s.replace("<!--MESH-->", MESH)
    for k, v in ICONS.items():
        s = s.replace("<!--%s-->" % k, v)
    s = s.replace("/*WORDMARK*/", b64(os.path.join(HERE, "wordmark-teal-480.png")))
    assert "<!--" not in s.replace("<!-- =====", ""), "unreplaced placeholder"
    # client-facing guard: no internal vocabulary or code references may leak in
    for bad in ("Narges", "Tulip", "Needs Deals", "Exists today", ".js:", "b0_", "Mockup"):
        assert bad not in s, "internal text leaked: " + bad
    with open(OUT_HTML, "w", encoding="utf-8") as f:
        f.write(s)
    return s


CHROME_ARGS = ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", "--allow-file-access-from-files"]


def host_page(width, probe):
    """Headless Chrome will not make a window narrower than 500 px, so the page is framed in an iframe of the exact width."""
    js = ('<script>var f=document.getElementById("f");f.addEventListener("load",function(){var d=f.contentDocument;'
          'd.fonts.ready.then(function(){var h=d.documentElement.scrollHeight;f.style.height=h+"px";'
          'var ow=d.documentElement.scrollWidth;document.body.setAttribute("data-h",String(h));document.body.setAttribute("data-w",String(ow));});});</script>') if probe else ""
    return ('<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#f6f7f9}iframe{display:block;border:0;width:%dpx;height:%s}</style></head>'
            '<body><iframe id="f" src="file://%s"></iframe>%s</body></html>') % (width, "100vh" if probe else "%dpx", OUT_HTML, js)


def run_chrome(html, args):
    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8", dir=HERE) as t:
        t.write(html)
        tmp = t.name
    try:
        return subprocess.run([CHROME] + CHROME_ARGS + args + ["file://" + tmp], capture_output=True, text=True, timeout=180).stdout
    finally:
        os.unlink(tmp)


def measure(width):
    dom = run_chrome(host_page(width, True), ["--window-size=%d,1200" % max(width, 500), "--virtual-time-budget=5000", "--dump-dom"])
    m = re.search(r'data-h="(\d+)"', dom)
    w = re.search(r'data-w="(\d+)"', dom)
    if not m:
        raise SystemExit("could not measure page height at %d px" % width)
    h, sw = int(m.group(1)), int(w.group(1))
    if sw > width:
        raise SystemExit("horizontal overflow at %d px: scrollWidth %d" % (width, sw))
    return h


def shoot(width, out_png):
    h = measure(width)
    run_chrome(host_page(width, False) % h, ["--window-size=%d,%d" % (max(width, 500), h), "--virtual-time-budget=5000", "--screenshot=" + out_png])
    from PIL import Image
    im = Image.open(out_png)
    im.crop((0, 0, width, h)).save(out_png)
    print("%s  %dx%d" % (out_png, width, h))
    return h


def phone_breaks(h_phone, max_h):
    """Slice the 390 px view into columns, cutting only in the gaps above cards, list rows and sections."""
    js = ('<script>var f=document.getElementById("f");f.addEventListener("load",function(){var d=f.contentDocument;'
          'd.fonts.ready.then(function(){var ys=[];d.querySelectorAll(".acard,.item,h2.sec,.card,.a,.appcol,.doc-foot,.legend,.agentcards").forEach(function(e){'
          'if(e.matches(".item:first-child,.acard:first-child"))return;var r=e.getBoundingClientRect();if(r.height>0)ys.push(Math.round(r.top+d.defaultView.scrollY));});'
          'document.body.setAttribute("data-ys",JSON.stringify(ys));});});</script>')
    page = ('<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0}iframe{display:block;border:0;width:390px;height:%dpx}</style></head>'
            '<body><iframe id="f" src="file://%s"></iframe>%s</body></html>') % (h_phone, OUT_HTML, js)
    dom = run_chrome(page, ["--window-size=500,1200", "--virtual-time-budget=5000", "--dump-dom"])
    ys = sorted(set(json.loads(re.search(r'data-ys="([^"]+)"', dom).group(1).replace("&quot;", '"'))))
    cuts = sorted(set(max(0, y - 6) for y in ys if y > 40))
    out, start = [], 0
    while h_phone - start > max_h:
        fit = [c for c in cuts if start + 200 < c <= start + max_h]
        if not fit:
            raise SystemExit("no clean phone break after %d" % start)
        out.append((start, fit[-1]))
        start = fit[-1]
    out.append((start, h_phone))
    return out


def pdf(h_desk, h_phone):
    """Page 1 = the page at 1280 px. Page 2 = the 390 px phone view in side-by-side columns on a page of the same size.
    Vector output (Chrome print), fonts embedded as subsets."""
    W, H = 1280, h_desk
    PAD, CAP, GAP = 34, 34, 22
    slices = phone_breaks(h_phone, H - 2 * PAD - CAP)
    n = len(slices)
    cols_w = n * 390 + (n - 1) * GAP
    if cols_w > W - 2 * 24:
        raise SystemExit("phone view needs %d columns; does not fit on one page" % n)
    left = (W - cols_w) // 2
    mono = ('@font-face{font-family:"IBM Plex Mono";font-weight:600;font-style:normal;font-display:block;src:url(data:font/woff2;base64,%s) format("woff2");}'
            % b64(os.path.join(FONTS, "IBMPlexMono-600.woff2")))
    css = mono + ('@page p0{size:%dpx %dpx;margin:0}@page p1{size:%dpx %dpx;margin:0}' % (W, H, W, H) +
           'html,body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}'
           '.pg{position:relative;overflow:hidden;width:%dpx;height:%dpx;break-after:page}.pg:last-child{break-after:auto}' % (W, H) +
           '.p0{page:p0}.p1{page:p1;background:#f6f7f9;background-image:radial-gradient(900px 520px at 12%% 10%%,rgba(79,167,184,.12),transparent 70%%),'
           'radial-gradient(900px 620px at 88%% 88%%,rgba(107,121,214,.10),transparent 70%%),radial-gradient(rgba(19,19,26,.06) 1px,transparent 1.2px);background-size:auto,auto,22px 22px}'
           'iframe{display:block;border:0}'
           '.col{position:absolute;top:%dpx;width:390px}' % PAD +
           '.cap{height:%dpx;font:600 11px/1 \'IBM Plex Mono\',ui-monospace,Menlo,monospace;letter-spacing:1.6px;text-transform:uppercase;color:#1f7d90}' % CAP +
           '.clip{width:390px;overflow:hidden;border-radius:22px;background:#f6f7f9;box-shadow:0 0 0 1px rgba(19,19,26,.10),0 14px 36px rgba(31,125,144,.12)}')
    body = '<div class="pg p0"><iframe src="file://%s" style="width:%dpx;height:%dpx"></iframe></div><div class="pg p1">' % (OUT_HTML, W, H)
    for i, (a, b) in enumerate(slices):
        body += ('<div class="col" style="left:%dpx"><div class="cap">Phone view · %d of %d</div><div class="clip" style="height:%dpx">'
                 '<iframe src="file://%s" style="width:390px;height:%dpx;margin-top:-%dpx"></iframe></div></div>'
                 % (left + i * (390 + GAP), i + 1, n, b - a, OUT_HTML, h_phone, a))
    body += '</div>'
    html = '<!doctype html><html><head><meta charset="utf-8"><style>%s</style></head><body>%s</body></html>' % (css, body)
    run_chrome(html, ["--no-pdf-header-footer", "--virtual-time-budget=10000", "--print-to-pdf=" + OUT_PDF])
    print("wrote", OUT_PDF, os.path.getsize(OUT_PDF), "bytes;", n, "phone columns", slices)


if __name__ == "__main__":
    build_html()
    print("wrote", OUT_HTML, os.path.getsize(OUT_HTML), "bytes")
    hd = shoot(1280, os.path.join(OUT_DIR, "nrg-agent-team-pitch-1280.png"))
    hp = shoot(390, os.path.join(OUT_DIR, "nrg-agent-team-pitch-390.png"))
    pdf(hd, hp)
