#!/bin/zsh
# Renders preview-desktop.png (700px) and preview-mobile.png (375px @2x, via a 375px iframe so the mobile media queries fire).
cd "$(dirname "$0")/.." || exit 1
CH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
cat > _preview/mobile_frame.html <<HTML
<!doctype html><body style="margin:0;background:#000"><iframe src="preview.html" width="375" height="9000" style="border:0;display:block"></iframe></body>
HTML
"$CH" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=700,5000 --screenshot=_preview/desktop.png "file://$PWD/_preview/preview.html" >/dev/null 2>&1
"$CH" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --window-size=520,9500 --screenshot=_preview/mobile.png "file://$PWD/_preview/mobile_frame.html" >/dev/null 2>&1
python3 - <<'PY'
from PIL import Image
import numpy as np
for name,w,pad,out in (("desktop",700,30,"preview-desktop.png"),("mobile",750,60,"preview-mobile.png")):
    im=Image.open(f"_preview/{name}.png").convert("RGB").crop((0,0,w,10**5)); a=np.array(im)
    end=int(np.where(a.max(axis=(1,2))>40)[0].max())+pad
    im.crop((0,0,w,end)).save(out,optimize=True); print(out,w,end)
PY
