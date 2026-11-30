#!/usr/bin/env python3
"""B5b (2026-11-29): Narges's OWN contact lists her NRG Agent documents (test item 13 failed 2026-11-27).

Add-on to _checks/patch_b5_nrg_docs.py (B5, live since 2026-11-25). Apply it on top of B5; if B5 is ever re-run it
puts back its own line and this add-on shows "partial"/"absent" under --check: re-run this script after it.

Why: NRG Agent's bridge returns the documents that are not attached to a client only when the email it is asked
about is one of the tenant's NRG Agent users. Narges's NRG Agent login is narges@ottawaidealhomes.ca, but none of
her contacts in this admin uses that address (Subscribers rows 22 nshahsavarani@gmail.com, 50 narges@royallepage.ca,
171 narges@shahsavarani.com). So "your own contact lists your NRG Agent documents" could never come true: the
bridge logged "0 docs · by email" for both of her contact opens (2026-11-26 02:39Z and 2026-11-27 19:41Z) while 6
unattached documents existed, the 251 Tofino CMA (#50, 2026-11-27 04:50Z) among them.

Fix (server only, no page or script change): when the card asks with an email and NO address (a Subscribers
contact, or an inquiry without an address) and that email is one of Narges's own addresses, the Worker asks NRG
Agent twice in parallel, once as her NRG Agent login (her unattached documents) and once as the address itself
(documents of a client record she may have made for herself), and merges them by id. An inquiry WITH an address
is unchanged (address match), so the 251 Tofino inquiry lists only the 251 Tofino CMAs, not her other documents.

Usage (the path is required on purpose, so worker.js is never patched by accident):
  python3 _checks/patch_b5b_owner_docs.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_b5b_owner_docs.py <path/to/worker.js> --remove   take it back out (restores the B5 bytes)
  python3 _checks/patch_b5b_owner_docs.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
Smoke: _checks/smoke_b5b.cjs (wired from smoke.cjs; SKIPs when this add-on is not applied).
"""
import sys

TAG = "B5B-OWNER-DOCS"

SERVER = '''// B5B-OWNER-DOCS:BEGIN server
// Narges's own contact (B5b, 2026-11-29). NRG Agent returns documents with no client only when asked as one of the
// tenant's NRG Agent users, and her login there (narges@ottawaidealhomes.ca, user 3 of tenant 1) is not the email
// on any of her contacts here. So an email-only lookup for one of her own addresses also asks as her NRG Agent login,
// and both lists are merged by id. A lookup with an address (an inquiry about a property) is never widened.
// Keep NRG_AGENT_OWNER_EMAIL = her NRG Agent sign-in email; add an address to OIH_OWNER_EMAILS when she uses a new one.
const NRG_AGENT_OWNER_EMAIL = "narges@ottawaidealhomes.ca";
const OIH_OWNER_EMAILS = ["narges@ottawaidealhomes.ca", "nshahsavarani@gmail.com", "narges@royallepage.ca", "narges@shahsavarani.com"];
function nrgDocsIsOwnerEmail(email) {
  return OIH_OWNER_EMAILS.indexOf(String(email || "").trim().toLowerCase()) !== -1;
}
async function nrgDocsForContact(env, email, address, opts) {
  const upstreamAddress = nrgDocsUpstreamAddress(address);
  if (upstreamAddress || !email || !nrgDocsIsOwnerEmail(email) || email === NRG_AGENT_OWNER_EMAIL) {
    return fetchNrgAgentDocuments(env, { email, address: upstreamAddress }, opts);
  }
  const both = await Promise.all([
    fetchNrgAgentDocuments(env, { email: NRG_AGENT_OWNER_EMAIL, address: "" }, opts),
    fetchNrgAgentDocuments(env, { email, address: "" }, opts),
  ]);
  const okOnes = both.filter((r) => r && r.ok);
  if (!okOnes.length) return both[0];
  const seen = new Set();
  const documents = [];
  for (const r of okOnes) for (const d of r.documents) { if (seen.has(d.id)) continue; seen.add(d.id); documents.push(d); }
  // One answered and one did not: show what came back, and still say NRG Agent was not fully reachable.
  if (okOnes.length < both.length) return { ok: false, reason: (both.find((r) => !r || !r.ok) || {}).reason || "partial", documents, partial: true };
  return { ok: true, documents };
}
// B5B-OWNER-DOCS:END server
'''

B5_SERVER_END = "// B5-NRG-DOCS:END server\n"

# (name, item, what, old, new): each `old` must be in a B5-patched worker.js exactly once, each `new` exactly once after.
UNITS = [
    ("server", "B5b", "nrgDocsForContact + owner addresses, after the B5 server block",
     B5_SERVER_END, B5_SERVER_END + SERVER),
    ("handler-call", "B5b", "handleAdminNrgAgentDocuments asks through nrgDocsForContact",
     "    fetchNrgAgentDocuments(env, { email, address: nrgDocsUpstreamAddress(address) }, opts),\n",
     "    nrgDocsForContact(env, email, address, opts), // B5B-OWNER-DOCS: Narges's own contact also asks as her NRG Agent login\n"),
    ("handler-merge", "B5b", "a half-answered owner lookup still shows the documents that came back",
     "  const documents = oih.concat(nrg.ok ? nrg.documents : []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));\n",
     "  const documents = oih.concat(nrg.ok || nrg.partial ? nrg.documents : []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)); // B5B-OWNER-DOCS\n"),
]


def unit_status(s, u):
    old, new = u[3], u[4]
    if s.count(new) == 1 and (s.count(old) == (1 if new.startswith(old) or new.endswith(old) else 0)):
        return "applied"
    if s.count(old) == 1 and s.count(new) == 0:
        return "absent"
    return "stale"


def run(s, units, on):
    bad = [u[0] for u in units if unit_status(s, u) == "stale"]
    assert not bad, "refusing: these strings are not exactly once in either form: " + ", ".join(bad)
    if on:
        assert "// B5-NRG-DOCS:BEGIN server" in s, "B5 is not applied to this file: run _checks/patch_b5_nrg_docs.py first"
    for u in (units if on else list(reversed(units))):
        st = unit_status(s, u)
        if on and st == "absent":
            s = s.replace(u[3], u[4], 1)
        elif not on and st == "applied":
            s = s.replace(u[4], u[3], 1)
    after = [u[0] for u in units if unit_status(s, u) != ("applied" if on else "absent")]
    assert not after, "a swap disturbed another one: " + ", ".join(after)
    return s


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) != 1:
        print(__doc__)
        sys.exit(64)
    path = args[0]
    text = open(path, encoding="utf-8").read()
    if "--check" in flags:
        states = []
        print("unit              item  status   what")
        for u in UNITS:
            st = unit_status(text, u)
            states.append(st)
            print(f"{u[0]:<17} {u[1]:<5} {st:<8} {u[2]}")
        st = "applied" if all(x == "applied" for x in states) else "absent" if all(x == "absent" for x in states) else "partial"
        print(f"{TAG} {st}: {path}")
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    on = "--remove" not in flags
    out = run(text, UNITS, on)
    if out == text:
        print(f"{TAG} {'apply' if on else 'remove'}: no change: {path}")
    else:
        open(path, "w", encoding="utf-8").write(out)
        print(f"{TAG} {'applied to' if on else 'removed from'} {path}")


if __name__ == "__main__":
    main()
