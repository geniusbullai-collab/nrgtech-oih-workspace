#!/usr/bin/env python3
"""OIH Social Media Calendar (2026-12-08): /social-media-calendar with password, HAIPA Social Studio, Narges's
email approval, scheduled publishing (Instagram, Facebook, YouTube, Google Business), ad plan with auto-enabled boosts.

Sources live in _checks/social_calendar/ (server_*.js, app.js, app.css, login.js, approve.js, seed_2026_12.py); this script
assembles them into one marked block and wires the routes, the cron tick and a link in Video Studio.

Applies on root worker.js or a copy. The path argument is required so root is never patched by accident.

Usage:
  python3 _checks/patch_social_calendar.py <path/to/worker.js>            apply (idempotent; re-applies fresh sources)
  python3 _checks/patch_social_calendar.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_social_calendar.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial

Hunks (insert between "SOCIAL-CAL:BEGIN <name>" / "SOCIAL-CAL:END <name>" markers):
  module    the whole social module (constants, storage, pages, APIs, studio, publishing, ads) before `export default {`
  routes    /social-media-calendar, /social-media-calendar/approve and /api/social/* before the /services route
  widget    maybeInjectLiveChatWidget skips /social-media-calendar (no chat bubble or badge on the tool)
  cron      runSocialPublishTick in scheduled() after the Video Studio publish tick
  vs-link   "Social calendar ↗" button in the Video Studio panel header
"""
import json, os, sys

MARK = "SOCIAL-CAL"
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "social_calendar")

def js_string(text):
    # A JS string literal that is safe inside <script> and inside a template literal interpolation.
    s = json.dumps(text, ensure_ascii=False)
    return s.replace("\u2028", "\\u2028").replace("\u2029", "\\u2029").replace("</script", "<\\/script")

def read(name):
    with open(os.path.join(SRC, name), encoding="utf-8") as f:
        return f.read()

def seed_json():
    sys.path.insert(0, SRC)
    import seed_2026_12  # noqa: E402
    sys.path.pop(0)
    return json.dumps(seed_2026_12.SEED, ensure_ascii=False)

def blk(name, body, lead=""):
    return "%s// %s:BEGIN %s\n%s%s// %s:END %s\n" % (lead, MARK, name, body, lead, MARK, name)

def build_module():
    consts = (
        "// ===== OIH Social Media Calendar: constants assembled by _checks/patch_social_calendar.py from _checks/social_calendar/ =====\n"
        "const SOCIAL_SEED_2026_12 = " + seed_json() + ";\n"
        "const SOCIAL_APP_CSS = " + js_string(read("app.css")) + ";\n"
        "const SOCIAL_APP_JS = " + js_string(read("app.js")) + ";\n"
        "const SOCIAL_LOGIN_JS = " + js_string(read("login.js")) + ";\n"
        "const SOCIAL_APPROVE_JS = " + js_string(read("approve.js")) + ";\n"
    )
    body = consts + read("server_core.js") + "\n" + read("server_studio.js") + "\n" + read("server_publish.js") + "\n" + read("server_pages.js") + "\n"
    return blk("module", body)

ANCHOR_WIDGET = '  if (url.pathname.startsWith("/admin") || url.pathname.startsWith("/360plan")) return response;\n'
WIDGET = '  if (url.pathname.startsWith(SOCIAL_PATH)) return response; // internal tool: no chat bubble or brokerage badge\n'
ANCHOR_MODULE = "export default {\n"
ANCHOR_ROUTES = '    if (url.pathname === "/services") {\n'
ROUTES = (
    '    if (url.pathname === SOCIAL_PATH || url.pathname === SOCIAL_PATH + "/") {\n'
    '      const actor = await socialActor(request, env);\n'
    '      if (actor) return new Response(renderSocialCalendarPage({ mode: "app", actor }), { headers: SOCIAL_HEADERS });\n'
    '      const pw = await socialPasswordRecord(env);\n'
    '      return new Response(renderSocialCalendarPage({ mode: pw ? "login" : "no_password" }), { status: 401, headers: SOCIAL_HEADERS });\n'
    '    }\n'
    '    if (url.pathname === SOCIAL_PATH + "/approve") return handleSocialApprove(request, env);\n'
    '    if (url.pathname.startsWith("/api/social/")) {\n'
    '      const p = url.pathname, m = request.method;\n'
    '      if (p === "/api/social/login" && m === "POST") return handleSocialLogin(request, env);\n'
    '      if (p === "/api/social/logout" && m === "POST") return socialLogoutResponse();\n'
    '      if (p === "/api/social/password" && m === "POST") return handleSocialPassword(request, env);\n'
    '      if (p === "/api/social/me" && m === "GET") return handleSocialMe(request, env);\n'
    '      if (p === "/api/social/posts" || p === "/api/social/posts/delete" || p === "/api/social/posts/action") return handleSocialPostsApi(request, env);\n'
    '      if (p === "/api/social/upload" && m === "POST") return handleSocialUpload(request, env);\n'
    '      if (p === "/api/social/media/remove" && m === "POST") return handleSocialMediaRemove(request, env);\n'
    '      if (p === "/api/social/studio" && m === "POST") return handleSocialStudio(request, env);\n'
    '      if (p === "/api/social/approve" && m === "POST") return handleSocialApprove(request, env);\n'
    '      if (p === "/api/social/adplan") return handleSocialAdPlanApi(request, env);\n'
    '      if (p === "/api/social/export.csv" && m === "GET") return handleSocialExport(request, env);\n'
    '      return socialJson({ error: "not_found" }, 404);\n'
    '    }\n'
)
ANCHOR_CRON = '      timed("publish", () => runVideoStudioPublishTick(env)),\n'
CRON = '      timed("social", () => runSocialPublishTick(env)),\n'
ANCHOR_VS = '<a href="/naiges" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;border-radius:980px;padding:10px 20px;font-size:13.5px;font-weight:600;background:#fff;color:#1d1d1f;border:1px solid #d2d2d7;text-decoration:none;white-space:nowrap;">Project hub ↗</a>'
VS_LINK = '<a href="/social-media-calendar" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;border-radius:980px;padding:10px 20px;font-size:13.5px;font-weight:600;background:#fff;color:#1d1d1f;border:1px solid #d2d2d7;text-decoration:none;white-space:nowrap;margin-left:8px;">Social calendar ↗</a>'

def hunks():
    return [
        ("module", ANCHOR_MODULE, build_module() + ANCHOR_MODULE),
        ("widget", ANCHOR_WIDGET, ANCHOR_WIDGET + blk("widget", WIDGET, "  ")),
        ("routes", ANCHOR_ROUTES, blk("routes", ROUTES, "    ") + ANCHOR_ROUTES),
        ("cron", ANCHOR_CRON, ANCHOR_CRON + blk("cron", CRON, "      ")),
        ("vs-link", ANCHOR_VS, ANCHOR_VS + "<!-- " + MARK + ":BEGIN vs-link -->" + VS_LINK + "<!-- " + MARK + ":END vs-link -->"),
    ]

def present(src, name):
    return ("%s:BEGIN %s" % (MARK, name)) in src

def remove(src):
    import re
    for name, _a, _b in hunks():
        if name == "vs-link":
            src = re.sub(r"<!-- %s:BEGIN vs-link -->.*?<!-- %s:END vs-link -->" % (MARK, MARK), "", src, flags=re.S)
        else:
            src = re.sub(r"[ \t]*// %s:BEGIN %s\n.*?// %s:END %s\n" % (MARK, name, MARK, name), "", src, flags=re.S)
    return src

def main():
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(2)
    path = sys.argv[1]; mode = sys.argv[2] if len(sys.argv) > 2 else "apply"
    with open(path, encoding="utf-8") as f:
        src = f.read()
    names = [h[0] for h in hunks()]
    have = [n for n in names if present(src, n)]
    if mode == "--check":
        print("applied:", have or "none")
        sys.exit(0 if len(have) == len(names) else (1 if not have else 2))
    if mode == "--remove":
        out = remove(src)
        with open(path, "w", encoding="utf-8") as f:
            f.write(out)
        print("removed", MARK, "from", path, "(", len(src) - len(out), "bytes )"); return
    if have:
        src = remove(src)
    for name, anchor, replacement in hunks():
        if src.count(anchor) != 1:
            print("ANCHOR for", name, "found", src.count(anchor), "times; aborting"); sys.exit(1)
        src = src.replace(anchor, replacement, 1)
    with open(path, "w", encoding="utf-8") as f:
        f.write(src)
    print("applied", MARK, "to", path, "(", len(src), "bytes )")

if __name__ == "__main__":
    main()
