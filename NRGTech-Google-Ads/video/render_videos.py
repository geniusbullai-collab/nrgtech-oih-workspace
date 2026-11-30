#!/usr/bin/env python3
"""Renders the NRG Agent ad videos V3-V9 (see the plan doc's "Video scripts" tab) in the brand's
motion-graphic style: PIL draws every frame, macOS `say` speaks the voice-over, the ffmpeg bundled
with imageio-ffmpeg encodes. Both orientations (1920x1080 and 1080x1920).

Usage:  python3 render_videos.py                 # every video, both orientations
        python3 render_videos.py V3 V9 --portrait  # a subset / one orientation
        python3 render_videos.py V3 --sheet         # also writes a contact sheet per video
        python3 render_videos.py --voice=en-US-AvaNeural   # Microsoft neural voice via edge-tts
        python3 render_videos.py --voice=kokoro:af_heart   # Kokoro = the voice of the original four ads (default)
        python3 render_videos.py --voice=eleven:<voice_id>  # ElevenLabs (key in video/.elevenlabs.key or $ELEVENLABS_API_KEY)
        NRG_VO_DIR=<folder> python3 render_videos.py        # use pre-made narration files <id>_s<n>.mp3 (see vo_lines.md)
Outputs: NRGTech-Google-Ads/video/out/NRG-Agent_<id>_<slug>_<WxH>.mp4
"""
import os, sys, math, subprocess, struct, shutil, wave, re, time
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
FONTS = os.path.join(ROOT, "NRGTech-Social-Media", "_source")
RAW = os.path.join(ROOT, "nrg-ai", "marketing-assets", "raw")
WORDMARK = os.path.join(FONTS, "assets", "wordmark-teal-hires.png")
OUT = os.path.join(HERE, "out"); os.makedirs(OUT, exist_ok=True)
TMP = os.environ.get("NRG_TMP", os.path.join(HERE, "_tmp")); os.makedirs(TMP, exist_ok=True)
FF = "/Users/roozbeh/Library/Python/3.9/lib/python/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1"
VOICE, RATE, FPS = os.environ.get("NRG_VOICE", "kokoro:af_heart"), 165, 30
# VOICE is a macOS `say` voice (Samantha, Ava (Premium), ...) or a Microsoft neural voice name containing
# "Neural" (en-US-AvaNeural, en-CA-ClaraNeural, en-US-AndrewNeural, ...) spoken through the edge-tts package
# (online, free, no key). Pick with NRG_VOICE=... or --voice=...

BG = (246, 247, 249); INK = (19, 19, 26); INK2 = (59, 61, 72); MUTED = (103, 106, 118)
TEAL = (79, 167, 184); TEAL_INK = (31, 125, 144); INDIGO = (107, 121, 214); WHITE = (255, 255, 255)
DARK = (11, 11, 14); LINE = (227, 229, 234)

_fonts = {}
def F(weight, size):
    k = (weight, size)
    if k not in _fonts:
        if weight == "mono":
            for p in (os.path.expanduser("~/Library/Fonts/IBMPlexMono-SemiBold.ttf"), "/System/Library/Fonts/Menlo.ttc"):
                if os.path.exists(p):
                    _fonts[k] = ImageFont.truetype(p, size, index=1 if p.endswith(".ttc") else 0); break
        else:
            _fonts[k] = ImageFont.truetype(os.path.join(FONTS, "Inter-%d.ttf" % weight), size)
    return _fonts[k]

def ease_out(x): x = max(0.0, min(1.0, x)); return 1 - (1 - x) ** 3
def ease_in_out(x): x = max(0.0, min(1.0, x)); return 3 * x * x - 2 * x * x * x
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))

# ----------------------------------------------------------------------------- primitives
def rounded(size, radius, fill, outline=None, width=0):
    im = Image.new("RGBA", size, (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, size[0] - 1, size[1] - 1], radius=radius, fill=fill, outline=outline, width=width); return im

def with_shadow(im, blur=28, dy=18, alpha=70, color=(31, 125, 144)):
    """Returns (image with soft shadow underneath, offset of the original inside it)."""
    m = blur * 3
    out = Image.new("RGBA", (im.width + 2 * m, im.height + 2 * m), (0, 0, 0, 0))
    sh = Image.new("RGBA", out.size, (0, 0, 0, 0))
    a = im.split()[3].point(lambda v: v * alpha // 255)
    sh.paste(Image.new("RGBA", im.size, color + (255,)), (m, m + dy), a)
    sh = sh.filter(ImageFilter.GaussianBlur(blur))
    out = Image.alpha_composite(out, sh); out.alpha_composite(im, (m, m)); return out, m

def mesh_icon(size, stroke=None):
    s = size / 64.0; im = Image.new("RGBA", (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    P = [(18 * s, 16 * s), (48 * s, 22 * s), (28 * s, 50 * s)]; w = max(2, int(2.6 * s))
    d.line([P[0], P[1]], fill=INDIGO, width=w); d.line([P[1], P[2]], fill=TEAL, width=w); d.line([P[2], P[0]], fill=TEAL, width=w)
    for (cx, cy), c, r in zip(P, (TEAL, INDIGO, TEAL), (6, 6.5, 5.5)):
        d.ellipse([cx - r * s, cy - r * s, cx + r * s, cy + r * s], fill=c)
    return im

_wm = None
def wordmark(height):
    global _wm
    if _wm is None: _wm = Image.open(WORDMARK).convert("RGBA")
    return _wm.resize((round(_wm.width * height / _wm.height), height), Image.LANCZOS)

def lockup(height):
    ic = mesh_icon(round(height * 1.25)); wm = wordmark(round(height * 0.9))
    im = Image.new("RGBA", (ic.width + 14 + wm.width, ic.height), (0, 0, 0, 0))
    im.alpha_composite(ic, (0, 0)); im.alpha_composite(wm, (ic.width + 14, (ic.height - wm.height) // 2)); return im

def glyph(kind, size, color=TEAL_INK):
    """Simple line icons drawn at 4x and downsampled."""
    S = size * 4; im = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); w = S // 10; u = S / 24.0
    def L(pts): d.line([(x * u, y * u) for x, y in pts], fill=color, width=w, joint="curve")
    if kind == "calendar": d.rounded_rectangle([3 * u, 5 * u, 21 * u, 21 * u], radius=2 * u, outline=color, width=w); L([(3, 10), (21, 10)]); L([(8, 3), (8, 7)]); L([(16, 3), (16, 7)])
    elif kind == "person": d.ellipse([8 * u, 3 * u, 16 * u, 11 * u], outline=color, width=w); d.arc([4 * u, 12 * u, 20 * u, 28 * u], 180, 360, fill=color, width=w)
    elif kind == "star":
        pts = [((12 + 10 * math.cos(math.radians(-90 + i * 36))) * u, (12 + 10 * math.sin(math.radians(-90 + i * 36))) * u) if i % 2 == 0 else ((12 + 4.5 * math.cos(math.radians(-90 + i * 36))) * u, (12 + 4.5 * math.sin(math.radians(-90 + i * 36))) * u) for i in range(10)]
        d.polygon(pts, outline=color, width=w)
    elif kind == "house": d.polygon([(12 * u, 3 * u), (21 * u, 11 * u), (21 * u, 21 * u), (3 * u, 21 * u), (3 * u, 11 * u)], outline=color, width=w); d.rectangle([10 * u, 14 * u, 14 * u, 21 * u], outline=color, width=w)
    elif kind == "mail": d.rounded_rectangle([3 * u, 6 * u, 21 * u, 19 * u], radius=2 * u, outline=color, width=w); L([(3, 7), (12, 14), (21, 7)])
    elif kind == "message": d.rounded_rectangle([3 * u, 4 * u, 21 * u, 17 * u], radius=3 * u, outline=color, width=w); L([(7, 17), (7, 21), (11, 17)])
    elif kind == "chat": d.rounded_rectangle([3 * u, 3 * u, 16 * u, 13 * u], radius=3 * u, outline=color, width=w); d.rounded_rectangle([8 * u, 10 * u, 21 * u, 20 * u], radius=3 * u, outline=color, width=w)
    elif kind == "bolt": d.polygon([(13 * u, 2 * u), (5 * u, 13 * u), (11 * u, 13 * u), (10 * u, 22 * u), (19 * u, 10 * u), (13 * u, 10 * u)], outline=color, width=w)
    elif kind == "shield": d.polygon([(12 * u, 2 * u), (21 * u, 6 * u), (20 * u, 14 * u), (12 * u, 22 * u), (4 * u, 14 * u), (3 * u, 6 * u)], outline=color, width=w); L([(8, 12), (11, 15), (16, 9)])
    elif kind == "lock": d.rounded_rectangle([4 * u, 10 * u, 20 * u, 22 * u], radius=2 * u, outline=color, width=w); d.arc([7 * u, 2 * u, 17 * u, 14 * u], 180, 360, fill=color, width=w)
    elif kind == "feed": d.ellipse([4 * u, 16 * u, 8 * u, 20 * u], fill=color); d.arc([4 * u, 8 * u, 16 * u, 20 * u], 270, 360, fill=color, width=w); d.arc([4 * u, 2 * u, 22 * u, 20 * u], 270, 360, fill=color, width=w)
    elif kind == "pin": d.ellipse([6 * u, 2 * u, 18 * u, 14 * u], outline=color, width=w); L([(12, 14), (12, 22)])
    elif kind == "check": L([(5, 12), (10, 17), (19, 7)])
    elif kind == "dollar": d.text((S / 2, S / 2), "$", font=F(800, int(S * 0.8)), fill=color, anchor="mm")
    return im.resize((size, size), Image.LANCZOS)

def text_width(txt, font): return font.getlength(txt)

def wrap_words(tokens, font, maxw):
    lines, cur, w = [], [], 0
    for tok, col in tokens:
        tw = text_width(tok + " ", font)
        if cur and w + tw > maxw: lines.append(cur); cur, w = [], 0
        cur.append((tok, col)); w += tw
    if cur: lines.append(cur)
    return lines

def headline_img(text, font, maxw, color=INK, accent=TEAL_INK, align="left", lh=1.06):
    """'|' switches the colour to the accent for the rest; '/' forces a line break."""
    tokens, col = [], color
    for part in text.split("/"):
        for tok in part.split():
            if tok.startswith("|"): col = accent; tok = tok[1:]
            tokens.append((tok, col))
        tokens.append(("\n", None))
    tokens = tokens[:-1]
    lines, cur = [], []
    for tok, c in tokens:
        if tok == "\n": lines.extend(wrap_words(cur, font, maxw) or [[]]); cur = []
        else: cur.append((tok, c))
    lines.extend(wrap_words(cur, font, maxw))
    H = round(font.size * lh); im = Image.new("RGBA", (maxw, H * len(lines) + 10), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for i, ln in enumerate(lines):
        lw = sum(text_width(t + " ", font) for t, _ in ln) - text_width(" ", font)
        x = 0 if align == "left" else (maxw - lw) / 2
        for t, c in ln:
            d.text((x, i * H), t, font=font, fill=c); x += text_width(t + " ", font)
    return im

def pill_img(icon, text, font, pad=(34, 26), gap=18, icon_size=None):
    icon_size = icon_size or round(font.size * 1.05); ic = glyph(icon, icon_size) if icon else None
    tw = text_width(text, font); w = round(pad[0] * 2 + (icon_size + gap if ic else 0) + tw); h = round(pad[1] * 2 + font.size * 1.15)
    im = rounded((w, h), h // 2, WHITE + (255,)); d = ImageDraw.Draw(im); x = pad[0]
    if ic: im.alpha_composite(ic, (x, (h - icon_size) // 2)); x += icon_size + gap
    d.text((x, h / 2), text, font=font, fill=INK, anchor="lm")
    return with_shadow(im, blur=18, dy=10, alpha=55)

def card_img(icon, title, sub, width, tf, sf):
    pad = 30; ic = glyph(icon, round(tf.size * 1.3)); x0 = pad + ic.width + 24
    lines = wrap_words([(t, INK2) for t in sub.split()], sf, width - x0 - pad)
    h = pad * 2 + round(tf.size * 1.2) + len(lines) * round(sf.size * 1.3) + 6
    im = rounded((width, h), 26, WHITE + (255,), outline=(19, 19, 26, 20), width=2); d = ImageDraw.Draw(im)
    im.alpha_composite(ic, (pad, pad + 2)); d.text((x0, pad), title, font=tf, fill=INK)
    y = pad + round(tf.size * 1.25)
    for ln in lines: d.text((x0, y), " ".join(t for t, _ in ln), font=sf, fill=INK2); y += round(sf.size * 1.3)
    return with_shadow(im, blur=20, dy=12, alpha=45)

# ----------------------------------------------------------------------------- phone screens
_shots = {}
def shot(name):
    if name not in _shots: _shots[name] = Image.open(os.path.join(RAW, name + ".jpg")).convert("RGB").resize((750, 1624), Image.LANCZOS)
    return _shots[name]

def chat_screen(t, bubbles, typing_user=None):
    """A dark NRG Agent chat screen (750x1624) with bubbles appearing over time. bubbles: (who, text, t_show)."""
    im = Image.new("RGB", (750, 1624), (11, 11, 14)); d = ImageDraw.Draw(im)
    im.paste(mesh_icon(44), (34, 30), mesh_icon(44)); d.text((92, 52), "NRG Agent", font=F(700, 34), fill=(245, 245, 247), anchor="lm")
    d.ellipse([672, 28, 720, 76], fill=(32, 48, 58)); d.text((696, 52), "JR", font=F(700, 22), fill=TEAL, anchor="mm")
    d.rounded_rectangle([34, 110, 716, 200], radius=22, fill=(24, 27, 36)); d.text((60, 155), "Set up NRG Agent · 2 of 9 done", font=F(500, 26), fill=(200, 203, 210), anchor="lm"); d.text((690, 155), "Continue ›", font=F(600, 26), fill=TEAL, anchor="rm")
    y = 236; bf = F(500, 28); maxw = 520
    for who, text, ts in bubbles:
        if t < ts: break
        a = ease_out((t - ts) / 0.45)
        lines = wrap_words([(w, None) for w in text.split()], bf, maxw - 56)
        bh = 24 * 2 + len(lines) * 38; bw = min(maxw, max(sum(text_width(w + " ", bf) for w, _ in ln) for ln in lines) + 56)
        x = 716 - bw if who == "u" else 34
        bub = Image.new("RGBA", (round(bw), bh), (0, 0, 0, 0)); bd = ImageDraw.Draw(bub)
        bd.rounded_rectangle([0, 0, bw - 1, bh - 1], radius=26, fill=(TEAL + (255,)) if who == "u" else (31, 34, 43, 255))
        for i, ln in enumerate(lines): bd.text((28, 24 + i * 38), " ".join(w for w, _ in ln), font=bf, fill=(4, 20, 26) if who == "u" else (236, 237, 240))
        bub.putalpha(bub.split()[3].point(lambda v: int(v * a)))
        im.paste(bub, (round(x), round(y + (1 - a) * 18)), bub); y += bh + 18
    if typing_user and typing_user[1] <= t < typing_user[2]:
        txt, t0, t1 = typing_user; n = int(len(txt) * clamp((t - t0) / (t1 - t0 - 0.3)))
        d.rounded_rectangle([34, 1456, 640, 1530], radius=37, fill=(24, 27, 36)); d.text((62, 1493), txt[:n] + ("|" if int(t * 3) % 2 else ""), font=F(500, 26), fill=(236, 237, 240), anchor="lm")
    else:
        d.rounded_rectangle([34, 1456, 640, 1530], radius=37, fill=(24, 27, 36)); d.text((62, 1493), "Message NRG Agent", font=F(500, 26), fill=(120, 124, 136), anchor="lm")
    d.ellipse([660, 1456, 734, 1530], fill=TEAL); d.line([(697, 1510), (697, 1476)], fill=(4, 20, 26), width=5); d.line([(684, 1489), (697, 1476), (710, 1489)], fill=(4, 20, 26), width=5)
    d.rectangle([0, 1546, 750, 1624], fill=(14, 14, 18)); tb = F(500, 20)
    for i, (lab, on) in enumerate((("Chat", True), ("Today", False), ("Clients", False), ("More", False))):
        cx = 94 + i * 187; d.ellipse([cx - 14, 1566, cx + 14, 1594], outline=TEAL if on else (150, 153, 162), width=3); d.text((cx, 1612), lab, font=tb, fill=TEAL if on else (150, 153, 162), anchor="mm")
    return im

def phone_img(screen, scr_w):
    """Dark phone frame around a 750x1624 screen image, scaled to scr_w screen width. Returns RGBA with shadow and the screen box."""
    h = round(scr_w * 1624 / 750); bz = round(scr_w * 0.055); r_out = round(scr_w * 0.17); r_in = round(scr_w * 0.125)
    fr = rounded((scr_w + 2 * bz, h + 2 * bz), r_out, DARK + (255,))
    scr = screen.resize((scr_w, h), Image.LANCZOS).convert("RGBA")
    mask = Image.new("L", (scr_w, h), 0); ImageDraw.Draw(mask).rounded_rectangle([0, 0, scr_w - 1, h - 1], radius=r_in, fill=255)
    fr.paste(scr, (bz, bz), mask)
    out, m = with_shadow(fr, blur=40, dy=30, alpha=90); return out, (m + bz, m + bz, scr_w, h)

# ----------------------------------------------------------------------------- backgrounds and captions
_bg = {}
def background(W, H):
    if (W, H) in _bg: return _bg[(W, H)]
    im = Image.new("RGB", (W, H), BG); g = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(g)
    d.ellipse([-W * 0.25, -H * 0.3, W * 0.5, H * 0.45], fill=(214, 236, 240)); d.ellipse([W * 0.55, H * 0.55, W * 1.3, H * 1.35], fill=(226, 229, 250)); d.ellipse([W * 0.5, -H * 0.2, W * 0.95, H * 0.35], fill=(228, 240, 243))
    g = g.filter(ImageFilter.GaussianBlur(W // 9)); im = Image.blend(im, g, 0.95); d = ImageDraw.Draw(im)
    for y in range(15, H, 30):
        for x in range(15, W, 30): d.ellipse([x - 1, y - 1, x + 1, y + 1], fill=(222, 223, 227))
    _bg[(W, H)] = im.convert("RGBA"); return _bg[(W, H)]

def caption_chip(words, idx, font):
    """White chip showing a 3-word window around the current word, current word teal."""
    lo = max(0, min(idx - 1, len(words) - 3)); win = words[lo:lo + 3]
    parts = [(w, TEAL_INK if lo + i == idx else INK) for i, w in enumerate(win)]
    tw = sum(text_width(w + " ", font) for w, _ in parts) - text_width(" ", font)
    pad = (36, 22); im = rounded((round(tw + 2 * pad[0]), round(font.size * 1.2 + 2 * pad[1])), 18, WHITE + (255,)); d = ImageDraw.Draw(im); x = pad[0]
    for w, c in parts: d.text((x, im.height / 2), w, font=font, fill=c, anchor="lm"); x += text_width(w + " ", font)
    return with_shadow(im, blur=16, dy=8, alpha=50)[0]

def paste(base, im, x, y, alpha=1.0, scale=1.0):
    if alpha <= 0: return
    if scale != 1.0:
        nw, nh = max(1, round(im.width * scale)), max(1, round(im.height * scale)); x += (im.width - nw) / 2; y += (im.height - nh) / 2; im = im.resize((nw, nh), Image.BILINEAR)
    if alpha < 1: im = im.copy(); im.putalpha(im.split()[3].point(lambda v: int(v * alpha)))
    base.alpha_composite(im, (round(x), round(y)))

# ----------------------------------------------------------------------------- voice
def tts_text(s):
    s = s.replace("NRG Agent", "N R G Agent").replace("nrgtech.ca", "N R G tech dot C A").replace("MLS®", "M L S").replace("CMA", "C M A").replace("CASL", "castle").replace("PIPEDA", "pipeeda")
    s = s.replace("CRM", "C R M").replace("7:30", "seven thirty").replace("$49.99", "forty nine ninety nine").replace("14-day", "fourteen day").replace("14 days", "fourteen days").replace("42 Maple", "forty two Maple").replace("3 bed", "three bed").replace("90 days", "ninety days")
    return s

def neural_tts(text, mp3, rate):
    """edge-tts: `rate` is the `say` words-per-minute figure; 165 wpm maps to +5 %, every +15 wpm adds ~9 %."""
    import asyncio, edge_tts
    pct = round((rate / RATE - 1) * 100) + 5
    async def run():
        for attempt in range(4):
            try: await edge_tts.Communicate(text, VOICE, rate=f"{pct:+d}%").save(mp3); return
            except Exception as e:
                if attempt == 3: raise
                print(f"  edge-tts retry ({type(e).__name__})"); await asyncio.sleep(2)
    asyncio.run(run())

def eleven_tts(text, mp3, rate):
    """ElevenLabs: VOICE = "eleven:<voice_id>"; key from $ELEVENLABS_API_KEY or the file $ELEVENLABS_KEY_FILE
    (default NRGTech-Google-Ads/video/.elevenlabs.key, git-ignored). `rate` maps to the speed setting (165 wpm = 1.0)."""
    import urllib.request, json
    key = os.environ.get("ELEVENLABS_API_KEY") or open(os.environ.get("ELEVENLABS_KEY_FILE", os.path.join(HERE, ".elevenlabs.key"))).read().strip()
    voice_id = VOICE.split(":", 1)[1]; model = os.environ.get("ELEVENLABS_MODEL", "eleven_v4")  # Video Studio default
    speed = round(min(1.2, max(0.7, rate / RATE)), 2)
    body = {"text": text, "model_id": model, "voice_settings": {"stability": 0.5, "similarity_boost": 0.8, "style": 0.15, "use_speaker_boost": True, "speed": speed}}
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}?output_format=mp3_44100_128", data=json.dumps(body).encode(),
                                 headers={"xi-api-key": key, "content-type": "application/json", "accept": "audio/mpeg"}, method="POST")
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=120) as r: data = r.read()
            if len(data) < 1000: raise RuntimeError("empty audio")
            open(mp3, "wb").write(data); return
        except Exception as e:
            if attempt == 2: raise
            print(f"  elevenlabs retry ({e})"); time.sleep(2)

KOKORO_PY = os.path.join(HERE, "_venv-kokoro", "bin", "python")

def kokoro_tts(text, wav, rate):
    """Kokoro (open-source, local, the voice of the original ads): VOICE = "kokoro:af_heart" or "kokoro:af_heart+af_nova".
    `rate` maps to Kokoro's speed (165 wpm = 1.0); output is 24 kHz, resampled to 22050 by the caller."""
    speed = round(min(1.4, max(0.7, rate / RATE)), 2)
    subprocess.run([KOKORO_PY, os.path.join(HERE, "kokoro_tts.py"), VOICE.split(":", 1)[1], str(speed), wav], input=text.encode(), check=True)

VO_DIR = os.environ.get("NRG_VO_DIR")  # optional: pre-made narration files <vid>_s<i>.(mp3|wav|m4a) override every voice backend

def synth(text, path, rate=RATE, key=None):
    tag = re.sub(r"[^A-Za-z0-9]", "", VOICE)
    drop = None
    if VO_DIR and key:
        for ext in ("mp3", "wav", "m4a", "aif", "aiff"):
            c = os.path.join(VO_DIR, f"{key}.{ext}")
            if os.path.exists(c): drop = c; break
    if drop:
        path = path.replace(".wav", "_dropin.wav")
        if not os.path.exists(path): subprocess.run([FF, "-v", "error", "-y", "-i", drop, "-ac", "1", "-ar", "22050", "-c:a", "pcm_s16le", path], check=True)
    else: path = path.replace(".wav", f"_{tag}_{rate}.wav")
    if not os.path.exists(path):
        if VOICE.startswith("kokoro:"):
            raw = path[:-4] + "_24k.wav"; kokoro_tts(tts_text(text), raw, rate)
            subprocess.run([FF, "-v", "error", "-y", "-i", raw, "-ac", "1", "-ar", "22050", "-c:a", "pcm_s16le", path], check=True)
        elif VOICE.startswith("eleven:"):
            mp3 = path[:-4] + ".mp3"; eleven_tts(tts_text(text), mp3, rate)
            subprocess.run([FF, "-v", "error", "-y", "-i", mp3, "-ac", "1", "-ar", "22050", "-c:a", "pcm_s16le", path], check=True)
        elif "Neural" in VOICE:
            mp3 = path[:-4] + ".mp3"; neural_tts(tts_text(text), mp3, rate)
            subprocess.run([FF, "-v", "error", "-y", "-i", mp3, "-ac", "1", "-ar", "22050", "-c:a", "pcm_s16le", path], check=True)
        else:
            subprocess.run(["say", "-v", VOICE, "-r", str(rate), "-o", path, "--file-format=WAVE", "--data-format=LEI16@22050", tts_text(text)], check=True)
    a = wave.open(path); n, sw, fr, ch = a.getnframes(), a.getsampwidth(), a.getframerate(), a.getnchannels(); raw = a.readframes(n); a.close()
    arr = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0
    if ch > 1: arr = arr.reshape(-1, ch).mean(axis=1)
    # trim trailing silence
    nz = np.where(np.abs(arr) > 0.004)[0]; end = nz[-1] + int(0.12 * fr) if len(nz) else len(arr)
    return arr[:end], fr

def word_times(text, start, dur):
    words = text.split(); weights = [len(re.sub(r"[^A-Za-z0-9$.]", "", w)) + 1.2 for w in words]; tot = sum(weights); t = start; out = []
    for w, wt in zip(words, weights): d = dur * wt / tot; out.append((w, t, t + d)); t += d
    return out

# ----------------------------------------------------------------------------- scene renderer
class Layout:
    def __init__(self, W, H):
        self.W, self.H, self.portrait = W, H, H > W
        if self.portrait:
            self.lock = (80, 100, 44); self.eyebrow = (80, 300, 26); self.head = (80, 350, 920, 92); self.pills_y = 640; self.pill_font = 66
            self.phone = (None, 780, 560); self.cards = (90, 660, 900); self.cap = (540, 1720, 46); self.col_w = 920
        else:
            self.lock = (80, 60, 36); self.eyebrow = (80, 196, 22); self.head = (80, 240, 840, 76); self.pills_y = 480; self.pill_font = 50
            self.phone = (1320, 64, 400); self.cards = (80, 200, 780); self.cap = (500, 980, 36); self.col_w = 840

def render_scene(base, L, sc, t, dur, fade_out_at):
    """Draws one scene at local time t. sc keys: eyebrow, head, sub, pills, phone, zoom, cards, kind, overlays."""
    W, H = L.W, L.H; gone = 1.0 if t < fade_out_at else 1 - ease_in_out((t - fade_out_at) / (dur - fade_out_at)) if dur > fade_out_at else 1.0
    kind = sc.get("kind", "scene")
    if kind in ("endcard", "bumper"):
        cx = W / 2; a = ease_out(t / 0.6)
        ic = mesh_icon(200 if L.portrait else 150); name = F(800, 156 if L.portrait else 124)
        y0 = H * (0.30 if L.portrait else 0.16) if kind == "endcard" else H * (0.33 if L.portrait else 0.26)
        paste(base, ic, cx - ic.width / 2, y0 - 10 - (1 - a) * 30, a)
        nm = headline_img("|NRG Agent", name, W, accent=TEAL_INK, align="center"); nm2 = headline_img("NRG Agent", name, W, align="center")
        # teal "NRG" + ink "Agent"
        d = ImageDraw.Draw(base); fy = y0 + ic.height + 24; w1 = text_width("NRG ", name); tw = text_width("NRG Agent", name)
        d.text((cx - tw / 2, fy), "NRG", font=name, fill=TEAL_INK + (int(255 * a * gone),)); d.text((cx - tw / 2 + w1, fy), "Agent", font=name, fill=INK + (int(255 * a * gone),))
        sub = "Your real estate assistant on the move." if kind == "endcard" else "Your real estate PA, in your pocket."
        d.text((cx, fy + name.size * 1.35), sub, font=F(500, 40 if L.portrait else 32), fill=INK2 + (int(255 * a * gone),), anchor="mm")
        if kind == "bumper":
            d.text((cx, fy + name.size * 1.35 + 70), "nrgtech.ca/nrg-agent", font=F("mono", 30 if L.portrait else 26), fill=INK2 + (int(255 * a * gone),), anchor="mm")
        else:
            b = ease_out((t - 0.5) / 0.6); bf = F(700, 40 if L.portrait else 32); btxt = "Start your free trial"; bw = text_width(btxt, bf) + 90; bh = bf.size * 2.2
            by = fy + name.size * 1.35 + (90 if L.portrait else 70)
            btn = rounded((round(bw), round(bh)), round(bh / 2), TEAL + (255,)); ImageDraw.Draw(btn).text((bw / 2, bh / 2), btxt, font=bf, fill=(4, 20, 26), anchor="mm")
            btn, m = with_shadow(btn, blur=24, dy=14, alpha=70); paste(base, btn, cx - btn.width / 2, by - m - (1 - b) * 20, b * gone)
            c = ease_out((t - 0.9) / 0.6); ya = by + bh + 44
            d.text((cx, ya), "nrgtech.ca/nrg-agent", font=F("mono", 32 if L.portrait else 26), fill=INK + (int(255 * c * gone),), anchor="mm")
            d.text((cx, ya + 60), "14-day free trial, no card  ·  From $49.99/mo plus tax", font=F(500, 28 if L.portrait else 24), fill=INK2 + (int(255 * c * gone),), anchor="mm")
            d.text((cx, ya + 104), "Founding members: the first 20 solo agents lock in $49.99/mo", font=F(500, 28 if L.portrait else 24), fill=INK2 + (int(255 * c * gone),), anchor="mm")
            lk = lockup(28 if L.portrait else 24); paste(base, lk, cx - lk.width / 2, ya + 170, c * gone)
            d.text((cx, ya + 170 + 70), "NRG Agent is a product of NRGTech. MLS® is a trademark owned by The Canadian Real Estate Association (CREA).", font=F(400, 18 if L.portrait else 16), fill=MUTED + (int(255 * c * gone),), anchor="mm")
        return
    # ---- regular scene: lockup + tag
    centred = (not L.portrait) and not sc.get("phone")
    lk = lockup(L.lock[2]); paste(base, lk, L.lock[0], L.lock[1], gone)
    tag = F("mono", 20 if L.portrait else 17); d = ImageDraw.Draw(base); tg = rounded((round(text_width("NRG AGENT", tag) + 36), 40), 20, TEAL_INK + (int(255 * gone),)); ImageDraw.Draw(tg).text((tg.width / 2, 20), "NRG AGENT", font=tag, fill=WHITE + (255,), anchor="mm"); paste(base, tg, W - 80 - tg.width, L.lock[1] + 4, gone)
    yt = L.head[1]
    if sc.get("eyebrow"):
        a = ease_out(t / 0.5); ef = F("mono", L.eyebrow[2]); etxt = ("" if centred else "— ") + sc["eyebrow"].upper(); ex = (W - text_width(etxt, ef)) / 2 if centred else L.eyebrow[0]
        d.text((ex, L.eyebrow[1] + (1 - a) * 14), etxt, font=ef, fill=TEAL_INK + (int(255 * a * gone),))
    if sc.get("head"):
        a = ease_out((t - 0.15) / 0.6); hf = F(800, sc.get("head_size", L.head[3]))
        him = headline_img(sc["head"], hf, L.head[2] if not centred else 1200, align="center" if centred else "left"); paste(base, him, (W - him.width) / 2 if centred else L.head[0], yt + (1 - a) * 26, a * gone); yt += him.height + 10
    if sc.get("sub"):
        a = ease_out((t - 0.45) / 0.6); sim = headline_img(sc["sub"], F(500, 34 if L.portrait else 28), L.head[2] if not centred else 1200, color=INK2, align="center" if centred else "left"); paste(base, sim, (W - sim.width) / 2 if centred else L.head[0], yt + (1 - a) * 20, a * gone); yt += sim.height
    # pills
    if sc.get("pills"):
        pf = F(700, L.pill_font); y = max(yt + 40, L.pills_y) if sc.get("head") else L.pills_y
        for i, (ic, txt) in enumerate(sc["pills"]):
            a = ease_out((t - sc.get("pill_start", 0.3) - i * sc.get("pill_gap", 0.55)) / 0.5); pim, m = pill_img(ic, txt, pf)
            x = (W - pim.width) / 2 if (L.portrait or centred) else L.head[0] - m
            paste(base, pim, x, y - m - (1 - a) * 40, a * gone, 0.9 + 0.1 * a); y += pim.height - 2 * m + 28
        if sc.get("pill_tail"):
            a = ease_out((t - sc.get("pill_start", 0.3) - len(sc["pills"]) * sc.get("pill_gap", 0.55)) / 0.5)
            tim = headline_img(sc["pill_tail"], F(700, 48 if L.portrait else 38), L.col_w, align="center" if (L.portrait or centred) else "left")
            paste(base, tim, (W - tim.width) / 2 if (L.portrait or centred) else L.head[0], y + 10 + (1 - a) * 20, a * gone)
    # cards
    if sc.get("cards"):
        cw = L.cards[2] if not centred else 980; cx0 = L.cards[0] if not centred else (W - cw) / 2; y = L.cards[1] if not sc.get("head") else max(yt + 36, L.cards[1]); tf = F(700, 34 if L.portrait else 30); sf = F(500, 26 if L.portrait else 23)
        for i, (ic, title, sub) in enumerate(sc["cards"]):
            a = ease_out((t - sc.get("card_start", 0.4) - i * sc.get("card_gap", 0.9)) / 0.5); cim, m = card_img(ic, title, sub, cw, tf, sf)
            paste(base, cim, cx0 - m, y - m + (1 - a) * 30, a * gone); y += cim.height - 2 * m + 22
    # price block
    if sc.get("price"):
        a = ease_out((t - 0.2) / 0.6); pf = F(800, 170 if L.portrait else 120); ptxt = "$49.99/mo"; pw = text_width(ptxt, pf)
        lkw = (90 if L.portrait else 64) + 30; px = (W - pw - lkw) / 2 if (L.portrait or centred) else L.head[0]; py = (L.pills_y + 40) if L.portrait else (yt + 30)
        d.text((px, py + (1 - a) * 30), ptxt, font=pf, fill=TEAL_INK + (int(255 * a * gone),))
        lk2 = glyph("lock", 90 if L.portrait else 64, INK); b = ease_out((t - 1.0) / 0.5); paste(base, lk2, px + pw + 30, py + pf.size * 0.25 + (1 - b) * 20, b * gone)
        lf = F(600, 36 if L.portrait else 30); ltxt = "for as long as you stay subscribed"; lx = (W - text_width(ltxt, lf)) / 2 if (L.portrait or centred) else px
        d.text((lx, py + pf.size * 1.3), ltxt, font=lf, fill=INK2 + (int(255 * b * gone),))
    # phone
    if sc.get("phone"):
        spec = sc["phone"]; screen = spec(t) if callable(spec) else shot(spec)
        px, py, sw = L.phone; a = ease_out((t - sc.get("phone_start", 0.3)) / 0.7)
        pim, box = phone_img(screen, sw)
        if L.portrait: px = (W - pim.width) / 2
        z = sc.get("zoom")  # (cx, cy, z0, z1): fraction of the screen to centre on, zoom factor from->to over the scene
        if z and t > 0.8:
            cx, cy, z0, z1 = z; zf = z0 + (z1 - z0) * ease_in_out((t - 0.8) / max(0.1, dur - 0.8 - 0.4))
            full = Image.new("RGBA", (W, H), (0, 0, 0, 0)); full.alpha_composite(pim, (round(px), round(py + (1 - a) * 60)))
            fx = px + box[0] + box[2] * cx; fy = py + box[1] + box[3] * cy
            cw, ch = W / zf, H / zf; x0 = min(max(fx - cw / 2, 0), W - cw); y0 = min(max(fy - ch / 2, 0), H - ch)
            zoomed = full.crop((round(x0), round(y0), round(x0 + cw), round(y0 + ch))).resize((W, H), Image.BILINEAR)
            if a * gone < 1: zoomed.putalpha(zoomed.split()[3].point(lambda v: int(v * a * gone)))
            base.alpha_composite(zoomed, (0, 0))
        else:
            paste(base, pim, px, py + (1 - a) * 60, a * gone)
        for ov in sc.get("overlays", []):  # (t_show, fx, fy, image_fn)
            ts, fx, fy, fn = ov
            if t >= ts and not z:
                b = ease_out((t - ts) / 0.4); im = fn(); paste(base, im, px + box[0] + box[2] * fx - im.width / 2, py + box[1] + box[3] * fy - im.height / 2, b * gone, 0.8 + 0.2 * b)

# ----------------------------------------------------------------------------- scripts
def done_badge():
    f = F(600, 22); im = rounded((88, 40), 20, TEAL + (255,)); ImageDraw.Draw(im).text((44, 20), "Done", font=f, fill=(4, 20, 26), anchor="mm"); return im
def approve_pill():
    f = F(700, 34); im = rounded((round(text_width("Approve", f) + 80), 72), 36, TEAL + (255,)); ImageDraw.Draw(im).text((im.width / 2, 36), "Approve", font=f, fill=(4, 20, 26), anchor="mm"); return with_shadow(im, blur=16, dy=8, alpha=70)[0]
def check_badge():
    im = Image.new("RGBA", (64, 64), (0, 0, 0, 0)); ImageDraw.Draw(im).ellipse([0, 0, 63, 63], fill=TEAL + (255,)); im.alpha_composite(glyph("check", 40, (4, 20, 26)), (12, 12)); return im

COMPS = [("a", "Good morning. Three showings today, the first at 10:30. Two new leads came in overnight, and I drafted a reply to each.", 0.0),
         ("a", "The Hendersons opened your listing email twice. Want me to suggest a second viewing?", 0.3),
         ("u", "Yes. And pull comps for 42 Maple, 3 bed semi.", 2.6),
         ("a", "Six sales nearby in the last 90 days. Your CMA draft is ready to review.", 4.4)]
def comps_screen(t): return chat_screen(t, COMPS, typing_user=("Yes. And pull comps for 42 Maple, 3 bed semi.", 0.6, 2.6))

RATES = {"V9": 185, "V5": 178}  # V5 must stay under 30 s for the completed-view rule
END = {"kind": "endcard", "min": 6.0, "vo": "NRG Agent. Your real estate PA, in your pocket. Try it free for 14 days at nrgtech.ca."}
VIDEOS = {
 "V3": ("7-30-brief", [
    {"min": 4.5, "pills": [("calendar", "Showings."), ("person", "New leads."), ("star", "Who to call first.")], "pill_tail": "Before your coffee.", "vo": "At 7:30, before your first coffee, NRG Agent has already read your inbox."},
    {"min": 7, "eyebrow": "7:30 · Morning brief", "head": "Your day, |briefed.", "phone": "today", "zoom": (0.5, 0.42, 1.0, 1.45), "vo": "Today's showings, the follow-ups that are due, and the leads worth calling first."},
    {"min": 7, "eyebrow": "7:30 · Morning brief", "head": "Replies drafted. |You tap send.", "phone": "today", "overlays": [(1.2, 0.115, 0.585, check_badge), (2.2, 0.115, 0.67, check_badge)], "vo": "Two new leads came in overnight. Both replies are drafted. You read, you tap, you drive."},
    END]),
 "V4": ("sold-comps", [
    {"min": 4.5, "eyebrow": "11:45 · Between showings", "pills": [("house", "What's it worth?")], "pill_tail": "A buyer asks on the sidewalk.", "vo": "Between showings, a buyer asks what the house down the street sold for."},
    {"min": 8, "eyebrow": "Chat", "head": "Ask. |Comps in seconds.", "phone": comps_screen, "vo": "Ask NRG Agent. Sold comps for the street you are standing on, and a CMA draft waiting when you are back in the car."},
    {"min": 7, "eyebrow": "Through your own board-approved feed", "head": "NRG Agent |Pro", "cards": [("feed", "Live MLS® search", "From your phone, between showings"), ("house", "Sold data", "What nearby homes actually closed at"), ("star", "Valuations with a CMA report", "Ready to review in minutes")], "vo": "On Pro, it all comes through your own board-approved MLS® feed. Never scraped."},
    END]),
 "V5": ("every-message-a-draft", [
    {"min": 4.5, "pills": [("mail", "Email."), ("message", "Text."), ("chat", "WhatsApp.")], "pill_tail": "In your voice. On their channel.", "vo": "Email, text or WhatsApp. NRG Agent drafts the message where your client actually reads."},
    {"min": 7.5, "eyebrow": "Drafts in your voice", "head": "Every message |is a draft.", "phone": "chat", "zoom": (0.5, 0.72, 1.0, 1.35), "vo": "Every message starts as a draft. It learns how you write, which areas you cover, and what it may never say."},
    {"min": 6.5, "eyebrow": "Drafts in your voice", "head": "You approve |with one tap.", "sub": "Autopilot only if you turn it on.", "phone": "chat", "overlays": [(0.9, 0.62, 0.86, approve_pill)], "vo": "You approve with one tap. It only sends on its own if you decide to let it."},
    END]),
 "V6": ("set-up-in-minutes", [
    {"min": 3.5, "pills": [("bolt", "No IT department.")], "pill_tail": "Connect it yourself.", "vo": "No onboarding call. No IT department."},
    {"min": 10, "eyebrow": "Outlook or Google · Two-way texting · Your CRM", "head": "One tap |each.", "phone": "setup", "overlays": [(1.0, 0.86, 0.405, done_badge), (2.4, 0.86, 0.535, done_badge), (3.8, 0.86, 0.785, done_badge), (5.2, 0.86, 0.90, done_badge)], "vo": "Connect your mail and calendar, Outlook or Google. Get a local number clients can text. Import your contacts. One tap each, in any order."},
    {"kind": "endcard", "min": 6.0, "vo": "NRG Agent. Set up before your next showing. Free for 14 days at nrgtech.ca."}]),
 "V7": ("canadian-by-design", [
    {"min": 3.5, "eyebrow": "Canadian by design", "head": "Built for how real estate |works here.", "vo": "Built for how real estate works here, not a chatbot with a maple leaf on it."},
    {"min": 11, "eyebrow": "Canadian by design", "head_size": 60, "head": "Not a generic |chatbot.", "cards": [("shield", "CASL built in", "Consent records and a working unsubscribe on every message"), ("lock", "PIPEDA-minded", "Your client data, used for your business only, exportable any time"), ("feed", "Your own MLS® feed", "Board-approved, never scraped"), ("pin", "Made in Ottawa", "Priced in CAD, no setup fees")], "card_gap": 2.3, "vo": "CASL consent on every contact, with a working unsubscribe. Client data used for your business only, exportable any time. Listing data through your own board-approved feed. Made in Ottawa, priced in Canadian dollars."},
    END]),
 "V8": ("founding-members", [
    {"min": 4.5, "eyebrow": "Founding members", "head": "Locked, for as long |as you stay.", "price": True, "vo": "The first 20 solo agents lock $49.99 a month for as long as they stay subscribed."},
    {"min": 6, "eyebrow": "NRG Agent Assist · 14-day free trial, no card", "head": "Everything |in Assist.", "cards": [("mail", "Lead replies and follow-ups", "Drafted in your voice, on email, text and WhatsApp"), ("calendar", "Morning brief", "Showings, follow-ups due and the leads to call first"), ("chat", "CRM, calendar and website chat", "Works with the tools you already use")], "card_gap": 0.7, "vo": "Everything in Assist, and a say in what it learns next. Start the free trial, no card needed."},
    {"kind": "endcard", "min": 4.5, "vo": "NRG Agent, at nrgtech.ca."}]),
 "V9": ("bumper", [
    {"min": 2.4, "max": 2.5, "pad": 0.3, "pills": [("calendar", "Showings."), ("person", "Leads."), ("star", "Follow-ups.")], "pill_start": 0.1, "pill_gap": 0.35, "vo": "Showings. Leads. Follow-ups."},
    {"kind": "bumper", "min": 3.4, "max": 3.4, "pad": 0.3, "vo": "NRG Agent. Your real estate PA, in your pocket."}]),
}

# ----------------------------------------------------------------------------- build
def build(vid, W, H, sheet=False):
    slug, scenes = VIDEOS[vid]; L = Layout(W, H); name = f"NRG-Agent_{vid}_{slug}_{W}x{H}"
    # voice first: scene lengths follow the voice-over
    timeline, t0, audio, sr = [], 0.0, [], None
    for i, sc in enumerate(scenes):
        rate = RATES.get(vid, RATE); pad = sc.get("pad", 0.9 if i < len(scenes) - 1 else 1.2)
        while True:
            arr, sr = synth(sc["vo"], os.path.join(TMP, f"{vid}_s{i}.wav"), rate, key=f"{vid}_s{i}"); vdur = len(arr) / sr
            if vdur + pad <= sc.get("max", 99) or rate >= RATE + 60: break
            rate += 15
        dur = min(sc.get("max", 99), max(sc["min"], vdur + pad))
        timeline.append((t0, dur, sc, word_times(sc["vo"], 0.25, vdur))); audio.append((t0 + 0.25, arr)); t0 += dur
    total = t0; nfr = int(round(total * FPS)); print(f"{name}: {total:.1f} s, {nfr} frames")
    mix = np.zeros(int(total * sr) + sr, dtype=np.float32)
    for st, arr in audio: s0 = int(st * sr); mix[s0:s0 + len(arr)] += arr
    wav = os.path.join(TMP, name + ".wav")
    pcm = (np.clip(mix, -1, 1) * 32767).astype("<i2").tobytes()
    with open(wav, "wb") as f:
        f.write(b"RIFF" + struct.pack("<I", 36 + len(pcm)) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, sr, sr * 2, 2, 16) + b"data" + struct.pack("<I", len(pcm)) + pcm)
    out = os.path.join(OUT, name + ".mp4")
    cmd = [FF, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-i", wav,
           "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-maxrate", "12M", "-bufsize", "24M", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", "-shortest", out]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE); bg = background(W, H); capf = F(700, L.cap[2]); sheet_frames = []; started = time.time()
    for fi in range(nfr):
        T = fi / FPS; base = bg.copy()
        for st, dur, sc, wt in timeline:
            if st <= T < st + dur:
                t = T - st; render_scene(base, L, sc, t, dur, dur - 0.4)
                if sc.get("kind") not in ("endcard", "bumper") or sc.get("kind") == "bumper":
                    cur = [i for i, (w, a, b) in enumerate(wt) if a <= t < b]
                    if cur and sc.get("kind") != "bumper":
                        chip = caption_chip([w for w, _, _ in wt], cur[0], capf); ccx = W / 2 if (L.portrait or not sc.get("phone")) else L.cap[0]; paste(base, chip, ccx - chip.width / 2, L.cap[1] - chip.height / 2)
                break
        p.stdin.write(base.convert("RGB").tobytes())
        if sheet and fi % (FPS * 2) == 0: sheet_frames.append((T, base.convert("RGB")))
    p.stdin.close(); p.wait(); print(f"  encoded {out} in {time.time() - started:.0f} s, {os.path.getsize(out) // 1024} KB")
    if sheet:
        tw = 320 if W > H else 180; th = round(tw * H / W); cols = 6 if W > H else 8; rows = math.ceil(len(sheet_frames) / cols)
        sh = Image.new("RGB", (cols * tw, rows * (th + 26)), "white"); d = ImageDraw.Draw(sh); f = F(600, 18)
        for i, (T, im) in enumerate(sheet_frames):
            x = (i % cols) * tw; y = (i // cols) * (th + 26); sh.paste(im.resize((tw, th), Image.LANCZOS), (x, y + 26)); d.text((x + 6, y + 3), f"{T:.0f}s", font=f, fill="black")
        sh.save(os.path.join(OUT, name + "_sheet.jpg"), quality=85)
    return out, total

if __name__ == "__main__":
    for a in sys.argv[1:]:
        if a.startswith("--voice="): VOICE = a.split("=", 1)[1]
    args = [a for a in sys.argv[1:] if not a.startswith("--")]; ids = args or list(VIDEOS)
    sizes = [(1920, 1080), (1080, 1920)]
    if "--portrait" in sys.argv: sizes = [(1080, 1920)]
    if "--landscape" in sys.argv: sizes = [(1920, 1080)]
    for vid in ids:
        for W, H in sizes: build(vid, W, H, sheet="--sheet" in sys.argv)
