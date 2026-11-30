#!/usr/bin/env python3
"""Ottawa Ideal Homes: structured-data / link-preview image set (AI-Visibility project).

Usage:   python3 _build.py            # build everything
         python3 _build.py A C        # rebuild only these portrait options (+ review sheet)

Makes, next to this script:
  portrait-<X>-square-1200.jpg        square head-and-shoulders, eyes ~1/3 from top (natural photo)
  portrait-<X>-share-1200x630.jpg     link-preview card, portrait LEFT (she faces right), copy right
  portrait-<X>-crea-480x640.jpg       3:4 portrait on a plain fog background (realtor.ca / Royal LePage)
  portrait-<X>-google-square-white.jpg  square on pure white (cut-out, flattened), >= 720 px where possible
  oih-logo-512.png                    H mark drawn from the vector path in OIH/Logo/oih-h-mark-black.svg
  oih-share-1200x630.jpg              site-wide share card (no photo)
  _review.jpg                         labelled contact sheet of every output

Rules baked in (OIH kit, _team/PLAYBOOK.md section 8): white / fog #F5F5F7, off-black #1D1D1F,
slate #6E6E73, Inter only for Latin text, Apple-style, no emoji. Persian is shaped by Chrome with a
system Arabic-script font (Geeza Pro / SF Arabic); PIL here has no raqm so it never draws Persian.
Upscaling is capped at MAX_UP (1.2x): an option whose source cannot reach the target size is
written at the largest clean size and reported, never blown up.

Needs: Pillow, numpy, scipy, rembg (models in ~/.u2net), Google Chrome. Cut-out masks are cached in
_cache/ (delete a mask to recompute it). Nothing here uploads or publishes anything.
"""
import io, os, subprocess, sys, html
import numpy as np
from PIL import Image, ImageCms, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "../../../.."))          # repo root
CACHE = os.path.join(HERE, "_cache")
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
FONTS = os.path.join(ROOT, "OIH/Print-Marketing/_source/fonts")    # Inter 400-800 TTF

INK, SLATE, FOG, WHITE, HAIR = "#1D1D1F", "#6E6E73", "#F5F5F7", "#FFFFFF", "#D2D2D7"
MAX_UP = 1.2
Q = 88
SRGB = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes()

# ---------- copy (Content owns the words; change here only) ----------
# RECO compliance (O. Reg. 567/05 s. 12.1, TRESA s. 37): every ad names the brokerage by its registered
# name ending in "Brokerage"; Narges is registered as a Salesperson. REALTOR(R) is NOT used until her
# CREA membership is confirmed: when it is, change TITLE only, e.g. "REALTOR® · Sales Representative".
# No "expert", "best", "#1" or "trusted" claims anywhere.
NAME = "Narges Shahsavarani"
TITLE = "REALTOR® · Sales Representative"   # CREA membership confirmed 2026-11-25 (OREB member search)
BROKERAGE = "Royal LePage Team Realty, Brokerage"
LANGS_EN, LANGS_FA = "English", "فارسی"
BRAND = "Ottawa Ideal Homes"
SITE = "ottawaidealhomes.ca"
# Full one-line forms are f"{TITLE} · {BROKERAGE}" and f"{NAME}, {TITLE} · {BROKERAGE}"; they are too long
# for one line at >= 24 px inside the 1080 px safe area, so they are set as two lines, broken at the "·".
CARD_LINES = [TITLE, BROKERAGE]                 # portrait share cards, under the name
SITE_LINES = [f"{NAME}, {TITLE}", BROKERAGE]    # site-wide share card, under "Ottawa Ideal Homes"
FINAL = "D"            # Narges's pick (2026-11-25). The final set is copied to narges-*.jpg; other options
                       # build into _alternates/ only when named on the command line.
ALT = os.path.join(HERE, "_alternates")
FINAL_NAMES = ["square-1200.jpg", "share-1200x630.jpg", "crea-480x640.jpg", "google-square-white.jpg"]
MIN_PX = 24                                     # smallest type allowed on a 1200-wide card

# H mark: the exact path of OIH/Logo/oih-h-mark-black.svg (viewBox 26 24 75 81)
H_POLY = [(48, 24), (26, 38), (26, 105), (48, 105), (48, 76), (79, 76), (79, 105), (101, 105),
          (101, 38), (79, 24), (79, 58), (48, 58)]
H_VIEW = (26, 24, 75, 81)
H_SVG = os.path.join(ROOT, "OIH/Logo/oih-h-mark-black.svg")

# ---------- the portrait options ----------
# Boxes are (x0, y0, x1, y1) in SOURCE pixels (after the optional pre-scale `work`).
# eye = midpoint between the pupils, hair = top of hair, measured on gridded renders 2026-11-24.
P = os.path.join
OPTIONS = {
    "A": dict(
        label="A  green dress, studio",
        src=P(ROOT, "OIH/Photos/narges-shahsavarani-portrait.jpg"),            # 371 x 500, no larger copy found
        provenance="pre-2026-10; file added 2026-09-22, no EXIF; not from the 2026-10 brand shoot",
        work=1.0, eye=(230, 115),
        square=(41, 5, 371, 335),            # 330 native -> 396 at 1.2x (cannot reach 1200)
        share=(0, 0, 371, 464),              # unused in figure mode
        share_mode="figure",                 # studio cut-out standing on the card's bottom edge (no photo card:
                                             # the grey studio backdrop would sit as a near-invisible box on fog)
        crea=(0, 0, 371, 495),               # whole frame, 3:4 -> 480x640 needs 1.29x (flagged)
        cut=(0, 0, 371, 500),                # region sent to the background remover
        google=("figure", (0, 0, 371, 500), 720),   # cut-out at 1.2x, bottom-centred on a 720 white square
    ),
    "B": dict(
        label="B  kitchen close-up, wider",
        src=P(ROOT, "OIH/Photos/2026-10-brand-shoot/narges-kitchen-closeup.jpg"),   # 2000 x 1333
        provenance="2026-10 brand shoot (supplied 2026-10-08, 2000 px delivery, EXIF stripped)",
        work=1.0, eye=(761, 416),
        square=(261, 83, 1261, 1083),        # 1000 native -> 1200 at 1.2x
        share=(401, 116, 1121, 1016),
        crea=(441, 134, 1081, 987),
        cut=(250, 100, 1350, 1333),
        google=("crop", (381, 163, 1141, 923), 760),
    ),
    "C": dict(
        label="C  kitchen close-up, tight",
        src=P(ROOT, "OIH/Photos/2026-10-brand-shoot/narges-kitchen-closeup.jpg"),   # same frame as B
        provenance="2026-10 brand shoot; same frame as B (narges-avatar-2026.jpg was a 520 px crop of it)",
        work=1.0, eye=(761, 416),
        square=(451, 209, 1071, 829),        # 620 native -> 744 at 1.2x (cannot reach 1200)
        share=(501, 202, 1021, 852),
        crea=(521, 205, 1001, 845),
        cut=(250, 100, 1350, 1333),
        google=("crop", (461, 216, 1061, 816), 720),
    ),
    "D": dict(
        label="D  armchair, full-res",
        src=P(ROOT, "OIH/Print-Marketing/_source/assets/_portrait2026/DSC_7414final-original-8256px.jpg"),
        provenance="2026-10 brand shoot, photographer full-res DSC_7414 (Nikon Z 8, EXIF 2026-10-05), "
                   "the print-kit headshot; Narges's pick 2026-11-25",
        work=0.5, eye=(1638, 627),           # coordinates at half resolution (4128 x 2731)
        square=(738, 27, 2538, 1827),
        share=(988, 9, 2288, 1634),          # looser than the others: her head is larger in frame
        crea=(988, 3, 2288, 1736),           # extra headroom: her hair reaches high in this frame
        cut=(500, 0, 3100, 2731),
        google=("crop", (738, 27, 2538, 1827), 1200),
    ),
}


# ---------- helpers ----------
def load(opt):
    im = Image.open(opt["src"])
    icc = im.info.get("icc_profile")
    im = im.convert("RGB")
    if icc:                                   # normalise to sRGB whatever the camera/export profile
        try:
            src = ImageCms.ImageCmsProfile(io.BytesIO(icc))
            if "srgb" not in ImageCms.getProfileDescription(src).lower():
                im = ImageCms.profileToProfile(im, src, ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")))
        except Exception:
            pass
    if opt["work"] != 1.0:
        im = im.resize((round(im.width * opt["work"]), round(im.height * opt["work"])), Image.LANCZOS)
    return im


def fit(im, size, notes, what):
    """Resize a crop to `size`, sharpening lightly; records the scale used."""
    sx = size[0] / im.width
    notes.append(f"{what}: {im.width}x{im.height} -> {size[0]}x{size[1]} ({sx:.2f}x)")
    out = im.resize(size, Image.LANCZOS, reducing_gap=3.0 if sx < 1 else None)
    if sx > 1.0:
        out = out.filter(ImageFilter.UnsharpMask(radius=1.0, percent=55, threshold=2))
    elif sx < 0.9:
        out = out.filter(ImageFilter.UnsharpMask(radius=0.6, percent=35, threshold=2))
    return out


def clean_size(native, target):
    return min(target, int(native * MAX_UP))


def save_jpg(im, path, limit_kb=400):
    for q, sub in ((Q, 0), (Q, 2), (84, 2), (80, 2)):
        im.convert("RGB").save(path, "JPEG", quality=q, subsampling=sub, optimize=True,
                               progressive=True, icc_profile=SRGB)
        if os.path.getsize(path) <= limit_kb * 1024:
            break
    return path


def birefnet_mask(img):
    """Foreground mask with the BiRefNet-general ONNX model rembg keeps in ~/.u2net, run directly
    with onnxruntime (rembg's new_session() stalls trying to re-download the model offline)."""
    import onnxruntime as ort
    sess = ort.InferenceSession(os.path.expanduser("~/.u2net/birefnet-general.onnx"),
                                providers=["CPUExecutionProvider"])
    x = np.asarray(img.convert("RGB").resize((1024, 1024), Image.LANCZOS)).astype(np.float32) / 255.0
    x = (x - np.array([0.485, 0.456, 0.406])) / np.array([0.229, 0.224, 0.225])
    x = x.transpose(2, 0, 1)[None].astype(np.float32)
    y = sess.run(None, {sess.get_inputs()[0].name: x})[0][0, 0]
    y = 1 / (1 + np.exp(-y))
    y = (y - y.min()) / max(1e-6, y.max() - y.min())
    return Image.fromarray((y * 255).astype(np.uint8)).resize(img.size, Image.LANCZOS)


def cutout(opt, key):
    """RGBA of opt['cut'] region with the background removed (birefnet) and the edges defringed."""
    os.makedirs(CACHE, exist_ok=True)
    region = load(opt).crop(opt["cut"])
    mpath = os.path.join(CACHE, f"mask-{key}.png")
    if os.path.exists(mpath):
        mask = Image.open(mpath).convert("L")
    else:
        mask = birefnet_mask(region)
        mask.save(mpath)
    a = np.asarray(mask).astype(np.float32)
    a[a < 12] = 0                                           # cut the faint halo
    rgb = np.asarray(region).copy()
    from scipy.ndimage import distance_transform_edt
    solid = a >= 250
    _, (iy, ix) = distance_transform_edt(~solid, return_indices=True)
    edge = ~solid
    rgb[edge] = rgb[iy[edge], ix[edge]]                     # edge pixels take the nearest solid colour
    out = Image.fromarray(rgb).convert("RGBA")
    out.putalpha(Image.fromarray(a.astype(np.uint8)))
    return out


def on_bg(rgba, color):
    bg = Image.new("RGB", rgba.size, color)
    bg.paste(rgba, (0, 0), rgba)
    return bg


def rel(box, cut):
    return (box[0] - cut[0], box[1] - cut[1], box[2] - cut[0], box[3] - cut[1])


def font_css():
    return "".join(
        f"@font-face{{font-family:'Inter';src:url('file://{FONTS}/Inter-{w}.ttf') format('truetype');font-weight:{w}}}"
        for w in (400, 500, 600, 700))


def h_svg(fill=INK, h=40):
    w = h * H_VIEW[2] / H_VIEW[3]
    pts = " ".join(f"{x},{y}" for x, y in H_POLY)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{" ".join(map(str, H_VIEW))}" '
            f'width="{w:.1f}" height="{h}"><polygon fill="{fill}" points="{pts}"/></svg>')


def chrome_png(html_text, name, w=1200, h=630, dpr=2):
    os.makedirs(CACHE, exist_ok=True)
    hp, pp = os.path.join(CACHE, name + ".html"), os.path.join(CACHE, name + ".png")
    open(hp, "w", encoding="utf-8").write(html_text)
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
                    "--allow-file-access-from-files", f"--force-device-scale-factor={dpr}",
                    f"--window-size={w},{h}", "--virtual-time-budget=3000",
                    f"--screenshot={pp}", "file://" + hp],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    im = Image.open(pp).convert("RGB")
    if im.size != (w * dpr, h * dpr):
        raise SystemExit(f"Chrome screenshot {name} came back {im.size}, expected {(w*dpr, h*dpr)}")
    return im.resize((w, h), Image.LANCZOS)


PAGE = """<!doctype html><html><head><meta charset="utf-8"><style>{fonts}
*{{margin:0;padding:0;box-sizing:border-box}}
html,body{{width:1200px;height:630px;overflow:hidden;background:{bg};font-family:'Inter',sans-serif;
  color:{ink};-webkit-font-smoothing:antialiased}}
.fa{{font-family:'Vazirmatn','Geeza Pro','SF Arabic','Noto Naskh Arabic',sans-serif;font-weight:500;font-size:1.1em}}
{css}</style></head><body>{body}</body></html>"""


def share_portrait(key, opt, notes, cut):
    os.makedirs(CACHE, exist_ok=True)
    if opt.get("share_mode") == "figure":
        fig = cut.crop(rel(opt["cut"], opt["cut"]))
        h2 = int(fig.height * MAX_UP) * 2                    # 1.2x at 1x, drawn at 2x for Chrome
        w2 = round(fig.width * h2 / fig.height)
        notes.append(f"share figure: {fig.width}x{fig.height} -> {w2//2}x{h2//2} at 1x ({MAX_UP:.2f}x)")
        pp = os.path.join(CACHE, f"share-photo-{key}.png")
        fig.resize((w2, h2), Image.LANCZOS).save(pp)
        photo_html = f'<img class="fig" src="file://{pp}" style="height:{h2//2}px">'
    else:
        im = load(opt).crop(opt["share"])
        photo = fit(im, (800, 1000), notes, "share photo (2x for Chrome)")
        pp = os.path.join(CACHE, f"share-photo-{key}.jpg")
        photo.save(pp, "JPEG", quality=95, subsampling=0)
        photo_html = f'<div class="photo"><img src="file://{pp}"></div>'
    css = """
.photo{position:absolute;left:60px;top:65px;width:400px;height:500px;border-radius:28px;overflow:hidden;
  background:#e8e8ed}
.photo img{width:100%%;height:100%%;object-fit:cover;display:block}
.fig{position:absolute;left:48px;bottom:0;display:block}
.copy{position:absolute;left:520px;top:65px;width:620px;height:500px;display:flex;flex-direction:column}
.brand{display:flex;align-items:center;gap:12px;font-weight:600;font-size:24px;letter-spacing:-0.01em}
.mid{flex:1;display:flex;flex-direction:column;justify-content:center}
h1{font-weight:600;font-size:53px;line-height:1.08;letter-spacing:-0.025em;margin-bottom:22px}
.l{font-weight:500;font-size:26px;line-height:1.45;color:%s;letter-spacing:-0.005em}
.rule{width:56px;height:3px;border-radius:2px;background:%s;margin-bottom:26px}
.site{font-weight:500;font-size:24px;color:%s}
""" % (SLATE, INK, SLATE)
    body = f"""{photo_html}
<div class="copy">
  <div class="brand">{h_svg(INK, 32)}<span>{BRAND}</span></div>
  <div class="mid">
    <div class="rule"></div>
    <h1>{html.escape(NAME)}</h1>
    {"".join(f'<div class="l">{html.escape(t)}</div>' for t in CARD_LINES)}
    <div class="l">{LANGS_EN} · <span class="fa" lang="fa" dir="rtl">{LANGS_FA}</span></div>
  </div>
  <div class="site">{SITE}</div>
</div>"""
    return chrome_png(PAGE.format(fonts=font_css(), bg=FOG, ink=INK, css=css, body=body), f"share-{key}")


def site_share():
    css = """
body{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.mark{margin-bottom:30px}
h1{font-weight:600;font-size:64px;letter-spacing:-0.03em;line-height:1.05;margin-bottom:18px}
p{font-weight:500;font-size:28px;line-height:1.4;color:%s;letter-spacing:-0.01em}
.lines{margin-bottom:34px}
.pill{font-weight:500;font-size:24px;color:%s;border:1px solid %s;border-radius:980px;padding:10px 24px;
  background:#fff}
""" % (SLATE, INK, HAIR)
    lines = "".join(f"<p>{html.escape(t)}</p>" for t in SITE_LINES)
    body = f"""<div class="mark">{h_svg(INK, 104)}</div><h1>{BRAND}</h1><div class="lines">{lines}</div>
<div class="pill">{SITE}</div>"""
    return chrome_png(PAGE.format(fonts=font_css(), bg=FOG, ink=INK, css=css, body=body), "site-share")


def logo_512():
    S = 4096                                    # draw big from the vector path, then downsample
    im = Image.new("L", (S, S), 0)
    vx, vy, vw, vh = H_VIEW
    h = S * 0.80
    sc = h / vh
    ox, oy = (S - vw * sc) / 2, (S - h) / 2
    ImageDraw.Draw(im).polygon([(ox + (x - vx) * sc, oy + (y - vy) * sc) for x, y in H_POLY], fill=255)
    a = im.resize((512, 512), Image.LANCZOS)
    out = Image.new("RGBA", (512, 512), (0x1D, 0x1D, 0x1F, 0))
    out.putalpha(a)
    out.save(os.path.join(HERE, "oih-logo-512.png"), optimize=True)


def build_option(key):
    opt = OPTIONS[key]
    notes = []
    src = load(opt)
    folder = HERE if key == FINAL else ALT
    os.makedirs(folder, exist_ok=True)
    out = lambda n: os.path.join(folder, f"portrait-{key}-{n}")

    # 1 square (natural photo)
    sq = src.crop(opt["square"])
    side = clean_size(sq.width, 1200) if sq.width < 1200 else 1200
    save_jpg(fit(sq, (side, side), notes, "square"), out("square-1200.jpg"))

    cut = cutout(opt, key if key != "C" else "B")          # B and C share one frame -> one mask

    # 2 share card
    save_jpg(share_portrait(key, opt, notes, cut), out("share-1200x630.jpg"))

    # 3 + 4 use the cut-out
    crea = on_bg(cut, FOG).crop(rel(opt["crea"], opt["cut"]))
    save_jpg(fit(crea, (480, 640), notes, "crea"), out("crea-480x640.jpg"))

    mode, box, target = opt["google"]
    if mode == "crop":
        g = on_bg(cut, WHITE).crop(rel(box, opt["cut"]))
        side = max(720, min(target, int(g.width * MAX_UP)))
        gimg = fit(g, (side, side), notes, "google")
    else:                                                   # small source: whole figure on a white square
        fig = cut.crop(rel(box, opt["cut"]))
        sc = MAX_UP
        fw, fh = int(fig.width * sc), int(fig.height * sc)
        notes.append(f"google: figure {fig.width}x{fig.height} -> {fw}x{fh} ({sc:.2f}x) on {target} white")
        fig = fig.resize((fw, fh), Image.LANCZOS)
        gimg = Image.new("RGB", (target, target), WHITE)
        gimg.paste(fig, ((target - fw) // 2, target - fh), fig)
    save_jpg(gimg, out("google-square-white.jpg"))
    return notes


def review_sheet():
    f = lambda w, s: ImageFont.truetype(os.path.join(FONTS, f"Inter-{w}.ttf"), s)
    rows = [FINAL]
    cols = FINAL_NAMES
    widths = [260, 495, 195, 260]
    rh, pad, top = 300, 24, 90
    W = pad + sum(widths) + pad * len(widths)
    H = top + len(rows) * (rh + 44) + 360
    sheet = Image.new("RGB", (W, H), FOG)
    d = ImageDraw.Draw(sheet)
    d.text((pad, 24), "OIH AI-Visibility image set: final", font=f(600, 28), fill=INK)
    d.text((pad, 60), "Final files only (alternates in _alternates/). Label = file, real pixel size, file size.",
           font=f(400, 16), fill=SLATE)
    y = top
    for k in rows:
        d.text((pad, y), f"Narges headshot (option {k}: {OPTIONS[k]['label'].split('  ', 1)[1]})",
               font=f(600, 18), fill=INK)
        x = pad
        for c, w in zip(cols, widths):
            p = os.path.join(HERE, f"narges-{c}")
            im = Image.open(p)
            t = im.copy(); t.thumbnail((w, rh - 60))
            sheet.paste(t, (x, y + 30))
            d.rectangle([x, y + 30, x + t.width - 1, y + 30 + t.height - 1], outline=HAIR)
            d.text((x, y + 36 + t.height), f"narges-{c}", font=f(500, 13), fill=INK)
            d.text((x, y + 54 + t.height), f"{im.width}x{im.height}  {os.path.getsize(p)//1024} KB",
                   font=f(400, 13), fill=SLATE)
            x += w + pad
        y += rh + 44
    d.text((pad, y), "Site-wide", font=f(600, 18), fill=INK)
    x = pad
    for name, w in (("oih-share-1200x630.jpg", 495), ("oih-logo-512.png", 220)):
        p = os.path.join(HERE, name)
        im = Image.open(p).convert("RGBA")
        t = im.copy(); t.thumbnail((w, 240))
        if name.endswith(".png"):                        # show transparency on a checkerboard
            cb = Image.new("RGB", t.size, WHITE); cd = ImageDraw.Draw(cb)
            for cy in range(0, t.height, 16):
                for cx in range(0, t.width, 16):
                    if (cx // 16 + cy // 16) % 2: cd.rectangle([cx, cy, cx + 15, cy + 15], fill="#E8E8ED")
            cb.paste(t, (0, 0), t); t = cb
        sheet.paste(t.convert("RGB"), (x, y + 30))
        d.rectangle([x, y + 30, x + t.width - 1, y + 30 + t.height - 1], outline=HAIR)
        d.text((x, y + 36 + t.height), name, font=f(500, 13), fill=INK)
        d.text((x, y + 54 + t.height), f"{im.width}x{im.height}  {os.path.getsize(p)//1024} KB", font=f(400, 13), fill=SLATE)
        x += w + pad
    sheet.save(os.path.join(HERE, "_review.jpg"), quality=86)


def main(argv):
    keys = [a for a in argv if a in OPTIONS] or [FINAL]
    if not argv:
        logo_512()
        save_jpg(site_share(), os.path.join(HERE, "oih-share-1200x630.jpg"))
    for k in keys:
        print(f"[{k}] {OPTIONS[k]['provenance']}")
        for n in build_option(k):
            print("    " + n)
    if FINAL in keys:                                       # final names chat 4 / Tech should use
        import shutil
        for n in FINAL_NAMES:
            shutil.copyfile(os.path.join(HERE, f"portrait-{FINAL}-{n}"), os.path.join(HERE, f"narges-{n}"))
    review_sheet()
    for fn in sorted(os.listdir(HERE)):
        if fn.endswith((".jpg", ".png")):
            im = Image.open(os.path.join(HERE, fn))
            print(f"{fn:42s} {im.width:>5}x{im.height:<5} {os.path.getsize(os.path.join(HERE, fn))//1024:>4} KB")


if __name__ == "__main__":
    main(sys.argv[1:])
