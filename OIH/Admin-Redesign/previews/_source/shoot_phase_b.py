#!/usr/bin/env python3
"""Phase B (Today) screenshots: like shoot.py, but waits for the admin to settle (Today auto-opens, the K badge
arrives ~2.5 s after load) and accepts a query string. Reports scrollWidth vs width (overflow) and 44 px targets.

Usage: python3 shoot_phase_b.py <page.html> <out-stem> <query> <width> [<width> ...]
  e.g. python3 shoot_phase_b.py ../phase-b-today.html phase-b-today "" 390 1280 360
"""
import asyncio, json, subprocess, sys, tempfile, time, urllib.request, base64, pathlib
import websockets

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PROBE = """JSON.stringify((function(){
  var r = document.getElementById('td-root'); var small = [];
  if (window.innerWidth <= 860 && r) Array.prototype.forEach.call(r.querySelectorAll('button'), function (b) {
    var x = b.getBoundingClientRect(); if (x.width && x.height < 44) small.push((b.textContent || '').trim().slice(0, 30) + ' ' + Math.round(x.height));
  });
  var wide = [];
  if (r) Array.prototype.forEach.call(r.querySelectorAll('*'), function (e) { var x = e.getBoundingClientRect(); if (x.right > window.innerWidth + 0.5) wide.push(e.className || e.tagName); });
  return { h: Math.ceil(document.documentElement.scrollHeight), sw: document.documentElement.scrollWidth, today: !!document.querySelector('.admin-panel.active[data-panel-content="today"]'),
    nrg: (document.body.innerText.indexOf('new NRG Agent documents') !== -1), small: small, wide: wide.slice(0, 5) };
})())"""


async def shoot(ws_url, url, width, out):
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
        await call("Page.navigate", {"url": url})
        await asyncio.sleep(6)
        await call("Runtime.evaluate", {"expression": "document.fonts.ready.then(()=>1)", "awaitPromise": True})
        info = json.loads((await call("Runtime.evaluate", {"expression": PROBE, "returnByValue": True}))["result"]["value"])
        full_h = 844 if "open=" in url else info["h"]  # an open sheet is shot at phone-screen height
        await call("Emulation.setDeviceMetricsOverride", {"width": width, "height": full_h, "deviceScaleFactor": 2, "mobile": mobile})
        await asyncio.sleep(0.8)
        shot = await call("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False})
        out.write_bytes(base64.b64decode(shot["data"]))
        print(f"{out.name}: {width}px, {info['h']}px tall, scrollWidth {info['sw']} ({'OK' if info['sw'] <= width else 'OVERFLOW'}), today={info['today']}, nrgRow={info['nrg']}, <44px buttons={info['small']}, wider than viewport={info['wide']}")


def main():
    page, stem, query = pathlib.Path(sys.argv[1]).resolve(), sys.argv[2], sys.argv[3]
    widths = [int(w) for w in sys.argv[4:]]
    prof = tempfile.mkdtemp(prefix="oih-shoot-b-")
    proc = subprocess.Popen([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--remote-debugging-port=9334",
                             f"--user-data-dir={prof}", "--no-first-run", "about:blank"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                tabs = json.load(urllib.request.urlopen("http://127.0.0.1:9334/json"))
                ws_url = [t for t in tabs if t.get("type") == "page"][0]["webSocketDebuggerUrl"]
                break
            except Exception:
                time.sleep(0.2)
        for w in widths:
            asyncio.run(shoot(ws_url, page.as_uri() + (("?" + query) if query else ""), w, page.parent / f"{stem}-{w}.png"))
    finally:
        proc.terminate()


if __name__ == "__main__":
    main()
