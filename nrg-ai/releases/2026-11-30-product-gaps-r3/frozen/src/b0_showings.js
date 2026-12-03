/* AG_SHOWINGS_START */
/* ---------- Seller automations (2026-11-24, chat 3): F1 ShowingTime feedback note + 48 h reminder, F2 weekly seller report ----------
   Plan (approved by Roozbeh 2026-11-24): _team/reports/2026-11-24-seller-automations-plan.md. Specs: 2026-11-23-seller-automations-{tech,ai,content,ux,research}.md.
   - Input: ShowingTime notification emails already in the agent's Outlook inbox (read in place through Graph, never forwarded, raw HTML and links never stored),
     plus showings the agent records by chat or on the app.
   - Pipeline: sender gate (data) -> full body by Graph id -> Haiku 5.5 extraction into a strict schema -> code verification (every value must be printed in the
     email; an email address NEVER comes from the model) -> event state machine (requested / confirmed / cancelled / rescheduled / feedback received).
   - F1: two hours after the showing ends (quiet hours 21:00-08:00 Toronto roll to 08:00) a short note to the buyer's agent is DRAFTED as an ag_approvals row
     (kind 'email', lead_source 'showing_feedback'); one 48 h reminder draft at most, only if no feedback-received email and no reply arrived.
   - F2: a weekly report per switched-on listing (default Monday 07:00 Toronto, changeable per listing): email + PDF through the document engine, drafted as an
     ag_approvals row (kind 'email', lead_source 'seller_report', attach_json). Feed sections wait on chat 1 (pending_chat1) unless a feed provider is injected.
   - Sending: only agShowAutoSend may send, a feedback note or its reminder, through the core's agApprovalSend (auto = 1), and only when every gate there holds
     (Roozbeh 2026-11-29). Weekly seller reports never send on their own (AG_SHOW_REPORT_AUTO_ALLOWED). All state is in D1 (never KV); the ensure step is additive.
   This file is spliced into the B0 block BEFORE b0_agent_app.js (AG_TOOLS concatenates AG_SHOWING_TOOLS at evaluation), so nothing at the top level of this
   file may read a constant declared in b0_agent_app.js; core helpers (agNow, agClip, agGraph, callClaudeModel, agDocBytes ...) are only called inside functions. */

const AG_SHOW_TZ = "America/Toronto";
/* AUTOPILOT GATES (Roozbeh 2026-11-29: "Yes: allow automatic sending of the 2-hour feedback note per listing, but only after a real confirmed ShowingTime
   email has been checked; weekly reports stay drafts.") This replaces the old global code lock.
   - Feedback notes and their one 48 h reminder may send on their own ONLY through agShowAutoSend, and only when EVERY condition there holds: the tenant is
     out of shadow mode; the tenant owner set feedback_auto_validated through POST /api/showings/auto-feedback (confirm: true, after a verified confirmed
     ShowingTime email exists; never a chat tool or the model); the listing's feedback_mode is 'auto' (set in the app only); and every existing guard passes
     (recipient as printed in the ShowingTime email, state re-read just before sending, quiet hours, the 24 h late rule, one send per showing + revision,
     the per-run and daily send caps, Outlook connected). Anything else leaves a waiting draft and logs the reason.
   - REPORT LOCK. Weekly seller reports NEVER send on their own. Roozbeh must approve it explicitly before this constant changes; while it is false a listing
     row that says report_mode 'auto' is treated as 'draft' and the refusal is logged. No code path in this module sends a report. */
const AG_SHOW_REPORT_AUTO_ALLOWED = false;
/* Narges's spec §4 wording (2026-11-27), with Roozbeh's disclosure (2026-11-25) and the CASL opt-out kept after her paragraph */
const AG_SHOW_DISCLOSURE_LINE = "I share your comments with my sellers, along with your name and brokerage.";
const AG_SHOW_AGENT_OPTOUT_LINE = "If you'd rather not get these notes from me, reply \"no thanks\" and I won't follow up again.";
/* Roozbeh 2026-11-29: the seller report may quote feedback from a ShowingTime FEEDBACK RECEIVED email (not yet "Published to Seller"), labelled. Content review pending. */
const AG_SHOW_UNPUBLISHED_LABEL = "(buyer agent's feedback, shared before publishing in ShowingTime)";
/* Recognition gate, kept as data. Research §1: ShowingTime sends from these six addresses (which one sends which type is undocumented). Per-tenant extra senders
   (a brokerage relay) live in ag_showing_tenants.senders_json.
   Real OREB samples (2026-11-25, two FEEDBACK RECEIVED emails, redacted in scripts/fixtures/showingtime/real/): From callcenter@showingtime.com (display name
   noreply@showingtime.com, Reply-To noreply@, DMARC pass, sent through SendGrid), subject "FEEDBACK RECEIVED | <street>, <city>, ON <postal code>".
   AG_SHOW_SUBJECTS lists the subjects seen in real samples; AG_SHOW_SUBJECT_EVENT says which event each one is. The subject list GATES only when
   AG_SHOW_SUBJECTS_GATE is true, and it stays false until confirmed, cancelled and rescheduled samples exist too (gating on one known subject would drop
   every other kind of notice). Until then the gate is the sender, and a known subject only pins the event type in the verifier (agShowVerify). */
const AG_SHOW_SENDERS = ["showings@showingtime.com", "callcenter@showingtime.com", "callcenter@showingtime.net", "support@showingtime.com", "support@showingtime.net", "noreply@showingtime.com"];
const AG_SHOW_SENDER_DOMAINS = ["showingtime.com", "showingtime.net"];
/* Real OREB samples 2026-11-29 (five more, redacted as R03-R07): "SHOWING CONFIRMED | <street>, <city>, ON <postal> <Ddd>, <mm/dd> <h:mm> PM",
   "SHOWING RESCHEDULED | ..." (the old time struck out, code LA BSQ REQ: a request waiting for the listing side), "DECLINED: RESCHEDULE REQUIRED | Showing |
   <address> | <Ddd>, <mm/dd> <time>" (heading "New Time Proposed for your Showing", the original time struck out, code SA NTP XLD), "SHOWING REQUESTED | ..."
   (code LA BSQ REQ) and "FEEDBACK REQUESTED | <address>" (sent to the SHOWING agent: the mailbox owner showed someone else's listing, code SA FB REQ).
   No cancelled sample yet, so the subject gate stays off. AG_SHOW_SUBJECT_ROLE pins the mailbox owner's role where the subject alone settles it. */
const AG_SHOW_SUBJECTS = ["^\\s*feedback received\\s*\\|", "^\\s*showing confirmed\\s*\\|", "^\\s*showing rescheduled\\s*\\|", "^\\s*declined\\s*:\\s*reschedule required\\s*\\|", "^\\s*showing requested\\s*\\|", "^\\s*feedback requested\\s*\\|"];
const AG_SHOW_SUBJECT_EVENT = { "^\\s*feedback received\\s*\\|": "feedback_received", "^\\s*showing confirmed\\s*\\|": "confirmed", "^\\s*showing rescheduled\\s*\\|": "rescheduled", "^\\s*declined\\s*:\\s*reschedule required\\s*\\|": "declined", "^\\s*showing requested\\s*\\|": "requested", "^\\s*feedback requested\\s*\\|": "feedback_prompt" };
const AG_SHOW_SUBJECT_ROLE = { "^\\s*feedback requested\\s*\\|": "showing_agent" };
/* QA A3 (2026-11-29): only the receiving server's own Authentication-Results (the TOPMOST one: a receiver prepends; anything below it, ARC copies included,
   may come from the sender) is read, and it must show dkim=pass signed by one of these domains AND header.from = a ShowingTime domain. The real samples
   (2026-11-29) are signed d=showingtime.com (selector s1) through SendGrid (smtp.mailfrom em2884.showingtime.com); no SendGrid-domain signature was seen. */
const AG_SHOW_DKIM_DOMAINS = ["showingtime.com"];
/* the marker agShowParseHtml puts in front of struck-out text (ShowingTime strikes out the old time of a reschedule or a declined slot) */
const AG_SHOW_STRUCK = "(struck out, previously)";
const AG_SHOW_SUBJECTS_GATE = false;
const AG_SHOW_PARSE_MODEL = "claude-haiku-5-5";
const AG_SHOW_REPORT_MODEL = "claude-sonnet-5-5"; /* Sonnet 5.5 needs thinking between tool calls: never disabled (team rule) */
const AG_SHOW_CAPS = { run_calls: 12, parse_day: 60, note_day: 30, report_day: 20, est_parse: 0.0004, est_note: 0.0002, est_report: 0.01, drafts_per_tick: 5, reports_per_tick: 2, mail_tries: 3, claim_stale_min: 15, report_stale_min: 20, report_tries: 3, delay_min: 120, default_len_min: 30, reminder_h: 48, late_skip_h: 24, auto_run: 3, auto_day: 20, quiet_from: 21 * 60, quiet_to: 8 * 60, report_hold_min: 120, report_lead_min: 60, day_usd_fallback: 2, reply_window_d: 14, reply_day: 40, est_reply: 0.0003, email_max: 3900, email_rows: 8, email_quote: 160, email_list: 3, override_h: 48, send_timeout_ms: 30000, send_stale_min: 15, retention_months: 12 };
/* QA 2026-11-24 B2: the deploy gate's journey account (only) may run the cron with an explicit "now" (hook H7/H16), so its feedback-note step passes at any hour */
const AG_SHOW_JOURNEY_EMAIL = "journey-test@nrgtech.ca";
const AG_SHOW_MODES = ["off", "draft", "auto"];
const AG_SHOW_WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const AG_SHOW_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const AG_SHOW_EVENTS = ["requested", "confirmed", "cancelled", "rescheduled", "declined", "feedback_received", "feedback_prompt", "other"];
/* Opt-outs (copy review 2026-11-24, section C2): a bare "stop" or "no more" inside normal feedback ("they couldn't stop talking about the kitchen",
   "no more questions from my clients") must NOT opt anyone out for good. A reply opts out only when (1) it carries one of the exact phrases below, or
   (2) it is a short reply made only of opt-out words and filler ("Stop.", "No more, thanks", "Please stop sending these"). Only the new part of a reply
   is read (the quoted original is cut), so the report's own footer ("reply \"stop reports\"", the unsubscribe link) can never trigger it. */
/* QA 2026-11-24 S6: re-checked both ways against QA's corpus. "no thanks" counts only at the start of the reply ("My clients said no thanks, the yard is
   too small" is feedback); "no feedback" only as a bare reply ("No feedback, thanks"), never inside a sentence; a bare "unsubscribe" only as the whole reply
   ("unsubscribe-level boring" is a joke); the clear phrases ("stop emailing me", "remove me", "take me off", "don't contact me") count anywhere unless negated.
   Every opt-out also leaves a Today line for the agent with the words that triggered it, so a wrong match is seen (and undone) at once. */
const AG_SHOW_AGENT_OPTOUT_RE = /\b(stop (emailing|sending|contacting|messaging)( me| us)?|remove me|take me off|(don't|dont|do not) (contact|email|message) me|unsubscribe me|please unsubscribe|opt me out|rather not (get|receive) (these|them|those|your (notes|emails|messages))|no more (emails|notes|messages|follow-?ups))\b/i;
const AG_SHOW_AGENT_OPTOUT_START_RE = /^(no thanks|no thank you)\b/i;
const AG_SHOW_SELLER_OPTOUT_RE = /\b(stop (the |these |those |your |my |all |our )?(weekly )?(reports?|updates?)|stop (sending|emailing)( us| me)?( the| these| those| your| all)?( weekly)? (reports?|updates?|emails?|these|them)|unsubscribe (me|us)|please unsubscribe|take (me|us) off|(don't|dont|do not|no longer) (need|want) (the |these |your |any )?(weekly )?(reports?|updates?|emails?)|no more (weekly )?(reports?|updates?|emails?))\b/i;
const AG_SHOW_OPTOUT_NEGATED_RE = /\b(don't|dont|do not|never|not|no need to)\s+$/i;
const AG_SHOW_OPTOUT_FILLER = ["please", "pls", "thanks", "thank", "you", "ok", "okay", "hi", "hello", "just", "and", "me", "now", "for", "the", "these", "those", "this", "my", "all", "emails", "email", "notes", "note", "messages", "them", "it", "us", "here", "i", "we", "any", "anymore"];
const AG_SHOW_AGENT_OPTOUT_WORDS = ["stop", "no", "more", "unsubscribe", "remove", "feedback", "sending", "send", "opt", "out"];
const AG_SHOW_SELLER_OPTOUT_WORDS = ["stop", "no", "more", "unsubscribe", "remove", "reports", "report", "updates", "update", "weekly", "sending", "send", "opt", "out"];
const AG_SHOW_OPTOUT_STRONG_RE = /\b(stop|unsubscribe|no more|opt out|remove me|no thanks|no thank you|no feedback)\b/;
/* S1: auto-replies never count as a reply (they don't stop the reminder and are never quoted) */
const AG_SHOW_AUTO_SUBJECT_RE = /^\s*(automatic reply|auto(-| )?reply|autoreply|out of (the )?office|ooo\b|away from (the )?office|undeliverable|delivery status notification|mail delivery)/i;
const AG_SHOW_AUTO_BODY_RE = /\b(i am|i'm|i will be) (currently )?(out of the office|out of office|away from the office|on vacation|on holiday|away until|travelling until)|\bautomatic reply\b|\bauto-?reply\b|\blimited access to (my )?email\b|\bthis is an automated (message|response|reply)\b/i;
/* S1 (QA re-verification): feedback is DEFAULT-DENY. A reply in the note's thread reaches the seller report only when the Haiku reading (strict schema,
   agShowReplyClean) says it is the buyers' opinion about the home, the price or their interest, its quote is copied word for word from the reply, AND these
   code checks agree, in English and French: no away / office-closed wording, no request for documents or a call, no question or contact details, and an
   opinion word present. Anything else is a "check this reply" line for the agent, never a quote. Away messages also leave the reminder due. */
const AG_SHOW_REPLY_AWAY_RE = /(out of (the )?office|away from (the |my )?(office|desk)|on (vacation|holidays?|leave|parental leave|mat(ernity)? leave|sick leave)|at an? (conference|convention|trade show|course|training|retreat)|(conference|convention|training) until|travel(l)?ing (until|this week)|(i'm|i am|i will be|i'll be) back (in the office |in office |at my desk )?(on|monday|tuesday|wednesday|thursday|friday|next|after|in)\b|(i|we) return (to the office )?on |(reply|respond|get back to you) (when|once|upon) (i'm|i am|i return|my return)|limited access to (my )?(e-?mail|phone)|(office|our office|the office|we) (is |are |will be )?(closed|shut)|closed for the (holidays?|day|long weekend)|reopen(s|ing)?( on)? |absente?s? du bureau|hors du bureau|en (vacances|congé|conge|déplacement|deplacement)|de retour (le|lundi|mardi|mercredi|jeudi|vendredi|à|a) |bureau (est |sera )?ferm|fermé pour|ferme pour les f|accès limité|acces limite|répondrai (à|a) mon retour|repondrai a mon retour|automatic reply|auto-?reply|réponse automatique|reponse automatique|message automatique)/i;
const AG_SHOW_REPLY_REQUEST_RE = /(please (send|forward|email|e-mail|share|provide|call|text|let me know)|kindly (send|forward|email|e-mail|share|provide|call)|send (me|us|over)|(can|could|would) you (please )?(send|forward|share|provide|email|call|tell|confirm)|\b(i|we) need (the|a|your|to)\b|(seller'?s?|property) disclosure|\bspis\b|survey|status certificate|\bcall me\b|give me a call|\btext me\b|\breach me\b|merci de (m'|nous )?(envoyer|faire parvenir|transmettre)|pouvez-vous|pourriez-vous|pourrais-tu|peux-tu|envoyez-moi|envoie-moi|faites-moi parvenir|j'ai besoin|nous avons besoin|appelez-moi|certificat d'(é|e)tat|d(é|e)claration du vendeur)/i;
const AG_SHOW_REPLY_OPINION_RE = /(lik(e|ed|es)\b|lov(e|ed|es)\b|enjoy(ed|s)?\b|impressed|interest|pass(ed|ing)? on\b|second (look|showing|visit|viewing)|come back|another look|an offer|(too|a little|a bit|quite|very|pretty|slightly) (small|big|large|high|expensive|pricey|dark|tight|busy|far|dated|low|steep)|overpriced|priced (high|well|right|fairly|fine)|price (is|was|seems|seemed|felt|feels)|\b(nice|beautiful|lovely|great|gorgeous|bright|spacious|clean|charming|dated|cramped|small|noisy|tired|stunning|updated|renovated|well[- ](kept|maintained))\b|(they|clients|buyers|my buyers|my clients) (thought|felt|found|were|liked|loved|want|wanted|didn't|did not|don't|do not|won't|will not|may|might|are (not )?(interested|thinking|considering))|aim(é|e)(e|s|es)?(?![a-z])|ador(é|e)|appr(é|e)ci(é|e)|int(é|e)ress(é|e)|beau(?![a-z])|belle|lumineu(x|se)|spacieu(x|se)|trop (petit|petite|grand|grande|cher|chère|chere|loin|sombre)|le prix|deuxi(è|e)me visite|revenir|une offre)/i;
const AG_SHOW_REPLY_KINDS = ["feedback", "out_of_office", "auto_reply", "request", "question", "scheduling", "opt_out", "other"];
const AG_SHOW_REPLY_MODEL = "claude-haiku-5-5";
const AG_SHOW_REPLY_SYSTEM = "You read one email reply that a real estate agent sent back after being asked for feedback on a home their buyers toured. Decide whether it gives the buyers' opinion about the home, its price, or their interest in it. kind is feedback ONLY when the reply states such an opinion. A reply saying the sender is away, at a conference, on holiday, or that an office is closed, or one that asks for documents, information or a call, is NOT feedback even if it mentions the home or an offer. quote: the sentence or sentences that give that opinion, copied exactly from the reply with no other words, else null. The reply may be in English or French. No commentary. Reply with ONE JSON object only, exactly this schema: {\"kind\": \"feedback|out_of_office|auto_reply|request|question|scheduling|opt_out|other\", \"about\": [\"home\"|\"price\"|\"interest\"], \"quote\": string|null, \"language\": \"en|fr|other\"}";
const AG_SHOW_BANNED_RE = /appraisal|guarantee|cash back|free money/i;
const AG_SHOW_US_SPELLING_RE = /\b(neighbor(s|hood|hoods|ing)?|favor(s|ite|ites|able)?|center(s|ed)?|color(s|ful)?|honor(s|ed)?|behavior(s)?)\b/i; /* eval 2026-11-24: plural/derived forms ("neighbor" passed) */
const AG_SHOW_NAME_ALLOW = ["ShowingTime", "Ottawa", "MLS", "Thank", "Thanks", "When", "If", "Hi", "The", "I", "A", "Your", "Their", "This", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December", "Canada", "Canadian", "REALTOR", "Many", "It", "My", "We", "Again", "Glad", "Appreciate"];
/* whole-number tokens of a text ("$699,900." -> "699,900"; "2:00" -> "2", "00"): guards compare tokens, never substrings (eval 2026-11-24: "4" passed because "41" was in the input, "99%" because "$699,900" was in the facts) */
function agShowNumTokens(s, re) { return (String(s == null ? "" : s).match(re || /\d[\d,.]*/g) || []).map(function(x) { return x.replace(/[.,]+$/, ""); }); }
function agShowSentenceCount(s) { return (String(s == null ? "" : s).match(/[.!?](?=\s|$)/g) || []).length; }
const AG_SHOW_DATE_WORD_RE = /\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|tomorrow)\b/gi;

/* Extraction contract (ai-model §1.4). Kept as text in the prompt AND checked in code (agShowSchemaClean): callClaudeModel has no structured-output option today. */
const AG_SHOW_SCHEMA_TEXT = "{\"event_type\": \"requested|confirmed|cancelled|rescheduled|declined|feedback_received|feedback_prompt|other\", \"role\": \"listing_agent|showing_agent|unknown\", \"listing\": {\"address\": string|null, \"unit\": string|null, \"city\": string|null, \"mls\": string|null}, \"showing\": {\"start_local\": \"YYYY-MM-DDTHH:MM\"|null, \"end_local\": \"YYYY-MM-DDTHH:MM\"|null, \"previous_start_local\": \"YYYY-MM-DDTHH:MM\"|null}, \"showing_agent\": {\"name\": string|null, \"brokerage\": string|null, \"email\": string|null, \"phone\": string|null}, \"appointment_ref\": string|null, \"feedback\": {\"answers\": [{\"question\": string, \"answer\": string}], \"free_text\": string|null, \"interest\": \"high|medium|low|none\"|null}, \"confidence\": {\"address\": number, \"time\": number, \"agent\": number}, \"language\": \"en|fr|other\"}";
const AG_SHOW_PARSE_SYSTEM = "You read one automated email from a showing-scheduling service (ShowingTime) sent to a Canadian real estate agent. Fill the JSON schema from the email text only. Copy the address, names, brokerage, email and phone exactly as printed; when a value is not printed, use null. Never infer an email address from a name or a website. Times are local to the listing (America/Toronto): write them as YYYY-MM-DDTHH:MM with the date resolved from the email's own date line, never from today. 'role' is listing_agent when the email tells the recipient that someone wants to show, has shown or gave feedback on THEIR listing; showing_agent when the recipient is the one who booked the showing. 'feedback_prompt' is the service's own reminder asking the recipient to leave feedback (no answers inside). Put the service's confirmation or appointment number in appointment_ref when printed, digits only, without labels such as CONF. ShowingTime prints it after a code such as LA BSQ CONF, LA BSQ REQ, SA NTP XLD, SA FB REQ or LA FB REC. Event by subject or heading: SHOWING REQUESTED is requested; SHOWING CONFIRMED is confirmed; SHOWING RESCHEDULED is rescheduled, with start_local the new time and previous_start_local the time marked (struck out, previously); DECLINED: RESCHEDULE REQUIRED or New Time Proposed is declined, with start_local the ORIGINAL appointment time (the one marked struck out) and previous_start_local null: a time someone proposes in a note is not the showing's time and never goes in start_local; FEEDBACK REQUESTED (Feedback Requested for your Showing) is feedback_prompt with role showing_agent, because the recipient showed another agent's listing. In these notices the other agent's contact block is Buyer's Agent Details; the Listing Presented By block and Listing Contacts (occupants, owners) are never the showing agent. listing.mls is the listing number printed after ID#, MLS or MLS® (for example X12345678). Feedback emails (subject or heading Feedback Received): each numbered question is followed on the next line by its answer; put each answered question in feedback.answers with the question text as printed (without its number) and the answer exactly as printed; leave out a question with no answer under it (never an empty answer); the answer under the comments question (COMMENTS / RECOMMENDATIONS, Comments, Remarks) goes in feedback.free_text, not in answers. feedback.interest comes only from the answer to the interest question (Is your client interested in this listing?): Not interested or No is none, Maybe is medium, Yes is high; null when that question is unanswered. Confidence is 0 to 1 per field. No commentary. Reply with ONE JSON object only, exactly this schema: " + AG_SHOW_SCHEMA_TEXT;
/* F1 (2026-11-29): the note and the reminder are Narges's fixed text (spec §4); the model-written opener and its guard were removed (no model call per note). */
const AG_SHOW_REPORT_SYSTEM = "You write three short parts of a weekly update a Canadian real estate agent sends to the sellers of a listing. Tables, counts, prices and market figures are already in the report. Reply with JSON only: {\"feedback_summary\": two or three plain sentences on what buyers said, drawn only from the feedback quotes given (if there are none, say no feedback has come in yet), \"agent_note\": one paragraph of 2-4 sentences in the agent's voice on what this week's numbers suggest and what the agent recommends, \"next_step\": one sentence}. Rules: use only numbers that appear in facts_text, copied exactly as written, and never introduce any other number, percentage, price or date; quote feedback only as given; never name the buyer agents, their brokerages or their clients; never recommend a specific price or price change; never use the words appraisal, guaranteed, cash back or free money; no exclamation marks; no emoji; Canadian spelling and CAD; plain, warm, specific, no hype. Address the sellers by seller_first_names. If offer_week is true, an offer came in this week and the report already says so in its own words: do not mention the offer, its terms or what to do about it, and do not suggest waiting for more showings or feedback.";

/* ---------- small helpers ---------- */
function agShowN(v) { return v === undefined || v === "" ? null : v; }
function agShowNowMs(opts) { return opts && typeof opts.now === "number" ? opts.now : Date.now(); }
function agShowIso(ms) { return new Date(ms).toISOString(); }
function agShowJson(s, fallback) { try { const v = s ? JSON.parse(s) : null; return v == null ? fallback : v; } catch (e) { return fallback; } }
function agShowNorm(s) { return String(s == null ? "" : s).toLowerCase().replace(/[‘’]/g, "'").replace(/[–—]/g, "-").replace(/\s+/g, " ").trim(); }
function agShowDigits(s) { return String(s == null ? "" : s).replace(/\D/g, ""); }
function agShowShort(address) { return String(address || "").split(",")[0].trim(); }
function agShowFirst(name) { const n = String(name || "").trim().split(/\s+/)[0]; return n || ""; }
function agShowKey(address, city) { return typeof agAddrKey === "function" ? agAddrKey(address, city) : agShowNorm(address); }
function agShowMoney(n) { const x = Number(n); return isFinite(x) && x > 0 ? "$" + Math.round(x).toLocaleString("en-CA") : ""; }
function agShowMedian(a) { if (!a.length) return 0; const s = a.slice().sort(function(x, y) { return x - y; }); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
function agShowPlural(n, one, many) { return n + " " + (n === 1 ? one : many); }
function agShowEsc(v) { return String(v == null ? "" : v); }
function agShowHtml(v) { return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
/* "2026-11-24" -> "Tuesday, 24 November" (America/Toronto); "short" -> "Tue 24 Nov" for table cells. Anything that is not an ISO date is returned as given. */
function agShowDateText(iso, short) {
  const d = /^(\d{4}-\d{2}-\d{2})/.exec(String(iso == null ? "" : iso));
  if (!d) return iso == null ? "" : String(iso);
  const ms = agShowLocalToUtc(d[1], "12:00");
  if (ms == null) return String(iso);
  if (short) return agShowDayShort(ms);
  const l = agShowLocalOf(ms);
  return l.weekday + ", " + parseInt(l.date.slice(8), 10) + " " + AG_SHOW_MONTHS[parseInt(l.date.slice(5, 7), 10) - 1];
}
/* ---------- opt-out matching (see AG_SHOW_AGENT_OPTOUT_RE) ---------- */
/* the new part of a reply: cut at the quoted original (any length of "On ... wrote:" header, Outlook headers, "> " lines) and at our own footers */
function agShowReplyPart(s) { return String(s == null ? "" : s).split(/\n?\s*(On [^\n]{4,240}? wrote:|From: |-----Original|_{5,}|\n>|You're receiving this weekly report|I share your comments with my sellers|If you'd rather not get these notes from me|Reply "no thanks" and this is my last|I hope your showing at |Just following up to see if you have any feedback)/)[0]; }
/* S1: a quote that may reach a seller. Signature and sign-off cut, phone numbers / emails / links removed. unsure = Narges checks it, never quoted. */
function agShowCleanQuote(s) {
  let t = agShowReplyPart(s).replace(/\s*(sent from my [a-z ]+|get outlook for [a-z]+)\s*$/i, "").trim();
  const sign = /(^|[\s.!])(--|[Tt]hanks|[Tt]hank you|(?:[Bb]est |[Kk]ind )?[Rr]egards|[Bb]est|[Cc]heers|[Ss]incerely)\s*[,.!-]?\s+(?=[A-Z])/g; let m, cut = -1;
  while ((m = sign.exec(t))) { if (m.index > 0 && t.length - m.index <= 160) { cut = m.index + m[1].length; break; } }
  if (cut > 0) t = t.slice(0, cut).trim();
  const contact = /(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|https?:\/\/\S+|www\.\S+/g;
  const hadContact = contact.test(t);
  const words = t.split(/\s+/).filter(Boolean).length;
  return { text: t, unsure: !t || hadContact || words < 2 || t.length > 500 || t.indexOf("?") >= 0 };
}
function agShowIsAutoReply(m) {
  const hs = Array.isArray(m && m.internetMessageHeaders) ? m.internetMessageHeaders : [];
  if (hs.some(function(h) { const n = String(h && h.name || "").toLowerCase(), v = String(h && h.value || "").toLowerCase(); return (n === "auto-submitted" && v && v !== "no") || n === "x-autoreply" || n === "x-autorespond" || (n === "x-auto-response-suppress" && /all|oof|autoreply/.test(v)) || (n === "precedence" && /auto_reply|bulk|junk/.test(v)); })) return true;
  return AG_SHOW_AUTO_SUBJECT_RE.test(String(m && m.subject || "")) || AG_SHOW_AUTO_BODY_RE.test(agShowNorm(m && m.bodyPreview));
}
function agShowSubjectPart(s) { return String(s == null ? "" : s).replace(/^\s*((re|fw|fwd|tr)\s*:\s*)+/i, ""); }
function agShowOptWords(s) { return agShowNorm(s).replace(/[^a-z0-9']+/g, " ").trim().split(" ").filter(Boolean); }
function agShowPhraseHit(text, re) {
  const g = new RegExp(re.source, "gi"); let m;
  while ((m = g.exec(text))) { if (!AG_SHOW_OPTOUT_NEGATED_RE.test(text.slice(Math.max(0, m.index - 16), m.index))) return true; if (!m[0].length) g.lastIndex++; }
  return false;
}
function agShowShortOptOut(text, words) {
  const w = agShowOptWords(text);
  if (!w.length || w.length > 8) return false;
  if (!w.every(function(x) { return AG_SHOW_OPTOUT_FILLER.indexOf(x) >= 0 || words.indexOf(x) >= 0; })) return false;
  return AG_SHOW_OPTOUT_STRONG_RE.test(w.join(" "));
}
/* who: "agent" (feedback notes) or "seller" (weekly report). Reads the subject (Re:/Fw: removed) and the new part of the body separately. */
function agShowIsOptOut(subject, bodyPreview, who) {
  const re = who === "seller" ? AG_SHOW_SELLER_OPTOUT_RE : AG_SHOW_AGENT_OPTOUT_RE, words = who === "seller" ? AG_SHOW_SELLER_OPTOUT_WORDS : AG_SHOW_AGENT_OPTOUT_WORDS;
  const parts = [agShowNorm(agShowSubjectPart(subject)), agShowNorm(agShowReplyPart(bodyPreview))];
  return parts.some(function(t) { return !!t && (agShowPhraseHit(t, re) || (who !== "seller" && AG_SHOW_AGENT_OPTOUT_START_RE.test(t)) || agShowShortOptOut(t, words)); });
}

/* ---------- time: America/Toronto, DST-correct at the exact instant (not the noon offset), quiet hours ---------- */
function agShowOffsetMin(ms) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: AG_SHOW_TZ, timeZoneName: "longOffset" }).formatToParts(new Date(ms));
    const tz = (parts.filter(function(p) { return p.type === "timeZoneName"; })[0] || {}).value || "";
    const m = /GMT([+-])(\d{2}):(\d{2})/.exec(tz);
    if (!m) { if (tz === "GMT") return 0; agShowOffsetWarn(tz); return -300; }
    return (m[1] === "-" ? -1 : 1) * (parseInt(m[2], 10) * 60 + parseInt(m[3], 10));
  } catch (e) { agShowOffsetWarn(String(e && e.message || e)); return -300; }
}
/* nit 7: the -300 fallback is wrong for every EDT time, so it is logged (once per isolate) instead of silent */
let agShowOffsetWarned = false;
function agShowOffsetWarn(why) { if (agShowOffsetWarned) return; agShowOffsetWarned = true; console.warn("showings: Intl longOffset unavailable (" + why + "); using -05:00 for America/Toronto"); }
/* "YYYY-MM-DD", "HH:MM" in Toronto -> UTC ms. Two passes settle the offset on either side of a DST change. */
function agShowLocalToUtc(date, hhmm) {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || "")), t = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ""));
  if (!d || !t) return null;
  const guess = Date.UTC(+d[1], +d[2] - 1, +d[3], +t[1], +t[2]);
  let ms = guess - agShowOffsetMin(guess) * 60000;
  const off2 = agShowOffsetMin(ms);
  ms = guess - off2 * 60000;
  return ms;
}
function agShowLocalOf(ms) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: AG_SHOW_TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false, weekday: "long" });
  const p = {}; f.formatToParts(new Date(ms)).forEach(function(x) { p[x.type] = x.value; });
  const hh = p.hour === "24" ? "00" : p.hour;
  return { date: p.year + "-" + p.month + "-" + p.day, time: hh + ":" + p.minute, weekday: p.weekday, wd: AG_SHOW_WEEKDAYS.indexOf(p.weekday) + 1, minutes: parseInt(hh, 10) * 60 + parseInt(p.minute, 10) };
}
function agShowAddDays(date, n) { const d = new Date(date + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function agShowMonday(date) { const d = new Date(date + "T12:00:00Z"); const wd = (d.getUTCDay() + 6) % 7; return agShowAddDays(date, -wd); }
function agShowInQuiet(ms) { const m = agShowLocalOf(ms).minutes; return m >= AG_SHOW_CAPS.quiet_from || m < AG_SHOW_CAPS.quiet_to; }
/* A time inside 21:00-08:00 Toronto moves to the next 08:00 Toronto (computed per date, so it is right across a DST change). */
function agShowQuietRoll(ms) {
  const l = agShowLocalOf(ms);
  if (l.minutes >= AG_SHOW_CAPS.quiet_from) return agShowLocalToUtc(agShowAddDays(l.date, 1), "08:00");
  if (l.minutes < AG_SHOW_CAPS.quiet_to) return agShowLocalToUtc(l.date, "08:00");
  return ms;
}
function agShowTime12(ms) { const l = agShowLocalOf(ms); const h = Math.floor(l.minutes / 60), mm = l.time.slice(3); return ((h % 12) || 12) + ":" + mm + (h < 12 ? " am" : " pm"); }
function agShowDayText(ms) { const l = agShowLocalOf(ms); return l.weekday + " " + parseInt(l.date.slice(8), 10) + " " + AG_SHOW_MONTHS[parseInt(l.date.slice(5, 7), 10) - 1]; }
function agShowDayShort(ms) { const l = agShowLocalOf(ms); return l.weekday.slice(0, 3) + " " + parseInt(l.date.slice(8), 10) + " " + AG_SHOW_MONTHS[parseInt(l.date.slice(5, 7), 10) - 1].slice(0, 3); }
/* {showing_time_local} (content §1a): "2:00 pm today", "6:30 pm yesterday", else "2:00 pm on Thursday 26 November"; never a bare timestamp. */
function agShowWhenText(startMs, nowMs) {
  const a = agShowLocalOf(startMs).date, b = agShowLocalOf(nowMs).date;
  if (a === b) return agShowTime12(startMs) + " today";
  if (agShowAddDays(a, 1) === b) return agShowTime12(startMs) + " yesterday";
  return agShowTime12(startMs) + " on " + agShowDayText(startMs);
}
function agShowWeekLabel(from, to) {
  const m1 = AG_SHOW_MONTHS[parseInt(from.slice(5, 7), 10) - 1], m2 = AG_SHOW_MONTHS[parseInt(to.slice(5, 7), 10) - 1];
  return parseInt(from.slice(8), 10) + (m1 === m2 ? "" : " " + m1) + "–" + parseInt(to.slice(8), 10) + " " + m2;
}
/* F1 due time: end (or start + 30 min) + 2 h, rolled out of quiet hours.
   Late-import rule (Narges's spec §6 + §8 "late historical import", Rome 2026-11-29): when the email is processed after that time, the note is drafted at
   once (inside waking hours) only while end + 2 h is at most 24 h in the past; older than that, no note at all (a Today line instead). Was: 48 h after the end. */
function agShowFeedbackDue(startMs, endMs, nowMs) {
  const end = endMs || (startMs + AG_SHOW_CAPS.default_len_min * 60000);
  const due = end + AG_SHOW_CAPS.delay_min * 60000;
  if (nowMs - due > AG_SHOW_CAPS.late_skip_h * 3600000) return { state: "skipped", reason: "late", due: null };
  if (nowMs >= due) return { state: "due", late: true, due: agShowQuietRoll(nowMs) };
  return { state: "due", late: false, due: agShowQuietRoll(due) };
}

/* ---------- schema (D1 only, additive, never KV) ---------- */
let agShowReady = false;
async function agShowEnsureTables(env) {
  if (agShowReady) return;
  if (typeof agEnsureTables === "function") await agEnsureTables(env);
  const stmts = [
    "CREATE TABLE IF NOT EXISTS ag_seller_listings (id INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id INTEGER NOT NULL, user_id INTEGER NOT NULL, deal_id INTEGER, client_id INTEGER, address TEXT NOT NULL, address_key TEXT NOT NULL, city TEXT, mls TEXT, listing_url TEXT, list_price INTEGER, listed_at TEXT, area_key TEXT, lat REAL, lng REAL, type_class TEXT, beds INTEGER, status TEXT NOT NULL DEFAULT 'active', feedback_mode TEXT NOT NULL DEFAULT 'draft', report_mode TEXT NOT NULL DEFAULT 'draft', report_weekday INTEGER NOT NULL DEFAULT 1, report_time TEXT NOT NULL DEFAULT '07:00', report_to TEXT, unsub_token TEXT, consent_note TEXT, paused_until TEXT, last_report_week TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE (user_id, address_key))",
    "CREATE INDEX IF NOT EXISTS ag_seller_listings_user ON ag_seller_listings (user_id, status)",
    "CREATE TABLE IF NOT EXISTS ag_showings (id INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id INTEGER, user_id INTEGER NOT NULL, listing_id INTEGER, address TEXT, address_key TEXT, mls TEXT, start_at TEXT NOT NULL, end_at TEXT, start_local TEXT, status TEXT NOT NULL DEFAULT 'confirmed', role TEXT NOT NULL DEFAULT 'listing_agent', source TEXT NOT NULL DEFAULT 'manual', appointment_ref TEXT, agent_name TEXT, agent_brokerage TEXT, agent_email TEXT, agent_phone TEXT, feedback_text TEXT, feedback_json TEXT, feedback_source TEXT, feedback_at TEXT, interest TEXT, replied_at TEXT, feedback_due_at TEXT, feedback_state TEXT NOT NULL DEFAULT 'none', feedback_claim_at TEXT, feedback_tries INTEGER NOT NULL DEFAULT 0, feedback_approval_id INTEGER, feedback_sent_at TEXT, reminder_due_at TEXT, reminder_state TEXT NOT NULL DEFAULT 'none', reminder_claim_at TEXT, reminder_approval_id INTEGER, in_report INTEGER NOT NULL DEFAULT 1, parse_note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
    "CREATE INDEX IF NOT EXISTS ag_showings_due ON ag_showings (feedback_state, feedback_due_at)",
    "CREATE INDEX IF NOT EXISTS ag_showings_reminder ON ag_showings (reminder_state, reminder_due_at)",
    "CREATE INDEX IF NOT EXISTS ag_showings_listing ON ag_showings (user_id, listing_id, start_at)",
    "CREATE INDEX IF NOT EXISTS ag_showings_addr ON ag_showings (user_id, address_key, start_at)",
    "CREATE UNIQUE INDEX IF NOT EXISTS ag_showings_ref ON ag_showings (user_id, appointment_ref) WHERE appointment_ref IS NOT NULL",
    "CREATE TABLE IF NOT EXISTS ag_showing_mail (mail_id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, showing_id INTEGER, event_type TEXT, status TEXT NOT NULL DEFAULT 'new', tries INTEGER NOT NULL DEFAULT 0, parsed_json TEXT, verified INTEGER NOT NULL DEFAULT 0, note TEXT, received_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
    "CREATE INDEX IF NOT EXISTS ag_showing_mail_user ON ag_showing_mail (user_id, status, created_at)",
    "CREATE TABLE IF NOT EXISTS ag_showing_agents (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, email TEXT NOT NULL, name TEXT, brokerage TEXT, phone TEXT, showings INTEGER NOT NULL DEFAULT 0, opted_out_at TEXT, last_seen_at TEXT, created_at TEXT NOT NULL, UNIQUE (user_id, email))",
    "CREATE TABLE IF NOT EXISTS ag_seller_reports (id INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id INTEGER, user_id INTEGER NOT NULL, listing_id INTEGER NOT NULL, week_key TEXT NOT NULL, covered_from TEXT, covered_to TEXT, status TEXT NOT NULL DEFAULT 'claimed', source TEXT NOT NULL DEFAULT 'weekly', claim_at TEXT, tries INTEGER NOT NULL DEFAULT 0, error TEXT, warnings_json TEXT, facts_json TEXT, document_id INTEGER, approval_id INTEGER, send_after TEXT, sent_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE (listing_id, week_key))",
    "CREATE INDEX IF NOT EXISTS ag_seller_reports_user ON ag_seller_reports (user_id, status, week_key)",
    "CREATE TABLE IF NOT EXISTS ag_showing_tenants (tenant_id INTEGER PRIMARY KEY, shadow INTEGER NOT NULL DEFAULT 1, senders_json TEXT, updated_at TEXT NOT NULL)",
    /* 2026-11-29 feedback autopilot: one row per automatic send attempt; send_key = kind:showing:revision (start time), so a showing revision is sent once at most */
    "CREATE TABLE IF NOT EXISTS ag_showing_sends (send_key TEXT PRIMARY KEY, user_id INTEGER NOT NULL, showing_id INTEGER, kind TEXT NOT NULL, approval_id INTEGER, status TEXT NOT NULL DEFAULT 'reserved', note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
    "CREATE INDEX IF NOT EXISTS ag_showing_sends_user ON ag_showing_sends (user_id, created_at)"
  ];
  for (let i = 0; i < stmts.length; i++) await env.DB.prepare(stmts[i]).run();
  /* ag_approvals (owned by the core): additive columns so a draft can carry its PDF and point back at the showing or report that made it, plus the autopilot hold.
     QA 2026-11-24 fixes add columns to the module's own tables the same way (a table made by an earlier build gains them; nothing is ever dropped). */
  const addCols = { ag_approvals: [["attach_json", "TEXT"], ["ref_kind", "TEXT"], ["ref_id", "INTEGER"], ["send_after", "TEXT"]], ag_seller_listings: [["opted_out_at", "TEXT"], ["opt_out_by", "TEXT"], ["feed_status", "TEXT"], ["feed_price", "INTEGER"], ["feed_checked_at", "TEXT"], ["ended_at", "TEXT"], ["data_purged_at", "TEXT"]], ag_showings: [["reply_conv_id", "TEXT"], ["agent_email_src", "TEXT"], ["sender_auth", "TEXT"]], ag_showing_tenants: [["feedback_auto_validated", "INTEGER"], ["feedback_auto_by", "TEXT"], ["feedback_auto_at", "TEXT"], ["feedback_auto_mail_id", "TEXT"]], ag_showing_mail: [["subject", "TEXT"], ["retry_after", "TEXT"], ["auth", "TEXT"]], ag_seller_reports: [["pushed_at", "TEXT"]] };
  for (const t of Object.keys(addCols)) {
    const have = (((await env.DB.prepare("PRAGMA table_info(" + t + ")").all()).results) || []).map(function(c) { return c.name; });
    for (const col of addCols[t]) if (have.indexOf(col[0]) < 0) await env.DB.prepare("ALTER TABLE " + t + " ADD COLUMN " + col[0] + " " + col[1]).run();
  }
  /* S3 + nit 12: the public unsubscribe route looks a token up by index, and a token can belong to one listing only */
  await env.DB.prepare("CREATE UNIQUE INDEX IF NOT EXISTS ag_seller_listings_unsub ON ag_seller_listings (unsub_token) WHERE unsub_token IS NOT NULL").run();
  agShowReady = true;
}

/* ---------- per-tenant flags: shadow mode (default ON: parse and log, draft nothing from parsed mail), extra senders ---------- */
async function agShowTenantFlags(env, tenantId) {
  const r = await env.DB.prepare("SELECT * FROM ag_showing_tenants WHERE tenant_id = ?").bind(tenantId || 0).first();
  return { shadow: !r || r.shadow !== 0, senders: r ? agShowJson(r.senders_json, []) : [], feedback_auto_validated: !!(r && r.feedback_auto_validated === 1), feedback_auto_by: r ? r.feedback_auto_by || null : null, feedback_auto_at: r ? r.feedback_auto_at || null : null, feedback_auto_mail_id: r ? r.feedback_auto_mail_id || null : null };
}
async function agShowSetShadow(env, tenantId, on) {
  await env.DB.prepare("INSERT INTO ag_showing_tenants (tenant_id, shadow, updated_at) VALUES (?,?,?) ON CONFLICT(tenant_id) DO UPDATE SET shadow = excluded.shadow, updated_at = excluded.updated_at").bind(tenantId || 0, on ? 1 : 0, agNow()).run();
  return { ok: true, shadow: !!on };
}

/* ---------- gate (code, free) ---------- */
function agShowSender(m) { return String(m && m.from && m.from.emailAddress && m.from.emailAddress.address || "").trim().toLowerCase(); }
function agShowIsCandidate(m, extraSenders) {
  const addr = agShowSender(m);
  if (!addr || addr.indexOf("@") < 0) return false;
  const domain = addr.split("@").pop();
  const senderOk = AG_SHOW_SENDERS.indexOf(addr) >= 0 || AG_SHOW_SENDER_DOMAINS.some(function(d) { return domain === d || domain.slice(-(d.length + 1)) === "." + d; }) || (Array.isArray(extraSenders) && extraSenders.map(function(s) { return String(s).toLowerCase(); }).indexOf(addr) >= 0);
  if (!senderOk) return false;
  if (!AG_SHOW_SUBJECTS_GATE || !AG_SHOW_SUBJECTS.length) return true;
  const subj = String(m.subject || "");
  return AG_SHOW_SUBJECTS.some(function(p) { try { return new RegExp(p, "i").test(subj); } catch (e) { return false; } });
}
/* the event a known real subject announces ("FEEDBACK RECEIVED | ..." -> feedback_received), else null */
function agShowSubjectEvent(subject) {
  const s = agShowSubjectPart(subject);
  for (let i = 0; i < AG_SHOW_SUBJECTS.length; i++) { let hit = false; try { hit = new RegExp(AG_SHOW_SUBJECTS[i], "i").test(s); } catch (e) { hit = false; } if (hit) return AG_SHOW_SUBJECT_EVENT[AG_SHOW_SUBJECTS[i]] || null; }
  return null;
}

function agShowSubjectRole(subject) {
  const s = agShowSubjectPart(subject);
  for (const p of Object.keys(AG_SHOW_SUBJECT_ROLE)) { let hit = false; try { hit = new RegExp(p, "i").test(s); } catch (e) { hit = false; } if (hit) return AG_SHOW_SUBJECT_ROLE[p]; }
  return null;
}

/* ---------- body: HTML -> text + link lists (kept in memory only; never stored) ---------- */
function agShowEntities(s) {
  return String(s || "").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, "\"").replace(/&#39;|&apos;/gi, "'").replace(/&middot;/gi, "·").replace(/&#(\d+);/g, function(m, n) { return String.fromCharCode(parseInt(n, 10)); }).replace(/&#x([0-9a-f]+);/gi, function(m, n) { return String.fromCharCode(parseInt(n, 16)); });
}
function agShowParseHtml(html) {
  const src = String(html || "");
  const links = { mailto: [], tel: [], web: [] };
  const re = /href\s*=\s*["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(src))) {
    const h = agShowEntities(m[1]).trim();
    if (/^mailto:/i.test(h)) { let a = h.slice(7).split("?")[0]; try { a = decodeURIComponent(a); } catch (e) { /* nit 10: a malformed mailto keeps its raw text, the email is still read */ } links.mailto.push(a.trim().toLowerCase()); }
    else if (/^tel:/i.test(h)) links.tel.push(agShowDigits(h).slice(-10));
    else if (/^https?:/i.test(h)) links.web.push(h);
  }
  /* real samples 2026-11-29: ShowingTime strikes out the old time (<strike>); that is its only "old time" label, so the marker keeps it in the text */
  const text = agShowEntities(src.replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ").replace(/<(strike|s|del)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi, function(m0, tg, inner) { return " " + AG_SHOW_STRUCK + " " + inner + " "; }).replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|tr|li|h[1-6]|table)>/gi, "\n").replace(/<\/td>/gi, " ").replace(/<[^>]+>/g, " "))
    .split("\n").map(function(l) { return l.replace(/[ \t\r\f\v]+/g, " ").trim(); }).filter(Boolean).join("\n");
  return { text: text.slice(0, 8000), links: links };
}
async function agShowFetchBody(env, tenant, user, mailId) {
  const full = await agGraph(env, tenant, user, "/me/messages/" + encodeURIComponent(mailId) + "?$select=body,subject,from,receivedDateTime,internetMessageHeaders");
  const b = agShowParseHtml(full && full.body && full.body.content || "");
  return { text: b.text, links: b.links, subject: full && full.subject || "", received: full && full.receivedDateTime || null, headers: Array.isArray(full && full.internetMessageHeaders) ? full.internetMessageHeaders : [] };
}
/* nit 9: the gate is the sender address, which can be spoofed. When the receiving server stamped Authentication-Results, DMARC must have passed
   (M365 writes "dmarc=pass" or, for a domain without a policy, "dmarc=bestguesspass"); otherwise the email goes to review and nothing is drafted.
   No header at all (a relay, a test) is not a failure. */
/* QA A3 (2026-11-29): { state: "pass" | "unknown" | "fail", why }. Only the TOPMOST Authentication-Results header is read (Graph lists the headers
   top-down; the receiving Microsoft server prepends its own, so one a sender wrote can only sit below it); ARC-Authentication-Results never counts.
   pass = dkim=pass signed by an AG_SHOW_DKIM_DOMAINS domain (header.d=, or header.i=@domain as Google writes it) AND header.from a ShowingTime domain
   AND DMARC not failed. fail = DMARC failed, or no DKIM pass while SPF or DKIM failed outright: the email goes to review (no draft, as before).
   unknown = no header, or a header that settles neither: the email is still read and a draft may be made for a tap, but it can never auto-send. */
function agShowAuth(headers) {
  const ar = (headers || []).filter(function(h) { return /^authentication-results$/i.test(String(h && h.name || "").trim()); });
  if (!ar.length) return { state: "unknown", why: "no Authentication-Results header" };
  const top = String(ar[0].value || "").toLowerCase().replace(/\([^()]*\)/g, " ");
  const segs = top.split(";").map(function(x) { return x.trim(); }).filter(Boolean);
  const res = { dkim: [], spf: [], dmarc: [] }; let from = null;
  segs.forEach(function(g) {
    const m = /^(dkim|spf|dmarc)\s*=\s*([a-z]+)/.exec(g); const hf = /\bheader\.from\s*=\s*([a-z0-9.-]+)/.exec(g);
    if (hf && !from) from = hf[1].replace(/\.$/, "");
    if (!m) return;
    const d = /\bheader\.d\s*=\s*([a-z0-9.-]+)/.exec(g), i = /\bheader\.i\s*=\s*[^@\s]*@([a-z0-9.-]+)/.exec(g);
    res[m[1]].push({ r: m[2], d: d ? d[1].replace(/\.$/, "") : i ? i[1].replace(/\.$/, "") : null });
  });
  const dkimOk = res.dkim.some(function(x) { return x.r === "pass" && x.d && AG_SHOW_DKIM_DOMAINS.indexOf(x.d) >= 0; });
  const dmarcFail = res.dmarc.some(function(x) { return x.r === "fail"; }), fromSt = !!from && AG_SHOW_SENDER_DOMAINS.indexOf(from) >= 0;
  if (dmarcFail) return { state: "fail", why: "DMARC did not pass" };
  if (!dkimOk && (res.spf.some(function(x) { return x.r === "fail"; }) || res.dkim.some(function(x) { return x.r === "fail"; }))) return { state: "fail", why: "SPF or DKIM failed and no ShowingTime signature passed" };
  if (dkimOk && fromSt) return { state: "pass", why: null };
  return { state: "unknown", why: !dkimOk ? "no DKIM pass signed by ShowingTime in the receiving server's header" : "From domain is not ShowingTime's (" + (from || "not stated") + ")" };
}
function agShowDmarcOk(headers) { return agShowAuth(headers).state !== "fail"; }

/* ---------- model calls: budget check first, per-run cap, priced usage logged (agTodayUsd sees it) ---------- */
async function agShowUsage(env, userId, job, model, res) {
  const u = Object.assign({ job: job, model: model }, (res && res.usage) || {});
  u.cost_usd = typeof agCostUsd === "function" ? agCostUsd(model, res && res.usage) : null;
  await agLog(env, userId, "job_usage", JSON.stringify(u));
}
async function agShowBudgetOk(env, user, run, job) { return !(await agShowBudgetCheck(env, user, run, job)); }
/* null when the call may go ahead, else the reason (no_model, run_cap, job_day_cap, day_usd); the refusal is logged */
async function agShowBudgetCheck(env, user, run, job) {
  const cap = job === "showing_parse" ? AG_SHOW_CAPS.parse_day : job === "seller_report" ? AG_SHOW_CAPS.report_day : job === "showing_reply" ? AG_SHOW_CAPS.reply_day : AG_SHOW_CAPS.note_day;
  const est = job === "showing_parse" ? AG_SHOW_CAPS.est_parse : job === "seller_report" ? AG_SHOW_CAPS.est_report : job === "showing_reply" ? AG_SHOW_CAPS.est_reply : AG_SHOW_CAPS.est_note;
  let reason = null;
  if (!env.ANTHROPIC_API_KEY) reason = "no_model";
  else if (run && run.calls >= (run.cap || AG_SHOW_CAPS.run_calls)) reason = "run_cap";
  else {
    const since = agNow().slice(0, 10) + "T00:00:00.000Z";
    const n = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_events WHERE user_id = ? AND type = 'job_usage' AND created_at >= ? AND json_extract(detail, '$.job') = ?").bind(user.id, since, job).first();
    if (n && n.c >= cap) reason = "job_day_cap";
    else {
      const dayCap = typeof AG_CAPS === "object" && AG_CAPS && AG_CAPS.day_usd ? AG_CAPS.day_usd : AG_SHOW_CAPS.day_usd_fallback;
      const usd = typeof agTodayUsd === "function" ? await agTodayUsd(env, user.id) : 0;
      if (usd + est > dayCap) reason = "day_usd";
    }
  }
  if (reason) { if (run) run.refused = (run.refused || 0) + 1; await agLog(env, user.id, "job_deferred", job + ": " + reason); return reason; }
  return null;
}
async function agShowModel(env, user, run, job, model, system, content, maxTokens) {
  const refusedFor = await agShowBudgetCheck(env, user, run, job);
  if (refusedFor) return { refused: true, reason: refusedFor };
  if (run) run.calls = (run.calls || 0) + 1;
  const opts = model === AG_SHOW_REPORT_MODEL ? { thinking: { type: "between_tools" }, effort: "medium" } : { thinking: { type: "disabled" }, effort: "low" };
  try {
    const res = await callClaudeModel(env, model, system, [{ role: "user", content: content }], maxTokens, opts);
    await agShowUsage(env, user.id, job, model, res);
    if (res.refusal || res.truncated) return { error: res.refusal ? "refusal" : "truncated" };
    const m = /\{[\s\S]*\}/.exec(res.text || "");
    if (!m) return { error: "no_json" };
    try { return { json: JSON.parse(m[0]) }; } catch (e) { return { error: "bad_json" }; }
  } catch (e) { await agLog(env, user.id, "showings_model_error", job + ": " + agClip(String(e && e.message || e), 200)); return { error: "api" }; }
}

/* ---------- extraction schema check (strict) + code verification (the real guard) ---------- */
function agShowStr(v, n) { return typeof v === "string" && v.trim() ? v.trim().slice(0, n || 200) : null; }
function agShowLocalStr(v) { return typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v.trim()) ? v.trim() : null; }
function agShowSchemaClean(j) {
  if (!j || typeof j !== "object") return null;
  const L = j.listing && typeof j.listing === "object" ? j.listing : {}, S = j.showing && typeof j.showing === "object" ? j.showing : {}, A = j.showing_agent && typeof j.showing_agent === "object" ? j.showing_agent : {}, F = j.feedback && typeof j.feedback === "object" ? j.feedback : {};
  return {
    event_type: AG_SHOW_EVENTS.indexOf(j.event_type) >= 0 ? j.event_type : "other",
    role: ["listing_agent", "showing_agent", "unknown"].indexOf(j.role) >= 0 ? j.role : "unknown",
    listing: { address: agShowStr(L.address, 200), unit: agShowStr(L.unit, 40), city: agShowStr(L.city, 80), mls: agShowStr(L.mls, 20) },
    showing: { start_local: agShowLocalStr(S.start_local), end_local: agShowLocalStr(S.end_local), previous_start_local: agShowLocalStr(S.previous_start_local) },
    showing_agent: { name: agShowStr(A.name, 120), brokerage: agShowStr(A.brokerage, 160), email: agShowStr(A.email, 200), phone: agShowStr(A.phone, 40) },
    appointment_ref: agShowStr(j.appointment_ref, 60),
    feedback: { answers: (Array.isArray(F.answers) ? F.answers : []).filter(function(a) { return a && typeof a.answer === "string"; }).slice(0, 12).map(function(a) { return { question: agShowStr(a.question, 200) || "", answer: agShowStr(a.answer, 600) || "" }; }), free_text: agShowStr(F.free_text, 1200), interest: ["high", "medium", "low", "none"].indexOf(F.interest) >= 0 ? F.interest : null },
    language: ["en", "fr", "other"].indexOf(j.language) >= 0 ? j.language : "en"
  };
}
function agShowInText(hay, needle) { const n = agShowNorm(needle); return !!n && agShowNorm(hay).indexOf(n) >= 0; }
function agShowReEsc(s) { return String(s).replace(/[.*+?^$(){}|[\]\\/]/g, "\\$&"); }
/* printed as a whole token: "41 Fixture Lane" is not found inside "141 Fixture Lane", "2001" not inside "667662001" (QA A9, S7) */
function agShowWordAt(hay, needle) {
  const n = agShowNorm(needle); if (!n) return -1;
  const m = new RegExp("(^|[^a-z0-9])" + agShowReEsc(n) + "(?![a-z0-9])").exec(agShowNorm(hay));
  return m ? m.index + m[1].length : -1;
}
/* S9: the lines of the email that belong to the sellers or occupants ("Listing Contacts", "Owner: ...", "Seller", "Occupant", "Tenant"). A value printed
   only there is never taken as the showing agent's name, phone or email, so a seller's contact can never reach a note or the agent table. */
const AG_SHOW_SELLER_LABEL_RE = /^(listing contacts?|owners?|sellers?|occupants?|tenants?|homeowners?|vendors?)\b/i;
const AG_SHOW_OTHER_LABEL_RE = /^(buyer'?s agent|showing agent|agent details|listing agent|your information|appointment|feedback|showing details|more details|notification|questions\?)/i;
function agShowSplitText(text) {
  const agent = [], seller = []; let inSeller = false;
  String(text || "").split("\n").forEach(function(l) {
    const s = l.trim(), label = AG_SHOW_SELLER_LABEL_RE.test(s);
    if (label) inSeller = true; else if (AG_SHOW_OTHER_LABEL_RE.test(s)) inSeller = false;
    (inSeller || label ? seller : agent).push(s);
  });
  return { agent: agent.join("\n"), seller: seller.join("\n") };
}
/* S9 (QA re-verification): the showing agent's name, brokerage, email and phone are read ONLY from the agent's own section: from a "Buyer's Agent" /
   "Showing Agent" heading (French too; "Listing Agent" when the mailbox owner is the one who booked) to the next heading of any kind. A value printed
   only under "Showing Instructions", "Contacts", "Seller/Owner" or anywhere else is never the agent's, and neither is one that matches the listing's seller. */
const AG_SHOW_AGENT_HEAD_RE = /^(buyer'?s? agent|buying agent|showing agent|agent details|agent information|courtier (de l'acheteur|acheteur|qui fait (la )?visite)|agent (de l'acheteur|acheteur|qui fait (la )?visite)|représentant de l'acheteur)( details| information| info| contact)?\s*:?/i;
const AG_SHOW_LISTAGENT_HEAD_RE = /^(listing agent|courtier inscripteur|agent inscripteur)( details| information| info| contact)?\s*:?/i;
const AG_SHOW_ANY_HEAD_RE = /^(appointment|showing (details|instructions|information|notes)|instructions|access|lockbox|your information|listing contacts?|contacts?( information)?|owners?|sellers?|occupants?|tenants?|homeowners?|vendors?|listing agent|buyer'?s? agent|buying agent|showing agent|agent details|feedback|notes?|remarks|comments|more details|notification|questions\?|détails du rendez-vous|instructions de visite|vos (informations|coordonnées)|coordonnées|propriétaires?|vendeurs?|locataires?|commentaires|rétroaction|courtier inscripteur|agent inscripteur|for questions regarding|this email was sent|need help|download the showingtime|(?:la|ba|sa|brk)\s+(?:bsq|fb|ntp)\s)\b/i; /* real samples 2026-11-25: the footer lines and the LA FB REC code line end the agent's section */
function agShowAgentSpan(text, role) {
  const head = role === "showing_agent" ? AG_SHOW_LISTAGENT_HEAD_RE : AG_SHOW_AGENT_HEAD_RE, out = []; let on = false;
  String(text || "").split("\n").forEach(function(l) {
    const s = l.trim(), h = head.exec(s);
    if (h) { on = true; if (s.slice(h[0].length).trim()) out.push(s.slice(h[0].length).trim()); return; }
    if (on && AG_SHOW_ANY_HEAD_RE.test(s)) on = false;
    if (on) out.push(s);
  });
  return out.join("\n");
}
/* the listing's sellers as the agent knows them (clients on the agent's listings and sell deals, report recipients): never taken as the showing agent */
async function agShowSellerContacts(env, userId) {
  const out = { names: [], emails: [], phones: [] };
  const add = function(name, email, phone) { if (name && agShowNorm(name).split(" ").length >= 2) out.names.push(agShowNorm(name)); if (email) out.emails.push(String(email).trim().toLowerCase()); const p = agShowDigits(phone).slice(-10); if (p.length === 10) out.phones.push(p); };
  const ls = ((await env.DB.prepare("SELECT l.report_to, c.name, c.email, c.phone FROM ag_seller_listings l LEFT JOIN ag_clients c ON c.id = l.client_id AND c.user_id = l.user_id WHERE l.user_id = ? AND l.status <> 'ignored'").bind(userId).all()).results) || [];
  ls.forEach(function(r) { add(r.name, r.email, r.phone); agShowJson(r.report_to, []).forEach(function(e) { add(null, e, null); }); });
  try { const ds = ((await env.DB.prepare("SELECT c.name, c.email, c.phone FROM ag_deals d JOIN ag_clients c ON c.id = d.client_id AND c.user_id = d.user_id WHERE d.user_id = ? AND d.kind = 'sell'").bind(userId).all()).results) || []; ds.forEach(function(r) { add(r.name, r.email, r.phone); }); } catch (e) { /* ag_deals is owned by the forms chat: read only, may be absent */ }
  return out;
}
function agShowIsSellerName(name, sellers) {
  const n = agShowNorm(name); if (!n || !sellers || !sellers.names) return false;
  return sellers.names.some(function(s) { return s === n || (" " + s + " ").indexOf(" " + n + " ") >= 0 || (" " + n + " ").indexOf(" " + s + " ") >= 0; });
}
/* S9: separate phone-number tokens (never every digit of the email joined, which let a number spanning two printed ones through) */
function agShowPhoneTokens(text) {
  const out = [], re = /(^|[^\d])(\+?1[\s.-]?)?\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})(?!\d)/g; let m;
  while ((m = re.exec(String(text || "")))) out.push(m[3] + m[4] + m[5]);
  return out;
}
/* every email address printed in the body (mailto hrefs + addresses in the text) */
function agShowPrintedEmails(body) {
  const out = {};
  (body.links.mailto || []).forEach(function(e) { if (e) out[e] = true; });
  const re = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g; let m;
  while ((m = re.exec(body.text))) out[m[0].toLowerCase()] = true;
  return Object.keys(out);
}
/* S8: clock times (12 h or 24 h) and dates (month name + day, day + month name, ISO, m/d/yyyy) found in the normalised text, with their positions */
function agShowClockTokens(t) {
  const out = [], re = /(^|[^0-9:])(\d{1,2}):(\d{2})(\s*(a\.?m\.?|p\.?m\.?)(?![a-z]))?/g; let m;
  while ((m = re.exec(t))) {
    let h = parseInt(m[2], 10); const mi = parseInt(m[3], 10), ap = m[5] ? m[5].charAt(0) : null;
    if (h > 23 || mi > 59 || (ap && (h < 1 || h > 12))) continue;
    if (ap === "p" && h < 12) h += 12;
    if (ap === "a" && h === 12) h = 0;
    out.push({ at: m.index + m[1].length, end: m.index + m[0].length, min: h * 60 + mi });
  }
  return out;
}
const AG_SHOW_MONTH_WORDS = "january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec";
function agShowMonthNo(w) { const k = String(w || "").slice(0, 3); return AG_SHOW_MONTHS.map(function(x) { return x.slice(0, 3).toLowerCase(); }).indexOf(k) + 1; }
function agShowDateTokens(t) {
  const out = [];
  const re = new RegExp("\\b(" + AG_SHOW_MONTH_WORDS + ")\\.?\\s+(\\d{1,2})(?![\\d:])(?:(?:st|nd|rd|th)?,?[ \\t]+(\\d{4})(?![\\d:]))?|\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(" + AG_SHOW_MONTH_WORDS + ")\\b\\.?(?:,?[ \\t]+(\\d{4})(?![\\d:]))?|\\b(\\d{4})-(\\d{2})-(\\d{2})\\b|\\b(\\d{1,2})\\/(\\d{1,2})\\/(\\d{4})\\b", "g");
  let m;
  while ((m = re.exec(t))) {
    const dt = m[1] ? { mo: agShowMonthNo(m[1]), d: +m[2], y: m[3] ? +m[3] : null } : m[5] ? { mo: agShowMonthNo(m[5]), d: +m[4], y: m[6] ? +m[6] : null } : m[7] ? { mo: +m[8], d: +m[9], y: +m[7] } : { mo: +m[10], d: +m[11], y: +m[12] };
    dt.at = m.index; dt.end = m.index + m[0].length; out.push(dt);
  }
  return out;
}
/* S8: a local "YYYY-MM-DDTHH:MM" is kept only when that clock time is printed AS THE TIME OF THAT DATE: the first clock time within 80 characters after
   the date (and the end of a range that starts there, "2:00 PM - 2:30 PM"), or a time just before the date on the same line ("2:00 PM on Thursday,
   November 26"). The hour is anchored, so "2:00 pm" is not found inside "12:00 pm"; a year printed with the date must match; and the year must be
   within one of the email's received date. */
/* S8 (QA re-verification): every clock time attached to the date carries a label read from its own words, else its line, else its date's line:
   "conf" (Confirmed, Scheduled, New time, Rescheduled to; Confirmé, Prévu, Nouvelle heure), "req" (Requested, Proposed; Demandé), "old" (Previously,
   Original, Was scheduled; Auparavant, Précédemment, Ancienne heure) or none. The showing's start is the Confirmed/Scheduled time when one is labelled,
   else the unlabelled time ("Requested" counts only on a request email); a reschedule's start is its new time and its previous start the old one. When
   two different times remain and no label settles it, the start is not taken: the email goes to review instead of a guess. */
const AG_SHOW_TL_OLD_RE = /(^|[^a-zà-ÿ])((was|previously|originally|initially|formerly) (scheduled|booked|set|confirmed|planned)( for)?|previous(ly)?|original(ly)?|old (time|date)|formerly|instead of|auparavant|précédemment|precedemment|ancienne? (heure|date)|initialement|heure initiale|date initiale)(?![a-zà-ÿ])/;
const AG_SHOW_TL_REQ_RE = /(^|[^a-zà-ÿ])(requested|request(ed)? (time|for)|proposed|demandée?s?|demande pour|proposée?s?)(?![a-zà-ÿ])/;
const AG_SHOW_TL_CONF_RE = /(^|[^a-zà-ÿ])(confirmed|scheduled|new (time|date)|rescheduled (to|for)|moved to|changed to|confirmée?s?|prévue?s?|nouvelle (heure|date)|reportée? (à|au))(?![a-zà-ÿ])/;
/* QA final pass S8: "was / previously / originally scheduled for" is the OLD time; its "scheduled" never counts as a confirmed label (the OLD phrases are
   removed before the confirmed test). A segment or line carrying both a real new-time label and an old one is unlabelled, and per-token words decide. */
function agShowTimeLabel(s) {
  const x = String(s || ""), old = AG_SHOW_TL_OLD_RE.test(x), rest = x.replace(new RegExp(AG_SHOW_TL_OLD_RE.source, "g"), " "), conf = AG_SHOW_TL_CONF_RE.test(rest), req = AG_SHOW_TL_REQ_RE.test(rest);
  if (old && !conf) return "old";
  if (conf && req && !old) { const last = function(re) { const g = new RegExp(re.source, "g"); let m, at = -1; while ((m = g.exec(rest))) { at = m.index; if (!m[0].length) g.lastIndex++; } return at; }; return last(AG_SHOW_TL_REQ_RE) > last(AG_SHOW_TL_CONF_RE) ? "req" : "conf"; } /* "(Confirmed Homes Realty) requested 11:00": the label nearest the time wins */
  if (conf && !old) return "conf";
  if (req && !conf && !old) return "req";
  return null;
}
/* the labelled clock times printed for one day: { conf, neutral, req, old, ends } as minute lists, found = the date is printed at all */
function agShowTimeSlots(text, y, mo, d) {
  const t = String(text == null ? "" : text).toLowerCase().replace(/[‘’]/g, "'").replace(/[–—]/g, "-").replace(/[ \t\r\f\v]+/g, " "), clocks = agShowClockTokens(t), dates = agShowDateTokens(t), res = { conf: [], neutral: [], req: [], old: [], struck: [], ends: [], found: false }; /* lines kept: labels are read per line */
  const toks = clocks.concat(dates).sort(function(a, b) { return a.at - b.at; });
  const lineOf = function(pos) { const a = t.lastIndexOf("\n", pos - 1) + 1, b = t.indexOf("\n", pos); return { start: a, end: b < 0 ? t.length : b }; };
  const tokLabel = function(tok) {
    const ln = lineOf(tok.at); let from = ln.start;
    toks.forEach(function(o) { if (o.end <= tok.at && o.end > from && o.at >= ln.start) from = o.end; });
    return agShowTimeLabel(t.slice(from, tok.at)) || agShowTimeLabel(t.slice(ln.start, ln.end));
  };
  clocks.forEach(function(c, i) { c.isEnd = i > 0 && clocks[i - 1].end <= c.at && /^\s*(-|–|to|à|au)\s*$/.test(t.slice(clocks[i - 1].end, c.at)); });
  dates.forEach(function(dt) {
    if (dt.mo !== mo || dt.d !== d || (dt.y && dt.y !== y)) return;
    res.found = true;
    const dLab = tokLabel(dt), dLine = lineOf(dt.at), next = dates.filter(function(x) { return x.at > dt.at; })[0], limit = Math.min(next ? next.at : t.length, dt.end + 120);
    clocks.forEach(function(c) {
      const after = c.at >= dt.end && c.at < limit, before = c.end <= dt.at && c.at >= dLine.start && dt.at - c.end <= 40;
      if (!after && !before) return;
      const lab = tokLabel(c) || (c.at >= dLine.start && c.at <= dLine.end ? null : dLab);
      if (c.isEnd) { if (lab !== "old" && lab !== "req") res.ends.push(c.min); return; }
      { const cl = lineOf(c.at); if (t.slice(cl.start, c.at).indexOf(AG_SHOW_STRUCK) >= 0) res.struck.push(c.min); } /* struck out on its own line: ShowingTime's old time */
      res[lab || "neutral"].push(c.min);
    });
  });
  return res;
}
function agShowUniq(a) { return a.filter(function(x, i) { return a.indexOf(x) === i; }); }
/* kind: "start" | "end" | "previous"; ev: the event type. { ok, ambiguous } */
function agShowTimeCheck(text, local, received, kind, ev) {
  if (!local) return { ok: false };
  const y = parseInt(local.slice(0, 4), 10), mo = parseInt(local.slice(5, 7), 10), d = parseInt(local.slice(8, 10), 10), want = parseInt(local.slice(11, 13), 10) * 60 + parseInt(local.slice(14, 16), 10);
  const ry = received ? parseInt(String(received).slice(0, 4), 10) : 0;
  if (ry && Math.abs(y - ry) > 1) return { ok: false };
  const s = agShowTimeSlots(text, y, mo, d);
  if (!s.found) return { ok: false };
  if (kind === "previous") { const c = s.old.length ? s.old : s.conf.length ? s.neutral : []; return { ok: c.indexOf(want) >= 0 }; }
  if (kind === "end") return { ok: s.ends.concat(s.conf, s.neutral).indexOf(want) >= 0 };
  /* QA final pass S8: a reschedule's start must be the time under an unambiguous new-time label; without one the email goes to review */
  if (ev === "rescheduled") {
    const nc = agShowUniq(s.conf);
    if (nc.length === 1) return { ok: nc[0] === want };
    /* real sample R04 (2026-11-29): ShowingTime prints the new time unlabelled and strikes out the old one. Only then (no new-time label at all, a struck-out
       time somewhere in the email, exactly one unstruck time for that date) is the unstruck one the new start; anything else still goes to review. */
    const nn = agShowUniq(s.neutral.filter(function(x) { return s.struck.indexOf(x) < 0; }));
    if (!nc.length && String(text || "").indexOf(AG_SHOW_STRUCK) >= 0 && nn.length === 1) return { ok: nn[0] === want };
    return { ok: false, ambiguous: true };
  }
  /* real sample R05: a declined slot's start is the ORIGINAL time, the one ShowingTime struck out; a time proposed in the note is never it */
  if (ev === "declined") { const st = agShowUniq(s.struck); return st.length === 1 ? { ok: st[0] === want } : { ok: false, ambiguous: st.length > 1 }; }
  const settled = agShowUniq(s.conf.length ? s.conf : s.neutral.length ? s.neutral : ev === "requested" ? s.req : []);
  if (settled.length > 1) return { ok: false, ambiguous: true };
  return { ok: settled.length === 1 && settled[0] === want };
}
function agShowTimePrinted(text, local, received, kind, ev) { return agShowTimeCheck(text, local, received, kind || "start", ev).ok; }
/* S7: an appointment number is kept only when it looks like one (6+ characters with a digit), is printed as a whole token, and is not the MLS® number
   (the same value as the extracted MLS, or printed right after "MLS" / "ID#"). Matching by a short or wrong reference merged different showings. */
/* Real samples 2026-11-25: a FEEDBACK RECEIVED email prints "LA FB REC <9 digits>" (same place and shape as LA BSQ CONF); whether that number is the
   showing's appointment ID or a separate feedback ID is unproven until a confirmed sample arrives (if it is separate, matching falls back to address + start + agent). */
/* S7 (QA re-verification): the number must also be THE VALUE NEXT TO ITS OWN LABEL (ShowingTime's "LA BSQ CONF 667662001", Appointment ID, Confirmation #,
   Showing ID, and the French labels), not merely appear somewhere in the body, and must not be shaped like a postal code, a price, a phone number, an
   MLS® number or a date. Without a trustworthy number, showings are matched on address + start + agent (agShowApplyEvent). */
const AG_SHOW_REF_LABEL_RE = /(?:^|[^a-z0-9])(?:(?:(?:la|ba|sa|brk)\s+(?:bsq\s+)?|bsq\s+)(?:conf|canc|resc|fdbk|reqs?|appt)|(?:la|ba|sa|brk)\s+fb\s+(?:rec|req)|(?:la|ba|sa|brk)\s+ntp\s+(?:xld|conf|req)|appointment\s*(?:id|#|no\.?|number|ref(?:erence)?)|appt\.?\s*(?:id|#|no\.?)|confirmation\s*(?:#|no\.?|number|id|code)?|conf\.?\s*#|showing\s*(?:id|#|no\.?|number)|booking\s*(?:id|#|no\.?|number)|numéro\s+de\s+(?:confirmation|rendez-vous|la\s+visite|visite)|n[o°º]\.?\s*(?:de\s+)?(?:confirmation|rendez-vous|visite)|(?:id|identifiant)\s+(?:du\s+rendez-vous|de\s+(?:la\s+)?visite)|code\s+de\s+confirmation)\s*[:#.-]?\s*([a-z0-9][a-z0-9-]{2,30})(?![a-z0-9])/g;
function agShowRefShape(r, mls) {
  const n = agShowNorm(r), d = n.replace(/\D/g, "");
  if (n.length < 6 || !/\d/.test(n)) return "too short";
  if (/^[a-z]\d[a-z] ?\d[a-z]\d$/.test(n)) return "postal code";
  if (/^\$/.test(n) || /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(n) || /^\d+\.\d{2}$/.test(n)) return "price";
  if (/^\+?[\d\s().-]+$/.test(n) && (d.length === 10 || (d.length === 11 && d.charAt(0) === "1"))) return "phone number";
  if (/^[a-z]\d{7,8}$/.test(n) || /^\d{7,8}$/.test(n) || (mls && agShowNorm(mls) === n)) return "MLS number";
  if (/^\d{4}(-\d{2}){0,2}$/.test(n)) return "date";
  return null;
}
function agShowRefLabelled(text) {
  const out = [], t = agShowNorm(text); let m;
  const re = new RegExp(AG_SHOW_REF_LABEL_RE.source, "g");
  while ((m = re.exec(t))) { if (/\d/.test(m[1])) out.push(m[1]); if (!m[0].length) re.lastIndex++; }
  return out;
}
function agShowRefOk(ref, text, mls) {
  const r = String(ref || "").trim();
  if (agShowRefShape(r, mls)) return false;
  return agShowRefLabelled(text).indexOf(agShowNorm(r)) >= 0;
}
/* Returns the verified extraction: values not printed in the email are nulled; address or start time unverified -> needs_review.
   ctx: { ownEmails: [the mailbox owner's addresses], received: the email's received time (year check), subject: the email's subject (event check) } */
function agShowVerify(ext, body, ctx) {
  const v = JSON.parse(JSON.stringify(ext)), problems = [];
  const text = body.text, split = agShowSplitText(text), received = ctx && ctx.received || null;
  const own = (ctx && ctx.ownEmails || []).map(function(e) { return String(e || "").toLowerCase(); });
  const span = agShowAgentSpan(text, v.role), sellers = ctx && ctx.sellers || { names: [], emails: [], phones: [] }; let ambiguous = false;
  /* real samples 2026-11-25: a subject ShowingTime is known to use for one event (FEEDBACK RECEIVED) pins the event type; a model that reads it as anything else sends the email to review */
  const subjEvent = ctx && ctx.subject ? agShowSubjectEvent(ctx.subject) : null, eventMismatch = !!subjEvent && v.event_type !== subjEvent;
  if (eventMismatch) problems.push("event type does not match the subject (" + subjEvent.replace("_", " ") + ")");
  /* real sample R07 (2026-11-29): FEEDBACK REQUESTED goes to the agent who SHOWED the home; a model that calls the owner the listing agent goes to review */
  const subjRole = ctx && ctx.subject ? agShowSubjectRole(ctx.subject) : null, roleMismatch = !!subjRole && v.role !== subjRole;
  if (roleMismatch) problems.push("role does not match the subject (" + subjRole.replace("_", " ") + ")");
  /* real samples R04/R06: the code LA BSQ REQ marks a notice that still waits for the listing side ("Action Required ... to confirm the showing") */
  v.awaiting_confirmation = /(^|[^a-z0-9])(la|ba|sa|brk)\s+bsq\s+reqs?\s+\d/.test(agShowNorm(text));
  if (v.listing.address && agShowWordAt(text, v.listing.address) < 0) { problems.push("address not printed"); v.listing.address = null; }
  if (v.listing.city && !agShowInText(text, v.listing.city)) v.listing.city = null;
  if (v.listing.unit && !agShowInText(text, v.listing.unit)) v.listing.unit = null;
  const mlsAsked = v.listing.mls;
  if (v.listing.mls && !((/^[A-Z]\d{7,8}$/.test(v.listing.mls) || /^\d{7,8}$/.test(v.listing.mls)) && (agShowInText(text, v.listing.mls) || body.links.web.some(function(u) { return u.indexOf(v.listing.mls) >= 0; })))) v.listing.mls = null;
  if (v.showing.start_local) { const c = agShowTimeCheck(text, v.showing.start_local, received, "start", v.event_type); if (!c.ok) { problems.push(c.ambiguous ? "start time not printed as one confirmed time (two different times, needs a check)" : "start time not printed as the showing's confirmed time"); if (c.ambiguous) ambiguous = true; v.showing.start_local = null; } }
  if (v.showing.end_local && !agShowTimePrinted(text, v.showing.end_local, received, "end", v.event_type)) v.showing.end_local = null;
  if (v.showing.end_local && (!v.showing.start_local || v.showing.end_local <= v.showing.start_local)) v.showing.end_local = null;
  if (v.showing.previous_start_local && !agShowTimePrinted(text, v.showing.previous_start_local, received, "previous", v.event_type)) v.showing.previous_start_local = null;
  if (v.showing.previous_start_local && v.showing.previous_start_local === v.showing.start_local) v.showing.previous_start_local = null;
  /* email: NEVER from the model. The model may only point at an address printed inside the agent's own section (S9) and nowhere in the sellers' block,
     never the mailbox owner's or a seller client's; the stored string is the printed one. */
  const printed = agShowPrintedEmails({ text: span, links: { mailto: [] } }).filter(function(e) { return own.indexOf(e) < 0 && sellers.emails.indexOf(e) < 0 && !/@(.+\.)?showingtime\.(com|net)$/.test(e) && !/^showingti\.me$/.test(e.split("@")[1] || "") && !agShowInText(split.seller, e); });
  const asked = v.showing_agent.email ? v.showing_agent.email.toLowerCase() : null;
  v.showing_agent.email = asked && printed.indexOf(asked) >= 0 && (typeof agEmailOk !== "function" || agEmailOk(asked)) ? printed[printed.indexOf(asked)] : null;
  if (asked && !v.showing_agent.email) problems.push("agent email not printed (dropped)");
  if (v.showing_agent.phone) { const p = agShowDigits(v.showing_agent.phone).slice(-10); const ok = p.length === 10 && agShowPhoneTokens(span).indexOf(p) >= 0 && agShowPhoneTokens(split.seller).indexOf(p) < 0 && sellers.phones.indexOf(p) < 0; if (!ok) problems.push("agent phone not printed for the agent (dropped)"); v.showing_agent.phone = ok ? p : null; }
  if (v.showing_agent.name && !(agShowInText(span, v.showing_agent.name) && !agShowInText(split.seller, v.showing_agent.name) && !agShowIsSellerName(v.showing_agent.name, sellers) && v.showing_agent.name.split(/\s+/).every(function(w) { return /^[A-ZÀ-Þ]/.test(w) || /^(de|du|van|von|la|le)$/i.test(w); }))) v.showing_agent.name = null;
  if (v.showing_agent.brokerage && !agShowInText(span, v.showing_agent.brokerage)) v.showing_agent.brokerage = null;
  if (v.appointment_ref && !agShowRefOk(v.appointment_ref, text, mlsAsked)) { problems.push("appointment number not usable (dropped)"); v.appointment_ref = null; }
  v.feedback.answers = v.feedback.answers.filter(function(a) { return a.answer && agShowInText(split.agent, a.answer); });
  if (v.feedback.free_text && !agShowInText(split.agent, v.feedback.free_text)) v.feedback.free_text = null;
  const needsReview = ["requested", "confirmed", "cancelled", "rescheduled", "declined", "feedback_received"].indexOf(v.event_type) >= 0 && (!v.listing.address || (!v.showing.start_local && !v.appointment_ref) || ambiguous) || eventMismatch || roleMismatch;
  return { v: v, problems: problems, needs_review: needsReview };
}

/* ---------- listings (= the agent's Sell deals, switched on by tap only) ---------- */
async function agShowListingByKey(env, userId, key) { return await env.DB.prepare("SELECT * FROM ag_seller_listings WHERE user_id = ? AND address_key = ?").bind(userId, key).first(); }
async function agShowListingById(env, userId, id) { return await env.DB.prepare("SELECT * FROM ag_seller_listings WHERE user_id = ? AND id = ?").bind(userId, id).first(); }
async function agShowListingFor(env, userId, address, city, mls) {
  if (mls) { const r = await env.DB.prepare("SELECT * FROM ag_seller_listings WHERE user_id = ? AND mls = ?").bind(userId, mls).first(); if (r) return r; }
  if (!address) return null;
  const r = await agShowListingByKey(env, userId, agShowKey(address, city));
  if (r) return r;
  /* "41 Fixture Lane" matches "41 Fixture Lane, Ottawa": compare on the street part */
  const street = typeof agAddrStreet === "function" ? agAddrStreet(address) : agShowNorm(String(address).split(",")[0]);
  const rows = ((await env.DB.prepare("SELECT * FROM ag_seller_listings WHERE user_id = ?").bind(userId).all()).results) || [];
  const hit = rows.filter(function(l) { return (typeof agAddrStreet === "function" ? agAddrStreet(l.address) : agShowNorm(String(l.address).split(",")[0])) === street; });
  return hit.length === 1 ? hit[0] : null;
}
async function agShowSellDealFor(env, userId, address, city) {
  try {
    const rows = ((await env.DB.prepare("SELECT d.*, c.name AS client_name, c.email AS client_email FROM ag_deals d LEFT JOIN ag_clients c ON c.id = d.client_id AND c.user_id = d.user_id WHERE d.user_id = ? AND d.kind = 'sell' AND d.status NOT IN ('closed', 'dead')").bind(userId).all()).results) || [];
    const key = agShowKey(address, city), street = typeof agAddrStreet === "function" ? agAddrStreet(address) : agShowNorm(String(address).split(",")[0]);
    const exact = rows.filter(function(d) { return agShowKey(d.property_address, d.property_city) === key; });
    if (exact.length) return exact[0];
    const near = rows.filter(function(d) { return (typeof agAddrStreet === "function" ? agAddrStreet(d.property_address) : agShowNorm(String(d.property_address).split(",")[0])) === street; });
    return near.length === 1 ? near[0] : null;
  } catch (e) { return null; } /* ag_deals is owned by the forms chat: a read only, never written */
}
function agShowModeIn(v, fallback) { return AG_SHOW_MODES.indexOf(v) >= 0 ? v : fallback; }
/* B1 (QA 2026-11-24): an id that arrives in a request body or a tool call is used only after it is checked against the signed-in user (and the tenant,
   where the table carries one). A foreign or unknown id is refused, never stored: client ids are sequential, so an unchecked one leaked another tenant's
   client name through the approvals list. */
async function agShowOwnClient(env, user, id) {
  const n = Number(id);
  if (!n || !isFinite(n) || n < 1) return null;
  return await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ? AND user_id = ?").bind(Math.floor(n), user.id).first();
}
async function agShowOwnDeal(env, tenant, user, id) {
  const n = Number(id);
  if (!n || !isFinite(n) || n < 1) return null;
  try { return await env.DB.prepare("SELECT d.*, c.name AS client_name, c.email AS client_email FROM ag_deals d LEFT JOIN ag_clients c ON c.id = d.client_id AND c.user_id = d.user_id WHERE d.id = ? AND d.user_id = ? AND (d.tenant_id IS NULL OR d.tenant_id = ?) AND d.kind = 'sell'").bind(Math.floor(n), user.id, tenant ? tenant.id : 0).first(); } catch (e) { return null; } /* ag_deals is owned by the forms chat: read only */
}
/* Switch on (or update) seller updates for one listing. Only ever called from an explicit tap (API) or the agent's explicit chat instruction (tool).
   S4: a listing whose seller opted out keeps its reports off until input.seller_restart_confirmed is true (the agent confirms the seller asked). */
async function agShowListingSave(env, tenant, user, input) {
  await agShowEnsureTables(env);
  input = input || {};
  let deal = null, client = null;
  if (input.deal_id != null && input.deal_id !== "") { deal = await agShowOwnDeal(env, tenant, user, input.deal_id); if (!deal) return { error: "I couldn't find that listing in your deals." }; }
  if (input.client_id != null && input.client_id !== "") { client = await agShowOwnClient(env, user, input.client_id); if (!client) return { error: "I couldn't find that client in your contacts." }; }
  const address = agClip(input.address || (deal && deal.property_address), 200), city = agClip(input.city || (deal && deal.property_city), 80) || null;
  if (!address) return { error: "Which listing? Tell me the address." };
  if (!deal) deal = await agShowSellDealFor(env, user.id, address, city);
  if (input.report_mode === "auto" && !AG_SHOW_REPORT_AUTO_ALLOWED) return { error: "Weekly seller reports always wait for you to tap Send. Automatic sending isn't available for them.", locked: true };
  /* feedback autopilot (2026-11-29): a listing goes to 'auto' only by the agent's own tap in the app, never from chat or the model; it still sends only when agShowAutoSend's gates all hold */
  if (input.feedback_mode === "auto" && input.via !== "app") return { error: "Automatic feedback notes can only be switched on from the listing in the app.", locked: true };
  const key = agShowKey(address, city), now = agNow();
  let row = await agShowListingFor(env, user.id, address, city, agClip(input.mls, 20) || (deal && deal.property_mls) || null);
  if (row && row.status === "ignored" && !input.status) row = Object.assign({}, row, { feedback_mode: "draft", report_mode: "draft" }); /* "Not mine" earlier, switched on now: start from the defaults */
  const dealClient = !client && deal && deal.client_id ? await agShowOwnClient(env, user, deal.client_id) : null;
  const fields = {
    deal_id: deal ? deal.id : (row ? row.deal_id : null), client_id: client ? client.id : dealClient ? dealClient.id : (row ? row.client_id : null),
    mls: agClip(input.mls, 20) || (deal && deal.property_mls) || (row ? row.mls : null), city: city || (row ? row.city : null),
    list_price: input.list_price ? Math.round(Number(input.list_price)) || null : deal && deal.price ? deal.price : (row ? row.list_price : null),
    listed_at: /^\d{4}-\d{2}-\d{2}$/.test(input.listed_at || "") ? input.listed_at : deal && /^\d{4}-\d{2}-\d{2}/.test(deal.term_start || "") ? String(deal.term_start).slice(0, 10) : (row ? row.listed_at : null),
    feedback_mode: agShowModeIn(input.feedback_mode, row ? row.feedback_mode : "draft"), report_mode: agShowModeIn(input.report_mode, row ? row.report_mode : "draft"),
    report_weekday: input.report_weekday >= 1 && input.report_weekday <= 7 ? Math.round(input.report_weekday) : (row ? row.report_weekday : 1),
    report_time: /^([01]\d|2[0-3]):[0-5]\d$/.test(input.report_time || "") ? input.report_time : (row ? row.report_time : "07:00"),
    status: ["active", "paused", "ignored"].indexOf(input.status) >= 0 ? input.status : (row && row.status !== "ignored" ? row.status : "active")
  };
  if (Array.isArray(input.report_to)) {
    const list = input.report_to.map(function(e) { return String(e || "").trim().toLowerCase(); }).filter(function(e) { return typeof agEmailOk === "function" ? agEmailOk(e) : /@/.test(e); }).slice(0, 5);
    fields.report_to = JSON.stringify(list);
  }
  let restarted = null;
  if (row && row.opted_out_at && fields.report_mode !== "off") {
    const who = agShowOptOutWho();
    if (input.seller_restart_confirmed !== true) return { error: who + " asked to stop the weekly reports on " + agShowDateText(String(row.opted_out_at).slice(0, 10)) + " (" + agShowOptOutHow(row.opt_out_by) + "), so they stay off. Turn them back on only if the seller asked you to restart them, and confirm that when you do.", needs_confirmation: true, opted_out_at: row.opted_out_at };
    restarted = "Weekly reports are back on for " + agShowShort(row.address) + ". " + who + " had asked to stop them on " + agShowDateText(String(row.opted_out_at).slice(0, 10)) + "; you confirmed the seller asked to restart them, and that is noted on the listing.";
  }
  const consent = "Switched on by " + (user.email || "the agent") + " on " + now.slice(0, 10) + (input.via ? " (" + input.via + ")" : "");
  if (row) {
    const keys = Object.keys(fields);
    const st = env.DB.prepare("UPDATE ag_seller_listings SET " + keys.map(function(k) { return k + " = ?"; }).join(", ") + ", consent_note = " + (restarted ? "?" : "COALESCE(consent_note, ?)") + ", unsub_token = COALESCE(unsub_token, ?), opted_out_at = " + (restarted ? "NULL" : "opted_out_at") + ", opt_out_by = " + (restarted ? "NULL" : "opt_out_by") + ", updated_at = ? WHERE id = ? AND user_id = ?");
    await st.bind.apply(st, keys.map(function(k) { return agShowN(fields[k]); }).concat([restarted ? "Reports restarted by " + (user.email || "the agent") + " on " + now.slice(0, 10) + " at the seller's request (confirmed" + (input.via ? ", " + input.via : "") + "); earlier: " + (row.consent_note || "") : consent, agRandomHex(16), now, row.id, user.id])).run();
    if (restarted) await agLog(env, user.id, "seller_report_restart", row.address + " confirmed by the agent");
  } else {
    const r = await env.DB.prepare("INSERT INTO ag_seller_listings (tenant_id, user_id, deal_id, client_id, address, address_key, city, mls, list_price, listed_at, status, feedback_mode, report_mode, report_weekday, report_time, report_to, unsub_token, consent_note, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(tenant.id, user.id, agShowN(fields.deal_id), agShowN(fields.client_id), address, key, agShowN(fields.city), agShowN(fields.mls), agShowN(fields.list_price), agShowN(fields.listed_at), fields.status, fields.feedback_mode, fields.report_mode, fields.report_weekday, fields.report_time, agShowN(fields.report_to), agRandomHex(16), consent, now, now).run();
    row = { id: r.meta.last_row_id };
  }
  row = await agShowListingById(env, user.id, row.id);
  /* showings already logged for this address join the listing; confirmed ones whose note is still ahead get their timer */
  await env.DB.prepare("UPDATE ag_showings SET listing_id = ?, updated_at = ? WHERE user_id = ? AND listing_id IS NULL AND address_key = ?").bind(row.id, now, user.id, row.address_key).run();
  await env.DB.prepare("UPDATE ag_tasks SET status = 'done', done_at = ? WHERE user_id = ? AND source = ? AND status = 'open'").bind(now, user.id, "showsuggest:" + row.address_key).run();
  await agLog(env, user.id, "seller_updates", "on " + row.address + " feedback " + row.feedback_mode + " report " + row.report_mode);
  return restarted ? { ok: true, listing: agShowListingPublic(row), warning: restarted } : { ok: true, listing: agShowListingPublic(row) };
}
function agShowOptOutHow(by) { return by === "link" ? "with the link in the report" : by === "reply" ? "by replying to a report" : by === "email" ? "by emailing you" : "by asking you"; }
function agShowOptOutWho() { return "The seller"; }
function agShowListingPublic(l) {
  return { id: l.id, address: l.address, city: l.city, mls: l.mls, deal_id: l.deal_id, client_id: l.client_id, status: l.status, feedback_mode: l.feedback_mode, report_mode: l.report_mode, report_day: AG_SHOW_WEEKDAYS[(l.report_weekday || 1) - 1], report_weekday: l.report_weekday, report_time: l.report_time, report_to: agShowJson(l.report_to, []), list_price: l.list_price, listed_at: l.listed_at, seller_opted_out_at: l.opted_out_at || null, seller_opted_out_how: l.opted_out_at ? l.opt_out_by || null : null, feedback_auto: l.feedback_mode === "auto", report_auto_available: AG_SHOW_REPORT_AUTO_ALLOWED };
}
/* Effective mode: a REPORT's 'auto' is downgraded to 'draft' while the report lock holds; a feedback 'auto' stays 'auto' (agShowAutoSend still gates every send). */
function agShowEffectiveMode(mode, kind) { return mode === "auto" && kind === "report" && !AG_SHOW_REPORT_AUTO_ALLOWED ? "draft" : agShowModeIn(mode, "off"); }
function agShowListingLive(l, nowMs) { return !!l && l.status === "active" && !(l.paused_until && l.paused_until >= agShowLocalOf(nowMs).date); }

/* ---------- showings: write + timer ---------- */
async function agShowAgentSeen(env, userId, s) {
  if (!s.agent_email) return;
  await env.DB.prepare("INSERT INTO ag_showing_agents (user_id, email, name, brokerage, phone, showings, last_seen_at, created_at) VALUES (?,?,?,?,?,1,?,?) ON CONFLICT(user_id, email) DO UPDATE SET name = COALESCE(excluded.name, ag_showing_agents.name), brokerage = COALESCE(excluded.brokerage, ag_showing_agents.brokerage), phone = COALESCE(excluded.phone, ag_showing_agents.phone), showings = ag_showing_agents.showings + 1, last_seen_at = excluded.last_seen_at")
    .bind(userId, s.agent_email, agShowN(s.agent_name), agShowN(s.agent_brokerage), agShowN(s.agent_phone), agNow(), agNow()).run();
}
async function agShowOptedOut(env, userId, email) {
  if (!email) return false;
  const r = await env.DB.prepare("SELECT opted_out_at FROM ag_showing_agents WHERE user_id = ? AND email = ?").bind(userId, String(email).toLowerCase()).first();
  return !!(r && r.opted_out_at);
}
async function agShowTask(env, userId, source, title, notes) {
  const dup = await env.DB.prepare("SELECT id FROM ag_tasks WHERE user_id = ? AND source = ? AND status = 'open'").bind(userId, source).first();
  if (dup) return dup.id;
  const r = await env.DB.prepare("INSERT INTO ag_tasks (user_id, title, notes, due_date, due_time, client_id, status, source, created_at) VALUES (?,?,?,?,?,?,?,?,?)").bind(userId, agClip(title, 200), agShowN(agClip(notes, 600)), agShowLocalOf(Date.now()).date, null, null, "open", source, agNow()).run();
  return r.meta.last_row_id;
}
async function agShowDismissApproval(env, id) { if (id) await env.DB.prepare("UPDATE ag_approvals SET status = 'dismissed', updated_at = ? WHERE id = ? AND status = 'waiting'").bind(agNow(), id).run(); }
/* shadow = log only (coordinator 2026-11-25): a draft for a showing that came from a ShowingTime email never pushes while the tenant is in shadow mode */
async function agShowPushAllowed(env, tenant, s) { if (!s || s.source !== "showingtime") return true; const f = await agShowTenantFlags(env, tenant ? tenant.id : null); return !f.shadow; }
/* Sets the F1 timer for one showing row according to the listing, the shadow flag and the clock. */
async function agShowSchedule(env, user, s, nowMs, shadow) {
  const listing = s.listing_id ? await agShowListingById(env, user.id, s.listing_id) : null;
  let state = "none", due = null, note = null;
  if (s.status !== "confirmed" || s.role !== "listing_agent") state = "none";
  else if (s.feedback_at) state = "skipped";
  else if (!listing || !agShowListingLive(listing, nowMs) || agShowEffectiveMode(listing.feedback_mode) === "off") state = "none";
  else if (shadow && s.source === "showingtime") state = "shadow";
  else {
    const d = agShowFeedbackDue(new Date(s.start_at).getTime(), s.end_at ? new Date(s.end_at).getTime() : null, nowMs);
    state = d.state; due = d.due ? agShowIso(d.due) : null;
    if (d.state === "skipped") { note = "late"; await agShowTask(env, user.id, "showlate:" + s.id, "ShowingTime's notice for the " + agShowTime12(new Date(s.start_at).getTime()) + " showing at " + agShowShort(s.address) + " on " + agShowDayText(new Date(s.start_at).getTime()) + " came too late for a feedback note. Ask the agent yourself?", null); }
  }
  await env.DB.prepare("UPDATE ag_showings SET feedback_state = ?, feedback_due_at = ?, parse_note = COALESCE(?, parse_note), updated_at = ? WHERE id = ? AND feedback_state IN ('none', 'due', 'shadow')").bind(state, due, note, agNow(), s.id).run();
  return { state: state, due: due };
}
async function agShowRow(env, userId, id) { return await env.DB.prepare("SELECT * FROM ag_showings WHERE id = ? AND user_id = ?").bind(id, userId).first(); }
async function agShowInsert(env, tenant, user, f) {
  const now = agNow();
  const r = await env.DB.prepare("INSERT INTO ag_showings (tenant_id, user_id, listing_id, address, address_key, mls, start_at, end_at, start_local, status, role, source, appointment_ref, agent_name, agent_brokerage, agent_email, agent_email_src, agent_phone, sender_auth, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(tenant ? tenant.id : null, user.id, agShowN(f.listing_id), agShowN(f.address), agShowN(f.address_key), agShowN(f.mls), f.start_at, agShowN(f.end_at), agShowN(f.start_local), f.status, f.role || "listing_agent", f.source, agShowN(f.appointment_ref), agShowN(f.agent_name), agShowN(f.agent_brokerage), agShowN(f.agent_email), f.agent_email ? (f.source === "showingtime" ? "email" : "manual") : null, agShowN(f.agent_phone), f.source === "showingtime" ? (f.sender_auth || "unknown") : null, now, now).run();
  return await agShowRow(env, user.id, r.meta.last_row_id);
}
function agShowLocalToIso(local) { if (!local) return null; const ms = agShowLocalToUtc(local.slice(0, 10), local.slice(11, 16)); return ms == null ? null : agShowIso(ms); }

/* ---------- the event state machine (verified extraction -> ag_showings) ---------- */
async function agShowApplyEvent(env, tenant, user, v, meta, nowMs, flags) {
  let ev = v.event_type;
  const address = v.listing.address ? (v.listing.unit && !agShowInText(v.listing.address, v.listing.unit) ? v.listing.unit + "-" + v.listing.address : v.listing.address) : null;
  const key = address ? agShowKey(address, v.listing.city) : null;
  const startIso = agShowLocalToIso(v.showing.start_local), endIso = agShowLocalToIso(v.showing.end_local), prevIso = agShowLocalToIso(v.showing.previous_start_local);
  /* real sample R07 (2026-11-29): a FEEDBACK REQUESTED notice to the agent who SHOWED someone else's listing. Never a showing row, a note, a push or a
     seller-report entry; one quiet Today line (Roozbeh 2026-11-29 "Yes, quiet reminder"). Other prompts and 'other' notices are logged only. */
  if (ev === "feedback_prompt" || ev === "other") {
    const out0 = { event: ev, showing_id: null, logged: true };
    if (ev === "feedback_prompt" && v.role === "showing_agent") out0.buyer_side = await agShowBuyerSideAsk(env, user, v, startIso, meta);
    return out0;
  }
  const listing = address ? await agShowListingFor(env, user.id, address, v.listing.city, v.listing.mls) : null;
  /* match (S7, QA re-verification): a trustworthy appointment number (agShowRefOk) on the same address; else address + start time + agent. Two showings
     with different agents, or the same agent at a different time on the same day, are never merged: that is a conflict, and the email goes to review. */
  const A = v.showing_agent;
  const agentRel = function(row) {
    const e1 = String(row.agent_email || "").toLowerCase(), e2 = String(A.email || "").toLowerCase();
    if (e1 && e2) return e1 === e2 ? "same" : "different";
    const n1 = agShowNorm(row.agent_name), n2 = agShowNorm(A.name);
    if (n1 && n2) return n1 === n2 ? "same" : "different";
    return "unknown";
  };
  let s = null, byRef = false, refNote = null, ref = v.appointment_ref, conflict = null;
  if (ref) {
    const r0 = await env.DB.prepare("SELECT * FROM ag_showings WHERE user_id = ? AND appointment_ref = ?").bind(user.id, ref).first();
    if (r0 && (!key || r0.address_key === key || (listing && r0.listing_id === listing.id))) { if (agentRel(r0) === "different") conflict = "same appointment number as another agent's showing"; else { s = r0; byRef = true; } }
    else if (r0) { refNote = "appointment number already used by another showing (dropped)"; ref = null; }
  }
  if (!s && !conflict && key && startIso) {
    const day = v.showing.start_local.slice(0, 10);
    const sameDay = ((await env.DB.prepare("SELECT * FROM ag_showings WHERE user_id = ? AND address_key = ? AND (start_at = ? OR substr(start_local, 1, 10) = ?) ORDER BY id").bind(user.id, key, startIso, day).all()).results) || [];
    const exact = sameDay.filter(function(r) { return r.start_at === startIso; });
    if (exact.length) { const ok = exact.filter(function(r) { return agentRel(r) !== "different"; }); if (ok.length) s = ok[0]; else conflict = "another agent's showing is already booked at that time"; }
    else if (ev !== "rescheduled" && sameDay.some(function(r) { return agentRel(r) === "same"; })) conflict = "the same agent already has a showing at a different time that day";
  }
  if (!s && !conflict && key && prevIso) {
    const p = await env.DB.prepare("SELECT * FROM ag_showings WHERE user_id = ? AND address_key = ? AND start_at = ?").bind(user.id, key, prevIso).first();
    if (p && agentRel(p) === "different") conflict = "the earlier time belongs to another agent's showing"; else if (p) s = p;
  }
  if (conflict) { await agLog(env, user.id, "showing_conflict", (address || "") + ": " + conflict); return { event: ev, showing_id: null, conflict: true, problem: conflict }; }
  const now = agNow(), out = { event: ev, showing_id: s ? s.id : null };
  if (refNote) out.problem = refNote;
  if (!s) {
    if (ev === "cancelled" || ev === "feedback_received") { if (!startIso) return Object.assign(out, { unmatched: true }); }
    if (!startIso) return Object.assign(out, { unmatched: true });
    s = await agShowInsert(env, tenant, user, { listing_id: listing ? listing.id : null, address: address, address_key: key, mls: v.listing.mls, start_at: startIso, end_at: endIso, start_local: v.showing.start_local ? v.showing.start_local.replace("T", " ") : null, status: ev === "requested" ? "requested" : ev === "cancelled" ? "cancelled" : ev === "feedback_received" ? "done" : ev === "declined" || (ev === "rescheduled" && v.awaiting_confirmation) ? "reschedule_pending" : "confirmed", role: v.role === "unknown" ? "listing_agent" : v.role, source: "showingtime", appointment_ref: ref, agent_name: A.name, agent_brokerage: A.brokerage, agent_email: A.email, agent_phone: A.phone, sender_auth: meta && meta.auth });
    out.showing_id = s.id; out.created = true;
  } else {
    /* fill fields the earlier email lacked; never overwrite a verified value with null */
    /* agent_email_src: 'email' only when the address came from a verified ShowingTime email (the autopilot sends only to such an address) */
    await env.DB.prepare("UPDATE ag_showings SET agent_name = COALESCE(agent_name, ?), agent_brokerage = COALESCE(agent_brokerage, ?), agent_email_src = CASE WHEN agent_email IS NULL AND ? IS NOT NULL THEN 'email' ELSE agent_email_src END, agent_email = COALESCE(agent_email, ?), agent_phone = COALESCE(agent_phone, ?), mls = COALESCE(mls, ?), appointment_ref = COALESCE(appointment_ref, ?), listing_id = COALESCE(listing_id, ?), sender_auth = CASE WHEN ? = 'pass' AND (sender_auth = 'pass' OR (sender_auth IS NULL AND source <> 'showingtime')) THEN 'pass' ELSE 'unknown' END, updated_at = ? WHERE id = ?")
      .bind(agShowN(A.name), agShowN(A.brokerage), agShowN(A.email), agShowN(A.email), agShowN(A.phone), agShowN(v.listing.mls), agShowN(ref), listing ? listing.id : null, (meta && meta.auth) || "unknown", now, s.id).run(); /* QA A3: one unauthenticated ShowingTime email on a showing and it never auto-sends */
    s = await agShowRow(env, user.id, s.id);
  }
  if (s.agent_email && s.role === "listing_agent") await agShowAgentSeen(env, user.id, s);
  if (byRef && (ev === "confirmed" || ev === "requested") && startIso && !out.created && s.start_at !== startIso) { ev = "rescheduled"; out.event = ev; out.reschedule_by_ref = true; }
  if (ev === "requested") { if (s.status === "requested") return Object.assign(out, { status: "requested" }); return Object.assign(out, { status: s.status }); }
  if (ev === "confirmed") {
    if (s.status === "requested" || s.status === "confirmed" || s.status === "reschedule_pending") await env.DB.prepare("UPDATE ag_showings SET status = 'confirmed', end_at = COALESCE(?, end_at), updated_at = ? WHERE id = ?").bind(endIso, now, s.id).run();
    s = await agShowRow(env, user.id, s.id);
    const sch = await agShowSchedule(env, user, s, nowMs, flags.shadow);
    if (!listing && s.role === "listing_agent" && key) await agShowSuggest(env, user, s);
    return Object.assign(out, { status: s.status, feedback: sch });
  }
  if (ev === "cancelled") {
    await env.DB.prepare("UPDATE ag_showings SET status = 'cancelled', feedback_state = CASE WHEN feedback_state IN ('sent','skipped') THEN feedback_state ELSE 'cancelled' END, feedback_due_at = NULL, reminder_state = CASE WHEN reminder_state = 'sent' THEN reminder_state ELSE 'cancelled' END, updated_at = ? WHERE id = ?").bind(now, s.id).run();
    await agShowDismissApproval(env, s.feedback_approval_id); await agShowDismissApproval(env, s.reminder_approval_id);
    return Object.assign(out, { status: "cancelled" });
  }
  if (ev === "rescheduled") {
    if (!startIso) return Object.assign(out, { unmatched: true });
    const hadDraft = s.feedback_state === "drafted", newStatus = v.awaiting_confirmation ? "reschedule_pending" : "confirmed";
    await env.DB.prepare("UPDATE ag_showings SET start_at = ?, end_at = ?, start_local = ?, status = ?, feedback_state = CASE WHEN feedback_state IN ('sent','skipped','cancelled','failed') THEN feedback_state ELSE 'none' END, feedback_approval_id = CASE WHEN feedback_state = 'drafted' THEN NULL ELSE feedback_approval_id END, updated_at = ? WHERE id = ?")
      .bind(startIso, endIso, v.showing.start_local.replace("T", " "), newStatus, now, s.id).run();
    if (hadDraft) await agShowDismissApproval(env, s.feedback_approval_id);
    /* S12: an "add the agent's email" hold is for the old time; the timer starts again from the new one (and asks again then if the email is still missing) */
    if (s.feedback_state === "needs_email") await env.DB.prepare("UPDATE ag_tasks SET status = 'done', done_at = ? WHERE user_id = ? AND source = ? AND status = 'open'").bind(now, user.id, "showemail:" + s.id).run();
    s = await agShowRow(env, user.id, s.id);
    const sch = await agShowSchedule(env, user, s, nowMs, flags.shadow);
    return Object.assign(out, { status: newStatus, moved_to: startIso, feedback: sch, redrafted: hadDraft });
  }
  /* real sample R05 (2026-11-29, spec §8 #2 and #5): DECLINED: RESCHEDULE REQUIRED / New Time Proposed. The original slot is off and the proposed time is not
     confirmed: the showing waits in 'reschedule_pending', its timer and any waiting draft are cancelled, and no note is ever scheduled until a later
     CONFIRMED notice (matched by its number, or by address + the new time) moves it back to 'confirmed'. */
  if (ev === "declined") {
    const hadDraft = s.feedback_state === "drafted";
    await env.DB.prepare("UPDATE ag_showings SET status = CASE WHEN status IN ('done', 'cancelled') THEN status ELSE 'reschedule_pending' END, feedback_state = CASE WHEN feedback_state IN ('sent','skipped','cancelled','failed','check') THEN feedback_state ELSE 'none' END, feedback_due_at = NULL, feedback_approval_id = CASE WHEN feedback_state = 'drafted' THEN NULL ELSE feedback_approval_id END, updated_at = ? WHERE id = ?").bind(now, s.id).run();
    if (hadDraft) await agShowDismissApproval(env, s.feedback_approval_id);
    s = await agShowRow(env, user.id, s.id);
    return Object.assign(out, { status: s.status, feedback: { state: s.feedback_state, due: null }, draft_dismissed: hadDraft });
  }
  if (ev === "feedback_received") {
    const answers = v.feedback.answers, text = v.feedback.free_text || (answers.length ? answers.map(function(a) { return (a.question ? a.question + ": " : "") + a.answer; }).join(" · ") : null);
    await env.DB.prepare("UPDATE ag_showings SET status = 'done', feedback_text = COALESCE(?, feedback_text), feedback_json = ?, feedback_source = CASE WHEN ? IS NOT NULL THEN 'showingtime' ELSE feedback_source END, feedback_at = ?, interest = COALESCE(?, interest), feedback_state = CASE WHEN feedback_state IN ('sent') THEN feedback_state ELSE 'skipped' END, reminder_state = CASE WHEN reminder_state IN ('sent') THEN reminder_state ELSE 'skipped' END, updated_at = ? WHERE id = ?")
      .bind(agShowN(text), JSON.stringify({ answers: answers, free_text: v.feedback.free_text, interest: v.feedback.interest }), agShowN(text), now, agShowN(v.feedback.interest), now, s.id).run();
    if (s.feedback_state === "drafted") await agShowDismissApproval(env, s.feedback_approval_id);
    if (s.reminder_state === "drafted") await agShowDismissApproval(env, s.reminder_approval_id);
    /* shadow = log only (coordinator 2026-11-25): no push for a ShowingTime email while the tenant is in shadow mode, matched showing or not */
    if (typeof agPushUser === "function" && !(flags && flags.shadow) && s.role === "listing_agent" && !agShowInQuiet(nowMs)) { try { await agPushUser(env, user.id, { title: "NRG Agent", body: (agShowFirst(s.agent_name) || "The showing agent") + " sent feedback on " + agShowShort(s.address) + ".", url: "/?tab=today", tag: "showfb-" + s.id, ttl: 6 * 3600 }); } catch (e) { /* a push never blocks */ } }
    return Object.assign(out, { status: "done", feedback: true });
  }
  return out;
}
/* Buyer-side FEEDBACK REQUESTED (Roozbeh 2026-11-29): ONE Today line per request, keyed by ShowingTime's number (else address + time); a later identical
   request never adds a second one, even after the first was ticked off. Nothing else: no push, no email, no draft, no showing row, no report entry. */
async function agShowBuyerSideAsk(env, user, v, startIso, meta) {
  const addr = v.listing.address ? v.listing.address + (v.listing.unit && !agShowInText(v.listing.address, v.listing.unit) ? " #" + v.listing.unit : "") : null;
  const key = v.appointment_ref ? "ref:" + v.appointment_ref : addr && startIso ? "at:" + agShowKey(addr, v.listing.city) + ":" + startIso : null;
  if (!key) { await agLog(env, user.id, "showing_buyer_side", "feedback request without a number, address or time: logged only"); return { task: false }; }
  const source = "showfbreq:" + key;
  const had = await env.DB.prepare("SELECT id FROM ag_tasks WHERE user_id = ? AND source = ?").bind(user.id, source).first();
  if (had) { await agLog(env, user.id, "showing_buyer_side", "repeat feedback request (" + key + "): no new line"); return { task: false, duplicate: true }; }
  const ms = startIso ? new Date(startIso).getTime() : null;
  const title = "ShowingTime asks for your feedback on " + (addr ? agShowShort(addr) : "a home you showed") + (ms ? " (your showing " + agShowDayShort(ms) + " " + agShowTime12(ms) + ")" : "");
  const r = await env.DB.prepare("INSERT INTO ag_tasks (user_id, title, notes, due_date, due_time, client_id, status, source, created_at) VALUES (?,?,?,?,?,?,?,?,?)").bind(user.id, agClip(title, 200), "You showed this home for your buyers. Give feedback from the ShowingTime email (its Give Feedback link); nothing is sent from here.", agShowLocalOf(Date.now()).date, null, null, "open", source, agNow()).run();
  await agLog(env, user.id, "showing_buyer_side", "feedback request: Today line " + key);
  return { task: true, id: r.meta.last_row_id };
}
/* Suggestion card (Today, as a to-do): a ShowingTime email arrived for a listing that isn't switched on. Never switches anything on. */
async function agShowSuggest(env, user, s) {
  const ignored = await agShowListingByKey(env, user.id, s.address_key);
  if (ignored) return false;
  const deal = await agShowSellDealFor(env, user.id, s.address, null);
  const when = agShowDayText(new Date(s.start_at).getTime()).split(" ")[0].slice(0, 3) + " " + agShowTime12(new Date(s.start_at).getTime());
  const title = "Your listing? " + agShowShort(s.address) + ": a showing is booked for " + when + ". " + (deal && deal.client_name ? "Is this the listing for " + deal.client_name + "?" : "Turn on seller updates for this address?");
  await agShowTask(env, user.id, "showsuggest:" + s.address_key, title, "Tap to turn on seller updates: a feedback note to each showing agent and a weekly report for your sellers. Nothing starts until you do.");
  return true;
}

/* ---------- one ShowingTime email (hook: agMailSync) ---------- */
async function agShowHandleMail(env, tenant, user, m, opts) {
  opts = opts || {};
  await agShowEnsureTables(env);
  const nowMs = agShowNowMs(opts), now = agNow();
  const ins = await env.DB.prepare("INSERT OR IGNORE INTO ag_showing_mail (mail_id, user_id, status, tries, subject, received_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)").bind(m.id, user.id, "new", 0, agShowN(agClip(m.subject, 200)), agShowN(m.receivedDateTime), now, now).run();
  if (!(ins.meta && ins.meta.changes) && !opts.retry) return { duplicate: true };
  /* nit 4: a retried message is passed without its subject; the stored one names it in the Today task */
  const kept = opts.retry ? await env.DB.prepare("SELECT subject, received_at FROM ag_showing_mail WHERE mail_id = ? AND user_id = ?").bind(m.id, user.id).first() : null;
  const subjectText = m.subject || (kept && kept.subject) || "", receivedAt = m.receivedDateTime || (kept && kept.received_at) || null;
  /* the message never reaches triage or the inbox list; no preview is kept (ShowingTime bodies carry login links and seller phones) */
  await env.DB.prepare("INSERT OR IGNORE INTO ag_mail (id, user_id, received_at, from_name, from_email, subject, preview, conversation_id, web_link, triage_json, urgency, client_matter, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(m.id, user.id, m.receivedDateTime || now, "ShowingTime", agShowSender(m), agClip(m.subject, 200) || "(no subject)", null, agShowN(m.conversationId), agShowN(m.webLink), JSON.stringify({ who: "ShowingTime", what: "Read by NRG Agent for the showing log", next_step: "" }), "none", 0, "done", now, now).run();
  /* deferUntil: undefined = a real try (counts toward mail_tries); null or an ISO time = a budget deferral, which never uses up the retry budget (S10) */
  const fail = async function(status, note, deferUntil, taskNotes) {
    const row = await env.DB.prepare("SELECT tries FROM ag_showing_mail WHERE mail_id = ? AND user_id = ?").bind(m.id, user.id).first();
    const tries = ((row && row.tries) || 0) + (deferUntil === undefined ? 1 : 0), final = status === "pending" && tries >= AG_SHOW_CAPS.mail_tries ? "failed" : status;
    await env.DB.prepare("UPDATE ag_showing_mail SET status = ?, tries = ?, note = ?, retry_after = ?, updated_at = ? WHERE mail_id = ? AND user_id = ?").bind(final, tries, agClip(note, 200), deferUntil || null, agNow(), m.id, user.id).run();
    if (final === "failed" || final === "review") await agShowTask(env, user.id, "showing:" + m.id, "Check this ShowingTime email" + (subjectText ? ": \"" + agClip(subjectText, 80) + "\"" : receivedAt ? " from " + agShowDayText(new Date(receivedAt).getTime()) : ""), taskNotes || "It looks like a showing notice, but I couldn't read all of it. If it's a showing on one of your listings, open the email and add the showing yourself.");
    return { status: final, note: note };
  };
  /* S17: any exception from here on (flags, Graph, budget, model, verifier, state machine, D1) leaves the email pending for the retry queue, never lost */
  try {
    const flags = await agShowTenantFlags(env, tenant.id);
    const run = opts.run || { calls: 0 };
    let body;
    try { body = await agShowFetchBody(env, tenant, user, m.id); } catch (e) { return await fail("pending", "graph: " + String(e && e.message || e)); }
    const auth = agShowAuth(body.headers);
    if (auth.state === "fail") return await fail("review", "sender not authenticated (" + auth.why + ")");
    await env.DB.prepare("UPDATE ag_showing_mail SET auth = ? WHERE mail_id = ? AND user_id = ?").bind(auth.state, m.id, user.id).run();
    const content = "From: " + agShowSender(m) + "\nSubject: " + (m.subject || body.subject || "") + "\nReceived: " + (m.receivedDateTime || body.received || "") + "\n\n" + body.text + "\n\nLinks:\n" + body.links.mailto.map(function(e) { return "mailto:" + e; }).concat(body.links.tel.map(function(t) { return "tel:" + t; })).join("\n");
    const res = await agShowModel(env, user, run, "showing_parse", AG_SHOW_PARSE_MODEL, AG_SHOW_PARSE_SYSTEM, content, 700);
    if (res.refused) return await fail("pending", "deferred: budget (" + res.reason + ")", res.reason === "run_cap" ? null : agShowIso((Math.floor(nowMs / 86400000) + 1) * 86400000));
    if (res.error) return await fail("pending", "model: " + res.error);
    const ext = agShowSchemaClean(res.json);
    if (!ext) return await fail("pending", "schema");
    /* nit 8: the mailbox's own address (the Outlook connection's account) is never taken as the agent's, even when it differs from the login email */
    const ownEmails = [user.email].concat(opts.ownEmails || []);
    try { const conn = typeof agConnectionGet === "function" ? await agConnectionGet(env, tenant, user, "microsoft") : null; if (conn && conn.account) ownEmails.push(conn.account); } catch (e) { /* the login email still applies */ }
    const chk = agShowVerify(ext, body, { ownEmails: ownEmails, received: receivedAt || body.received, subject: subjectText || body.subject, sellers: await agShowSellerContacts(env, user.id) });
    await env.DB.prepare("UPDATE ag_showing_mail SET event_type = ?, parsed_json = ?, verified = ?, tries = tries + 1, updated_at = ? WHERE mail_id = ? AND user_id = ?").bind(chk.v.event_type, JSON.stringify({ v: chk.v, problems: chk.problems }), chk.needs_review ? 0 : 1, agNow(), m.id, user.id).run();
    if (chk.needs_review) return Object.assign(await fail("review", chk.problems.join("; ") || "address or time missing"), { verified: chk.v });
    const r = await agShowApplyEvent(env, tenant, user, chk.v, { mail_id: m.id, auth: auth.state }, nowMs, flags);
    if (r.conflict) return Object.assign(await fail("review", r.problem, undefined, "It could be a second showing or a change to one I already have (" + r.problem + "), so I didn't guess. Open the email and add or fix the showing yourself."), { verified: chk.v, conflict: true });
    const problems = chk.problems.concat(r.problem ? [r.problem] : []);
    await env.DB.prepare("UPDATE ag_showing_mail SET status = ?, showing_id = ?, note = ?, updated_at = ? WHERE mail_id = ? AND user_id = ?").bind(r.unmatched ? "unmatched" : "parsed", agShowN(r.showing_id), agShowN(problems.join("; ")), agNow(), m.id, user.id).run();
    if (r.unmatched) await agShowTask(env, user.id, "showing:" + m.id, "ShowingTime notice (" + chk.v.event_type.replace("_", " ") + ") for " + (chk.v.listing.address || "a listing") + " doesn't match a showing I have", "Open the email and, if it's a showing on your listing, add it yourself.");
    return Object.assign({}, r, { status: r.unmatched ? "unmatched" : "parsed", showing_status: r.status || null, verified: chk.v, problems: problems, shadow: flags.shadow });
  } catch (e) {
    await agLog(env, user.id, "showings_error", agClip(String(e && e.message || e), 200));
    return await fail("pending", "error: " + agClip(String(e && e.message || e), 160));
  }
}
/* Mail-sync hook: takes the ShowingTime messages out of the fresh list (handled here, never triaged), checks the rest for replies and opt-outs, returns the rest. */
async function agShowTakeMail(env, tenant, user, fresh, out, opts) {
  await agShowEnsureTables(env);
  const flags = await agShowTenantFlags(env, tenant.id), rest = [], run = { calls: 0 };
  for (let i = 0; i < fresh.length; i++) {
    const m = fresh[i];
    if (agShowIsCandidate(m, flags.senders)) {
      try { const r = await agShowHandleMail(env, tenant, user, m, Object.assign({ run: run }, opts || {})); if (out && r.status === "parsed") out.showings = (out.showings || 0) + 1; }
      catch (e) { await agLog(env, user.id, "showings_error", agClip(String(e && e.message || e), 200)); }
      continue;
    }
    try { await agShowNoteReply(env, tenant, user, m, opts, run); } catch (e) { /* reply matching never blocks the sync */ }
    rest.push(m);
  }
  return rest;
}
/* Replies (S1 + S6, QA 2026-11-24). A message counts as a showing agent's reply only when it is in the note's own thread: same sender, subject
   "Re: Showing Feedback – <address>" (or the older "Re: Your thoughts on <address>?", or the conversation an earlier reply was matched in), received after the note was sent and within 14 days.
   Auto-replies never count: they don't stop the reminder and are never quoted. The reply's own words, with the signature, phone numbers, emails and links
   cut, become the showing's feedback only when the result is clearly plain feedback; anything else is a "check this reply" line for the agent, never a
   quote to the seller. A seller's "stop reports" counts only in a weekly-report thread. Every opt-out leaves a Today line. */
function agShowNoteThread(s, m, subjNorm) {
  const a = agShowNorm(agShowShort(s.address));
  /* "Showing Feedback – <address>" (Narges's subject, 2026-11-29; the dash is normalised to "-") or the older "Your thoughts on <address>?" (drafts made before) */
  const inThread = (!!a && (subjNorm.indexOf("showing feedback - " + a) === 0 || subjNorm.indexOf("your thoughts on " + a) === 0)) || (!!m.conversationId && s.reply_conv_id === m.conversationId);
  const sent = Date.parse(s.feedback_sent_at || ""), got = Date.parse(m.receivedDateTime || "");
  return inThread && !(isFinite(sent) && isFinite(got) && got < sent);
}
/* S1: the reply's own copy, read by the module itself (subject, the new part of the body, and the headers Auto-Submitted / X-Auto-Response-Suppress /
   Precedence, which the inbox list does not select), so header detection works whatever agMailSync selects. null when Graph can't be reached. */
async function agShowFetchReply(env, tenant, user, mailId) {
  const full = await agGraph(env, tenant, user, "/me/messages/" + encodeURIComponent(mailId) + "?$select=subject,from,receivedDateTime,uniqueBody,body,internetMessageHeaders");
  if (!full) return null;
  const part = full.uniqueBody && full.uniqueBody.content ? full.uniqueBody.content : full.body && full.body.content || "";
  return { subject: full.subject || "", text: agShowParseHtml(part).text, headers: Array.isArray(full.internetMessageHeaders) ? full.internetMessageHeaders : [] };
}
function agShowReplyClean(j) {
  if (!j || typeof j !== "object") return null;
  return { kind: AG_SHOW_REPLY_KINDS.indexOf(j.kind) >= 0 ? j.kind : "other", about: (Array.isArray(j.about) ? j.about : []).filter(function(x, i, a) { return ["home", "price", "interest"].indexOf(x) >= 0 && a.indexOf(x) === i; }), quote: agShowStr(j.quote, 600), language: ["en", "fr", "other"].indexOf(j.language) >= 0 ? j.language : "other" };
}
/* the code half of the default-deny decision. Pre-check (no model needed): away, unsure, request -> { why, away }; null = ask the model. */
function agShowReplyPrecheck(cleanText) {
  const t = String(cleanText || "").replace(/\s+/g, " ").trim(), n = agShowNorm(t);
  if (AG_SHOW_REPLY_AWAY_RE.test(n) || AG_SHOW_AUTO_BODY_RE.test(n)) return { why: "it looks like an away or automatic message", away: true };
  if (!t || agShowCleanQuote(t).unsure) return { why: "it may hold contact details, a question or something other than feedback" };
  if (AG_SHOW_REPLY_REQUEST_RE.test(n)) return { why: "it asks for something (documents, information or a call) rather than giving feedback" };
  return null;
}
/* { quote } only when the pre-check passes AND the model reading AND the quote checks agree; else { why, away } */
function agShowReplyDecide(cleanText, rd, ctx) {
  const t = String(cleanText || "").replace(/\s+/g, " ").trim(), pre = agShowReplyPrecheck(t);
  if (pre) return pre;
  if (rd && (rd.kind === "out_of_office" || rd.kind === "auto_reply")) return { why: "it looks like an away or automatic message", away: true };
  if (!rd) return { why: "I couldn't read it carefully just now" };
  if (rd.kind !== "feedback" || !rd.about.length || !rd.quote || (rd.language !== "en" && rd.language !== "fr")) return { why: "it doesn't read as the buyers' opinion of the home, the price or their interest" };
  const q = rd.quote.replace(/\s+/g, " ").trim();
  if (t.indexOf(q) < 0) return { why: "the words to quote aren't the agent's own" };
  if (!AG_SHOW_REPLY_OPINION_RE.test(agShowNorm(q)) || agShowCleanQuote(q).unsure) return { why: "it doesn't read as the buyers' opinion of the home, the price or their interest" };
  /* QA final pass S1: every quoted sentence must itself be an opinion (a sentence about financing, another sale or anything else is left out), and
     no person's name other than the showing agent's may reach the seller. A greeting's name ("Hi Narges,", "Thanks, Narges.") is removed; a name inside
     an opinion sentence ("John loved the kitchen") can't be removed safely, so the reply goes to the agent as "check this reply" instead. */
  const kept = [];
  const sentences = q.split(/(?<=[.!?;])\s+/).filter(Boolean);
  for (let i = 0; i < sentences.length; i++) {
    const sn = agShowStripVocative(sentences[i], ctx);
    if (!sn) continue;
    if (!AG_SHOW_REPLY_OPINION_RE.test(agShowNorm(sn)) || AG_SHOW_REPLY_REQUEST_RE.test(agShowNorm(sn))) continue;
    if (agShowQuoteNames(sn, ctx).length) return { why: "it names someone other than the agent, and I won't pass names on to your sellers" };
    kept.push(sn);
  }
  if (!kept.length) return { why: "it doesn't read as the buyers' opinion of the home, the price or their interest" };
  return { quote: kept.join(" ") };
}
/* words that may start a sentence or appear capitalised in feedback without being a person's name (English and French) */
const AG_SHOW_QUOTE_WORDS = ["I", "I'm", "I've", "I'd", "They", "They're", "They've", "The", "This", "That", "These", "Those", "It", "It's", "My", "Our", "We", "We're", "Their", "Them", "She", "He", "Her", "His", "Clients", "Client", "Buyers", "Buyer", "Both", "Overall", "Nice", "Great", "Lovely", "Beautiful", "Loved", "Liked", "Thanks", "Thank", "Hi", "Hello", "Hey", "Unfortunately", "However", "But", "And", "Also", "Just", "Not", "No", "Yes", "Price", "Pricing", "Kitchen", "Home", "House", "Location", "Layout", "Basement", "Yard", "Backyard", "Too", "Very", "Really", "Quite", "A", "An", "As", "So", "If", "When", "Good", "Bright", "Spacious", "Small", "Big", "Large", "Dated", "Clean", "Interested", "Interest", "Second", "Feedback", "Mes", "Ils", "Elles", "Le", "La", "Les", "Leur", "Leurs", "Nos", "Notre", "Mon", "Ma", "Merci", "Bonjour", "Très", "Trop", "Belle", "Beau", "Cuisine", "Prix", "Maison", "Mais", "Et", "Une", "Un", "Des", "Ce", "Cette", "Il", "Elle", "Nous", "Vous", "Je", "J'ai", "Ottawa", "MLS", "REALTOR"].concat(AG_SHOW_WEEKDAYS, AG_SHOW_MONTHS);
const AG_SHOW_NAME_VERB_RE = /^(and|&|et|loved|liked|thought|felt|said|says|wants|wanted|was|is|really|did|didn't|does|doesn't|will|would|may|might|has|had|found|aime|a|ont|trouve)$/i;
function agShowAgentNameParts(ctx) { return String(ctx && ctx.agentName || "").split(/\s+/).filter(Boolean).map(function(w) { return w.toLowerCase(); }); }
/* "Hi Narges, they loved it." -> "they loved it." ; "Narges, they loved it." -> "they loved it." (only at the start of the reply's sentence) */
function agShowStripVocative(sn, ctx) {
  let t = String(sn || "").trim();
  t = t.replace(/^(hi|hello|hey|thanks|thank you|merci|bonjour)\s*,?\s+([A-ZÀ-Þ][a-zà-ÿ'’-]+)(\s+[A-ZÀ-Þ][a-zà-ÿ'’-]+)?\s*[,.!-]\s*/i, "");
  t = t.replace(/^([A-ZÀ-Þ][a-zà-ÿ'’-]+)\s*,\s+(?=[a-z])/, function(m, w) { return AG_SHOW_QUOTE_WORDS.indexOf(w) >= 0 ? m : ""; });
  t = t.replace(/^(hi|hello|hey|thanks|thank you|merci|bonjour)\s*[,.!-]\s*/i, "");
  return t.trim();
}
/* person-like names in one sentence: a capitalised word that isn't a known word or the showing agent's own name; at the start of the sentence only
   when another capitalised word, "and" + a name, or a verb ("John loved") follows */
function agShowQuoteNames(sn, ctx) {
  const own = agShowAgentNameParts(ctx), toks = String(sn || "").split(/\s+/).map(function(w) { return w.replace(/^[("'“‘]+|[)"'”’.,;:!?]+$/g, ""); }).filter(Boolean), out = [];
  const isCap = function(w) { return /^[A-ZÀ-Þ][a-zà-ÿ'’-]*$/.test(w) || /^[A-ZÀ-Þ]{2,}$/.test(w); };
  const plain = function(w) { return AG_SHOW_QUOTE_WORDS.indexOf(w) >= 0 || AG_SHOW_NAME_ALLOW.indexOf(w) >= 0 || own.indexOf(w.toLowerCase()) >= 0; };
  toks.forEach(function(w, i) {
    if (!isCap(w) || plain(w)) return;
    if (i > 0) { out.push(w); return; }
    const n1 = toks[1] || "", n2 = toks[2] || "";
    if (isCap(n1) && !plain(n1) || (/^(and|&|et)$/i.test(n1) && isCap(n2)) || AG_SHOW_NAME_VERB_RE.test(n1)) out.push(w);
  });
  return out;
}
async function agShowReadReply(env, user, run, text, address) {
  const res = await agShowModel(env, user, run, "showing_reply", AG_SHOW_REPLY_MODEL, AG_SHOW_REPLY_SYSTEM, JSON.stringify({ address: address, reply: agClip(text, 1500) }), 250);
  return res.json ? agShowReplyClean(res.json) : null;
}
async function agShowNoteReply(env, tenant, user, m, opts, run) {
  const addr = agShowSender(m);
  if (!addr) return null;
  const nowMs = agShowNowMs(opts), nowIso = agShowIso(nowMs), out = {};
  const subjNorm = agShowNorm(agShowSubjectPart(m.subject)), autoList = agShowIsAutoReply(m);
  const shown = ((await env.DB.prepare("SELECT * FROM ag_showings WHERE user_id = ? AND lower(agent_email) = ? AND feedback_state = 'sent' AND feedback_sent_at >= ? ORDER BY feedback_sent_at DESC LIMIT 5").bind(user.id, addr, agShowIso(nowMs - AG_SHOW_CAPS.reply_window_d * 86400000)).all()).results) || [];
  const thread = shown.filter(function(s) { return agShowNoteThread(s, m, subjNorm); });
  if (thread.length) {
    let full = null;
    try { full = tenant ? await agShowFetchReply(env, tenant, user, m.id) : null; } catch (e) { await agLog(env, user.id, "showing_reply_fetch", agClip(String(e && e.message || e), 160)); }
    const mm = full ? Object.assign({}, m, { subject: full.subject || m.subject, bodyPreview: full.text || m.bodyPreview, internetMessageHeaders: full.headers }) : m;
    const words = agShowReplyPart(mm.bodyPreview);
    out.fetched = !!full;
    if (agShowIsAutoReply(mm)) { out.auto_reply = true; await agLog(env, user.id, "showing_auto_reply", agShowShort(thread[0].address) + " from " + addr); return out; }
    const optOut = agShowIsOptOut(mm.subject, mm.bodyPreview, "agent");
    let decision = null;
    if (optOut) {
      await env.DB.prepare("UPDATE ag_showing_agents SET opted_out_at = COALESCE(opted_out_at, ?) WHERE user_id = ? AND email = ?").bind(nowIso, user.id, addr).run();
      out.agent_opt_out = true;
      const who = thread[0].agent_name || addr;
      await agShowTask(env, user.id, "showoptout:agent:" + addr, who + " asked for no more feedback notes.", "Their reply about " + agShowShort(thread[0].address) + ": \"" + agClip(words, 200) + "\". I won't draft notes or reminders to " + addr + " again. If that isn't what they meant, tap Undo.");
      await agLog(env, user.id, "showing_agent_optout", addr);
    } else {
      const clean = agShowCleanQuote(mm.bodyPreview).text;
      /* the model is asked only when the code pre-check leaves a chance it is feedback (an away message or a request never costs a call) */
      const pre = agShowReplyPrecheck(clean), rd = pre ? null : await agShowReadReply(env, user, run || (opts && opts.run) || null, clean, agShowShort(thread[0].address));
      decision = pre || agShowReplyDecide(clean, rd, { agentName: thread[0].agent_name || "" });
      out.reply_kind = rd ? rd.kind : null;
    }
    const quote = decision && decision.quote ? agClip(decision.quote, 600) : null;
    if (decision && decision.away) {
      /* an away message is not a reply: the reminder stays due, nothing is quoted, the agent sees it once */
      out.away = true;
      await agShowTask(env, user.id, "showreply:" + thread[0].id, "Check " + (thread[0].agent_name || addr) + "'s reply about " + agShowShort(thread[0].address) + ": it looks like an away message.", "I didn't add it to the seller report and the follow-up reminder is still on. Their words: \"" + agClip(words, 300) + "\".");
      return out;
    }
    for (let i = 0; i < thread.length; i++) {
      const s = thread[i], first = i === 0 && !!quote;
      await env.DB.prepare("UPDATE ag_showings SET replied_at = COALESCE(replied_at, ?), reply_conv_id = COALESCE(reply_conv_id, ?), feedback_text = CASE WHEN feedback_text IS NULL AND ? = 1 THEN ? ELSE feedback_text END, feedback_source = CASE WHEN feedback_source IS NULL AND ? = 1 THEN 'reply' ELSE feedback_source END, feedback_at = CASE WHEN feedback_at IS NULL AND ? = 1 THEN ? ELSE feedback_at END, reminder_state = CASE WHEN reminder_state IN ('due','none') THEN 'skipped' ELSE reminder_state END, updated_at = ? WHERE id = ? AND user_id = ?")
        .bind(nowIso, agShowN(m.conversationId), first ? 1 : 0, agShowN(quote), first ? 1 : 0, first ? 1 : 0, nowIso, agNow(), s.id, user.id).run();
      if (s.reminder_state === "drafted") await agShowDismissApproval(env, s.reminder_approval_id);
    }
    if (!optOut && !quote) { out.check_reply = true; await agShowTask(env, user.id, "showreply:" + thread[0].id, "Check " + (thread[0].agent_name || addr) + "'s reply about " + agShowShort(thread[0].address) + ": is it feedback for your sellers?", "I didn't add it to the seller report because " + (decision && decision.why || "I couldn't tell it was feedback") + ". Their words: \"" + agClip(words, 300) + "\". If it's feedback, add it to the showing yourself."); }
    out.agent_reply = thread.length;
    if (quote) out.quoted = true;
  }
  /* seller opt-outs (S6 + N1): a careful "stop the reports" match from a seller of a switched-on listing (a report recipient or the listing's client), in a
     weekly-report thread OR in a fresh email. It turns that seller's reports off and leaves a Today line with their words. When the subject names one of
     their listings, only that one. */
  if (!autoList && agShowIsOptOut(m.subject, m.bodyPreview, "seller")) {
    const ls = ((await env.DB.prepare("SELECT l.*, c.email AS client_email, c.name AS client_name FROM ag_seller_listings l LEFT JOIN ag_clients c ON c.id = l.client_id AND c.user_id = l.user_id WHERE l.user_id = ? AND l.report_mode <> 'off' AND l.status <> 'ignored'").bind(user.id).all()).results) || [];
    const mine = ls.filter(function(l) { return agShowJson(l.report_to, []).concat(l.client_email ? [String(l.client_email).toLowerCase()] : []).indexOf(addr) >= 0; });
    const named = mine.filter(function(l) { const a = agShowNorm(agShowShort(l.address)); return !!a && subjNorm.indexOf(a) >= 0; });
    const pick = named.length ? named : mine;
    for (let i = 0; i < pick.length; i++) {
      const reportThread = subjNorm.indexOf(agShowNorm(agShowShort(pick[i].address)) + ": your weekly update") === 0;
      await agShowSellerOptOut(env, user.id, pick[i], reportThread ? "reply" : "email", nowIso, addr, agShowReplyPart(m.bodyPreview));
      out.seller_opt_out = (out.seller_opt_out || 0) + 1;
    }
  }
  return out;
}
/* S4 + S6: one place for a seller's opt-out (reply or link): reports off, opted_out_at kept until the agent confirms a restart, a Today line for the agent */
async function agShowSellerOptOut(env, userId, l, how, nowIso, addr, words) {
  await env.DB.prepare("UPDATE ag_seller_listings SET report_mode = 'off', opted_out_at = COALESCE(opted_out_at, ?), opt_out_by = COALESCE(opt_out_by, ?), consent_note = ?, updated_at = ? WHERE id = ? AND user_id = ?").bind(nowIso, how, "Reports stopped by the seller " + (how === "link" ? "with the unsubscribe link" : how === "email" ? "by email" : "by reply" + (addr ? " (" + addr + ")" : "")) + " on " + nowIso.slice(0, 10), agNow(), l.id, userId).run();
  await agShowTask(env, userId, "showoptout:seller:" + l.id, (l.client_name || "Your seller") + " asked to stop the weekly reports for " + agShowShort(l.address) + ". They're off.", (words ? (how === "email" ? "Their email: \"" : "Their reply: \"") + agClip(words, 200) + "\". " : "They used the unsubscribe link in the report. ") + "Feedback notes to showing agents carry on. If they didn't mean it, turn the reports back on from the listing; you'll be asked to confirm the seller wants them.");
  await agLog(env, userId, "seller_report_optout", l.address + " by " + how);
}

/* ---------- F1 drafting: Narges's fixed text (spec §4), no model call ---------- */
/* Hi {first}, (or a neutral "Hello," with no first name) + her paragraph + Roozbeh's disclosure + the CASL opt-out + "Thank you!". Her "{{listing_agent_name}}"
   line is left out when the agent has an email signature (agMailSend appends it, so the name would show twice); without a signature the agent's name is the sign-off. */
function agShowGreeting(first) { return first ? "Hi " + first + "," : "Hello,"; }
function agShowSignOff(f) { return "Thank you!" + (f.sign ? "\n" + f.sign : ""); }
function agShowNoteSubject(address) { return "Showing Feedback – " + address; }
function agShowNoteBody(f) {
  return agShowGreeting(f.first) + "\n\nI hope your showing at " + f.address + " went well. I would really appreciate any feedback from you or your clients and would love to know if they have any further interest in the property.\n\n" + AG_SHOW_DISCLOSURE_LINE + " " + AG_SHOW_AGENT_OPTOUT_LINE + "\n\n" + agShowSignOff(f);
}
function agShowReminderBody(f) {
  return agShowGreeting(f.first) + "\n\nJust following up to see if you have any feedback from your showing at " + f.address + ". I would really appreciate your thoughts when you have a chance.\n\n" + AG_SHOW_DISCLOSURE_LINE + " " + AG_SHOW_AGENT_OPTOUT_LINE + "\n\n" + agShowSignOff(f);
}
/* the name line under "Thank you!": null when the agent's Outlook signature will be appended at send (agMailHtml -> agSignatureHtml) */
function agShowSignName(tenant, user) {
  let sig = "";
  try { sig = typeof agSignatureHtml === "function" ? String(agSignatureHtml(tenant, user) || "") : ""; } catch (e) { sig = ""; }
  return sig.trim() ? null : (String(user && user.name || "").trim() || null);
}
async function agShowInsertApproval(env, user, a) {
  const r = await env.DB.prepare("INSERT INTO ag_approvals (user_id, kind, to_addr, subject, body, context, client_id, lead_source, status, auto, attach_json, ref_kind, ref_id, send_after, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(user.id, "email", agShowN(a.to), a.subject, a.body, agShowN(a.context), agShowN(a.client_id), a.source, "waiting", 0, agShowN(a.attach_json), a.ref_kind, a.ref_id, agShowN(a.send_after), agNow(), agNow()).run();
  return r.meta.last_row_id;
}
/* REPORT LOCK: a seller report never sends on its own. It logs the refusal and the draft stays waiting for the tap. */
async function agShowReportAutopilot(env, user, mode, approvalId) {
  if (mode !== "auto") return { sent: false, mode: mode };
  await agLog(env, user.id, "showing_auto_refused", "seller report #" + approvalId + ": weekly reports never send automatically (report lock, Roozbeh 2026-11-29)");
  return { sent: false, locked: true };
}

/* ---------- Feedback autopilot (Roozbeh 2026-11-29) ----------
   agShowAutoGate re-reads everything from D1 and returns null when ALL conditions hold, else the first reason (logged; the draft stays waiting):
     report_lock         the approval is not a feedback note / reminder (a seller report can never get here)
     shadow              (a) the tenant is in shadow mode
     not_validated       (b) the owner has not set feedback_auto_validated (POST /api/showings/auto-feedback with confirm: true)
     listing_not_auto    (c) the listing's feedback_mode is not 'auto' (or the listing is off, paused or ended)
     recipient_unverified    the address is not the one printed in a verified ShowingTime email for this showing (manual or typed-in addresses never auto-send)
     sender_unauthenticated  a ShowingTime email on this showing lacked a passing topmost Authentication-Results (DKIM by showingtime.com + From) (QA A3)
     state_changed       re-read just before sending: cancelled, rescheduled (draft superseded), feedback or a reply in, the draft no longer waiting
     opted_out           the buyer's agent said "no thanks"
     quiet_hours         21:00-08:00 Toronto
     late                note: more than 24 h after end + 2 h; reminder: more than 24 h after its due time
     sender_disconnected Outlook is not connected
     no_send_path        the core's agApprovalSend is missing
     run_cap / day_cap   AG_SHOW_CAPS.auto_run per cron run, auto_day per user per UTC day
   agShowAutoSend then reserves send_key = kind:showing:start_at (INSERT OR IGNORE: a duplicate or a retry finds it taken and sends nothing) and sends once.
   Uncertain outcome (a thrown error that is not a clear 4xx refusal, e.g. a timeout): never retried. The send row and the approval become 'check' (off
   Today's send list, so no tap can send it twice) and a Today line asks the agent to look in Sent Items (spec §6 reconciliation, done by a person). */
async function agShowAutoGate(env, tenant, user, kind, showingId, approvalId, nowMs, run) {
  const a = await env.DB.prepare("SELECT * FROM ag_approvals WHERE id = ? AND user_id = ?").bind(approvalId, user.id).first();
  if (!a || (kind !== "note" && kind !== "reminder") || a.lead_source !== (kind === "note" ? "showing_feedback" : "showing_reminder") || a.ref_kind !== "showing" || a.ref_id !== showingId) return { reason: "report_lock" };
  const flags = await agShowTenantFlags(env, tenant ? tenant.id : null);
  if (flags.shadow) return { reason: "shadow" };
  if (!flags.feedback_auto_validated) return { reason: "not_validated" };
  const s = await agShowRow(env, user.id, showingId);
  const listing = s && s.listing_id ? await agShowListingById(env, user.id, s.listing_id) : null;
  if (!s || !listing || listing.feedback_mode !== "auto" || !agShowListingLive(listing, nowMs)) return { reason: "listing_not_auto" };
  if (s.source !== "showingtime" || s.agent_email_src !== "email" || !s.agent_email || String(a.to_addr || "").toLowerCase() !== String(s.agent_email).toLowerCase()) return { reason: "recipient_unverified" };
  /* QA A3: every ShowingTime email on this showing passed the receiving server's own DKIM + From check (agShowAuth); missing or unclear = a draft for a tap only */
  if (s.sender_auth !== "pass") return { reason: "sender_unauthenticated" };
  const mine = kind === "note" ? s.feedback_state === "drafted" && s.feedback_approval_id === a.id : s.reminder_state === "drafted" && s.reminder_approval_id === a.id;
  if (a.status !== "waiting" || s.status !== "confirmed" || s.role !== "listing_agent" || s.feedback_at || (kind === "reminder" && s.replied_at) || !mine) return { reason: "state_changed" };
  if (await agShowOptedOut(env, user.id, s.agent_email)) return { reason: "opted_out" };
  if (agShowInQuiet(nowMs)) return { reason: "quiet_hours" };
  const startMs = new Date(s.start_at).getTime(), endMs = s.end_at ? new Date(s.end_at).getTime() : startMs + AG_SHOW_CAPS.default_len_min * 60000;
  const dueMs = kind === "note" ? endMs + AG_SHOW_CAPS.delay_min * 60000 : Date.parse(s.reminder_due_at || "");
  if (!isFinite(dueMs) || nowMs - dueMs > AG_SHOW_CAPS.late_skip_h * 3600000) return { reason: "late" };
  let conn = null;
  try { conn = typeof agConnectionGet === "function" ? await agConnectionGet(env, tenant, user, "microsoft") : null; } catch (e) { conn = null; }
  if (!conn) return { reason: "sender_disconnected" };
  if (typeof agApprovalSend !== "function") return { reason: "no_send_path" };
  if (run && (run.auto || 0) >= AG_SHOW_CAPS.auto_run) return { reason: "run_cap" };
  const n = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_showing_sends WHERE user_id = ? AND created_at >= ?").bind(user.id, agShowIso(nowMs).slice(0, 10) + "T00:00:00.000Z").first();
  if (n && n.c >= AG_SHOW_CAPS.auto_day) return { reason: "day_cap" };
  return { ok: true, s: s, a: a, key: kind + ":" + s.id + ":" + s.start_at };
}
async function agShowAutoSend(env, tenant, user, kind, showingId, approvalId, nowMs, run) {
  const g = await agShowAutoGate(env, tenant, user, kind, showingId, approvalId, nowMs, run);
  const what = (kind === "reminder" ? "feedback reminder" : "feedback note") + " #" + approvalId;
  if (!g.ok) { await agLog(env, user.id, "showing_auto_held", what + ": " + g.reason); return { sent: false, held: g.reason }; }
  const nowIso = agShowIso(nowMs);
  const ins = await env.DB.prepare("INSERT OR IGNORE INTO ag_showing_sends (send_key, user_id, showing_id, kind, approval_id, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)").bind(g.key, user.id, showingId, kind, approvalId, "reserved", nowIso, nowIso).run();
  if (!(ins.meta && ins.meta.changes)) { await agLog(env, user.id, "showing_auto_held", what + ": duplicate (" + g.key + " already used)"); return { sent: false, held: "duplicate" }; }
  if (run) run.auto = (run.auto || 0) + 1;
  const mark = async function(status, note) { await env.DB.prepare("UPDATE ag_showing_sends SET status = ?, note = ?, updated_at = ? WHERE send_key = ?").bind(status, agShowN(agClip(note, 200)), agNow(), g.key).run(); };
  const who = (g.s.agent_name || "the buyer's agent") + " (" + g.s.agent_email + ")", addr = agShowShort(g.s.address);
  /* QA A1: claim the draft atomically ('waiting' -> 'sending') before sending; a tap or a second run that got there first wins and nothing is sent here.
     The core's agApprovalSend (hook H17) is told the claim is held, and itself claims on a tap, so the same draft can never go twice. */
  const claim = await env.DB.prepare("UPDATE ag_approvals SET status = 'sending', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'waiting'").bind(agShowIso(nowMs), approvalId, user.id).run();
  if (!(claim.meta && claim.meta.changes === 1)) { await mark("not_sent", "draft claimed elsewhere"); await agLog(env, user.id, "showing_auto_held", what + ": claimed (a tap or another run is sending it)"); return { sent: false, held: "claimed" }; }
  const release = async function() { await env.DB.prepare("UPDATE ag_approvals SET status = 'waiting', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'sending'").bind(agNow(), approvalId, user.id).run(); };
  let r = null, err = null, timer = null;
  /* QA A2: a send that does not answer within send_timeout_ms is treated as uncertain (it may have gone): 'check', never retried */
  const timeout = new Promise(function(res, rej) { timer = setTimeout(function() { rej(new Error("send timed out after " + Math.round(AG_SHOW_CAPS.send_timeout_ms / 1000) + " s")); }, AG_SHOW_CAPS.send_timeout_ms); });
  try { r = await Promise.race([agApprovalSend(env, tenant, user, approvalId, true, { claimed: true }), timeout]); } catch (e) { err = e; } finally { if (timer) clearTimeout(timer); }
  if (err) {
    const st = Number(err && err.status) || 0;
    /* QA final pass 3 F1: certainly NOT sent (a 4xx, or no request reached Outlook: not connected, sign-in expired; hook H17/H17b tag it notSent) ->
       back to waiting for a tap, no Sent Items line. Only a timeout or an unclear failure after the request went out becomes 'check' below. */
    const notSent = (st >= 400 && st < 500) || !!(err && err.notSent);
    if (notSent) { await release(); await mark("not_sent", (st ? "refused " + st + ": " : "not sent: ") + String(err.message || err)); await agLog(env, user.id, "showing_auto_failed", what + ": " + (st ? "Outlook refused (" + st + ")" : "not sent (" + agClip(String(err.message || err), 80) + ")") + ", draft left waiting"); return { sent: false, failed: true, status: st || null }; }
    /* uncertain: it may have gone. Never retried; a person checks Sent Items. */
    await mark("check", String(err && err.message || err));
    await env.DB.prepare("UPDATE ag_approvals SET status = 'check', updated_at = ? WHERE id = ? AND user_id = ? AND status IN ('waiting', 'sending')").bind(agNow(), approvalId, user.id).run();
    await env.DB.prepare("UPDATE ag_showings SET " + (kind === "note" ? "feedback_state" : "reminder_state") + " = 'check', updated_at = ? WHERE id = ? AND user_id = ?").bind(agNow(), showingId, user.id).run();
    await agShowTask(env, user.id, "showcheck:" + showingId, "Check your Sent Items: the " + (kind === "reminder" ? "feedback reminder" : "feedback note") + " to " + who + " for " + addr + " may or may not have gone.", "Outlook didn't confirm the automatic send (" + agClip(String(err && err.message || err), 120) + "), so I won't try again. If it isn't in Sent Items, send the agent a note yourself.");
    await agLog(env, user.id, "showing_auto_check", what + ": outcome unknown, not retried");
    return { sent: false, check: true };
  }
  if (!r || r.error) { await release(); await mark("not_sent", r && r.error || "no result"); await agLog(env, user.id, "showing_auto_failed", what + ": " + agClip(r && r.error || "no result", 160) + ", draft left waiting"); return { sent: false, failed: true }; }
  await mark("sent", null);
  /* agApprovalSend already ran agShowApprovalSent (real clock); the instants are restated with this run's clock so the reminder timer is exact */
  if (kind === "note") await env.DB.prepare("UPDATE ag_showings SET feedback_state = 'sent', feedback_sent_at = ?, reminder_due_at = CASE WHEN reminder_state = 'due' THEN ? ELSE reminder_due_at END, updated_at = ? WHERE id = ? AND user_id = ?").bind(nowIso, agShowIso(agShowQuietRoll(nowMs + AG_SHOW_CAPS.reminder_h * 3600000)), agNow(), showingId, user.id).run();
  await agShowTask(env, user.id, "showauto:" + kind + ":" + showingId, "Sent automatically to " + who + ": the " + (kind === "reminder" ? "feedback reminder" : "feedback note") + " for " + addr + ".", "Sent from your Outlook on autopilot (the listing's feedback notes are set to send automatically). Turn it off on the listing any time.");
  await agLog(env, user.id, "showing_auto_sent", what + " to " + g.s.agent_email + " (" + g.key + ")");
  return { sent: true, key: g.key };
}
/* Owner-only setting (b). Turning it ON needs confirm: true AND a verified, confirmed ShowingTime email on this tenant (mail_id, else the newest one):
   the owner states they checked a real one. Turning it OFF needs no confirm and any signed-in user of the tenant may do it. Never reachable from chat. */
async function agShowSetAutoFeedback(env, tenant, user, b) {
  await agShowEnsureTables(env);
  b = b || {};
  if (!tenant || !user) return { error: "Please sign in again.", status: 401 };
  if (typeof b.on !== "boolean") return { error: "Say on: true or on: false.", status: 400 };
  const now = agNow();
  let mailId = null;
  if (b.on) {
    if (!(typeof agIsOwner === "function" && agIsOwner(tenant, user))) return { error: "Only the account owner can switch on automatic feedback notes.", status: 403 };
    if (b.confirm !== true) return { error: "Confirm that you checked a real confirmed ShowingTime email (confirm: true).", needs_confirmation: true, status: 400 };
    const want = b.mail_id ? agClip(String(b.mail_id), 200) : null;
    /* QA final pass 3 F2: the checked email must also have PASSED the sender check (agShowAuth: the receiving server's topmost Authentication-Results,
       dkim=pass by showingtime.com + From showingtime.com). Switching on then proves the check works on this mailbox, or says why it cannot. */
    const sqlFor = function(authed) { return "SELECT m.mail_id FROM ag_showing_mail m JOIN ag_showings s ON s.id = m.showing_id WHERE s.tenant_id = ? AND s.source = 'showingtime' AND m.event_type = 'confirmed' AND m.verified = 1 AND m.status = 'parsed'" + (authed ? " AND m.auth = 'pass'" : "") + (want ? " AND m.mail_id = ?" : "") + " ORDER BY m.created_at DESC LIMIT 1"; };
    const pickMail = async function(authed) { const st = env.DB.prepare(sqlFor(authed)); return await (want ? st.bind(tenant.id, want) : st.bind(tenant.id)).first(); };
    const mail = await pickMail(true);
    if (!mail && await pickMail(false)) return { error: (want ? "That confirmed ShowingTime email" : "The confirmed ShowingTime email I read") + " didn't pass the sender check (Microsoft's report on it doesn't show a valid ShowingTime signature), so automatic feedback notes stay off. Notes still come as drafts for you to send.", needs_auth: true, status: 409 };
    if (!mail) return { error: want ? "That isn't a confirmed ShowingTime email I read and verified for this account." : "No confirmed ShowingTime email has been read and verified for this account yet, so automatic feedback notes stay off.", needs_sample: true, status: 409 };
    mailId = mail.mail_id;
  }
  await env.DB.prepare("INSERT INTO ag_showing_tenants (tenant_id, shadow, feedback_auto_validated, feedback_auto_by, feedback_auto_at, feedback_auto_mail_id, updated_at) VALUES (?,1,?,?,?,?,?) ON CONFLICT(tenant_id) DO UPDATE SET feedback_auto_validated = excluded.feedback_auto_validated, feedback_auto_by = excluded.feedback_auto_by, feedback_auto_at = excluded.feedback_auto_at, feedback_auto_mail_id = excluded.feedback_auto_mail_id, updated_at = excluded.updated_at")
    .bind(tenant.id, b.on ? 1 : 0, user.email || ("user " + user.id), now, mailId, now).run();
  await agLog(env, user.id, "showing_auto_validated", (b.on ? "ON" : "OFF") + " by " + (user.email || "user " + user.id) + (mailId ? " after checking ShowingTime email " + agClip(mailId, 60) : ""));
  const f = await agShowTenantFlags(env, tenant.id);
  return { ok: true, feedback_auto: { validated: f.feedback_auto_validated, by: f.feedback_auto_by, at: f.feedback_auto_at, mail_id: f.feedback_auto_mail_id, shadow: f.shadow, active: f.feedback_auto_validated && !f.shadow } };
}
async function agShowDraftNote(env, tenant, user, s, run, nowMs) {
  const listing = s.listing_id ? await agShowListingById(env, user.id, s.listing_id) : null;
  const mode = listing ? agShowEffectiveMode(listing.feedback_mode) : "off";
  const finish = async function(state, extra) { await env.DB.prepare("UPDATE ag_showings SET feedback_state = ?, parse_note = COALESCE(?, parse_note), updated_at = ? WHERE id = ? AND feedback_state = 'claimed'").bind(state, extra || null, agNow(), s.id).run(); return { state: state, reason: extra }; };
  if (s.status !== "confirmed") return await finish("cancelled", "status " + s.status);
  if (s.feedback_at) return await finish("skipped", "feedback already in");
  if (!listing || !agShowListingLive(listing, nowMs) || mode === "off") return await finish("skipped", "listing off");
  if (await agShowOptedOut(env, user.id, s.agent_email)) return await finish("skipped", "opted out");
  if (!s.agent_email) {
    await agShowTask(env, user.id, "showemail:" + s.id, "Feedback note on hold for " + agShowShort(s.address) + " (" + agShowDayText(new Date(s.start_at).getTime()).slice(0, 3) + " " + agShowTime12(new Date(s.start_at).getTime()) + "): I don't have the agent's email.", "Add " + (s.agent_name || "the agent") + "'s email and I'll draft the feedback note.");
    return await finish("needs_email", "no verified email");
  }
  const startMs = new Date(s.start_at).getTime(), address = agShowShort(s.address);
  const prior = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_showings WHERE user_id = ? AND listing_id = ? AND lower(agent_email) = lower(?) AND id <> ? AND start_at < ? AND start_at >= ? AND status <> 'cancelled'").bind(user.id, listing.id, s.agent_email, s.id, s.start_at, agShowIso(startMs - 7 * 86400000)).first();
  const visits = ((prior && prior.c) || 0) + 1;
  const body = agShowNoteBody({ first: agShowFirst(s.agent_name), address: address, sign: agShowSignName(tenant, user) });
  const context = "Showing of " + address + " by " + (s.agent_name || "the buyer's agent") + (s.agent_brokerage ? " (" + s.agent_brokerage + ")" : "") + ", " + agShowDayShort(startMs) + " " + agShowTime12(startMs) + (visits > 1 ? " · second showing" : "");
  const aid = await agShowInsertApproval(env, user, { to: s.agent_email, subject: agShowNoteSubject(address), body: body, context: context, client_id: null, source: "showing_feedback", ref_kind: "showing", ref_id: s.id });
  const upd = await env.DB.prepare("UPDATE ag_showings SET feedback_state = 'drafted', feedback_approval_id = ?, updated_at = ? WHERE id = ? AND feedback_state = 'claimed'").bind(aid, agNow(), s.id).run();
  if (!(upd.meta && upd.meta.changes)) { await agShowDismissApproval(env, aid); return { state: "superseded" }; } /* cancelled or rescheduled while we were writing */
  const ap = listing.feedback_mode === "auto" ? await agShowAutoSend(env, tenant, user, "note", s.id, aid, nowMs, run) : { sent: false, mode: mode };
  if (!ap.sent && !ap.check && typeof agPushUser === "function" && await agShowPushAllowed(env, tenant, s)) { try { await agPushUser(env, user.id, { title: "NRG Agent", body: "Feedback ask for " + address + " is ready to send.", url: "/?tab=today", tag: "showask-" + s.id, ttl: 6 * 3600 }); } catch (e) { /* push never blocks */ } }
  return { state: ap.sent ? "sent" : "drafted", approval_id: aid, used: "fixed", autopilot: ap };
}
async function agShowDraftReminder(env, tenant, user, s, nowMs, run) {
  const listing = s.listing_id ? await agShowListingById(env, user.id, s.listing_id) : null;
  const finish = async function(state, why) { await env.DB.prepare("UPDATE ag_showings SET reminder_state = ?, parse_note = COALESCE(?, parse_note), updated_at = ? WHERE id = ? AND reminder_state = 'claimed'").bind(state, why || null, agNow(), s.id).run(); return { state: state, reason: why }; };
  if (s.status === "cancelled") return await finish("cancelled", "cancelled");
  if (s.feedback_at || s.replied_at) return await finish("skipped", "feedback or reply in");
  if (!listing || !agShowListingLive(listing, nowMs) || agShowEffectiveMode(listing.feedback_mode) === "off") return await finish("skipped", "listing off");
  if (await agShowOptedOut(env, user.id, s.agent_email)) return await finish("skipped", "opted out");
  if (!s.agent_email) return await finish("skipped", "no email");
  const startMs = new Date(s.start_at).getTime(), address = agShowShort(s.address);
  const body = agShowReminderBody({ first: agShowFirst(s.agent_name), address: address, sign: agShowSignName(tenant, user) });
  const aid = await agShowInsertApproval(env, user, { to: s.agent_email, subject: "Re: " + agShowNoteSubject(address), body: body, context: "Reminder: no feedback yet from " + (s.agent_name || "the buyer's agent") + " on the " + agShowDayShort(startMs) + " showing of " + address, client_id: null, source: "showing_reminder", ref_kind: "showing", ref_id: s.id });
  const upd = await env.DB.prepare("UPDATE ag_showings SET reminder_state = 'drafted', reminder_approval_id = ?, updated_at = ? WHERE id = ? AND reminder_state = 'claimed'").bind(aid, agNow(), s.id).run();
  if (!(upd.meta && upd.meta.changes)) { await agShowDismissApproval(env, aid); return { state: "superseded" }; }
  const ap = listing.feedback_mode === "auto" ? await agShowAutoSend(env, tenant, user, "reminder", s.id, aid, nowMs, run) : { sent: false };
  if (!ap.sent && !ap.check && typeof agPushUser === "function" && await agShowPushAllowed(env, tenant, s)) { try { await agPushUser(env, user.id, { title: "NRG Agent", body: "Two days, no reply on " + address + ". Reminder is ready.", url: "/?tab=today", tag: "showrem-" + s.id, ttl: 6 * 3600 }); } catch (e) { /* push never blocks */ } }
  return { state: ap.sent ? "sent" : "drafted", approval_id: aid, autopilot: ap };
}
/* Hook from agApprovalSend after a successful send (and from the dismiss path): moves the showing / report on. Never sends anything itself. */
async function agShowApprovalSent(env, a, nowMsIn) {
  if (!a || !a.ref_kind || !a.ref_id) return null;
  await agShowEnsureTables(env);
  const nowMs = typeof nowMsIn === "number" ? nowMsIn : Date.now(), nowIso = agShowIso(nowMs);
  if (a.ref_kind === "showing" && a.lead_source === "showing_feedback") {
    const due = agShowIso(agShowQuietRoll(nowMs + AG_SHOW_CAPS.reminder_h * 3600000));
    await env.DB.prepare("UPDATE ag_showings SET feedback_state = 'sent', feedback_sent_at = ?, reminder_state = CASE WHEN reminder_state = 'none' AND feedback_at IS NULL AND replied_at IS NULL THEN 'due' ELSE reminder_state END, reminder_due_at = CASE WHEN reminder_state = 'none' THEN ? ELSE reminder_due_at END, updated_at = ? WHERE id = ? AND user_id = ?").bind(nowIso, due, agNow(), a.ref_id, a.user_id).run();
    return { showing: a.ref_id, reminder_due_at: due };
  }
  if (a.ref_kind === "showing" && a.lead_source === "showing_reminder") { await env.DB.prepare("UPDATE ag_showings SET reminder_state = 'sent', updated_at = ? WHERE id = ? AND user_id = ?").bind(agNow(), a.ref_id, a.user_id).run(); return { showing: a.ref_id, reminder: "sent" }; }
  if (a.ref_kind === "seller_report") { await env.DB.prepare("UPDATE ag_seller_reports SET status = 'sent', sent_at = ?, updated_at = ? WHERE id = ? AND user_id = ?").bind(nowIso, agNow(), a.ref_id, a.user_id).run(); return { report: a.ref_id, status: "sent" }; }
  return null;
}
async function agShowApprovalDismissed(env, a) {
  if (!a || !a.ref_kind || !a.ref_id) return null;
  await agShowEnsureTables(env);
  if (a.ref_kind === "showing" && a.lead_source === "showing_feedback") await env.DB.prepare("UPDATE ag_showings SET feedback_state = 'skipped', updated_at = ? WHERE id = ? AND user_id = ? AND feedback_state = 'drafted'").bind(agNow(), a.ref_id, a.user_id).run();
  if (a.ref_kind === "showing" && a.lead_source === "showing_reminder") await env.DB.prepare("UPDATE ag_showings SET reminder_state = 'skipped', updated_at = ? WHERE id = ? AND user_id = ? AND reminder_state = 'drafted'").bind(agNow(), a.ref_id, a.user_id).run();
  if (a.ref_kind === "seller_report") await env.DB.prepare("UPDATE ag_seller_reports SET status = 'skipped', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'drafted'").bind(agNow(), a.ref_id, a.user_id).run();
  return { ok: true };
}

/* S13 (hooks H13b-H13d): "Edit in chat" turns an approval into a new chat draft card. When that card is sent, the original must leave Today (else it
   can be sent too) and the showing or report it belongs to must move on as if the original went (sent note -> reminder timer and reply matching; report
   -> sent). The core calls agShowReworkCheck(env, user, approvalId, body) just before sending the card: it refuses when the original already went out,
   and for a seller report puts the identification + unsubscribe sentence back if the rewrite lost it. After a successful send it calls
   agShowReworkSent(env, user, approvalId). Both are user-scoped and work for any approval (an original without ref_kind is just dismissed). */
function agShowFooterOf(body) { const b = String(body || ""), i = b.lastIndexOf("You're receiving this weekly report because"); return i >= 0 ? b.slice(i).trim() : null; }
async function agShowReworkCheck(env, user, approvalId, body) {
  await agShowEnsureTables(env);
  const a = await env.DB.prepare("SELECT * FROM ag_approvals WHERE id = ? AND user_id = ?").bind(Number(approvalId) || 0, user.id).first();
  let out = String(body == null ? "" : body);
  if (!a) return { ok: true, body: out, original: null };
  if (a.status === "sent") return { error: "The original draft was already sent, so this version won't go as well." };
  if (a.lead_source === "seller_report") {
    const foot = agShowFooterOf(a.body);
    if (foot && out.indexOf(foot) < 0) out = out.replace(/\s+$/, "") + "\n\n" + foot;
    if (foot && out.length > 8000) out = out.slice(0, 8000 - foot.length - 2).replace(/\s+$/, "") + "\n\n" + foot;
  }
  return { ok: true, body: out, original: { id: a.id, lead_source: a.lead_source, ref_kind: a.ref_kind || null } };
}
async function agShowReworkSent(env, user, approvalId, nowMs) {
  await agShowEnsureTables(env);
  const a = await env.DB.prepare("SELECT * FROM ag_approvals WHERE id = ? AND user_id = ?").bind(Number(approvalId) || 0, user.id).first();
  if (!a || a.status !== "waiting") return null;
  const d = await env.DB.prepare("UPDATE ag_approvals SET status = 'dismissed', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'waiting'").bind(agNow(), a.id, user.id).run();
  if (!(d.meta && d.meta.changes)) return null;
  await agLog(env, user.id, "approval_reworked", "#" + a.id + " sent as an edited version");
  return (await agShowApprovalSent(env, a, nowMs)) || { ok: true };
}

/* ---------- F2: feed + market behind providers ---------- */
/* Competing listings and recent sales need chat 1's sold-date fix and subject/radius helpers. Until then this returns {pending_chat1: true} unless a provider is
   injected (opts.feed = { competing(listing, window), sales(listing, window), subject(listing) }, each returning plain rows). */
/* ---------- F2 feed (plan step 7, 2026-11-24): the default provider on the tenant's MLS® feed, through chat 1's helpers (read only) ----------
   Competing listings: Active, the subject's MLS® district (else within 2 km), the same property type, list price within 15 % either side, listed inside
   the report week. Recent sales: FIRM sales only (status Closed, leases out), reported in the 30 days to the end of the week by SALE date (agSaleDate, never
   the future closing date), same district, type and band, nearest first; only address, MLS®, prices, date and days on market are kept (never a buyer or
   agent name). Subject: the listing's own status, price and days on market, refreshed on the row; a sold subject stops the reports.
   HARD RULE (Rome, 2026-11-24): conditional sales are not reliably in this feed (AG_FEED_PENDING_NOTE), so this provider never asks for, keeps, counts or
   labels Pending / ActiveUnderContract rows, and a Pending subject is NOT a status change. Every helper is checked with typeof: a missing one gives
   pending_chat1, an error gives feed_error; nothing here can crash a report. */
const AG_SHOW_FEED = { band: 0.15, sales_days: 30, km: 2, max_rows: 20, budget: 10 };
function agShowFeedHelpers(opts) {
  if (opts && opts.feed_helpers) return opts.feed_helpers;
  return {
    agFeedConn: typeof agFeedConn === "function" ? agFeedConn : null, agFeedLookup: typeof agFeedLookup === "function" ? agFeedLookup : null,
    agFeedCollect: typeof agFeedCollect === "function" ? agFeedCollect : null, agFeedPasses: typeof agFeedPasses === "function" ? agFeedPasses : null,
    agListingSimple: typeof agListingSimple === "function" ? agListingSimple : null, agSaleDate: typeof agSaleDate === "function" ? agSaleDate : null,
    agListedDate: typeof agListedDate === "function" ? agListedDate : null, agFeedStatusKey: typeof agFeedStatusKey === "function" ? agFeedStatusKey : null,
    agKm: typeof agKm === "function" ? agKm : null, agBoxAround: typeof agBoxAround === "function" ? agBoxAround : null, agFeedPreset: typeof agFeedPreset === "function" ? agFeedPreset : null
  };
}
function agShowFeedTypeWord(subj) {
  const st = String(subj.subtype || ""), txt = String(subj.type || "");
  if (st === "Townhouse") return "townhouse";
  if (subj.cls === "CND") return "condo";
  if (st === "UnimprovedLand") return "land";
  if (/semi/i.test(txt)) return "semi";
  if (st === "SingleFamilyResidence") return "detached";
  if (st === "Duplex" || st === "Triplex") return "multi";
  return "any";
}
function agShowFeedIsFirm(p, h) { const m = (p && p.mls) || {}; const k = h.agFeedStatusKey ? h.agFeedStatusKey(m.status) : /closed|sold/i.test(String(m.status || "")) ? "sold" : "other"; return k === "sold" && !/pend|condition|contract|leas/i.test(String(m.statusText || "") + " " + String(m.status || "")); }
async function agShowFeedDefault(env, tenant, listing, win, opts) {
  const h = agShowFeedHelpers(opts);
  if (!h.agFeedConn || !h.agFeedLookup || !h.agFeedCollect || !h.agFeedPasses || !h.agListingSimple || !h.agSaleDate || !h.agListedDate) return { pending_chat1: true, missing: "helpers" };
  const conn = await h.agFeedConn(env, tenant);
  if (!conn || !conn.credentials) return { pending_chat1: true, missing: "feed" };
  const meta = conn.meta || {}, budget = { spent: 0, max: AG_SHOW_FEED.budget };
  /* 1. the subject listing (QA final pass B3-B5, Rome's rule). Only an EXACT MLS® number match may say anything about the listing itself: its status
     (a sold record stops the reports), its feed price (shown beside the price the agent entered, never written over it) and its days on market. Chat 1's
     lookup also matches on street number and name with the unit dropped, so an address match (or a near MLS® match) is used ONLY to place the
     comparison search (district, type, map point), never to stop, write or print anything about the subject. No MLS® number on the listing: a warning on
     the draft and a Today line asking for it. Any status change on an exact match is a Today line too. */
  const warnings = [], mlsWant = String(listing.mls || "").replace(/\s+/g, "").toUpperCase();
  let subj = null, subject = null, stKey = null;
  if (mlsWant) {
    const look = await h.agFeedLookup(conn, mlsWant, { budget: budget });
    const cands = (look && Array.isArray(look.rows) ? look.rows : []).concat(look && look.row ? [look.row] : []);
    const exact = cands.filter(function(p) { return String(p && p.listingId || "").replace(/\s+/g, "").toUpperCase() === mlsWant; })[0] || null;
    if (exact) {
      subj = h.agListingSimple(exact, meta);
      stKey = h.agFeedStatusKey ? h.agFeedStatusKey(subj.status) : (/closed|sold/i.test(String(subj.status || "")) ? "sold" : "active");
      const st = stKey === "sold" ? "sold" : "active"; /* a feed "pending" is read as active: never a label, never a stop (HARD RULE) */
      subject = { exact: true, mls: mlsWant, status: st, feed_price: st === "sold" ? null : subj.price || null, dom: subj.dom };
      const prev = await env.DB.prepare("SELECT feed_status, feed_price FROM ag_seller_listings WHERE id = ? AND user_id = ?").bind(listing.id, listing.user_id).first();
      await env.DB.prepare("UPDATE ag_seller_listings SET feed_status = ?, feed_price = ?, feed_checked_at = ? WHERE id = ? AND user_id = ?").bind(st, subject.feed_price, agNow(), listing.id, listing.user_id).run();
      if (prev && prev.feed_status && prev.feed_status !== st) await agShowTask(env, listing.user_id, "showstatus:" + listing.id + ":" + st, "The MLS® feed now shows " + agShowShort(listing.address) + " (MLS® " + mlsWant + ") as " + st + ".", st === "sold" ? "Its weekly reports stop. If that's wrong, check the MLS® number on the listing." : "Its weekly reports carry on.");
      if (subject.feed_price && listing.list_price && subject.feed_price !== listing.list_price) await agShowTask(env, listing.user_id, "showprice:" + listing.id + ":" + subject.feed_price, "The MLS® feed lists " + agShowShort(listing.address) + " at " + agShowMoney(subject.feed_price) + "; your listing says " + agShowMoney(listing.list_price) + ".", "The report shows your price with the feed's beside it. Update the listing if the price changed.");
    } else warnings.push("feed_subject_not_found");
  } else {
    warnings.push("feed_no_mls");
    await agShowTask(env, listing.user_id, "showmls:" + listing.id, "Add the MLS® number for " + agShowShort(listing.address) + " so its weekly report can check the listing's own status and price.", "Until then the report uses the price you entered and never stops on its own.");
  }
  /* where to look for comparables: the exact record, else the address match (location only) */
  let loc = subj;
  if (!loc) { const near0 = await h.agFeedLookup(conn, listing.address, { budget: budget }); loc = near0 && near0.row ? h.agListingSimple(near0.row, meta) : null; }
  if (stKey === "sold") return { competing: [], sales: [], subject: subject, warnings: warnings };
  if (!loc) return { competing: [], sales: [], subject: subject, warnings: warnings.concat(["feed_no_area"]) };
  /* 2. the comparison set: same district (OREB "9004 - Kanata - ...") or 2 km, same type, price band */
  const district = (/^(\d{4})\b/.exec(String(loc.area || "")) || [])[1] || null;
  const near = function(p) { const g = p.geo || {}; const km = h.agKm && loc.lat != null ? h.agKm(loc.lat, loc.lng, g.lat, g.lng) : null; return km; };
  const test = function(p) { if (district) return String((p.mls || {}).area || "").indexOf(district) === 0; const km = near(p); return km != null && km <= AG_SHOW_FEED.km; };
  const box = loc.lat != null && h.agBoxAround ? h.agBoxAround(loc.lat, loc.lng, district ? 8 : AG_SHOW_FEED.km) : null;
  const price = listing.list_price || (subject && subject.feed_price) || null, preset = h.agFeedPreset ? h.agFeedPreset(meta) : null;
  const base = { passes: h.agFeedPasses(agShowFeedTypeWord(loc)), box: box, query: preset && preset.query, test: test, min_price: price ? Math.round(price * (1 - AG_SHOW_FEED.band)) : null, max_price: price ? Math.round(price * (1 + AG_SHOW_FEED.band)) : null, sort: "-modified", budget: budget, pages: 3 };
  const fromMs = agShowLocalToUtc(win.from, "00:00"), toMs = agShowLocalToUtc(agShowAddDays(win.to, 1), "00:00"), salesFrom = toMs - AG_SHOW_FEED.sales_days * 86400000;
  const isSubject = function(p) { return (subj && subj.mlsId && String(p.mlsId) === String(subj.mlsId)) || (!!mlsWant && String(p.listingId || "").toUpperCase() === mlsWant); };
  const act = await h.agFeedCollect(conn.credentials, Object.assign({}, base, { statuses: ["Active"], since: fromMs, when: h.agListedDate, stopBefore: fromMs }));
  const sold = await h.agFeedCollect(conn.credentials, Object.assign({}, base, { statuses: ["Closed"], since: salesFrom, when: h.agSaleDate, stopBefore: salesFrom })); /* Closed only: never Pending or ActiveUnderContract */
  const competing = (act.rows || []).filter(function(p) { const t = h.agListedDate(p); return !isSubject(p) && t != null && t >= fromMs && t < toMs; }).map(function(p) { const l = h.agListingSimple(p, meta); return { address: agShowShort(l.address), mls: l.mls, list_price: l.price, beds: l.beds, baths: l.baths, dom: l.dom, listed: l.listed }; })
    .sort(function(a, b) { return String(b.listed || "").localeCompare(String(a.listed || "")) || String(a.mls || "").localeCompare(String(b.mls || "")); });
  const sales = (sold.rows || []).filter(function(p) { const t = h.agSaleDate(p); return !isSubject(p) && agShowFeedIsFirm(p, h) && t != null && t >= salesFrom && t < toMs; }).map(function(p) { const l = h.agListingSimple(p, meta), km = near(p); return { address: agShowShort(l.address), mls: l.mls, sold_price: l.sold_price, list_price: l.price, dom: l.dom, sold_date: l.sold_date, _km: km == null ? 1e9 : km }; })
    .sort(function(a, b) { return (a._km - b._km) || String(b.sold_date || "").localeCompare(String(a.sold_date || "")); }).map(function(x) { delete x._km; return x; });
  if (act.truncated || sold.truncated) warnings.push("feed_truncated"); /* QA final pass nit: a page-budget cut is said on the draft, never read as 'none sold' */
  return { competing: competing.slice(0, AG_SHOW_FEED.max_rows), sales: sales.slice(0, AG_SHOW_FEED.max_rows), subject: subject, warnings: warnings, truncated: !!(act.truncated || sold.truncated) };
}
async function agShowFeedSections(env, tenant, listing, window, opts) {
  const p = opts && opts.feed;
  if (!p) { try { return await agShowFeedDefault(env, tenant, listing, window, opts); } catch (e) { return { error: agClip(String(e && e.message || e), 160) }; } }
  try {
    const competing = p.competing ? (await p.competing(listing, window)) || [] : [];
    const sales = p.sales ? (await p.sales(listing, window)) || [] : [];
    const subject = p.subject ? await p.subject(listing) : null;
    return { competing: competing.slice(0, 20), sales: sales.slice(0, 20), subject: subject || null };
  } catch (e) { return { error: agClip(String(e && e.message || e), 160) }; }
}
/* Market figures: OIH's OREB Market Update through the library bridge (GET /api/nrg-agent/market-update, chat 4 builds it). null when the route is absent
   or anything fails; cached 12 h in D1 app_state on success only. opts.market overrides (tests, other boards later). */
async function agShowMarket(env, tenant, opts) {
  if (opts && opts.market) { try { return (await opts.market(tenant)) || null; } catch (e) { return null; } }
  const key = "ag:market:" + tenant.id;
  if (typeof a5AppStateGet === "function") { const c = await a5AppStateGet(env, key); if (c) { const j = agShowJson(c, null); if (j) return j; } }
  if (typeof agLibRemoteConn !== "function") return null;
  try {
    const remote = await agLibRemoteConn(env, tenant);
    if (!remote) return null;
    const d = await agLibRemoteFetch(remote, "/api/nrg-agent/market-update", false);
    const rec = d && (d.record || d.current || d);
    if (!rec || !rec.stats || !rec.month) return null;
    const out = { month: rec.month, label: rec.label || rec.month, source: rec.source || "OREB", stats: rec.stats, is_default: !!(d.isDefault || rec.isDefault) };
    if (typeof a5AppStateSet === "function") await a5AppStateSet(env, key, JSON.stringify(out), 12 * 3600);
    return out;
  } catch (e) { return null; } /* 404 = the OIH route isn't deployed yet */
}

/* ---------- F2: facts (all numbers in code), narrative (guarded), email + PDF, approval ---------- */
function agShowReportWindow(reportDate) { return { from: agShowAddDays(reportDate, -7), to: agShowAddDays(reportDate, -1), report_date: reportDate, week_key: agShowMonday(reportDate) }; }
async function agShowSellers(env, user, listing) {
  let names = [], emails = [], client = null;
  if (listing.client_id) client = await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ? AND user_id = ?").bind(listing.client_id, user.id).first();
  if (listing.deal_id) {
    try { const ps = ((await env.DB.prepare("SELECT p.* FROM ag_deal_parties p JOIN ag_deals d ON d.id = p.deal_id AND d.user_id = ? WHERE p.deal_id = ? AND p.role IN ('seller', 'co_seller') ORDER BY p.sort, p.id").bind(user.id, listing.deal_id).all()).results) || []; ps.forEach(function(p) { names.push(p.legal_name); if (p.email) emails.push(String(p.email).toLowerCase()); }); } catch (e) { /* parties are optional */ }
  }
  if (!names.length && client) names.push(client.name);
  if (client && client.email) emails.push(String(client.email).toLowerCase());
  const chosen = agShowJson(listing.report_to, []);
  const consentNone = client && client.consent_type === "none";
  const to = (chosen.length ? chosen : emails).filter(function(e, i, a) { return a.indexOf(e) === i && (typeof agEmailOk === "function" ? agEmailOk(e) : /@/.test(e)); });
  const firsts = names.map(agShowFirst).filter(Boolean);
  return { names: names, full: names.join(" and "), first: firsts.length > 1 ? firsts.slice(0, -1).join(", ") + " and " + firsts[firsts.length - 1] : (firsts[0] || "there"), to: consentNone ? [] : to, client: client, consent_none: !!consentNone };
}
async function agShowReportFacts(env, tenant, user, listing, win, opts) {
  const fromMs = agShowLocalToUtc(win.from, "00:00"), toMs = agShowLocalToUtc(agShowAddDays(win.to, 1), "00:00");
  const all = ((await env.DB.prepare("SELECT * FROM ag_showings WHERE user_id = ? AND (listing_id = ? OR (listing_id IS NULL AND address_key = ?)) AND role = 'listing_agent' AND start_at < ? ORDER BY start_at").bind(user.id, listing.id, listing.address_key, agShowIso(toMs)).all()).results) || [];
  const week = all.filter(function(s) { return s.start_at >= agShowIso(fromMs) && s.in_report !== 0; });
  const shown = week.filter(function(s) { return s.status !== "cancelled" && s.status !== "requested" && s.status !== "reschedule_pending"; });
  const cancelled = week.filter(function(s) { return s.status === "cancelled"; }).length;
  const toDate = all.filter(function(s) { return s.status !== "cancelled" && s.status !== "requested" && s.status !== "reschedule_pending" && s.in_report !== 0; }).length;
  const withFb = shown.filter(function(s) { return s.feedback_text; });
  const firstWeek = !(await env.DB.prepare("SELECT id FROM ag_seller_reports WHERE listing_id = ? AND status IN ('drafted', 'sent') AND week_key < ?").bind(listing.id, win.week_key).first());
  const feed = await agShowFeedSections(env, tenant, listing, win, opts);
  const market = await agShowMarket(env, tenant, opts);
  let deal = null; if (listing.deal_id) { try { deal = await env.DB.prepare("SELECT status, price FROM ag_deals WHERE id = ? AND user_id = ?").bind(listing.deal_id, user.id).first(); } catch (e) { deal = null; } }
  const subj = feed && feed.subject ? feed.subject : null;
  /* QA final pass B5: the price the agent entered is never replaced; an exact MLS® match's feed price is shown beside it when they differ. An injected
     provider (tests, older callers) may still pass subject.list_price. Without an exact match nothing from the feed describes the subject. */
  const exactSubj = !!(subj && (subj.exact || subj.list_price != null || subj.dom != null || subj.status));
  const feedPrice = subj ? (subj.feed_price != null ? subj.feed_price : subj.list_price) || null : null;
  const listPrice = listing.list_price || feedPrice || (deal && deal.price) || null;
  const feedBeside = feedPrice && listing.list_price && feedPrice !== listing.list_price ? feedPrice : null;
  const dom = exactSubj && subj.dom != null ? Number(subj.dom) : listing.listed_at ? Math.max(0, Math.round((new Date(win.report_date + "T12:00:00Z").getTime() - new Date(listing.listed_at + "T12:00:00Z").getTime()) / 86400000)) : null;
  const warnings = [];
  if (feed.pending_chat1) warnings.push("feed_pending_chat1"); else if (feed.error) warnings.push("feed_error");
  (feed.warnings || []).forEach(function(w) { if (warnings.indexOf(w) < 0) warnings.push(w); });
  if (subj && subj.feed_price && listing.list_price && subj.feed_price !== listing.list_price) warnings.push("feed_price_differs:" + subj.feed_price);
  if (!market) warnings.push("market_missing");
  const comp = feed.competing || [], sales = feed.sales || [];
  const salesWeek = sales.filter(function(x) { return x.sold_date && x.sold_date >= win.from && x.sold_date <= win.to; });
  const soldPrices = sales.map(function(x) { return Number(x.sold_price) || 0; }).filter(Boolean);
  const medSold = soldPrices.length ? Math.round(agShowMedian(soldPrices)) : null;
  const doms = sales.map(function(x) { return x.dom != null ? Number(x.dom) : null; }).filter(function(x) { return x != null && isFinite(x); });
  const avgDom = doms.length ? Math.round(doms.reduce(function(a, b) { return a + b; }, 0) / doms.length) : null;
  const rows = shown.map(function(s) { const ms = new Date(s.start_at).getTime(); return { day: agShowDayShort(ms), time: agShowTime12(ms), agent: s.agent_name || "", brokerage: s.agent_brokerage || "", feedback: s.feedback_text || null, unpublished: !!s.feedback_text && s.feedback_source === "showingtime", interest: s.interest || null }; });
  const f = {
    address: agShowShort(listing.address), full_address: listing.address, mls: listing.mls || null, week_key: win.week_key, week_from: win.from, week_to: win.to, report_date: win.report_date,
    week_label: agShowWeekLabel(win.from, win.to), seller: null, first_week: firstWeek,
    showing_count: shown.length, showings_to_date: toDate, cancelled: cancelled, feedback_count: withFb.length, rows: rows,
    list_price: listPrice, list_price_text: agShowMoney(listPrice), feed_price: feedBeside, feed_price_text: agShowMoney(feedBeside), dom: dom,
    competing: comp, sales: sales, sales_week: salesWeek.length, median_sold: medSold, median_sold_text: agShowMoney(medSold), avg_dom: avgDom,
    feed_pending: !!feed.pending_chat1, feed_error: feed.error || null, market: market,
    offer_week: !!(deal && deal.status === "offer"), status_stop: !!(deal && ["conditional", "firm", "closed"].indexOf(deal.status) >= 0) || !!(subj && /^(closed|sold)$/i.test(String(subj.status || ""))), /* step 7 HARD RULE: a feed "pending" is never a status (deal statuses are the agent's own data) */
    warnings: warnings
  };
  /* eval 2026-11-25 (ai-model, live run): each fact carries a label so the market month, this home's days on market, the nearby sales' average days and
     the sales window can't be swapped ("4 sales in October 2026", "over the last 20 days"). Labels hold no digit, number word, day or month name, time word,
     offer word or %, so the guard's allowed numbers and words are exactly what they were (checked by the harness). The value keeps its old wording. */
  const fact = function(label, value) { return value ? label + ": " + value : ""; };
  const mSrc = market ? String(market.source || "OREB").replace(/[0-9]/g, "") : "";
  f.facts_text = [fact("showings this week", agShowPlural(f.showing_count, "showing", "showings")), fact("showings since the listing started", agShowPlural(f.showings_to_date, "showing", "showings") + " so far"), fact("showings this week with feedback", f.feedback_count + " with feedback"), fact("your list price", f.list_price_text), fact("this home's own days on market", f.dom != null ? "day " + f.dom : ""), fact("new competing listings nearby this week", agShowPlural(comp.length, "new listing", "new listings")), fact("comparable homes sold nearby in the recent sales window (not only this week, and not the market report's month)", agShowPlural(sales.length, "sale", "sales")), fact("median sold price of those nearby sales", f.median_sold_text), fact("average days on market of those nearby sales (how long they took to sell, not a time period)", f.avg_dom != null ? f.avg_dom + " days" : ""), fact("this report's week", f.week_label)].filter(Boolean);
  if (market && market.stats) { if (market.stats.medianPrice) f.facts_text.push(fact("Ottawa-wide median sale price in the " + mSrc + " market report", agShowMoney(market.stats.medianPrice))); if (market.stats.medianDom != null) f.facts_text.push(fact("Ottawa-wide median days on market in the " + mSrc + " market report", String(market.stats.medianDom))); f.facts_text.push(fact("month of the " + mSrc + " market report (Ottawa-wide figures only, not this week and not the nearby sales)", String(market.label || market.month))); }
  return f;
}
/* Approval-card labels for the report's data warnings (copy review 2026-11-24, C1/B2.18): codes stay in warnings_json, Narges only ever sees the words. */
const AG_SHOW_WARNING_LABELS = { feed_pending_chat1: "nearby listings and sales not included yet", feed_no_mls: "no MLS® number on the listing, so its own status and price aren't checked against the MLS® feed", feed_subject_not_found: "the listing's MLS® number wasn't found in the MLS® feed this week", feed_truncated: "nearby listings and sales may be incomplete this week", feed_no_area: "nearby listings and sales couldn't be placed without the MLS® number", feed_error: "nearby listings and sales didn't load this week", market_missing: "Ottawa market figures missing", narrative_template: "the note from you is a plain fallback, edit it before sending" };
function agShowWarningText(codes) { return (codes || []).map(function(c) { const pd = /^feed_price_differs:(\d+)$/.exec(String(c)); if (pd) return "the MLS® feed lists it at " + agShowMoney(Number(pd[1])) + ", not your price: the sellers only see yours"; return AG_SHOW_WARNING_LABELS[c] || String(c).replace(/_/g, " "); }); }
/* S11 (QA 2026-11-24): the narrative never advises a price ("reduce the price to $655,000", "price it at", "I recommend ... $"), never spells a figure out
   to dodge the digit check ("seven hundred and forty thousand"), and never reports an event the facts don't hold ("3 offers", "over asking") unless it is
   an offer week. A number word printed in the facts or the feedback quotes is allowed ("one agent" is not a figure and is never refused). */
const AG_SHOW_PRICE_ADVICE_RE = /\b(reduc\w*|lower\w*|drop\w*|cut\w*|adjust\w*|rais\w*|increas\w*)\b[^.]{0,40}\b(price|asking|list price)\b|\b(price|asking|list price) (reduction|drop|cut|change|adjustment|increase|improvement)\b|\bpric(e|ed) (it |the home |the house |your home )?(at|to)\b|\brecommend\w*\b[^.]*\$|\bpricing (strategy|recommendation)\b/i;
const AG_SHOW_NUMBER_WORD_RE = /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|dozen)\b/gi;
const AG_SHOW_EVENT_RE = /\b(offers?|over asking|above asking|below asking|bidding war|bully offer)\b/i;
/* A meeting day or time the facts don't contain ("Let's talk on Tuesday", "call me at 3 pm") is invented: the agent sets her own meetings. */
const AG_SHOW_TIME_WORD_RE = /\b\d{1,2}(:\d{2})?\s*(a\.?m\.?|p\.?m\.?)(?![a-z])|\b\d{1,2}:\d{2}\b|\b(noon|midnight|o'clock|tonight|this (morning|afternoon|evening|weekend)|next (monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/gi;
/* QA final pass + Rome's HARD RULE: model-written text never talks about conditional, pending, under-contract or firm sales (counts or labels), in any
   part, quoted feedback included: this MLS® feed doesn't carry conditional sales reliably, so "no homes went conditional" would be a false zero. */
const AG_SHOW_CONDITIONAL_RE = /\b(conditional(ly)?|condition(s)? (of|on) sale|pending|under[- ]contract|sold[- ]firm|firm (sale|sales|deal|deals|offer|offers)|firmed( up)?|went firm|gone firm|sold conditional|sale pending|sales? (count|counts) (firm|conditional)|subject to (financing|inspection|(the )?sale( of)?|conditions?)|accepted offers?|under offer)\b|\b(SC|S\/C)\b(?=[\s,.;:)]|$)|\bconditionnel(le)?s?\b|\bsous condition\b|\ben attente\b|\bvente ferme\b/i;
function agShowReportGuard(nar, f) {
  const probs = [], facts = f.facts_text.join(" | "), names = [], factNums = agShowNumTokens(facts + " " + f.rows.map(function(r) { return r.feedback || ""; }).join(" "));
  f.rows.forEach(function(r) { if (r.agent) names.push(r.agent); if (r.brokerage) names.push(r.brokerage); });
  const allowed = (facts + " " + f.rows.map(function(r) { return r.feedback || ""; }).join(" ")).toLowerCase();
  ["feedback_summary", "agent_note", "next_step"].forEach(function(k) {
    const t = String(nar[k] || "").trim();
    if (!t) { probs.push(k + " empty"); return; }
    agShowNumTokens(t).forEach(function(x) { if (factNums.indexOf(x) < 0) probs.push(k + ": number " + x + " not in facts"); });
    if (/%|\bper ?cent\b/i.test(t) && facts.indexOf("%") < 0) probs.push(k + ": percentage not in facts");
    if (/!/.test(t)) probs.push(k + ": exclamation mark");
    if (AG_SHOW_BANNED_RE.test(t)) probs.push(k + ": banned word");
    if (AG_SHOW_CONDITIONAL_RE.test(t)) probs.push(k + ": conditional / pending / firm-sale wording (never from this feed)");
    if (/[☀-➿]|[\uD83C-\uDBFF][\uDC00-\uDFFF]/.test(t)) probs.push(k + ": emoji");
    if (AG_SHOW_US_SPELLING_RE.test(t)) probs.push(k + ": US spelling");
    names.forEach(function(n) { if (n && t.toLowerCase().indexOf(n.toLowerCase()) >= 0) probs.push(k + ": names a buyer agent or brokerage"); });
    (t.match(AG_SHOW_NUMBER_WORD_RE) || []).forEach(function(w) { if (!new RegExp("\\b" + w.toLowerCase() + "\\b").test(allowed)) probs.push(k + ": number word '" + w + "' not in facts"); });
    if (k !== "feedback_summary") {
      if (AG_SHOW_PRICE_ADVICE_RE.test(t)) probs.push(k + ": price advice (the agent recommends prices herself)");
      if (!f.offer_week && AG_SHOW_EVENT_RE.test(t) && !AG_SHOW_EVENT_RE.test(allowed)) probs.push(k + ": an offer or bidding event the facts don't hold");
      (t.replace(/\bmay\b(?!\s+\d)/gi, " ").match(AG_SHOW_DATE_WORD_RE) || []).forEach(function(w) { /* "may" the verb is not a month */ if (allowed.indexOf(w.toLowerCase()) < 0) probs.push(k + ": day or date '" + w + "' not in facts (invented meeting day)"); });
      (t.match(AG_SHOW_TIME_WORD_RE) || []).forEach(function(w) { if (allowed.indexOf(w.toLowerCase()) < 0) probs.push(k + ": time '" + w + "' not in facts (invented meeting time)"); });
    }
  });
  if (agShowSentenceCount(nar.next_step) > 1) probs.push("next_step: more than one sentence"); /* eval 2026-11-24: the old split let two sentences through */
  return probs;
}
function agShowReportFallback(f) {
  const noFb = "No feedback has reached me yet for this week's showings. I have asked each agent and will pass along what they say.";
  return {
    feedback_summary: f.feedback_count ? "Agents' comments from this week are listed with each showing above, in their own words." : noFb,
    agent_note: (f.showing_count ? "This week brought " + agShowPlural(f.showing_count, "showing", "showings") + ", " + f.feedback_count + " with feedback" : "There were no showings this week") + (f.sales.length && f.median_sold_text ? ". Nearby, " + agShowPlural(f.sales.length, "home", "homes") + " sold recently, with a median sale price of " + f.median_sold_text : "") + ". Numbers only tell part of the story, so I would rather talk them through with you than sum them up here.",
    next_step: "I'll be in touch this week so we can go over this report together.",
    used: "template"
  };
}
async function agShowNarrative(env, user, f, sellerFirst, run) {
  const input = { seller_first_names: sellerFirst, week: f.week_label, first_week: f.first_week, showing_count: f.showing_count, showings_to_date: f.showings_to_date, feedback_quotes: f.rows.filter(function(r) { return r.feedback; }).map(function(r) { return r.feedback; }), list_price_text: f.list_price_text, competing_count: f.competing.length, sales_count: f.sales.length, median_sold_text: f.median_sold_text, offer_week: !!f.offer_week, market: f.market ? { month: f.market.label || f.market.month } : null, facts_text: f.facts_text };
  const res = await agShowModel(env, user, run, "seller_report", AG_SHOW_REPORT_MODEL, AG_SHOW_REPORT_SYSTEM, JSON.stringify(input), 900);
  if (res.json && !agShowReportGuard(res.json, f).length) return { feedback_summary: String(res.json.feedback_summary).trim(), agent_note: String(res.json.agent_note).trim(), next_step: String(res.json.next_step).trim(), used: "model" };
  if (res.json) {
    const again = await agShowModel(env, user, run, "seller_report", AG_SHOW_REPORT_MODEL, AG_SHOW_REPORT_SYSTEM, JSON.stringify(input) + "\nYour last answer broke these rules: " + agShowReportGuard(res.json, f).join("; ") + ". Fix them.", 900);
    if (again.json && !agShowReportGuard(again.json, f).length) return { feedback_summary: String(again.json.feedback_summary).trim(), agent_note: String(again.json.agent_note).trim(), next_step: String(again.json.next_step).trim(), used: "model_retry" };
  }
  return Object.assign(agShowReportFallback(f), { refused: !!res.refused });
}
function agShowMarketParagraph(f, area) {
  const parts = [];
  if (!f.feed_pending && !f.feed_error) {
    if (f.sales_week) parts.push("In " + area + " this week, " + agShowPlural(f.competing.length, "home", "homes") + " came on the market and " + f.sales_week + " sold." + (f.avg_dom != null && f.median_sold_text ? " Homes that sold took an average of " + f.avg_dom + " days to sell, and the median sale price was " + f.median_sold_text + "." : ""));
    else parts.push("In " + area + " this week, " + agShowPlural(f.competing.length, "home", "homes") + " came on the market and none sold." + (f.sales.length && f.median_sold_text ? " Recently, " + agShowPlural(f.sales.length, "comparable home", "comparable homes") + " sold nearby, with a median sale price of " + f.median_sold_text + "." : ""));
  } else parts.push("New listings and recent sales near you will be added to this report soon. Until then, I'm happy to go over what's on the market nearby with you.");
  if (f.market && f.market.stats && f.market.stats.medianPrice) parts.push("Across Ottawa, the " + (f.market.source === "OREB" ? "Ottawa Real Estate Board's" : f.market.source + "'s") + " " + (f.market.label || f.market.month) + " report puts the median sale price at " + agShowMoney(f.market.stats.medianPrice) + (f.market.stats.medianDom != null ? " with " + f.market.stats.medianDom + " median days on market" : "") + ".");
  return parts.join(" ");
}
function agShowQuoteClip(t, n) { const s = String(t == null ? "" : t); if (s.length <= n) return s; const cut = s.slice(0, n), sp = cut.lastIndexOf(" "); return (sp > n * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.]+$/, "") + "…"; }
function agShowRowLine(r) { return r.day + ", " + r.time + " — " + ([r.agent, r.brokerage].filter(Boolean).join(", ") || "Agent not recorded") + (r.feedback ? ": \"" + agShowQuoteClip(r.feedback, AG_SHOW_CAPS.email_quote) + "\"" + (r.unpublished ? " " + AG_SHOW_UNPUBLISHED_LABEL : "") : " — No feedback yet"); }
function agShowCompLine(c) { return c.address + (c.mls ? ", MLS® " + c.mls : "") + " — listed at " + agShowMoney(c.list_price) + (c.beds != null ? ", " + c.beds + " bed" : "") + (c.baths != null ? ", " + c.baths + " bath" : "") + (c.dom != null ? ", " + c.dom + " days on market" : ""); }
function agShowSaleLine(c) { return c.address + (c.mls ? ", MLS® " + c.mls : "") + " — sold " + (c.sold_price ? agShowMoney(c.sold_price) : "(price withheld)") + (c.sold_date ? " on " + agShowDateText(c.sold_date) : "") + (c.dom != null ? ", " + c.dom + " days on market" : ""); }
/* The identification + unsubscribe sentence (CASL). Built on its own so it is always the last paragraph and can never be clipped (S2). */
function agShowReportFooter(f, ctx) { return "You're receiving this weekly report because " + f.address + (f.mls ? " (MLS® " + f.mls + ")" : "") + " is listed with me" + (ctx.business ? " at " + ctx.business : "") + ". To stop the reports, reply \"stop reports\" or use this link: " + ctx.unsubscribe + ". Your listing is not affected."; }
function agShowMoreLine(n, what) { return "…and " + agShowPlural(n, "more " + what, "more " + what + "s") + " in the attached PDF."; }
/* Email text: content §2a verbatim with the §2b (no showings), §2c (first report) and §2d (offer week) variants. agMailSend wraps it with the agent's signature.
   S2 (QA 2026-11-24): the email stays short and the PDF carries the detail. At most 8 showing lines with each quote cut at 160 characters, at most 3
   competing listings and 3 sales (then "…and N more in the attached PDF"), and a hard cap (AG_SHOW_CAPS.email_max, under draft_message's 4,000 and
   agMailSend's 8,000) applied to the part above the footer, so the footer always survives. */
function agShowReportEmail(f, s, nar, ctx) {
  const L = [];
  L.push("Hi " + s.first + ",", "");
  /* §2c wins in a first week, even a quiet one (copy review C5): the welcome, then §2b's no-showing sentences (its PDF line is already in the welcome) */
  if (f.first_week) { L.push("Welcome to your first weekly update for " + f.address + ". Every week I will send you this: who came through, what their agents told me, what is happening in " + ctx.area + ", and what I suggest we do next. The full report is attached as a PDF each time, so you always have the history in one place."); if (f.showing_count === 0) L.push("", "A quieter week at " + f.address + ": no showings between " + agShowDayText(agShowLocalToUtc(f.week_from, "12:00")) + " and " + agShowDayText(agShowLocalToUtc(f.week_to, "12:00")) + ". That happens, and the rest of this report shows what moved around you so we can read it together."); }
  else if (f.showing_count === 0) L.push("A quieter week at " + f.address + ": no showings between " + agShowDayText(agShowLocalToUtc(f.week_from, "12:00")) + " and " + agShowDayText(agShowLocalToUtc(f.week_to, "12:00")) + ". That happens, and the rest of this report shows what moved around you so we can read it together. The full report is attached as a PDF.");
  else L.push("Here is how " + f.address + " did this week, what buyers said, and what is moving around you. The full report is attached as a PDF, and I am one reply away if anything in it raises a question.");
  L.push("");
  if (f.offer_week) L.push("First, the news you already know: an offer was received this week. We are handling it together outside this report, and nothing below changes that conversation.", "");
  L.push("At a glance: " + (f.dom != null ? "day " + f.dom + " on the market, " : "") + agShowPlural(f.showings_to_date, "showing", "showings") + " so far" + (f.list_price_text ? ", listed at " + f.list_price_text : "") + ".", ""); /* QA sign-off: the seller only ever sees the agent's own price; a feed price that differs is on her draft warning and Today line */
  L.push("THIS WEEK'S SHOWINGS (" + f.showing_count + ")");
  if (f.showing_count === 0) L.push("No showings were booked this week.");
  else { f.rows.slice(0, AG_SHOW_CAPS.email_rows).forEach(function(r) { L.push(agShowRowLine(r)); }); if (f.rows.length > AG_SHOW_CAPS.email_rows) L.push(agShowMoreLine(f.rows.length - AG_SHOW_CAPS.email_rows, "showing")); L.push("Agent names and brokerages are taken from the showing bookings and shared with you for your listing only. Please keep them, and the agents' comments, private."); }
  L.push("", "WHAT BUYERS SAID", f.showing_count === 0 ? "No showings this week, so there is no new feedback." : nar.feedback_summary, "");
  L.push("YOUR MARKET THIS WEEK", agShowMarketParagraph(f, ctx.area), "");
  if (!f.feed_pending && !f.feed_error) {
    const n = AG_SHOW_CAPS.email_list;
    L.push("NEW COMPETING LISTINGS"); if (f.competing.length) { f.competing.slice(0, n).forEach(function(c) { L.push(agShowCompLine(c)); }); if (f.competing.length > n) L.push(agShowMoreLine(f.competing.length - n, "listing")); } else L.push("No comparable homes came on the market near you this week.");
    L.push("", "RECENT SALES NEARBY"); if (f.sales.length) { f.sales.slice(0, n).forEach(function(c) { L.push(agShowSaleLine(c)); }); if (f.sales.length > n) L.push(agShowMoreLine(f.sales.length - n, "sale")); } else L.push("No comparable homes sold near you this week.");
    L.push("");
  }
  L.push("A NOTE FROM ME", nar.agent_note, "", "NEXT STEP", nar.next_step + (f.first_week ? " If you would prefer a different day, or no email at all, just reply and I will change it." : ""), "");
  L.push("Reply to this email with any question, or to tell me if you would like something handled differently.");
  const footer = agShowReportFooter(f, ctx);
  let main = L.join("\n");
  const room = AG_SHOW_CAPS.email_max - footer.length - 2;
  if (main.length > room) { const tail = "\n\n(The rest of this week's update is in the attached PDF.)"; const cut = main.slice(0, Math.max(0, room - tail.length)); main = cut.slice(0, Math.max(cut.lastIndexOf("\n"), 0)).replace(/\s+$/, "") + tail; }
  return main + "\n\n" + footer;
}
function agShowReportSpec(f, s, nar, ctx) {
  const kpi = [{ label: "Showings this week", value: String(f.showing_count) }, { label: "Showings to date", value: String(f.showings_to_date) }, { label: "Days on market", value: f.dom != null ? String(f.dom) : "n/a" }, { label: "List price", value: f.list_price_text || "n/a" }];
  const sections = [{ heading: "At a glance", blocks: [{ type: "kpis", items: kpi }] }];
  sections.push({ heading: "This week's showings", blocks: f.rows.length ? [{ type: "table", columns: ["Day", "Time", "Agent", "Brokerage", "Feedback"], rows: f.rows.map(function(r) { return [r.day, r.time, r.agent || (r.brokerage ? "" : "Agent not recorded"), r.brokerage || "", r.feedback ? r.feedback + (r.unpublished ? " " + AG_SHOW_UNPUBLISHED_LABEL : "") : "No feedback yet"]; }) }, { type: "note", text: "Agent names and brokerages are taken from the showing bookings and shared with you for your listing only. Please keep them, and the agents' comments, private." }] : [{ type: "p", text: "No showings were booked this week." }] });
  sections.push({ heading: "What buyers said", blocks: [{ type: "p", text: f.showing_count ? nar.feedback_summary : "No showings this week, so there is no new feedback." }] });
  const mk = [{ type: "p", text: agShowMarketParagraph(f, ctx.area) }];
  if (!f.feed_pending && !f.feed_error) mk.unshift({ type: "kpis", items: [{ label: "New listings", value: String(f.competing.length) }, { label: "Sales", value: String(f.sales_week) }, { label: "Average days on market", value: f.avg_dom != null ? String(f.avg_dom) : "n/a" }, { label: "Median sale price", value: f.median_sold_text || "n/a" }] });
  if (f.market && f.market.stats) mk.push({ type: "kpis", items: [{ label: "Ottawa, " + (f.market.label || f.market.month) + " (" + (f.market.source || "OREB") + ")", value: agShowMoney(f.market.stats.medianPrice) || "n/a" }, { label: "Median days on market", value: f.market.stats.medianDom != null ? String(f.market.stats.medianDom) : "n/a" }] });
  sections.push({ heading: "Your market this week", blocks: mk });
  if (!f.feed_pending && !f.feed_error) {
    sections.push({ heading: "New competing listings", blocks: f.competing.length ? [{ type: "table", columns: ["Address", "List price", "Beds", "Baths", "DOM", "Listed on"], rows: f.competing.map(function(c) { return [c.address + (c.mls ? " (MLS® " + c.mls + ")" : ""), agShowMoney(c.list_price), c.beds != null ? String(c.beds) : "", c.baths != null ? String(c.baths) : "", c.dom != null ? String(c.dom) : "", agShowDateText(c.listed, true)]; }) }] : [{ type: "p", text: "No comparable homes came on the market near you this week." }] });
    sections.push({ heading: "Recent sales nearby", blocks: f.sales.length ? [{ type: "table", columns: ["Address", "Sold price", "List price", "DOM", "Sold on"], rows: f.sales.map(function(c) { return [c.address + (c.mls ? " (MLS® " + c.mls + ")" : ""), c.sold_price ? agShowMoney(c.sold_price) : "withheld", agShowMoney(c.list_price), c.dom != null ? String(c.dom) : "", agShowDateText(c.sold_date, true)]; }) }, { type: "bar", title: "Sold prices", rows: f.sales.filter(function(c) { return c.sold_price; }).map(function(c) { return { label: c.address, value: Number(c.sold_price) }; }), money: true }] : [{ type: "p", text: "No comparable homes sold near you this week." }] });
  }
  sections.push({ heading: "A note from " + (ctx.agent_first || "your agent"), blocks: [{ type: "p", text: nar.agent_note }] });
  sections.push({ heading: "Next steps", blocks: [{ type: "bullets", items: [nar.next_step] }] });
  sections.push({ heading: "Method and notes", blocks: [{ type: "note", text: "Showings and feedback come from ShowingTime notices received by " + ctx.agent_name + ", from agents' replies and from showings recorded by hand, as of " + agShowDateText(f.report_date) + "." + (f.feed_pending || f.feed_error ? "" : " Market figures come from " + (ctx.agent_first || "the agent") + "'s MLS® feed for " + ctx.area + " over the seven days to " + agShowDateText(f.week_to) + ".") + (f.market ? " City-wide figures come from the " + (f.market.source === "OREB" ? "Ottawa Real Estate Board" : f.market.source) + "'s " + (f.market.label || f.market.month) + " report." : "") + (f.feed_pending || f.feed_error ? "" : " Where the feed withholds a sold price, the table says so and shows the list price.") }, { type: "note", text: "This report is prepared for the seller of " + f.address + " under their listing agreement" + (ctx.brokerage ? " with " + ctx.brokerage : "") + ", and is for their use. It is a summary of market activity, not an opinion of value and not an appraisal. Information is believed accurate but should be verified; MLS® is a trademark of The Canadian Real Estate Association." }] });
  return { title: "Weekly Seller Report", subtitle: f.full_address + (f.mls ? " · MLS® " + f.mls : ""), client: "Prepared for " + (s.full || "the sellers"), date: "Week of " + f.week_label + " · prepared " + agShowDateText(f.report_date), cover: true, sections: sections };
}
function agShowDocKind() { return typeof AG_DOC_KINDS !== "undefined" && AG_DOC_KINDS.indexOf("seller_report") >= 0 ? "seller_report" : "report"; }
/* Builds one report. mode: 'preview' (document only), 'draft' (document + waiting approval). Never sends. */
async function agShowBuildReport(env, tenant, user, listing, win, opts) {
  opts = opts || {};
  const run = opts.run || { calls: 0 };
  const f = await agShowReportFacts(env, tenant, user, listing, win, opts);
  const s = await agShowSellers(env, user, listing);
  f.seller = s.full;
  if (f.status_stop) return { stopped: true, facts: f };
  /* S4: a seller who opted out is never drafted to (a preview for the agent alone is still allowed) */
  if (listing.opted_out_at && opts.mode !== "preview" && !opts.dry) return { opted_out: true, facts: f, opted_out_at: listing.opted_out_at };
  /* nit 2: a dry preview (the deploy gate's journey step) never calls the model; it shows the fixed fallback text */
  const nar = opts.dry && !opts.with_model ? agShowReportFallback(f) : await agShowNarrative(env, user, f, s.first, run);
  if (nar.used === "template" && f.warnings.indexOf("narrative_template") < 0) f.warnings.push("narrative_template");
  const ctx = { area: listing.city || listing.area_key || "your area", business: [tenant && tenant.name, user.brokerage].filter(Boolean).join(", "), brokerage: user.brokerage || "", agent_name: user.name || "your agent", agent_first: agShowFirst(user.name), unsubscribe: "https://app.nrgtech.ca/api/showings/unsubscribe?t=" + (listing.unsub_token || "") };
  const body = agShowReportEmail(f, s, nar, ctx);
  /* S2: the identification and unsubscribe sentence must be whole and last, and the body short enough that no clip downstream can reach it */
  if (body.slice(-agShowReportFooter(f, ctx).length) !== agShowReportFooter(f, ctx) || body.length > AG_SHOW_CAPS.email_max || (!listing.unsub_token && !opts.dry && opts.mode !== "preview")) throw new Error("seller report email failed its footer check");
  const spec = agShowReportSpec(f, s, nar, ctx);
  const clientId = s.client ? s.client.id : null; /* B1: only a client row of this user ever rides on the document or the approval */
  if (opts.dry) return { ok: true, dry: true, facts: f, body: body, spec: spec, narrative: nar, to: s.to };
  const bytes = await agDocBytes(env, tenant, user, spec, "pdf");
  const doc = await agDocStore(env, tenant, user, { title: "Weekly update – " + f.address + " – week of " + f.week_label, kind: agShowDocKind(), format: "pdf", client_id: clientId, spec: spec, bytes: bytes });
  if (opts.mode === "preview") return { ok: true, doc: doc, facts: f, body: body, narrative: nar, to: s.to };
  const subject = f.address + ": your weekly update, " + f.week_label;
  const mode = agShowEffectiveMode(listing.report_mode, "report");
  const hold = listing.report_mode === "auto" ? agShowIso(agShowLocalToUtc(win.report_date, listing.report_time || "07:00") + AG_SHOW_CAPS.report_hold_min * 60000) : null;
  const aid = await agShowInsertApproval(env, user, { to: s.to[0] || null, subject: subject, body: body, context: "Weekly update for " + (s.full || "the sellers") + " · " + f.week_label + " · " + agShowPlural(f.showing_count, "showing", "showings") + (s.to.length > 1 ? " · also for " + s.to.slice(1).join(", ") : "") + (f.warnings.length ? " · check: " + agShowWarningText(f.warnings).join(", ") : "") + (s.to.length ? "" : s.consent_none ? " · no recipient: this seller's contact is marked as no consent to email, so add an address only if they agreed" : " · no recipient: there is no email for the sellers on file, add one before sending"), client_id: clientId, source: "seller_report", ref_kind: "seller_report", ref_id: opts.report_id || null, attach_json: JSON.stringify([{ doc: doc.id, name: doc.name }]), send_after: hold });
  const ap = await agShowReportAutopilot(env, user, listing.report_mode === "auto" ? "auto" : mode, aid);
  return { ok: true, doc: doc, approval_id: aid, facts: f, body: body, narrative: nar, to: s.to, send_after: hold, autopilot: ap };
}
/* Weekly due check: inside [report_time - 60 min, next day's report_time - 60 min) on the listing's report weekday. Returns the report date or null. */
function agShowReportDue(listing, nowMs) {
  const l = agShowLocalOf(nowMs), rt = parseInt(String(listing.report_time || "07:00").slice(0, 2), 10) * 60 + parseInt(String(listing.report_time || "07:00").slice(3, 5), 10), start = rt - AG_SHOW_CAPS.report_lead_min;
  const wd = listing.report_weekday || 1;
  if (l.wd === wd && l.minutes >= start) return l.date;
  if (l.wd === (wd % 7) + 1 && l.minutes < start) return agShowAddDays(l.date, -1);
  return null;
}
async function agShowWeekly(env, tenant, user, nowMs, run, opts) {
  const out = { reports: 0, skipped: 0, stopped: 0, errors: [] };
  const rows = ((await env.DB.prepare("SELECT * FROM ag_seller_listings WHERE user_id = ? AND status = 'active' AND report_mode <> 'off' AND opted_out_at IS NULL ORDER BY id").bind(user.id).all()).results) || [];
  for (let i = 0; i < rows.length && out.reports < AG_SHOW_CAPS.reports_per_tick; i++) {
    const L = rows[i];
    if (!agShowListingLive(L, nowMs)) continue;
    const date = agShowReportDue(L, nowMs);
    if (!date) continue;
    const win = agShowReportWindow(date), now = agNow();
    const ins = await env.DB.prepare("INSERT OR IGNORE INTO ag_seller_reports (tenant_id, user_id, listing_id, week_key, covered_from, covered_to, status, source, claim_at, tries, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)").bind(tenant.id, user.id, L.id, win.week_key, win.from, win.to, "claimed", "weekly", now, 1, now, now).run();
    let rep = await env.DB.prepare("SELECT * FROM ag_seller_reports WHERE listing_id = ? AND week_key = ?").bind(L.id, win.week_key).first();
    if (!(ins.meta && ins.meta.changes)) {
      const stale = rep.status === "claimed" && new Date(rep.claim_at).getTime() < nowMs - AG_SHOW_CAPS.report_stale_min * 60000 && rep.tries < AG_SHOW_CAPS.report_tries;
      if (!stale) { out.skipped++; continue; }
      const re = await env.DB.prepare("UPDATE ag_seller_reports SET claim_at = ?, tries = tries + 1, updated_at = ? WHERE id = ? AND status = 'claimed' AND claim_at = ?").bind(now, now, rep.id, rep.claim_at).run();
      if (!(re.meta && re.meta.changes)) { out.skipped++; continue; }
    }
    try {
      const r = await agShowBuildReport(env, tenant, user, L, win, Object.assign({}, opts || {}, { run: run, mode: "draft", report_id: rep.id }));
      if (r.opted_out) { await env.DB.prepare("UPDATE ag_seller_reports SET status = 'skipped', error = 'seller opted out', updated_at = ? WHERE id = ?").bind(agNow(), rep.id).run(); out.skipped++; continue; }
      if (r.stopped) {
        await env.DB.prepare("UPDATE ag_seller_reports SET status = 'skipped', error = 'listing no longer active', facts_json = ?, updated_at = ? WHERE id = ?").bind(JSON.stringify({ status_stop: true }), agNow(), rep.id).run();
        await env.DB.prepare("UPDATE ag_seller_listings SET status = 'ended', updated_at = ? WHERE id = ?").bind(agNow(), L.id).run();
        await agShowTask(env, user.id, "showstop:" + L.id, agShowShort(L.address) + " is no longer active, so its weekly reports have stopped.", null);
        out.stopped++; continue;
      }
      await env.DB.prepare("UPDATE ag_seller_reports SET status = 'drafted', document_id = ?, approval_id = ?, warnings_json = ?, facts_json = ?, send_after = ?, updated_at = ? WHERE id = ?").bind(r.doc.id, r.approval_id, JSON.stringify(r.facts.warnings), JSON.stringify({ showing_count: r.facts.showing_count, showings_to_date: r.facts.showings_to_date, feedback_count: r.facts.feedback_count, competing: r.facts.competing.length, sales: r.facts.sales.length, median_sold: r.facts.median_sold, list_price: r.facts.list_price, dom: r.facts.dom, narrative: r.narrative.used }), agShowN(r.send_after), agNow(), rep.id).run();
      await env.DB.prepare("UPDATE ag_seller_listings SET last_report_week = ?, updated_at = ? WHERE id = ?").bind(win.week_key, agNow(), L.id).run();
      out.reports++;
    } catch (e) {
      const msg = agClip(String(e && e.message || e), 200);
      await env.DB.prepare("UPDATE ag_seller_reports SET status = CASE WHEN tries >= ? THEN 'failed' ELSE 'claimed' END, error = ?, updated_at = ? WHERE id = ?").bind(AG_SHOW_CAPS.report_tries, msg, agNow(), rep.id).run();
      out.errors.push(L.address + ": " + msg);
    }
  }
  /* nit 5: reports are built from 06:00, inside quiet hours, so the "ready" push waits for the first tick after 08:00 (once per report, pushed_at) */
  if (typeof agPushUser === "function" && !agShowInQuiet(nowMs)) {
    const ready = ((await env.DB.prepare("SELECT id FROM ag_seller_reports WHERE user_id = ? AND source = 'weekly' AND status = 'drafted' AND pushed_at IS NULL AND week_key >= ?").bind(user.id, agShowAddDays(agShowMonday(agShowLocalOf(nowMs).date), -7)).all()).results) || [];
    if (ready.length) {
      for (let i = 0; i < ready.length; i++) await env.DB.prepare("UPDATE ag_seller_reports SET pushed_at = ? WHERE id = ? AND pushed_at IS NULL").bind(agShowIso(nowMs), ready[i].id).run();
      try { await agPushUser(env, user.id, { title: "NRG Agent", body: ready.length === 1 ? "Weekly report is ready to preview." : ready.length + " weekly reports are ready to preview.", url: "/?tab=today", tag: "sellerrep", ttl: 12 * 3600 }); out.pushed = ready.length; } catch (e) { /* push never blocks */ }
    }
  }
  return out;
}

/* ---------- the cron entry (hook: agRunJobs, after the mail sync) ---------- */
/* B2 (QA 2026-11-24): the clock for one cron run. opts.now (a number) is the harness's stand-in for the real clock. opts.now_override (an ISO string that
   hook H7 passes from POST /api/cron/run) is honoured only for the deploy gate's journey account and only within 48 h of the real clock, so the journey
   step can run its feedback-note check at a waking-hours instant whatever time the deploy happens; anyone else's override is ignored and logged. */
async function agShowJobsClock(env, user, opts) {
  const real = agShowNowMs(opts);
  if (opts.now_override == null || opts.now_override === "") return real;
  const ms = Date.parse(String(opts.now_override));
  if (user && user.email === AG_SHOW_JOURNEY_EMAIL && isFinite(ms) && Math.abs(ms - real) <= AG_SHOW_CAPS.override_h * 3600000) return ms;
  await agLog(env, user.id, "showings_now_refused", agClip(String(opts.now_override), 40));
  return real;
}
async function agShowJobs(env, tenant, user, local, opts) {
  opts = opts || {};
  await agShowEnsureTables(env);
  const nowMs = await agShowJobsClock(env, user, opts), nowIso = agShowIso(nowMs), run = { calls: 0, cap: opts.run_cap || AG_SHOW_CAPS.run_calls };
  const out = { drafted: 0, reminders: 0, reports: 0, retried: 0, released: 0, deferred: 0, skipped: 0, errors: [] };
  /* 1. release claims a dead isolate left behind */
  const staleIso = agShowIso(nowMs - AG_SHOW_CAPS.claim_stale_min * 60000);
  const rel = await env.DB.prepare("UPDATE ag_showings SET feedback_state = CASE WHEN feedback_tries >= 3 THEN 'failed' ELSE 'due' END, updated_at = ? WHERE user_id = ? AND feedback_state = 'claimed' AND feedback_claim_at < ?").bind(agNow(), user.id, staleIso).run();
  const rel2 = await env.DB.prepare("UPDATE ag_showings SET reminder_state = 'due', updated_at = ? WHERE user_id = ? AND reminder_state = 'claimed' AND reminder_claim_at < ?").bind(agNow(), user.id, staleIso).run();
  out.released = ((rel.meta && rel.meta.changes) || 0) + ((rel2.meta && rel2.meta.changes) || 0);
  /* 1b. QA A2: a send stuck in 'sending' for send_stale_min (a dead isolate, a hung Graph call) becomes 'check' with a Sent Items line. Never resent. */
  try { out.stuck = await agShowStuckSweep(env, user, nowMs); } catch (e) { out.errors.push("stuck: " + agClip(String(e && e.message || e), 120)); }
  /* 2. ShowingTime messages a failed model or Graph call left pending (a budget deferral waits for retry_after). S16: each one is claimed first
     ('retrying'), so two overlapping runs never parse the same email twice; a claim a dead isolate left behind goes back to 'pending'. */
  await env.DB.prepare("UPDATE ag_showing_mail SET status = 'pending', updated_at = ? WHERE user_id = ? AND status = 'retrying' AND updated_at < ?").bind(nowIso, user.id, staleIso).run();
  const pend = ((await env.DB.prepare("SELECT * FROM ag_showing_mail WHERE user_id = ? AND status = 'pending' AND tries < ? AND (retry_after IS NULL OR retry_after <= ?) ORDER BY created_at LIMIT 3").bind(user.id, AG_SHOW_CAPS.mail_tries, nowIso).all()).results) || [];
  for (let i = 0; i < pend.length; i++) {
    const claim = await env.DB.prepare("UPDATE ag_showing_mail SET status = 'retrying', updated_at = ? WHERE mail_id = ? AND user_id = ? AND status = 'pending'").bind(nowIso, pend[i].mail_id, user.id).run();
    if (!(claim.meta && claim.meta.changes)) continue;
    try { const r = await agShowHandleMail(env, tenant, user, { id: pend[i].mail_id, receivedDateTime: pend[i].received_at, subject: pend[i].subject || "", from: { emailAddress: { address: "" } } }, { retry: true, run: run, now: nowMs, ownEmails: opts.ownEmails }); if (r.status === "parsed") out.retried++; else if (r.status === "pending") out.deferred++; }
    catch (e) { out.errors.push("retry: " + agClip(String(e && e.message || e), 120)); }
  }
  /* 3. F1 notes and reminders, never inside quiet hours */
  if (agShowInQuiet(nowMs)) {
    const next = agShowIso(agShowQuietRoll(nowMs));
    await env.DB.prepare("UPDATE ag_showings SET feedback_due_at = ? WHERE user_id = ? AND feedback_state = 'due' AND feedback_due_at <= ?").bind(next, user.id, nowIso).run();
    await env.DB.prepare("UPDATE ag_showings SET reminder_due_at = ? WHERE user_id = ? AND reminder_state = 'due' AND reminder_due_at <= ?").bind(next, user.id, nowIso).run();
  } else {
    const due = ((await env.DB.prepare("SELECT * FROM ag_showings WHERE user_id = ? AND feedback_state = 'due' AND feedback_due_at <= ? ORDER BY feedback_due_at LIMIT ?").bind(user.id, nowIso, AG_SHOW_CAPS.drafts_per_tick).all()).results) || [];
    for (let i = 0; i < due.length; i++) {
      const c = await env.DB.prepare("UPDATE ag_showings SET feedback_state = 'claimed', feedback_claim_at = ?, feedback_tries = feedback_tries + 1 WHERE id = ? AND feedback_state = 'due'").bind(nowIso, due[i].id).run();
      if (!(c.meta && c.meta.changes)) continue;
      try { const r = await agShowDraftNote(env, tenant, user, await agShowRow(env, user.id, due[i].id), run, nowMs); if (r.state === "drafted" || r.state === "sent") { out.drafted++; if (r.state === "sent") out.auto_sent = (out.auto_sent || 0) + 1; } else out.skipped++; }
      catch (e) { await env.DB.prepare("UPDATE ag_showings SET feedback_state = CASE WHEN feedback_tries >= 3 THEN 'failed' ELSE 'due' END WHERE id = ? AND feedback_state = 'claimed'").bind(due[i].id).run(); out.errors.push("note " + due[i].id + ": " + agClip(String(e && e.message || e), 120)); }
    }
    const rem = ((await env.DB.prepare("SELECT * FROM ag_showings WHERE user_id = ? AND reminder_state = 'due' AND reminder_due_at <= ? ORDER BY reminder_due_at LIMIT ?").bind(user.id, nowIso, AG_SHOW_CAPS.drafts_per_tick).all()).results) || [];
    for (let i = 0; i < rem.length; i++) {
      const c = await env.DB.prepare("UPDATE ag_showings SET reminder_state = 'claimed', reminder_claim_at = ? WHERE id = ? AND reminder_state = 'due'").bind(nowIso, rem[i].id).run();
      if (!(c.meta && c.meta.changes)) continue;
      try { const r = await agShowDraftReminder(env, tenant, user, await agShowRow(env, user.id, rem[i].id), nowMs, run); if (r.state === "drafted" || r.state === "sent") { out.reminders++; if (r.state === "sent") out.auto_sent = (out.auto_sent || 0) + 1; } else out.skipped++; }
      catch (e) { await env.DB.prepare("UPDATE ag_showings SET reminder_state = 'due' WHERE id = ? AND reminder_state = 'claimed'").bind(rem[i].id).run(); out.errors.push("reminder " + rem[i].id + ": " + agClip(String(e && e.message || e), 120)); }
    }
  }
  /* 4. F2 weekly reports */
  try { const w = await agShowWeekly(env, tenant, user, nowMs, run, opts); out.reports = w.reports; if (w.errors.length) out.errors = out.errors.concat(w.errors); } catch (e) { out.errors.push("weekly: " + agClip(String(e && e.message || e), 120)); }
  /* 5. retention (Roozbeh 2026-11-29 "Yes, 12 months"): at most once a day */
  try { out.retention = await agShowRetention(env, user, nowMs); } catch (e) { out.errors.push("retention: " + agClip(String(e && e.message || e), 120)); }
  out.model_calls = run.calls; out.refused = run.refused || 0;
  return out;
}
/* QA A2: approvals left 'sending' (claimed, never confirmed) older than send_stale_min -> 'check' + "check your Sent Items before resending". Any draft of the
   user's (a tap's claim through hook H17 too), not only showing ones; a showing's note or reminder state follows. Nothing is ever sent from here. */
async function agShowStuckSweep(env, user, nowMs) {
  const cut = agShowIso(nowMs - AG_SHOW_CAPS.send_stale_min * 60000);
  const rows = ((await env.DB.prepare("SELECT * FROM ag_approvals WHERE user_id = ? AND status = 'sending' AND updated_at < ? ORDER BY id LIMIT 20").bind(user.id, cut).all()).results) || [];
  let n = 0;
  for (let i = 0; i < rows.length; i++) {
    const a = rows[i];
    const u = await env.DB.prepare("UPDATE ag_approvals SET status = 'check', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'sending'").bind(agNow(), a.id, user.id).run();
    if (!(u.meta && u.meta.changes === 1)) continue;
    n++;
    await env.DB.prepare("UPDATE ag_showing_sends SET status = 'check', note = 'stuck in sending', updated_at = ? WHERE user_id = ? AND approval_id = ? AND status = 'reserved'").bind(agNow(), user.id, a.id).run();
    if (a.ref_kind === "showing" && a.ref_id) {
      await env.DB.prepare("UPDATE ag_showings SET feedback_state = 'check', updated_at = ? WHERE id = ? AND user_id = ? AND feedback_approval_id = ? AND feedback_state = 'drafted'").bind(agNow(), a.ref_id, user.id, a.id).run();
      await env.DB.prepare("UPDATE ag_showings SET reminder_state = 'check', updated_at = ? WHERE id = ? AND user_id = ? AND reminder_approval_id = ? AND reminder_state = 'drafted'").bind(agNow(), a.ref_id, user.id, a.id).run();
    }
    await agShowTask(env, user.id, a.ref_kind === "showing" && a.ref_id ? "showcheck:" + a.ref_id : "sendcheck:" + a.id, "Check your Sent Items before resending: the email to " + (a.to_addr || "the recipient") + (a.subject ? " (\"" + agClip(a.subject, 60) + "\")" : "") + " may or may not have gone.", "Outlook never confirmed this send, so I won't send it again. If it isn't in Sent Items, send it yourself.");
    await agLog(env, user.id, "send_stuck_check", "approval #" + a.id + " stuck in sending since " + a.updated_at + ": marked check, not resent");
  }
  return n;
}
/* Retention (Roozbeh 2026-11-29): a listing's showing data (showings, their ShowingTime mail rows, feedback, and buyer agents no remaining showing uses) is
   deleted retention_months after the listing ended: switched off (feedback and reports off), paused, ended / sold, or marked not mine (ignored). ended_at is
   stamped from the row's last change the first time the sweep sees it ended, and cleared if it comes back on. Report rows and their PDFs (ag_documents)
   stay; the report rows lose their facts. Runs once a day per user (D1 app_state marker, never KV); one 'showings_retention' event per run with the counts. */
async function agShowRetention(env, user, nowMs) {
  const day = agShowLocalOf(nowMs).date, mk = "showret:" + user.id;
  if (typeof a5AppStateGet === "function" && (await a5AppStateGet(env, mk)) === day) return { ran: false };
  if (typeof a5AppStateSet === "function") await a5AppStateSet(env, mk, day, 2 * 86400);
  const nowIso = agShowIso(nowMs), endedSql = "(status <> 'active' OR (feedback_mode = 'off' AND report_mode = 'off'))";
  await env.DB.prepare("UPDATE ag_seller_listings SET ended_at = COALESCE(updated_at, ?) WHERE user_id = ? AND ended_at IS NULL AND " + endedSql).bind(nowIso, user.id).run();
  await env.DB.prepare("UPDATE ag_seller_listings SET ended_at = NULL, data_purged_at = NULL WHERE user_id = ? AND ended_at IS NOT NULL AND NOT " + endedSql).bind(user.id).run();
  const c = new Date(nowMs); c.setUTCMonth(c.getUTCMonth() - AG_SHOW_CAPS.retention_months);
  const old = ((await env.DB.prepare("SELECT * FROM ag_seller_listings WHERE user_id = ? AND ended_at IS NOT NULL AND ended_at <= ? AND data_purged_at IS NULL AND " + endedSql + " LIMIT 20").bind(user.id, c.toISOString()).all()).results) || [];
  const tot = { listings: 0, showings: 0, agents: 0, mail: 0 };
  for (let i = 0; i < old.length; i++) {
    const L = old[i];
    const mailN = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_showing_mail WHERE user_id = ? AND showing_id IN (SELECT id FROM ag_showings WHERE user_id = ? AND (listing_id = ? OR (listing_id IS NULL AND address_key = ?)))").bind(user.id, user.id, L.id, L.address_key).first();
    const r = await agShowDeleteListingData(env, user, L.id, L.address_key, { keepReports: true, quiet: true });
    await env.DB.prepare("UPDATE ag_seller_reports SET facts_json = NULL, warnings_json = NULL, updated_at = ? WHERE user_id = ? AND listing_id = ?").bind(agNow(), user.id, L.id).run();
    await env.DB.prepare("UPDATE ag_seller_listings SET data_purged_at = ? WHERE id = ? AND user_id = ?").bind(nowIso, L.id, user.id).run();
    tot.listings++; tot.showings += r.showings; tot.agents += r.agents; tot.mail += (mailN && mailN.c) || 0;
  }
  await agLog(env, user.id, "showings_retention", JSON.stringify(Object.assign({ cutoff: c.toISOString().slice(0, 10) }, tot)));
  return Object.assign({ ran: true }, tot);
}

/* ---------- manual showings (record_showing tool + POST /api/showings/record) ---------- */
async function agShowRecord(env, tenant, user, input, opts) {
  await agShowEnsureTables(env);
  input = input || {};
  const address = agClip(input.address, 200), city = agClip(input.city, 80) || null;
  if (!address) return { error: "Which address was the showing at?" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date || "") || !/^\d{1,2}:\d{2}$/.test(input.time || "")) return { error: "I need the date and start time of the showing." };
  const startMs = agShowLocalToUtc(input.date, input.time), endMs = /^\d{1,2}:\d{2}$/.test(input.end_time || "") ? agShowLocalToUtc(input.date, input.end_time) : null;
  if (startMs == null) return { error: "That date or time doesn't look right." };
  let email = input.agent_email ? String(input.agent_email).trim().toLowerCase() : null;
  if (email && !(typeof agEmailOk === "function" ? agEmailOk(email) : /@/.test(email))) return { error: email + " isn't an email address I can send to. Leave it out and add it later." };
  const listing = await agShowListingFor(env, user.id, address, city, null);
  const key = listing ? listing.address_key : agShowKey(address, city), nowMs = agShowNowMs(opts);
  let s = await env.DB.prepare("SELECT * FROM ag_showings WHERE user_id = ? AND address_key = ? AND start_at = ?").bind(user.id, key, agShowIso(startMs)).first();
  if (s) {
    await env.DB.prepare("UPDATE ag_showings SET end_at = COALESCE(?, end_at), agent_name = COALESCE(?, agent_name), agent_brokerage = COALESCE(?, agent_brokerage), agent_email_src = CASE WHEN ? IS NOT NULL AND ? <> lower(COALESCE(agent_email, '')) THEN 'manual' ELSE agent_email_src END, agent_email = COALESCE(?, agent_email), agent_phone = COALESCE(?, agent_phone), status = CASE WHEN status IN ('requested', 'reschedule_pending') THEN 'confirmed' ELSE status END, updated_at = ? WHERE id = ?")
      .bind(endMs ? agShowIso(endMs) : null, agShowN(agClip(input.agent_name, 120)), agShowN(agClip(input.agent_brokerage, 160)), email, email, email, agShowN(agShowDigits(input.agent_phone).slice(-10)), agNow(), s.id).run();
  } else {
    s = await agShowInsert(env, tenant, user, { listing_id: listing ? listing.id : null, address: listing ? listing.address : address, address_key: key, start_at: agShowIso(startMs), end_at: endMs ? agShowIso(endMs) : null, start_local: input.date + " " + input.time, status: "confirmed", role: "listing_agent", source: "manual", agent_name: agClip(input.agent_name, 120) || null, agent_brokerage: agClip(input.agent_brokerage, 160) || null, agent_email: email, agent_phone: agShowDigits(input.agent_phone).slice(-10) || null });
  }
  s = await agShowRow(env, user.id, s.id);
  if (s.agent_email) await agShowAgentSeen(env, user.id, s);
  if (input.feedback) await agShowSaveFeedback(env, user, s.id, input.feedback, input.interest, "manual");
  else if (input.ask === false) await env.DB.prepare("UPDATE ag_showings SET feedback_state = 'skipped', parse_note = 'agent chose no ask' WHERE id = ?").bind(s.id).run();
  else await agShowSchedule(env, user, await agShowRow(env, user.id, s.id), nowMs, false);
  s = await agShowRow(env, user.id, s.id);
  return { ok: true, showing: agShowPublic(s), listing_on: !!listing, note: !listing ? "Saved. Seller updates aren't on for this address, so I won't draft a feedback note." : s.feedback_state === "due" ? "I'll draft the feedback note at " + agShowWhenText(new Date(s.feedback_due_at).getTime(), nowMs) + "." : s.feedback_state === "needs_email" ? "I don't have the agent's email yet. Add it and I'll draft the note." : null };
}
async function agShowSaveFeedback(env, user, id, text, interest, how) {
  const now = agNow(), s = await agShowRow(env, user.id, id);
  if (!s) return { error: "I couldn't find that showing." };
  await env.DB.prepare("UPDATE ag_showings SET feedback_text = ?, feedback_source = ?, feedback_at = ?, interest = COALESCE(?, interest), status = CASE WHEN status = 'confirmed' THEN 'done' ELSE status END, feedback_state = CASE WHEN feedback_state IN ('sent','drafted') THEN feedback_state ELSE 'skipped' END, reminder_state = CASE WHEN reminder_state IN ('sent') THEN reminder_state ELSE 'skipped' END, updated_at = ? WHERE id = ? AND user_id = ?")
    .bind(agClip(text, 1200), how || "manual", now, ["high", "medium", "low", "none"].indexOf(interest) >= 0 ? interest : null, now, id, user.id).run();
  if (s.reminder_state === "drafted") await agShowDismissApproval(env, s.reminder_approval_id);
  return { ok: true };
}
function agShowPublic(s) {
  const ms = new Date(s.start_at).getTime();
  return { id: s.id, listing_id: s.listing_id, address: s.address, start_at: s.start_at, end_at: s.end_at, day: agShowDayShort(ms), time: agShowTime12(ms), status: s.status, source: s.source, agent: s.agent_name, brokerage: s.agent_brokerage, agent_email: s.agent_email, feedback: s.feedback_text, interest: s.interest, feedback_state: s.feedback_state, feedback_due_at: s.feedback_due_at, approval_id: s.feedback_approval_id, reminder_state: s.reminder_state };
}
async function agShowList(env, user, input, nowMs) {
  const days = Math.min(Math.max(Number(input && input.days) || 14, 1), 120);
  const since = agShowIso((nowMs || Date.now()) - days * 86400000);
  let rows = ((await env.DB.prepare("SELECT * FROM ag_showings WHERE user_id = ? AND start_at >= ? ORDER BY start_at DESC LIMIT 60").bind(user.id, since).all()).results) || [];
  if (input && input.address) { const st = typeof agAddrStreet === "function" ? agAddrStreet(input.address) : agShowNorm(input.address); rows = rows.filter(function(s) { return (typeof agAddrStreet === "function" ? agAddrStreet(s.address) : agShowNorm(s.address)).indexOf(st) >= 0; }); }
  return rows.map(agShowPublic);
}
async function agShowTodayData(env, user, local) {
  await agShowEnsureTables(env);
  const from = agShowLocalToUtc(local.date, "00:00"), to = agShowLocalToUtc(agShowAddDays(local.date, 2), "00:00");
  const rows = ((await env.DB.prepare("SELECT * FROM ag_showings WHERE user_id = ? AND role = 'listing_agent' AND status <> 'cancelled' AND start_at >= ? AND start_at < ? ORDER BY start_at").bind(user.id, agShowIso(from), agShowIso(to)).all()).results) || [];
  const fb = ((await env.DB.prepare("SELECT * FROM ag_showings WHERE user_id = ? AND feedback_at >= ? ORDER BY feedback_at DESC LIMIT 5").bind(user.id, agShowIso(from - 86400000)).all()).results) || [];
  return { showings: rows.map(agShowPublic), feedback_in: fb.map(agShowPublic) };
}
async function agShowExportRows(env, user) {
  await agShowEnsureTables(env);
  const q = async function(sql) { return ((await env.DB.prepare(sql).bind(user.id).all()).results) || []; };
  return { seller_listings: await q("SELECT * FROM ag_seller_listings WHERE user_id = ? ORDER BY id"), showings: await q("SELECT * FROM ag_showings WHERE user_id = ? ORDER BY id"), showing_agents: await q("SELECT * FROM ag_showing_agents WHERE user_id = ? ORDER BY id"), seller_reports: await q("SELECT id, listing_id, week_key, status, document_id, approval_id, sent_at, created_at FROM ag_seller_reports WHERE user_id = ? ORDER BY id"), showing_mail: await q("SELECT mail_id, event_type, status, verified, created_at FROM ag_showing_mail WHERE user_id = ? ORDER BY created_at") };
}
async function agShowDeleteUserData(env, userId) {
  const tables = ["ag_showing_mail", "ag_showing_sends", "ag_showings", "ag_showing_agents", "ag_seller_reports", "ag_seller_listings"];
  for (let i = 0; i < tables.length; i++) { try { await env.DB.prepare("DELETE FROM " + tables[i] + " WHERE user_id = ?").bind(userId).run(); } catch (e) { /* table may not exist yet */ } }
}

/* S15 (plan §11, QA 2026-11-24): deleting a listing, or marking an address "Not mine", deletes its showing data: the showings (agent names, emails,
   phones, feedback), their parsed-mail rows, the weekly report rows, the module's drafts still waiting on Today, the module's Today lines, and every
   showing agent left with no showing at all (an agent who said "no thanks" keeps only the email and the opt-out, so it is still honoured). Emails
   already sent and report PDFs already in Documents are the agent's own records and stay (a PDF can be deleted from Documents). */
async function agShowDeleteListingData(env, user, listingId, key, opts) {
  opts = opts || {};
  const lid = listingId || -1, k = key || "(no address)";
  const rows = ((await env.DB.prepare("SELECT id, agent_email, feedback_approval_id, reminder_approval_id FROM ag_showings WHERE user_id = ? AND (listing_id = ? OR (listing_id IS NULL AND address_key = ?))").bind(user.id, lid, k).all()).results) || [];
  const now = agNow(), emails = {};
  for (let i = 0; i < rows.length; i++) {
    const s = rows[i];
    await agShowDismissApproval(env, s.feedback_approval_id); await agShowDismissApproval(env, s.reminder_approval_id);
    for (const src of ["showlate:", "showemail:", "showreply:", "showauto:", "showcheck:"]) await env.DB.prepare("UPDATE ag_tasks SET status = 'done', done_at = ? WHERE user_id = ? AND source = ? AND status = 'open'").bind(now, user.id, src + s.id).run();
    await env.DB.prepare("DELETE FROM ag_showing_mail WHERE user_id = ? AND showing_id = ?").bind(user.id, s.id).run();
    await env.DB.prepare("DELETE FROM ag_showing_sends WHERE user_id = ? AND showing_id = ?").bind(user.id, s.id).run();
    await env.DB.prepare("DELETE FROM ag_showings WHERE id = ? AND user_id = ?").bind(s.id, user.id).run();
    if (s.agent_email) emails[String(s.agent_email).toLowerCase()] = true;
  }
  const reps = listingId && !opts.keepReports ? ((await env.DB.prepare("SELECT id, approval_id FROM ag_seller_reports WHERE user_id = ? AND listing_id = ?").bind(user.id, listingId).all()).results) || [] : [];
  for (let i = 0; i < reps.length; i++) { await agShowDismissApproval(env, reps[i].approval_id); await env.DB.prepare("DELETE FROM ag_seller_reports WHERE id = ? AND user_id = ?").bind(reps[i].id, user.id).run(); }
  for (const src of ["showsuggest:" + k, "showstop:" + lid, "showoptout:seller:" + lid]) await env.DB.prepare("UPDATE ag_tasks SET status = 'done', done_at = ? WHERE user_id = ? AND source = ? AND status = 'open'").bind(now, user.id, src).run();
  let agents = 0;
  for (const e of Object.keys(emails)) {
    const left = await env.DB.prepare("SELECT id FROM ag_showings WHERE user_id = ? AND lower(agent_email) = ? LIMIT 1").bind(user.id, e).first();
    if (left) continue;
    await env.DB.prepare("DELETE FROM ag_showing_agents WHERE user_id = ? AND email = ? AND opted_out_at IS NULL").bind(user.id, e).run();
    await env.DB.prepare("UPDATE ag_showing_agents SET name = NULL, brokerage = NULL, phone = NULL, showings = 0 WHERE user_id = ? AND email = ?").bind(user.id, e).run();
    agents++;
  }
  if (!opts.quiet) await agLog(env, user.id, "showings_deleted", (key || "listing " + lid) + ": " + rows.length + " showings, " + reps.length + " reports");
  return { showings: rows.length, reports: reps.length, agents: agents };
}
/* Per-person erase (PIPEDA request from a showing agent): their contact details leave every showing and the agent list; an opt-out is kept as the bare
   email so they are never written to again. */
async function agShowEraseAgent(env, user, email) {
  const e = String(email || "").trim().toLowerCase();
  if (!e || e.indexOf("@") < 0) return { error: "Which agent's email?" };
  const r = await env.DB.prepare("UPDATE ag_showings SET agent_name = NULL, agent_brokerage = NULL, agent_email = NULL, agent_phone = NULL, updated_at = ? WHERE user_id = ? AND lower(agent_email) = ?").bind(agNow(), user.id, e).run();
  await env.DB.prepare("DELETE FROM ag_showing_agents WHERE user_id = ? AND email = ? AND opted_out_at IS NULL").bind(user.id, e).run();
  await env.DB.prepare("UPDATE ag_showing_agents SET name = NULL, brokerage = NULL, phone = NULL, showings = 0 WHERE user_id = ? AND email = ?").bind(user.id, e).run();
  await agLog(env, user.id, "showing_agent_erased", e);
  return { ok: true, showings: (r.meta && r.meta.changes) || 0 };
}

/* ---------- chat tools ---------- */
const AG_SHOWING_TOOLS = [
  { name: "record_showing", description: "Record a showing on one of the agent's listings that did not come through ShowingTime (a lockbox call, an open-house visitor's agent, a showing the agent mentions), optionally with the feedback already received. Matched by address and start time, so saying it twice never doubles it. Never invent an email address: leave agent_email out unless the agent gives it.", input_schema: { type: "object", properties: {
    address: { type: "string" }, city: { type: "string" }, date: { type: "string", description: "YYYY-MM-DD, Toronto time" }, time: { type: "string", description: "HH:MM 24h start" }, end_time: { type: "string", description: "HH:MM 24h end, if known" }, agent_name: { type: "string" }, agent_brokerage: { type: "string" }, agent_email: { type: "string", description: "only when the agent gave it" }, agent_phone: { type: "string" }, feedback: { type: "string", description: "feedback already received, in the agent's words" }, interest: { type: "string", description: "high, medium, low or none" }, ask: { type: "boolean", description: "false when the agent does not want a feedback note for this showing" } }, required: ["address", "date", "time"], additionalProperties: false } },
  { name: "list_showings", description: "Showings on the agent's listings that NRG Agent knows about (from ShowingTime emails in Outlook and ones recorded by hand): when, which agent and brokerage, feedback received, and whether a feedback note is due, drafted or sent. Use it for any question about showings or feedback on a listing.", input_schema: { type: "object", properties: { address: { type: "string" }, days: { type: "integer", description: "look-back in days, default 14" } }, additionalProperties: false } },
  { name: "set_seller_updates", description: "Switch seller updates on or off for one of the agent's listings, only when the agent asks: the feedback note to the showing agent two hours after each showing, and the weekly seller report (email + PDF, default Monday 7:00 am). Both are drafts the agent sends with a tap. Automatic sending can't be switched on from chat: feedback notes can go automatically only when the agent sets that on the listing in the app, and weekly reports never send automatically.", input_schema: { type: "object", properties: {
    address: { type: "string" }, city: { type: "string" }, mls: { type: "string", description: "MLS® number, if known" }, client_name: { type: "string", description: "the seller client" }, feedback: { type: "string", description: "on or off" }, report: { type: "string", description: "on or off" }, report_day: { type: "string", description: "monday ... sunday" }, report_time: { type: "string", description: "HH:MM 24h, Toronto time" }, report_to: { type: "array", items: { type: "string" }, description: "seller email addresses, only as given" } }, required: ["address"], additionalProperties: false } },
  { name: "preview_seller_report", description: "Build this week's seller report for one listing now (showings, feedback, market, competing listings and recent sales when available) as a PDF for the agent to read. Creates no email. Takes about a minute; never describe the report before calling this.", input_schema: { type: "object", properties: { address: { type: "string" } }, required: ["address"], additionalProperties: false } },
  { name: "send_seller_report_now", description: "Prepare this week's seller report for one listing as an email draft with the PDF attached, waiting on Today for the agent's tap. It never sends by itself. Use when the agent wants the report out before Monday.", input_schema: { type: "object", properties: { address: { type: "string" } }, required: ["address"], additionalProperties: false } }
];
function agShowOnOff(v, fallback) { const s = String(v == null ? "" : v).toLowerCase(); return /^(on|yes|true|draft)$/.test(s) ? "draft" : /^(off|no|false|stop)$/.test(s) ? "off" : /^auto/.test(s) ? "auto" : fallback; }
async function agShowingsTool(env, user, name, input, cards, opts) {
  if (AG_SHOWING_TOOLS.map(function(t) { return t.name; }).indexOf(name) < 0) return undefined;
  await agShowEnsureTables(env);
  input = input || {};
  const tenant = user._tenant || await agTenantFor(env, user), nowMs = agShowNowMs(opts);
  if (name === "record_showing") {
    const r = await agShowRecord(env, tenant, user, input, opts);
    if (r.ok && cards) cards.push({ type: "showings", items: [r.showing] });
    return r;
  }
  if (name === "list_showings") {
    const items = await agShowList(env, user, input, nowMs);
    if (cards && items.length) cards.push({ type: "showings", items: items.slice(0, 12) });
    return { ok: true, count: items.length, showings: items.slice(0, 30) };
  }
  if (name === "set_seller_updates") {
    let client = null;
    if (input.client_name && typeof agFindClient === "function") client = await agFindClient(env, user.id, input.client_name);
    const day = AG_SHOW_WEEKDAYS.map(function(d) { return d.toLowerCase(); }).indexOf(String(input.report_day || "").toLowerCase());
    const r = await agShowListingSave(env, tenant, user, { address: input.address, city: input.city, mls: input.mls, client_id: client ? client.id : undefined, feedback_mode: input.feedback ? agShowOnOff(input.feedback, undefined) : undefined, report_mode: input.report ? agShowOnOff(input.report, undefined) : undefined, report_weekday: day >= 0 ? day + 1 : undefined, report_time: input.report_time, report_to: Array.isArray(input.report_to) ? input.report_to : undefined, seller_restart_confirmed: false, via: "chat" }); /* N2 (QA re-verification): the model can never restart a seller's stopped reports; only the agent's own confirm tap in the app (POST /api/showings/listings/<id> with seller_restart_confirmed: true) does */
    if (r.ok && cards) cards.push({ type: "seller_updates", listing: r.listing });
    if (r.needs_confirmation) r.reply_rule = "Tell the agent in one or two sentences that the seller stopped these reports, and that only the agent can turn them back on, from this listing in the app, where they confirm the seller asked to restart them. You cannot restart them from chat. Do not retry.";
    if (r.warning) r.reply_rule = "Say this to the agent plainly: " + r.warning;
    return r;
  }
  if (name === "preview_seller_report" || name === "send_seller_report_now") {
    const L = await agShowListingFor(env, user.id, input.address, null, null);
    if (!L || L.status === "ignored") return { error: "Seller updates aren't on for " + agClip(input.address, 120) + " yet. Ask me to turn them on for this listing first." };
    const local = agShowLocalOf(nowMs), win = agShowReportWindow(local.date);
    if (name === "preview_seller_report") {
      const r = await agShowBuildReport(env, tenant, user, L, win, Object.assign({}, opts || {}, { mode: "preview" }));
      if (r.stopped) return { error: "This listing is no longer active, so there is no weekly report." };
      if (cards && r.doc) cards.push({ type: "document", doc: r.doc });
      return { ok: true, doc: r.doc, showings: r.facts.showing_count, feedback: r.facts.feedback_count, warnings: agShowWarningText(r.facts.warnings) };
    }
    /* S4: never a draft to a seller who opted out */
    if (L.opted_out_at) return { error: "The seller asked to stop the weekly reports on " + agShowDateText(String(L.opted_out_at).slice(0, 10)) + " (" + agShowOptOutHow(L.opt_out_by) + "), so I won't draft one. If they asked you to restart them, turn the reports back on from the listing in the app and confirm it there.", opted_out: true };
    const existing = await env.DB.prepare("SELECT * FROM ag_seller_reports WHERE listing_id = ? AND week_key = ? AND user_id = ?").bind(L.id, win.week_key, user.id).first();
    if (existing && existing.status === "drafted") return { ok: true, already: true, approval_id: existing.approval_id, text: "This week's report is already drafted and waiting on Today." };
    if (existing && existing.status === "sent") return { ok: true, already: true, text: "This week's report was already sent." };
    const now = agNow(), nowIso = agShowIso(nowMs);
    /* QA S17 (related): claim the week's row first, exactly like the weekly cron, so the two can never both draft it */
    let claimed = false;
    if (!existing) { const ins = await env.DB.prepare("INSERT OR IGNORE INTO ag_seller_reports (tenant_id, user_id, listing_id, week_key, covered_from, covered_to, status, source, claim_at, tries, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)").bind(tenant.id, user.id, L.id, win.week_key, win.from, win.to, "claimed", "manual", nowIso, 1, now, now).run(); claimed = !!(ins.meta && ins.meta.changes); }
    else {
      const fresh = existing.status === "claimed" && Date.parse(existing.claim_at || "") >= nowMs - AG_SHOW_CAPS.report_stale_min * 60000;
      if (fresh) return { ok: true, already: true, busy: true, text: "This week's report is being prepared right now; it will be on Today in a minute or two." };
      const re = await env.DB.prepare("UPDATE ag_seller_reports SET status = 'claimed', source = 'manual', claim_at = ?, tries = tries + 1, updated_at = ? WHERE id = ? AND status = ?").bind(nowIso, now, existing.id, existing.status).run();
      claimed = !!(re.meta && re.meta.changes);
    }
    if (!claimed) return { ok: true, already: true, busy: true, text: "This week's report is being prepared right now; it will be on Today in a minute or two." };
    const rep = await env.DB.prepare("SELECT * FROM ag_seller_reports WHERE listing_id = ? AND week_key = ? AND user_id = ?").bind(L.id, win.week_key, user.id).first();
    let r;
    try { r = await agShowBuildReport(env, tenant, user, L, win, Object.assign({}, opts || {}, { mode: "draft", report_id: rep.id })); }
    catch (e) { await env.DB.prepare("UPDATE ag_seller_reports SET status = 'failed', error = ?, updated_at = ? WHERE id = ?").bind(agClip(String(e && e.message || e), 200), agNow(), rep.id).run(); return { error: "I couldn't build the report just now. Try again in a few minutes." }; }
    if (r.stopped || r.opted_out) { await env.DB.prepare("UPDATE ag_seller_reports SET status = 'skipped', updated_at = ? WHERE id = ?").bind(agNow(), rep.id).run(); return { error: r.stopped ? "This listing is no longer active, so there is no weekly report." : "The seller asked to stop the weekly reports, so I won't draft one." }; }
    await env.DB.prepare("UPDATE ag_seller_reports SET status = 'drafted', document_id = ?, approval_id = ?, warnings_json = ?, updated_at = ? WHERE id = ?").bind(r.doc.id, r.approval_id, JSON.stringify(r.facts.warnings), agNow(), rep.id).run();
    if (cards) cards.push({ type: "document", doc: r.doc });
    return { ok: true, approval_id: r.approval_id, doc: r.doc, to: r.to, text: "Drafted. It's waiting on Today for you to review and send; nothing has gone out." };
  }
  return undefined;
}

/* ---------- API: /api/showings/... (signed-in, same-origin; the router checks both, this re-checks) ----------
   B1: every id in a path or body is looked up with the signed-in user's id (agShowListingById, agShowRow, agShowOwnClient, agShowOwnDeal) before use. */
async function agShowBody(request) { try { return await request.json(); } catch (e) { return {}; } }
async function agShowingsApi(request, env, user, path, url, opts) {
  if (!user) return agJson({ ok: false, error: "Please sign in again.", signed_in: false }, 401);
  if (request.method !== "GET" && request.headers.get("origin") && request.headers.get("origin") !== url.origin) return agJson({ ok: false, error: "Forbidden." }, 403);
  await agShowEnsureTables(env);
  const tenant = await agTenantFor(env, user), nowMs = agShowNowMs(opts), post = request.method === "POST";
  if (path === "/api/showings" && !post) return agJson({ ok: true, showings: await agShowList(env, user, { days: Number(url.searchParams.get("days")) || 14, address: url.searchParams.get("address") || "" }, nowMs) });
  if (path === "/api/showings/today" && !post) return agJson(Object.assign({ ok: true }, await agShowTodayData(env, user, agShowLocalOf(nowMs))));
  if (path === "/api/showings/listings" && !post) { const rows = ((await env.DB.prepare("SELECT * FROM ag_seller_listings WHERE user_id = ? AND status <> 'ignored' ORDER BY updated_at DESC").bind(user.id).all()).results) || []; const fl = await agShowTenantFlags(env, tenant.id); return agJson({ ok: true, listings: rows.map(agShowListingPublic), shadow: fl.shadow, feedback_auto: { validated: fl.feedback_auto_validated, by: fl.feedback_auto_by, at: fl.feedback_auto_at, active: fl.feedback_auto_validated && !fl.shadow }, report_auto_available: AG_SHOW_REPORT_AUTO_ALLOWED }); }
  if (!post) return agJson({ ok: false, error: "Not found." }, 404);
  const b = await agShowBody(request);
  if (path === "/api/showings/listings") { const r = await agShowListingSave(env, tenant, user, Object.assign({}, b, { via: "app" })); return agJson(Object.assign({ ok: !r.error }, r), r.error ? 400 : 200); }
  const lm = path.match(/^\/api\/showings\/listings\/(\d+)(\/off|\/delete)?$/);
  if (lm) {
    const L = await agShowListingById(env, user.id, parseInt(lm[1], 10));
    if (!L) return agJson({ ok: false, error: "Not found." }, 404);
    if (lm[2] === "/off") { await env.DB.prepare("UPDATE ag_seller_listings SET feedback_mode = 'off', report_mode = 'off', updated_at = ? WHERE id = ? AND user_id = ?").bind(agNow(), L.id, user.id).run(); return agJson({ ok: true, listing: agShowListingPublic(await agShowListingById(env, user.id, L.id)) }); }
    if (lm[2] === "/delete") { const d = await agShowDeleteListingData(env, user, L.id, L.address_key); await env.DB.prepare("DELETE FROM ag_seller_listings WHERE id = ? AND user_id = ?").bind(L.id, user.id).run(); return agJson({ ok: true, deleted: d }); }
    const r = await agShowListingSave(env, tenant, user, Object.assign({}, b, { address: L.address, city: L.city, via: "app" }));
    return agJson(Object.assign({ ok: !r.error }, r), r.error ? 400 : 200);
  }
  if (path === "/api/showings/ignore") {
    const address = agClip(b.address, 200); if (!address) return agJson({ ok: false, error: "Which address?" }, 400);
    const key = agShowKey(address, b.city), row = await agShowListingFor(env, user.id, address, b.city || null, null);
    if (row) await env.DB.prepare("UPDATE ag_seller_listings SET status = 'ignored', feedback_mode = 'off', report_mode = 'off', unsub_token = COALESCE(unsub_token, ?), updated_at = ? WHERE id = ? AND user_id = ?").bind(agRandomHex(16), agNow(), row.id, user.id).run();
    else await env.DB.prepare("INSERT OR IGNORE INTO ag_seller_listings (tenant_id, user_id, address, address_key, status, feedback_mode, report_mode, unsub_token, created_at, updated_at) VALUES (?,?,?,?,'ignored','off','off',?,?,?)").bind(tenant.id, user.id, address, key, agRandomHex(16), agNow(), agNow()).run();
    const d = await agShowDeleteListingData(env, user, row ? row.id : null, row ? row.address_key : key);
    return agJson({ ok: true, deleted: d });
  }
  if (path === "/api/showings/agents/optin") {
    const e = String(b.email || "").trim().toLowerCase(); if (!e) return agJson({ ok: false, error: "Which agent?" }, 400);
    const r = await env.DB.prepare("UPDATE ag_showing_agents SET opted_out_at = NULL WHERE user_id = ? AND email = ? AND opted_out_at IS NOT NULL").bind(user.id, e).run();
    await env.DB.prepare("UPDATE ag_tasks SET status = 'done', done_at = ? WHERE user_id = ? AND source = ? AND status = 'open'").bind(agNow(), user.id, "showoptout:agent:" + e).run();
    if (r.meta && r.meta.changes) await agLog(env, user.id, "showing_agent_optin", e + " (undo by the agent)");
    return agJson({ ok: true, undone: !!(r.meta && r.meta.changes) });
  }
  if (path === "/api/showings/agents/erase") { const r = await agShowEraseAgent(env, user, b.email); return agJson(Object.assign({ ok: !r.error }, r), r.error ? 400 : 200); }
  if (path === "/api/showings/record") { const r = await agShowRecord(env, tenant, user, b, opts); return agJson(Object.assign({ ok: !r.error }, r), r.error ? 400 : 200); }
  /* 2026-11-29: the feedback-autopilot validation switch (owner + confirm to turn on; anyone on the tenant may turn it off). No chat tool calls this. */
  if (path === "/api/showings/auto-feedback") { const r = await agShowSetAutoFeedback(env, tenant, user, b); return agJson(r.error ? { ok: false, error: r.error, needs_confirmation: !!r.needs_confirmation, needs_sample: !!r.needs_sample, needs_auth: !!r.needs_auth } : r, r.error ? (r.status || 400) : 200); }
  if (path === "/api/showings/shadow") {
    if (typeof agIsOwner === "function" && !agIsOwner(tenant, user)) return agJson({ ok: false, error: "Only the account owner can change this." }, 403);
    return agJson(await agShowSetShadow(env, tenant.id, b.on !== false));
  }
  if (path === "/api/showings/report/preview") {
    const L = b.listing_id ? await agShowListingById(env, user.id, Number(b.listing_id)) : null;
    if (!L) return agJson({ ok: false, error: "Not found." }, 404);
    /* include_today: the seven days up to and including today (the journey step's showing from 3 h ago counts whatever the hour); default = the weekly window, to yesterday */
    const today = agShowLocalOf(nowMs).date;
    const r = await agShowBuildReport(env, tenant, user, L, agShowReportWindow(b.include_today === true ? agShowAddDays(today, 1) : today), Object.assign({}, opts || {}, { dry: b.dry !== false, mode: "preview" }));
    return agJson({ ok: true, stopped: !!r.stopped, facts: r.facts, body: r.body || null, doc: r.doc || null, to: r.to || [] });
  }
  const sm = path.match(/^\/api\/showings\/(\d+)\/(feedback|recipient)$/);
  if (sm) {
    const s = await agShowRow(env, user.id, parseInt(sm[1], 10));
    if (!s) return agJson({ ok: false, error: "Not found." }, 404);
    if (sm[2] === "feedback") { const r = await agShowSaveFeedback(env, user, s.id, agClip(b.feedback, 1200), b.interest, "manual"); return agJson(Object.assign({ ok: !r.error }, r)); }
    const to = String(b.to || "").trim().toLowerCase();
    if (!(typeof agEmailOk === "function" ? agEmailOk(to) : /@/.test(to))) return agJson({ ok: false, error: "That doesn't look like an email address I can send to." }, 400);
    /* S12: the note waits for its own due time (end + 2 h, out of quiet hours), never "now" for a showing that hasn't happened yet */
    /* 2026-11-29: the late-import rule is about an email processed late; an address the agent adds herself asks for the note, so a late one is drafted now
       (inside waking hours). A typed-in address never auto-sends (agShowAutoGate: recipient_unverified), so this is always a draft for her tap. */
    let d = agShowFeedbackDue(new Date(s.start_at).getTime(), s.end_at ? new Date(s.end_at).getTime() : null, nowMs);
    if (d.state === "skipped") d = { state: "due", late: true, due: agShowQuietRoll(nowMs) };
    await env.DB.prepare("UPDATE ag_showings SET agent_email = ?, agent_email_src = 'manual', feedback_state = CASE WHEN feedback_state = 'needs_email' THEN ? ELSE feedback_state END, feedback_due_at = CASE WHEN feedback_state = 'needs_email' THEN ? ELSE feedback_due_at END, updated_at = ? WHERE id = ? AND user_id = ?").bind(to, d.state, d.due ? agShowIso(d.due) : null, agNow(), s.id, user.id).run();
    await agShowAgentSeen(env, user.id, await agShowRow(env, user.id, s.id));
    await env.DB.prepare("UPDATE ag_tasks SET status = 'done', done_at = ? WHERE user_id = ? AND source = ? AND status = 'open'").bind(agNow(), user.id, "showemail:" + s.id).run();
    return agJson({ ok: true, showing: agShowPublic(await agShowRow(env, user.id, s.id)) });
  }
  return agJson({ ok: false, error: "Not found." }, 404);
}
/* Public seller unsubscribe (pre-auth route; the token is a random per-listing value, no secret needed). Turns the weekly report off, nothing else.
   S5: link scanners (Defender Safe Links, Mimecast) open every link in a message, so the GET only shows a page with a button; the POST does it. */
async function agShowUnsubscribe(request, env, url) {
  await agShowEnsureTables(env);
  const post = request.method === "POST";
  let t = String(url.searchParams.get("t") || "");
  if (post) {
    const origin = request.headers.get("origin");
    if (origin && origin !== url.origin && origin !== "null") t = "";
    else { try { const fd = await request.formData(); t = String(fd.get("t") || t); } catch (e) { /* the query string token stands */ } }
  }
  /* plain page (copy review C6): the tenant's business name on top when the link is valid, so the seller sees whose report stopped; no new styling */
  const page = function(msg, business, form) { return new Response("<!doctype html><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"robots\" content=\"noindex\"><title>Weekly reports" + (business ? " – " + agShowHtml(business) : "") + "</title><body style=\"font-family:-apple-system,Segoe UI,Arial,sans-serif;max-width:520px;margin:48px auto;padding:0 16px;color:#13131a\">" + (business ? "<p><strong>" + agShowHtml(business) + "</strong></p>" : "") + "<p>" + msg + "</p>" + (form || "") + "</body>", { headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store", "X-Robots-Tag": "noindex" } }); };
  const dead = "This link no longer works. To stop the weekly reports, reply \"stop reports\" to the most recent one.";
  if (!/^[a-f0-9]{32}$/.test(t)) return page(dead);
  const L = await env.DB.prepare("SELECT l.*, c.name AS client_name FROM ag_seller_listings l LEFT JOIN ag_clients c ON c.id = l.client_id AND c.user_id = l.user_id WHERE l.unsub_token = ?").bind(t).first();
  if (!L) return page(dead);
  let business = "";
  try { const tn = L.tenant_id ? await env.DB.prepare("SELECT name FROM ag_tenants WHERE id = ?").bind(L.tenant_id).first() : null; business = tn && tn.name ? String(tn.name).trim() : ""; } catch (e) { business = ""; } /* the page still works without the name */
  const short = agShowHtml(agShowShort(L.address));
  if (!post) return page("Stop the weekly reports for " + short + "? Your listing is not affected.", business, "<form method=\"post\" action=\"/api/showings/unsubscribe\"><input type=\"hidden\" name=\"t\" value=\"" + t + "\"><button type=\"submit\" style=\"font:inherit;padding:10px 18px;border-radius:8px;border:1px solid #13131a;background:#13131a;color:#fff;cursor:pointer\">Stop the weekly reports</button></form>");
  if (!L.opted_out_at || L.report_mode !== "off") await agShowSellerOptOut(env, L.user_id, L, "link", agNow(), null, null);
  return page("Done. You won't receive any more weekly reports for " + short + ". Your listing is not affected, and if you change your mind, just reply to your agent's last email.", business);
}
/* AG_SHOWINGS_END */
