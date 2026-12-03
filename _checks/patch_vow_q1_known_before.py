#!/usr/bin/env python3
"""VOW Q1 option (a+), 2026-11-30 (Rome): an email to Narges confirms an address for sold data only if that address
was a known contact BEFORE this VOW account was created AND at or before that email arrived.

Why: QA F2 in OIH/Admin-Redesign/qa/2026-11-30-vow-q1-safeguard-signoff.md. Sign-up writes a vow_registration
inquiry; loadKnownContactEmails and the hourly rematch then set matched = 1 on that address's older unmatched Inbox
mail (live: 137 unmatched messages from 29 addresses), so signing up with such an address made its mail count.

Rule (vowKnownBeforeEmail): the account record (KV vow:user:<email>, read only) has a createdAt, and before that
moment the address had
  - an inquiry whose category is not vow_registration (inquiries.created_at < createdAt), or
  - a subscribers row (subscribers.created_at < createdAt; created_at is set on first insert and never updated).
Follow Up Boss is NOT used: the worker only keeps a cached set of FUB addresses with no first-seen date, and a per-
check FUB API call is neither cheap nor reliable. No createdAt on the account -> not known before (fails closed).
Qualifying mail: inbound, folder 'inbox', matched = 1, received_at >= the earliest such contact (so a contact made
by a public form after the mail, then a rematch, never counts; a client who emailed first counts from their next
email).

Build order: on top of _checks/patch_vow_q1_inbound.py (live de5a10ac = _checks/build/worker.live-q1.js). It does not
touch any VOW-Q1 hunk, so the Q1 script's --check stays "applied". Remove THIS add-on before removing Q1.

Usage:
  python3 _checks/patch_vow_q1_known_before.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_vow_q1_known_before.py <path/to/worker.js> --remove   byte-exact removal
  python3 _checks/patch_vow_q1_known_before.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial/changed
  A refused apply/remove (missing or duplicate anchor, edited hunk, no Q1) changes nothing and exits 3.
"""
import sys

TAG = "VOW-Q1-KNOWN"
NEEDS = "VOW-Q1:BEGIN inbox-only"

HELPER = """// VOW Q1 option (a+) (QA F2, Rome 2026-11-30): inbound mail counts only from an address Narges knew before BOTH this
// account and that email: a non-VOW inquiry or a subscriber row created before the account's createdAt and at or before
// the email's received_at. (Sign-up writes a vow_registration inquiry, and any public form can create a contact for any
// address; the hourly rematch then marks older mail matched. Neither predates the mail.) FUB has no cheap first-seen
// date, so it is not used. No account or no createdAt: not known.
async function vowKnownBeforeEmail(env, email) {
  const e = String(email || "").trim().toLowerCase();
  if (!e || !env.OIH_DB || !env.BLOG_KV) return false;
  let before = 0;
  try { const u = JSON.parse((await env.BLOG_KV.get("vow:user:" + e)) || "null"); before = u && Number(u.createdAt) > 0 ? Number(u.createdAt) : 0; } catch (err) { before = 0; }
  if (!before) return false;
  let first = 0;
  const earliest = async (sql) => {
    try { const r = await env.OIH_DB.prepare(sql).bind(e, before).first(); const t = r ? Number(r.t) : 0; if (t > 0 && (!first || t < first)) first = t; } catch (err) { /* table may not exist */ }
  };
  await earliest("SELECT MIN(created_at) AS t FROM inquiries WHERE lower(email) = ? AND category != 'vow_registration' AND created_at < ?");
  await earliest("SELECT MIN(created_at) AS t FROM subscribers WHERE lower(email) = ? AND created_at < ?");
  if (!first) return false;
  try {
    return !!(await env.OIH_DB.prepare("SELECT id FROM mailbox_messages WHERE direction = 'inbound' AND folder = 'inbox' AND matched = 1 AND lower(counterpart_email) = ? AND received_at >= ? LIMIT 1").bind(e, first).first());
  } catch (err) { return false; }
}
"""
GATE = """      if (mail && !(await vowKnownBeforeEmail(env, e))) return null;
"""

# (name, anchor = whole line(s) found exactly once at a line start, content inserted right before it)
HUNKS = [
    ("helper", "const VOW_VERIFIED_VIA_TEXT = ", HELPER),
    ("gate", '      if (mail) return await vowMarkVerified(env, e, "inbound_email") ? { at: Date.now(), via: "inbound_email" } : null;\n', GATE),
]


class Refuse(Exception):
    pass


def markers(h):
    ind = h[2][: len(h[2]) - len(h[2].lstrip(" "))]
    return f"{ind}// {TAG}:BEGIN {h[0]}\n", f"{ind}// {TAG}:END {h[0]}\n"


def block(h):
    b, e = markers(h)
    return b + h[2] + e


def find(s, h):
    key = f"// {TAG}:BEGIN {h[0]}\n"
    n = s.count(key)
    if n == 0:
        return None
    if n > 1:
        raise Refuse(f"{TAG}: marker for {h[0]} found {n} times")
    b, e = markers(h)
    start = s.find(b)
    end = s.find(e, start) if start != -1 else -1
    if start == -1 or end == -1:
        raise Refuse(f"{TAG}: {h[0]}: markers broken")
    return start, end + len(e)


def line_hits(s, anchor):
    out, i = [], s.find(anchor)
    while i != -1:
        if i == 0 or s[i - 1] == "\n":
            out.append(i)
        i = s.find(anchor, i + 1)
    return out


def remove(s):
    for h in reversed(HUNKS):
        loc = find(s, h)
        if not loc:
            continue
        if s[loc[0]:loc[1]] != block(h):
            raise Refuse(f"{TAG}: {h[0]} was edited after it was applied; refusing to remove it")
        s = s[: loc[0]] + s[loc[1]:]
    return s


def apply(s):
    if NEEDS not in s:
        raise Refuse(f"{TAG}: apply _checks/patch_vow_q1_inbound.py first (no '{NEEDS}')")
    s = remove(s)
    for h in HUNKS:
        n = len(line_hits(s, h[1]))
        if n != 1:
            raise Refuse(f"{TAG}: anchor for {h[0]} found {n} times (expected 1): {h[1][:90]!r}")
    for h in HUNKS:
        at = line_hits(s, h[1])[0]
        s = s[:at] + block(h) + s[at:]
    return s


def status(s):
    found = {}
    for h in HUNKS:
        loc = find(s, h)
        found[h[0]] = "absent" if not loc else ("ok" if s[loc[0]:loc[1]] == block(h) else "changed")
    vals = set(found.values())
    if vals == {"ok"}:
        return "applied", ""
    if vals == {"absent"}:
        return "absent", ""
    return "partial", ", ".join(f"{k}={v}" for k, v in found.items() if v != "ok")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) != 1 or any(f not in ("--check", "--remove") for f in flags):
        print(__doc__)
        sys.exit(64)
    path = args[0]
    s = open(path, encoding="utf-8").read()
    if "--check" in flags:
        try:
            st, why = status(s)
        except Refuse as err:
            st, why = "partial", str(err)
        print(f"{TAG} {st}: {path}" + (f" ({why})" if why else ""))
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    try:
        out = remove(s) if "--remove" in flags else apply(s)
    except Refuse as err:
        print(f"refused: {err}")
        sys.exit(3)
    if out == s:
        print(f"{TAG} {'remove' if '--remove' in flags else 'apply'}: no change ({status(s)[0]}): {path}")
        return
    open(path, "w", encoding="utf-8").write(out)
    print(f"{TAG} {'removed from' if '--remove' in flags else 'applied to'} {path} ({status(out)[0]})")


if __name__ == "__main__":
    main()
