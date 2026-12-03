#!/bin/zsh
# Renders preview-desktop.png (700px), preview-mobile.png (375px @2x via an iframe so the mobile media queries fire),
# preview-persian-ps.png (the -fa variant, cropped to the sign-off + Persian block) and _preview/desktop-noimg.png (images off).
# Usage: python3 _source/build_email.py && zsh _source/render_previews.sh
cd "$(dirname "$0")/.." || exit 1
CH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
cat > _preview/mobile_frame.html <<HTML
<!doctype html><body style="margin:0;background:#000"><iframe src="preview.html" width="375" height="9000" style="border:0;display:block"></iframe></body>
HTML
"$CH" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=700,5000 --screenshot=_preview/desktop.png "file://$PWD/_preview/preview.html" >/dev/null 2>&1
"$CH" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --window-size=520,9500 --screenshot=_preview/mobile.png "file://$PWD/_preview/mobile_frame.html" >/dev/null 2>&1
"$CH" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=700,5000 --screenshot=_preview/desktop-fa.png "file://$PWD/_preview/preview-fa.html" >/dev/null 2>&1
"$CH" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --blink-settings=imagesEnabled=false --window-size=700,5000 --screenshot=_preview/desktop-noimg.png "file://$PWD/_preview/preview.html" >/dev/null 2>&1
python3 - <<'PY'
from PIL import Image
import numpy as np
def trim(name, w, pad, maxh=10**5):
    im = Image.open(f"_preview/{name}.png").convert("RGB"); im = im.crop((0, 0, w, min(im.size[1], maxh))); a = np.array(im)
    bg = a[2, 2].astype(int)                                 # page background (fog or black)
    rows = np.where(np.abs(a.astype(int) - bg).sum(axis=2).max(axis=1) > 30)[0]
    return im.crop((0, 0, w, int(rows.max()) + pad))
trim("desktop", 700, 30).save("preview-desktop.png", optimize=True)
trim("mobile", 750, 60, 18000).save("preview-mobile.png", optimize=True)
trim("desktop-noimg", 700, 30).save("_preview/desktop-noimg.png", optimize=True)
fa = trim("desktop-fa", 700, 30); h = fa.size[1]
fa.crop((0, max(0, h - 1050), 700, h)).save("preview-persian-ps.png", optimize=True)
for f in ("preview-desktop.png", "preview-mobile.png", "preview-persian-ps.png"): print(f, Image.open(f).size)
PY
