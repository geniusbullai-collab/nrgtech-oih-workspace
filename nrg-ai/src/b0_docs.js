/* ---------- Documents (2026-11-10): PDF, Word, PowerPoint and HTML made inside the Worker ----------
   A document is a small JSON "spec" ({title, subtitle, sections:[{heading, blocks:[...]}]}) written by Sonnet from the agent's brief
   (create_document) or assembled from the tenant's MLS® feed (cma_report), rendered by one of four writers below in the tenant's
   brand (colours, logo, fonts by name), stored in the FILES bucket under docs/<tenant>/<user>/<id>.<ext> with a row in ag_documents,
   shown as a card with Open/Download, and attachable to email drafts (attach_document_ids). No library: the PDF writer uses the
   standard Helvetica fonts with the AFM widths below (WinAnsi text), decodes PNG logos itself (DecompressionStream) and embeds JPEG
   photos as-is; Word and PowerPoint files are OpenXML parts in a store/deflate zip written here. */
const AG_PDF_W = {"R":[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],"B":[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556],"I":[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500]}; /* Helvetica / Bold / Oblique advance widths for WinAnsi 32..255, from the AFM via reportlab */
const AG_DOC_FORMATS = { pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", html: "text/html; charset=UTF-8" };
const AG_DOC_KINDS = ["report", "letter", "guide", "presentation", "checklist", "proposal", "newsletter", "listing", "cma", "deal", "other"]; /* deal = deal sheet from prefill_form (b0_deals.js) */
const AG_DOC_MODEL = "claude-sonnet-5-5";
const AG_DOC_PER_DAY = 25;
const AG_DOC_IMAGE_MAX = 450 * 1024;
const AG_DOC_IMAGES_MAX = 6;

/* ---------- bytes: CRC32, zip, deflate, PNG decode, JPEG size ---------- */
let agCrcTable = null;
function agCrc32(bytes) {
  if (!agCrcTable) { agCrcTable = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; agCrcTable[n] = c; } }
  let crc = -1; for (let i = 0; i < bytes.length; i++) crc = agCrcTable[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
  return (crc ^ -1) >>> 0;
}
async function agStreamBytes(bytes, Cls, format) {
  const s = new Cls(format), w = s.writable.getWriter(), r = s.readable.getReader(), chunks = [];
  let writeErr = null; const writing = w.write(bytes).then(function() { return w.close(); }).catch(function(e) { writeErr = e; }); /* caught here so a bad stream rejects the read below instead of becoming an unhandled rejection */
  for (;;) { const x = await r.read(); if (x.done) break; chunks.push(x.value); }
  await writing; if (writeErr) throw writeErr;
  return agConcat(chunks);
}
async function agZip(entries) {
  const enc = new TextEncoder(), parts = [], central = []; let offset = 0;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i], name = enc.encode(e.name), raw = typeof e.data === "string" ? enc.encode(e.data) : e.data;
    const crc = agCrc32(raw); let comp = raw, method = 0;
    if (raw.length > 64) { try { const c = await agStreamBytes(raw, CompressionStream, "deflate-raw"); if (c.length < raw.length) { comp = c; method = 8; } } catch (err) { /* store */ } }
    const local = new Uint8Array(30 + name.length), dv = new DataView(local.buffer);
    dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true); dv.setUint16(8, method, true); dv.setUint16(10, 0, true); dv.setUint16(12, 0x21, true); dv.setUint32(14, crc, true); dv.setUint32(18, comp.length, true); dv.setUint32(22, raw.length, true); dv.setUint16(26, name.length, true); dv.setUint16(28, 0, true); local.set(name, 30);
    parts.push(local, comp);
    const cd = new Uint8Array(46 + name.length), cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, method, true); cv.setUint16(12, 0, true); cv.setUint16(14, 0x21, true); cv.setUint32(16, crc, true); cv.setUint32(20, comp.length, true); cv.setUint32(24, raw.length, true); cv.setUint16(28, name.length, true); cv.setUint16(30, 0, true); cv.setUint16(32, 0, true); cv.setUint16(34, 0, true); cv.setUint16(36, 0, true); cv.setUint32(38, 0, true); cv.setUint32(42, offset, true); cd.set(name, 46);
    central.push(cd); offset += local.length + comp.length;
  }
  let cdSize = 0; central.forEach(function(c) { cdSize += c.length; });
  const end = new Uint8Array(22), ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(4, 0, true); ev.setUint16(6, 0, true); ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true); ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true); ev.setUint16(20, 0, true);
  return agConcat(parts.concat(central, [end]));
}
/* 8-bit, non-interlaced PNG → RGB bytes + optional alpha (what a PDF image XObject needs). null when it isn't one we handle. */
async function agPngDecode(bytes) {
  if (bytes.length < 33 || bytes[0] !== 0x89 || bytes[1] !== 0x50) return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = 8, w = 0, h = 0, depth = 0, ctype = 0, interlace = 0, plte = null, trns = null; const idat = [];
  while (p + 8 <= bytes.length) {
    const len = dv.getUint32(p), type = String.fromCharCode(bytes[p + 4], bytes[p + 5], bytes[p + 6], bytes[p + 7]), data = bytes.subarray(p + 8, p + 8 + len);
    if (type === "IHDR") { w = dv.getUint32(p + 8); h = dv.getUint32(p + 12); depth = bytes[p + 16]; ctype = bytes[p + 17]; interlace = bytes[p + 20]; }
    else if (type === "IDAT") idat.push(data); else if (type === "PLTE") plte = data; else if (type === "tRNS") trns = data; else if (type === "IEND") break;
    p += 12 + len;
  }
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ctype];
  if (depth !== 8 || interlace || !ch || !w || !h || w * h > 3000000 || (ctype === 3 && !plte)) return null;
  const raw = await agStreamBytes(agConcat(idat), DecompressionStream, "deflate");
  const stride = w * ch, out = new Uint8Array(h * stride); let prev = new Uint8Array(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), cur = out.subarray(y * stride, (y + 1) * stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= ch ? cur[i - ch] : 0, b = prev[i], c = i >= ch ? prev[i - ch] : 0; let x = line[i];
      if (f === 1) x += a; else if (f === 2) x += b; else if (f === 3) x += (a + b) >> 1; else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); x += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c); }
      cur[i] = x & 255;
    }
    prev = cur;
  }
  const rgb = new Uint8Array(w * h * 3), alpha = (ctype === 6 || ctype === 4 || (ctype === 3 && trns)) ? new Uint8Array(w * h) : null;
  for (let i = 0; i < w * h; i++) {
    if (ctype === 6) { rgb[i * 3] = out[i * 4]; rgb[i * 3 + 1] = out[i * 4 + 1]; rgb[i * 3 + 2] = out[i * 4 + 2]; alpha[i] = out[i * 4 + 3]; }
    else if (ctype === 2) { rgb[i * 3] = out[i * 3]; rgb[i * 3 + 1] = out[i * 3 + 1]; rgb[i * 3 + 2] = out[i * 3 + 2]; }
    else if (ctype === 0) { rgb[i * 3] = rgb[i * 3 + 1] = rgb[i * 3 + 2] = out[i]; }
    else if (ctype === 4) { rgb[i * 3] = rgb[i * 3 + 1] = rgb[i * 3 + 2] = out[i * 2]; alpha[i] = out[i * 2 + 1]; }
    else { const ix = out[i]; rgb[i * 3] = plte[ix * 3]; rgb[i * 3 + 1] = plte[ix * 3 + 1]; rgb[i * 3 + 2] = plte[ix * 3 + 2]; if (alpha) alpha[i] = trns && ix < trns.length ? trns[ix] : 255; }
  }
  return { w: w, h: h, rgb: rgb, alpha: alpha };
}
function agPngSize(bytes) { if (bytes.length < 24 || bytes[0] !== 0x89) return null; const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); return { w: dv.getUint32(16), h: dv.getUint32(20) }; }
function agJpegSize(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) return null;
  let p = 2;
  while (p + 9 < bytes.length) {
    if (bytes[p] !== 0xFF) { p++; continue; }
    const m = bytes[p + 1];
    if (m === 0xD8 || (m >= 0xD0 && m <= 0xD7) || m === 0x01 || m === 0xFF) { p += 2; continue; }
    const len = (bytes[p + 2] << 8) | bytes[p + 3];
    if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) return { h: (bytes[p + 5] << 8) | bytes[p + 6], w: (bytes[p + 7] << 8) | bytes[p + 8] };
    p += 2 + len;
  }
  return null;
}
/* One picture for a document: {type png|jpeg, bytes, w, h} or null. Public URLs only, small, short timeout. */
async function agDocImage(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(7000), headers: { "User-Agent": "Mozilla/5.0 NRGAgent-docs" } });
    if (!r.ok) return null;
    const buf = new Uint8Array(await r.arrayBuffer());
    if (!buf.length || buf.length > AG_DOC_IMAGE_MAX) return null;
    const j = agJpegSize(buf); if (j) return { type: "jpeg", bytes: buf, w: j.w, h: j.h };
    const pn = agPngSize(buf); if (pn) return { type: "png", bytes: buf, w: pn.w, h: pn.h };
    return null;
  } catch (e) { return null; }
}

/* ---------- the spec ---------- */
function agDocSpecClean(j, fallbackTitle) {
  if (!j || typeof j !== "object") return null;
  const blocks = function(arr) {
    return (Array.isArray(arr) ? arr : []).map(function(b) {
      if (!b || typeof b !== "object") return null;
      const t = String(b.type || "p");
      if (t === "p" || t === "h" || t === "quote" || t === "note") return b.text ? { type: t, text: agClip(b.text, 3000) } : null;
      if (t === "bullets" || t === "numbers") { const items = (Array.isArray(b.items) ? b.items : []).map(function(x) { return agClip(x, 500); }).filter(Boolean).slice(0, 30); return items.length ? { type: t, items: items } : null; }
      if (t === "table") { const cols = (Array.isArray(b.columns) ? b.columns : []).map(function(x) { return agClip(x, 60); }).slice(0, 8); const rows = (Array.isArray(b.rows) ? b.rows : []).map(function(r) { return (Array.isArray(r) ? r : [r]).map(function(x) { return agClip(x, 200); }).slice(0, cols.length || 8); }).slice(0, 60); return cols.length && rows.length ? { type: "table", columns: cols, rows: rows, align: Array.isArray(b.align) ? b.align : null } : null; }
      if (t === "kpis") { const items = (Array.isArray(b.items) ? b.items : []).map(function(x) { return x && x.label ? { label: agClip(x.label, 60), value: agClip(x.value, 40) } : null; }).filter(Boolean).slice(0, 8); return items.length ? { type: "kpis", items: items } : null; }
      if (t === "bar") { const rows = (Array.isArray(b.rows) ? b.rows : []).map(function(x) { return x && x.label ? { label: agClip(x.label, 60), value: Number(x.value) || 0, text: agClip(x.text, 30) } : null; }).filter(Boolean).slice(0, 20); return rows.length ? { type: "bar", title: agClip(b.title, 120), rows: rows, money: b.money !== false } : null; }
      if (t === "image") return b.url && /^https?:\/\//.test(b.url) ? { type: "image", url: agClip(b.url, 500), caption: agClip(b.caption, 200) } : null;
      if (t === "pagebreak") return { type: "pagebreak" };
      return b.text ? { type: "p", text: agClip(b.text, 3000) } : null;
    }).filter(Boolean);
  };
  const sections = (Array.isArray(j.sections) ? j.sections : []).map(function(s) { return s && typeof s === "object" ? { heading: agClip(s.heading, 160), blocks: blocks(s.blocks) } : null; }).filter(function(s) { return s && (s.heading || s.blocks.length); }).slice(0, 40);
  if (!sections.length) return null;
  return { title: agClip(j.title, 160) || fallbackTitle || "Document", subtitle: agClip(j.subtitle, 240), client: agClip(j.client, 120), date: agClip(j.date, 40), cover: j.cover !== false, sections: sections };
}
function agDocFacts(user, brand) {
  return { agent: user.name || user.email, brokerage: user.brokerage || "", email: user.email, brand: brand.name, tagline: brand.tagline || "", date: new Date().toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: AG_TZ }) };
}
function agDocFmtMoney(n) { const x = Number(n); return isFinite(x) ? "$" + Math.round(x).toLocaleString("en-CA") : ""; }
function agDocColors(brand) { const d = AG_BRAND_DEFAULT_COLORS, c = {}; Object.keys(d).forEach(function(k) { c[k] = (brand.colors && brand.colors[k]) || d[k]; }); if (c.primary === "#ffffff") c.primary = d.primary; return c; }
function agHexRgb(hex) { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || ""); return m ? [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255] : [0, 0, 0]; }

/* ---------- PDF writer ---------- */
const AG_PDF_UNI = { 8364: 128, 8218: 130, 402: 131, 8222: 132, 8230: 133, 8224: 134, 8225: 135, 710: 136, 8240: 137, 352: 138, 8249: 139, 338: 140, 381: 142, 8216: 145, 8217: 146, 8220: 147, 8221: 148, 8226: 149, 8211: 150, 8212: 151, 732: 152, 8482: 153, 353: 154, 8250: 155, 339: 156, 382: 158, 376: 159, 160: 32 };
function agPdfEnc(text) {
  let out = "";
  const s = String(text == null ? "" : text).replace(/\r?\n/g, " ");
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i); let b;
    if (c < 128) b = c; else if (c >= 160 && c < 256) b = c; else if (AG_PDF_UNI[c] != null) b = AG_PDF_UNI[c]; else b = 63;
    if (b === 40 || b === 41 || b === 92) out += "\\" + String.fromCharCode(b);
    else if (b < 32 || b > 126) out += "\\" + ("00" + b.toString(8)).slice(-3);
    else out += String.fromCharCode(b);
  }
  return out;
}
function agPdfWidth(text, font, size) {
  const tbl = AG_PDF_W[font] || AG_PDF_W.R; let w = 0;
  const s = String(text == null ? "" : text);
  for (let i = 0; i < s.length; i++) { let c = s.charCodeAt(i); if (c >= 128 && c < 160) c = 63; if (AG_PDF_UNI[c] != null) c = AG_PDF_UNI[c]; const x = c >= 32 && c < 256 ? tbl[c - 32] : 556; w += x || 556; }
  return w * size / 1000;
}
function agPdfWrap(text, font, size, maxW) {
  const words = String(text == null ? "" : text).split(/\s+/).filter(Boolean), lines = []; let cur = "";
  words.forEach(function(wd) {
    const t = cur ? cur + " " + wd : wd;
    if (agPdfWidth(t, font, size) <= maxW || !cur) cur = t; else { lines.push(cur); cur = wd; }
    while (agPdfWidth(cur, font, size) > maxW && cur.length > 1) { let k = cur.length - 1; while (k > 1 && agPdfWidth(cur.slice(0, k), font, size) > maxW) k--; lines.push(cur.slice(0, k)); cur = cur.slice(k); }
  });
  if (cur) lines.push(cur);
  return lines.length ? lines : [""];
}
function agPdfNum(n) { return (Math.round(n * 100) / 100).toString(); }
/* Table cells may hold a second line after "\n" (the MLS® number under an address, 2026-11-29); each line wraps on its own. */
function agPdfCellLines(text, font, size, maxW) { let out = []; String(text == null ? "" : text).split("\n").forEach(function(part) { out = out.concat(agPdfWrap(part, font, size, maxW)); }); return out; }
function agPdfCellWidth(text, font, size) { let w = 0; String(text == null ? "" : text).split("\n").forEach(function(part) { w = Math.max(w, agPdfWidth(part, font, size)); }); return w; }
/* Table links: block.links[row] = [column, url] or null; only plain https/http URLs become link annotations. */
function agDocLinkOk(u) { return typeof u === "string" && u.length <= 500 && /^https?:\/\/[!-~]+$/.test(u) && !/[()\\<>"]/.test(u); }
/* Renders a spec to PDF bytes. images: { url: {type, bytes, w, h} }; logo: decoded PNG ({w,h,rgb,alpha}) or JPEG ({type:"jpeg",bytes,w,h}). */
async function agDocPdf(spec, brand, facts, images, logo) {
  const W = 612, H = 792, M = 54, CW = W - 2 * M, FOOT = 40, col = agDocColors(brand);
  const pri = agHexRgb(col.primary), ink = agHexRgb(col.ink), muted = agHexRgb(col.muted), acc = agHexRgb(col.accent);
  const rgb = function(c) { return agPdfNum(c[0]) + " " + agPdfNum(c[1]) + " " + agPdfNum(c[2]); };
  const pages = []; let cs = [], y = H - M, pageIndex = 0; const xobjs = {}; let xn = 0; const annots = [];
  const imgRef = function(key) { if (!xobjs[key]) xobjs[key] = { name: "Im" + (++xn) }; return xobjs[key].name; };
  const newPage = function() { if (cs.length) pages.push(cs); cs = []; y = H - M; pageIndex++;
    if (pageIndex > 1 || !spec.cover) {
      /* running header: logo or brand name, title right, hairline */
      if (logo) { const lh = 16, lw = lh * logo.w / logo.h; cs.push("q " + agPdfNum(Math.min(lw, 90)) + " 0 0 " + agPdfNum(lh) + " " + M + " " + agPdfNum(H - M + 4) + " cm /" + imgRef("logo") + " Do Q"); }
      else cs.push("BT /F2 9 Tf " + rgb(pri) + " rg 1 0 0 1 " + M + " " + agPdfNum(H - M + 8) + " Tm (" + agPdfEnc(facts.brand) + ") Tj ET");
      const t = agClip(spec.title, 70); cs.push("BT /F1 8.5 Tf " + rgb(muted) + " rg 1 0 0 1 " + agPdfNum(W - M - agPdfWidth(t, "R", 8.5)) + " " + agPdfNum(H - M + 8) + " Tm (" + agPdfEnc(t) + ") Tj ET");
      cs.push(rgb(acc) + " RG 0.6 w " + M + " " + agPdfNum(H - M - 2) + " m " + (W - M) + " " + agPdfNum(H - M - 2) + " l S");
      y = H - M - 22;
    }
  };
  const need = function(hh) { if (y - hh < M + FOOT) newPage(); };
  const text = function(str, font, size, color, x, maxW, lead, opts) {
    opts = opts || {}; const lines = agPdfWrap(str, font, size, maxW); const lh = lead || size * 1.42;
    lines.forEach(function(ln, i) { if (i > 0 || !opts.inline) need(lh); y -= lh * 0.78; let xx = x; if (opts.align === "right") xx = x + maxW - agPdfWidth(ln, font, size); else if (opts.align === "center") xx = x + (maxW - agPdfWidth(ln, font, size)) / 2;
      cs.push("BT /F" + (font === "B" ? 2 : font === "I" ? 3 : 1) + " " + size + " Tf " + rgb(color) + " rg 1 0 0 1 " + agPdfNum(xx) + " " + agPdfNum(y) + " Tm (" + agPdfEnc(ln) + ") Tj ET"); y -= lh * 0.22; });
    return lines.length * lh;
  };
  const rect = function(x, yy, w, h, color) { cs.push(rgb(color) + " rg " + agPdfNum(x) + " " + agPdfNum(yy) + " " + agPdfNum(w) + " " + agPdfNum(h) + " re f"); };
  const hline = function(x1, x2, yy, color, wgt) { cs.push(rgb(color) + " RG " + (wgt || 0.5) + " w " + agPdfNum(x1) + " " + agPdfNum(yy) + " m " + agPdfNum(x2) + " " + agPdfNum(yy) + " l S"); };
  /* cover */
  newPage();
  if (spec.cover) {
    rect(0, 0, W, 14, pri); rect(0, H - 10, W, 10, pri);
    if (logo) { const lh = Math.min(64, 64 * logo.h / logo.h), lw = Math.min(200, lh * logo.w / logo.h); cs.push("q " + agPdfNum(lw) + " 0 0 " + agPdfNum(lw * logo.h / logo.w) + " " + M + " " + agPdfNum(H - M - 80) + " cm /" + imgRef("logo") + " Do Q"); y = H - M - 110; }
    else { y = H - M - 20; text(facts.brand, "B", 14, pri, M, CW); y -= 60; }
    y = Math.min(y, H * 0.62);
    text(spec.title, "B", 30, ink, M, CW, 36);
    if (spec.subtitle) { y -= 6; text(spec.subtitle, "R", 14, muted, M, CW, 19); }
    y = M + 120;
    hline(M, M + 60, y + 10, acc, 1.5);
    if (spec.client) text("Prepared for " + spec.client, "B", 11, ink, M, CW);
    text("Prepared by " + facts.agent + (facts.brokerage ? ", " + facts.brokerage : ""), "R", 10.5, muted, M, CW);
    text(spec.date || facts.date, "R", 10.5, muted, M, CW);
    newPage();
  }
  /* body */
  spec.sections.forEach(function(sec, si) {
    if (sec.heading) { need(44); if (si > 0 && y < H - M - 30) y -= 10; text(sec.heading, "B", 16, pri, M, CW, 21); y -= 4; }
    sec.blocks.forEach(function(b) {
      if (b.type === "p") { text(b.text, "R", 10.5, ink, M, CW, 15); y -= 5; }
      else if (b.type === "h") { need(30); y -= 4; text(b.text, "B", 12, ink, M, CW, 16); y -= 2; }
      else if (b.type === "bullets" || b.type === "numbers") { b.items.forEach(function(it, i) { need(16); const mark = b.type === "numbers" ? (i + 1) + "." : "•"; const yy = y; text(mark, "R", 10.5, pri, M + 4, 16, 15); y = yy; text(it, "R", 10.5, ink, M + 18, CW - 18, 15); }); y -= 5; }
      else if (b.type === "quote") { need(40); const yy = y; rect(M, yy - 2, 3, -1, acc); const hgt = text(b.text, "I", 11.5, ink, M + 14, CW - 14, 16); rect(M, yy - hgt, 3, hgt, acc); y -= 6; }
      else if (b.type === "note") { text(b.text, "R", 8.5, muted, M, CW, 12); y -= 4; }
      else if (b.type === "kpis") {
        const per = Math.min(4, b.items.length), bw = (CW - (per - 1) * 10) / per; let i = 0;
        while (i < b.items.length) { need(62); const row = b.items.slice(i, i + per); const top = y;
          row.forEach(function(k, j) { const x = M + j * (bw + 10); rect(x, top - 56, bw, 56, agHexRgb("#f4f5f7")); rect(x, top - 56, 3, 56, pri); y = top - 8; text(k.value, "B", 17, pri, x + 12, bw - 16, 20); text(k.label, "R", 8.5, muted, x + 12, bw - 16, 11); });
          y = top - 66; i += per; }
      }
      else if (b.type === "table") {
        const n = b.columns.length, fs = n > 5 ? 8.5 : 9.5, pad = 5;
        const widths = b.columns.map(function(c, ci) { let mx = agPdfWidth(c, "B", fs); b.rows.forEach(function(r) { mx = Math.max(mx, Math.min(agPdfCellWidth(r[ci] || "", "R", fs), 200)); }); return mx + 2 * pad; });
        let tot = 0; widths.forEach(function(w) { tot += w; }); const ws = widths.map(function(w) { return w * CW / tot; });
        const align = b.align || b.columns.map(function(c, ci) { return b.rows.every(function(r) { return /^\s*[-$\d.,%]+\s*$/.test(r[ci] || "") || !(r[ci] || "").trim(); }) ? "r" : "l"; });
        const drawRow = function(cells, font, color, bg, link) {
          const linesPer = cells.map(function(c, ci) { return agPdfCellLines(c || "", font, fs, ws[ci] - 2 * pad); }); const nl = Math.max.apply(null, linesPer.map(function(l) { return l.length; })); const rh = nl * fs * 1.35 + 2 * pad;
          need(rh); if (bg) rect(M, y - rh, CW, rh, bg); let x = M; const top = y;
          linesPer.forEach(function(lines, ci) { const linked = link && link[0] === ci; y = top - pad; lines.forEach(function(ln, li) { y -= fs * 1.0; const tw = agPdfWidth(ln, font, fs); const xx = align[ci] === "r" ? x + ws[ci] - pad - tw : x + pad; cs.push("BT /F" + (font === "B" ? 2 : 1) + " " + fs + " Tf " + rgb(linked ? pri : color) + " rg 1 0 0 1 " + agPdfNum(xx) + " " + agPdfNum(y) + " Tm (" + agPdfEnc(ln) + ") Tj ET"); if (linked && li === 0) hline(xx, xx + tw, y - 1.2, pri, 0.4); y -= fs * 0.35; });
            if (linked) annots.push({ page: pages.length, rect: [x, top - rh, x + ws[ci], top], uri: link[1] }); x += ws[ci]; });
          y = top - rh; return rh;
        };
        const links = Array.isArray(b.links) ? b.links : [];
        need(40); drawRow(b.columns, "B", [1, 1, 1], pri);
        b.rows.forEach(function(r, ri) { const lk = links[ri]; drawRow(r, "R", ink, ri % 2 ? agHexRgb("#f4f5f7") : null, Array.isArray(lk) && lk[0] >= 0 && lk[0] < r.length && agDocLinkOk(lk[1]) ? lk : null); hline(M, M + CW, y, agHexRgb("#e3e5ea"), 0.4); });
        y -= 8;
      }
      else if (b.type === "bar") {
        if (b.title) { need(20); text(b.title, "B", 10, ink, M, CW, 14); }
        const mx = Math.max.apply(null, b.rows.map(function(r) { return Math.abs(r.value); }).concat([1])); const lw = 150, bwMax = CW - lw - 70;
        b.rows.forEach(function(r) { need(17); const yy = y - 12; const bw = Math.max(2, bwMax * Math.abs(r.value) / mx); rect(M + lw, yy, bw, 10, pri); const lbl = agClip(r.label, 34); cs.push("BT /F1 8.5 Tf " + rgb(ink) + " rg 1 0 0 1 " + M + " " + agPdfNum(yy + 2) + " Tm (" + agPdfEnc(lbl) + ") Tj ET"); const vt = r.text || (b.money ? agDocFmtMoney(r.value) : String(r.value)); cs.push("BT /F2 8.5 Tf " + rgb(ink) + " rg 1 0 0 1 " + agPdfNum(M + lw + bw + 5) + " " + agPdfNum(yy + 2) + " Tm (" + agPdfEnc(vt) + ") Tj ET"); y = yy - 4; });
        y -= 8;
      }
      else if (b.type === "image") {
        const im = images && images[b.url]; if (!im) return;
        const maxW = CW, maxH = 250; let w = im.w, h = im.h; const s = Math.min(maxW / w, maxH / h, 1); w *= s; h *= s;
        need(h + 24); y -= h; cs.push("q " + agPdfNum(w) + " 0 0 " + agPdfNum(h) + " " + M + " " + agPdfNum(y) + " cm /" + imgRef(b.url) + " Do Q"); y -= 4;
        if (b.caption) text(b.caption, "I", 8.5, muted, M, CW, 12); y -= 8;
      }
      else if (b.type === "pagebreak") newPage();
    });
  });
  if (cs.length) pages.push(cs);
  /* footers with page numbers (known only now) */
  const total = pages.length;
  pages.forEach(function(pc, i) {
    if (spec.cover && i === 0) return;
    const left = "Prepared by " + facts.agent + (facts.brokerage ? " · " + facts.brokerage : "") + " · " + (spec.date || facts.date);
    pc.push("BT /F1 8 Tf " + rgb(muted) + " rg 1 0 0 1 " + M + " " + (M - 14) + " Tm (" + agPdfEnc(agClip(left, 110)) + ") Tj ET");
    if (spec.footer_note) pc.push("BT /F1 7.5 Tf " + rgb(muted) + " rg 1 0 0 1 " + M + " " + (M - 3) + " Tm (" + agPdfEnc(agClip(spec.footer_note, 150)) + ") Tj ET"); /* cma_revise: "Revised (version N): ..." */
    const pn = "Page " + (i + 1) + " of " + total; pc.push("BT /F1 8 Tf " + rgb(muted) + " rg 1 0 0 1 " + agPdfNum(W - M - agPdfWidth(pn, "R", 8)) + " " + (M - 14) + " Tm (" + agPdfEnc(pn) + ") Tj ET");
  });
  /* objects */
  const objs = []; const add = function(dict, stream) { objs.push({ dict: dict, stream: stream || null }); return objs.length; };
  const fonts = [add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"), add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"), add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>")];
  const xobjIds = {};
  for (const key in xobjs) {
    const im = key === "logo" ? logo : images[key]; if (!im) continue;
    if (im.type === "jpeg") xobjIds[key] = add("<< /Type /XObject /Subtype /Image /Width " + im.w + " /Height " + im.h + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + im.bytes.length + " >>", im.bytes);
    else if (im.rgb) {
      let smask = "";
      if (im.alpha) { const a = await agStreamBytes(im.alpha, CompressionStream, "deflate"); const sid = add("<< /Type /XObject /Subtype /Image /Width " + im.w + " /Height " + im.h + " /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length " + a.length + " >>", a); smask = " /SMask " + sid + " 0 R"; }
      const z = await agStreamBytes(im.rgb, CompressionStream, "deflate");
      xobjIds[key] = add("<< /Type /XObject /Subtype /Image /Width " + im.w + " /Height " + im.h + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode" + smask + " /Length " + z.length + " >>", z);
    }
  }
  let xo = ""; for (const key in xobjIds) xo += "/" + xobjs[key].name + " " + xobjIds[key] + " 0 R ";
  const res = "<< /Font << /F1 " + fonts[0] + " 0 R /F2 " + fonts[1] + " 0 R /F3 " + fonts[2] + " 0 R >>" + (xo ? " /XObject << " + xo + ">>" : "") + " >>";
  const annotIds = pages.map(function() { return []; });
  annots.forEach(function(a) { if (annotIds[a.page]) annotIds[a.page].push(add("<< /Type /Annot /Subtype /Link /Rect [" + a.rect.map(agPdfNum).join(" ") + "] /Border [0 0 0] /A << /S /URI /URI (" + agPdfEnc(a.uri) + ") >> >>")); });
  const pagesId = objs.length + 1 + pages.length * 2; /* reserved after content+page objects */
  const pageIds = pages.map(function(pc, pi) {
    const body = Uint8Array.from(pc.join("\n"), function(c) { return c.charCodeAt(0) & 255; });
    const cid = add("<< /Length " + body.length + " >>", body);
    return add("<< /Type /Page /Parent " + pagesId + " 0 R /MediaBox [0 0 " + W + " " + H + "] /Resources " + res + " /Contents " + cid + " 0 R" + (annotIds[pi].length ? " /Annots [" + annotIds[pi].map(function(id) { return id + " 0 R"; }).join(" ") + "]" : "") + " >>");
  });
  const pid = add("<< /Type /Pages /Kids [" + pageIds.map(function(i) { return i + " 0 R"; }).join(" ") + "] /Count " + pageIds.length + " >>");
  const cat = add("<< /Type /Catalog /Pages " + pid + " 0 R >>");
  const info = add("<< /Title (" + agPdfEnc(spec.title) + ") /Author (" + agPdfEnc(facts.agent) + ") /Producer (NRG Agent) /Creator (NRG Agent) >>");
  const enc = new TextEncoder(), parts = [enc.encode("%PDF-1.4\n%âãÏÓ\n")]; let off = parts[0].length; const offs = [];
  objs.forEach(function(o, i) {
    offs.push(off);
    const head = enc.encode((i + 1) + " 0 obj\n" + o.dict + (o.stream ? "\nstream\n" : "\n"));
    parts.push(head); off += head.length;
    if (o.stream) { parts.push(o.stream); off += o.stream.length; const tail = enc.encode("\nendstream\nendobj\n"); parts.push(tail); off += tail.length; }
    else { const tail = enc.encode("endobj\n"); parts.push(tail); off += tail.length; }
  });
  let xref = "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n"; offs.forEach(function(o) { xref += ("0000000000" + o).slice(-10) + " 00000 n \n"; });
  xref += "trailer\n<< /Size " + (objs.length + 1) + " /Root " + cat + " 0 R /Info " + info + " 0 R >>\nstartxref\n" + off + "\n%%EOF\n";
  parts.push(enc.encode(xref));
  return agConcat(parts);
}

/* ---------- HTML writer (also the in-app preview) ---------- */
function agDocHtml(spec, brand, facts, logoUrl) {
  const col = agDocColors(brand), e = agEsc, heading = brand.fonts.heading || "Inter", body = brand.fonts.body || "Inter";
  const block = function(b) {
    if (b.type === "p") return "<p>" + e(b.text) + "</p>";
    if (b.type === "h") return "<h3>" + e(b.text) + "</h3>";
    if (b.type === "bullets" || b.type === "numbers") return "<" + (b.type === "bullets" ? "ul" : "ol") + ">" + b.items.map(function(i) { return "<li>" + e(i) + "</li>"; }).join("") + "</" + (b.type === "bullets" ? "ul" : "ol") + ">";
    if (b.type === "quote") return "<blockquote>" + e(b.text) + "</blockquote>";
    if (b.type === "note") return "<p class=\"note\">" + e(b.text) + "</p>";
    if (b.type === "kpis") return "<div class=\"kpis\">" + b.items.map(function(k) { return "<div class=\"kpi\"><b>" + e(k.value) + "</b><span>" + e(k.label) + "</span></div>"; }).join("") + "</div>";
    if (b.type === "table") { const links = Array.isArray(b.links) ? b.links : []; return "<table><thead><tr>" + b.columns.map(function(c) { return "<th>" + e(c) + "</th>"; }).join("") + "</tr></thead><tbody>" + b.rows.map(function(r, ri) { const lk = links[ri]; return "<tr>" + r.map(function(c, ci) { const cell = e(c).split("\n").join("<br>"), first = cell.split("<br>")[0]; return "<td" + (/^\s*[-$\d.,%]+\s*$/.test(c || "") ? " class=\"n\"" : "") + ">" + (Array.isArray(lk) && lk[0] === ci && agDocLinkOk(lk[1]) ? "<a href=\"" + e(lk[1]) + "\" rel=\"noopener\" target=\"_blank\">" + first + "</a>" + cell.slice(first.length) : cell) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>"; }
    if (b.type === "bar") { const mx = Math.max.apply(null, b.rows.map(function(r) { return Math.abs(r.value); }).concat([1])); return "<div class=\"bars\">" + (b.title ? "<h4>" + e(b.title) + "</h4>" : "") + b.rows.map(function(r) { return "<div class=\"bar\"><span>" + e(r.label) + "</span><i style=\"width:" + Math.round(100 * Math.abs(r.value) / mx) + "%\"></i><b>" + e(r.text || (b.money ? agDocFmtMoney(r.value) : String(r.value))) + "</b></div>"; }).join("") + "</div>"; }
    if (b.type === "image") return "<figure><img src=\"" + e(b.url) + "\" alt=\"\">" + (b.caption ? "<figcaption>" + e(b.caption) + "</figcaption>" : "") + "</figure>";
    if (b.type === "pagebreak") return "<div class=\"pb\"></div>";
    return "";
  };
  return "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"robots\" content=\"noindex\"><title>" + e(spec.title) + "</title>" +
    (brand.fonts.google_css ? "<link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin><link href=\"" + e(brand.fonts.google_css) + "\" rel=\"stylesheet\">" : "") +
    "<style>body{margin:0;background:#fff;color:" + col.ink + ";font:16px/1.55 '" + e(body) + "',Inter,Arial,sans-serif}main{max-width:820px;margin:0 auto;padding:36px 24px 80px}header{display:flex;align-items:center;justify-content:space-between;gap:16px;border-bottom:1px solid " + col.accent + ";padding-bottom:12px;margin-bottom:28px;font-size:13px;color:" + col.muted + "}header img{height:28px}h1,h2,h3,h4{font-family:'" + e(heading) + "',Georgia,serif;letter-spacing:-.01em}h1{font-size:38px;margin:0 0 6px;color:" + col.ink + "}.sub{color:" + col.muted + ";font-size:18px;margin:0 0 6px}.meta{color:" + col.muted + ";font-size:14px;margin:0 0 36px}h2{font-size:24px;color:" + col.primary + ";margin:36px 0 10px}h3{font-size:18px;margin:20px 0 6px}h4{font-size:15px;margin:12px 0 6px}p{margin:0 0 12px}ul,ol{margin:0 0 12px;padding-left:22px}li{margin:4px 0}blockquote{margin:12px 0;padding:4px 0 4px 16px;border-left:3px solid " + col.accent + ";font-style:italic}.note{font-size:13px;color:" + col.muted + "}.kpis{display:flex;gap:10px;flex-wrap:wrap;margin:8px 0 16px}.kpi{flex:1 1 140px;background:#f4f5f7;border-left:3px solid " + col.primary + ";padding:12px 14px;border-radius:0 10px 10px 0}.kpi b{display:block;font-size:24px;color:" + col.primary + "}.kpi span{font-size:12.5px;color:" + col.muted + "}table{width:100%;border-collapse:collapse;font-size:14px;margin:8px 0 18px}th{background:" + col.primary + ";color:#fff;text-align:left;padding:7px 8px;font-weight:600}td{padding:7px 8px;border-bottom:1px solid #e3e5ea}td.n{text-align:right;font-variant-numeric:tabular-nums}tr:nth-child(even) td{background:#f7f8fa}.bars{margin:8px 0 18px}.bar{display:grid;grid-template-columns:160px 1fr 90px;gap:10px;align-items:center;font-size:13px;margin:5px 0}.bar i{display:block;height:12px;background:" + col.primary + ";border-radius:3px}.bar b{text-align:right}figure{margin:12px 0}figure img{max-width:100%;border-radius:8px}figcaption{font-size:13px;color:" + col.muted + "}footer{margin-top:48px;font-size:13px;color:" + col.muted + "}@media print{.pb{break-after:page}h2{break-after:avoid}}</style></head><body><main>" +
    "<header>" + (logoUrl ? "<img src=\"" + e(logoUrl) + "\" alt=\"" + e(facts.brand) + "\">" : "<b>" + e(facts.brand) + "</b>") + "<span>" + e(facts.agent) + (facts.brokerage ? " · " + e(facts.brokerage) : "") + "</span></header>" +
    "<h1>" + e(spec.title) + "</h1>" + (spec.subtitle ? "<p class=\"sub\">" + e(spec.subtitle) + "</p>" : "") + "<p class=\"meta\">" + (spec.client ? "Prepared for " + e(spec.client) + " · " : "") + e(spec.date || facts.date) + "</p>" +
    spec.sections.map(function(s) { return (s.heading ? "<h2>" + e(s.heading) + "</h2>" : "") + s.blocks.map(block).join(""); }).join("") +
    "<footer>" + (spec.footer_note ? e(spec.footer_note) + "<br>" : "") + "Prepared by " + e(facts.agent) + (facts.brokerage ? ", " + e(facts.brokerage) : "") + " · " + e(facts.email) + "</footer></main></body></html>";
}

/* ---------- OpenXML helpers ---------- */
function agXml(s) { return String(s == null ? "" : s).replace(/[<>&"']/g, function(c) { return { "<": "&lt;", ">": "&gt;", "&": "&amp;", "\"": "&quot;", "'": "&apos;" }[c]; }).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ""); }
function agHexUp(hex) { return String(hex || "#000000").replace("#", "").toUpperCase(); }
const AG_OX_CT_HEAD = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>";
function agOxCore(title, author) { const now = new Date().toISOString().replace(/\.\d+Z$/, "Z"); return AG_OX_CT_HEAD + "<cp:coreProperties xmlns:cp=\"http://schemas.openxmlformats.org/package/2006/metadata/core-properties\" xmlns:dc=\"http://purl.org/dc/elements/1.1/\" xmlns:dcterms=\"http://purl.org/dc/terms/\" xmlns:dcmitype=\"http://purl.org/dc/dcmitype/\" xmlns:xsi=\"http://www.w3.org/2001/XMLSchema-instance\"><dc:title>" + agXml(title) + "</dc:title><dc:creator>" + agXml(author) + "</dc:creator><cp:lastModifiedBy>NRG Agent</cp:lastModifiedBy><dcterms:created xsi:type=\"dcterms:W3CDTF\">" + now + "</dcterms:created><dcterms:modified xsi:type=\"dcterms:W3CDTF\">" + now + "</dcterms:modified></cp:coreProperties>"; }
function agOxApp(appName) { return AG_OX_CT_HEAD + "<Properties xmlns=\"http://schemas.openxmlformats.org/officeDocument/2006/extended-properties\" xmlns:vt=\"http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes\"><Application>" + agXml(appName) + "</Application></Properties>"; }
const AG_OX_RELS_NS = "http://schemas.openxmlformats.org/package/2006/relationships", AG_OX_R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
function agOxRels(list) { return AG_OX_CT_HEAD + "<Relationships xmlns=\"" + AG_OX_RELS_NS + "\">" + list.map(function(r) { return "<Relationship Id=\"" + r.id + "\" Type=\"" + r.type + "\" Target=\"" + r.target + "\"" + (r.mode ? " TargetMode=\"" + r.mode + "\"" : "") + "/>"; }).join("") + "</Relationships>"; }

/* ---------- Word (.docx) ---------- */
async function agDocDocx(spec, brand, facts, images, logo) {
  const col = agDocColors(brand), P = agHexUp(col.primary), INK = agHexUp(col.ink), MU = agHexUp(col.muted), AC = agHexUp(col.accent);
  const hf = agXml(brand.fonts.heading || "Calibri Light"), bf = agXml(brand.fonts.body || "Calibri");
  const run = function(t, o) { o = o || {}; return "<w:r><w:rPr>" + (o.b ? "<w:b/>" : "") + (o.i ? "<w:i/>" : "") + (o.color ? "<w:color w:val=\"" + o.color + "\"/>" : "") + (o.sz ? "<w:sz w:val=\"" + o.sz + "\"/>" : "") + (o.u ? "<w:u w:val=\"single\"/>" : "") /* CMA-MLS-LINK */ + (o.font ? "<w:rFonts w:ascii=\"" + o.font + "\" w:hAnsi=\"" + o.font + "\"/>" : "") + "</w:rPr><w:t xml:space=\"preserve\">" + agXml(t) + "</w:t></w:r>"; };
  const para = function(runs, o) { o = o || {}; return "<w:p><w:pPr>" + (o.style ? "<w:pStyle w:val=\"" + o.style + "\"/>" : "") + (o.num != null ? "<w:numPr><w:ilvl w:val=\"0\"/><w:numId w:val=\"" + o.num + "\"/></w:numPr>" : "") + (o.border ? "<w:pBdr><w:left w:val=\"single\" w:sz=\"18\" w:space=\"8\" w:color=\"" + AC + "\"/></w:pBdr>" : "") + (o.after != null ? "<w:spacing w:after=\"" + o.after + "\"/>" : "") + (o.jc ? "<w:jc w:val=\"" + o.jc + "\"/>" : "") + (o.pb ? "<w:pageBreakBefore/>" : "") + "</w:pPr>" + runs + "</w:p>"; };
  const media = [], rels = [{ id: "rId1", type: AG_OX_R + "/styles", target: "styles.xml" }, { id: "rId2", type: AG_OX_R + "/numbering", target: "numbering.xml" }, { id: "rId3", type: AG_OX_R + "/header", target: "header1.xml" }];
  let rid = 4, imgN = 0;
  const hyper = function(t, url, sz) { const id = "rId" + (rid++); rels.push({ id: id, type: AG_OX_R + "/hyperlink", target: agXml(url), mode: "External" }); return "<w:hyperlink r:id=\"" + id + "\" w:history=\"1\">" + run(t, { color: P, u: true, sz: sz }) + "</w:hyperlink>"; }; /* CMA-MLS-LINK */
  const picture = function(im, maxWin, maxHin, name) {
    imgN++; const id = "rId" + (rid++), ext = im.type === "jpeg" ? "jpeg" : "png"; media.push({ name: "media/" + name + "." + ext, data: im.bytes }); rels.push({ id: id, type: AG_OX_R + "/image", target: "media/" + name + "." + ext });
    const s = Math.min(maxWin * 914400 / im.w, maxHin * 914400 / im.h), cx = Math.round(im.w * s), cy = Math.round(im.h * s);
    return "<w:r><w:drawing><wp:inline distT=\"0\" distB=\"0\" distL=\"0\" distR=\"0\"><wp:extent cx=\"" + cx + "\" cy=\"" + cy + "\"/><wp:docPr id=\"" + imgN + "\" name=\"" + name + "\"/><a:graphic xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\"><a:graphicData uri=\"http://schemas.openxmlformats.org/drawingml/2006/picture\"><pic:pic xmlns:pic=\"http://schemas.openxmlformats.org/drawingml/2006/picture\"><pic:nvPicPr><pic:cNvPr id=\"" + imgN + "\" name=\"" + name + "\"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed=\"" + id + "\"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"" + cx + "\" cy=\"" + cy + "\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>";
  };
  const cell = function(t, w, o) { o = o || {}; return "<w:tc><w:tcPr><w:tcW w:w=\"" + w + "\" w:type=\"dxa\"/>" + (o.fill ? "<w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"" + o.fill + "\"/>" : "") + "<w:tcMar><w:top w:w=\"60\" w:type=\"dxa\"/><w:left w:w=\"100\" w:type=\"dxa\"/><w:bottom w:w=\"60\" w:type=\"dxa\"/><w:right w:w=\"100\" w:type=\"dxa\"/></w:tcMar></w:tcPr>" + (o.link ? para(hyper(String(t).split("\n")[0], o.link, o.sz) + String(t).split("\n").slice(1).map(function(x) { return "<w:r><w:br/></w:r>" + run(x, { sz: o.sz }); }).join(""), { after: 0, jc: o.jc }) /* CMA-MLS-LINK */ : para(run(t, { b: o.b, color: o.color, sz: o.sz }), { after: 0, jc: o.jc })) + "</w:tc>"; };
  const table = function(rowsXml, widths) { return "<w:tbl><w:tblPr><w:tblW w:w=\"5000\" w:type=\"pct\"/><w:tblBorders><w:top w:val=\"single\" w:sz=\"4\" w:color=\"E3E5EA\"/><w:left w:val=\"nil\"/><w:bottom w:val=\"single\" w:sz=\"4\" w:color=\"E3E5EA\"/><w:right w:val=\"nil\"/><w:insideH w:val=\"single\" w:sz=\"4\" w:color=\"E3E5EA\"/><w:insideV w:val=\"nil\"/></w:tblBorders><w:tblLayout w:type=\"fixed\"/></w:tblPr><w:tblGrid>" + widths.map(function(w) { return "<w:gridCol w:w=\"" + w + "\"/>"; }).join("") + "</w:tblGrid>" + rowsXml + "</w:tbl>" + para("", { after: 120 }); };
  let body = "";
  if (logo) body += para(picture(logo, 1.8, 0.7, "logo"), { after: 240 });
  body += para(run(spec.title, { font: hf }), { style: "Title" });
  if (spec.subtitle) body += para(run(spec.subtitle, { color: MU, sz: 28 }), { after: 120 });
  body += para(run((spec.client ? "Prepared for " + spec.client + " · " : "") + "Prepared by " + facts.agent + (facts.brokerage ? ", " + facts.brokerage : "") + " · " + (spec.date || facts.date), { color: MU, sz: 20 }), { after: 360 });
  spec.sections.forEach(function(sec, si) {
    if (sec.heading) body += para(run(sec.heading, { font: hf }), { style: "Heading1", pb: spec.cover && si === 0 });
    sec.blocks.forEach(function(b) {
      if (b.type === "p") body += para(run(b.text));
      else if (b.type === "h") body += para(run(b.text, { font: hf }), { style: "Heading2" });
      else if (b.type === "bullets" || b.type === "numbers") { b.items.forEach(function(i) { body += para(run(i), { num: b.type === "bullets" ? 1 : 2, after: 60 }); }); body += para("", { after: 60 }); }
      else if (b.type === "quote") body += para(run(b.text, { i: true, sz: 24 }), { border: true });
      else if (b.type === "note") body += para(run(b.text, { color: MU, sz: 18 }));
      else if (b.type === "kpis") { const per = Math.min(4, b.items.length), w = Math.floor(9360 / per); let i = 0; while (i < b.items.length) { const row = b.items.slice(i, i + per); body += table("<w:tr>" + row.map(function(k) { return "<w:tc><w:tcPr><w:tcW w:w=\"" + w + "\" w:type=\"dxa\"/><w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"F4F5F7\"/><w:tcBorders><w:left w:val=\"single\" w:sz=\"24\" w:color=\"" + P + "\"/></w:tcBorders><w:tcMar><w:top w:w=\"100\" w:type=\"dxa\"/><w:left w:w=\"140\" w:type=\"dxa\"/><w:bottom w:w=\"100\" w:type=\"dxa\"/><w:right w:w=\"100\" w:type=\"dxa\"/></w:tcMar></w:tcPr>" + para(run(k.value, { b: true, color: P, sz: 36 }), { after: 0 }) + para(run(k.label, { color: MU, sz: 17 }), { after: 0 }) + "</w:tc>"; }).join("") + "</w:tr>", row.map(function() { return w; })); i += per; } }
      else if (b.type === "table") { const n = b.columns.length, w = Math.floor(9360 / n), widths = b.columns.map(function() { return w; }); const align = b.columns.map(function(c, ci) { return b.rows.every(function(r) { return /^\s*[-$\d.,%]+\s*$/.test(r[ci] || "") || !(r[ci] || "").trim(); }) ? "right" : "left"; });
        body += table("<w:tr><w:trPr><w:tblHeader/></w:trPr>" + b.columns.map(function(c, ci) { return cell(c, w, { b: true, color: "FFFFFF", fill: P, sz: 19, jc: align[ci] }); }).join("") + "</w:tr>" + b.rows.map(function(r, ri) { return "<w:tr>" + b.columns.map(function(c, ci) { return cell(r[ci] || "", w, { fill: ri % 2 ? "F7F8FA" : null, sz: 19, jc: align[ci], link: (function(lk) { return Array.isArray(lk) && lk[0] === ci && agDocLinkOk(lk[1]) ? lk[1] : null; })((Array.isArray(b.links) ? b.links : [])[ri]) /* CMA-MLS-LINK */ }); }).join("") + "</w:tr>"; }).join(""), widths); }
      else if (b.type === "bar") { const mx = Math.max.apply(null, b.rows.map(function(r) { return Math.abs(r.value); }).concat([1])); if (b.title) body += para(run(b.title, { b: true }), { after: 60 });
        body += table(b.rows.map(function(r) { const n = Math.max(1, Math.round(28 * Math.abs(r.value) / mx)); return "<w:tr>" + cell(r.label, 2800, { sz: 18 }) + cell("█".repeat(n), 4760, { color: P, sz: 18 }) + cell(r.text || (b.money ? agDocFmtMoney(r.value) : String(r.value)), 1800, { b: true, sz: 18, jc: "right" }) + "</w:tr>"; }).join(""), [2800, 4760, 1800]); }
      else if (b.type === "image") { const im = images && images[b.url]; if (im) { body += para(picture(im, 6.5, 4.2, "img" + (imgN + 1)), { after: 60 }); if (b.caption) body += para(run(b.caption, { i: true, color: MU, sz: 18 })); } }
      else if (b.type === "pagebreak") body += "<w:p><w:r><w:br w:type=\"page\"/></w:r></w:p>";
    });
  });
  const NS = "xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\" xmlns:r=\"" + AG_OX_R + "\" xmlns:wp=\"http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing\"";
  const documentXml = AG_OX_CT_HEAD + "<w:document " + NS + "><w:body>" + body + "<w:sectPr><w:headerReference w:type=\"default\" r:id=\"rId3\"/><w:pgSz w:w=\"12240\" w:h=\"15840\"/><w:pgMar w:top=\"1200\" w:right=\"1440\" w:bottom=\"1200\" w:left=\"1440\" w:header=\"600\" w:footer=\"600\" w:gutter=\"0\"/></w:sectPr></w:body></w:document>";
  const stylesXml = AG_OX_CT_HEAD + "<w:styles xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii=\"" + bf + "\" w:hAnsi=\"" + bf + "\" w:cs=\"" + bf + "\"/><w:color w:val=\"" + INK + "\"/><w:sz w:val=\"21\"/><w:lang w:val=\"en-CA\"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after=\"140\" w:line=\"300\" w:lineRule=\"auto\"/></w:pPr></w:pPrDefault></w:docDefaults>" +
    "<w:style w:type=\"paragraph\" w:default=\"1\" w:styleId=\"Normal\"><w:name w:val=\"Normal\"/></w:style>" +
    "<w:style w:type=\"paragraph\" w:styleId=\"Title\"><w:name w:val=\"Title\"/><w:basedOn w:val=\"Normal\"/><w:pPr><w:spacing w:after=\"80\"/></w:pPr><w:rPr><w:rFonts w:ascii=\"" + hf + "\" w:hAnsi=\"" + hf + "\"/><w:b/><w:color w:val=\"" + INK + "\"/><w:sz w:val=\"56\"/></w:rPr></w:style>" +
    "<w:style w:type=\"paragraph\" w:styleId=\"Heading1\"><w:name w:val=\"heading 1\"/><w:basedOn w:val=\"Normal\"/><w:pPr><w:keepNext/><w:spacing w:before=\"360\" w:after=\"120\"/><w:outlineLvl w:val=\"0\"/></w:pPr><w:rPr><w:rFonts w:ascii=\"" + hf + "\" w:hAnsi=\"" + hf + "\"/><w:b/><w:color w:val=\"" + P + "\"/><w:sz w:val=\"32\"/></w:rPr></w:style>" +
    "<w:style w:type=\"paragraph\" w:styleId=\"Heading2\"><w:name w:val=\"heading 2\"/><w:basedOn w:val=\"Normal\"/><w:pPr><w:keepNext/><w:spacing w:before=\"200\" w:after=\"80\"/><w:outlineLvl w:val=\"1\"/></w:pPr><w:rPr><w:rFonts w:ascii=\"" + hf + "\" w:hAnsi=\"" + hf + "\"/><w:b/><w:color w:val=\"" + INK + "\"/><w:sz w:val=\"25\"/></w:rPr></w:style>" +
    "<w:style w:type=\"paragraph\" w:styleId=\"Header\"><w:name w:val=\"header\"/><w:basedOn w:val=\"Normal\"/><w:rPr><w:color w:val=\"" + MU + "\"/><w:sz w:val=\"17\"/></w:rPr></w:style></w:styles>";
  const numberingXml = AG_OX_CT_HEAD + "<w:numbering xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\"><w:abstractNum w:abstractNumId=\"0\"><w:multiLevelType w:val=\"singleLevel\"/><w:lvl w:ilvl=\"0\"><w:start w:val=\"1\"/><w:numFmt w:val=\"bullet\"/><w:lvlText w:val=\"•\"/><w:lvlJc w:val=\"left\"/><w:pPr><w:ind w:left=\"540\" w:hanging=\"280\"/></w:pPr><w:rPr><w:color w:val=\"" + P + "\"/></w:rPr></w:lvl></w:abstractNum><w:abstractNum w:abstractNumId=\"1\"><w:multiLevelType w:val=\"singleLevel\"/><w:lvl w:ilvl=\"0\"><w:start w:val=\"1\"/><w:numFmt w:val=\"decimal\"/><w:lvlText w:val=\"%1.\"/><w:lvlJc w:val=\"left\"/><w:pPr><w:ind w:left=\"540\" w:hanging=\"300\"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId=\"1\"><w:abstractNumId w:val=\"0\"/></w:num><w:num w:numId=\"2\"><w:abstractNumId w:val=\"1\"/></w:num></w:numbering>";
  const headerXml = AG_OX_CT_HEAD + "<w:hdr " + NS + "><w:p><w:pPr><w:pStyle w:val=\"Header\"/><w:pBdr><w:bottom w:val=\"single\" w:sz=\"4\" w:space=\"4\" w:color=\"" + AC + "\"/></w:pBdr><w:tabs><w:tab w:val=\"right\" w:pos=\"9360\"/></w:tabs></w:pPr>" + run(facts.brand, { b: true, color: P }) + "<w:r><w:tab/></w:r>" + run(spec.title, { color: MU }) + "</w:p></w:hdr>";
  const ct = AG_OX_CT_HEAD + "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Default Extension=\"png\" ContentType=\"image/png\"/><Default Extension=\"jpeg\" ContentType=\"image/jpeg\"/><Override PartName=\"/word/document.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml\"/><Override PartName=\"/word/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml\"/><Override PartName=\"/word/numbering.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml\"/><Override PartName=\"/word/header1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml\"/><Override PartName=\"/docProps/core.xml\" ContentType=\"application/vnd.openxmlformats-package.core-properties+xml\"/><Override PartName=\"/docProps/app.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.extended-properties+xml\"/></Types>";
  const entries = [{ name: "[Content_Types].xml", data: ct }, { name: "_rels/.rels", data: agOxRels([{ id: "rId1", type: AG_OX_R + "/officeDocument", target: "word/document.xml" }, { id: "rId2", type: "http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties", target: "docProps/core.xml" }, { id: "rId3", type: AG_OX_R + "/extended-properties", target: "docProps/app.xml" }]) },
    { name: "word/document.xml", data: documentXml }, { name: "word/styles.xml", data: stylesXml }, { name: "word/numbering.xml", data: numberingXml }, { name: "word/header1.xml", data: headerXml }, { name: "word/_rels/document.xml.rels", data: agOxRels(rels) },
    { name: "docProps/core.xml", data: agOxCore(spec.title, facts.agent) }, { name: "docProps/app.xml", data: agOxApp("NRG Agent") }];
  media.forEach(function(m) { entries.push({ name: "word/" + m.name, data: m.data }); });
  return await agZip(entries);
}

/* ---------- PowerPoint (.pptx), 16:9 ---------- */
async function agDocPptx(spec, brand, facts, images, logo) {
  const col = agDocColors(brand), P = agHexUp(col.primary), INK = agHexUp(col.ink), MU = agHexUp(col.muted), AC = agHexUp(col.accent), SURF = agHexUp(col.surface === "#ffffff" ? "#f4f5f7" : col.surface);
  const hf = agXml(brand.fonts.heading || "Calibri Light"), bf = agXml(brand.fonts.body || "Calibri");
  const SW = 12192000, SH = 6858000, IN = 914400, MX = Math.round(0.6 * IN);
  const A = "http://schemas.openxmlformats.org/drawingml/2006/main", PNS = "http://schemas.openxmlformats.org/presentationml/2006/main";
  const rpr = function(o) { o = o || {}; return "<a:rPr lang=\"en-CA\" sz=\"" + (o.sz || 1800) + "\"" + (o.b ? " b=\"1\"" : "") + (o.i ? " i=\"1\"" : "") + (o.hl ? " u=\"sng\"" : "") + " dirty=\"0\"><a:solidFill><a:srgbClr val=\"" + (o.color || INK) + "\"/></a:solidFill><a:latin typeface=\"" + (o.font || bf) + "\"/>" + (o.hl ? "<a:hlinkClick r:id=\"" + o.hl + "\"/>" : "") /* CMA-MLS-LINK */ + "</a:rPr>"; };
  const parag = function(t, o) { o = o || {}; return "<a:p><a:pPr" + (o.algn ? " algn=\"" + o.algn + "\"" : "") + (o.bullet ? " marL=\"285750\" indent=\"-285750\"" : "") + ">" + (o.spc ? "<a:spcBef><a:spcPts val=\"" + o.spc + "\"/></a:spcBef>" : "") + (o.bullet ? "<a:buClr><a:srgbClr val=\"" + P + "\"/></a:buClr><a:buChar char=\"" + (o.bullet === true ? "•" : agXml(o.bullet)) + "\"/>" : "<a:buNone/>") + "</a:pPr><a:r>" + rpr(o) + "<a:t>" + agXml(t) + "</a:t></a:r></a:p>"; };
  let sid = 1;
  const shape = function(x, y, w, h, fill, paras, o) { o = o || {}; sid++; return "<p:sp><p:nvSpPr><p:cNvPr id=\"" + sid + "\" name=\"Shape " + sid + "\"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x=\"" + Math.round(x) + "\" y=\"" + Math.round(y) + "\"/><a:ext cx=\"" + Math.round(w) + "\" cy=\"" + Math.round(h) + "\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom>" + (fill ? "<a:solidFill><a:srgbClr val=\"" + fill + "\"/></a:solidFill>" : "<a:noFill/>") + "<a:ln><a:noFill/></a:ln></p:spPr><p:txBody><a:bodyPr wrap=\"square\" lIns=\"" + (o.ins != null ? o.ins : 91440) + "\" tIns=\"" + (o.ins != null ? o.ins : 45720) + "\" rIns=\"" + (o.ins != null ? o.ins : 91440) + "\" bIns=\"" + (o.ins != null ? o.ins : 45720) + "\" anchor=\"" + (o.anchor || "t") + "\"" + (o.fit ? "><a:normAutofit/></a:bodyPr>" : "/>") + "<a:lstStyle/>" + (paras || "<a:p><a:endParaRPr lang=\"en-CA\"/></a:p>") + "</p:txBody></p:sp>"; };
  const slides = [], media = []; let imgN = 0;
  const pic = function(rels, im, x, y, maxW, maxH, name) { imgN++; const ext = im.type === "jpeg" ? "jpeg" : "png", fname = "media/" + name + "." + ext; if (!media.some(function(m) { return m.name === fname; })) media.push({ name: fname, data: im.bytes }); const id = "rId" + (rels.length + 1); rels.push({ id: id, type: AG_OX_R + "/image", target: "../" + fname }); const s = Math.min(maxW / im.w, maxH / im.h), cx = Math.round(im.w * s), cy = Math.round(im.h * s); sid++;
    return "<p:pic><p:nvPicPr><p:cNvPr id=\"" + sid + "\" name=\"" + name + "\"/><p:cNvPicPr><a:picLocks noChangeAspect=\"1\"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed=\"" + id + "\"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x=\"" + Math.round(x) + "\" y=\"" + Math.round(y) + "\"/><a:ext cx=\"" + cx + "\" cy=\"" + cy + "\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom></p:spPr></p:pic>"; };
  const tableXml = function(x, y, w, columns, rows, fs, rels, links) { /* CMA-MLS-LINK: rels + links */ sid++; const n = columns.length, cw = Math.floor(w / n), rh = Math.round(0.36 * IN); const align = columns.map(function(c, ci) { return rows.every(function(r) { return /^\s*[-$\d.,%]+\s*$/.test(r[ci] || "") || !(r[ci] || "").trim(); }) ? "r" : "l"; });
    const tc = function(t, o) { return "<a:tc><a:txBody><a:bodyPr/><a:lstStyle/>" + (o.url && rels ? (function() { const id = "rId" + (rels.length + 1); rels.push({ id: id, type: AG_OX_R + "/hyperlink", target: agXml(o.url), mode: "External" }); const ls = String(t).split("\n"); return parag(ls[0], { sz: fs, color: P, algn: o.algn, hl: id }) + ls.slice(1).map(function(x) { return parag(x, { sz: fs, algn: o.algn }); }).join(""); })() /* CMA-MLS-LINK */ : parag(t, { sz: fs, b: o.b, color: o.color, algn: o.algn })) + "</a:txBody><a:tcPr marL=\"72000\" marR=\"72000\" marT=\"36000\" marB=\"36000\">" + (o.fill ? "<a:solidFill><a:srgbClr val=\"" + o.fill + "\"/></a:solidFill>" : "<a:noFill/>") + "</a:tcPr></a:tc>"; };
    return "<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id=\"" + sid + "\" name=\"Table " + sid + "\"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp=\"1\"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x=\"" + Math.round(x) + "\" y=\"" + Math.round(y) + "\"/><a:ext cx=\"" + (cw * n) + "\" cy=\"" + (rh * (rows.length + 1)) + "\"/></p:xfrm><a:graphic><a:graphicData uri=\"http://schemas.openxmlformats.org/drawingml/2006/table\"><a:tbl><a:tblPr firstRow=\"1\" bandRow=\"1\"/><a:tblGrid>" + columns.map(function() { return "<a:gridCol w=\"" + cw + "\"/>"; }).join("") + "</a:tblGrid>" +
      "<a:tr h=\"" + rh + "\">" + columns.map(function(c, ci) { return tc(c, { b: true, color: "FFFFFF", fill: P, algn: align[ci] }); }).join("") + "</a:tr>" + rows.map(function(r, ri) { return "<a:tr h=\"" + rh + "\">" + columns.map(function(c, ci) { return tc(r[ci] || "", { fill: ri % 2 ? "F4F5F7" : "FFFFFF", algn: align[ci], url: (function(lk) { return Array.isArray(lk) && lk[0] === ci && agDocLinkOk(lk[1]) ? lk[1] : null; })((Array.isArray(links) ? links : [])[ri]) /* CMA-MLS-LINK */ }); }).join("") + "</a:tr>"; }).join("") + "</a:tbl></a:graphicData></a:graphic></p:graphicFrame>"; };
  const chrome = function(rels, title) { let s = "<p:sp><p:nvSpPr><p:cNvPr id=\"" + (++sid) + "\" name=\"Bar\"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"" + SW + "\" cy=\"" + Math.round(0.08 * IN) + "\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val=\"" + P + "\"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>";
    if (logo) s += pic(rels, logo, SW - MX - 1.3 * IN, 0.25 * IN, 1.3 * IN, 0.45 * IN, "logo"); else s += shape(SW - MX - 3 * IN, 0.2 * IN, 3 * IN, 0.5 * IN, null, parag(facts.brand, { sz: 1200, b: true, color: P, algn: "r" }), { anchor: "ctr" });
    if (title) s += shape(MX, 0.3 * IN, SW - 2 * MX - 1.5 * IN, 0.9 * IN, null, parag(title, { sz: 2800, b: true, color: P, font: hf }), { anchor: "b", ins: 0 });
    s += shape(MX, 1.3 * IN, SW - 2 * MX, 12700, AC, "", { ins: 0 });
    s += shape(MX, SH - 0.5 * IN, SW - 2 * MX, 0.35 * IN, null, parag(facts.agent + (facts.brokerage ? " · " + facts.brokerage : "") + " · " + (spec.date || facts.date), { sz: 1000, color: MU }), { anchor: "ctr", ins: 0 });
    return s; };
  /* title slide */
  { const rels = []; let s = shape(0, 0, SW * 0.56, SH, P, parag(spec.title, { sz: 4000, b: true, color: "FFFFFF", font: hf }) + (spec.subtitle ? parag(spec.subtitle, { sz: 2000, color: "FFFFFF", spc: 1200 }) : ""), { anchor: "ctr", ins: Math.round(0.7 * IN) });
    if (logo) s += pic(rels, logo, SW * 0.56 + 0.7 * IN, 0.7 * IN, 2.6 * IN, 1.1 * IN, "logo"); else s += shape(SW * 0.56 + 0.5 * IN, 0.6 * IN, SW * 0.44 - IN, 0.8 * IN, null, parag(facts.brand, { sz: 2000, b: true, color: P, font: hf }), { anchor: "ctr" });
    s += shape(SW * 0.56 + 0.5 * IN, SH - 2.6 * IN, SW * 0.44 - IN, 2 * IN, null, (spec.client ? parag("Prepared for " + spec.client, { sz: 1600, b: true }) : "") + parag("Prepared by " + facts.agent, { sz: 1400, color: MU }) + (facts.brokerage ? parag(facts.brokerage, { sz: 1400, color: MU }) : "") + parag(spec.date || facts.date, { sz: 1400, color: MU }), { anchor: "b" });
    slides.push({ xml: s, rels: rels }); }
  /* content slides: each section is one or more slides */
  const units = function(b) { return b.type === "bullets" || b.type === "numbers" ? Math.ceil(b.items.length / 2) : b.type === "table" ? Math.min(8, b.rows.length + 1) : b.type === "kpis" ? 2 : b.type === "bar" ? Math.ceil(b.rows.length / 2) + 1 : b.type === "image" ? 6 : b.type === "p" ? Math.ceil(b.text.length / 160) : 1; };
  spec.sections.forEach(function(sec) {
    let groups = [], cur = [], load = 0;
    sec.blocks.forEach(function(b) { if (b.type === "pagebreak") { if (cur.length) groups.push(cur); cur = []; load = 0; return; } const u = units(b); if (cur.length && load + u > 9) { groups.push(cur); cur = []; load = 0; } cur.push(b); load += u; });
    if (cur.length || !groups.length) groups.push(cur);
    groups.forEach(function(blocks, gi) {
      const rels = []; let s = chrome(rels, sec.heading + (gi > 0 ? " (" + (gi + 1) + ")" : "")); let y = 1.55 * IN; const left = MX, width = SW - 2 * MX;
      blocks.forEach(function(b) {
        if (b.type === "p") { const h = Math.max(0.5, Math.ceil(b.text.length / 150) * 0.42) * IN; s += shape(left, y, width, h, null, parag(b.text, { sz: 1600 }), { ins: 0 }); y += h + 0.1 * IN; }
        else if (b.type === "h") { s += shape(left, y, width, 0.45 * IN, null, parag(b.text, { sz: 2000, b: true, font: hf }), { ins: 0, anchor: "b" }); y += 0.5 * IN; }
        else if (b.type === "bullets" || b.type === "numbers") { const h = Math.min(SH - y - 0.6 * IN, b.items.length * 0.44 * IN + 0.2 * IN); s += shape(left, y, width, h, null, b.items.map(function(it, i) { return parag(it, { sz: b.items.length > 7 ? 1400 : 1700, bullet: b.type === "numbers" ? (i + 1) + "." : true, spc: 600 }); }).join(""), { ins: 0, fit: true }); y += h + 0.1 * IN; }
        else if (b.type === "quote") { s += shape(left, y, 0.08 * IN, 0.9 * IN, AC, "", { ins: 0 }); s += shape(left + 0.25 * IN, y, width - 0.25 * IN, 0.9 * IN, null, parag(b.text, { sz: 1800, i: true }), { ins: 0, anchor: "ctr" }); y += IN; }
        else if (b.type === "note") { s += shape(left, y, width, 0.5 * IN, null, parag(b.text, { sz: 1100, color: MU }), { ins: 0 }); y += 0.55 * IN; }
        else if (b.type === "kpis") { const per = Math.min(4, b.items.length), bw = (width - (per - 1) * 0.2 * IN) / per; let i = 0; while (i < b.items.length) { b.items.slice(i, i + per).forEach(function(k, j) { const x = left + j * (bw + 0.2 * IN); s += shape(x, y, bw, 1.2 * IN, SURF, parag(k.value, { sz: 2800, b: true, color: P }) + parag(k.label, { sz: 1200, color: MU }), { anchor: "ctr" }); s += shape(x, y, 0.06 * IN, 1.2 * IN, P, "", { ins: 0 }); }); y += 1.4 * IN; i += per; } }
        else if (b.type === "table") { const rows = b.rows.slice(0, 10); s += tableXml(left, y, width, b.columns, rows, rows.length > 6 || b.columns.length > 5 ? 1000 : 1200, rels, b.links) /* CMA-MLS-LINK */; y += (rows.length + 1) * 0.36 * IN + 0.2 * IN; }
        else if (b.type === "bar") { const mx = Math.max.apply(null, b.rows.map(function(r) { return Math.abs(r.value); }).concat([1])); if (b.title) { s += shape(left, y, width, 0.4 * IN, null, parag(b.title, { sz: 1400, b: true }), { ins: 0, anchor: "b" }); y += 0.45 * IN; }
          b.rows.slice(0, 10).forEach(function(r) { const lw = 2.4 * IN, bwMax = width - lw - 1.4 * IN, bw = Math.max(36000, bwMax * Math.abs(r.value) / mx); s += shape(left, y, lw, 0.3 * IN, null, parag(r.label, { sz: 1100 }), { ins: 0, anchor: "ctr" }); s += shape(left + lw, y + 0.06 * IN, bw, 0.18 * IN, P, "", { ins: 0 }); s += shape(left + lw + bw + 0.08 * IN, y, 1.3 * IN, 0.3 * IN, null, parag(r.text || (b.money ? agDocFmtMoney(r.value) : String(r.value)), { sz: 1100, b: true }), { ins: 0, anchor: "ctr" }); y += 0.34 * IN; }); y += 0.1 * IN; }
        else if (b.type === "image") { const im = images && images[b.url]; if (im) { const maxH = Math.max(1.5 * IN, SH - y - 0.9 * IN); s += pic(rels, im, left, y, width, maxH, "img" + (imgN + 1)); const sc = Math.min(width / im.w, maxH / im.h); y += im.h * sc + 0.1 * IN; if (b.caption) { s += shape(left, y, width, 0.35 * IN, null, parag(b.caption, { sz: 1100, i: true, color: MU }), { ins: 0 }); y += 0.4 * IN; } } }
      });
      slides.push({ xml: s, rels: rels });
    });
  });
  /* parts */
  const NS = "xmlns:a=\"" + A + "\" xmlns:r=\"" + AG_OX_R + "\" xmlns:p=\"" + PNS + "\"";
  const tree = function(inner) { return "<p:spTree><p:nvGrpSpPr><p:cNvPr id=\"1\" name=\"\"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"0\" cy=\"0\"/><a:chOff x=\"0\" y=\"0\"/><a:chExt cx=\"0\" cy=\"0\"/></a:xfrm></p:grpSpPr>" + inner + "</p:spTree>"; };
  const entries = [];
  const theme = AG_OX_CT_HEAD + "<a:theme xmlns:a=\"" + A + "\" name=\"NRG\"><a:themeElements><a:clrScheme name=\"NRG\"><a:dk1><a:srgbClr val=\"" + INK + "\"/></a:dk1><a:lt1><a:srgbClr val=\"FFFFFF\"/></a:lt1><a:dk2><a:srgbClr val=\"" + MU + "\"/></a:dk2><a:lt2><a:srgbClr val=\"F4F5F7\"/></a:lt2><a:accent1><a:srgbClr val=\"" + P + "\"/></a:accent1><a:accent2><a:srgbClr val=\"" + AC + "\"/></a:accent2><a:accent3><a:srgbClr val=\"" + MU + "\"/></a:accent3><a:accent4><a:srgbClr val=\"" + P + "\"/></a:accent4><a:accent5><a:srgbClr val=\"" + AC + "\"/></a:accent5><a:accent6><a:srgbClr val=\"" + INK + "\"/></a:accent6><a:hlink><a:srgbClr val=\"" + P + "\"/></a:hlink><a:folHlink><a:srgbClr val=\"" + MU + "\"/></a:folHlink></a:clrScheme><a:fontScheme name=\"NRG\"><a:majorFont><a:latin typeface=\"" + hf + "\"/><a:ea typeface=\"\"/><a:cs typeface=\"\"/></a:majorFont><a:minorFont><a:latin typeface=\"" + bf + "\"/><a:ea typeface=\"\"/><a:cs typeface=\"\"/></a:minorFont></a:fontScheme><a:fmtScheme name=\"NRG\"><a:fillStyleLst><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w=\"9525\"><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill></a:ln><a:ln w=\"19050\"><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill></a:ln><a:ln w=\"28575\"><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>";
  const master = AG_OX_CT_HEAD + "<p:sldMaster " + NS + "><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val=\"FFFFFF\"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>" + tree("") + "</p:cSld><p:clrMap bg1=\"lt1\" tx1=\"dk1\" bg2=\"lt2\" tx2=\"dk2\" accent1=\"accent1\" accent2=\"accent2\" accent3=\"accent3\" accent4=\"accent4\" accent5=\"accent5\" accent6=\"accent6\" hlink=\"hlink\" folHlink=\"folHlink\"/><p:sldLayoutIdLst><p:sldLayoutId id=\"2147483649\" r:id=\"rId1\"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr><a:defRPr sz=\"2800\"/></a:lvl1pPr></p:titleStyle><p:bodyStyle><a:lvl1pPr><a:defRPr sz=\"1800\"/></a:lvl1pPr></p:bodyStyle><p:otherStyle><a:lvl1pPr><a:defRPr sz=\"1800\"/></a:lvl1pPr></p:otherStyle></p:txStyles></p:sldMaster>";
  const layout = AG_OX_CT_HEAD + "<p:sldLayout " + NS + " type=\"blank\" preserve=\"1\"><p:cSld name=\"Blank\">" + tree("") + "</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>";
  entries.push({ name: "ppt/theme/theme1.xml", data: theme }, { name: "ppt/slideMasters/slideMaster1.xml", data: master }, { name: "ppt/slideMasters/_rels/slideMaster1.xml.rels", data: agOxRels([{ id: "rId1", type: AG_OX_R + "/slideLayout", target: "../slideLayouts/slideLayout1.xml" }, { id: "rId2", type: AG_OX_R + "/theme", target: "../theme/theme1.xml" }]) },
    { name: "ppt/slideLayouts/slideLayout1.xml", data: layout }, { name: "ppt/slideLayouts/_rels/slideLayout1.xml.rels", data: agOxRels([{ id: "rId1", type: AG_OX_R + "/slideMaster", target: "../slideMasters/slideMaster1.xml" }]) });
  const overrides = []; const presRels = [{ id: "rId1", type: AG_OX_R + "/slideMaster", target: "slideMasters/slideMaster1.xml" }];
  slides.forEach(function(sl, i) {
    const n = i + 1; overrides.push("<Override PartName=\"/ppt/slides/slide" + n + ".xml\" ContentType=\"application/vnd.openxmlformats-officedocument.presentationml.slide+xml\"/>");
    entries.push({ name: "ppt/slides/slide" + n + ".xml", data: AG_OX_CT_HEAD + "<p:sld " + NS + "><p:cSld>" + tree(sl.xml) + "</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>" });
    entries.push({ name: "ppt/slides/_rels/slide" + n + ".xml.rels", data: agOxRels([{ id: "rId" + (sl.rels.length + 1), type: AG_OX_R + "/slideLayout", target: "../slideLayouts/slideLayout1.xml" }].concat(sl.rels)) });
    presRels.push({ id: "rId" + (n + 1), type: AG_OX_R + "/slide", target: "slides/slide" + n + ".xml" });
  });
  presRels.push({ id: "rId" + (slides.length + 2), type: AG_OX_R + "/theme", target: "theme/theme1.xml" });
  const pres = AG_OX_CT_HEAD + "<p:presentation " + NS + " saveSubsetFonts=\"1\"><p:sldMasterIdLst><p:sldMasterId id=\"2147483648\" r:id=\"rId1\"/></p:sldMasterIdLst><p:sldIdLst>" + slides.map(function(sl, i) { return "<p:sldId id=\"" + (256 + i) + "\" r:id=\"rId" + (i + 2) + "\"/>"; }).join("") + "</p:sldIdLst><p:sldSz cx=\"" + SW + "\" cy=\"" + SH + "\"/><p:notesSz cx=\"6858000\" cy=\"9144000\"/><p:defaultTextStyle><a:defPPr><a:defRPr lang=\"en-CA\"/></a:defPPr></p:defaultTextStyle></p:presentation>";
  entries.unshift({ name: "[Content_Types].xml", data: AG_OX_CT_HEAD + "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Default Extension=\"png\" ContentType=\"image/png\"/><Default Extension=\"jpeg\" ContentType=\"image/jpeg\"/><Override PartName=\"/ppt/presentation.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml\"/><Override PartName=\"/ppt/slideMasters/slideMaster1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml\"/><Override PartName=\"/ppt/slideLayouts/slideLayout1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml\"/><Override PartName=\"/ppt/theme/theme1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.theme+xml\"/>" + overrides.join("") + "<Override PartName=\"/docProps/core.xml\" ContentType=\"application/vnd.openxmlformats-package.core-properties+xml\"/><Override PartName=\"/docProps/app.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.extended-properties+xml\"/></Types>" },
    { name: "_rels/.rels", data: agOxRels([{ id: "rId1", type: AG_OX_R + "/officeDocument", target: "ppt/presentation.xml" }, { id: "rId2", type: "http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties", target: "docProps/core.xml" }, { id: "rId3", type: AG_OX_R + "/extended-properties", target: "docProps/app.xml" }]) },
    { name: "ppt/presentation.xml", data: pres }, { name: "ppt/_rels/presentation.xml.rels", data: agOxRels(presRels) }, { name: "docProps/core.xml", data: agOxCore(spec.title, facts.agent) }, { name: "docProps/app.xml", data: agOxApp("NRG Agent") });
  media.forEach(function(m) { entries.push({ name: "ppt/" + m.name, data: m.data }); });
  return await agZip(entries);
}

/* ---------- render + store ---------- */
async function agDocLogo(env, tenant, brand, forPdf) {
  const rec = [brand.logo, brand.mark].filter(function(r) { return r && AG_BRAND_RASTER_EXT.indexOf(agBrandExt(r.name)) >= 0 && agBrandExt(r.name) !== "gif"; })[0];
  if (!rec || !env.FILES) return null;
  try {
    const obj = await env.FILES.get(agBrandKey(tenant.id, rec.name)); if (!obj) return null;
    const bytes = new Uint8Array(await obj.arrayBuffer()); if (bytes.length > 2 * 1024 * 1024) return null;
    const j = agJpegSize(bytes); if (j) return { type: "jpeg", bytes: bytes, w: j.w, h: j.h };
    const pn = agPngSize(bytes); if (!pn) return null;
    if (!forPdf) return { type: "png", bytes: bytes, w: pn.w, h: pn.h };
    const dec = await agPngDecode(bytes); return dec ? Object.assign({ type: "png" }, dec) : null;
  } catch (e) { return null; }
}
async function agDocImages(spec) {
  /* 2026-11-24 (B4a): fetched together, so six slow photo hosts cost one 7 s timeout, not six; a photo that fails is just left out */
  const urls = [];
  spec.sections.forEach(function(sec) { sec.blocks.forEach(function(b) { if (b.type === "image" && b.url && urls.indexOf(b.url) < 0 && urls.length < AG_DOC_IMAGES_MAX) urls.push(b.url); }); });
  const got = await Promise.all(urls.map(function(u) { return agDocImage(u); }));
  const out = {}; urls.forEach(function(u, i) { if (got[i]) out[u] = got[i]; });
  return out;
}
async function agDocBytes(env, tenant, user, spec, format) {
  const brand = agBrand(tenant), facts = agDocFacts(user, brand);
  if (format === "html") return new TextEncoder().encode(agDocHtml(spec, brand, facts, brand.logo ? brand.logo.url : brand.mark ? brand.mark.url : null));
  const images = await agDocImages(spec);
  const logo = await agDocLogo(env, tenant, brand, format === "pdf");
  if (format === "pdf") return await agDocPdf(spec, brand, facts, images, logo);
  if (format === "docx") return await agDocDocx(spec, brand, facts, images, logo);
  return await agDocPptx(spec, brand, facts, images, logo);
}
function agDocFileName(title, format) { return (String(title || "document").replace(/[^A-Za-z0-9 _-]+/g, "").trim().replace(/\s+/g, "-").slice(0, 60) || "document") + "." + format; }
async function agDocStore(env, tenant, user, d) {
  if (!env.FILES) throw new Error("File storage isn't available right now.");
  const key = "docs/" + tenant.id + "/" + user.id + "/" + agRandomHex(8) + "." + d.format;
  await env.FILES.put(key, d.bytes, { httpMetadata: { contentType: AG_DOC_FORMATS[d.format] } });
  const r = await env.DB.prepare("INSERT INTO ag_documents (tenant_id, user_id, client_id, kind, title, format, key, size, spec_json, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)").bind(tenant.id, user.id, d.client_id || null, d.kind, d.title, d.format, key, d.bytes.length, JSON.stringify(d.spec), agNow()).run();
  return await agDocRow(env, user, r.meta.last_row_id);
}
async function agDocRow(env, user, id) {
  const r = await env.DB.prepare("SELECT d.*, c.name AS client_name FROM ag_documents d LEFT JOIN ag_clients c ON c.id = d.client_id WHERE d.id = ? AND d.user_id = ?").bind(id, user.id).first();
  return r ? agDocPublic(r) : null;
}
function agDocPublic(r) { return { id: r.id, title: r.title, kind: r.kind, format: r.format, size: r.size, client: r.client_name || null, client_id: r.client_id || null, created_at: r.created_at, version: r.version || null, parent_id: r.parent_id || null, url: "/api/documents/" + r.id + "/file", download: "/api/documents/" + r.id + "/file?dl=1", name: agDocFileName(r.title, r.format) }; }
async function agDocList(env, user, clientId, q) {
  const rows = ((await (clientId ? env.DB.prepare("SELECT d.*, c.name AS client_name FROM ag_documents d LEFT JOIN ag_clients c ON c.id = d.client_id WHERE d.user_id = ? AND d.client_id = ? ORDER BY d.id DESC LIMIT 50").bind(user.id, clientId)
    : q ? env.DB.prepare("SELECT d.*, c.name AS client_name FROM ag_documents d LEFT JOIN ag_clients c ON c.id = d.client_id WHERE d.user_id = ? AND (d.title LIKE ? OR c.name LIKE ? OR d.kind LIKE ?) ORDER BY d.id DESC LIMIT 50").bind(user.id, "%" + q + "%", "%" + q + "%", "%" + q + "%")
    : env.DB.prepare("SELECT d.*, c.name AS client_name FROM ag_documents d LEFT JOIN ag_clients c ON c.id = d.client_id WHERE d.user_id = ? ORDER BY d.id DESC LIMIT 50").bind(user.id)).all()).results) || [];
  return rows.map(agDocPublic);
}
async function agDocCapOk(env, user) { const n = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_documents WHERE user_id = ? AND created_at >= ?").bind(user.id, agNow().slice(0, 10) + "T00:00:00.000Z").first(); return !n || n.c < AG_DOC_PER_DAY; }
/* Attachment for Graph sendMail from a stored document (used by agAttachmentsFor when the draft carries {doc: id}). */
async function agDocAttachment(env, user, id) {
  const r = await env.DB.prepare("SELECT * FROM ag_documents WHERE id = ? AND user_id = ?").bind(id, user.id).first();
  if (!r || !env.FILES) return null;
  const obj = await env.FILES.get(r.key); if (!obj) return null;
  const bytes = new Uint8Array(await obj.arrayBuffer());
  return { name: agDocFileName(r.title, r.format), contentType: AG_DOC_FORMATS[r.format] || "application/octet-stream", bytes: bytes, size: bytes.length, title: r.title };
}
async function agDocPurge(env, prefix) {
  if (!env.FILES || !env.FILES.list) return 0;
  let n = 0, cursor;
  do { const page = await env.FILES.list({ prefix: prefix, cursor: cursor }); for (let i = 0; i < (page.objects || []).length; i++) { await env.FILES.delete(page.objects[i].key); n++; } cursor = page.truncated ? page.cursor : null; } while (cursor);
  return n;
}

/* ---------- create_document: Sonnet writes the spec from a brief ---------- */
/* B3 (2026-11-24, ai-model SPEC.md): listing facts come from the feed, never from the writer's memory. Sources in order, first wins:
   feed lookups of mls_numbers / addresses, then listings on screen in this conversation (user._listings: this turn's search_listings + the
   listings cards of the last 24 messages within 14 days). */
const AG_DOC_LOOKUPS_MAX = 6; /* feed lookups per document (2 calls each) */
const AG_DOC_LISTINGS_MAX = 20;
const AG_ADDR_SKIP = /^(bed|bedroom|bedrooms|bath|bathroom|bathrooms|storey|storeys|story|car|cars|year|years|month|months|day|days|week|weeks|km|sq|square|percent|minute|minutes|hour|hours|page|pages|section|sections|listing|listings|home|homes|unit|units|of|to|or|and)\b/;
function agDocListingFacts(l) { return { mls: l.mls || null, address: l.address || null, city: l.city || null, area: l.area || null, status: l.status_text || l.status || null, price: l.price || null, sold_price: l.sold_price || null, sold_date: l.sold_date || null, beds: l.beds, baths: l.baths, sqft: l.sqft || null, type: l.type || null, dom: l.dom, listed: l.listed || null, url: l.url || null }; }
async function agDocListings(env, tenant, user, input, text) {
  const pool = (user._listings || []).slice(), want = [], out = [], unresolved = [], seen = {};
  (Array.isArray(input.mls_numbers) ? input.mls_numbers : []).forEach(function(m) { if (agClip(m, 20)) want.push({ mls: agClip(m, 20).toUpperCase(), named: true }); });
  (Array.isArray(input.addresses) ? input.addresses : []).forEach(function(a) { if (agClip(a, 160)) want.push({ address: agClip(a, 160), named: true }); });
  (String(text || "").match(/\b[A-Z]\d{7,8}\b/g) || []).forEach(function(m) { want.push({ mls: m }); });
  const norm = " " + String(text || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ") + " ";
  pool.forEach(function(l) { const k = agStreetKey(l.address); if (k.num && k.name && norm.indexOf(" " + k.num + " " + k.name + " ") >= 0) want.push({ seen: l }); });
  /* deviation from SPEC (tech): street addresses written in the brief itself ("compare 108 Escarpment, 123 Meadowbreeze Drive and 364 Andalusian")
     are looked up too, inside the same lookup cap, in case the model didn't pass them in addresses */
  String(text || "").split(/,|;|\n|\band\b|\bvs\.?|\bversus\b|&/i).forEach(function(seg) { const t = seg.trim().replace(/^(compare|comparing|between|of|for|on|at)\s+/i, ""); const m = /^(\d{1,5}[A-Za-z]?)\s+([A-Za-z][A-Za-z' .-]{1,40})$/.exec(t); if (m && t.split(/\s+/).length <= 6 && !AG_ADDR_SKIP.test(m[2].toLowerCase())) want.push({ address: t }); });
  let conn = null, lookups = 0;
  const canFeed = !(user._access && user._access.mls === false);
  for (let i = 0; i < want.length; i++) {
    const w = want[i]; let l = w.seen || null;
    if (!l && w.mls) l = pool.filter(function(x) { return x.mls && (x.mls.toUpperCase() === w.mls || x.mls.toUpperCase().slice(1) === w.mls); })[0] || null;
    if (!l && w.address) { const k = agStreetKey(w.address); l = pool.filter(function(x) { return agSameAddress(agStreetKey(x.address), k); })[0] || null; }
    if (!l && canFeed && lookups < AG_DOC_LOOKUPS_MAX) {
      if (conn === null) conn = (await agFeedConn(env, tenant)) || false;
      if (conn) { lookups++; try { const r = await agFeedLookup(conn, w.mls || w.address, { budget: { spent: 0, max: 2 } }); if (r.row) l = agListingSimple(r.row, conn.meta || {}); } catch (e) { l = null; } }
    }
    const key = l ? (l.mls || l.address) : null;
    if (l && !seen[key]) { seen[key] = true; out.push(l); }
    if (!l && w.named) unresolved.push(w.mls || w.address);
  }
  if (!out.length && /\b(these|those|them|above)\b|\bthe (two|three|four|five|homes|listings|houses)\b|\bfrom (the|my|your) list\b/i.test(String(text || ""))) (user._lastListings || pool).slice(0, 12).forEach(function(l) { const key = l.mls || l.address; if (!seen[key]) { seen[key] = true; out.push(l); } });
  return { listings: out.slice(0, AG_DOC_LISTINGS_MAX).map(agDocListingFacts), unresolved: unresolved, lookups: lookups };
}
const AG_DOC_SYSTEM = "You write the full content of a professional document for a Canadian real estate professional, in their voice, as ONE JSON object and nothing else (no markdown fences):\n" +
  "{\"title\", \"subtitle\" (optional, short), \"sections\": [{\"heading\", \"blocks\": [block...]}]}\n" +
  "Block types: {\"type\":\"p\",\"text\"} paragraph; {\"type\":\"h\",\"text\"} sub-heading; {\"type\":\"bullets\",\"items\":[...]}; {\"type\":\"numbers\",\"items\":[...]}; {\"type\":\"table\",\"columns\":[...],\"rows\":[[...],...]} (up to 6 columns, cells are short strings); {\"type\":\"kpis\",\"items\":[{\"label\",\"value\"}]} (2 to 4 headline numbers); {\"type\":\"quote\",\"text\"}; {\"type\":\"note\",\"text\"} small print; {\"type\":\"bar\",\"title\",\"rows\":[{\"label\",\"value\"(number),\"text\"(optional display)}],\"money\":true|false} simple bar chart.\n" +
  "Rules: plain, warm, specific, no hype and no exclamation marks; Canadian spelling and CAD; FACTS: the input may hold facts.listings, MLS® listings from the agent's feed (list price, sold price and date, bedrooms, bathrooms, type, district, days on market, MLS® number, status). Those values are authoritative: copy them exactly as given (prices as $724,900, bathrooms as given, type as written, e.g. Att/Row/Townhouse) and never write a placeholder for any of them. Use the brief and about_the_agent for everything else. Never invent prices, statistics, addresses, names, measurements or legal facts: when a fact the document needs is in none of these, write a placeholder like [confirm: 2025 sale price] in that spot only. In a comparison table, leave out a column no listing has a value for (square footage is rarely in this feed) and write n/a in a cell when only some listings lack the value. When facts.unresolved names a home, say once, plainly, that its details weren't found in the MLS® feed, and use the brief's facts for it if any. Show MLS® numbers as given. respect CASL, PIPEDA and RECO/TRESA; recommend the client's lawyer, lender or accountant for legal, mortgage and tax matters. " +
  "LENGTH short = 2–3 sections, medium = 4–6, long = 7–10. FORMAT pdf/docx: flowing prose with headings, bullets where they help, a table or kpis when there are numbers. FORMAT pptx: every section is ONE slide: a heading of a few words and 3 to 6 short bullets, or one table/kpis block; no paragraphs longer than two sentences; 6 to 12 sections. Letters: one section, greeting line as the first paragraph, sign-off paragraph with the agent's first name last. Checklists: numbered or bulleted items grouped under headings.";
async function agDocCreate(env, tenant, user, input) {
  const format = AG_DOC_FORMATS[input.format] ? input.format : "pdf", kind = AG_DOC_KINDS.indexOf(input.kind) >= 0 ? input.kind : (format === "pptx" ? "presentation" : "report");
  const brief = agClip(input.brief, 4000), title = agClip(input.title, 160);
  if (!brief && !title) return { error: "Say what the document should be about." };
  if (!env.ANTHROPIC_API_KEY) return { error: "The writer isn't available right now." };
  if (!(await agDocCapOk(env, user))) return { error: "That's " + AG_DOC_PER_DAY + " documents today; more tomorrow." };
  const client = input.client_name ? await agFindClient(env, user.id, input.client_name) : null;
  const brand = agBrand(tenant), facts = agDocFacts(user, brand);
  const mem = ((await env.DB.prepare("SELECT text FROM ag_memory WHERE user_id = ? ORDER BY id DESC LIMIT 12").bind(user.id).all()).results) || [];
  let lf = { listings: [], unresolved: [] };
  try { lf = await agDocListings(env, tenant, user, input, title + "\n" + brief); } catch (e) { await agLog(env, user.id, "document_error", "listing facts: " + agClip(String(e && e.message || e), 160)); }
  const ask = { kind: kind, format: format, title: title || null, length: ["short", "medium", "long"].indexOf(input.length) >= 0 ? input.length : "medium", brief: brief, date: facts.date,
    facts: lf.listings.length || lf.unresolved.length ? { listings: lf.listings, unresolved: lf.unresolved } : undefined,
    agent: { name: user.name || "", brokerage: user.brokerage || "", email: user.email, business: brand.name, tagline: brand.tagline || "", voice: brand.voice || "" },
    client: client ? { name: client.name, kind: client.kind, stage: client.stage, areas: client.areas, budget: client.budget, details: agClip(client.details, 600) } : (input.client_name ? { name: agClip(input.client_name, 120) } : null),
    about_the_agent: mem.map(function(m) { return m.text; }) };
  let res, spec = null;
  try {
    res = await callClaudeModel(env, AG_DOC_MODEL, AG_DOC_SYSTEM, [{ role: "user", content: JSON.stringify(ask) }], ask.length === "long" ? 9000 : 6000, { thinking: { type: "between_tools" }, effort: "medium" } /* Sonnet 5.5 refuses thinking "disabled"; between_tools is its off switch (same as AG_CHAT_CONFIGS.sonnet55) */);
    await agJobUsage(env, user.id, "document", res);
    const m = /\{[\s\S]*\}/.exec(res.text || ""); let j = null; try { j = m ? JSON.parse(m[0]) : null; } catch (e) { j = null; }
    spec = agDocSpecClean(j, title);
    if (!spec && res.truncated) return { error: "That document ran too long for one go; ask for a shorter one, or split it in two." };
  } catch (e) { await agLog(env, user.id, "document_error", agClip(String(e && e.message || e), 200)); return { error: "The writer couldn't finish: " + agClip(String(e && e.message || e), 120) }; }
  if (!spec) { await agLog(env, user.id, "document_error", "unusable spec: " + agClip(res && res.text, 200)); return { error: "The writer's answer couldn't be used this time; try once more with a line or two more detail." }; }
  if (title) spec.title = title;
  spec.client = client ? client.name : (ask.client ? ask.client.name : ""); spec.date = facts.date;
  const bytes = await agDocBytes(env, tenant, user, spec, format);
  const doc = await agDocStore(env, tenant, user, { title: spec.title, kind: kind, format: format, client_id: client ? client.id : null, spec: spec, bytes: bytes });
  await agLog(env, user.id, "document", kind + "/" + format + " " + spec.title + " " + bytes.length + (lf.listings.length ? " · " + lf.listings.length + " listings from the feed" : ""));
  return { ok: true, doc: doc, spec: spec, listings_used: lf.listings.length ? lf.listings.map(function(l) { return l.address + (l.mls ? " (" + l.mls + ")" : ""); }) : null, unresolved: lf.unresolved };
}
async function agDocConvert(env, tenant, user, id, format) {
  const r = await env.DB.prepare("SELECT * FROM ag_documents WHERE id = ? AND user_id = ?").bind(id, user.id).first();
  if (!r) return { error: "That document isn't yours or no longer exists." };
  if (!AG_DOC_FORMATS[format]) return { error: "Formats: pdf, docx, pptx, html." };
  let spec = null; try { spec = r.spec_json ? JSON.parse(r.spec_json) : null; } catch (e) { spec = null; }
  if (!spec) return { error: "That document can't be converted (no source)." };
  /* QA S3 (2026-11-29): a converted CMA stays in its version chain (same version and parent; the root set when it was the first version) */
  const chain = r.kind === "cma" && spec._cma ? { root: spec._cma.root || r.root_id || r.id, version: r.version || 1, parent: r.parent_id || null } : null;
  if (chain) { spec._cma.root = chain.root; await agCmaEnsureCols(env); }
  const bytes = await agDocBytes(env, tenant, user, spec, format);
  const doc = await agDocStore(env, tenant, user, { title: r.title, kind: r.kind, format: format, client_id: r.client_id, spec: spec, bytes: bytes });
  if (chain) {
    const k = await env.DB.prepare("SELECT key FROM ag_documents WHERE id = ?").bind(doc.id).first();
    if (!(await agDocClaimVersion(env, user, doc.id, k && k.key, chain.root, chain.version, chain.parent))) {
      const had = await env.DB.prepare("SELECT id FROM ag_documents WHERE user_id = ? AND root_id = ? AND version = ? AND format = ?").bind(user.id, chain.root, chain.version, format).first();
      return had ? { ok: true, doc: await agDocRow(env, user, had.id), existing: true } : { error: "That version was just converted; open it from Documents." };
    }
    return { ok: true, doc: await agDocRow(env, user, doc.id) };
  }
  return { ok: true, doc: doc };
}

/* ---------- cma_report: comparables chosen in code, the same way every time (2026-11-24, Narges B1) ----------
   Rules = ai-model's spec (nrg-ai/evals/accuracy-2026-11-23/SPEC.md, reference cma_rank_reference.mjs, 16 self-checks): locate the subject in
   the feed (any status, leases included) or on the map; one Closed fetch per class pass in a 4 km box (then the district / preset area only
   when needed); rings 1, 2, 4 km, district, area; strict order same street > ring > |beds| > |baths| > newest sale > distance > MLS® number;
   same-street sales of the last 24 months always shown (older than the window: flagged, out of the stats). The model's `area` is a hint only. */
const AG_CMA_RULES = { RINGS_KM: [1, 2, 4], MIN_COMPS: 6, TARGET: 10, MIN_FOR_RANGE: 3, BEDS_TOLERANCE: [1, 2], MONTHS_DEFAULT: 6, MONTHS_RETRY: 12, SAME_STREET_MAX: 4, SAME_STREET_MONTHS: 24 };
const AG_CMA_FETCH_PAGES = 5;
const AG_CMA_NARRATIVE_MS = 25000; /* B4a: the narrative is optional; past this the report uses its plain-text paragraphs */
function agMedian(a) { if (!a.length) return 0; const s = a.slice().sort(function(x, y) { return x - y; }); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
function agPct(a, p) { if (!a.length) return 0; const s = a.slice().sort(function(x, y) { return x - y; }); const i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); }
function agRound(n, step) { return Math.round(n / step) * step; }
/* Street matching (QA 2026-11-24): one normaliser for the whole app, agStreetKey in b0_agent_app.js (Pvt/Pv/Private, directional suffixes,
   "Unit 5, 251 Tofino Private" and "5-251 Tofino Private" = number 251 on Tofino Private). */
function agCmaParseAddress(text) { const k = agStreetKey(text); return { number: k.num, street: k.name ? k : null }; }
function agCmaRowKey(p) { const ad = p.address || {}; return agStreetKey(ad.full || [ad.streetNumberText || ad.streetNumber, ad.streetName].filter(Boolean).join(" ")); }
function agCmaRowNumber(p) { return agCmaRowKey(p).num; }
function agCmaRowSameStreet(p, street) { return !!street && agSameStreet(agCmaRowKey(p), street); }
function agSoldDay(p) { const t = agSaleDate(p); return t ? new Date(t).toISOString().slice(0, 10) : null; }
function agCmaGroup(p) {
  const pr = p.property || {}, t = String(pr.subTypeText || "").toLowerCase(), st = String(pr.subType || "");
  if (st === "UnimprovedLand" || /vacant land/.test(t)) return "land";
  if (st === "Townhouse" || /town|row/.test(t)) return "town";
  if (st === "Duplex" || st === "Triplex" || /duplex|triplex|fourplex|multi/.test(t)) return "multi";
  if (/semi/.test(t)) return "semi";
  if (pr.type === "CND" || /condo apartment|apartment/.test(t)) return "condo";
  return "detached";
}
function agCmaGroupFromType(t) { t = String(t || "").toLowerCase(); if (!t || t === "any") return null; if (/town|row/.test(t)) return "town"; if (/condo|apart/.test(t)) return "condo"; if (/semi/.test(t)) return "semi"; if (/land|lot/.test(t)) return "land"; if (/multi|duplex|triplex/.test(t)) return "multi"; return "detached"; }
const AG_CMA_GROUP_LABEL = { town: "townhouse", condo: "condo apartment", semi: "semi-detached", detached: "detached", land: "vacant land", multi: "multi-family" };
function agCmaPasses(group) {
  if (group === "town") return [{ type: "RES", subtype: "Townhouse" }, { type: "CND", subtype: "Townhouse" }];
  if (group === "condo") return [{ type: "CND" }];
  if (group === "land") return [{ type: "RES", subtype: "UnimprovedLand" }];
  if (group === "multi") return [{ type: "RES", subtype: "Duplex" }, { type: "RES", subtype: "Triplex" }];
  if (group === "detached" || group === "semi") return [{ type: "RES", subtype: "SingleFamilyResidence" }]; /* the group test splits them */
  return [{ type: "RES" }, { type: "CND" }];
}
function agCmaBeds(p) { const b = (p.property || {}).bedrooms; return b == null ? null : Number(b); }
function agCmaBaths(p) { const pr = p.property || {}; const n = (Number(pr.bathsFull) || 0) + 0.5 * (Number(pr.bathsHalf) || 0); return n || null; }
function agCmaDistrictCode(p) { return (/^(\d{4})\b/.exec(String((p.mls || {}).area || "")) || [])[1] || null; }
function agCmaDistrictName(d) { return String(d || "the subject's district").replace(/^\d{4}\s*-\s*/, ""); }
/* The subject among the lookup rows: exact number + street; a sale record beats a lease record, then the newest. */
function agCmaLocate(rows, address) {
  const want = agCmaParseAddress(address);
  if (!want.number || !want.street) return null;
  const hits = (rows || []).filter(function(p) { return agCmaRowNumber(p) === want.number && agCmaRowSameStreet(p, want.street) && p.geo && p.geo.lat && p.geo.lng; });
  if (!hits.length) return null;
  hits.sort(function(a, b) { return (agFeedIsLease(a) ? 1 : 0) - (agFeedIsLease(b) ? 1 : 0) || String(b.modified || "").localeCompare(String(a.modified || "")) || String(a.listingId).localeCompare(String(b.listingId)); });
  const p = hits[0];
  return { mls: p.listingId || null, mls_id: p.mlsId != null ? String(p.mlsId) : null, lat: Number(p.geo.lat), lng: Number(p.geo.lng), district: (p.mls || {}).area || null, district_code: agCmaDistrictCode(p), street: want.street,
    group: agCmaGroup(p), beds: agCmaBeds(p), baths: agCmaBaths(p), sqft: Number((p.property || {}).area) || null, type_text: (p.property || {}).subTypeText || null, from_lease: agFeedIsLease(p), status: (p.mls || {}).status || null, f: agCmaFacts(p) /* CMA-ADJUST */ };
}
/* Rank and pick (ai-model reference agCmaPick; a subject without a point is ranked inside its district / area only). */
function agCmaPick(subject, rows, opts) {
  const R = AG_CMA_RULES, today = (opts && opts.today) || new Date().toISOString().slice(0, 10);
  const areaTest = (opts && opts.areaTest) || function() { return false; };
  const mDefault = (opts && opts.months) || R.MONTHS_DEFAULT, mRetry = Math.max(R.MONTHS_RETRY, mDefault);
  const hasPoint = subject.lat != null && subject.lng != null;
  const radius = hasPoint && opts && Number(opts.radius_km) > 0 ? Number(opts.radius_km) : null; /* cma_revise set_radius_km: one ring, never widened */
  const seen = {}, pool = [];
  (rows || []).forEach(function(p) {
    const key = String(p.listingId || p.mlsId); if (seen[key]) return; seen[key] = true;
    if (String((p.mls || {}).status) !== "Closed" || agFeedIsLease(p)) return;
    if (subject.mls && p.listingId === subject.mls) return;
    if (subject.group && agCmaGroup(p) !== subject.group) return;
    if (!subject.group && agCmaGroup(p) === "land") return; /* QA 2026-11-24: a home of unknown type is never compared with vacant land */
    if (subject.number && agCmaRowNumber(p) === subject.number && agCmaRowSameStreet(p, subject.street)) return; /* never the subject itself */
    const price = Number((p.sales || {}).closePrice) || Number(p.listPrice) || 0; if (!price) return;
    const sold = agSoldDay(p); if (!sold) return;
    const g = p.geo || {};
    if (hasPoint && !g.lat) return;
    const km = hasPoint ? agKm(subject.lat, subject.lng, Number(g.lat), Number(g.lng)) : null;
    const sameStreet = agCmaRowSameStreet(p, subject.street);
    const inDistrict = subject.district_code && agCmaDistrictCode(p) === subject.district_code;
    const ring = radius ? (km != null && km <= radius ? 0 : 9) : km != null && km <= R.RINGS_KM[0] ? 0 : km != null && km <= R.RINGS_KM[1] ? 1 : km != null && km <= R.RINGS_KM[2] ? 2 : inDistrict ? 3 : areaTest(p) ? 4 : sameStreet ? 4 : 9;
    if (ring === 9) return;
    const f = agCmaFacts(p); /* CMA-ADJUST */
    pool.push({ p: p, f: f, sd: subject.storeys != null && f.storeys != null ? Math.abs(f.storeys - subject.storeys) : 0, cd: subject.cond != null ? Math.abs((f.cond || 0) - subject.cond) : 0, mls: String(p.listingId || ""), km: km == null ? null : Math.round(km * 100) / 100, ring: ring, same_street: sameStreet, sold: sold, price: price,
      bd: subject.beds != null && agCmaBeds(p) != null ? Math.abs(agCmaBeds(p) - subject.beds) : 0, bt: subject.baths != null && agCmaBaths(p) != null ? Math.abs(agCmaBaths(p) - subject.baths) : 0 });
  });
  const monthsAgo = function(m) { const d = new Date(today + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - Math.round(m * 30.4)); return d.toISOString().slice(0, 10); };
  const order = function(a, b) { return (b.same_street - a.same_street) || (a.ring - b.ring) || (a.bd - b.bd) || (a.sd - b.sd) || (a.bt - b.bt) || (a.cd - b.cd) /* CMA-ADJUST */ || b.sold.localeCompare(a.sold) || ((a.km == null ? 0 : a.km) - (b.km == null ? 0 : b.km)) || a.mls.localeCompare(b.mls); };
  const attempt = function(m, tol) {
    const since = monthsAgo(m), sinceStreet = monthsAgo(R.SAME_STREET_MONTHS);
    const elig = pool.filter(function(c) { return c.sold >= since && c.bd <= tol; });
    let reach = radius ? 0 : 4;
    for (let r = hasPoint ? 0 : 3; r <= 4 && !radius; r++) { if (elig.filter(function(c) { return c.ring <= r; }).length >= R.MIN_COMPS) { reach = r; break; } }
    const inReach = elig.filter(function(c) { return c.ring <= reach; }).sort(order);
    const street = pool.filter(function(c) { return c.same_street && c.sold >= sinceStreet && c.bd <= R.BEDS_TOLERANCE[1]; }).sort(order).slice(0, R.SAME_STREET_MAX);
    const rest = inReach.filter(function(c) { return !c.same_street; });
    const picked = street.concat(rest).slice(0, Math.max(R.TARGET, street.length));
    picked.forEach(function(c) { c.in_window = c.sold >= since; });
    return { months: m, beds_tolerance: tol, reach: reach, eligible: elig.length, comps: picked };
  };
  let out = null;
  const tries = [[mDefault, R.BEDS_TOLERANCE[0]], [mDefault, R.BEDS_TOLERANCE[1]]].concat(opts && opts.strict_months ? [] : [[mRetry, R.BEDS_TOLERANCE[1]]]); /* an agent-set window is never widened */
  const good = function(o) { const w = o.comps.filter(function(c) { return c.in_window; }); return w.length >= R.MIN_COMPS && (subject.storeys == null || !AG_CMA_ADJ.MATCH_MIN || w.filter(function(c) { return c.sd <= 0.5; }).length >= AG_CMA_ADJ.MATCH_MIN); }; /* CMA-ADJUST */
  for (let i = 0; i < tries.length; i++) { out = attempt(tries[i][0], tries[i][1]); if (good(out)) break; }
  const labels = ["within 1 km", "within 2 km", "within 4 km", "in " + agCmaDistrictName(subject.district), (opts && opts.areaLabel ? "across " + opts.areaLabel : "in the wider area")];
  out.reach_label = radius ? "within " + agCmaKmText(radius) + " km" : labels[out.reach];
  out.stats_comps = out.comps.filter(function(c) { return c.in_window; });
  out.enough_for_range = out.stats_comps.length >= R.MIN_FOR_RANGE;
  out.same_street = out.comps.filter(function(c) { return c.same_street; }).length;
  return out;
}
/* Google Geocoding for a subject the feed doesn't have; street-level answers only (a city-wide point would be worse than none). */
/* CMA-QUALITY A (2026-12-14): Google first, then OpenStreetMap (house-number answers only), never a silent failure: every refusal is
   returned in errors[] and logged by the caller (Brookbend: Google said REQUEST_DENIED for weeks and nobody saw it). */
async function agGeocode(env, address, preset) {
  const errors = [], b = preset && preset.bounds;
  const inside = function(lat, lng) { return !(b && (lat > b.north || lat < b.south || lng > b.east || lng < b.west)); };
  if (env.GOOGLE_MAPS_API_KEY) {
    try {
      const r = await fetch("https://maps.googleapis.com/maps/api/geocode/json?region=ca&components=country:CA&address=" + encodeURIComponent(address) + "&key=" + encodeURIComponent(env.GOOGLE_MAPS_API_KEY), { signal: AbortSignal.timeout(6000) });
      const d = r.ok ? await r.json() : null, g = d && d.status === "OK" && d.results && d.results[0];
      if (!r.ok) errors.push("google HTTP " + r.status);
      else if (d && d.status !== "OK" && d.status !== "ZERO_RESULTS") errors.push("google " + d.status + (d.error_message ? ": " + agClip(d.error_message, 120) : ""));
      if (g && g.geometry && g.geometry.location && g.geometry.location_type !== "APPROXIMATE" && inside(g.geometry.location.lat, g.geometry.location.lng)) return { lat: g.geometry.location.lat, lng: g.geometry.location.lng, label: g.formatted_address || address, source: "google", errors: errors };
    } catch (e) { errors.push("google " + agClip(String(e && e.message || e), 80)); }
  } else errors.push("google: no key");
  try {
    const r = await fetch("https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=3&countrycodes=ca&q=" + encodeURIComponent(address), { headers: { "User-Agent": "NRG Agent CMA (nrgtech.ca)" }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) errors.push("osm HTTP " + r.status);
    const list = r.ok ? await r.json() : [];
    const hit = (Array.isArray(list) ? list : []).filter(function(x) { return x && x.address && x.address.house_number && inside(Number(x.lat), Number(x.lon)); })[0];
    if (hit) return { lat: Number(hit.lat), lng: Number(hit.lon), label: hit.display_name || address, source: "osm", errors: errors };
  } catch (e) { errors.push("osm " + agClip(String(e && e.message || e), 80)); }
  return { lat: null, lng: null, errors: errors };
}
/* CMA-QUALITY A: the street's own feed listings (any status, leases included) give its position when the house itself has no record. */
function agCmaStreetPoint(rows, street) {
  const pts = (rows || []).filter(function(p) { return street && agCmaRowSameStreet(p, street) && p.geo && Number(p.geo.lat) && Number(p.geo.lng); });
  if (!pts.length) return null;
  const lat = pts.reduce(function(a, p) { return a + Number(p.geo.lat); }, 0) / pts.length, lng = pts.reduce(function(a, p) { return a + Number(p.geo.lng); }, 0) / pts.length;
  return { lat: lat, lng: lng, n: pts.length, district: (pts[0].mls || {}).area || null, district_code: agCmaDistrictCode(pts[0]) };
}
/* CMA-QUALITY B: the type of a home the feed doesn't have, from its street's own sales when at least two agree and none disagree. */
function agCmaStreetGroup(rows, street) {
  const g = {}; (rows || []).forEach(function(p) { if (street && agCmaRowSameStreet(p, street) && !agFeedIsLease(p)) { const k = agCmaGroup(p); if (k !== "land") g[k] = (g[k] || 0) + 1; } });
  const keys = Object.keys(g); return keys.length === 1 && g[keys[0]] >= 2 ? keys[0] : null;
}
const AG_CMA_SPREAD_MAX = 1.4; /* CMA-QUALITY C: P75/P25 above this = the comparables disagree too much for a suggested range */
/* CMA-ADJUST (2026-12-14, Roozbeh): facts per sale and a capped adjustment grid. Coefficients calibrated by scripts/backtest_cma_adjust.mjs
   (OIH's stored Ottawa sales, each home priced from the sales before it). Interior size is not in the feed, so it is never adjusted for. */
const AG_CMA_ADJ = { ON: true, BATH: 0.05, BED: 0.03, STOREY: -0.03, COND: 0.05, LOT: 0.1, LINE_CAP: 0.08, TOTAL_CAP: 0.15, MATCH_MIN: 4, KEEP_WIDTH: true, LOT_MIN: 1200, LOT_MAX: 435600, LOT_SPREAD: 4, LOT_FEET_SINCE: "2026-09-14" };
function agCmaStoreys(style, stories) {
  const n = Number(stories); if (n > 0 && n < 5) return n;
  const s = String(style || "").toLowerCase(); if (!s) return null;
  if (/bungaloft/.test(s)) return 1.5;
  if (/bungalow|ranch|one storey|1-storey|1 storey/.test(s)) return 1;
  if (/split/.test(s)) return 1.5;
  let m = /(\d)\s*(1\/2|½|\.5)\s*-?\s*stor/.exec(s); if (m) return Number(m[1]) + 0.5;
  m = /(\d)\s*-?\s*stor/.exec(s); if (m) return Number(m[1]);
  return null;
}
function agCmaLotOk(v) { v = Number(v); return v >= AG_CMA_ADJ.LOT_MIN && v <= AG_CMA_ADJ.LOT_MAX ? Math.round(v) : null; }
function agCmaLotSqft(p) {
  const pr = p.property || {}, a = Number(pr.lotSizeArea), u = String(pr.lotSizeAreaUnits || pr.lotSizeUnits || "").toLowerCase();
  if (a > 0) return agCmaLotOk(/acre/.test(u) ? a * 43560 : /hect/.test(u) ? a * 107639 : /met|m2|sq m/.test(u) ? a * 10.7639 : a);
  const m = /^\s*(\d+(?:\.\d+)?)\s*[xX×]\s*(\d+(?:\.\d+)?)/.exec(String(pr.lotSize || ""));
  /* bare "A X B" is feet only on records changed after SimplyRETS's 2026-09-14 fix; older ones mixed metres and feet, so they count as unknown */
  return m && String(p.modified || "") >= AG_CMA_ADJ.LOT_FEET_SINCE ? agCmaLotOk(Number(m[1]) * Number(m[2])) : null;
}
function agCmaCond(text) {
  const t = String(text || "").toLowerCase(); if (!t) return null;
  if (/handyman|needs? (some |a little )?(work|tlc|updating|renovation|love)|fixer|\btlc\b|as is|as-is|contractor special|investor special|estate sale|power of sale/.test(t)) return -1;
  if (/renovated|renovation|remodel|updated (kitchen|bath)|new kitchen|gutted|top to bottom|move-in ready|turn-?key/.test(t)) return 1;
  return 0;
}
function agCmaFacts(p) { return { beds: agCmaBeds(p), baths: agCmaBaths(p), storeys: agCmaStoreys((p.property || {}).style, (p.property || {}).stories), lot: agCmaLotSqft(p), cond: agCmaCond(p.remarks) }; }
/* the agent's words */
function agCmaStoreysIn(v) { if (v == null || v === "") return null; const n = Number(v); if (n > 0 && n < 5) return n; const s = String(v).toLowerCase(); const m = /^(\d(?:\.5)?)\b/.exec(s); return m && !/stor/.test(s) ? Number(m[1]) : agCmaStoreys(s.replace(/storey?s?|story|stories/, "storey")); }
function agCmaLotIn(v) {
  if (v == null || v === "") return null; if (typeof v === "number") return v <= 20 ? agCmaLotOk(v * 43560) : agCmaLotOk(v);
  const s = String(v).toLowerCase().replace(/,/g, ""), m = /(\d+(?:\.\d+)?)\s*(?:ft|feet|'|m|metres|meters)?\s*[x×by]+\s*(\d+(?:\.\d+)?)/.exec(s);
  if (m) return agCmaLotOk(Number(m[1]) * Number(m[2]) * (/\d\s*(m|metres|meters)\b/.test(s) && !/ft|feet/.test(s) ? 10.7639 : 1));
  const n = /(\d+(?:\.\d+)?)/.exec(s); if (!n) return null;
  return agCmaLotOk(/acre/.test(s) ? Number(n[1]) * 43560 : /hect/.test(s) ? Number(n[1]) * 107639 : /m2|sq m|square met/.test(s) ? Number(n[1]) * 10.7639 : Number(n[1]));
}
function agCmaCondIn(v) { const s = String(v || "").toLowerCase(); if (!s) return null; if (/need|tlc|fixer|handyman|poor|as is/.test(s)) return -1; if (/renovat|updat|remodel|upgrad|new/.test(s)) return 1; if (/original|average|dated|good|fair/.test(s)) return 0; return null; }
const AG_CMA_COND_LABEL = { "-1": "needs work", "0": "original / average", "1": "updated / renovated" };
const AG_CMA_ADJ_LABEL = { baths: "bathrooms", beds: "bedrooms", storeys: "storeys", condition: "condition", lot: "lot" };
function agCmaAdjustOne(s, f, lotMed) {
  const A = AG_CMA_ADJ, lines = [], cap = function(x) { return Math.max(-A.LINE_CAP, Math.min(A.LINE_CAP, x)); };
  if (!f) return { lines: lines, pct: 0 };
  if (s.baths != null && f.baths != null && s.baths !== f.baths) lines.push({ k: "baths", pct: cap(A.BATH * (s.baths - f.baths)) });
  if (s.beds != null && f.beds != null && s.beds !== f.beds) lines.push({ k: "beds", pct: cap(A.BED * (s.beds - f.beds)) });
  if (A.STOREY && s.storeys != null && f.storeys != null && s.storeys !== f.storeys) lines.push({ k: "storeys", pct: cap(A.STOREY * (s.storeys - f.storeys)) });
  if (A.COND && s.cond != null && s.cond !== (f.cond || 0)) lines.push({ k: "condition", pct: cap(A.COND * (s.cond - (f.cond || 0))) });
  const lotOk = function(v) { return v != null && lotMed && v >= lotMed / A.LOT_SPREAD && v <= lotMed * A.LOT_SPREAD; };
  if (A.LOT && lotOk(s.lot) && lotOk(f.lot)) { const x = A.LOT * Math.log(s.lot / f.lot); if (Math.abs(x) >= 0.005) lines.push({ k: "lot", pct: cap(x) }); }
  lines.forEach(function(l) { l.pct = Math.round(l.pct * 1000) / 1000; });
  const sum = lines.reduce(function(a, l) { return a + l.pct; }, 0);
  return { lines: lines.filter(function(l) { return l.pct; }), pct: Math.round(Math.max(-A.TOTAL_CAP, Math.min(A.TOTAL_CAP, sum)) * 1000) / 1000 };
}
/* adjusts the in-window sales of a CMA in place (adj, adj_pct, adj_price); a comparable without facts (documents made before 2026-12-14) is left as sold */
function agCmaApplyAdjust(comps, inWin, subject) {
  (comps || []).forEach(function(l) { l.adj = null; l.adj_pct = null; l.adj_price = null; });
  if (!subject || !AG_CMA_ADJ.ON) return 0;
  const s = { beds: subject.beds != null ? Number(subject.beds) : null, baths: subject.baths != null ? Number(subject.baths) : null, storeys: subject.storeys != null ? Number(subject.storeys) : null, lot: subject.lot != null ? Number(subject.lot) : null, cond: subject.cond != null ? Number(subject.cond) : null };
  const lots = inWin.map(function(l) { return l.f && l.f.lot; }).filter(Boolean), lotMed = lots.length >= 3 ? agMedian(lots) : null;
  let n = 0;
  inWin.forEach(function(l) { if (!l.f) return; const a = agCmaAdjustOne(s, l.f, lotMed), base = l.sold_price || l.price; if (!a.lines.length || !a.pct || !base) return; l.adj = a.lines; l.adj_pct = a.pct; l.adj_price = agRound(base * (1 + a.pct), 1000); n++; });
  return n;
}
function agCmaPctText(x) { return (x > 0 ? "+" : x < 0 ? "−" : "") + (Math.round(Math.abs(x) * 1000) / 10).toFixed(1) + "%"; }
function agCmaAdjMethod() { const A = AG_CMA_ADJ, parts = ["bathrooms (" + A.BATH * 100 + "% a bathroom)", "bedrooms (" + A.BED * 100 + "% a bedroom)"].concat(A.STOREY ? ["storeys (" + A.STOREY * 100 + "% a storey)"] : [], A.COND ? ["condition (" + A.COND * 100 + "% a step between needs work, average and updated)"] : [], A.LOT ? ["lot size (" + A.LOT * 100 + "% of the size ratio's logarithm, only when both lots are known and believable)"] : []);
  return " Each sale was adjusted toward the home for differences in " + parts.join(", ") + "; each line is capped at " + A.LINE_CAP * 100 + "% and a sale's total at " + A.TOTAL_CAP * 100 + "%. Interior size isn't in the MLS® feed, so it is not adjusted for."; }

/* The comparable selection, shared by cma_report and the staff probe (Admin → Customers feed test ?cma=). Reads the feed, writes nothing. */
async function agCmaSelect(env, conn, input) {
  const address = agClip(input.address, 200); if (!address) return { error: "Which property? Give the address." };
  const meta = conn.meta || {}, preset = agFeedPreset(meta), R = AG_CMA_RULES;
  const months = Math.min(24, Math.max(1, Number(input.months) || R.MONTHS_DEFAULT)), fetchMonths = input.strict_months ? months : Math.max(months, R.MONTHS_RETRY);
  const since = Date.now() - Math.round(fetchMonths * 30.4) * 86400000;
  let calls = 0, lookupRows = [], locatedBy = null;
  try { const lk = await agFeedLookup(conn, address); calls += lk.calls || 0; lookupRows = lk.all || []; } catch (e) { lookupRows = []; }
  const found = agCmaLocate(lookupRows, address);
  const want = agCmaParseAddress(address);
  const subject = found ? Object.assign({}, found) : { mls: null, lat: null, lng: null, district: null, district_code: null, street: want.street, group: null, beds: null, baths: null, sqft: null, from_lease: false };
  subject.number = want.number;
  if (found) locatedBy = "MLS® record " + found.mls + (found.from_lease ? " (a past lease; compared as a " + (AG_CMA_GROUP_LABEL[found.group] || found.group) + ")" : "");
  let geoErrors = []; /* CMA-QUALITY A */
  if (!found) { const gc = await agGeocode(env, address + (/ottawa|ontario|\bon\b/i.test(address) ? "" : ", Ottawa, ON"), preset); geoErrors = gc.errors || [];
    if (gc.lat != null) { subject.lat = gc.lat; subject.lng = gc.lng; locatedBy = "its address on the map (" + gc.label + (gc.source === "osm" ? ", OpenStreetMap" : "") + "); not found in the MLS® feed"; }
    else { const sp = agCmaStreetPoint(lookupRows, want.street); if (sp) { subject.lat = sp.lat; subject.lng = sp.lng; subject.district = sp.district; subject.district_code = sp.district_code; locatedBy = "the position of " + sp.n + " listing" + (sp.n === 1 ? "" : "s") + " on its street in the MLS® feed (the house itself has no record)"; } } }
  /* the agent's own figures override the record */
  if (Number(input.beds)) subject.beds = Number(input.beds);
  if (Number(input.baths)) subject.baths = Number(input.baths);
  if (Number(input.sqft)) subject.sqft = Number(input.sqft);
  const typeGroup = agCmaGroupFromType(input.type); if (typeGroup) subject.group = typeGroup;
  /* CMA-ADJUST: storeys, lot and condition, the agent's first; condition never from an old listing's remarks */
  const styIn = agCmaStoreysIn(input.storeys != null ? input.storeys : input.style), lotIn = agCmaLotIn(input.lot_sqft != null ? input.lot_sqft : input.lot), condIn = agCmaCondIn(input.condition);
  subject.storeys = styIn != null ? styIn : found && found.f ? found.f.storeys : null; subject.lot = lotIn != null ? lotIn : found && found.f ? found.f.lot : null; subject.cond = condIn;
  /* CMA-QUALITY B: never a CMA across property types, never one without the home's position */
  const facts = { type: typeGroup ? "agent" : found ? "feed" : null, beds: Number(input.beds) ? "agent" : found && subject.beds != null ? "feed" : null, baths: Number(input.baths) ? "agent" : found && subject.baths != null ? "feed" : null, storeys: styIn != null ? "agent" : subject.storeys != null ? "feed" : null, lot: lotIn != null ? "agent" : subject.lot != null ? "feed" : null, cond: condIn != null ? "agent" : null }; /* CMA-ADJUST: storeys, lot, cond */
  if (!subject.group) { const sg = agCmaStreetGroup(lookupRows, want.street); if (sg) { subject.group = sg; facts.type = "street"; } }
  if (subject.lat == null) return { error: "I couldn't place " + address + " on the map or find it in the MLS® feed, so I can't pick comparables near it. Check the address, or give me a nearby street that has had sales, and I'll build it from there.", subject_found: false, geocode_errors: geoErrors, calls: calls };
  if (!subject.group) return { error: address + " isn't in the MLS® feed, so I don't know what kind of home it is. Is it detached, semi-detached, a townhouse or a condo apartment, and how many bedrooms and bathrooms? I'll compare it only with that kind of home. Its storeys, lot size and condition (original, updated or renovated) sharpen the comparison too.", subject_found: false, need: ["type", "beds", "baths", "storeys", "lot", "condition"] /* CMA-ADJUST */, geocode_errors: geoErrors, calls: calls };
  const passes = agCmaPasses(subject.group);
  /* the preset area that holds the home (by its district), else the agent's hint with punctuation stripped ("Ottawa," never becomes free text) */
  const hint = String(input.area || "").replace(/[,.;:()\/]+/g, " ").replace(/\s+/g, " ").trim();
  const byCode = subject.district_code && preset ? preset.areas.filter(function(a) { return a.key !== "ottawa" && a.district && new RegExp(a.district).test(subject.district_code); })[0] : null;
  const hinted = agFeedArea(preset, hint);
  const area = byCode || (hinted && hinted.key !== "ottawa" ? hinted : null);
  const radius = Number(input.radius_km) > 0 ? Number(input.radius_km) : null;
  if (radius && subject.lat == null) return { error: "A radius needs the home's position on the map, and " + address + " has none (it wasn't found in the MLS® feed or on the map). Keep the neighbourhood comparables, or give a different address.", subject_found: !!found, calls: calls };
  if (subject.lat == null && !area) return { error: "I couldn't find " + address + " in the MLS® feed or on the map, so I can't pick comparables near it. Tell me the neighbourhood (for example Kanata or Barrhaven), or check the address.", subject_found: false, calls: calls };
  const budget = { spent: 0, max: 16 }; let truncated = false;
  /* newest closing first when the feed honours it (QA 2026-11-24), else last change first; either way paging stops once rows are older than the window */
  let soldSort = "-closedate";
  const fetchSold = async function(box, test) {
    const o = { statuses: ["Closed"], passes: passes, box: box, query: preset && preset.query, sort: soldSort, since: since, when: agSaleDate, stopBefore: since, test: test || null, pages: AG_CMA_FETCH_PAGES, budget: budget };
    let r;
    try { r = await agFeedCollect(conn.credentials, o); }
    catch (e) { if (soldSort !== "-closedate" || !e.status || e.status >= 500) throw e; soldSort = "-modified"; o.sort = soldSort; r = await agFeedCollect(conn.credentials, o); }
    if (r.truncated) truncated = true; return r.rows;
  };
  const areaTest = area ? agAreaTest(area) : function() { return false; };
  /* same-street sales of the last 24 months come from the lookup (q = the street, every status) */
  let rows = lookupRows.slice();
  if (subject.lat != null) rows = rows.concat(await fetchSold(agBoxAround(subject.lat, subject.lng, radius || R.RINGS_KM[R.RINGS_KM.length - 1])));
  const pickOpts = { months: months, areaTest: areaTest, areaLabel: area ? area.label : null, radius_km: radius, strict_months: !!input.strict_months };
  let pick = agCmaPick(subject, rows, pickOpts);
  if (pick.reach >= 3 && area && !radius) { rows = rows.concat(await fetchSold(area.box, areaTest)); pick = agCmaPick(subject, rows, pickOpts); }
  if (!pick.comps.length) return { error: "No sold " + (AG_CMA_GROUP_LABEL[subject.group] || "") + " homes were reported in the last " + pick.months + " months near " + address + ". Try another property type, or tell me the neighbourhood.", subject_found: !!found, calls: calls + budget.spent };
  if (!subject.district) { const count = {}; pick.comps.forEach(function(c) { const a = (c.p.mls || {}).area; if (a && c.km != null && c.km <= 1) count[a] = (count[a] || 0) + 1; }); /* CMA-QUALITY D: only comparables within 1 km name the district */ subject.district = Object.keys(count).sort(function(a, b) { return (count[b] - count[a]) || a.localeCompare(b); })[0] || null; if (pick.reach < 3) pick.reach_label = pick.reach_label; }
  const comps = pick.comps.map(function(c) { const l = agListingSimple(c.p, meta); l.km = c.km; l.same_street = c.same_street; l.in_window = c.in_window; l.ring = c.ring; l.f = c.f; /* CMA-ADJUST */ return l; });
  /* active competition inside the same reach, nearest first */
  let actives = [], activesOk = false;
  try {
    const box = radius ? agBoxAround(subject.lat, subject.lng, radius) : subject.lat != null && pick.reach <= 2 ? agBoxAround(subject.lat, subject.lng, R.RINGS_KM[pick.reach]) : area ? area.box : agBoxAround(subject.lat, subject.lng, R.RINGS_KM[R.RINGS_KM.length - 1]);
    const test = pick.reach === 3 && subject.district_code ? function(p) { return agCmaDistrictCode(p) === subject.district_code; } : pick.reach === 4 ? areaTest : null;
    const ar = await agFeedCollect(conn.credentials, { statuses: ["Active"], passes: passes, box: box, query: preset && preset.query, sort: "-modified", test: test, pages: 2, budget: { spent: 0, max: 4 } }); /* its own budget: the sold fetch can't starve it */
    actives = ar.rows.filter(function(p) { return (subject.group ? agCmaGroup(p) === subject.group : agCmaGroup(p) !== "land") && !(radius && p.geo && p.geo.lat && agKm(subject.lat, subject.lng, Number(p.geo.lat), Number(p.geo.lng)) > radius) && !(subject.number && agCmaRowNumber(p) === subject.number && agCmaRowSameStreet(p, subject.street)); }).map(function(p) { const l = agListingSimple(p, meta), g = p.geo || {}; l.km = subject.lat != null && g.lat ? Math.round(agKm(subject.lat, subject.lng, g.lat, g.lng) * 100) / 100 : null; return l; })
      .sort(function(a, b) { return ((a.km == null ? 99 : a.km) - (b.km == null ? 99 : b.km)) || String(a.mls || "").localeCompare(String(b.mls || "")); }).slice(0, 8);
    activesOk = true;
  } catch (e) { actives = []; activesOk = false; }
  return { subject: { address: address, mls: subject.mls, mls_id: subject.mls_id || null, district: subject.district, district_name: subject.district ? agCmaDistrictName(subject.district) : (area ? area.label : null), lat: subject.lat, lng: subject.lng, group: subject.group, group_label: AG_CMA_GROUP_LABEL[subject.group] || "home", beds: subject.beds, baths: subject.baths, sqft: subject.sqft, storeys: subject.storeys, lot: subject.lot, cond: subject.cond /* CMA-ADJUST */, located_by: locatedBy || "the " + (area ? area.label : "") + " area (the address was not found in the MLS® feed or on the map)", from_lease: !!subject.from_lease },
    selection: { district: subject.district ? agCmaDistrictName(subject.district) : (area ? area.label : null), reach_label: pick.reach_label, months: pick.months, same_street: pick.same_street, subject_found: !!found },
    facts: facts, geocode_errors: geoErrors.length ? geoErrors : undefined, /* CMA-QUALITY A+E */
    months: pick.months, radius_km: radius, beds_tolerance: pick.beds_tolerance, eligible: pick.eligible, enough_for_range: pick.enough_for_range, out_of_window: comps.filter(function(l) { return !l.in_window; }).length, reach: pick.reach, truncated: truncated, sold_sort: soldSort, comps: comps, actives: actives, actives_ok: activesOk, calls: calls + budget.spent };
}
const AG_CMA_NARRATIVE = "You write the narrative of a comparative market analysis (CMA) for a Canadian real estate agent to give a seller or buyer. Reply with ONE JSON object only: {\"summary\": one paragraph on what the comparables say about this market segment, \"comparables\": one paragraph on how the sold homes compare to the subject (beds, size, condition unknowns, days on market), \"pricing\": one paragraph that explains the suggested list price range and what would push toward the top or bottom, \"next_steps\": [3 to 5 short items]}. The input's selection says where the comparables come from: name the neighbourhood (selection.district) and how far they reach (selection.reach_label) in the comparables paragraph, mention sales on the subject's own street when selection.same_street is above zero, and never name any other neighbourhood or city. Plain, warm, specific, no hype, no exclamation marks, Canadian spelling, CAD. Use only the numbers given; never invent sales, prices or facts about the subject. It is an opinion of value, not an appraisal.";
const AG_CMA_REPLY_RULE = "The CMA is on screen as a card. Reply in one or two sentences naming the neighbourhood and how far the comparables reach, and same-street sales if any (e.g. 'Comparables are townhouses within 2 km in Kanata - Bridlewood, including two on Tofino Private'); no prices. If subject_found is false, say the home wasn't found in the MLS® feed and the comparables are centred on its address.";
/* Links to the tenant's OWN website (2026-11-29, Roozbeh "Yes, add links"): each comparable's address, and the subject's, links to that
   listing on the tenant's site. Source, first wins: the listing-page template staff set on the tenant's MLS® feed (meta.listing_url, e.g.
   https://ottawaidealhomes.ca/search?mlsId={mlsId}); else the origin of the tenant's website library bridge when it is the NRGTech-built
   endpoint /api/nrg-agent/library (only NRGTech-made sites serve it, and they all serve /search?mlsId=). No website: no link, never a guess.
   The link carries the numeric SimplyRETS mlsId (the only id /search?mlsId= takes); the MLS® number shown stays the listingId. */
const AG_CMA_BRIDGE_PATH = "/api/nrg-agent/library";
async function agCmaSiteTemplate(env, tenant, feed) {
  const t = String((feed && feed.meta && feed.meta.listing_url) || "").trim();
  if (/^https:\/\/[A-Za-z0-9.-]+(\/[^\s"'<>()\\]*)?$/.test(t) && t.indexOf("{mlsId}") >= 0) return t;
  let lib = null; try { lib = await agConnectionGet(env, tenant, { id: null }, "library"); } catch (e) { lib = null; }
  const m = /^(https:\/\/[A-Za-z0-9.-]+)(\/[^?#\s]*)?$/.exec(String((lib && lib.credentials && lib.credentials.url) || "").trim().replace(/\/+$/, ""));
  return m && m[2] === AG_CMA_BRIDGE_PATH ? m[1].toLowerCase() + "/search?mlsId={mlsId}" : null;
}
function agCmaLink(tpl, mlsId, mls) { return tpl && mlsId != null && /^\d+$/.test(String(mlsId)) ? tpl.split("{mlsId}").join(String(mlsId)).split("{mls}").join(encodeURIComponent(String(mls || ""))) : null; }
/* CMA-MLS-LINK (2026-12-10, Roozbeh): a comparable that isn't on the agent's website opens on REALTOR.ca by its MLS® number.
   Active listings only: REALTOR.ca drops a listing once it sells (checked 2026-12-10: a sold number gives "No results"), so a sold
   comparable without a site page keeps its MLS® number as text rather than a dead link. */
const AG_CMA_MLS_SITE = "https://www.realtor.ca/map#ReferenceNumber={mls}&view=list";
function agCmaMlsSiteLink(mls) { const n = String(mls || "").trim().toUpperCase(); return /^[A-Z]{1,3}\d{4,12}$/.test(n) ? AG_CMA_MLS_SITE.split("{mls}").join(n) : null; }
function agCmaFactsNote(sel) { /* CMA-QUALITY E */
  const f = sel.facts || null; if (!f || sel.selection && sel.selection.subject_found) return "";
  const said = [], unknown = [], from = { agent: "the agent", street: "its street's sales" };
  const labs = { type: "type", beds: "bedrooms", baths: "bathrooms", storeys: "storeys", lot: "lot", cond: "condition" }; /* CMA-ADJUST */
  ["type", "beds", "baths", "storeys", "lot", "cond"].forEach(function(k) { const lab = labs[k]; if (f[k] && from[f[k]]) said.push(lab + " (" + from[f[k]] + ")"); else if (!f[k]) unknown.push(lab); });
  return " The home has no MLS® record" + (said.length ? "; " + said.join(", ") + " came from outside the feed" : "") + (unknown.length ? "; " + unknown.slice(0, -1).join(", ") + (unknown.length > 1 ? " and " : "") + unknown[unknown.length - 1] + " unknown, so comparables were not matched or adjusted on " + (unknown.length > 1 ? "them" : "it") : "") + ". Interior size is not in the feed and is not reflected in the figures.";
}
function agCmaLinkNote(sel) {
  const all = (sel.comps || []).concat(sel.actives || []), site = all.some(function(l) { return l.url_src === "site"; }) || !!(sel.subject && sel.subject.url), mls = (sel.actives || []).some(function(l) { return l.url_src === "mls"; });
  if (site && mls) return " Addresses open each listing on the agent's website; active listings that aren't on it open on REALTOR.ca by MLS® number.";
  if (site) return " Addresses open each listing on the agent's website.";
  if (mls) return " Addresses of active listings open on REALTOR.ca by MLS® number; sold homes leave REALTOR.ca once they sell, so they show their MLS® number only.";
  return "";
}
function agCmaApplyLinks(sel, tpl) {
  (sel.comps || []).forEach(function(l) { l.url = agCmaLink(tpl, l.mlsId, l.mls); l.url_src = l.url ? "site" : null; });
  (sel.actives || []).forEach(function(l) { const site = agCmaLink(tpl, l.mlsId, l.mls), mls = site ? null : agCmaMlsSiteLink(l.mls); l.url = site || mls; l.url_src = site ? "site" : mls ? "mls" : null; }); /* CMA-MLS-LINK */
  if (sel.subject) sel.subject.url = agCmaLink(tpl, sel.subject.mls_id, sel.subject.mls);
}
function agCmaCardComps(sel) { return (sel.comps || []).map(function(l) { return { address: l.address, mls: l.mls || null, mls_id: l.mlsId || null, sold_price: l.sold_price || null, sold_date: l.sold_date || null, km: l.km != null ? l.km : null, in_figures: l.in_window !== false, added: l.added ? true : undefined, url: l.url || null }; }); }
function agCmaKmText(km) { return String(Math.round(Number(km) * 10) / 10); }
/* Figures from a comparable set, the same arithmetic for a first CMA and every revision (cma_revise never lets the model write a number). */
function agCmaFigures(comps, actives, enough, subject) {
  const inWin = comps.filter(function(l) { return l.in_window; });
  const adjusted = agCmaApplyAdjust(comps, inWin, subject); /* CMA-ADJUST: the range and the spread guard use the adjusted prices */
  const soldPrices = inWin.map(function(l) { return l.sold_price || l.price; }).filter(Boolean);
  const basis = inWin.map(function(l) { return l.adj_price || l.sold_price || l.price; }).filter(Boolean);
  const spread = basis.length >= 4 ? agPct(basis, 0.75) / Math.max(1, agPct(basis, 0.25)) : null; /* CMA-QUALITY C */
  const ranged = !!enough && soldPrices.length >= AG_CMA_RULES.MIN_FOR_RANGE && !(spread && spread > AG_CMA_SPREAD_MAX);
  const noRange = ranged ? null : soldPrices.length >= AG_CMA_RULES.MIN_FOR_RANGE && spread && spread > AG_CMA_SPREAD_MAX ? "spread" : "few";
  const med = agMedian(soldPrices), medB = agMedian(basis); /* CMA-ADJUST: centred on the adjusted prices, never narrower than the raw sales' middle half */
  const halfW = basis.length >= 4 ? Math.max((agPct(basis, 0.75) - agPct(basis, 0.25)) / 2, AG_CMA_ADJ.KEEP_WIDTH && adjusted ? (agPct(soldPrices, 0.75) - agPct(soldPrices, 0.25)) / 2 : 0) : medB * 0.05, mid = basis.length >= 4 ? (agPct(basis, 0.25) + agPct(basis, 0.75)) / 2 : medB;
  const lo = ranged ? agRound(mid - halfW, 5000) : null, hi = ranged ? agRound(mid + halfW, 5000) : null;
  const doms = inWin.map(function(l) { return l.dom; }).filter(function(x) { return x != null; });
  const ratios = inWin.filter(function(l) { return l.sold_price && l.price; }).map(function(l) { return l.sold_price / l.price; });
  const stats = { n: inWin.length, shown: comps.length, median: soldPrices.length ? agRound(med, 1000) : null, low: soldPrices.length ? Math.min.apply(null, soldPrices) : null, high: soldPrices.length ? Math.max.apply(null, soldPrices) : null, avg_dom: doms.length ? Math.round(doms.reduce(function(a, b) { return a + b; }, 0) / doms.length) : null, ratio: ratios.length ? Math.round(1000 * ratios.reduce(function(a, b) { return a + b; }, 0) / ratios.length) / 10 : null, range_low: lo, range_high: hi, actives: actives.length, active_median: actives.length ? agRound(agMedian(actives.map(function(l) { return l.price; }).filter(Boolean)), 1000) : null, exact_sold_prices: soldPrices.length === inWin.length && inWin.every(function(l) { return l.sold_price; }), adjusted: adjusted, adj_median: adjusted ? agRound(medB, 1000) : null /* CMA-ADJUST */ };
  return { inWin: inWin, soldPrices: soldPrices, ranged: ranged, lo: lo, hi: hi, stats: stats, no_range: noRange, spread: spread, adjusted: adjusted /* CMA-ADJUST */ }; /* CMA-QUALITY C */
}
function agCmaNarrativeInput(subject, sel, stats, user) {
  return { subject: subject, selection: sel.selection, stats: stats, months: sel.months, sold: sel.comps.map(function(l) { return { address: l.address, km: l.km, same_street: l.same_street || undefined, in_window: l.in_window === false ? false : undefined, sold: l.sold_price || null, list: l.price, beds: l.beds, baths: l.baths, dom: l.dom, sold_on: l.sold_date, type: l.type }; }), active: sel.actives.map(function(l) { return { address: l.address, km: l.km, list: l.price, beds: l.beds, baths: l.baths, dom: l.dom }; }), agent: { name: user.name || "", brokerage: user.brokerage || "" } };
}
async function agCmaNarrate(env, user, payload) {
  if (!env.ANTHROPIC_API_KEY) return null;
  try {
    const call = callClaudeModel(env, AG_DOC_MODEL, AG_CMA_NARRATIVE, [{ role: "user", content: JSON.stringify(payload) }], 1800, { thinking: { type: "between_tools" }, effort: "medium" } /* Sonnet 5.5 refuses thinking "disabled"; between_tools is its off switch (same as AG_CHAT_CONFIGS.sonnet55) */);
    const res = await Promise.race([call, new Promise(function(r) { setTimeout(function() { r(null); }, AG_CMA_NARRATIVE_MS); })]);
    if (!res) { call.catch(function() {}); await agLog(env, user.id, "cma_error", "narrative over " + AG_CMA_NARRATIVE_MS + " ms; plain text used"); return null; }
    await agJobUsage(env, user.id, "cma", res); const m = /\{[\s\S]*\}/.exec(res.text || ""); return m ? JSON.parse(m[0]) : null;
  } catch (e) { await agLog(env, user.id, "cma_error", agClip(String(e && e.message || e), 200)); return null; }
}
function agCmaWords(sel) {
  const subj = sel.subject, where = sel.selection.district || "the area", reach = sel.selection.reach_label;
  /* QA 2026-11-24: grammatical with or without a point / a known type ("sold homes in Kanata", never "home homes" or "of the subject" without a point) */
  return { where: where, reach: reach, homes: "sold " + (subj.group ? subj.group_label + " " : "") + "homes", place: sel.reach <= 2 && subj.lat != null ? reach + " of the home in " + where : reach };
}
function agCmaPlainSummary(sel, fig) { const w = agCmaWords(sel), stats = fig.stats, money = agDocFmtMoney; return "The " + stats.n + " " + w.homes + " " + w.place + " range from " + money(stats.low) + " to " + money(stats.high) + ", with a median of " + money(stats.median) + (stats.avg_dom != null ? " and an average of " + stats.avg_dom + " days on market" : "") + "."; }
/* The CMA spec. o: { address, client, sel, fig, nar, user, facts, feedLabel, notes } plus, for a revision (cma_revise), rev, version, history, footer. */
function agCmaSpec(o) {
  const sel = o.sel, fig = o.fig, nar = o.nar, user = o.user, facts = o.facts, rev = o.rev || null, address = o.address;
  const comps = sel.comps, actives = sel.actives, months = sel.months, subj = sel.subject, stats = fig.stats, inWin = fig.inWin, ranged = fig.ranged, lo = fig.lo, hi = fig.hi;
  const money = agDocFmtMoney, w = agCmaWords(sel), homes = w.homes, place = w.place;
  const af = (rev && rev.facts) || {}, tag = " (agent-provided)", txt = (rev && rev.text) || {};
  const truncNote = sel.truncated ? " The area has more sales than one search reads, so the nearest " + comps.length + " " + place + " were used; a later run can differ." : "";
  const adjOn = !!fig.adjusted; /* CMA-ADJUST */
  const soldRows = comps.map(function(l) { return [l.address + (l.same_street ? " (same street)" : "") + (l.added ? " (added by the agent)" : "") + (l.in_window === false ? " (older, not in figures)" : "") + (l.mls ? "\nMLS® " + l.mls : ""), l.sold_price ? money(l.sold_price) : "n/a"].concat(adjOn ? [l.in_window === false ? "" : money(l.adj_price || l.sold_price || l.price)] : [], [money(l.price), l.beds != null ? String(l.beds) : "", l.baths != null ? String(l.baths) : "", l.dom != null ? String(l.dom) : "", l.sold_date || "", l.km != null ? l.km.toFixed(1) : ""]); });
  const adjRows = adjOn ? inWin.filter(function(l) { return l.adj && l.adj.length; }).map(function(l) { return [l.address, money(l.sold_price || l.price), l.adj.map(function(a) { return AG_CMA_ADJ_LABEL[a.k] + " " + agCmaPctText(a.pct); }).join(", "), agCmaPctText(l.adj_pct), money(l.adj_price)]; }) : [];
  const soldLinks = comps.map(function(l) { return l.url ? [0, l.url] : null; });
  const photos = inWin.filter(function(l) { return l.photo; }).slice(0, 4).map(function(l) { return { type: "image", url: l.photo, caption: l.address + (l.sold_price ? " · sold " + money(l.sold_price) : " · listed " + money(l.price)) + (l.sold_date ? " on " + l.sold_date : "") }; });
  const rangeText = ranged ? money(lo) + " – " + money(hi) : "not enough sales";
  const agentRange = rev && rev.price_range ? money(rev.price_range.low) + " – " + money(rev.price_range.high) : null, agentLabel = "Agent's opinion of price (not computed)";
  const methodNote = "Comparables: " + homes + " " + place + ", sold in the last " + months + " months, closest first, then closest in bedrooms and bathrooms, newest first; sales on the same street in the last 24 months are always listed" + (sel.out_of_window ? " (older ones are shown for reference and left out of the figures)" : "") + "." + truncNote + agCmaLinkNote(sel) /* CMA-MLS-LINK */ + agCmaFactsNote(sel) /* CMA-QUALITY E */;
  const revNote = o.history && o.history.length ? "Revisions by " + (user.name || "the agent") + ": " + o.history.map(function(h) { return "version " + h.v + ", " + h.changes; }).join("; ") + ". Every figure is recomputed from the comparables listed." : null;
  const summary = txt.summary && txt.summary.text ? txt.summary.text : nar && nar.summary ? nar.summary : agCmaPlainSummary(sel, fig);
  const subjNotes = af.notes != null ? af.notes : o.notes; /* QA R1: the agent's notes appear only here, verbatim; no model ever sees them */
  const glance = [{ label: "Suggested list price range", value: rangeText }, { label: "Median sold price (" + stats.n + " comparables)", value: stats.median ? money(stats.median) : "n/a" }, { label: "Average days on market", value: stats.avg_dom != null ? String(stats.avg_dom) : "n/a" }, { label: stats.ratio ? "Sold-to-list ratio" : "Active competition", value: stats.ratio ? stats.ratio + "%" : String(stats.actives) }].concat(agentRange ? [{ label: agentLabel, value: agentRange }] : []);
  const priceKpis = (ranged ? [{ label: "Suggested range", value: rangeText }, { label: "Median sold", value: money(stats.median) }] : []).concat(agentRange ? [{ label: agentLabel, value: agentRange }] : []);
  const spec = { title: "Comparative Market Analysis", subtitle: address + (o.version > 1 ? " · version " + o.version : ""), client: o.client, date: facts.date, cover: true, sections: [
    { heading: "At a glance", blocks: [{ type: "kpis", items: glance },
      { type: "p", text: summary }].concat(ranged ? [] : [{ type: "note", text: fig.no_range === "spread" ? "The comparable sales are too far apart in price (the upper quarter sold " + Math.round((fig.spread - 1) * 100) + "% above the lower quarter) for a reliable suggested range; the sales below are for reference, and the agent's own pricing should weigh the home's size, condition and lot." /* CMA-QUALITY C */ : "Fewer than " + AG_CMA_RULES.MIN_FOR_RANGE + " comparable sales qualified in the last " + months + " months, so this analysis gives no price range; the sales below are for reference." }]) },
    { heading: "Subject property", blocks: [{ type: "table", columns: ["Detail", "Value"], rows: [["Address", address + (subj.mls ? "\nMLS® " + subj.mls : "")]].concat(subj.district ? [["MLS® district", agCmaDistrictName(subj.district)]] : [], [["Type", subj.group_label]], subj.beds ? [["Bedrooms" + (af.beds != null ? tag : ""), String(subj.beds)]] : [], subj.baths ? [["Bathrooms" + (af.baths != null ? tag : ""), String(subj.baths)]] : [], subj.sqft ? [["Approx. size" + (af.sqft != null ? tag : ""), Number(subj.sqft).toLocaleString("en-CA") + " sq ft"]] : [], subj.storeys != null ? [["Storeys" + ((sel.facts || {}).storeys === "agent" ? tag : ""), String(subj.storeys)]] : [], subj.lot != null ? [["Lot" + ((sel.facts || {}).lot === "agent" ? tag : ""), Number(subj.lot).toLocaleString("en-CA") + " sq ft"]] : [], subj.cond != null ? [["Condition" + tag, AG_CMA_COND_LABEL[String(subj.cond)]]] : [] /* CMA-ADJUST */, [["Located by", subj.located_by]]), links: [subj.url ? [1, subj.url] : null] }].concat(subjNotes ? [{ type: "h", text: "Agent's notes" }, { type: "p", text: subjNotes }] : []) },
    { heading: "Sold comparables (last " + months + " months)", blocks: (o.version > 1 ? [{ type: "note", text: "Comparables as of " + (o.dataLabel || facts.date) + "." }] : []).concat([{ type: "table", columns: ["Address", "Sold"].concat(adjOn ? ["Adjusted"] : [], ["List", "Beds", "Baths", "DOM", "Sold on", "Km"]) /* CMA-ADJUST */, rows: soldRows, links: soldLinks }]).concat(adjRows.length ? [{ type: "h", text: "Adjustments to each sale" }, { type: "table", columns: ["Address", "Sold", "Adjustments", "Total", "Adjusted"], rows: adjRows }, { type: "note", text: "Each sale is adjusted toward the home: a sale with fewer bathrooms, a lower condition or a smaller lot is adjusted up, and the reverse down." + agCmaAdjMethod() }] : []).concat([{ type: "bar", title: "Sold prices", rows: inWin.map(function(l) { return { label: l.address, value: l.sold_price || l.price }; }), money: true },
      { type: "p", text: nar && nar.comparables ? nar.comparables : "These are " + homes + " " + place + ", same-street sales first, then the closest in bedrooms and bathrooms and the newest. Condition, finishes and lot are not visible in the feed and should be weighed in person." }]).concat(photos) },
    { heading: "Active competition", blocks: actives.length ? [{ type: "table", columns: ["Address", "List price", "Beds", "Baths", "DOM", "Km"], rows: actives.map(function(l) { return [l.address + (l.city ? ", " + l.city : "") + (l.mls ? "\nMLS® " + l.mls : "") /* CMA-MLS-LINK */, money(l.price), l.beds != null ? String(l.beds) : "", l.baths != null ? String(l.baths) : "", l.dom != null ? String(l.dom) : "", l.km != null ? l.km.toFixed(1) : ""]; }), links: actives.map(function(l) { return l.url ? [0, l.url] : null; }) /* CMA-MLS-LINK */ }, { type: "note", text: "Buyers will compare the subject with these homes the week it lists." + (stats.active_median ? " Their median asking price is " + money(stats.active_median) + "." : "") }] : [{ type: "p", text: sel.actives_ok ? "No comparable homes are on the market " + place + " right now, which favours a well-prepared listing." : "The check of homes on the market right now didn't complete; look at current competition before setting the price." }] },
    { heading: "Pricing recommendation", blocks: (priceKpis.length ? [{ type: "kpis", items: priceKpis }] : []).concat([{ type: "p", text: nar && nar.pricing ? nar.pricing : ranged ? "A list price inside the suggested range positions the home against the strongest recent sales. Price toward the top when the home shows better than the comparables or the market is tight; toward the bottom when it needs work or competing listings are plentiful." : "There are too few recent comparable sales for a price range; walk the home and review the sales above together before setting a price." }]).concat(agentRange ? [{ type: "note", text: "The agent's opinion of price, " + agentRange + ", was entered by " + (user.name || "the agent") + "; it is not computed from the sales above." + (ranged ? " The suggested range, " + rangeText + ", is." : "") }] : []) },
    { heading: "Next steps", blocks: [{ type: "bullets", items: nar && Array.isArray(nar.next_steps) && nar.next_steps.length ? nar.next_steps.map(function(x) { return agClip(x, 200); }) : ["Walk the home together and note condition, upgrades and anything buyers will ask about.", "Agree on the list price and the launch date.", "Prepare photos, floor plan and a one-page feature sheet.", "Review offers against this analysis when they come in."] }] },
    { heading: "Method and notes", blocks: [{ type: "note", text: methodNote + " Data from the agent's MLS® feed (" + o.feedLabel + ") as of " + (o.dataLabel || facts.date) + "; the home was located by " + subj.located_by + ". Sold on = the date the sale was reported (closing is often weeks later)." + (stats.exact_sold_prices ? "" : " Where the feed withholds the sold price, the list price is shown and used.") + (ranged ? (adjOn ? " The suggested range is the middle half of the adjusted sale prices (or ±5% of their median when fewer than four sales qualify), rounded to $5,000." + agCmaAdjMethod() : " The suggested range is the middle half of the sold prices (or ±5% of the median when fewer than four sales qualify), rounded to $5,000.") : "") /* CMA-ADJUST */ }].concat(revNote ? [{ type: "note", text: revNote }] : [], [{ type: "note", text: "This comparative market analysis is an opinion of value prepared by " + (user.name || "a licensed real estate agent") + (user.brokerage ? ", " + user.brokerage : "") + ". It is not an appraisal and should not be relied on as one. Information is believed accurate but not guaranteed; buyers and sellers should verify independently. MLS® is a trademark of The Canadian Real Estate Association." }]) }
  ] };
  if (o.footer) spec.footer_note = o.footer;
  return spec;
}
function agCmaRevEmpty() { return { removed: [], added: [], radius_km: null, months: null, price_range: null, facts: {}, text: {} }; }
/* What makes two versions the same: the comparables (and whether each is in the figures) plus every agent setting. */
function agCmaSig(state) {
  const rev = state.rev || agCmaRevEmpty(), t = rev.text || {};
  return JSON.stringify({ c: (state.sel.comps || []).map(function(l) { return String(l.mls || l.address) + (l.in_window === false ? "~" : ""); }), r: rev.radius_km || null, m: rev.months || null, p: rev.price_range || null, f: rev.facts || {}, s: t.summary ? t.summary.words : null, n: t.notes ? t.notes.words : null });
}
async function agCmaCreate(env, tenant, user, input) {
  const address = agClip(input.address, 200); if (!address) return { error: "Which property? Give the address." };
  if (user._access && user._access.mls === false) return { error: "The MLS® feed isn't part of the " + (user._access.label || "current") + " plan, so a CMA with live comparables isn't available; moving to NRG Agent Pro adds it." };
  const feed = await agFeedConn(env, tenant); if (!feed) return { error: "No MLS® feed is connected for this account yet, so there are no comparables to pull. NRGTech connects it during onboarding." };
  if (!(await agDocCapOk(env, user))) return { error: "That's " + AG_DOC_PER_DAY + " documents today; more tomorrow." };
  const format = AG_DOC_FORMATS[input.format] ? input.format : "pdf";
  const agentNotes = agClip(input.notes, 600) || null;
  if (agentNotes && agCmaHasPrice(agentNotes)) return { error: "The notes include a price, so I didn't build the CMA. " + AG_CMA_PRICE_ASK + " Make the CMA without it, then set your price range on it." };
  const client = input.client_name ? await agFindClient(env, user.id, input.client_name) : null;
  let sel;
  try { sel = await agCmaSelect(env, feed, input); } catch (e) { await agLog(env, user.id, "cma_error", "select: " + agClip(String(e && e.message || e), 200)); return { error: "The MLS® feed didn't answer while I was picking comparables. Try again in a minute." }; }
  if (sel.geocode_errors && sel.geocode_errors.length) await agLog(env, user.id, "cma_error", "geocode " + agClip(address, 80) + ": " + agClip(sel.geocode_errors.join("; "), 240)); /* CMA-QUALITY A */
  if (sel.error) return { error: sel.error };
  agCmaApplyLinks(sel, await agCmaSiteTemplate(env, tenant, feed));
  const comps = sel.comps, actives = sel.actives, subj = sel.subject, selection = sel.selection;
  const fig = agCmaFigures(comps, actives, sel.enough_for_range, sel.subject /* CMA-ADJUST */), stats = fig.stats;
  const subject = { address: address, district: selection.district, type: subj.group_label, beds: subj.beds, baths: subj.baths, sqft: subj.sqft }; /* QA R1: the agent's notes are never a fact for model-written text */
  const nar = await agCmaNarrate(env, user, agCmaNarrativeInput(subject, sel, stats, user));
  const facts = agDocFacts(user, agBrand(tenant)), feedLabel = feed.meta && feed.meta.site_label ? feed.meta.site_label : "board data";
  const w = agCmaWords(sel), place = w.place, reach = w.reach;
  const spec = agCmaSpec({ address: address, client: client ? client.name : agClip(input.client_name, 120), sel: sel, fig: fig, nar: nar, user: user, facts: facts, feedLabel: feedLabel, notes: agentNotes });
  /* cma_revise (2026-11-29) rebuilds from this: the inputs, the comparable set and the narrative, never from the rendered text */
  const state = { v: 1, version: 1, root: null, data_iso: new Date().toISOString().slice(0, 10), data_label: facts.date, input: { address: address, area: agClip(input.area, 80) || null, type: agClip(input.type, 40) || null, beds: Number(input.beds) || null, baths: Number(input.baths) || null, sqft: Number(input.sqft) || null, storeys: sel.subject.storeys != null ? sel.subject.storeys : null, lot: sel.subject.lot != null ? sel.subject.lot : null, condition: sel.subject.cond != null ? sel.subject.cond : null /* CMA-ADJUST */, months: Number(input.months) || null, notes: agentNotes }, sel: sel, narrative: nar, feed_label: feedLabel, rev: agCmaRevEmpty(), history: [] };
  state.sig = agCmaSig(state); spec._cma = state;
  const bytes = await agDocBytes(env, tenant, user, spec, format);
  const doc = await agDocStore(env, tenant, user, { title: "CMA – " + address, kind: "cma", format: format, client_id: client ? client.id : null, spec: spec, bytes: bytes });
  await agLog(env, user.id, "document", "cma/" + format + " " + address + " " + comps.length + " comps " + bytes.length + " · " + reach + " · " + (subj.district || "no district") + " · " + sel.calls + " feed calls");
  return { ok: true, doc: doc, stats: stats, comps: comps.length, actives: actives.length, actives_checked: sel.actives_ok, truncated: sel.truncated || undefined, truncated_note: sel.truncated ? "The area has more sales than one search reads; the nearest " + comps.length + " " + place + " were used, so another run can differ. Say so if the agent compares runs." : undefined, selection: selection, comps_used: comps.map(function(l) { return l.address + (l.km != null ? " (" + l.km.toFixed(1) + " km)" : "") + (l.same_street ? " same street" : "") + (l.in_window === false ? " older" : ""); }), comparables: agCmaCardComps(sel), subject_url: subj.url || null };
}

/* ---------- cma_revise (2026-11-29, Roozbeh option A "Yes, revise by chat"): a NEW version of a CMA from the agent's changes ----------
   The agent asks in chat ("drop 12 Elm", "add MLS® X1234567", "use a 1.5 km radius", "change the range to $720–760K", "mention the new roof");
   the model turns that into a STRICT list of operations, the server applies them to the stored comparable set (spec._cma), recomputes every
   figure in code (agCmaFigures, the same arithmetic as cma_report), and stores a new ag_documents row (version N+1, parent_id = the source).
   The old version is never touched. The model never writes a number: rewording is checked number by number against its sources.
   Atomic: if any change can't be made, nothing is stored and the reply says why. Re-running a change already in effect makes no new version. */
const AG_CMA_REVISE_OPS = { remove_comp: ["address", "mls"], add_comp: ["mls"], set_radius_km: ["km"], set_date_window_months: ["months"], set_price_range: ["low", "high"], set_subject_facts: ["beds", "baths", "sqft", "notes"], edit_text: ["target", "text"] };
const AG_CMA_REVISE = { OPS_MAX: 12, RADIUS_MIN: 0.2, RADIUS_MAX: 25, ADD_MAX_KM: 10, ADD_MAX_MONTHS: 24, PRICE_MIN: 10000, PRICE_MAX: 100000000 };
const AG_CMA_REWRITE = "You rewrite one paragraph of a comparative market analysis (CMA) for a Canadian real estate agent, following the agent's own words. Reply with ONE JSON object only: {\"text\": the paragraph}. The paragraph is the summary of what the comparables say about the market. Use only the facts in current and figures (agent_words says what to change, it is not a source of facts); never add a number, price, percentage, date, measurement or fact that is not in them, and never change a figure. Plain, warm, specific, no hype, no exclamation marks, Canadian spelling, at most 110 words. It is an opinion of value, not an appraisal.";
const AG_CMA_REVISE_REPLY_RULE = "The new version of the CMA is on screen as a card; the earlier version is kept. Reply in one sentence: it is version N and what changed (use changes). No prices, except the agent's own range when they set one.";
/* The version columns and the one-row-per-version index belong in agEnsureTables (hook H9). This fallback runs only on the POST paths that
   write versions (revise, convert), never on a GET, and tolerates a second isolate adding the same column at the same moment. */
let agCmaColsReady = false, agDocColsSeen = null;
async function agDocCols(env) { if (!agDocColsSeen) agDocColsSeen = (((await env.DB.prepare("PRAGMA table_info(ag_documents)").all()).results) || []).map(function(c) { return c.name; }); return agDocColsSeen; }
async function agCmaEnsureCols(env) {
  if (agCmaColsReady) return;
  agDocColsSeen = null; const cols = await agDocCols(env);
  const add = [["version", "INTEGER"], ["parent_id", "INTEGER"], ["root_id", "INTEGER"]].filter(function(c) { return cols.indexOf(c[0]) < 0; });
  for (let i = 0; i < add.length; i++) { try { await env.DB.prepare("ALTER TABLE ag_documents ADD COLUMN " + add[i][0] + " " + add[i][1]).run(); } catch (e) { if (!/duplicate column/i.test(String(e && e.message || e))) throw e; } }
  await env.DB.prepare("CREATE UNIQUE INDEX IF NOT EXISTS ag_documents_version ON ag_documents (root_id, version, format)").run();
  agDocColsSeen = null; agCmaColsReady = true;
}
/* Claims version N of a CMA chain for a stored row. The unique index (root_id, version, format) makes the second of two simultaneous
   writes fail here; that row and its file are removed and the caller answers with the version that won. */
async function agDocClaimVersion(env, user, id, key, root, version, parent) {
  try { await env.DB.prepare("UPDATE ag_documents SET version = ?, parent_id = ?, root_id = ? WHERE id = ? AND user_id = ?").bind(version, parent || null, root, id, user.id).run(); return true; }
  catch (e) {
    if (!/unique|constraint/i.test(String(e && e.message || e))) throw e;
    await env.DB.prepare("DELETE FROM ag_documents WHERE id = ? AND user_id = ?").bind(id, user.id).run();
    if (env.FILES && key) { try { await env.FILES.delete(key); } catch (x) { /* gone */ } }
    return false;
  }
}
function agCmaMlsIn(v) { const s = String(v == null ? "" : v).toUpperCase().replace(/MLS|®|#|:|\s/g, ""); return /^[A-Z]?\d{6,9}$/.test(s) ? s : null; }
function agCmaMoneyIn(v) { if (typeof v === "number") return isFinite(v) ? v : NaN; const m = /^(\d+(?:\.\d+)?)(k|m)?$/.exec(String(v == null ? "" : v).toLowerCase().replace(/[$,\s]|cad/g, "")); return m ? Number(m[1]) * (m[2] === "k" ? 1000 : m[2] === "m" ? 1000000 : 1) : NaN; }
function agCmaChangesClean(changes) {
  const L = AG_CMA_REVISE, errors = [], ops = [];
  if (!Array.isArray(changes) || !changes.length) return { errors: ["Say what to change (for example: drop 12 Elm Street, or use a 1.5 km radius)."], ops: ops };
  if (changes.length > L.OPS_MAX) errors.push("At most " + L.OPS_MAX + " changes at a time.");
  changes.slice(0, L.OPS_MAX).forEach(function(c, i) {
    const n = "Change " + (i + 1);
    if (!c || typeof c !== "object" || Array.isArray(c)) { errors.push(n + " isn't a change."); return; }
    const op = String(c.op || ""), allowed = AG_CMA_REVISE_OPS[op];
    if (!allowed) { errors.push(n + ": \"" + agClip(op, 40) + "\" isn't a change I can make to a CMA."); return; }
    const extra = Object.keys(c).filter(function(k) { return k !== "op" && allowed.indexOf(k) < 0 && c[k] != null; });
    if (extra.length) { errors.push(n + " (" + op + ") has fields it doesn't take: " + extra.join(", ") + "."); return; }
    if (op === "remove_comp") { const mls = agCmaMlsIn(c.mls), address = agClip(c.address, 200); if (!mls && !(address && agStreetKey(address).num)) { errors.push(n + ": which comparable? Give its street address or MLS® number."); return; } ops.push({ op: op, mls: mls, address: mls ? null : address }); return; }
    if (op === "add_comp") { const mls = agCmaMlsIn(c.mls); if (!mls) { errors.push(n + ": a comparable is added by its MLS® number (for example X12345678)."); return; } ops.push({ op: op, mls: mls }); return; }
    if (op === "set_radius_km") { const km = Number(c.km); if (!isFinite(km) || km < L.RADIUS_MIN || km > L.RADIUS_MAX) { errors.push(n + ": the radius must be between " + L.RADIUS_MIN + " and " + L.RADIUS_MAX + " km."); return; } ops.push({ op: op, km: Math.round(km * 10) / 10 }); return; }
    if (op === "set_date_window_months") { const m = Number(c.months); if (!isFinite(m) || m !== Math.round(m) || m < 1 || m > 24) { errors.push(n + ": the sold window is a whole number of months from 1 to 24."); return; } ops.push({ op: op, months: m }); return; }
    if (op === "set_price_range") { const lo = agCmaMoneyIn(c.low), hi = agCmaMoneyIn(c.high); if (!(lo >= L.PRICE_MIN && hi <= L.PRICE_MAX && lo < hi && hi <= lo * 2)) { errors.push(n + ": the price range needs a low and a high price, low first (for example 720000 and 760000)."); return; } ops.push({ op: op, low: Math.round(lo), high: Math.round(hi) }); return; }
    if (op === "set_subject_facts") {
      const f = {}, bad = [];
      if (c.beds != null) { const b = Number(c.beds); if (isFinite(b) && b === Math.round(b) && b >= 0 && b <= 20) f.beds = b; else bad.push("bedrooms"); }
      if (c.baths != null) { const b = Number(c.baths); if (isFinite(b) && b * 2 === Math.round(b * 2) && b >= 0 && b <= 20) f.baths = b; else bad.push("bathrooms"); }
      if (c.sqft != null) { const s = Number(c.sqft); if (isFinite(s) && s >= 100 && s <= 50000) f.sqft = Math.round(s); else bad.push("size"); }
      if (c.notes != null) { const t = agClip(c.notes, 600); if (t && agCmaHasPrice(t)) { errors.push(AG_CMA_PRICE_ASK); return; } if (t) f.notes = t; else bad.push("notes"); }
      if (bad.length) { errors.push(n + ": these facts don't look right: " + bad.join(", ") + "."); return; }
      if (!Object.keys(f).length) { errors.push(n + ": which facts? Bedrooms, bathrooms, size or notes."); return; }
      ops.push({ op: op, facts: f }); return;
    }
    if (op === "edit_text") { const target = String(c.target || ""), text = agClip(c.text, 1000); if (target !== "summary" && target !== "notes") { errors.push(n + ": only the summary or the notes can be reworded."); return; } if (!text) { errors.push(n + ": say how to reword it."); return; } if (agCmaHasPrice(text)) { errors.push(AG_CMA_PRICE_ASK); return; } ops.push({ op: op, target: target, text: text }); }
  });
  return { errors: errors, ops: ops };
}
/* Number guard for reworded text: every number in the output must be in the sources (as written, or the same amount in thousands/millions). */
function agCmaNumTokens(s) { return (String(s == null ? "" : s).match(/\d[\d,]*(?:\.\d+)?/g) || []).map(function(t) { return String(Number(t.replace(/,/g, ""))); }).filter(function(t) { return t !== "NaN"; }); }
function agCmaAllowedNumbers(source) {
  const set = {};
  agCmaNumTokens(source).forEach(function(t) { const v = Number(t); set[t] = true; set[String(Math.round(v))] = true;
    if (v >= 1000) { [0, 1].forEach(function(d) { set[String(Number((v / 1000).toFixed(d)))] = true; }); [1, 2, 3].forEach(function(d) { set[String(Number((v / 1000000).toFixed(d)))] = true; }); } });
  return set;
}
function agCmaForeignNumbers(text, source) { const ok = agCmaAllowedNumbers(source); return agCmaNumTokens(text).filter(function(t, i, a) { return !ok[t] && a.indexOf(t) === i; }); }
/* QA 2026-11-29 (B1, S4): model-written CMA text may hold no price or number that isn't in the computed facts, whatever the agent's words
   say. From the agent's words only a year (1900-2099) or a small count (up to 20) may pass, and only where it is not shaped like money.
   Also refused: appraisal wording (other than "not an appraisal"), spelled-out large numbers or money, and neighbourhood names the facts
   don't contain. A price the agent wants shown goes through set_price_range, which labels it as their opinion. */
const AG_CMA_PRICE_ASK = "To show your own price, set your price range; it appears labelled as your opinion.";
const AG_CMA_SPELLED = /\b(eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|grand)\b/gi;
const AG_CMA_PLACES = ["Kanata", "Bridlewood", "Kanata Lakes", "Katimavik", "Beaverbrook", "Morgan's Grant", "Hazeldean", "Stittsville", "Barrhaven", "Nepean", "Orleans", "Orléans", "Manotick", "Westboro", "Hintonburg", "Wellington Village", "Glebe", "Centretown", "Downtown", "ByWard", "Byward Market", "Sandy Hill", "Alta Vista", "Riverside South", "Findlay Creek", "Greely", "Rockland", "Gatineau", "Old Ottawa South", "Old Ottawa East", "New Edinburgh", "Rockcliffe", "Vanier", "Bells Corners", "Carp", "Richmond", "Kemptville", "Arnprior", "Constance Bay", "Carleton Place", "Almonte", "Embrun", "Russell", "Navan", "Cumberland", "Blackburn Hamlet", "Beacon Hill", "Overbrook", "Westcliffe", "Craig Henry", "Centrepointe", "Qualicum", "Bayshore", "Britannia", "Carlingwood", "Mooney's Bay", "Hunt Club", "Leitrim", "Half Moon Bay", "Chapel Hill", "Avalon", "Fallingbrook", "Convent Glen", "Little Italy", "Chinatown", "Lowertown", "Island Park", "McKellar Park", "Civic Hospital", "Dow's Lake", "Toronto", "Montreal", "Kingston"];
function agCmaPlaceWords() { let list = AG_CMA_PLACES.slice(); try { if (typeof AG_AREA_PRESETS !== "undefined") Object.keys(AG_AREA_PRESETS).forEach(function(k) { ((AG_AREA_PRESETS[k] || {}).areas || []).forEach(function(a) { if (a.label) list.push(a.label); (a.aliases || []).forEach(function(x) { list.push(x); }); }); }); } catch (e) { /* the list above is enough */ } const seen = {}; return list.filter(function(x) { const k = String(x || "").toLowerCase().replace(/^the /, ""); if (!x || k.length < 3 || seen[k] || k === "ottawa") return false; seen[k] = true; return true; }); }
function agCmaHasPrice(words) { const t = String(words || ""); return /\$\s*\d/.test(t) || /\d\s*(k|m)\b/i.test(t) || /\b\d[\d,.]*\s*(thousand|million|dollars|bucks|grand)\b/i.test(t) || /\b\d{1,3}(,\d{3})+\b/.test(t) || /\b\d{5,}\b/.test(t) || /\b(hundred|thousand|million)\b/i.test(t) || /\b(five|six|seven|eight|nine|[5-9])[- ]figures?\b/i.test(t); }
function agCmaTextProblems(text, factsSource, agentWords) {
  const out = [], t = String(text || ""), facts = String(factsSource || ""), factsLow = facts.toLowerCase(), ok = agCmaAllowedNumbers(facts);
  const fromAgent = {}; agCmaNumTokens(agentWords).forEach(function(x) { const v = Number(x); if ((v >= 1900 && v <= 2099 && x === String(Math.round(v))) || (v <= 20 && x === String(Math.round(v)))) fromAgent[x] = true; });
  const re = /(\$\s*)?(\d[\d,]*(?:\.\d+)?)(\s*(?:k|m|%|percent|thousand|million|dollars|grand)\b)?/gi; let m;
  while ((m = re.exec(t))) {
    const tok = String(Number(m[2].replace(/,/g, ""))), money = !!(m[1] || m[3]);
    if (tok === "NaN" || ok[tok]) continue;
    if (!money && fromAgent[tok]) continue;
    if (out.indexOf(m[0].trim()) < 0) out.push(m[0].trim());
  }
  if (/apprais/i.test(t.replace(/not an appraisal|not be relied on as one/gi, ""))) out.push("appraisal wording");
  (t.match(AG_CMA_SPELLED) || []).forEach(function(w) { if (factsLow.indexOf(w.toLowerCase()) < 0 && out.indexOf(w) < 0) out.push(w); });
  agCmaPlaceWords().forEach(function(pl) { const r = new RegExp("(^|[^A-Za-z])" + pl.replace(/[.*+?^()|[\]\\]/g, "") + "([^A-Za-z]|$)", "i"); if (r.test(t) && !r.test(facts) && !out.some(function(o) { return o.toLowerCase() === pl.toLowerCase(); })) out.push(pl); });
  return out;
}
/* A regenerated narrative keeps only paragraphs whose numbers all come from its input; the rest fall back to the plain wording. */
function agCmaNarrativeGuard(nar, payload) {
  if (!nar || typeof nar !== "object") return null;
  const src = JSON.stringify(payload), out = {};
  ["summary", "comparables", "pricing"].forEach(function(k) { if (typeof nar[k] === "string" && nar[k] && !agCmaTextProblems(nar[k], src, null).length) out[k] = nar[k]; });
  if (Array.isArray(nar.next_steps)) out.next_steps = nar.next_steps.filter(function(x) { return typeof x === "string" && !agCmaTextProblems(x, src, null).length; });
  return out;
}
async function agCmaRewrite(env, user, target, words, current, figures) {
  if (!env.ANTHROPIC_API_KEY) return { error: "Rewording needs the writer, which isn't available right now; nothing was changed." };
  const payload = { target: target, agent_words: words, current: current || "", figures: target === "summary" ? figures : undefined };
  let res = null;
  try {
    const call = callClaudeModel(env, AG_DOC_MODEL, AG_CMA_REWRITE, [{ role: "user", content: JSON.stringify(payload) }], 900, { thinking: { type: "between_tools" }, effort: "medium" } /* Sonnet 5.5: between_tools, never disabled */);
    res = await Promise.race([call, new Promise(function(r) { setTimeout(function() { r(null); }, AG_CMA_NARRATIVE_MS); })]);
    if (!res) call.catch(function() {}); else await agJobUsage(env, user.id, "cma", res);
  } catch (e) { await agLog(env, user.id, "cma_error", "rewrite: " + agClip(String(e && e.message || e), 200)); res = null; }
  if (!res) return { error: "The writer didn't answer, so the " + target + " wasn't reworded and nothing was changed. Try again in a minute." };
  let text = null; try { const m = /\{[\s\S]*\}/.exec(res.text || ""); text = m ? agClip(JSON.parse(m[0]).text, 1200) : null; } catch (e) { text = null; }
  if (!text) return { error: "The reworded " + target + " came back unusable, so nothing was changed. Try saying it another way." };
  const bad = agCmaTextProblems(text, JSON.stringify({ current: payload.current, figures: payload.figures }), words); /* the facts only: never the agent's words for a price */
  if (bad.length) { await agLog(env, user.id, "cma_error", "rewrite refused, not in the facts: " + bad.slice(0, 5).join(", ")); return { error: "The reworded " + target + " added things that aren't in the CMA's facts (" + bad.slice(0, 3).join(", ") + "), so I left it as it was and changed nothing." + (bad.some(function(b) { return /\d|hundred|thousand|million|grand/i.test(b); }) ? " " + AG_CMA_PRICE_ASK : "") }; }
  return { text: text };
}
function agCmaCompIs(l, want) {
  if (!l || !want) return false;
  if (want.mls) { const a = String(l.mls || "").toUpperCase(), b = String(want.mls).toUpperCase(); return !!a && (a === b || a.slice(1) === b || b.slice(1) === a); }
  return !!want.address && agSameAddress(agStreetKey(l.address), agStreetKey(want.address));
}
async function agCmaFindSource(env, tenant, user, input) {
  const id = parseInt(input.document_id, 10);
  if (id) {
    const r = await env.DB.prepare("SELECT * FROM ag_documents WHERE id = ? AND tenant_id = ? AND user_id = ?").bind(id, tenant.id, user.id).first();
    if (!r) return { error: "That CMA isn't one of yours or no longer exists." };
    if (r.kind !== "cma") return { error: "Document " + id + " isn't a CMA; only CMAs can be revised this way." };
    return { row: r };
  }
  const address = agClip(input.address, 200), k = address ? agStreetKey(address) : null;
  if (!k || !k.num || !k.name) return { error: "Which CMA? Give its document id or the property's street address." };
  const rows = ((await env.DB.prepare("SELECT id, title, kind FROM ag_documents WHERE tenant_id = ? AND user_id = ? AND kind = 'cma' ORDER BY id DESC LIMIT 200").bind(tenant.id, user.id).all()).results) || [];
  const hit = rows.filter(function(r) { const a = agBridgeAddress(r); return a && agSameAddress(agStreetKey(a), k); })[0];
  if (!hit) return { error: "There's no CMA for " + address + " yet; make one first." };
  return { row: await env.DB.prepare("SELECT * FROM ag_documents WHERE id = ? AND tenant_id = ? AND user_id = ?").bind(hit.id, tenant.id, user.id).first() };
}
/* Every version of one CMA (the first one and every row whose spec carries its root id), newest first. */
async function agCmaLineage(env, tenant, user, root) {
  const rows = ((await env.DB.prepare("SELECT * FROM ag_documents WHERE tenant_id = ? AND user_id = ? AND kind = 'cma' AND (id = ? OR root_id = ? OR spec_json LIKE ?) ORDER BY id DESC LIMIT 200").bind(tenant.id, user.id, root, root, "%\"root\":" + root + ",%").all()).results) || [];
  return rows.map(function(r) { let st = null; try { st = JSON.parse(r.spec_json || "null")._cma || null; } catch (e) { st = null; } return { row: r, state: st }; }).filter(function(x) { return x.row.id === root || x.row.root_id === root || (x.state && x.state.root === root); });
}
async function agCmaMaxVersion(env, user, root) { const r = await env.DB.prepare("SELECT MAX(version) AS v FROM ag_documents WHERE user_id = ? AND (id = ? OR root_id = ?)").bind(user.id, root, root).first(); return (r && r.v) || 1; }
async function agCmaRevise(env, tenant, user, input) {
  input = input || {};
  if (user._access && user._access.mls === false) return { error: "The MLS® feed isn't part of the " + (user._access.label || "current") + " plan, so CMAs can't be revised; moving to NRG Agent Pro adds it." };
  const cl = agCmaChangesClean(input.changes);
  if (cl.errors.length) return { error: "I didn't change the CMA. " + cl.errors.join(" ") };
  const feed = await agFeedConn(env, tenant); if (!feed) return { error: "No MLS® feed is connected for this account, so the comparables can't be checked; nothing was changed." };
  const src = await agCmaFindSource(env, tenant, user, input); if (src.error) return { error: src.error };
  if (!(await agDocCapOk(env, user))) return { error: "That's " + AG_DOC_PER_DAY + " documents today; more tomorrow." }; /* before any feed or model spend (QA N1) */
  await agCmaEnsureCols(env);
  const row = src.row;
  let spec0 = null; try { spec0 = JSON.parse(row.spec_json || "null"); } catch (e) { spec0 = null; }
  const prev = spec0 && spec0._cma && spec0._cma.v === 1 && spec0._cma.sel ? spec0._cma : null, legacy = !prev;
  const address = prev ? prev.input.address : agBridgeAddress(row);
  if (!address) return { error: "That CMA has no address I can read, so it can't be revised; make a new one." };
  const state = prev ? JSON.parse(JSON.stringify(prev)) : { v: 1, version: row.version || 1, root: null, input: { address: address }, sel: null, narrative: null, feed_label: feed.meta && feed.meta.site_label ? feed.meta.site_label : "board data", rev: agCmaRevEmpty(), history: [] };
  state.root = state.root || row.root_id || row.id;
  /* QA S6: the date the comparables were pulled; kept until a re-pick pulls them again */
  if (!state.data_label) { const d0 = new Date(Date.parse(row.created_at) || Date.now()); state.data_iso = d0.toISOString().slice(0, 10); state.data_label = d0.toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: AG_TZ }); }
  const rev = state.rev = Object.assign(agCmaRevEmpty(), state.rev || {}), done = [], noop = [], refused = [];
  let reselect = legacy, regenerate = legacy;
  /* 1. selection settings: radius, window, the facts that rank comparables */
  cl.ops.forEach(function(op) {
    if (op.op === "set_radius_km") { if (rev.radius_km === op.km) noop.push("the radius is already " + agCmaKmText(op.km) + " km"); else { rev.radius_km = op.km; reselect = true; done.push("radius " + agCmaKmText(op.km) + " km"); } }
    if (op.op === "set_date_window_months") { if (rev.months === op.months) noop.push("the window is already " + op.months + " months"); else { rev.months = op.months; reselect = true; done.push("sold in the last " + op.months + " months"); } }
    if (op.op === "set_subject_facts") {
      const ch = [];
      Object.keys(op.facts).forEach(function(k) { if (rev.facts[k] === op.facts[k]) return; rev.facts[k] = op.facts[k]; ch.push(k === "notes" ? "notes" : k === "sqft" ? op.facts[k] + " sq ft" : op.facts[k] + " " + (k === "beds" ? "bedrooms" : "bathrooms")); if (k === "beds" || k === "baths") reselect = true; else if (k === "sqft") regenerate = true; });
      if (ch.length) done.push("subject " + ch.join(", ") + " (agent-provided)"); else noop.push("those subject facts are already set");
    }
    if (op.op === "edit_text" && op.target === "notes") { if (rev.facts.notes === op.text) noop.push("the agent's notes already say that"); else { rev.facts.notes = op.text; done.push("agent's notes updated (shown as written)"); } } /* QA R1: verbatim, never model-written */
  });
  let sel = state.sel;
  if (reselect) {
    const inp = Object.assign({}, state.input, { radius_km: rev.radius_km || null, months: rev.months || state.input.months || null, strict_months: !!rev.months });
    if (rev.facts.beds != null) inp.beds = rev.facts.beds;
    if (rev.facts.baths != null) inp.baths = rev.facts.baths;
    let ns;
    try { ns = await agCmaSelect(env, feed, inp); } catch (e) { await agLog(env, user.id, "cma_error", "revise select: " + agClip(String(e && e.message || e), 200)); return { error: "The MLS® feed didn't answer while I was picking comparables again; nothing was changed. Try again in a minute." }; }
    if (ns.error) return { error: "I didn't change the CMA. " + ns.error };
    sel = ns; regenerate = true;
    state.data_iso = new Date().toISOString().slice(0, 10); state.data_label = agDocFacts(user, agBrand(tenant)).date; /* a fresh pull: the new date */
    /* earlier versions' removals and additions still stand */
    sel.comps = sel.comps.filter(function(l) { return !rev.removed.some(function(x) { return agCmaCompIs(l, x); }); });
    rev.added.forEach(function(a) { if (!sel.comps.some(function(l) { return agCmaCompIs(l, { mls: a.mls }); })) sel.comps.push(a); });
  }
  const before = JSON.stringify((sel.comps || []).map(function(l) { return l.mls || l.address; }));
  const street = agCmaParseAddress(address).street, subjectKey = agStreetKey(address);
  /* 2. comparables: removals (by MLS® or address) and additions (by MLS® only, checked in the feed) */
  for (let i = 0; i < cl.ops.length; i++) {
    const op = cl.ops[i];
    if (op.op === "remove_comp") {
      const hit = sel.comps.filter(function(l) { return agCmaCompIs(l, op); })[0], label = op.mls ? "MLS® " + op.mls : op.address;
      if (hit) { sel.comps = sel.comps.filter(function(l) { return l !== hit; }); rev.added = rev.added.filter(function(a) { return !agCmaCompIs(a, { mls: hit.mls }); }); if (!hit.added) rev.removed.push({ mls: hit.mls || null, address: hit.address }); done.push("removed " + hit.address); }
      else if (rev.removed.some(function(x) { return agCmaCompIs(x, op); })) noop.push(label + " was already removed");
      else refused.push(label + " isn't one of the comparables in this CMA.");
    }
    if (op.op === "add_comp") {
      if (sel.comps.some(function(l) { return agCmaCompIs(l, op); })) { noop.push("MLS® " + op.mls + " is already a comparable"); continue; }
      let lk = null;
      try { lk = await agFeedLookup(feed, op.mls); } catch (e) { refused.push("The MLS® feed didn't answer for " + op.mls + "."); continue; }
      const p = ((lk && lk.rows) || []).filter(function(x) { return agCmaCompIs({ mls: x.listingId }, op); })[0] || null;
      if (!p) { refused.push("MLS® " + op.mls + " isn't in the MLS® feed."); continue; }
      const st = String((p.mls || {}).status || ""), price = Number((p.sales || {}).closePrice) || Number(p.listPrice) || 0, sold = agSoldDay(p);
      if (agSameAddress(agCmaRowKey(p), subjectKey) || (sel.subject.mls && agCmaCompIs({ mls: p.listingId }, { mls: sel.subject.mls }))) { refused.push("MLS® " + op.mls + " is the home itself."); continue; }
      if (agFeedIsLease(p)) { refused.push("MLS® " + op.mls + " is a lease, not a sale."); continue; }
      if (st !== "Closed") { refused.push("MLS® " + op.mls + " is " + (st === "Active" ? "still for sale" : /pending|contract/i.test(st) ? "conditionally sold, not firm" : (st || "not sold").toLowerCase()) + ", so it can't be a sold comparable."); continue; }
      if (!price || !sold) { refused.push("The feed has no sale price or date for MLS® " + op.mls + "."); continue; }
      const oldest = new Date(Date.now() - Math.round(AG_CMA_REVISE.ADD_MAX_MONTHS * 30.4) * 86400000).toISOString().slice(0, 10);
      if (sold < oldest) { refused.push("MLS® " + op.mls + " sold on " + sold + ", more than " + AG_CMA_REVISE.ADD_MAX_MONTHS + " months ago."); continue; }
      /* QA S1: the same property class as the subject (the CMA's own type rules), and a sale inside this CMA's current window */
      const grp = agCmaGroup(p), want = sel.subject.group;
      if (want ? grp !== want : grp === "land") { refused.push("MLS® " + op.mls + " is " + (grp === "land" ? "vacant land" : "a " + (AG_CMA_GROUP_LABEL[grp] || "home of another type") + " home") + ", and this CMA compares " + (want ? AG_CMA_GROUP_LABEL[want] + " homes" : "homes, not land") + "."); continue; }
      const winRef = Date.parse((state.data_iso || new Date().toISOString().slice(0, 10)) + "T12:00:00Z"), winStart = new Date(winRef - Math.round(sel.months * 30.4) * 86400000).toISOString().slice(0, 10);
      if (sold < winStart) { refused.push("MLS® " + op.mls + " sold on " + sold + ", outside this CMA's " + sel.months + "-month window. To include it, widen the window with set_date_window_months (up to 24) first."); continue; }
      const g = p.geo || {}, s = sel.subject, km = s.lat != null && g.lat ? agKm(s.lat, s.lng, Number(g.lat), Number(g.lng)) : null;
      if (km != null && km > AG_CMA_REVISE.ADD_MAX_KM) { refused.push("MLS® " + op.mls + " is " + agCmaKmText(km) + " km from the home; comparables must be within " + AG_CMA_REVISE.ADD_MAX_KM + " km."); continue; }
      if (km == null) { const code = agCmaDistrictCode(p), want = (/^(\d{4})\b/.exec(String(s.district || "")) || [])[1] || null; if (!want || code !== want) { refused.push("MLS® " + op.mls + " can't be checked for distance and isn't in the home's MLS® district."); continue; } }
      const l = agListingSimple(p, feed.meta || {}); l.km = km == null ? null : Math.round(km * 100) / 100; l.same_street = agCmaRowSameStreet(p, street); l.in_window = true; l.ring = null; l.added = true; l.f = agCmaFacts(p); /* CMA-ADJUST */
      sel.comps.push(l); rev.added.push(l); rev.removed = rev.removed.filter(function(x) { return !agCmaCompIs(x, op) && !agCmaCompIs(l, x); });
      done.push("added MLS® " + l.mls + " (" + l.address + ")");
    }
    if (op.op === "set_price_range") { if (rev.price_range && rev.price_range.low === op.low && rev.price_range.high === op.high) noop.push("that price opinion is already set"); else { rev.price_range = { low: op.low, high: op.high }; done.push("agent's price opinion " + agDocFmtMoney(op.low) + " – " + agDocFmtMoney(op.high)); } }
  }
  if (refused.length) return { error: "I didn't change the CMA. " + refused.join(" ") };
  /* 3. derived selection facts, recomputed from the revised set */
  if (rev.facts.beds != null) sel.subject.beds = rev.facts.beds;
  if (rev.facts.baths != null) sel.subject.baths = rev.facts.baths;
  if (rev.facts.sqft != null) sel.subject.sqft = rev.facts.sqft;
  sel.out_of_window = sel.comps.filter(function(l) { return l.in_window === false; }).length;
  sel.selection.same_street = sel.same_street = sel.comps.filter(function(l) { return l.same_street; }).length;
  sel.enough_for_range = sel.comps.filter(function(l) { return l.in_window; }).length >= AG_CMA_RULES.MIN_FOR_RANGE;
  agCmaApplyLinks(sel, await agCmaSiteTemplate(env, tenant, feed));
  const fig = agCmaFigures(sel.comps, sel.actives, sel.enough_for_range, sel.subject /* CMA-ADJUST */), stats = fig.stats;
  if (!fig.inWin.length) return { error: "That would leave no comparable sales in the figures, so nothing was changed. Add a comparable or widen the radius or window." };
  if (JSON.stringify(sel.comps.map(function(l) { return l.mls || l.address; })) !== before) regenerate = true;
  state.sel = sel;
  /* 4. words. Plan first (QA N1): an unchanged request or one an existing version already has costs no model call */
  const subj = sel.subject, notes = rev.facts.notes != null ? rev.facts.notes : state.input.notes || null;
  const subject = { address: address, district: sel.selection.district, type: subj.group_label, beds: subj.beds, baths: subj.baths, sqft: subj.sqft }; /* what models see: never the agent's notes (QA R1) */
  const edits = {}; cl.ops.forEach(function(op) { if (op.op === "edit_text" && op.target === "summary") edits[op.target] = op.text; });
  const plan = [];
  ["summary"].forEach(function(t) {
    const prior = rev.text[t] || null;
    if (edits[t] != null && (!prior || prior.words !== edits[t])) { plan.push({ t: t, words: edits[t], fresh: true }); done.push(t === "summary" ? "summary reworded" : "agent's notes reworded"); rev.text[t] = { words: edits[t], text: null }; }
    else { if (edits[t] != null) noop.push("the " + t + " already says that"); if (t === "summary" && regenerate && prior) plan.push({ t: t, words: prior.words, fresh: false }); }
  });
  if (!done.length && !legacy) {
    const d0 = await agDocRow(env, user, row.id);
    return { ok: true, unchanged: true, doc: d0, version: row.version || 1, message: "Nothing changed: " + (noop.length ? noop.join("; ") : "the CMA already matches") + ".", noop: noop };
  }
  let sig = agCmaSig(state);
  const lineage = await agCmaLineage(env, tenant, user, state.root);
  const sameOf = function(sg) { const hits = lineage.filter(function(x) { return x.state && x.state.sig === sg; }); return hits.filter(function(x) { return x.row.format === row.format; })[0] || hits[0] || null; };
  const same = legacy ? null : sameOf(sig);
  if (same) { const d1 = await agDocRow(env, user, same.row.id); return { ok: true, unchanged: true, doc: d1, version: same.row.version || 1, message: "Version " + (same.row.version || 1) + " already has exactly these changes, so no new version was made.", noop: noop }; }
  let nar = state.narrative;
  if (regenerate) { const payload = agCmaNarrativeInput(subject, sel, stats, user); nar = agCmaNarrativeGuard(await agCmaNarrate(env, user, payload), payload); }
  const figures = { stats: stats, selection: sel.selection, subject: subject, sold: sel.comps.map(function(l) { return { address: l.address, sold: l.sold_price || null, list: l.price, beds: l.beds, baths: l.baths, dom: l.dom, sold_on: l.sold_date, km: l.km }; }) };
  for (let i = 0; i < plan.length; i++) {
    const pl = plan[i];
    const current = (nar && nar.summary) || agCmaPlainSummary(sel, fig);
    const rw = await agCmaRewrite(env, user, pl.t, pl.words, current, figures);
    if (rw.error && pl.fresh) return { error: rw.error };
    if (rw.error) { delete rev.text[pl.t]; done.push("summary back to the standard wording (the earlier rewording couldn't be redone for the new figures)"); continue; } /* QA N2: a re-pick never fails on an old edit */
    rev.text[pl.t] = { words: pl.words, text: rw.text };
  }
  state.narrative = nar; sig = agCmaSig(state);
  const version = 1 + Math.max.apply(null, lineage.map(function(x) { return x.row.version || (x.state && x.state.version) || 1; }).concat([row.version || 1, await agCmaMaxVersion(env, user, state.root)]));
  const changesText = done.join("; ") + (legacy ? (done.length ? "; " : "") + "comparables picked again from today's feed (this CMA was made before revisions)" : "");
  state.history = (state.history || []).concat([{ v: version, changes: changesText }]);
  state.version = version; state.parent = row.id; state.sig = sig;
  const facts = agDocFacts(user, agBrand(tenant));
  let clientName = null; if (row.client_id) { const c = await env.DB.prepare("SELECT name FROM ag_clients WHERE id = ? AND user_id = ?").bind(row.client_id, user.id).first(); clientName = c ? c.name : null; }
  if (!clientName && spec0 && spec0.client) clientName = spec0.client;
  const footer = agClip("Revised (version " + version + "): " + changesText, 150);
  const spec = agCmaSpec({ address: address, client: clientName, sel: sel, fig: fig, nar: nar, user: user, facts: facts, feedLabel: state.feed_label || "board data", notes: notes, rev: rev, version: version, history: state.history, footer: footer, dataLabel: state.data_label });
  spec._cma = state;
  const format = AG_DOC_FORMATS[row.format] ? row.format : "pdf";
  const bytes = await agDocBytes(env, tenant, user, spec, format);
  const stored = await agDocStore(env, tenant, user, { title: row.title, kind: "cma", format: format, client_id: row.client_id || null, spec: spec, bytes: bytes });
  const storedRow = await env.DB.prepare("SELECT key FROM ag_documents WHERE id = ?").bind(stored.id).first();
  if (!(await agDocClaimVersion(env, user, stored.id, storedRow && storedRow.key, state.root, version, row.id))) {
    /* QA S2: a second tap (or another device) saved version N first; answer with that one */
    const won = (await agCmaLineage(env, tenant, user, state.root)).filter(function(x) { return x.row.version === version && x.row.format === format; })[0];
    if (won && won.state && won.state.sig === sig) { const dw = await agDocRow(env, user, won.row.id); return { ok: true, unchanged: true, doc: dw, version: version, message: "Version " + version + " was just saved with these changes, so no second copy was made.", noop: [] }; }
    return { error: "Another change to this CMA was saved at the same moment (version " + version + "), so yours wasn't applied. Ask again to apply it on top of version " + version + "." };
  }
  const doc = await agDocRow(env, user, stored.id);
  await agLog(env, user.id, "document", "cma_revise/" + format + " " + address + " v" + version + " from #" + row.id + " · " + sel.comps.length + " comps · " + agClip(changesText, 300));
  return { ok: true, doc: doc, version: version, parent_id: row.id, changes: done, changes_text: changesText, stats: stats, comps: sel.comps.length, actives: sel.actives.length, selection: sel.selection, agent_range: rev.price_range || null,
    comps_used: sel.comps.map(function(l) { return l.address + (l.km != null ? " (" + l.km.toFixed(1) + " km)" : "") + (l.same_street ? " same street" : "") + (l.added ? " added by the agent" : "") + (l.in_window === false ? " older" : ""); }), comparables: agCmaCardComps(sel), subject_url: subj.url || null };
}
/* The chat tool's answer for cma_revise (the card is pushed by the tool runner, hook H2 in scripts/cma_revise_hooks.md). */
function agCmaReviseToolResult(r) {
  if (r.unchanged) return { ok: true, unchanged: true, document_id: r.doc ? r.doc.id : null, version: r.version, note: r.message, reply_rule: "No new version was made. Say so in one sentence using note; the card shows the current version." };
  return { ok: true, document_id: r.doc.id, title: r.doc.title, version: r.version, previous_document_id: r.parent_id, changes: r.changes_text, comparables: r.comps, suggested_range: r.stats.range_low ? [r.stats.range_low, r.stats.range_high] : null, median_sold: r.stats.median, agent_range: r.agent_range ? [r.agent_range.low, r.agent_range.high] : null, selection: r.selection, comps_used: r.comps_used, reply_rule: AG_CMA_REVISE_REPLY_RULE };
}

/* ---------- B6 (2026-11-24): documents in email drafts go as files, never as app links ---------- */
/* A link to /api/documents/<id>/file (any host, with or without ?dl=1) needs the agent's sign-in, so a client can't open it: the whole URL
   token goes, with a dangling lead-in ("here:", "Open it at", empty brackets), and the ids come back for attaching. Returns { ids, text }. */
function agDocLinksIn(text) {
  const ids = [], src = String(text || "");
  let out = src.replace(/(?:https?:\/\/)?(?:[a-z0-9-]+\.)*[a-z0-9-]*\/?api\/documents\/(\d+)\/file(?:\?[^\s)<>"']*)?/gi, function(m, id) { const n = parseInt(id, 10); if (n && ids.indexOf(n) < 0) ids.push(n); return "@@DOCLINK@@"; });
  if (!ids.length) return { ids: ids, text: src };
  out = out.replace(/[ \t]*\(\s*@@DOCLINK@@\s*\)/g, "@@DOCLINK@@")
    .replace(/[ \t]*(?:\b(?:you can )?(?:open|view|download|see|find|get|access)(?: it| the (?:file|pdf|report|cma|document))?(?: here| at| below)?|\bhere(?: is the link)?|\blink)\s*:?[ \t]*@@DOCLINK@@/gi, "@@DOCLINK@@")
    .replace(/:[ \t]*@@DOCLINK@@/g, ".@@DOCLINK@@").replace(/@@DOCLINK@@/g, "")
    .replace(/[ \t]+([.,;!?])/g, "$1").replace(/\.{2,}/g, ".").replace(/[ \t]{2,}/g, " ").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return { ids: ids, text: out };
}
/* QA 2026-11-24: never guess from history or titles (a buyer agent's "Re: showing at 18 Elm" must not get the seller's CMA). The only
   automatic attachment is a document built in THIS turn when the draft says it is attached / enclosed / the CMA, report or PDF. */
function agDocForDraft(cards, text) {
  const turn = (cards || []).filter(function(c) { return c && c.type === "document" && c.doc && c.doc.id; }).map(function(c) { return c.doc; });
  if (!turn.length) return null;
  return /\b(attach|attached|attaching|enclosed|cma|report|pdf)\b/i.test(String(text || "")) ? turn[turn.length - 1].id : null;
}

/* ---------- B5 (2026-11-24): the tenant's documents for its own website admin ----------
   GET /api/leads/documents?email=&address=&inquiryId=&limit=   and   GET /api/leads/documents/<id>/file[?download=1]
   Authorization: Bearer <the tenant's website lead key> (same lookup as POST /api/leads/in). Tenant-scoped: documents of every user of the
   tenant. Spec agreed with chat 4 (OIH admin): nrg-ai/DOCUMENTS-BRIDGE.md. Read-only; every call is logged as a docs_bridge event. */
const AG_BRIDGE_LIMITS = { list: 60, file: 120 }; /* calls per key per 10 minutes */
const agBridgeRefused = {}; /* unknown-key refusals logged once per key prefix per 10 minutes per isolate, so a bad caller can't fill ag_events */
function agBridgeAddress(r) { return r.kind === "cma" ? String(r.title || "").replace(/^CMA\s*\S\s*/, "").trim() || null : null; }
async function agDocsBridge(request, env, url, path) {
  if (request.method !== "GET") return agJson({ ok: false, error: "Not found." }, 404);
  const fm = path.match(/^\/api\/leads\/documents\/(\d+)\/file$/), kind = fm ? "file" : path === "/api/leads/documents" ? "list" : null;
  if (!kind) return agJson({ ok: false, error: "Not found." }, 404);
  const m = /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") || "");
  const conn = await agLeadKeyLookup(env, m ? m[1] : null);
  if (!conn) {
    const pre = m ? String(m[1]).trim().slice(0, 9).toLowerCase() : "none", now = Date.now();
    if (!agBridgeRefused[pre] || now - agBridgeRefused[pre] > 600000) { agBridgeRefused[pre] = now; await agLog(env, null, "docs_bridge", "refused · unknown key " + pre + "…"); }
    return agJson({ ok: false, error: "Unknown lead key." }, 401);
  }
  const tag = kind + " · tenant " + conn.tenant_id + " · conn " + conn.id + " ·";
  const recent = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_events WHERE type = 'docs_bridge' AND detail LIKE ? AND created_at >= ?").bind(tag + "%", new Date(Date.now() - 600000).toISOString()).first();
  if (recent && recent.c >= AG_BRIDGE_LIMITS[kind]) {
    const lk = "429 " + tag, now = Date.now();
    if (!agBridgeRefused[lk] || now - agBridgeRefused[lk] > 600000) { agBridgeRefused[lk] = now; await agLog(env, null, "docs_bridge", "limited · " + tag); } /* "limited ·" rows don't count toward the limit */
    return agJson({ ok: false, error: "Too many requests; try again in a few minutes." }, 429, { "retry-after": "600" });
  }
  if (kind === "file") {
    const r = await env.DB.prepare("SELECT * FROM ag_documents WHERE id = ? AND tenant_id = ?").bind(parseInt(fm[1], 10), conn.tenant_id).first();
    if (!r || !env.FILES) { await agLog(env, null, "docs_bridge", tag + " doc " + fm[1] + " · 404"); return agJson({ ok: false, error: "Not found." }, 404); }
    const obj = await env.FILES.get(r.key);
    if (!obj) { await agLog(env, null, "docs_bridge", tag + " doc " + r.id + " · gone"); return agJson({ ok: false, error: "Not found." }, 404); }
    await agLog(env, null, "docs_bridge", tag + " doc " + r.id);
    const dl = url.searchParams.get("download") === "1";
    return new Response(obj.body, { headers: { "content-type": AG_DOC_FORMATS[r.format] || "application/octet-stream", "content-disposition": (dl ? "attachment" : "inline") + "; filename=\"" + agDocFileName(r.title, r.format) + "\"", "cache-control": "private, no-store", "X-Robots-Tag": "noindex" } });
  }
  const email = agClip(url.searchParams.get("email"), 160).toLowerCase(), address = agClip(url.searchParams.get("address"), 200);
  const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") || "50", 10) || 50));
  /* all=1 (2026-11-29, the OIH admin's "NRG Agent" tab): every document of the tenant, every kind and user, newest first, paged by an id
     cursor (before=<id>, answer next_before). Wins over email/address. The 10 agreed fields plus version and parent_id (this mode only:
     the other modes keep their exact shape, which journey_test.py pins). */
  if (url.searchParams.get("all") === "1") {
    const vc = (await agDocCols(env)).indexOf("parent_id") >= 0; /* read-only; the columns arrive with agEnsureTables (hook H9) */
    const before = parseInt(url.searchParams.get("before") || "0", 10) || 0;
    const page = ((await env.DB.prepare("SELECT d.id, d.title, d.kind, d.format, d.size, d.created_at, d.client_id, " + (vc ? "d.version, d.parent_id" : "NULL AS version, NULL AS parent_id") + ", c.name AS client_name, c.email AS client_email FROM ag_documents d LEFT JOIN ag_clients c ON c.id = d.client_id WHERE d.tenant_id = ? AND (? = 0 OR d.id < ?) ORDER BY d.id DESC LIMIT ?").bind(conn.tenant_id, before, before, limit + 1).all()).results) || [];
    const more = page.length > limit, list = page.slice(0, limit).map(function(r) {
      return { id: r.id, title: r.title, kind: AG_DOC_KINDS.indexOf(r.kind) >= 0 ? r.kind : "other", clientEmail: r.client_email || null, clientName: r.client_name || null, address: agBridgeAddress(r), oihInquiryId: null, createdAt: Date.parse(r.created_at) || null, contentType: AG_DOC_FORMATS[r.format] || "application/octet-stream", bytes: r.size || 0, version: r.version || 1, parent_id: r.parent_id || null };
    });
    const nextBefore = more && list.length ? list[list.length - 1].id : null;
    await agLog(env, null, "docs_bridge", tag + " " + list.length + " docs · all" + (before ? " · before " + before : ""));
    return agJson({ ok: true, documents: list, next_before: nextBefore });
  }
  if (!email && !address) return agJson({ ok: false, error: "Give email or address (inquiryId alone is not used yet)." }, 400);
  const rows = ((await env.DB.prepare("SELECT d.id, d.title, d.kind, d.format, d.size, d.created_at, d.client_id, c.name AS client_name, c.email AS client_email FROM ag_documents d LEFT JOIN ag_clients c ON c.id = d.client_id WHERE d.tenant_id = ? ORDER BY d.id DESC LIMIT 500").bind(conn.tenant_id).all()).results) || [];
  const staff = email ? await env.DB.prepare("SELECT id FROM ag_users WHERE tenant_id = ? AND lower(email) = ?").bind(conn.tenant_id, email).first() : null;
  const ak = address ? agStreetKey(address) : null;
  const addrMatch = function(r) {
    if (!ak || !ak.num || !ak.name) return false;
    const subj = agBridgeAddress(r); if (subj) return agSameAddress(agStreetKey(subj), ak);
    const t = " " + String(r.title || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ") + " ";
    return t.indexOf(" " + ak.num + " " + ak.name + " ") >= 0;
  };
  const out = rows.filter(function(r) { return (email && r.client_email && String(r.client_email).trim().toLowerCase() === email) || (email && staff && !r.client_id) || addrMatch(r); }).slice(0, limit).map(function(r) {
    return { id: r.id, title: r.title, kind: AG_DOC_KINDS.indexOf(r.kind) >= 0 ? r.kind : "other", clientEmail: r.client_email || null, clientName: r.client_name || null, address: agBridgeAddress(r), oihInquiryId: null, createdAt: Date.parse(r.created_at) || null, contentType: AG_DOC_FORMATS[r.format] || "application/octet-stream", bytes: r.size || 0 };
  });
  await agLog(env, null, "docs_bridge", tag + " " + out.length + " docs" + (email ? " · by email" : "") + (address ? " · by address" : ""));
  return agJson({ ok: true, documents: out });
}

/* ---------- API: /api/documents* ---------- */
async function agDocsApi(request, env, user, path, url) {
  const tenant = await agTenantFor(env, user);
  if (path === "/api/documents" && request.method === "GET") return agJson({ ok: true, documents: await agDocList(env, user, parseInt(url.searchParams.get("client_id") || "0", 10) || null, agClip(url.searchParams.get("q"), 80)), formats: Object.keys(AG_DOC_FORMATS), per_day: AG_DOC_PER_DAY });
  const fm = path.match(/^\/api\/documents\/(\d+)\/file$/);
  if (fm && request.method === "GET") {
    const r = await env.DB.prepare("SELECT * FROM ag_documents WHERE id = ? AND user_id = ?").bind(parseInt(fm[1], 10), user.id).first();
    if (!r || !env.FILES) return agJson({ ok: false, error: "Not found." }, 404);
    const obj = await env.FILES.get(r.key); if (!obj) return agJson({ ok: false, error: "The file is gone." }, 404);
    if (!r.opened_at) { try { await env.DB.prepare("UPDATE ag_documents SET opened_at = ? WHERE id = ?").bind(agNow(), r.id).run(); } catch (e) { /* column arrives with agEnsureTables */ } } /* first open (2026-11-20) */
    const dl = url.searchParams.get("dl") === "1" || (r.format !== "pdf" && r.format !== "html");
    return new Response(obj.body, { headers: { "content-type": AG_DOC_FORMATS[r.format] || "application/octet-stream", "content-disposition": (dl ? "attachment" : "inline") + "; filename=\"" + agDocFileName(r.title, r.format) + "\"", "cache-control": "private, no-store", "X-Robots-Tag": "noindex", "Content-Security-Policy": "default-src 'none'; img-src https: data:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com" } });
  }
  if (request.method !== "POST") return agJson({ ok: false, error: "Not found." }, 404);
  let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
  const dm = path.match(/^\/api\/documents\/(\d+)\/(delete|convert|revise)$/);
  if (dm && dm[2] === "delete") {
    const r = await env.DB.prepare("SELECT * FROM ag_documents WHERE id = ? AND user_id = ?").bind(parseInt(dm[1], 10), user.id).first();
    if (!r) return agJson({ ok: false, error: "Not found." }, 404);
    if (env.FILES) { try { await env.FILES.delete(r.key); } catch (e) { /* gone */ } }
    await env.DB.prepare("DELETE FROM ag_documents WHERE id = ?").bind(r.id).run();
    return agJson({ ok: true });
  }
  if (dm && dm[2] === "revise") { user._access = user._access || await agAccessFor(env, user, false); try { const r = await agCmaRevise(env, tenant, user, { document_id: parseInt(dm[1], 10), changes: b.changes }); return agJson(r.error ? { ok: false, error: r.error } : r, r.error ? 400 : 200); } catch (e) { await agLog(env, user.id, "cma_error", "revise: " + agClip(String(e && e.stack || e), 900)); return agJson({ ok: false, error: "Couldn't revise the CMA: " + agClip(String(e && e.message || e), 160) }, 502); } }
  if (dm && dm[2] === "convert") { try { const r = await agDocConvert(env, tenant, user, parseInt(dm[1], 10), String(b.format || "")); return agJson(r.error ? { ok: false, error: r.error } : r, r.error ? 400 : 200); } catch (e) { return agJson({ ok: false, error: "Couldn't convert: " + agClip(String(e && e.message || e), 160) }, 502); } }
  if (path === "/api/documents/create") { user._access = user._access || await agAccessFor(env, user, false); try { const r = await agDocCreate(env, tenant, user, b); return agJson(r.error ? { ok: false, error: r.error } : { ok: true, doc: r.doc }, r.error ? 400 : 200); } catch (e) { return agJson({ ok: false, error: "Couldn't make the document: " + agClip(String(e && e.message || e), 160) }, 502); } }
  if (path === "/api/documents/cma") { user._access = user._access || await agAccessFor(env, user, false); try { const r = await agCmaCreate(env, tenant, user, b); return agJson(r.error ? { ok: false, error: r.error } : r, r.error ? 400 : 200); } catch (e) { return agJson({ ok: false, error: "Couldn't make the CMA: " + agClip(String(e && e.message || e), 160) }, 502); } }
  return agJson({ ok: false, error: "Not found." }, 404);
}
