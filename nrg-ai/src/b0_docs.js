/* ---------- Documents (2026-11-10): PDF, Word, PowerPoint and HTML made inside the Worker ----------
   A document is a small JSON "spec" ({title, subtitle, sections:[{heading, blocks:[...]}]}) written by Sonnet from the agent's brief
   (create_document) or assembled from the tenant's MLS® feed (cma_report), rendered by one of four writers below in the tenant's
   brand (colours, logo, fonts by name), stored in the FILES bucket under docs/<tenant>/<user>/<id>.<ext> with a row in ag_documents,
   shown as a card with Open/Download, and attachable to email drafts (attach_document_ids). No library: the PDF writer uses the
   standard Helvetica fonts with the AFM widths below (WinAnsi text), decodes PNG logos itself (DecompressionStream) and embeds JPEG
   photos as-is; Word and PowerPoint files are OpenXML parts in a store/deflate zip written here. */
const AG_PDF_W = {"R":[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],"B":[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556],"I":[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500]}; /* Helvetica / Bold / Oblique advance widths for WinAnsi 32..255, from the AFM via reportlab */
const AG_DOC_FORMATS = { pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", html: "text/html; charset=UTF-8" };
const AG_DOC_KINDS = ["report", "letter", "guide", "presentation", "checklist", "proposal", "newsletter", "listing", "cma", "other"];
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
/* Renders a spec to PDF bytes. images: { url: {type, bytes, w, h} }; logo: decoded PNG ({w,h,rgb,alpha}) or JPEG ({type:"jpeg",bytes,w,h}). */
async function agDocPdf(spec, brand, facts, images, logo) {
  const W = 612, H = 792, M = 54, CW = W - 2 * M, FOOT = 40, col = agDocColors(brand);
  const pri = agHexRgb(col.primary), ink = agHexRgb(col.ink), muted = agHexRgb(col.muted), acc = agHexRgb(col.accent);
  const rgb = function(c) { return agPdfNum(c[0]) + " " + agPdfNum(c[1]) + " " + agPdfNum(c[2]); };
  const pages = []; let cs = [], y = H - M, pageIndex = 0; const xobjs = {}; let xn = 0;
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
        const widths = b.columns.map(function(c, ci) { let mx = agPdfWidth(c, "B", fs); b.rows.forEach(function(r) { mx = Math.max(mx, Math.min(agPdfWidth(r[ci] || "", "R", fs), 200)); }); return mx + 2 * pad; });
        let tot = 0; widths.forEach(function(w) { tot += w; }); const ws = widths.map(function(w) { return w * CW / tot; });
        const align = b.align || b.columns.map(function(c, ci) { return b.rows.every(function(r) { return /^\s*[-$\d.,%]+\s*$/.test(r[ci] || "") || !(r[ci] || "").trim(); }) ? "r" : "l"; });
        const drawRow = function(cells, font, color, bg) {
          const linesPer = cells.map(function(c, ci) { return agPdfWrap(c || "", font, fs, ws[ci] - 2 * pad); }); const nl = Math.max.apply(null, linesPer.map(function(l) { return l.length; })); const rh = nl * fs * 1.35 + 2 * pad;
          need(rh); if (bg) rect(M, y - rh, CW, rh, bg); let x = M; const top = y;
          linesPer.forEach(function(lines, ci) { y = top - pad; lines.forEach(function(ln) { y -= fs * 1.0; const tw = agPdfWidth(ln, font, fs); const xx = align[ci] === "r" ? x + ws[ci] - pad - tw : x + pad; cs.push("BT /F" + (font === "B" ? 2 : 1) + " " + fs + " Tf " + rgb(color) + " rg 1 0 0 1 " + agPdfNum(xx) + " " + agPdfNum(y) + " Tm (" + agPdfEnc(ln) + ") Tj ET"); y -= fs * 0.35; }); x += ws[ci]; });
          y = top - rh; return rh;
        };
        need(40); drawRow(b.columns, "B", [1, 1, 1], pri);
        b.rows.forEach(function(r, ri) { drawRow(r, "R", ink, ri % 2 ? agHexRgb("#f4f5f7") : null); hline(M, M + CW, y, agHexRgb("#e3e5ea"), 0.4); });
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
  const pagesId = objs.length + 1 + pages.length * 2; /* reserved after content+page objects */
  const pageIds = pages.map(function(pc) {
    const body = Uint8Array.from(pc.join("\n"), function(c) { return c.charCodeAt(0) & 255; });
    const cid = add("<< /Length " + body.length + " >>", body);
    return add("<< /Type /Page /Parent " + pagesId + " 0 R /MediaBox [0 0 " + W + " " + H + "] /Resources " + res + " /Contents " + cid + " 0 R >>");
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
    if (b.type === "table") return "<table><thead><tr>" + b.columns.map(function(c) { return "<th>" + e(c) + "</th>"; }).join("") + "</tr></thead><tbody>" + b.rows.map(function(r) { return "<tr>" + r.map(function(c) { return "<td" + (/^\s*[-$\d.,%]+\s*$/.test(c || "") ? " class=\"n\"" : "") + ">" + e(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>";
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
    "<footer>Prepared by " + e(facts.agent) + (facts.brokerage ? ", " + e(facts.brokerage) : "") + " · " + e(facts.email) + "</footer></main></body></html>";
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
  const run = function(t, o) { o = o || {}; return "<w:r><w:rPr>" + (o.b ? "<w:b/>" : "") + (o.i ? "<w:i/>" : "") + (o.color ? "<w:color w:val=\"" + o.color + "\"/>" : "") + (o.sz ? "<w:sz w:val=\"" + o.sz + "\"/>" : "") + (o.font ? "<w:rFonts w:ascii=\"" + o.font + "\" w:hAnsi=\"" + o.font + "\"/>" : "") + "</w:rPr><w:t xml:space=\"preserve\">" + agXml(t) + "</w:t></w:r>"; };
  const para = function(runs, o) { o = o || {}; return "<w:p><w:pPr>" + (o.style ? "<w:pStyle w:val=\"" + o.style + "\"/>" : "") + (o.num != null ? "<w:numPr><w:ilvl w:val=\"0\"/><w:numId w:val=\"" + o.num + "\"/></w:numPr>" : "") + (o.border ? "<w:pBdr><w:left w:val=\"single\" w:sz=\"18\" w:space=\"8\" w:color=\"" + AC + "\"/></w:pBdr>" : "") + (o.after != null ? "<w:spacing w:after=\"" + o.after + "\"/>" : "") + (o.jc ? "<w:jc w:val=\"" + o.jc + "\"/>" : "") + (o.pb ? "<w:pageBreakBefore/>" : "") + "</w:pPr>" + runs + "</w:p>"; };
  const media = [], rels = [{ id: "rId1", type: AG_OX_R + "/styles", target: "styles.xml" }, { id: "rId2", type: AG_OX_R + "/numbering", target: "numbering.xml" }, { id: "rId3", type: AG_OX_R + "/header", target: "header1.xml" }];
  let rid = 4, imgN = 0;
  const picture = function(im, maxWin, maxHin, name) {
    imgN++; const id = "rId" + (rid++), ext = im.type === "jpeg" ? "jpeg" : "png"; media.push({ name: "media/" + name + "." + ext, data: im.bytes }); rels.push({ id: id, type: AG_OX_R + "/image", target: "media/" + name + "." + ext });
    const s = Math.min(maxWin * 914400 / im.w, maxHin * 914400 / im.h), cx = Math.round(im.w * s), cy = Math.round(im.h * s);
    return "<w:r><w:drawing><wp:inline distT=\"0\" distB=\"0\" distL=\"0\" distR=\"0\"><wp:extent cx=\"" + cx + "\" cy=\"" + cy + "\"/><wp:docPr id=\"" + imgN + "\" name=\"" + name + "\"/><a:graphic xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\"><a:graphicData uri=\"http://schemas.openxmlformats.org/drawingml/2006/picture\"><pic:pic xmlns:pic=\"http://schemas.openxmlformats.org/drawingml/2006/picture\"><pic:nvPicPr><pic:cNvPr id=\"" + imgN + "\" name=\"" + name + "\"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed=\"" + id + "\"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"" + cx + "\" cy=\"" + cy + "\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>";
  };
  const cell = function(t, w, o) { o = o || {}; return "<w:tc><w:tcPr><w:tcW w:w=\"" + w + "\" w:type=\"dxa\"/>" + (o.fill ? "<w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"" + o.fill + "\"/>" : "") + "<w:tcMar><w:top w:w=\"60\" w:type=\"dxa\"/><w:left w:w=\"100\" w:type=\"dxa\"/><w:bottom w:w=\"60\" w:type=\"dxa\"/><w:right w:w=\"100\" w:type=\"dxa\"/></w:tcMar></w:tcPr>" + para(run(t, { b: o.b, color: o.color, sz: o.sz }), { after: 0, jc: o.jc }) + "</w:tc>"; };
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
        body += table("<w:tr><w:trPr><w:tblHeader/></w:trPr>" + b.columns.map(function(c, ci) { return cell(c, w, { b: true, color: "FFFFFF", fill: P, sz: 19, jc: align[ci] }); }).join("") + "</w:tr>" + b.rows.map(function(r, ri) { return "<w:tr>" + b.columns.map(function(c, ci) { return cell(r[ci] || "", w, { fill: ri % 2 ? "F7F8FA" : null, sz: 19, jc: align[ci] }); }).join("") + "</w:tr>"; }).join(""), widths); }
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
  const rpr = function(o) { o = o || {}; return "<a:rPr lang=\"en-CA\" sz=\"" + (o.sz || 1800) + "\"" + (o.b ? " b=\"1\"" : "") + (o.i ? " i=\"1\"" : "") + " dirty=\"0\"><a:solidFill><a:srgbClr val=\"" + (o.color || INK) + "\"/></a:solidFill><a:latin typeface=\"" + (o.font || bf) + "\"/></a:rPr>"; };
  const parag = function(t, o) { o = o || {}; return "<a:p><a:pPr" + (o.algn ? " algn=\"" + o.algn + "\"" : "") + (o.bullet ? " marL=\"285750\" indent=\"-285750\"" : "") + ">" + (o.spc ? "<a:spcBef><a:spcPts val=\"" + o.spc + "\"/></a:spcBef>" : "") + (o.bullet ? "<a:buClr><a:srgbClr val=\"" + P + "\"/></a:buClr><a:buChar char=\"" + (o.bullet === true ? "•" : agXml(o.bullet)) + "\"/>" : "<a:buNone/>") + "</a:pPr><a:r>" + rpr(o) + "<a:t>" + agXml(t) + "</a:t></a:r></a:p>"; };
  let sid = 1;
  const shape = function(x, y, w, h, fill, paras, o) { o = o || {}; sid++; return "<p:sp><p:nvSpPr><p:cNvPr id=\"" + sid + "\" name=\"Shape " + sid + "\"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x=\"" + Math.round(x) + "\" y=\"" + Math.round(y) + "\"/><a:ext cx=\"" + Math.round(w) + "\" cy=\"" + Math.round(h) + "\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom>" + (fill ? "<a:solidFill><a:srgbClr val=\"" + fill + "\"/></a:solidFill>" : "<a:noFill/>") + "<a:ln><a:noFill/></a:ln></p:spPr><p:txBody><a:bodyPr wrap=\"square\" lIns=\"" + (o.ins != null ? o.ins : 91440) + "\" tIns=\"" + (o.ins != null ? o.ins : 45720) + "\" rIns=\"" + (o.ins != null ? o.ins : 91440) + "\" bIns=\"" + (o.ins != null ? o.ins : 45720) + "\" anchor=\"" + (o.anchor || "t") + "\"" + (o.fit ? "><a:normAutofit/></a:bodyPr>" : "/>") + "<a:lstStyle/>" + (paras || "<a:p><a:endParaRPr lang=\"en-CA\"/></a:p>") + "</p:txBody></p:sp>"; };
  const slides = [], media = []; let imgN = 0;
  const pic = function(rels, im, x, y, maxW, maxH, name) { imgN++; const ext = im.type === "jpeg" ? "jpeg" : "png", fname = "media/" + name + "." + ext; if (!media.some(function(m) { return m.name === fname; })) media.push({ name: fname, data: im.bytes }); const id = "rId" + (rels.length + 1); rels.push({ id: id, type: AG_OX_R + "/image", target: "../" + fname }); const s = Math.min(maxW / im.w, maxH / im.h), cx = Math.round(im.w * s), cy = Math.round(im.h * s); sid++;
    return "<p:pic><p:nvPicPr><p:cNvPr id=\"" + sid + "\" name=\"" + name + "\"/><p:cNvPicPr><a:picLocks noChangeAspect=\"1\"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed=\"" + id + "\"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x=\"" + Math.round(x) + "\" y=\"" + Math.round(y) + "\"/><a:ext cx=\"" + cx + "\" cy=\"" + cy + "\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom></p:spPr></p:pic>"; };
  const tableXml = function(x, y, w, columns, rows, fs) { sid++; const n = columns.length, cw = Math.floor(w / n), rh = Math.round(0.36 * IN); const align = columns.map(function(c, ci) { return rows.every(function(r) { return /^\s*[-$\d.,%]+\s*$/.test(r[ci] || "") || !(r[ci] || "").trim(); }) ? "r" : "l"; });
    const tc = function(t, o) { return "<a:tc><a:txBody><a:bodyPr/><a:lstStyle/>" + parag(t, { sz: fs, b: o.b, color: o.color, algn: o.algn }) + "</a:txBody><a:tcPr marL=\"72000\" marR=\"72000\" marT=\"36000\" marB=\"36000\">" + (o.fill ? "<a:solidFill><a:srgbClr val=\"" + o.fill + "\"/></a:solidFill>" : "<a:noFill/>") + "</a:tcPr></a:tc>"; };
    return "<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id=\"" + sid + "\" name=\"Table " + sid + "\"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp=\"1\"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x=\"" + Math.round(x) + "\" y=\"" + Math.round(y) + "\"/><a:ext cx=\"" + (cw * n) + "\" cy=\"" + (rh * (rows.length + 1)) + "\"/></p:xfrm><a:graphic><a:graphicData uri=\"http://schemas.openxmlformats.org/drawingml/2006/table\"><a:tbl><a:tblPr firstRow=\"1\" bandRow=\"1\"/><a:tblGrid>" + columns.map(function() { return "<a:gridCol w=\"" + cw + "\"/>"; }).join("") + "</a:tblGrid>" +
      "<a:tr h=\"" + rh + "\">" + columns.map(function(c, ci) { return tc(c, { b: true, color: "FFFFFF", fill: P, algn: align[ci] }); }).join("") + "</a:tr>" + rows.map(function(r, ri) { return "<a:tr h=\"" + rh + "\">" + columns.map(function(c, ci) { return tc(r[ci] || "", { fill: ri % 2 ? "F4F5F7" : "FFFFFF", algn: align[ci] }); }).join("") + "</a:tr>"; }).join("") + "</a:tbl></a:graphicData></a:graphic></p:graphicFrame>"; };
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
        else if (b.type === "table") { const rows = b.rows.slice(0, 10); s += tableXml(left, y, width, b.columns, rows, rows.length > 6 || b.columns.length > 5 ? 1000 : 1200); y += (rows.length + 1) * 0.36 * IN + 0.2 * IN; }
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
  const out = {}; let n = 0;
  for (let i = 0; i < spec.sections.length; i++) for (let j = 0; j < spec.sections[i].blocks.length; j++) {
    const b = spec.sections[i].blocks[j]; if (b.type !== "image" || out[b.url] || n >= AG_DOC_IMAGES_MAX) continue;
    n++; const im = await agDocImage(b.url); if (im) out[b.url] = im;
  }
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
function agDocPublic(r) { return { id: r.id, title: r.title, kind: r.kind, format: r.format, size: r.size, client: r.client_name || null, client_id: r.client_id || null, created_at: r.created_at, url: "/api/documents/" + r.id + "/file", download: "/api/documents/" + r.id + "/file?dl=1", name: agDocFileName(r.title, r.format) }; }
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
const AG_DOC_SYSTEM = "You write the full content of a professional document for a Canadian real estate professional, in their voice, as ONE JSON object and nothing else (no markdown fences):\n" +
  "{\"title\", \"subtitle\" (optional, short), \"sections\": [{\"heading\", \"blocks\": [block...]}]}\n" +
  "Block types: {\"type\":\"p\",\"text\"} paragraph; {\"type\":\"h\",\"text\"} sub-heading; {\"type\":\"bullets\",\"items\":[...]}; {\"type\":\"numbers\",\"items\":[...]}; {\"type\":\"table\",\"columns\":[...],\"rows\":[[...],...]} (up to 6 columns, cells are short strings); {\"type\":\"kpis\",\"items\":[{\"label\",\"value\"}]} (2 to 4 headline numbers); {\"type\":\"quote\",\"text\"}; {\"type\":\"note\",\"text\"} small print; {\"type\":\"bar\",\"title\",\"rows\":[{\"label\",\"value\"(number),\"text\"(optional display)}],\"money\":true|false} simple bar chart.\n" +
  "Rules: plain, warm, specific, no hype and no exclamation marks; Canadian spelling and CAD; never invent prices, statistics, addresses, names or legal facts: when a figure isn't in the brief, write the structure with a clearly marked placeholder like [confirm: 2025 sale price] instead of a number; respect CASL, PIPEDA and RECO/TRESA; recommend the client's lawyer, lender or accountant for legal, mortgage and tax matters. " +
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
  const ask = { kind: kind, format: format, title: title || null, length: ["short", "medium", "long"].indexOf(input.length) >= 0 ? input.length : "medium", brief: brief, date: facts.date,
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
  await agLog(env, user.id, "document", kind + "/" + format + " " + spec.title + " " + bytes.length);
  return { ok: true, doc: doc, spec: spec };
}
async function agDocConvert(env, tenant, user, id, format) {
  const r = await env.DB.prepare("SELECT * FROM ag_documents WHERE id = ? AND user_id = ?").bind(id, user.id).first();
  if (!r) return { error: "That document isn't yours or no longer exists." };
  if (!AG_DOC_FORMATS[format]) return { error: "Formats: pdf, docx, pptx, html." };
  let spec = null; try { spec = r.spec_json ? JSON.parse(r.spec_json) : null; } catch (e) { spec = null; }
  if (!spec) return { error: "That document can't be converted (no source)." };
  const bytes = await agDocBytes(env, tenant, user, spec, format);
  const doc = await agDocStore(env, tenant, user, { title: r.title, kind: r.kind, format: format, client_id: r.client_id, spec: spec, bytes: bytes });
  return { ok: true, doc: doc };
}

/* ---------- cma_report: comparables from the tenant's MLS® feed ---------- */
function agMedian(a) { if (!a.length) return 0; const s = a.slice().sort(function(x, y) { return x - y; }); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
function agPct(a, p) { if (!a.length) return 0; const s = a.slice().sort(function(x, y) { return x - y; }); const i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); }
function agRound(n, step) { return Math.round(n / step) * step; }
const AG_CMA_NARRATIVE = "You write the narrative of a comparative market analysis (CMA) for a Canadian real estate agent to give a seller or buyer. Reply with ONE JSON object only: {\"summary\": one paragraph on what the comparables say about this market segment, \"comparables\": one paragraph on how the sold homes compare to the subject (beds, size, condition unknowns, days on market), \"pricing\": one paragraph that explains the suggested list price range and what would push toward the top or bottom, \"next_steps\": [3 to 5 short items]}. Plain, warm, specific, no hype, no exclamation marks, Canadian spelling, CAD. Use only the numbers given; never invent sales, prices or facts about the subject. It is an opinion of value, not an appraisal.";
async function agCmaCreate(env, tenant, user, input) {
  const address = agClip(input.address, 200); if (!address) return { error: "Which property? Give the address." };
  if (user._access && user._access.mls === false) return { error: "The MLS® feed isn't part of the " + (user._access.label || "current") + " plan, so a CMA with live comparables isn't available; moving to NRG Agent Pro adds it." };
  const feed = await agFeedConn(env, tenant); if (!feed) return { error: "No MLS® feed is connected for this account yet, so there are no comparables to pull. NRGTech connects it during onboarding." };
  if (!(await agDocCapOk(env, user))) return { error: "That's " + AG_DOC_PER_DAY + " documents today; more tomorrow." };
  const format = AG_DOC_FORMATS[input.format] ? input.format : "pdf";
  const beds = Number(input.beds) || null, baths = Number(input.baths) || null, sqft = Number(input.sqft) || null, months = Math.min(24, Math.max(1, Number(input.months) || 6));
  const area = agClip(input.area, 80) || agClip(String(address).split(",").slice(1).join(",").replace(/\b(ON|Ontario|Canada|K\d[A-Z]\s?\d[A-Z]\d)\b/g, "").trim(), 80) || null;
  const type = agClip(input.type, 20) || "any";
  const client = input.client_name ? await agFindClient(env, user.id, input.client_name) : null;
  const since = agAddDays(agNow().slice(0, 10), -Math.round(months * 30.4));
  let sold;
  try { sold = await agFeedSearch(env, tenant, { area: area, type: type, min_beds: beds ? Math.max(1, beds - 1) : undefined, status: "sold", max_results: 20, sort: "newest" }, feed); } catch (e) { return { error: agClip(String(e && e.message || e), 200) }; }
  if (sold.error) return sold;
  let comps = sold.listings.filter(function(l) { return (!beds || l.beds == null || l.beds <= beds + 1) && (!l.sold_date || l.sold_date >= since); });
  if (comps.length < 3) comps = sold.listings.filter(function(l) { return !l.sold_date || l.sold_date >= since; });
  if (comps.length < 3) comps = sold.listings.slice();
  if (!comps.length) return { error: "No sold comparables came back for " + (area || "that area") + " in the feed; try a wider area or a different property type." };
  comps.sort(function(a, b) { return String(b.sold_date || b.updated || "").localeCompare(String(a.sold_date || a.updated || "")); });
  comps = comps.slice(0, 10);
  let active = { listings: [] }; try { active = await agFeedSearch(env, tenant, { area: area, type: type, min_beds: beds ? Math.max(1, beds - 1) : undefined, status: "active", max_results: 8, sort: "newest" }, feed); } catch (e) { active = { listings: [] }; }
  const actives = (active.listings || []).filter(function(l) { return !beds || l.beds == null || l.beds <= beds + 1; }).slice(0, 8);
  const soldPrices = comps.map(function(l) { return l.sold_price || l.price; }).filter(Boolean);
  const med = agMedian(soldPrices), lo = agRound(soldPrices.length >= 4 ? agPct(soldPrices, 0.25) : med * 0.95, 5000), hi = agRound(soldPrices.length >= 4 ? agPct(soldPrices, 0.75) : med * 1.05, 5000);
  const doms = comps.map(function(l) { return l.dom; }).filter(function(x) { return x != null; });
  const ratios = comps.filter(function(l) { return l.sold_price && l.price; }).map(function(l) { return l.sold_price / l.price; });
  const stats = { n: comps.length, median: agRound(med, 1000), low: Math.min.apply(null, soldPrices), high: Math.max.apply(null, soldPrices), avg_dom: doms.length ? Math.round(doms.reduce(function(a, b) { return a + b; }, 0) / doms.length) : null, ratio: ratios.length ? Math.round(1000 * ratios.reduce(function(a, b) { return a + b; }, 0) / ratios.length) / 10 : null, range_low: lo, range_high: hi, actives: actives.length, active_median: actives.length ? agRound(agMedian(actives.map(function(l) { return l.price; }).filter(Boolean)), 1000) : null, exact_sold_prices: soldPrices.length === comps.length && comps.every(function(l) { return l.sold_price; }) };
  const subject = { address: address, area: area, type: type !== "any" ? type : null, beds: beds, baths: baths, sqft: sqft, notes: agClip(input.notes, 600) };
  let nar = null;
  if (env.ANTHROPIC_API_KEY) {
    try {
      const res = await callClaudeModel(env, AG_DOC_MODEL, AG_CMA_NARRATIVE, [{ role: "user", content: JSON.stringify({ subject: subject, stats: stats, months: months, sold: comps.map(function(l) { return { address: l.address, sold: l.sold_price || null, list: l.price, beds: l.beds, baths: l.baths, sqft: l.sqft, dom: l.dom, sold_on: l.sold_date, type: l.type }; }), active: actives.map(function(l) { return { address: l.address, list: l.price, beds: l.beds, baths: l.baths, dom: l.dom }; }), agent: { name: user.name || "", brokerage: user.brokerage || "" } }) }], 1800, { thinking: { type: "between_tools" }, effort: "medium" } /* Sonnet 5.5 refuses thinking "disabled"; between_tools is its off switch (same as AG_CHAT_CONFIGS.sonnet55) */);
      await agJobUsage(env, user.id, "cma", res);
      const m = /\{[\s\S]*\}/.exec(res.text || ""); nar = m ? JSON.parse(m[0]) : null;
    } catch (e) { await agLog(env, user.id, "cma_error", agClip(String(e && e.message || e), 200)); nar = null; }
  }
  const money = agDocFmtMoney, brand = agBrand(tenant), facts = agDocFacts(user, brand);
  const soldRows = comps.map(function(l) { return [l.address + (l.city ? ", " + l.city : ""), l.sold_price ? money(l.sold_price) : "n/a", money(l.price), l.beds != null ? String(l.beds) : "", l.baths != null ? String(l.baths) : "", l.dom != null ? String(l.dom) : "", l.sold_date || ""]; });
  const photos = comps.filter(function(l) { return l.photo; }).slice(0, 4).map(function(l) { return { type: "image", url: l.photo, caption: l.address + (l.sold_price ? " · sold " + money(l.sold_price) : " · listed " + money(l.price)) + (l.sold_date ? " on " + l.sold_date : "") }; });
  const spec = { title: "Comparative Market Analysis", subtitle: address, client: client ? client.name : agClip(input.client_name, 120), date: facts.date, cover: true, sections: [
    { heading: "At a glance", blocks: [{ type: "kpis", items: [{ label: "Suggested list price range", value: money(lo) + " – " + money(hi) }, { label: "Median sold price (" + stats.n + " comparables)", value: money(stats.median) }, { label: "Average days on market", value: stats.avg_dom != null ? String(stats.avg_dom) : "n/a" }, { label: stats.ratio ? "Sold-to-list ratio" : "Active competition", value: stats.ratio ? stats.ratio + "%" : String(stats.actives) }] },
      { type: "p", text: nar && nar.summary ? nar.summary : "The " + stats.n + " most recent sold comparables in " + (area || "the area") + " range from " + money(stats.low) + " to " + money(stats.high) + ", with a median of " + money(stats.median) + (stats.avg_dom != null ? " and an average of " + stats.avg_dom + " days on market" : "") + "." }] },
    { heading: "Subject property", blocks: [{ type: "table", columns: ["Detail", "Value"], rows: [["Address", address]].concat(area ? [["Area", area]] : [], subject.type ? [["Type", subject.type]] : [], beds ? [["Bedrooms", String(beds)]] : [], baths ? [["Bathrooms", String(baths)]] : [], sqft ? [["Approx. size", sqft.toLocaleString("en-CA") + " sq ft"]] : [], subject.notes ? [["Notes", subject.notes]] : []) }] },
    { heading: "Sold comparables (last " + months + " months)", blocks: [{ type: "table", columns: ["Address", "Sold", "List", "Beds", "Baths", "DOM", "Sold on"], rows: soldRows }, { type: "bar", title: "Sold prices", rows: comps.map(function(l) { return { label: l.address, value: l.sold_price || l.price }; }), money: true },
      { type: "p", text: nar && nar.comparables ? nar.comparables : "Comparables were chosen from the same area and property class, nearest in bedroom count, newest first. Condition, finishes and lot are not visible in the feed and should be weighed in person." }].concat(photos) },
    { heading: "Active competition", blocks: actives.length ? [{ type: "table", columns: ["Address", "List price", "Beds", "Baths", "DOM"], rows: actives.map(function(l) { return [l.address + (l.city ? ", " + l.city : ""), money(l.price), l.beds != null ? String(l.beds) : "", l.baths != null ? String(l.baths) : "", l.dom != null ? String(l.dom) : ""]; }) }, { type: "note", text: "Buyers will compare the subject with these homes the week it lists." + (stats.active_median ? " Their median asking price is " + money(stats.active_median) + "." : "") }] : [{ type: "p", text: "No comparable homes are on the market in this area right now, which favours a well-prepared listing." }] },
    { heading: "Pricing recommendation", blocks: [{ type: "kpis", items: [{ label: "Suggested range", value: money(lo) + " – " + money(hi) }, { label: "Median sold", value: money(stats.median) }] }, { type: "p", text: nar && nar.pricing ? nar.pricing : "A list price inside the suggested range positions the home against the strongest recent sales. Price toward the top when the home shows better than the comparables or the market is tight; toward the bottom when it needs work or competing listings are plentiful." }] },
    { heading: "Next steps", blocks: [{ type: "bullets", items: nar && Array.isArray(nar.next_steps) && nar.next_steps.length ? nar.next_steps.map(function(x) { return agClip(x, 200); }) : ["Walk the home together and note condition, upgrades and anything buyers will ask about.", "Agree on the list price and the launch date.", "Prepare photos, floor plan and a one-page feature sheet.", "Review offers against this analysis when they come in."] }] },
    { heading: "Method and notes", blocks: [{ type: "note", text: "Comparables come from the agent's MLS® feed (" + (feed.meta && feed.meta.site_label ? feed.meta.site_label : "board data") + ") as of " + facts.date + ": sold listings in " + (area || "the area") + (type !== "any" ? " of type " + type : "") + " over the last " + months + " months, nearest in bedrooms, newest first." + (stats.exact_sold_prices ? "" : " Where the feed withholds the sold price, the list price is shown and used.") + " The suggested range is the middle half of the sold prices (or ±5% of the median when fewer than four sales qualify), rounded to $5,000." }, { type: "note", text: "This comparative market analysis is an opinion of value prepared by " + (user.name || "a licensed real estate agent") + (user.brokerage ? ", " + user.brokerage : "") + ". It is not an appraisal and should not be relied on as one. Information is believed accurate but not guaranteed; buyers and sellers should verify independently. MLS® is a trademark of The Canadian Real Estate Association." }] }
  ] };
  const bytes = await agDocBytes(env, tenant, user, spec, format);
  const doc = await agDocStore(env, tenant, user, { title: "CMA – " + address, kind: "cma", format: format, client_id: client ? client.id : null, spec: spec, bytes: bytes });
  await agLog(env, user.id, "document", "cma/" + format + " " + address + " " + comps.length + " comps " + bytes.length);
  return { ok: true, doc: doc, stats: stats, comps: comps.length, actives: actives.length, area: area };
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
    const dl = url.searchParams.get("dl") === "1" || (r.format !== "pdf" && r.format !== "html");
    return new Response(obj.body, { headers: { "content-type": AG_DOC_FORMATS[r.format] || "application/octet-stream", "content-disposition": (dl ? "attachment" : "inline") + "; filename=\"" + agDocFileName(r.title, r.format) + "\"", "cache-control": "private, no-store", "X-Robots-Tag": "noindex", "Content-Security-Policy": "default-src 'none'; img-src https: data:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com" } });
  }
  if (request.method !== "POST") return agJson({ ok: false, error: "Not found." }, 404);
  let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
  const dm = path.match(/^\/api\/documents\/(\d+)\/(delete|convert)$/);
  if (dm && dm[2] === "delete") {
    const r = await env.DB.prepare("SELECT * FROM ag_documents WHERE id = ? AND user_id = ?").bind(parseInt(dm[1], 10), user.id).first();
    if (!r) return agJson({ ok: false, error: "Not found." }, 404);
    if (env.FILES) { try { await env.FILES.delete(r.key); } catch (e) { /* gone */ } }
    await env.DB.prepare("DELETE FROM ag_documents WHERE id = ?").bind(r.id).run();
    return agJson({ ok: true });
  }
  if (dm && dm[2] === "convert") { try { const r = await agDocConvert(env, tenant, user, parseInt(dm[1], 10), String(b.format || "")); return agJson(r.error ? { ok: false, error: r.error } : r, r.error ? 400 : 200); } catch (e) { return agJson({ ok: false, error: "Couldn't convert: " + agClip(String(e && e.message || e), 160) }, 502); } }
  if (path === "/api/documents/create") { user._access = user._access || await agAccessFor(env, user, false); try { const r = await agDocCreate(env, tenant, user, b); return agJson(r.error ? { ok: false, error: r.error } : { ok: true, doc: r.doc }, r.error ? 400 : 200); } catch (e) { return agJson({ ok: false, error: "Couldn't make the document: " + agClip(String(e && e.message || e), 160) }, 502); } }
  if (path === "/api/documents/cma") { user._access = user._access || await agAccessFor(env, user, false); try { const r = await agCmaCreate(env, tenant, user, b); return agJson(r.error ? { ok: false, error: r.error } : r, r.error ? 400 : 200); } catch (e) { return agJson({ ok: false, error: "Couldn't make the CMA: " + agClip(String(e && e.message || e), 160) }, 502); } }
  return agJson({ ok: false, error: "Not found." }, 404);
}
