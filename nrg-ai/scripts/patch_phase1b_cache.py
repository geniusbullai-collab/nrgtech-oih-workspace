#!/usr/bin/env python3
"""Phase 1b: prompt caching. callClaude accepts a string or an array of system blocks;
chat handler sends [stable prompt + always-on KB docs (cached)] + [dynamic KB docs]."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_PHASE1B */"
if MARK in src:
    print("phase 1b already applied"); sys.exit(0)
def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count: raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:90]))
    src = src.replace(old, new)

# callClaude: system may be a string or an array of {type:"text", text, cache_control?} blocks
rep("""      max_tokens: maxTokens,
      system: systemPrompt,
      thinking: { type: "disabled" },
      messages: messages""",
"""      max_tokens: maxTokens,
      system: systemPrompt,
      thinking: { type: "disabled" },
      messages: messages""")  # unchanged shape; JSON.stringify handles both string and array
# record cache usage on the result for logging
rep("""  const result = { text: "", truncated: data && data.stop_reason === "max_tokens" };
  if (data && Array.isArray(data.content)) {""",
"""  const result = { text: "", truncated: data && data.stop_reason === "max_tokens",
    usage: (data && data.usage) ? { input: data.usage.input_tokens, output: data.usage.output_tokens, cacheRead: data.usage.cache_read_input_tokens || 0, cacheWrite: data.usage.cache_creation_input_tokens || 0 } : null };
  if (data && Array.isArray(data.content)) {""")

# selectKbDocs -> split into always/dynamic
rep("""  var budget = NRG_AI_KB_CHAR_BUDGET, out = [];
  chosen.forEach(function(d) {
    if (d.content.length <= budget) { out.push(d); budget -= d.content.length; }
  });
  return out;
}""",
"""  var budget = NRG_AI_KB_CHAR_BUDGET, out = [];
  chosen.forEach(function(d) {
    if (d.content.length <= budget) { out.push(d); budget -= d.content.length; }
  });
  return out;
}
""" + MARK + """
function buildNrgAiSystemBlocks(kbDocs) {
  var stable = kbDocs.filter(function(d) { return NRG_AI_KB_ALWAYS.indexOf(d.id) !== -1; });
  var dynamic = kbDocs.filter(function(d) { return NRG_AI_KB_ALWAYS.indexOf(d.id) === -1; });
  var blocks = [{ type: "text", text: NRG_AI_SYSTEM_PROMPT + buildKbPromptText(stable), cache_control: { type: "ephemeral" } }];
  if (dynamic.length) {
    blocks.push({ type: "text", text: "\\n\\nADDITIONAL NRGTECH KNOWLEDGE relevant to the latest messages:\\n\\n" +
      dynamic.map(function(d) { return "<<< " + d.title + " >>>\\n" + d.content; }).join("\\n\\n") });
  }
  return blocks;
}""")

rep("""  const systemPromptWithKb = NRG_AI_SYSTEM_PROMPT + buildKbPromptText(kbDocs);
  const startedAt = Date.now();
  let aiReply;
  try {
    const result = await callClaude(env, systemPromptWithKb, messages, 1100);
    aiReply = result.text;
  } catch (e) {""",
"""  const systemBlocks = buildNrgAiSystemBlocks(kbDocs);
  const startedAt = Date.now();
  let aiReply, usage = null;
  try {
    const result = await callClaude(env, systemBlocks, messages, 1100);
    aiReply = result.text;
    usage = result.usage;
  } catch (e) {""")
rep("""    meta: { options: parsed.options ? parsed.options.type : null, openQuestions: oq.openQuestions.length, replyChars: parsed.text.length }""",
"""    meta: { options: parsed.options ? parsed.options.type : null, openQuestions: oq.openQuestions.length, replyChars: parsed.text.length, usage: usage }""")
open(W, "w", encoding="utf-8").write(src)
print("phase 1b applied")
