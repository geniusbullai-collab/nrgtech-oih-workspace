#!/usr/bin/env python3
"""Track A4: self-serve Stripe subscription checkout (src/a4_checkout.js) + router and webhook hooks.
Re-runnable: the A4 block is replaced on every run; hooks are added once."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
code = open(os.path.join(ROOT, "src", "a4_checkout.js"), encoding="utf-8").read().rstrip()
START, END = "/* A4_CHECKOUT_START */", "/* A4_CHECKOUT_END */"
block = START + "\n" + code + "\n" + END + "\n"
if START in src:
    src = src[:src.index(START)] + block + src[src.index(END) + len(END) + 1:]
    print("A4 block refreshed")
else:
    anchor = "/* A3_NRG_AI_END */\n"
    assert src.count(anchor) == 1
    src = src.replace(anchor, anchor + block, 1)
    print("A4 block inserted")

def once(marker, old, new, label):
    global src
    if marker in src:
        return
    assert src.count(old) == 1, "anchor: " + label
    src = src.replace(old, new, 1)
    print(label)

once("const a4Response = await routeA4Checkout(",
     "    if (a2Response) return a2Response;\n",
     "    if (a2Response) return a2Response;\n    const a4Response = await routeA4Checkout(request, env, ctx, url);\n    if (a4Response) return a4Response;\n",
     "router hook added")
once("await a4HandleWebhookEvent(env, event",
     '  if (event.type === "checkout.session.completed") {\n    const session = event.data && event.data.object;\n    const proposalId = session && session.client_reference_id;',
     '  try {\n    if (await a4HandleWebhookEvent(env, event, null)) return new Response(JSON.stringify({ received: true }), { headers: { "content-type": "application/json" } });\n  } catch (e) {\n    return new Response("Subscription event failed: " + (e && e.message), { status: 500 });\n  }\n  if (event.type === "checkout.session.completed") {\n    const session = event.data && event.data.object;\n    const proposalId = session && session.client_reference_id;',
     "webhook hook added")
open(W, "w", encoding="utf-8").write(src)
