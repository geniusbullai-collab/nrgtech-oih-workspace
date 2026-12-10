"""Shared helpers and CSS for the NRG Agent diagram decks (Slides artifact format: 1920x1080, 128px margins, text >= 24px).
Lifted from team-diagrams-deck/build.py on 2026-12-10; the Team deck still has its own copy, the Solo and Brokerage decks import this."""
import json, math, os
LOCKUP = "/_blob/893c538405cf0d528c47465f85f681e0"
PHONE = "/_blob/6f35099f6d071b93a27884d6c7a1bbee"
TEAL, TEALB, INK, INDIGO, INDIGOB, GREY = "#1F7D90", "#4FA7B8", "#13131A", "#4A57C2", "#6B79D6", "#9AA0AD"

def w(path, s):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w").write(s)

def head(x, y, ang, color, size=12):
    a = math.radians(ang)
    p1 = (x, y)
    p2 = (x - size*math.cos(a) + size*0.55*math.sin(a), y - size*math.sin(a) - size*0.55*math.cos(a))
    p3 = (x - size*math.cos(a) - size*0.55*math.sin(a), y - size*math.sin(a) + size*0.55*math.cos(a))
    return '<polygon points="%.1f,%.1f %.1f,%.1f %.1f,%.1f" fill="%s"/>' % (p1+p2+p3+(color,))
def line(x1, y1, x2, y2, color, dash=False, width=3):
    ang = math.degrees(math.atan2(y2-y1, x2-x1))
    d = ' stroke-dasharray="9 8"' if dash else ''
    return '<line x1="%d" y1="%d" x2="%d" y2="%d" stroke="%s" stroke-width="%d"%s/>' % (x1, y1, x2, y2, color, width, d) + head(x2, y2, ang, color)
def curve(x1, y1, cx1, cy1, cx2, cy2, x2, y2, color, dash=False, width=3):
    ang = math.degrees(math.atan2(y2-cy2, x2-cx2))
    d = ' stroke-dasharray="9 8"' if dash else ''
    return '<path d="M%d %dC%d %d,%d %d,%d %d" fill="none" stroke="%s" stroke-width="%d"%s/>' % (x1, y1, cx1, cy1, cx2, cy2, x2, y2, color, width, d) + head(x2, y2, ang, color)
def poly(points, color, dash=False, width=3):
    (x1, y1), (x2, y2) = points[-2], points[-1]
    ang = math.degrees(math.atan2(y2-y1, x2-x1))
    d = ' stroke-dasharray="9 8"' if dash else ''
    return '<polyline points="%s" fill="none" stroke="%s" stroke-width="%d" stroke-linejoin="round"%s/>' % (" ".join("%d,%d" % p for p in points), color, width, d) + head(x2, y2, ang, color)
def svg(body, label):
    return '<svg aria-label="%s" style="position:absolute;left:0;top:0;width:1920px;height:1080px" viewBox="0 0 1920 1080">%s</svg>\n' % (label, body)

MARK = '<svg aria-label="NRGTech mark" viewBox="0 0 64 64" style="width:%dpx;height:%dpx"><line x1="18" y1="16" x2="48" y2="22" stroke="#7C8CE0" stroke-width="2.5"/><line x1="48" y1="22" x2="28" y2="50" stroke="#4FA7B8" stroke-width="2.5"/><line x1="28" y1="50" x2="18" y2="16" stroke="#4FA7B8" stroke-width="2.5"/><circle cx="18" cy="16" r="6" fill="#4FA7B8"/><circle cx="48" cy="22" r="6.5" fill="#7C8CE0"/><circle cx="28" cy="50" r="6" fill="#4FA7B8"/></svg>'

def chrome(eyebrow, title, lede=None):
    s = '<img src="%s" alt="NRGTech" class="brand">\n<p class="eyebrow">%s</p>\n<h2>%s</h2>\n' % (LOCKUP, eyebrow, title)
    if lede: s += '<p class="lede">%s</p>\n' % lede
    return s
FOOT = {"name": "NRG Agent for Teams", "count": 13, "status": "Status 9 December 2026 · Live = in daily use at app.nrgtech.ca"}
def foot(n):
    return '<div class="foot"><p>NRGTech · %s · %d / %d</p><p>%s</p></div>\n' % (FOOT["name"], n, FOOT["count"], FOOT["status"])
def S(sid, body, cls="", notes=""):
    a = ("<aside>%s</aside>\n" % notes) if notes else ""
    return '<section id="%s" class="%s" data-transition="fade">\n%s%s</section>\n' % (sid, cls, body, a)
def pin(x, y, wdt, inner, cls="box", h=None):
    hh = ("height:%dpx;" % h) if h else ""
    return '<div class="%s" style="position:absolute;left:%dpx;top:%dpx;width:%dpx;%s">%s</div>\n' % (cls, x, y, wdt, hh, inner)
def lbl(x, y, text, color=GREY):
    return '<p class="lbl" style="position:absolute;left:%dpx;top:%dpx;color:%s">%s</p>\n' % (x, y, color, text)

def fb(x, y, i, h, p=None, cls="box fb", wdt=300):
    inner = '<p class="mono eb">%s</p><h3>%s</h3>' % (i, h) + ('<p>%s</p>' % p if p else '')
    return pin(x, y, wdt, inner, cls=cls)


CSS = """
:root { --ink:#13131A; --paper:#F6F7F9; --card:#FCFCFD; --line:#DFE3EA; --body:#4B4F5C; --muted:#7A7F8C; --teal:#1F7D90; --tealb:#4FA7B8; --teal-soft:#E6F4F7; --indigo:#4A57C2; --indigob:#6B79D6; --indigo-soft:#ECEEFB; --amber:#8A5A00; --amber-soft:#FBEFD6; }
section { padding:128px 128px 160px; background:var(--paper); color:var(--ink); font-family:'Inter', Arial, sans-serif; display:flex; flex-direction:column; gap:16px; }
h2 { font-size:56px; line-height:1.08; font-weight:800; letter-spacing:-0.015em; margin:0; }
h3 { font-size:28px; line-height:1.2; font-weight:700; margin:0; }
p { font-size:24px; line-height:1.38; margin:0; color:var(--body); }
p b, li b { color:var(--ink); font-weight:700; }
.lede { font-size:26px; max-width:1664px; }
.eyebrow { font-family:'JetBrains Mono','Courier New',monospace; font-size:24px; font-weight:700; letter-spacing:0.12em; text-transform:uppercase; color:var(--teal); }
.mono { font-family:'JetBrains Mono','Courier New',monospace; font-size:24px; letter-spacing:0.06em; color:var(--teal); font-weight:700; }
.small { font-size:24px; color:var(--muted); }
.brand { position:absolute; right:128px; top:118px; width:220px; height:54px; object-fit:contain; }
.foot { position:absolute; left:128px; width:1664px; bottom:64px; display:flex; justify-content:space-between; }
.foot p { font-size:24px; color:var(--muted); }
.lbl { font-family:'JetBrains Mono','Courier New',monospace; font-size:24px; font-weight:700; letter-spacing:0.02em; }
.chip { white-space:nowrap; font-family:'JetBrains Mono','Courier New',monospace; font-size:24px; font-weight:700; letter-spacing:0.06em; text-transform:uppercase; padding:4px 16px; border-radius:999px; background:var(--teal-soft); color:var(--teal); }
.chip.roll { background:var(--amber-soft); color:var(--amber); }
.chip.coming { background:#E6E8EE; color:var(--muted); }
.plain { display:flex; flex-direction:column; }

/* boxes */
.box { background:var(--card); border:2px solid var(--line); border-radius:20px; padding:20px 26px; display:flex; flex-direction:column; gap:6px; }
.box.dark { background:var(--ink); border-color:var(--ink); }
.box.dark h3 { color:var(--paper); } .box.dark p { color:#C9CCD6; } .box.dark p b { color:#9FD6E0; }
.box.soft { background:var(--indigo-soft); border-color:#D9DDF5; }
.box.agent { align-items:center; text-align:center; gap:8px; padding:18px 12px; }
.box.agent .av { width:56px; height:56px; border-radius:50%; background:var(--teal-soft); display:flex; align-items:center; justify-content:center; }
.box.agent .av p { color:var(--teal); font-weight:700; font-family:'JetBrains Mono','Courier New',monospace; }
.box.agent h3 { font-size:26px; }

/* 1 · hub */
.hub { display:grid; grid-template-columns:420px 70px 1fr 70px 420px; gap:0; align-items:stretch; }
.hub .col { display:flex; flex-direction:column; gap:10px; justify-content:space-between; }
.hub .col.arr { justify-content:space-around; align-items:center; }
.hub .box { padding:8px 20px; gap:0; justify-content:center; flex:1; }
.hub .box h3 { font-size:26px; }
.hub x-shape.arr { width:44px; height:22px; background:var(--teal); }
.hub x-shape.arr.k { background:var(--ink); }
.hub .centre { background:#EEF7F9; border:3px solid var(--tealb); border-radius:30px; padding:30px; display:flex; flex-direction:column; align-items:center; text-align:center; gap:12px; justify-content:center; }
.hub .centre h3 { font-size:48px; font-weight:800; letter-spacing:-0.01em; }
.hub .centre .pill { background:var(--ink); border-radius:999px; padding:12px 30px; margin-top:8px; }
.hub .centre .pill p { color:var(--paper); font-weight:700; }

/* 2 · loop */
.box.step { gap:8px; padding:22px 26px; }
.box.step.you { background:var(--indigo); border-color:var(--indigo); }
.box.step.you h3 { color:#FFFFFF; } .box.step.you p { color:#DFE2FB; } .box.step.you .mono { color:#C9CDFA; }
.centre-note { text-align:center; }

/* 3 · day */
.box.mom { gap:4px; padding:18px 22px; }
.box.mom .time { font-size:28px; } .box.mom p { line-height:1.3; }

/* 4 · app */
.phone { display:flex; flex-direction:column; gap:10px; align-items:center; }
.phone img { border-radius:24px; border:3px solid var(--line); }
.calls { display:flex; flex-direction:column; gap:14px; }
.call { display:flex; gap:20px; align-items:center; background:var(--card); border:2px solid var(--line); border-radius:20px; padding:14px 26px; }
.call .n { width:50px; height:50px; border-radius:50%; background:var(--indigo); display:flex; align-items:center; justify-content:center; flex:none; }
.call .n p { color:#FFFFFF; font-weight:700; font-family:'JetBrains Mono','Courier New',monospace; }
.call p { line-height:1.35; }

/* 5 · hood */
.cols4 { display:flex; gap:10px; align-items:stretch; }
.colbox { flex:1; background:var(--card); border:2px solid var(--line); border-radius:20px; padding:22px 24px; display:flex; flex-direction:column; gap:10px; }
.colbox .eb { letter-spacing:0.1em; }
.colbox.g .eb { color:var(--indigo); }
.colbox h3 { font-size:30px; }
.colbox ul { margin:4px 0 0; padding-left:28px; display:flex; flex-direction:column; gap:10px; }
.colbox li { font-size:24px; line-height:1.3; color:var(--body); }
.cols4 x-shape.arr { width:40px; height:20px; background:var(--teal); align-self:center; flex:none; }
.cols4 x-shape.arr.g { background:var(--indigob); }
.guard { display:grid; grid-template-columns:repeat(4,1fr); gap:0; background:var(--ink); border-radius:20px; padding:18px 10px; }
.guard div { padding:0 22px; border-left:2px solid #33343F; display:flex; flex-direction:column; gap:2px; }
.guard div:first-child { border-left:none; }
.guard h3 { color:#9FD6E0; font-size:26px; } .guard p { color:#FFFFFF; line-height:1.3; }

/* 7 · lead */
.box.fb { gap:4px; padding:18px 24px; }
.box.fb .eb { letter-spacing:0.08em; } .box.fb p { line-height:1.28; }
.box.fb.rule { border-style:dashed; border-color:#9AA0AD; background:var(--paper); }
.box.fb.g { border-color:var(--indigob); background:var(--indigo-soft); } .box.fb.g .eb { color:var(--indigo); }
.box.fb.you { background:var(--indigo); border-color:var(--indigo); } .box.fb.you h3 { color:#FFFFFF; } .box.fb.you p { color:#DFE2FB; } .box.fb.you .eb { color:#C9CDFA; }
.box.fb.dark { background:var(--ink); border-color:var(--ink); } .box.fb.dark h3 { color:#FFFFFF; } .box.fb.dark .eb { color:#9FD6E0; }

/* automations grid, tall boxes */
.grid3 { display:grid; grid-template-columns:repeat(3,1fr); gap:20px; }
.box.auto { gap:6px; padding:18px 24px; }
.box.auto > p:first-child { display:flex; }
.box.tall { padding:24px 28px; gap:12px; }
.box.tall ul { margin:0; padding-left:28px; display:flex; flex-direction:column; gap:12px; }
.box.tall li { font-size:24px; line-height:1.32; color:var(--body); }
.box.tall.dark li { color:#C9CCD6; } .box.tall.dark li b { color:#9FD6E0; }
.box.tall.g { border-color:var(--indigob); background:var(--indigo-soft); }
.box.tall li .chip { margin-right:6px; }

/* 8 · status */
.stat3 { display:grid; grid-template-columns:1.25fr 1fr 1fr; gap:20px; align-items:stretch; }
.stat { background:var(--card); border:2px solid var(--line); border-radius:20px; padding:24px 26px; display:flex; flex-direction:column; gap:12px; }
.stat h3 { font-size:30px; display:flex; align-items:center; gap:14px; }
.stat ul { margin:0; padding-left:28px; display:flex; flex-direction:column; gap:8px; }
.stat li { font-size:24px; line-height:1.3; color:var(--body); }
.plan { display:grid; grid-template-columns:repeat(3,1fr); gap:0; background:var(--card); border:2px solid var(--line); border-radius:20px; padding:18px 10px; }
.plan div { padding:0 22px; border-left:2px solid var(--line); display:flex; flex-direction:column; gap:2px; }
.plan div:first-child { border-left:none; }
.plan h3 { font-size:26px; }
"""


def write_deck(P, slides, order, title, sections, extra_css=""):
    """Writes project/slides/*.html, project/deck.json and project/deck.css under P."""
    for sid in order:
        w(os.path.join(P, "slides", sid + ".html"), slides[sid])
    deck = {"v": 5, "createdOnFiles": {"v": 1, "at": "2026-12-10T18:00:00Z"}, "lists": "css", "format": {"v": 1, "shared": ["project/deck.css"]},
            "title": title, "cover": order[0], "order": order, "sections": sections,
            "faces": {"inter": {"family": "Inter", "href": "https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap"},
                      "jetbrains-mono": {"family": "JetBrains Mono", "href": "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&display=swap"}},
            "designSystems": []}
    w(os.path.join(P, "deck.json"), json.dumps(deck))
    w(os.path.join(P, "deck.css"), CSS.strip() + "\n" + extra_css)
    print("built", order)
