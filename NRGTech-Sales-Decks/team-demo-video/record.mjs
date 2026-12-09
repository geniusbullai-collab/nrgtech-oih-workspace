// Records index.html frame by frame with the Chrome already on this Mac (puppeteer-core, no download),
// then asks ffmpeg (the imageio-ffmpeg binary) to encode an MP4. Deterministic: every frame is
// window.__seek(ms), so the result does not depend on how fast the machine renders.
//
//   node record.mjs [--fps 30] [--out NRG-Agent-Team-Demo.mp4] [--from 0] [--to <seconds>] [--scale 1]
//
// --resume keeps frames already in _frames/ and renders only the missing ones.
// Needs: `npm i puppeteer-core` once in the folder named by NODE_PATH or beside this file (see build_video.sh).
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith("--") ? a.concat([[x.slice(2), arr[i + 1]]]) : a), []));
const fps = parseInt(args.fps || "30", 10);
const out = path.resolve(here, args.out || "NRG-Agent-Team-Demo.mp4");
const scale = parseFloat(args.scale || "1");
const framesDir = path.join(here, "_frames");
const requireFrom = createRequire(path.join(process.env.PUPPETEER_DIR || here, "/"));
const puppeteer = requireFrom("puppeteer-core");

const chrome = ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium"].find((p) => fs.existsSync(p));
if (!chrome) { console.error("No Chrome found in /Applications."); process.exit(1); }
const ffmpeg = (() => {
  const r = spawnSync("python3", ["-c", "import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())"], { encoding: "utf8" });
  const p = (r.stdout || "").trim();
  if (p && fs.existsSync(p)) return p;
  const w = spawnSync("which", ["ffmpeg"], { encoding: "utf8" }).stdout.trim();
  return w || null;
})();
if (!ffmpeg) { console.error("No ffmpeg: pip3 install imageio-ffmpeg, or brew install ffmpeg."); process.exit(1); }

const resume = "resume" in args;
if (!resume) fs.rmSync(framesDir, { recursive: true, force: true });
fs.mkdirSync(framesDir, { recursive: true });

const url = "file://" + path.join(here, "index.html") + "?frame=0";
let browser = null, page = null;
async function open() {
  if (browser) { try { await browser.close(); } catch (e) {} }
  browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox", "--hide-scrollbars", "--font-render-hinting=none", "--disable-gpu", "--js-flags=--max-old-space-size=2048"] });
  page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: scale });
  await page.goto(url, { waitUntil: "networkidle0", timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
}
await open();
const total = await page.evaluate(() => window.__total);
const from = Math.max(0, parseFloat(args.from || "0") * 1000);
const to = args.to ? Math.min(total, parseFloat(args.to) * 1000) : total;
const n = Math.ceil((to - from) / 1000 * fps);
console.log(`Total ${(total / 1000).toFixed(1)} s · recording ${(from / 1000).toFixed(1)}–${(to / 1000).toFixed(1)} s · ${n} frames at ${fps} fps${resume ? " · resuming" : ""}`);
const t0 = Date.now();
let sinceReload = 0, failures = 0;
for (let i = 0; i < n; i++) {
  const file = path.join(framesDir, `f${String(i).padStart(6, "0")}.jpg`);
  if (resume && fs.existsSync(file) && fs.statSync(file).size > 0) continue;
  const ms = from + i * 1000 / fps;
  if (sinceReload >= 600) { await open(); sinceReload = 0; }
  try {
    await page.evaluate((m) => window.__seek(m), ms);
    await page.screenshot({ path: file, type: "jpeg", quality: 92 });
    sinceReload++;
  } catch (e) {
    failures++;
    console.log(`  frame ${i}: ${String(e).split("\n")[0]} · relaunching Chrome (${failures})`);
    if (failures > 20) { console.error("Too many failures"); process.exit(1); }
    await open(); i--; continue;
  }
  if (i % 150 === 0) console.log(`  frame ${i}/${n} · ${(ms / 1000).toFixed(1)} s · ${((Date.now() - t0) / 1000).toFixed(0)} s elapsed`);
}
await browser.close();

console.log("Encoding " + out);
const enc = spawnSync(ffmpeg, ["-y", "-framerate", String(fps), "-i", path.join(framesDir, "f%06d.jpg"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "19", "-preset", "slow", "-movflags", "+faststart", out], { stdio: "inherit" });
if (enc.status !== 0) { console.error("ffmpeg failed"); process.exit(1); }
fs.rmSync(framesDir, { recursive: true, force: true });
const mb = (fs.statSync(out).size / 1048576).toFixed(1);
console.log(`Done: ${out} (${mb} MB, ${(n / fps).toFixed(1)} s)`);
