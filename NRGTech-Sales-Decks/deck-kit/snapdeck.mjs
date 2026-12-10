// snapdeck.mjs <deckFolder> <outdir> : serves the folder, screenshots every slide via preview.html, prints overflow + text < 24px
import puppeteer from "puppeteer-core";
import path from "node:path"; import fs from "node:fs"; import http from "node:http";
const [folder, out] = process.argv.slice(2).map(p => path.resolve(p));
const mime = { ".html": "text/html", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg" };
const srv = http.createServer((q, r) => { const f = path.join(folder, decodeURIComponent(q.url.split("?")[0].split("#")[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); r.end(d); }); });
await new Promise(r => srv.listen(0, "127.0.0.1", r)); const port = srv.address().port;
const deck = JSON.parse(fs.readFileSync(path.join(folder, "project/deck.json")));
const b = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--window-size=1920,1080", "--hide-scrollbars"] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
fs.mkdirSync(out, { recursive: true });
let i = 0;
for (const id of deck.order) {
  await p.goto(`http://127.0.0.1:${port}/preview.html#${id}`, { waitUntil: "networkidle0" }); await p.reload({ waitUntil: "networkidle0" });
  await new Promise(r => setTimeout(r, 500));
  const info = await p.evaluate(() => { const over = window.__over(); const small = []; document.querySelectorAll("section *").forEach(e => { const cs = getComputedStyle(e); if (e.children.length === 0 && e.textContent.trim() && parseFloat(cs.fontSize) < 24 && cs.display !== "none") small.push(e.tagName + "." + e.className + " " + cs.fontSize); }); return { over, small }; });
  await p.screenshot({ path: path.join(out, String(++i).padStart(2, "0") + "-" + id + ".jpg"), type: "jpeg", quality: 80 });
  console.log(id, "over:", info.over.length ? info.over.slice(0, 6).join(" | ") : "none", "small:", info.small.length ? info.small.slice(0, 4).join(" | ") : "none");
}
await b.close(); srv.close();
