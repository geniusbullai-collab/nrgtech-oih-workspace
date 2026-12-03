#!/usr/bin/env python3
"""Deterministic visitor-language detection injected into every chat/summary call."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_LANGUAGE_GUARD */"
if MARK in src: print("already applied"); sys.exit(0)
def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count: raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

helpers = MARK + r'''
var NRG_AI_FR_WORDS = ["bonjour","salut","merci","oui","nous","vous","votre","vos","notre","nos","je","suis","avec","pour","une","des","est","sont","site","web","courriel","équipe","equipe","agent","immobilier","immobilière","maison","client","clients","besoin","voudrais","aimerais","cherche","avons","avez","faire","pas","mais","dans","sur","aussi","très","tres","quel","quelle","comment","combien","est-ce","c'est","s'il","plaît","plait","d'un","d'une","l'agence","courtier","courtière","maintenant","semaine","mois"];
var NRG_AI_EN_WORDS = ["hi","hello","hey","thanks","thank","yes","no","we","our","i'm","im","i","am","have","with","for","and","the","is","are","my","me","need","want","looking","site","website","agent","team","brokerage","leads","crm","just","about","what","how","much","can","you","your","do","does","please","would","like","get","start","month","week"];
function nrgAiDetectLanguage(messages) {
  var fr = 0, en = 0, frMsgs = 0, userMsgs = 0, lastUserLang = null;
  for (var i = 0; i < messages.length; i++) {
    if (messages[i].role !== "user") continue;
    var raw = String(messages[i].content || "");
    var text = raw.toLowerCase().replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, " ").replace(/https?:\/\/\S+|\b[\w-]+\.(ca|com|net|org|io)\b/g, " ");
    var words = text.replace(/[^a-zàâçéèêëîïôûùüÿœæ'\- ]/g, " ").split(/\s+/).filter(Boolean);
    if (words.length < 3) continue;
    userMsgs++;
    var f = 0, e = 0;
    words.forEach(function(w) { if (NRG_AI_FR_WORDS.indexOf(w) !== -1) f++; if (NRG_AI_EN_WORDS.indexOf(w) !== -1) e++; });
    if (/[àâçéèêëîïôûùœ]/.test(text)) f += 2;
    var msgLang = (f >= 2 && f > e) ? "fr" : ((e >= 1 && e >= f) ? "en" : null);
    if (msgLang === "fr") frMsgs++;
    if (msgLang) lastUserLang = msgLang;
    fr += f; en += e;
  }
  if (!userMsgs) return { lang: "en", confidence: "default", frMsgs: 0, userMsgs: 0 };
  if (lastUserLang === "fr" && frMsgs >= 1) return { lang: "fr", confidence: "detected", frMsgs: frMsgs, userMsgs: userMsgs };
  return { lang: "en", confidence: lastUserLang ? "detected" : "default", frMsgs: frMsgs, userMsgs: userMsgs };
}
function nrgAiLanguageBlock(det) {
  if (det.lang === "fr") return { type: "text", text: "\n\nVISITOR LANGUAGE: French (the visitor wrote a full message in French). Reply in French, with French option chips, until they switch to English themselves." };
  return { type: "text", text: "\n\nVISITOR LANGUAGE: English" + (det.confidence === "default" ? " (no full message in another language yet; names, emails and short answers do not count)" : "") + ". Reply in English only. Do not switch languages and do not ask which language they prefer." };
}

'''
rep("async function callClaude(env, systemPrompt, messages, maxTokens) {", helpers + "async function callClaude(env, systemPrompt, messages, maxTokens) {")

# chat handler: inject every turn (after returning-visitor block)
rep("""  if (returningBlock) systemBlocks.push(returningBlock);""",
"""  if (returningBlock) systemBlocks.push(returningBlock);
  const langDet = nrgAiDetectLanguage(safeHistory);
  systemBlocks.push(nrgAiLanguageBlock(langDet));""")
# log it
rep("""tools: toolCalls, returning: !!returningBlock }""", """tools: toolCalls, returning: !!returningBlock, lang: langDet.lang }""")

# summary handler: state the language explicitly instead of letting the model infer it
rep("""    const result = await callClaude(env, NRG_AI_SUMMARY_PROMPT, [
      { role: "user", content: "Conversation transcript:\\n\\n" + transcriptText }
    ], 600);""",
"""    const summaryLang = nrgAiDetectLanguage(safeHistory).lang;
    const result = await callClaude(env, NRG_AI_SUMMARY_PROMPT + " The visitor's language is " + (summaryLang === "fr" ? "French: write needs_summary in French." : "English: write needs_summary in English."), [
      { role: "user", content: "Conversation transcript:\\n\\n" + transcriptText }
    ], 600);""")

open(W, "w", encoding="utf-8").write(src)
print("language guard applied")
