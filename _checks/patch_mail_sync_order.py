#!/usr/bin/env python3
"""OIH mailbox sync: file the activity in the order the emails really happened (2026-12-09).

What went wrong (Roozbeh's showing-request test, inquiry 184, 2026-12-09): NRG Agent sent Narges's reply from her Outlook
mailbox at 16:50 UTC and the client answered at 16:52. The 5-minute mailbox sync then read the Inbox folder first and
Sent Items second, so the activity log got "client replied" (status -> Client Replied) and THEN "email sent" (status ->
Replied). The inquiry ended up as Replied, i.e. answered, although the client's email was the last word, and it never showed
as waiting on Narges in the admin inbox.

The fix: inside syncMailboxToInquiries the two logInquiryActivity calls (inbound_reply / draft_sent) are collected with the
message's own time instead of being written straight away, and once both folders are read they are written oldest first.
The status auto-flip then sees the events in the real order. Everything else (mailbox_messages rows, dedupe, NRG Agent
bridge) is unchanged.

Applies on root worker.js (or a copy). Never root by accident: the path argument is required.

Usage:
  python3 _checks/patch_mail_sync_order.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_mail_sync_order.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_mail_sync_order.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
"""
import sys, os

MARK = "MAIL-SYNC-ORDER"

# (name, original text, replacement text); every replacement carries the marker so --check and --remove can find it
HUNKS = []

OLD_1 = "    let processed = 0;\n    for (const folder of MSGRAPH_FOLDERS) {\n      const deltaKey = `msgraph:delta:${folder.id}`;\n"
NEW_1 = ("    let processed = 0;\n"
         "    const deferredLogs = []; // MAIL-SYNC-ORDER: activity rows wait until both folders are read, then go in message-time order\n"
         "    for (const folder of MSGRAPH_FOLDERS) {\n      const deltaKey = `msgraph:delta:${folder.id}`;\n")
HUNKS.append(("deferred-list", OLD_1, NEW_1))

OLD_2 = ('                await logInquiryActivity(env, { email: counterpart.email, type: "draft_sent", detail: `Email sent from Outlook (${mailbox}) to ${counterpart.email}\\n\\nSubject: ${subject}\\n\\n${bodyText}`, actor: null });\n')
NEW_2 = ('                deferredLogs.push({ at: receivedAt, entry: { email: counterpart.email, type: "draft_sent", detail: `Email sent from Outlook (${mailbox}) to ${counterpart.email}\\n\\nSubject: ${subject}\\n\\n${bodyText}`, actor: null } }); // MAIL-SYNC-ORDER\n')
HUNKS.append(("outbound-log", OLD_2, NEW_2))

OLD_3 = ('              await logInquiryActivity(env, { email: counterpart.email, type: "inbound_reply", detail: `Email received from ${counterpart.name ? `${counterpart.name} <${counterpart.email}>` : counterpart.email} (Outlook inbox)\\n\\nSubject: ${subject}\\n\\n${bodyText}`, actor: null, refId: m.id });\n')
NEW_3 = ('              deferredLogs.push({ at: receivedAt, entry: { email: counterpart.email, type: "inbound_reply", detail: `Email received from ${counterpart.name ? `${counterpart.name} <${counterpart.email}>` : counterpart.email} (Outlook inbox)\\n\\nSubject: ${subject}\\n\\n${bodyText}`, actor: null, refId: m.id } }); // MAIL-SYNC-ORDER\n')
HUNKS.append(("inbound-log", OLD_3, NEW_3))

OLD_4 = ("      if (complete && deltaLink) await appStateSet(env, deltaKey, deltaLink);\n      if (!complete) status.truncated = true;\n    }\n    status.ok = true;\n")
NEW_4 = ("      if (complete && deltaLink) await appStateSet(env, deltaKey, deltaLink);\n      if (!complete) status.truncated = true;\n    }\n"
         "    // MAIL-SYNC-ORDER:BEGIN flush\n"
         "    // Oldest first across both folders: a reply that came in AFTER our email is logged after it, so the status\n"
         "    // ends on Client Replied, not Replied (2026-12-09, inquiry 184).\n"
         "    deferredLogs.sort((a, b) => a.at - b.at);\n"
         "    for (const d of deferredLogs) await logInquiryActivity(env, d.entry);\n"
         "    // MAIL-SYNC-ORDER:END flush\n"
         "    status.ok = true;\n")
HUNKS.append(("flush", OLD_4, NEW_4))


def state(src):
    present = [n for n, _o, new in HUNKS if new in src]
    if len(present) == len(HUNKS): return "applied"
    if not present: return "absent"
    return "partial:" + ",".join(present)


def main():
    if len(sys.argv) < 2 or sys.argv[1].startswith("--"):
        print(__doc__); sys.exit(2)
    path = sys.argv[1]; mode = sys.argv[2] if len(sys.argv) > 2 else "--apply"
    src = open(path, encoding="utf-8").read()
    st = state(src)
    if mode == "--check":
        print(st); sys.exit(0 if st == "applied" else 2 if st.startswith("partial") else 1)
    if mode == "--remove":
        if st == "absent": print("nothing to remove"); return
        for name, old, new in HUNKS:
            if new in src: src = src.replace(new, old, 1); print("removed", name)
        open(path, "w", encoding="utf-8").write(src); print("state:", state(src)); return
    if st == "applied": print("already applied"); return
    for name, old, new in HUNKS:
        if new in src: print("kept", name); continue
        if src.count(old) != 1: print("ANCHOR for %s found %d times — not patching" % (name, src.count(old))); sys.exit(1)
        src = src.replace(old, new, 1); print("applied", name)
    open(path, "w", encoding="utf-8").write(src)
    print("state:", state(src), "->", os.path.relpath(path))


if __name__ == "__main__":
    main()
