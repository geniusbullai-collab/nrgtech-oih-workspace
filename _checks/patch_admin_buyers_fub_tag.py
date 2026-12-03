#!/usr/bin/env python3
"""OIH admin (2026-12-01): Active buyers signal 5, the Follow Up Boss "Active buyer" tag. Roozbeh's question 3.

PLAN.md 4.3 left Follow Up Boss out because Narges said (2026-11-29) she does not tag buyers there. Roozbeh now wants the
tag to count. This add-on makes a Follow Up Boss contact whose tags include "Active buyer" (case-insensitive, trimmed;
"Active Buyer", "active-buyer" and "active_buyer" all match; other tags and the FUB stage do not) an active buyer:
  * read from the 15-minute KV contact cache that the Contacts tab, the Occasions badge, the morning digest and Today's
    "Stay in touch" row already keep (cache:contacts:fub:v1: raw FUB people with their tags). READ ONLY: this never
    calls Follow Up Boss and never writes KV, so an empty cache (nothing has read contacts for 7 days) simply adds nobody
    until the next contact read fills it, which Today's own "Stay in touch" loader does on the same request;
  * de-duplicated by email with the other signals; the person's first-signal date is the contact's FUB "created" date, so
    the status word falls through the existing list (Showing today > Meeting today > No contact in N days > Pre-approved
    > New this week > Last contact / Added N days ago > Needs pre-approval);
  * Narges's switch still wins: "off" hides a tagged contact as it hides anyone else; the switch's own answer (GET
    /api/admin/active-buyers?email=) reports auto = true for a tagged contact so the sheet does not say "Turn on to add".
Ship or leave out on its own: nothing else depends on it.

Stacked on phase C (Active buyers); refuses without it. C's script refuses --remove while this is applied.

Usage:
  python3 _checks/patch_admin_buyers_fub_tag.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_admin_buyers_fub_tag.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_admin_buyers_fub_tag.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
Smoke: _checks/smoke_admin_buyers_fub_tag.cjs.
"""
import sys

TAG = "BUYERS-FUB-TAG"
LATER_PHASES = []

SERVER = r'''// --- Active buyers signal 5: the Follow Up Boss "Active buyer" tag (2026-12-01) ----------------------------------------
// Read from the contact cache the Contacts/Occasions code keeps in KV (raw FUB people, 15 min fresh, 7 day TTL); never a
// FUB call, never a KV write. Tag match: letters only, so "Active buyer", "Active Buyer", "active-buyer" all count.
const BX_FUB_TAG = "activebuyer";
function bxIsActiveBuyerTag(tag) { return String(tag || "").toLowerCase().replace(/[^a-z]/g, "") === BX_FUB_TAG; }
// Pure: the cached raw answer ({ people, defs } or null) -> [{ email, name, at, tags }] for the tagged contacts.
function bxFubTaggedFromRaw(raw, now) {
  const out = [];
  for (const p of (raw && raw.people) || []) {
    const tags = Array.isArray(p && p.tags) ? p.tags : [];
    if (!tags.some(bxIsActiveBuyerTag)) continue;
    const emails = (p.emails || []).filter((e) => e && e.value);
    const email = String(((emails.find((e) => e.isPrimary) || emails[0] || {}).value) || "").trim().toLowerCase();
    if (!BX_EMAIL_RE.test(email)) continue;
    const created = todayTime(p.created);
    out.push({ email, name: p.name || [p.firstName, p.lastName].filter(Boolean).join(" ") || "", at: created ? Math.min(created, now) : now, tags });
  }
  return out;
}
async function bxFubTaggedBuyers(env, now) {
  try {
    const cached = await contactCacheRead(env, FUB_CONTACTS_CACHE_KEY);
    return bxFubTaggedFromRaw(cached && cached.data, now || Date.now());
  } catch (err) { return []; }
}
'''

LOAD = """  const fubTagged = await bxFubTaggedBuyers(env, now);
  for (const t of fubTagged) { const p = person(t.email, t.name); if (p) { p.fubTag = true; added(p, t.at); } }
"""

AUTO = """      if (!auto) auto = (await bxFubTaggedBuyers(env, Date.now())).some((t) => t.email === email);
"""

BLOCKS = [
    ("server", "below", "js", "// ADMIN-REDESIGN-C:END server\n", SERVER),
    ("load", "below", "js", "  for (const r of inq) if (bxIsBuyerInquiry(r)) added(person(r.email, r.name), todayTime(r.created_at));\n", LOAD),
    ("auto", "below", "js", "      auto = (r.results || []).some(bxIsBuyerInquiry);\n", AUTO),
]
REQUIRES = ["// ADMIN-REDESIGN-C:BEGIN server\n", "async function bxLoad(env, { z, now }) {\n", "function contactCacheRead(env, key)", 'const FUB_CONTACTS_CACHE_KEY = "cache:contacts:fub:v1";']


def markers(name, style, indent):
    return f"{indent}// {TAG}:BEGIN {name}\n", f"{indent}// {TAG}:END {name}\n"


def find_block(s, name):
    b_mark, e_mark = f"// {TAG}:BEGIN {name}\n", f"// {TAG}:END {name}\n"
    b = s.find(b_mark)
    if b == -1:
        return None
    assert s.find(b_mark, b + 1) == -1, f"{name}: two BEGIN markers"
    e = s.find(e_mark, b)
    assert e != -1, f"{name}: BEGIN without END"
    return s.rfind("\n", 0, b) + 1, e + len(e_mark)


def anchor_span(s, key):
    n = s.count(key)
    assert n == 1, f"anchor found {n} times (expected 1): {key[:100]!r}"
    at = s.index(key)
    start = s.rfind("\n", 0, at) + 1
    assert not key.endswith("\n") or start == at, f"anchor does not start a line: {key[:100]!r}"
    end = s.find("\n", at + len(key) - 1) + 1
    return start, end


def indent_of(line):
    return line[: len(line) - len(line.lstrip())]


def apply_one(s, block):
    name, kind, style, key, content = block
    content = content if content.endswith("\n") else content + "\n"
    start, end = anchor_span(s, key)
    b, e = markers(name, style, indent_of(content.split("\n", 1)[0]))
    at = end if kind == "below" else start
    return s[:at] + b + content + e + s[at:]


def remove(s):
    for block in reversed(BLOCKS):
        loc = find_block(s, block[0])
        if loc:
            s = s[: loc[0]] + s[loc[1]:]
    return s


def apply(s):
    for r in REQUIRES:
        assert r in s, f"refusing: {r.strip()!r} is not in this file (apply phase C first)"
    s = remove(s)
    for block in BLOCKS:
        s = apply_one(s, block)
    return s


def status(s):
    found = [find_block(s, b[0]) is not None for b in BLOCKS]
    return "applied" if all(found) else ("absent" if not any(found) else "partial")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) != 1:
        print(__doc__)
        sys.exit(64)
    path = args[0]
    s = open(path, encoding="utf-8").read()
    on_top = [t.split(":")[0] for t in LATER_PHASES if t in s]
    if on_top and "--check" not in flags:
        if "--remove" in flags or status(s) != "applied":
            print(f"{TAG} refusing: {', '.join(on_top)} is applied on top of this add-on; remove it first: {path}")
            sys.exit(3)
        print(f"{TAG} apply: no change (applied, {', '.join(on_top)} on top): {path}")
        return
    if "--check" in flags:
        st = status(s)
        print(f"{TAG} {st}: {path}")
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    out = remove(s) if "--remove" in flags else apply(s)
    if out == s:
        print(f"{TAG} {'remove' if '--remove' in flags else 'apply'}: no change ({status(s)}): {path}")
        return
    open(path, "w", encoding="utf-8").write(out)
    print(f"{TAG} {'removed from' if '--remove' in flags else 'applied to'} {path} ({status(out)})")


if __name__ == "__main__":
    main()
