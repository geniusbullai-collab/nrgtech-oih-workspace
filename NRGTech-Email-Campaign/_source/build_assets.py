#!/usr/bin/env python3
"""Builds the two hosted email images: hero banner (decorative) and founder headshot."""
import os, subprocess
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(os.path.dirname(HERE),"images"); os.makedirs(OUT,exist_ok=True)
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TEAL,INDIGO="#4fa7b8","#7c8ce0"
# --- headshot: square crop around the face, 240px
im=Image.open(os.path.join(HERE,"assets/narges-original.jpg")).convert("RGB")
im.crop((170,15,690,535)).resize((240,240),Image.LANCZOS).save(os.path.join(OUT,"narges-240.jpg"),quality=88,optimize=True)
# --- hero banner 1200x360 (shown at 600x180). Bottom edge fades to the email card colour #0a0a0c.
nodes=[(120,70),(300,150),(210,260),(470,80),(560,200),(700,110),(850,230),(960,90),(1090,180),(1010,300),(740,300)]
lines=[(0,1),(1,2),(0,2),(1,3),(3,4),(4,1),(3,5),(5,6),(6,4),(5,7),(7,8),(8,9),(9,6),(6,10),(10,4),(7,9)]
svg=['<svg width="1200" height="360" viewBox="0 0 1200 360" xmlns="http://www.w3.org/2000/svg" style="position:absolute;left:0;top:0">']
for a,b in lines:
    (x1,y1),(x2,y2)=nodes[a],nodes[b]
    svg.append(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{TEAL if (a+b)%2==0 else INDIGO}" stroke-opacity=".34" stroke-width="2"/>')
for i,(x,y) in enumerate(nodes):
    c=TEAL if i%2==0 else INDIGO
    svg.append(f'<circle cx="{x}" cy="{y}" r="16" fill="{c}" fill-opacity=".13"/><circle cx="{x}" cy="{y}" r="6" fill="{c}"/>')
svg.append('</svg>')
icon=(f'<svg viewBox="11 9 44.5 48" style="position:absolute;left:520px;top:62px;height:236px;width:auto" xmlns="http://www.w3.org/2000/svg">'
      f'<line x1="18" y1="16" x2="48" y2="22" stroke="{INDIGO}" stroke-width="2.5" stroke-linecap="round"/>'
      f'<line x1="48" y1="22" x2="28" y2="50" stroke="{TEAL}" stroke-width="2.5" stroke-linecap="round"/>'
      f'<line x1="28" y1="50" x2="18" y2="16" stroke="{TEAL}" stroke-width="2.5" stroke-linecap="round"/>'
      f'<circle cx="18" cy="16" r="6" fill="{TEAL}"/><circle cx="48" cy="22" r="6.5" fill="{INDIGO}"/><circle cx="28" cy="50" r="6" fill="{TEAL}"/></svg>')
html=f'''<!doctype html><html><head><meta charset="utf-8"><style>*{{margin:0}}html,body{{width:1200px;height:360px;overflow:hidden;background:#0a0a0c}}
.h{{position:relative;width:1200px;height:360px;background:
 radial-gradient(ellipse 520px 300px at 50% 46%,rgba(79,167,184,.30),rgba(10,10,12,0) 70%),
 radial-gradient(ellipse 420px 260px at 88% 30%,rgba(124,140,224,.20),rgba(10,10,12,0) 70%),
 radial-gradient(ellipse 420px 260px at 8% 70%,rgba(79,167,184,.14),rgba(10,10,12,0) 70%),#0a0a0c}}
.d{{position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.07) 1.4px,transparent 1.7px);background-size:30px 30px}}
.r{{position:absolute;left:480px;top:20px;width:320px;height:320px;border-radius:50%;border:2px solid rgba(255,255,255,.10)}}
.r2{{left:512px;top:52px;width:256px;height:256px;border-color:rgba(79,167,184,.30)}}
.f{{position:absolute;left:0;right:0;bottom:0;height:70px;background:linear-gradient(180deg,rgba(10,10,12,0),#0a0a0c)}}
.g{{position:absolute;left:0;right:0;top:0;height:60px;background:linear-gradient(0deg,rgba(10,10,12,0),#0a0a0c)}}
</style></head><body><div class="h"><div class="d"></div>{"".join(svg)}<div class="r"></div><div class="r r2"></div>{icon}<div class="f"></div><div class="g"></div></div></body></html>'''
tmp=os.path.join(HERE,"_hero.html"); open(tmp,"w").write(html)
png=os.path.join(HERE,"_hero.png")
subprocess.run([CHROME,"--headless","--disable-gpu","--hide-scrollbars","--force-device-scale-factor=1","--window-size=1200,560",f"--screenshot={png}",f"file://{tmp}"],check=True,capture_output=True)
Image.open(png).convert("RGB").crop((0,0,1200,360)).save(os.path.join(OUT,"hero-1200x360.jpg"),quality=90,optimize=True,subsampling=0)
os.remove(tmp); os.remove(png)
for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(os.path.join(OUT,f))//1024,"KB")
