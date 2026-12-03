#!/usr/bin/env python3
"""Part 6 of the 2026-11-30 product-gaps bundle (Content's draft _team/reports/2026-11-30-privacy-google-copy.md, settled by Tech
against what the bundle builds): nrgtech.ca/privacy sections 2, 3, 4, 6 + date (lives in src/worker.js, outside the module blocks),
the /nrg-agent + home integrations tile and note (src/a2_site.js, stage 1 "coming soon"), and the NRG AI KB line (kb/03_packages.md).
Settled alternates: Disconnect revokes at Google (part 5d) -> "asks Google to revoke"; the after-hours autopilot first reply stays
Outlook-only -> the Gmail bullet stays tap-only; sent email text lives in the NRG Agent history in D1 (Today drafts = ag_approvals rows,
chat drafts = the chat history), not R2 -> wording corrected; calendar = calendar.events.owned with add/update after approval; no region claim.
Re-runnable: each replacement is skipped when its new text is already there. Afterwards run patch_a2_site.py and build_kb.py (deploy recipe)."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, A2, KB = os.path.join(ROOT, "src", "worker.js"), os.path.join(ROOT, "src", "a2_site.js"), os.path.join(ROOT, "kb", "03_packages.md")
files = {p: open(p, encoding="utf-8").read() for p in (W, A2, KB)}
done = []
def rep(path, label, old, new):
    s = files[path]
    if new in s: return
    if s.count(old) != 1: sys.exit("%s: anchor found %d times; nothing written" % (label, s.count(old)))
    if "`" in new or "${" in new: sys.exit("%s: backtick or ${ in new copy" % label)
    files[path] = s.replace(old, new, 1); done.append(label)

rep(W, "privacy date", '<div class="legal-updated">Last updated: 5 November 2026.', '<div class="legal-updated">Last updated: 30 November 2026.')
rep(W, "privacy s2 Google", "Google: your email address and calendar events (to show your day and add events you ask for).",
    "Google: your email address, the events on your own Google Calendar (to show your day and to add or update events you approve), and permission to send the emails you approve from your Gmail address. NRG Agent does not read your Gmail inbox.")
rep(W, "privacy s3 AI", "<p><strong>AI processing.</strong> To answer you, NRG Agent sends the relevant text (your message, the context it needs, and, when you ask it to read mail, the content of those emails) to Anthropic's Claude API.",
    "<p><strong>AI processing.</strong> To answer you, NRG Agent sends the relevant text (your message, the context it needs, the calendar events it needs for that answer, and, when you ask it to read Outlook mail, the content of those emails) to Anthropic's Claude API, which drafts and summarises for us.")
S4_NEW = '''      <h2>4. Google user data</h2>
      <p>Connecting a Google account is optional. When you connect one, NRG Agent asks Google for these permissions, and no others:</p>
      <ul>
        <li><strong>Your email address</strong> (basic profile), to show which Google account is connected.</li>
        <li><strong>Your Google Calendar events</strong> (Google permission "calendar.events.owned"). NRG Agent reads the events on calendars you own to show your day on the Today screen, in your morning brief and when you ask in chat. When you ask it to, it creates or updates an event, such as a showing or a meeting, and only after you approve the details. It only changes events it created for you.</li>
        <li><strong>Sending email from your Gmail</strong> (Google permission "gmail.send"). When you approve a draft and tap Send, NRG Agent sends that message from your Gmail address. It cannot read, search, sort or delete anything in your Gmail, and it does not read your inbox.</li>
      </ul>
      <p><strong>How we use it.</strong> We use Google user data only to provide these features to you inside NRG Agent. To draft emails and summarise your day, NRG Agent sends the calendar details and email text needed for that one request to Anthropic's Claude API, which processes it for us as a service provider.</p>
      <p><strong>No AI training.</strong> Google user data is never used to train AI models. We do not use it to develop, improve or train generalized or foundation artificial intelligence or machine learning models, and Anthropic's commercial terms do not allow it to use your data to train its models.</p>
      <p><strong>Sharing.</strong> We do not sell Google user data, use it for advertising, or transfer it to anyone other than our service providers for the features above (Anthropic for AI processing, Cloudflare for hosting and storage), or where the law requires it. People at NRGTech do not read it unless you ask us to for support, it is needed for security, or the law requires it.</p>
      <p><strong>Storage and retention.</strong> Your Google connection is stored encrypted in Cloudflare D1. NRG Agent does not keep a copy of your calendar: it reads events from Google when it needs them, and keeps only a short record (title, time, place and notes) of the events it added for you so it can update them. Event details that appear in your morning brief or a chat answer, and the text of the emails you send through Gmail, are kept in your NRG Agent history in Cloudflare D1 (your chat and the drafts on Today) so you can see them later. That history is deleted when you delete it, when you ask us to, or when your account is deleted (see section 8).</p>
      <p><strong>Removing access.</strong> You can disconnect Google at any time in the app (More → Connections → Disconnect). Disconnecting deletes the stored tokens immediately and asks Google to revoke NRG Agent's access. You can also remove access at <a href="https://myaccount.google.com/permissions" rel="noopener">myaccount.google.com/permissions</a>.</p>
      <p><strong>Limited Use.</strong> NRG Agent's use of information received from Google APIs will adhere to <a href="https://developers.google.com/terms/api-services-user-data-policy" rel="noopener">Google API Services User Data Policy</a>, including the <a href="https://developers.google.com/terms/api-services-user-data-policy#additional_requirements_for_specific_api_scopes" rel="noopener">Limited Use requirements</a>. Information received from Google Workspace APIs (Gmail and Google Calendar) will also adhere to the <a href="https://developers.google.com/workspace/workspace-api-user-data-developer-policy" rel="noopener">Google Workspace API User Data and Developer Policy</a>.</p>
'''
s = files[W]
if S4_NEW not in s:
    a = s.find("      <h2>4. Google user data</h2>\n")
    b = s.find("Disconnecting deletes the stored tokens immediately.</p>\n", a)
    if a < 0 or b < 0 or s.count("      <h2>4. Google user data</h2>\n") != 1: sys.exit("privacy s4: anchors not found; nothing written")
    b += len("Disconnecting deletes the stored tokens immediately.</p>\n")
    if s[a:b].count("<p>") != 2: sys.exit("privacy s4: the old section is not the expected two paragraphs; nothing written")
    files[W] = s[:a] + S4_NEW + s[b:]; done.append("privacy s4 Google user data")
rep(W, "privacy s6 storage", "NRG Agent runs on Cloudflare's network with data stored in Cloudflare D1 and KV.", "NRG Agent runs on Cloudflare's network with data stored in Cloudflare D1, KV and R2.")
rep(A2, "tile email", '["email", "Email", "Outlook today, Gmail planned"],', '["email", "Email", "Outlook today, Gmail sending coming soon"],')
rep(A2, "tile note", "<p class=\"a2-note\">Live today, except WhatsApp and Gmail, which are planned. Founding members help decide what comes next.</p>",
    "<p class=\"a2-note\">Live today, except WhatsApp, which is planned, and sending from Gmail, which is coming soon. Founding members help decide what comes next.</p>")
rep(KB, "kb line", "WhatsApp and Gmail are planned.", "WhatsApp is planned, and sending email from Gmail is coming soon.")
for p, s in files.items(): open(p, "w", encoding="utf-8").write(s)
print("copy applied: %d%s" % (len(done), (" (" + ", ".join(done) + ")") if done else " (all already present)"))
