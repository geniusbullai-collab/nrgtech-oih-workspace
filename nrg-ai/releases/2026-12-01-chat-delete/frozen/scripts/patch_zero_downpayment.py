#!/usr/bin/env python3
"""Zero-downpayment path: when the client's selected sections are all no-charge, skip Stripe,
mark the project as confirmed with no downpayment, and move to the NDA/intake stage."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_ZERO_DOWNPAYMENT */"
if MARK in src: print("already applied"); sys.exit(0)
def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count: raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

# checkout: zero amount -> confirm without Stripe
rep("""    const finalSel = await latestClientSelection(env, session.proposalId, "final");
    const amount = computeDownpaymentAmount(cp, finalSel);
    if (!amount || amount <= 0) {
      return new Response(JSON.stringify({ ok: false, error: "A downpayment amount isn't available for this proposal." }), { status: 400, headers: { "content-type": "application/json" } });
    }""",
MARK + """
    const finalSel = await latestClientSelection(env, session.proposalId, "final");
    const amount = computeDownpaymentAmount(cp, finalSel);
    if (!amount || amount <= 0) {
      if (row.project_stage !== "paid") {
        await advanceProjectStage(env, session.proposalId, "paid");
        await logProjectEvent(env, session.proposalId, "client", "no_downpayment", "No downpayment required: the selected sections are at no charge. Project confirmed.");
        await advanceProposalStatus(env, session.proposalId, "payment_done");
      }
      return new Response(JSON.stringify({ ok: true, url: "https://nrgtech.ca/portal?paid=1&free=1" }), { headers: { "content-type": "application/json" } });
    }""")
# stripe secret missing should not block a zero-amount confirmation: move the STRIPE check after the amount check
rep("""async function handlePortalCreateCheckout(request, env, session) {
  if (!env.STRIPE_SECRET_KEY) {
    return new Response(JSON.stringify({ ok: false, error: "Online payment isn't set up yet — please contact your NRGTech representative to arrange the downpayment." }), { status: 503, headers: { "content-type": "application/json" } });
  }
  if (!env.DB) {""",
"""async function handlePortalCreateCheckout(request, env, session) {
  if (!env.DB) {""")
rep("""    const params = new URLSearchParams();
    params.set("mode", "payment");
    params.set("success_url", "https://nrgtech.ca/portal?paid=1");""",
"""    if (!env.STRIPE_SECRET_KEY) {
      return new Response(JSON.stringify({ ok: false, error: "Online payment isn't set up yet — please contact your NRGTech representative to arrange the downpayment." }), { status: 503, headers: { "content-type": "application/json" } });
    }
    const params = new URLSearchParams();
    params.set("mode", "payment");
    params.set("success_url", "https://nrgtech.ca/portal?paid=1");""")

# stage mapping + labels for the new event
rep("""  client_confirmed: "client_confirmed",
  paid: "paid",""",
"""  client_confirmed: "client_confirmed",
  paid: "paid",
  no_downpayment: "paid",""")
rep("""  paid: "Downpayment received",""",
"""  paid: "Downpayment received",
  no_downpayment: "Confirmed, no downpayment required",""")

# portal cards
rep("""        <h2>Confirmed &amp; Paid</h2>
        <p class="sub">✓ You've confirmed the proposal and your downpayment is received${downpayment ? " ($" + downpayment.toLocaleString("en-CA") + ")" : ""}. We're getting your project started — you'll see updates here as we go.</p>""",
"""        <h2>${downpayment ? "Confirmed &amp; Paid" : "Confirmed"}</h2>
        <p class="sub">${downpayment ? "✓ You've confirmed the proposal and your downpayment is received ($" + downpayment.toLocaleString("en-CA") + ")." : "✓ You've confirmed the proposal. No downpayment was required for your selected sections."} We're getting your project started — you'll see updates here as we go.</p>""")
rep("""        <h2>Pay Your Downpayment</h2>
        <p class="sub">✓ You've confirmed the proposal. The next step is your downpayment${downpayment ? " of $" + downpayment.toLocaleString("en-CA") : ""} to get your project scheduled.</p>
        <div id="portalPayError" style="display:none; color:#e08a7d; font-size:13px; margin-bottom:10px;"></div>
        <button type="button" class="btn btn-primary" id="portalPayBtn" onclick="portalPayDownpayment()">Pay Downpayment${downpayment ? " ($" + downpayment.toLocaleString("en-CA") + ")" : ""} →</button>""",
"""        <h2>${downpayment ? "Pay Your Downpayment" : "No Downpayment Required"}</h2>
        <p class="sub">${downpayment ? "✓ You've confirmed the proposal. The next step is your downpayment of $" + downpayment.toLocaleString("en-CA") + " to get your project scheduled." : "✓ You've confirmed the proposal. The sections you selected are at no charge, so there's nothing to pay right now. Continue to get your project scheduled."}</p>
        <div id="portalPayError" style="display:none; color:#e08a7d; font-size:13px; margin-bottom:10px;"></div>
        <button type="button" class="btn btn-primary" id="portalPayBtn" onclick="portalPayDownpayment()">${downpayment ? "Pay Downpayment ($" + downpayment.toLocaleString("en-CA") + ")" : "Continue"} →</button>""")
rep("""        btn.disabled = true; btn.textContent = 'Redirecting to secure checkout…'; errEl.style.display = 'none';""",
    """        btn.disabled = true; btn.textContent = 'One moment…'; errEl.style.display = 'none';""")
rep("""            if (data && data.ok && data.url) { window.location.href = data.url; }
            else {
              btn.disabled = false; btn.textContent = 'Pay Downpayment →';""",
"""            if (data && data.ok && data.url) { window.location.href = data.url; }
            else {
              btn.disabled = false; btn.textContent = 'Continue →';""")
rep("""          .catch(function(){
            btn.disabled = false; btn.textContent = 'Pay Downpayment →';""",
"""          .catch(function(){
            btn.disabled = false; btn.textContent = 'Continue →';""")

open(W, "w", encoding="utf-8").write(src)
print("zero-downpayment patch applied")
