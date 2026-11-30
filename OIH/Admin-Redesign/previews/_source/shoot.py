#!/usr/bin/env python3
"""Full-page screenshots of the OIH admin redesign previews with headless Chrome (CDP, no extra installs).

Usage:
  python3 shoot.py                      # every default shot below
  python3 shoot.py today-v2.html 390 375 # one page at given widths -> today-v2-390.png ...
  (a page path may be absolute; PNGs land next to the page)

Each shot: viewport width W (CSS px), device scale 2, full page height, plus an overflow report
(document scrollWidth vs W) so "no horizontal scroll" is measured, not assumed.
Needs: Google Chrome, Python `websockets`.
"""
import asyncio, json, os, subprocess, sys, tempfile, time, urllib.request, base64, pathlib

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
HERE = pathlib.Path(__file__).resolve().parent.parent  # previews/
DEFAULT = [("today-v2.html", w) for w in (390, 375, 360, 1280)] + [("comp-link-styles.html", w) for w in (1280, 390)]

import websockets


async def shoot(ws_url, page, width, out):
    async with websockets.connect(ws_url, max_size=2**28) as ws:
        n = 0

        async def call(method, params=None):
            nonlocal n
            n += 1
            my = n
            await ws.send(json.dumps({"id": my, "method": method, "params": params or {}}))
            while True:
                msg = json.loads(await ws.recv())
                if msg.get("id") == my:
                    if "error" in msg:
                        raise RuntimeError(msg["error"])
                    return msg.get("result", {})

        mobile = width < 768
        await call("Page.enable")
        await call("Emulation.setDeviceMetricsOverride", {"width": width, "height": 900, "deviceScaleFactor": 2, "mobile": mobile})
        await call("Page.navigate", {"url": pathlib.Path(page).as_uri()})
        await asyncio.sleep(2.5)  # web fonts
        await call("Runtime.evaluate", {"expression": "document.fonts.ready.then(()=>1)", "awaitPromise": True})
        r = await call("Runtime.evaluate", {"expression": "JSON.stringify({h:Math.ceil(document.documentElement.scrollHeight),sw:document.documentElement.scrollWidth,font:document.fonts.check('600 16px Inter')})", "returnByValue": True})
        info = json.loads(r["result"]["value"])
        await call("Emulation.setDeviceMetricsOverride", {"width": width, "height": info["h"], "deviceScaleFactor": 2, "mobile": mobile})
        await asyncio.sleep(0.6)
        shot = await call("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False})
        out.write_bytes(base64.b64decode(shot["data"]))
        print(f"{out.name}: {width}px wide, {info['h']}px tall, scrollWidth {info['sw']} ({'OK' if info['sw'] <= width else 'OVERFLOW'}), Inter loaded {info['font']}")


def main():
    shots = DEFAULT if len(sys.argv) < 3 else [(sys.argv[1], int(w)) for w in sys.argv[2:]]
    prof = tempfile.mkdtemp(prefix="oih-shoot-")
    proc = subprocess.Popen([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--remote-debugging-port=9333",
                             f"--user-data-dir={prof}", "--no-first-run", "about:blank"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                tabs = json.load(urllib.request.urlopen("http://127.0.0.1:9333/json"))
                ws_url = [t for t in tabs if t.get("type") == "page"][0]["webSocketDebuggerUrl"]
                break
            except Exception:
                time.sleep(0.2)
        for page, w in shots:
            pg = pathlib.Path(page)
            pg = pg if pg.is_absolute() else HERE / pg
            out = pg.parent / f"{pg.stem}-{w}.png"
            asyncio.run(shoot(ws_url, pg, w, out))
    finally:
        proc.terminate()


if __name__ == "__main__":
    main()
