#!/usr/bin/env python3
"""Square (1080x1080) motion-graphic videos for the weekly NRGTech social posts.
   Reuses the brand drawing helpers and the Kokoro af_heart voice of the NRG Agent ads
   (NRGTech-Google-Ads/video/render_videos.py), so every post video sounds and looks like the ads.

   A post folder's video.py defines SCENES and calls build(SCENES, out_mp4). Scene keys:
     vo        narration (required; the scene lasts as long as the voice plus a pad, at least `min`)
     min/max   seconds
     eyebrow   mono label above the headline
     head      headline; '|' switches the rest to teal, '/' forces a line break; head_size (default 74)
     sub       one supporting line under the headline
     pills     [(icon, text)] appearing one by one; pill_tail = a line after them
     cards     [(icon, title, sub)] appearing one by one (card_gap seconds apart); cards_y = top of the first card
     flow      {"nodes": {id: (t, cx, cy, icon, title, sub, style)}, "edges": [(t, from, to, label)]}
               style = "white" | "teal" | "muted"; cx/cy = centre in px; edges draw in over 0.5 s
     kind      "endcard" with title, tagline, button, url, lines [..], legal
   Icons: calendar person star house mail message chat bolt shield lock feed pin check dollar.

   Usage from a post folder:  NRG_TMP=<scratch dir> python3 video.py [--sheet]
"""
import os, sys, math, subprocess, struct, time, re
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "NRGTech-Google-Ads", "video"))
import render_videos as rv                                    # brand primitives + voice backends
from render_videos import (F, Image, ImageDraw, np, ease_out, ease_in_out, rounded, with_shadow, mesh_icon, lockup,
                           glyph, text_width, wrap_words, headline_img, pill_img, card_img, background, caption_chip, paste,
                           INK, INK2, MUTED, TEAL, TEAL_INK, INDIGO, WHITE, FPS, FF)

W = H = 1080
M = 80                    # side margin
CAP_Y = 1004              # caption chip centre
LEGAL = "NRG Agent is a product of NRGTech. MLS® is a trademark owned by The Canadian Real Estate Association (CREA)."

_base_tts = rv.tts_text
def tts_text(s):
    """Extra spoken forms for the weekly posts, on top of the ads' list."""
    for a, b in (("GCI", "G C I"), ("15 minutes", "fifteen minutes"), ("15-minute", "fifteen minute"), ("CSV", "C S V"),
                 ("Today", "Today"), ("$258", "two fifty eight dollars"), ("$648", "six forty eight dollars"), ("NRGTech", "N R G tech")):
        s = s.replace(a, b)
    return _base_tts(s)
rv.tts_text = tts_text

def node_img(icon, title, sub, style):
    tf, sf = F(700, 38), F(500, 26)
    ink = MUTED if style == "muted" else INK
    ic = glyph(icon, 44, MUTED if style == "muted" else TEAL_INK) if icon else None
    tw = max(text_width(title, tf), text_width(sub or "", sf)); pad = 26
    w = round(pad * 2 + (44 + 18 if ic else 0) + tw); h = 118 if sub else 88
    fill = (232, 244, 246, 255) if style == "teal" else (241, 243, 246, 255) if style == "muted" else WHITE + (255,)
    outline = (31, 125, 144, 150) if style == "teal" else (19, 19, 26, 22)
    im = rounded((w, h), 24, fill, outline=outline, width=2); d = ImageDraw.Draw(im); x = pad
    if ic: im.alpha_composite(ic, (x, (h - 44) // 2)); x += 62
    if sub:
        d.text((x, h / 2 - 17), title, font=tf, fill=ink, anchor="lm"); d.text((x, h / 2 + 24), sub, font=sf, fill=MUTED if style == "muted" else INK2, anchor="lm")
    else:
        d.text((x, h / 2), title, font=tf, fill=ink, anchor="lm")
    return with_shadow(im, blur=18, dy=10, alpha=40 if style == "muted" else 55)

def arrow(d, p0, p1, frac, color, width=5, alpha=255):
    if frac <= 0: return
    x = p0[0] + (p1[0] - p0[0]) * frac; y = p0[1] + (p1[1] - p0[1]) * frac
    d.line([p0, (x, y)], fill=color + (alpha,), width=width)
    if frac > 0.95:
        ang = math.atan2(p1[1] - p0[1], p1[0] - p0[0]); s = 18
        pts = [(x, y), (x - s * math.cos(ang - 0.45), y - s * math.sin(ang - 0.45)), (x - s * math.cos(ang + 0.45), y - s * math.sin(ang + 0.45))]
        d.polygon(pts, fill=color + (alpha,))

def edge_points(a, b):
    """From the border of box a to the border of box b (boxes are x0, y0, x1, y1)."""
    (ax0, ay0, ax1, ay1), (bx0, by0, bx1, by1) = a, b
    acx, acy, bcx, bcy = (ax0 + ax1) / 2, (ay0 + ay1) / 2, (bx0 + bx1) / 2, (by0 + by1) / 2
    if abs(bcy - acy) > (ay1 - ay0):   # b sits below or above a: leave from the bottom/top edge
        return (acx if abs(bcx - acx) < 40 else acx + (bcx - acx) * 0.35, ay1 + 8 if bcy > acy else ay0 - 8), (bcx, by0 - 10 if bcy > acy else by1 + 10)
    return (ax1 + 8 if bcx > acx else ax0 - 8, acy), (bx0 - 12 if bcx > acx else bx1 + 12, bcy)

def label_chip(text):
    f = F("mono", 22); w = round(text_width(text, f) + 36)
    im = rounded((w, 44), 22, TEAL_INK + (255,)); ImageDraw.Draw(im).text((w / 2, 22), text, font=f, fill=WHITE, anchor="mm"); return im

def chrome(base, gone, tag):
    lk = lockup(30); paste(base, lk, M, 62, gone)
    f = F("mono", 17); tg = rounded((round(text_width(tag, f) + 36), 40), 20, TEAL_INK + (255,))
    ImageDraw.Draw(tg).text((tg.width / 2, 20), tag, font=f, fill=WHITE, anchor="mm"); paste(base, tg, W - M - tg.width, 64, gone)

def render(base, sc, t, dur, tag):
    fade_at = dur - 0.4; gone = 1.0 if t < fade_at else 1 - ease_in_out((t - fade_at) / 0.4)
    d = ImageDraw.Draw(base)
    if sc.get("kind") == "endcard":
        cx = W / 2; a = ease_out(t / 0.6); y = 170
        ic = mesh_icon(140); paste(base, ic, cx - 70, y - (1 - a) * 30, a * gone); y += 165
        nf = F(800, sc.get("title_size", 92)); title = sc.get("title", "NRG Agent")
        him = headline_img(title, nf, 980, accent=TEAL_INK, align="center"); paste(base, him, (W - 980) / 2, y, a * gone); y += him.height + 44
        if sc.get("tagline"):
            d.text((cx, y), sc["tagline"], font=F(500, 32), fill=INK2 + (int(255 * a * gone),), anchor="mm"); y += 70
        b = ease_out((t - 0.5) / 0.6); bf = F(700, 38); bt = sc.get("button", "Start your free trial"); bw = text_width(bt, bf) + 100; bh = 86
        btn = rounded((round(bw), bh), bh // 2, TEAL + (255,)); ImageDraw.Draw(btn).text((bw / 2, bh / 2), bt, font=bf, fill=(4, 20, 26), anchor="mm")
        btn, m = with_shadow(btn, blur=22, dy=12, alpha=70); paste(base, btn, cx - btn.width / 2, y - m - (1 - b) * 20, b * gone); y += bh + 64
        c = ease_out((t - 0.9) / 0.6)
        d.text((cx, y), sc.get("url", "nrgtech.ca/nrg-agent"), font=F("mono", 32), fill=INK + (int(255 * c * gone),), anchor="mm"); y += 66
        for ln in sc.get("lines", []):
            d.text((cx, y), ln, font=F(500, 28), fill=INK2 + (int(255 * c * gone),), anchor="mm"); y += 46
        lk = lockup(24); paste(base, lk, cx - lk.width / 2, 960, c * gone)
        d.text((cx, 1040), sc.get("legal", LEGAL), font=F(400, 15), fill=MUTED + (int(255 * c * gone),), anchor="mm")
        return
    chrome(base, gone, tag); y = 196
    if sc.get("eyebrow"):
        a = ease_out(t / 0.5); d.text((M, y + (1 - a) * 14), "— " + sc["eyebrow"].upper(), font=F("mono", 22), fill=TEAL_INK + (int(255 * a * gone),)); y += 50
    if sc.get("head"):
        a = ease_out((t - 0.15) / 0.6); him = headline_img(sc["head"], F(800, sc.get("head_size", 74)), W - 2 * M)
        paste(base, him, M, y + (1 - a) * 26, a * gone); y += him.height + 8
    if sc.get("sub"):
        a = ease_out((t - 0.45) / 0.6); sim = headline_img(sc["sub"], F(500, 30), W - 2 * M, color=INK2)
        paste(base, sim, M, y + (1 - a) * 20, a * gone); y += sim.height
    if sc.get("pills"):
        pf = F(700, 60); py = max(y + 70, sc.get("pills_y", 0))
        for i, (ic, txt) in enumerate(sc["pills"]):
            a = ease_out((t - sc.get("pill_start", 0.3) - i * sc.get("pill_gap", 0.55)) / 0.5); pim, m = pill_img(ic, txt, pf)
            paste(base, pim, (W - pim.width) / 2, py - m - (1 - a) * 40, a * gone, 0.9 + 0.1 * a); py += pim.height - 2 * m + 34
        if sc.get("pill_tail"):
            a = ease_out((t - sc.get("pill_start", 0.3) - len(sc["pills"]) * sc.get("pill_gap", 0.55)) / 0.5)
            tim = headline_img(sc["pill_tail"], F(700, 42), W - 2 * M, align="center"); paste(base, tim, M, py + 10 + (1 - a) * 20, a * gone)
    if sc.get("cards"):
        cy = max(y + 40, sc.get("cards_y", 0)); tf, sf = F(700, 38), F(500, 28)
        for i, (ic, title, sub) in enumerate(sc["cards"]):
            a = ease_out((t - sc.get("card_start", 0.4) - i * sc.get("card_gap", 0.9)) / 0.5); cim, m = card_img(ic, title, sub, W - 2 * M, tf, sf)
            paste(base, cim, M - m, cy - m + (1 - a) * 30, a * gone); cy += cim.height - 2 * m + 26
    if sc.get("flow"):
        boxes = {}
        for nid, (ts, cx, cyy, ic, title, sub, style) in sc["flow"]["nodes"].items():
            im, m = node_img(ic, title, sub, style); w0, h0 = im.width - 2 * m, im.height - 2 * m
            boxes[nid] = (cx - w0 / 2, cyy - h0 / 2, cx + w0 / 2, cyy + h0 / 2)
            a = ease_out((t - ts) / 0.5)
            paste(base, im, cx - im.width / 2, cyy - im.height / 2 + (1 - a) * 24, a * gone, 0.92 + 0.08 * a)
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ld = ImageDraw.Draw(layer)
        for ts, fa, fb, label in sc["flow"].get("edges", []):
            frac = ease_in_out((t - ts) / 0.5); p0, p1 = edge_points(boxes[fa], boxes[fb])
            arrow(ld, p0, p1, frac, TEAL_INK if label else (150, 156, 168), alpha=int(255 * gone))
            if label and frac > 0.6:
                ch = label_chip(label); mx, my = (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2
                paste(layer, ch, mx - ch.width / 2, my - ch.height - 16 if abs(p1[0] - p0[0]) > abs(p1[1] - p0[1]) else my - ch.height / 2, ease_out((frac - 0.6) / 0.4) * gone)
        base.alpha_composite(layer)

def build(scenes, out_mp4, tag="NRG AGENT", sheet=False, key="post"):
    rv.VOICE = os.environ.get("NRG_VOICE", "kokoro:af_heart")
    timeline, t0, audio, sr = [], 0.0, [], None
    for i, sc in enumerate(scenes):
        pad = sc.get("pad", 0.9 if i < len(scenes) - 1 else 1.2); rate = sc.get("rate", rv.RATE)
        arr, sr = rv.synth(sc["vo"], os.path.join(rv.TMP, f"{key}_s{i}.wav"), rate, key=f"{key}_s{i}"); vdur = len(arr) / sr
        dur = min(sc.get("max", 99), max(sc.get("min", 3), vdur + pad))
        timeline.append((t0, dur, sc, rv.word_times(sc["vo"], 0.25, vdur))); audio.append((t0 + 0.25, arr)); t0 += dur
    total = t0; nfr = int(round(total * FPS)); print(f"{os.path.basename(out_mp4)}: {total:.1f} s, {nfr} frames")
    mix = np.zeros(int(total * sr) + sr, dtype=np.float32)
    for st, arr in audio: s0 = int(st * sr); mix[s0:s0 + len(arr)] += arr
    wav = os.path.join(rv.TMP, key + "_mix.wav"); pcm = (np.clip(mix, -1, 1) * 32767).astype("<i2").tobytes()
    with open(wav, "wb") as f:
        f.write(b"RIFF" + struct.pack("<I", 36 + len(pcm)) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, sr, sr * 2, 2, 16) + b"data" + struct.pack("<I", len(pcm)) + pcm)
    cmd = [FF, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-i", wav,
           "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-maxrate", "10M", "-bufsize", "20M",
           "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", "-shortest", out_mp4]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE); bg = background(W, H); capf = F(700, 34); frames = []; started = time.time()
    for fi in range(nfr):
        T = fi / FPS; base = bg.copy()
        for st, dur, sc, wt in timeline:
            if st <= T < st + dur:
                t = T - st; render(base, sc, t, dur, tag)
                cur = [i for i, (w, a, b) in enumerate(wt) if a <= t < b]
                if cur and sc.get("kind") != "endcard":
                    chip = caption_chip([w for w, _, _ in wt], cur[0], capf); paste(base, chip, W / 2 - chip.width / 2, CAP_Y - chip.height / 2)
                break
        p.stdin.write(base.convert("RGB").tobytes())
        if sheet and fi % FPS == 0: frames.append((T, base.convert("RGB")))
    p.stdin.close(); p.wait(); print(f"  encoded in {time.time() - started:.0f} s, {os.path.getsize(out_mp4) // 1024} KB")
    if sheet:   # one frame per second, for checking the video with the Read tool
        tw = 270; cols = 6; rows = math.ceil(len(frames) / cols); sh = Image.new("RGB", (cols * tw, rows * (tw + 26)), "white"); d = ImageDraw.Draw(sh)
        for i, (T, im) in enumerate(frames):
            x = (i % cols) * tw; y = (i // cols) * (tw + 26); sh.paste(im.resize((tw, tw), Image.LANCZOS), (x, y + 26)); d.text((x + 6, y + 3), f"{T:.0f}s", font=F(600, 18), fill="black")
        sp = os.path.join(rv.TMP, os.path.basename(out_mp4).replace(".mp4", "_sheet.jpg")); sh.save(sp, quality=85); print("  sheet", sp)
    return total
