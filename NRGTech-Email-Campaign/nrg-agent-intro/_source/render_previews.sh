#!/bin/zsh
# Renders preview-desktop.png (700px wide, email at 600) and preview-mobile.png (375px @2x via a 375px iframe so the mobile media
# queries fire), plus _preview/images-off-375.png for the images-off check. Run build_email.py first.
cd "$(dirname "$0")/.." || exit 1
CH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
mkdir -p _preview/assets
[ -f _preview/assets/logo.png ] || curl -s -o _preview/assets/logo.png https://nrgtech.ca/logo.png
[ -f _preview/assets/mesh-icon.png ] || curl -s -o _preview/assets/mesh-icon.png https://nrgtech.ca/mesh-icon.png
for f in preview preview_noimg; do
cat > _preview/${f}_frame.html <<HTML
<!doctype html><body style="margin:0;background:#f6f7f9"><iframe src="$f.html" width="375" height="9000" style="border:0;display:block"></iframe></body>
HTML
done
"$CH" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=700,5000 --screenshot=_preview/desktop.png "file://$PWD/_preview/preview.html" >/dev/null 2>&1
"$CH" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --window-size=520,9500 --screenshot=_preview/mobile.png "file://$PWD/_preview/preview_frame.html" >/dev/null 2>&1
"$CH" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=520,9500 --screenshot=_preview/noimg.png "file://$PWD/_preview/preview_noimg_frame.html" >/dev/null 2>&1
python3 - <<'PY'
from PIL import Image
import numpy as np
for name,w,pad,out in (("desktop",700,30,"preview-desktop.png"),("mobile",750,60,"preview-mobile.png"),("noimg",375,30,"_preview/images-off-375.png")):
    im=Image.open(f"_preview/{name}.png").convert("RGB").crop((0,0,w,Image.open(f"_preview/{name}.png").height)); a=np.array(im).astype(int)
    bg=np.array([246,247,249]); white=np.array([255,255,255])
    content=((np.abs(a-bg).sum(axis=2)>12)&(np.abs(a-white).sum(axis=2)>12)).any(axis=1)   # ignore page-bg rows and the white canvas below the page
    end=min(im.height,int(np.where(content)[0].max())+pad)
    im.crop((0,0,w,end)).save(out,optimize=True); print(out,w,end)
PY

rm -f _preview/desktop.png _preview/mobile.png _preview/noimg.png
