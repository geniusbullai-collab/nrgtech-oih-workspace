/* ---------- B8 French opt-out words for texts (ONBOARD-B8, 2026-12-21; Andrade Phase 1 plan; generic, every tenant) ----------
   Twilio's built-in opt-out list is English only: STOP is blocked and confirmed by Twilio itself, ARRÊT is not. So a text that is only one
   of the French words below (any case, with or without accents, trailing . or !) now counts like STOP: CASL opt-out on the tenant's list,
   consent 'none' on every matching client, a to-do and a push for the agent (agCaslRecordOptOut, via 'stop_fr'). Before B8, ARRÊT/ARRET
   only stopped texts (like CANCEL/END); DÉSABONNER was not understood at all.
   Because Twilio sends nothing back for these words, NRG Agent replies once, in French, naming the team (CASL: the sender is identified):
     "<team>: c'est noté, vous ne recevrez plus de textos de notre part. Pour en recevoir de nouveau, répondez START."
   START afterwards works as for STOP: the agent gets a "texted START" to-do; nobody is texted again until the agent records consent.
   The client is marked as French-speaking (ag_clients.language = 'fr') when that column exists and is empty.
   WhatsApp: the same French words stop WhatsApp messages too (AG_WA_STOP_RE). */
const AG_CASL_STOP_FR_RE = /^\s*(arr[eêé]t|arr[eêé]te|arr[eêé]ter|d[eé]sabonner|d[eé]sabonnement|d[eé]sinscrire|d[eé]sinscription)\s*[.!]*\s*$/i;
function agCaslFrStop(body) { return AG_CASL_STOP_FR_RE.test(String(body || "").normalize("NFC")); }
function agCaslFrConfirmText(teamName) { return agClip(String(teamName || "").trim() || "NRG Agent", 60) + " : c'est noté, vous ne recevrez plus de textos de notre part. Pour en recevoir de nouveau, répondez START."; }
/* the TwiML reply for agSmsInbound (escaped for XML) */
async function agCaslFrStopTwiml(env, tenantId, clientId) {
  const t = await env.DB.prepare("SELECT name FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (clientId) { try { await env.DB.prepare("UPDATE ag_clients SET language = 'fr' WHERE id = ? AND (language IS NULL OR language = '')").bind(clientId).run(); } catch (e) { /* no language column yet (P3 adds it) */ } }
  const msg = agCaslFrConfirmText(t && t.name).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return new Response("<?xml version=\"1.0\" encoding=\"UTF-8\"?><Response><Message>" + msg + "</Message></Response>", { headers: { "content-type": "text/xml" } });
}
