#!/usr/bin/env python3
"""B6 (2026-11-24): this site's own report PDFs go out ATTACHED when the admin emails a client, link kept as fallback.

Why: Bill Meyer's revised Home Evaluation (inquiry #175) reached him on 2026-11-19 as a link only. D1 shows the path:
Edit & Regenerate (v2) -> "Draft Email" (haipa_drafts #34, meta kind valuation_revision, reportUrl, no
assetAttachments) -> Approve & Send -> handleHaipaDraftSend -> sendContactEmail -> Outlook (Graph), no attachment.
The Activity log's "Send to client" (email-preview -> reply composer -> /api/admin/inquiries/reply) had the same gap:
it only ever attached document-library files.

NOT applied to worker.js yet (worker.js is frozen for the password-reset deploy). Apply only when Rome says so.

Usage (the path is required on purpose, so worker.js is never patched by accident):
  python3 _checks/patch_b6_cma_attach.py <path/to/worker.js>            apply (idempotent: re-running = same file)
  python3 _checks/patch_b6_cma_attach.py <path/to/worker.js> --remove   take B6 back out (restores the original bytes)
  python3 _checks/patch_b6_cma_attach.py <path/to/worker.js> --check    exit 0 if fully applied, 1 if not, 2 if partial

Every block sits between "B6-CMA-ATTACH:BEGIN <name>" / "B6-CMA-ATTACH:END <name>" marker lines, inserted directly
above (or, for the two CMA writes, below) an anchor that must occur exactly once. Insert-only: no existing line
is changed. Rebased 2026-11-24 on live 4a2a617 (blog pages shipped) after QA's notes on the first version. The anchors do not
touch the regions of patch_b5_nrg_docs.py, patch_blog_pages.py or patch_mail_sync_cpu.py.

What it adds:
  - helpers (above comparisonPdfFilename): ownReportFilesInMessage, attachOwnReportPdfs, logOwnReportAttachOutcome.
    Links to /downloads/cma-*.pdf (Home Evaluation CMAs) and /downloads/cmp-*.pdf (comparisons) in the message are
    attached from KV (asset64:<file> if present, else asset:<file> encoded at send time), named
    "OIH Home Evaluation - <street>.pdf" / "OIH Home Comparison Report.pdf". Same size rule as the document
    library: everything attached must fit OUTLOOK_ATTACHMENT_LIMIT_BYTES (2.7 MB) so the email still goes from
    Narges's mailbox; a report that would not fit, or is missing from KV, stays a link and the Activity feed
    gets a "report_not_attached" line saying why. A file already attached (the final comparison) is not added twice.
  - generateHomeCmaPdf + the first-time Home Evaluation write: also store asset64:cma-<uuid>.pdf (one extra KV
    write per human-triggered CMA, through guardKvQuota; a refused write never fails the CMA).
  - Send-time cap REPORT_ENCODE_INLINE_MAX_BYTES = OUTLOOK_ATTACHMENT_LIMIT_BYTES (Workers Paid since 2026-11-24):
    an older CMA with no asset64 copy is encoded at send time up to the 2.7 MB mailbox budget.
  - A report whose valuations/comparisons/inquiry email is neither the To nor a CC is never attached.
  - /api/admin/inquiries/reply (reply composer + Activity "Send to client"): attach + log.
  - handleHaipaDraftSend, follow_up_email (Edit & Regenerate "Draft Email", HAIPA follow-ups): attach + log.
"""
import sys

TAG = "B6-CMA-ATTACH"

HELPERS = r'''// --- B6 (2026-11-24): this site's own report PDFs go out ATTACHED -------------------------------
// Bill Meyer's revised CMA (inquiry #175, 2026-11-19) reached him as a link only: Edit & Regenerate ->
// Draft Email -> Approve & Send put /downloads/cma-<uuid>.pdf in the body and attached nothing. Every
// admin email to a client now attaches the site's own report PDFs linked in the message; the link stays
// in the body as the fallback. Same size rule as the document library: all attachments together must fit
// Narges's mailbox (OUTLOOK_ATTACHMENT_LIMIT_BYTES) so the email still leaves from her Outlook. A report
// that would not fit, is gone from KV, belongs to another contact, or is too big to encode during the
// send, stays a link, and the Activity feed says why.

// Send-time encoding cap for an older CMA that has no pre-encoded asset64 copy. OIH is on Workers Paid since
// 2026-11-24 (30 s CPU; QA measured ~5 ms to base64 a 2 MB PDF), so the cap is simply the Outlook budget:
// anything that fits the mailbox is encoded at send time. It was 600 kB while the Worker was on Free (10 ms
// CPU); lowering it again makes the "too_large_to_encode" (link-only) path below reachable.
const REPORT_ENCODE_INLINE_MAX_BYTES = OUTLOOK_ATTACHMENT_LIMIT_BYTES;

// Every CMA written since B6 also gets a base64 copy (asset64:, never served publicly), like the final
// comparison PDFs, so attaching it later costs no encoding. One extra KV write per human-triggered CMA (a
// visitor's Home Evaluation or an admin/HAIPA Edit & Regenerate; no cron generates CMAs). Workers Paid has no
// daily KV write cap, but env.BLOG_KV is still the guardKvQuota wrapper, so any refused write is flagged for the
// health check; it never fails the CMA.
async function storeCmaAsset64(env, token, pdfBytes) {
  try {
    if (!env.BLOG_KV || !pdfBytes) return false;
    await env.BLOG_KV.put(`asset64:cma-${token}.pdf`, bytesToBase64Chunked(pdfBytes), { expirationTtl: 31536000 });
    return true;
  } catch (err) {
    console.error("[cma asset64] not stored: " + String((err && err.message) || err).slice(0, 200));
    return false;
  }
}

// Links to this site's report PDFs: https://, http://, no scheme, optional www., any case. The host must not
// be glued to something before it (evilottawaidealhomes.ca, ?u=..., /r/...), a bare "/downloads/..." must not
// follow another host or a data:/javascript: prefix, and the file name must end at ".pdf" (not .pdf.exe, .pdfx, .pdf/...); a sentence's
// closing full stop is fine.
const OWN_REPORT_LINK_RE = /(?:(?<![\w.@=\/%:-])(?:https?:\/\/)?(?:www\.)?ottawaidealhomes\.ca|(?<![\w.:\/@=%,;-]))\/downloads\/((?:cma|cmp)-[a-z0-9-]{8,80}\.pdf)(?![\w\/-]|\.\w)/gi;
function ownReportFilesInMessage(message) {
  const out = [];
  for (const m of String(message || "").matchAll(OWN_REPORT_LINK_RE)) {
    const f = m[1].toLowerCase();
    if (!out.includes(f)) out.push(f);
  }
  return out.slice(0, 3);
}
function ownReportShortAddress(address) {
  const parts = String(address || "").split(",").map((s) => s.trim()).filter(Boolean);
  let first = parts[0] || "";
  if (/^\d+[A-Za-z]?$/.test(first) && parts[1]) first = first + " " + parts[1]; // "813, Maplecrest Avenue, ..."
  return first.replace(/[^\w .'-]+/g, "").trim().slice(0, 50);
}
// Who the report was made for: { email, address } from valuations (CMA versions), comparisons (cmp-), else the
// inquiry whose details carry the link (a visitor's first Home Evaluation). Read-only; {} when unknown.
async function ownReportInfo(env, file) {
  if (!env.OIH_DB) return {};
  const url = `/downloads/${file}`;
  try {
    if (file.startsWith("cmp-")) {
      const c = await env.OIH_DB.prepare("SELECT email FROM comparisons WHERE report_url = ? ORDER BY created_at DESC LIMIT 1").bind(url).first();
      if (c) return { email: c.email || null, address: null };
    } else {
      const v = await env.OIH_DB.prepare("SELECT address, email FROM valuations WHERE report_url = ? ORDER BY created_at DESC LIMIT 1").bind(url).first();
      if (v) return { email: v.email || null, address: v.address || null };
    }
    const q = await env.OIH_DB.prepare("SELECT email, details_json FROM inquiries WHERE instr(details_json, ?) > 0 ORDER BY created_at DESC LIMIT 1").bind(url).first();
    if (q) {
      let d = {};
      try { d = JSON.parse(q.details_json || "{}") || {}; } catch (err) { d = {}; }
      return { email: q.email || null, address: d.address || null };
    }
  } catch (err) { /* unknown owner: no other-contact check possible */ }
  return {};
}
function ownReportAttachmentName(file, info) {
  if (file.startsWith("cmp-")) return "OIH Home Comparison Report.pdf";
  const short = ownReportShortAddress(info && info.address);
  return `OIH Home Evaluation${short ? " - " + short : ""}.pdf`;
}
// { attachments, added:[{file,name,bytes}], skipped:[{file,reason,bytes}] }. Never throws: a report that
// cannot be attached must not stop the email itself. `to`/`cc` = the recipients; a report made for someone
// else is never attached (it stays a link, exactly as Narges wrote it).
async function attachOwnReportPdfs(env, { message, attachments, to, cc }) {
  const list = Array.isArray(attachments) ? attachments.slice() : [];
  const res = { attachments: list, added: [], skipped: [] };
  const files = ownReportFilesInMessage(message);
  if (!files.length) return res;
  const recipients = [].concat(to || [], cc || []).map((e) => String(e || "").trim().toLowerCase()).filter(Boolean);
  let used = list.reduce((t, a) => t + (a.bytes || 0), 0);
  for (const file of files) {
    if (list.some((a) => a.id === `asset64:${file}` || a.id === `asset:${file}`)) continue;
    try {
      const info = await ownReportInfo(env, file);
      if (info.email && recipients.length && !recipients.includes(String(info.email).trim().toLowerCase())) { res.skipped.push({ file, reason: "other_contact" }); continue; }
      if (!env.BLOG_KV) { res.skipped.push({ file, reason: "missing" }); continue; }
      let base64 = await env.BLOG_KV.get(`asset64:${file}`, "text");
      let bytes = 0;
      let buf = null;
      if (base64) {
        bytes = Math.floor((base64.length * 3) / 4) - (base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0);
      } else {
        buf = await env.BLOG_KV.get(`asset:${file}`, "arrayBuffer");
        if (!buf) { res.skipped.push({ file, reason: "missing" }); continue; }
        bytes = buf.byteLength;
      }
      if (bytes > OUTLOOK_ATTACHMENT_LIMIT_BYTES) { res.skipped.push({ file, reason: "too_large", bytes }); continue; }
      if (used + bytes > OUTLOOK_ATTACHMENT_LIMIT_BYTES) { res.skipped.push({ file, reason: "over_budget", bytes }); continue; }
      if (!base64 && bytes > REPORT_ENCODE_INLINE_MAX_BYTES) { res.skipped.push({ file, reason: "too_large_to_encode", bytes }); continue; }
      if (!base64) base64 = bytesToBase64Chunked(buf);
      const name = ownReportAttachmentName(file, info);
      list.push({ id: `asset:${file}`, title: name, name, contentType: "application/pdf", bytes, base64 });
      used += bytes;
      res.added.push({ file, name, bytes });
    } catch (err) {
      console.error("[own report attach]", file, String((err && err.message) || err).slice(0, 200));
      res.skipped.push({ file, reason: "error" });
    }
  }
  return res;
}
// Only the misses are logged: a report that WAS attached already shows in the send's own "Attachments:" line.
// Another contact's email is never written here.
async function logOwnReportAttachOutcome(env, { email, outcome, actor }) {
  if (!outcome || !outcome.skipped || !outcome.skipped.length) return;
  const mb = (n) => (n / 1e6).toFixed(1);
  const limit = mb(OUTLOOK_ATTACHMENT_LIMIT_BYTES);
  const line = (s) => {
    if (s.reason === "other_contact") return `Report NOT attached: it belongs to another contact (link left in the email). /downloads/${s.file}`;
    const why = s.reason === "too_large" ? `the PDF is ${mb(s.bytes)} MB, over the ${limit} MB mailbox limit`
      : s.reason === "over_budget" ? `adding the ${mb(s.bytes)} MB PDF would push this email over the ${limit} MB mailbox limit`
      : s.reason === "too_large_to_encode" ? `this older ${mb(s.bytes)} MB report has no ready-to-send copy; reports made from now on are attached automatically`
      : s.reason === "missing" ? "the PDF is no longer in storage" : "the PDF could not be read";
    return `Report NOT attached (${why}). The client got the link only: /downloads/${s.file}`;
  };
  await logInquiryActivity(env, { email, type: "report_not_attached", detail: outcome.skipped.map(line).join("\n"), actor: actor || null });
}

'''

REPLY_ATTACH = """  const ownReports = await attachOwnReportPdfs(env, { message, attachments, to, cc });
  attachments = ownReports.attachments;
"""
REPLY_LOG = """  await logOwnReportAttachOutcome(env, { email, outcome: ownReports, actor: admin.email });
"""
DRAFT_ATTACH = """      const ownReports = await attachOwnReportPdfs(env, { message, attachments: followUpAttachments, to: draft.target_email, cc });
      followUpAttachments = ownReports.attachments;
"""
DRAFT_LOG = """      await logOwnReportAttachOutcome(env, { email: draft.target_email, outcome: ownReports, actor: admin.email });
"""

CMA_ASSET64_REGEN = """    await storeCmaAsset64(env, token, pdfBytes);
"""
CMA_ASSET64_EVAL = """        await storeCmaAsset64(env, token, pdfBytes);
"""

# (name, kind, anchor, content). "above": the block goes directly above the anchor (which starts a line);
# "below": directly below the anchor (which ends a line). Anchors occur exactly once.
BLOCKS = [
    ("helpers", "above", "function comparisonPdfFilename(details) {\n", HELPERS),
    ("cma-asset64-regen", "below", "    const token = crypto.randomUUID();\n    await env.BLOG_KV.put(`asset:cma-${token}.pdf`, pdfBytes, { expirationTtl: 31536000 });\n", CMA_ASSET64_REGEN),
    ("cma-asset64-eval", "below", "        // casual \"check back in a few months\" admin lookup.\n        await env.BLOG_KV.put(`asset:cma-${token}.pdf`, pdfBytes, { expirationTtl: 31536000 });\n", CMA_ASSET64_EVAL),
    ("reply-attach", "above", "  const result = await sendContactEmail(env, { to, cc, subject, message, replyToGraphId, noThread, attachments });\n", REPLY_ATTACH),
    ("reply-log", "above", "  return jsonResponse({ ok: true, via: result.via });\n", REPLY_LOG),
    ("draft-attach", "above", "      followUpAttachTitles = followUpAttachments.map((a) => a.title);\n", DRAFT_ATTACH),
    ("draft-log", "above", "      followUpVia = contactSend.via;\n", DRAFT_LOG),
]


def markers(name, indent):
    return f"{indent}// {TAG}:BEGIN {name}\n", f"{indent}// {TAG}:END {name}\n"


def find_block(s, name):
    b = s.find(f"// {TAG}:BEGIN {name}\n")
    if b == -1:
        return None
    e = s.find(f"// {TAG}:END {name}\n", b)
    assert e != -1, f"{name}: BEGIN without END"
    return s.rfind("\n", 0, b) + 1, s.find("\n", e) + 1


def apply(s):
    for name, kind, anchor, content in BLOCKS:
        content = content if content.endswith("\n") else content + "\n"
        loc = find_block(s, name)
        if loc:
            start, end = loc
            first = s[start:s.find("\n", start) + 1]
            indent = first[: len(first) - len(first.lstrip())]
            b, e = markers(name, indent)
            s = s[:start] + b + content + e + s[end:]
            continue
        n = s.count(anchor)
        assert n == 1, f"{name}: anchor found {n} times (expected 1): {anchor[:100]!r}"
        at = s.index(anchor)
        assert s.rfind("\n", 0, at) + 1 == at, f"{name}: anchor does not start a line"
        if kind == "below":
            assert anchor.endswith("\n"), f"{name}: a below-anchor must end a line"
            last = anchor.rstrip("\n").split("\n")[-1]
            indent = last[: len(last) - len(last.lstrip())]
            at = at + len(anchor)
        else:
            indent = anchor[: len(anchor) - len(anchor.lstrip())]
        b, e = markers(name, indent)
        s = s[:at] + b + content + e + s[at:]
    return s


def remove(s):
    for name, _, _, _ in BLOCKS:
        loc = find_block(s, name)
        if loc:
            s = s[: loc[0]] + s[loc[1]:]
    return s


def status(s):
    found = [find_block(s, n) is not None for n, _, _, _ in BLOCKS]
    return "applied" if all(found) else ("absent" if not any(found) else "partial")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) != 1:
        print(__doc__)
        sys.exit(64)
    path = args[0]
    s = open(path, encoding="utf-8").read()
    if "--check" in flags:
        st = status(s)
        print(f"B6 {st}: {path}")
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    out = remove(s) if "--remove" in flags else apply(s)
    if out == s:
        print(f"B6 {'remove' if '--remove' in flags else 'apply'}: no change ({status(s)}): {path}")
        return
    open(path, "w", encoding="utf-8").write(out)
    print(f"B6 {'removed from' if '--remove' in flags else 'applied to'} {path} ({status(out)})")


if __name__ == "__main__":
    main()
