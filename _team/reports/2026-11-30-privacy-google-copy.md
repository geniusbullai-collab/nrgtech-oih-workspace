# nrgtech.ca/privacy + /nrg-agent: Google OAuth copy (draft for Tech)

Content, 2026-11-30. Draft only; nothing in `nrg-ai/src` was edited. Tech pastes these blocks in the Gmail bundle.

**Where the text lives today**
- Privacy page: `nrg-ai/src/worker.js` lines ~26357 to 26398 (the `legal-updated` div and sections 2, 3, 4, 6). If Tech has moved the privacy template into a module since, search for the OLD strings below; each is unique.
- /nrg-agent and home page integrations grid: `nrg-ai/src/a2_site.js` lines 216 and 226 (`A2_INTEGRATIONS`, `a2IntegrationsHtml`), duplicated in `worker.js` ~2752 and ~2762. The grid renders on **both** the home page and /nrg-agent.
- All NEW text is plain HTML: no backticks, no `${`, no backslashes, straight apostrophes, matching the existing page.

**Assumes** (Roozbeh, 2026-11-30): the bundle ships `calendar.events.owned` with event create/update after approval, and `gmail.send` with sending only after approval. If calendar writing slips, use the Version B line in block 4.

---

## 1. "Last updated" date

OLD
```html
<div class="legal-updated">Last updated: 5 November 2026. Questions: <a href="mailto:info@nrgtech.ca">info@nrgtech.ca</a>.</div>
```

NEW (use the actual deploy date if the bundle ships after 30 November)
```html
<div class="legal-updated">Last updated: 30 November 2026. Questions: <a href="mailto:info@nrgtech.ca">info@nrgtech.ca</a>.</div>
```

---

## 2. Section 2, connected accounts list (the "Google:" sentence)

OLD (only this sentence inside the paragraph that starts "Microsoft 365 / Outlook:")
```html
Google: your email address and calendar events (to show your day and add events you ask for).
```

NEW
```html
Google: your email address, the events on your own Google Calendar (to show your day and to add or update events you approve), and permission to send the emails you approve from your Gmail address. NRG Agent does not read your Gmail inbox.
```

---

## 3. Section 3, "AI processing" paragraph

OLD
```html
<p><strong>AI processing.</strong> To answer you, NRG Agent sends the relevant text (your message, the context it needs, and, when you ask it to read mail, the content of those emails) to Anthropic's Claude API. Anthropic processes it under a commercial agreement that does not allow using your data to train its models. We do not use your data to train AI models either.</p>
```

NEW
```html
<p><strong>AI processing.</strong> To answer you, NRG Agent sends the relevant text (your message, the context it needs, the calendar events it needs for that answer, and, when you ask it to read Outlook mail, the content of those emails) to Anthropic's Claude API, which drafts and summarises for us. Anthropic processes it under a commercial agreement that does not allow using your data to train its models. We do not use your data to train AI models either.</p>
```

---

## 4. Section 4, Google user data (replace the whole section)

OLD (heading plus both paragraphs)
```html
      <h2>4. Google user data</h2>
      <p>When you connect a Google account, NRG Agent requests access to your basic profile (email address) and Google Calendar events. We use calendar data only to show your schedule inside NRG Agent, include it in your morning brief, and create or change events you explicitly ask for. We do not use Google user data for advertising, do not sell it, and do not let humans read it except with your permission for support, for security, or where the law requires it.</p>
      <p>NRG Agent's use and transfer of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy" rel="noopener">Google API Services User Data Policy</a>, including the Limited Use requirements. You can remove NRG Agent's access at any time from the app (More → Connections → Disconnect) or at <a href="https://myaccount.google.com/permissions" rel="noopener">myaccount.google.com/permissions</a>. Disconnecting deletes the stored tokens immediately.</p>
```

NEW
```html
      <h2>4. Google user data</h2>
      <p>Connecting a Google account is optional. When you connect one, NRG Agent asks Google for these permissions, and no others:</p>
      <ul>
        <li><strong>Your email address</strong> (basic profile), to show which Google account is connected.</li>
        <li><strong>Your Google Calendar events</strong> (Google permission "calendar.events.owned"). NRG Agent reads the events on calendars you own to show your day on the Today screen, in your morning brief and when you ask in chat. When you ask it to, it creates or updates an event, such as a showing or a meeting, and only after you approve the details. It only changes events it created for you.</li>
        <li><strong>Sending email from your Gmail</strong> (Google permission "gmail.send"). When you approve a draft and tap Send, NRG Agent sends that message from your Gmail address. It cannot read, search, sort or delete anything in your Gmail, and it does not read your inbox.</li>
      </ul>
      <p><strong>How we use it.</strong> We use Google user data only to provide these features to you inside NRG Agent. To draft emails and summarise your day, NRG Agent sends the calendar details and email text needed for that one request to Anthropic's Claude API, which processes it for us as a service provider.</p>
      <p><strong>No AI training.</strong> Google user data is never used to train AI models. We do not use it to develop, improve or train generalized or foundation artificial intelligence or machine learning models, and Anthropic's commercial terms do not allow it to use your data to train its models.</p>
      <p><strong>Sharing.</strong> We do not sell Google user data, use it for advertising, or transfer it to anyone other than our service providers for the features above (Anthropic for AI processing, Cloudflare for hosting and storage), or where the law requires it. People at NRGTech do not read it unless you ask us to for support, it is needed for security, or the law requires it.</p>
      <p><strong>Storage and retention.</strong> Your Google connection is stored encrypted in Cloudflare D1. NRG Agent does not keep a copy of your calendar: it reads events from Google when it needs them. Event details that appear in your morning brief or a chat answer, and the emails you send through Gmail, are kept in your NRG Agent history (Cloudflare D1 and R2) so you can see them later. That history is deleted when you delete it, when you ask us to, or when your account is deleted (see section 8).</p>
      <p><strong>Removing access.</strong> You can disconnect Google at any time in the app (More → Connections → Disconnect). Disconnecting deletes the stored tokens immediately and asks Google to revoke NRG Agent's access. You can also remove access at <a href="https://myaccount.google.com/permissions" rel="noopener">myaccount.google.com/permissions</a>.</p>
      <p><strong>Limited Use.</strong> NRG Agent's use of information received from Google APIs will adhere to <a href="https://developers.google.com/terms/api-services-user-data-policy" rel="noopener">Google API Services User Data Policy</a>, including the <a href="https://developers.google.com/terms/api-services-user-data-policy#additional_requirements_for_specific_api_scopes" rel="noopener">Limited Use requirements</a>. Information received from Google Workspace APIs (Gmail and Google Calendar) will also adhere to the <a href="https://developers.google.com/workspace/workspace-api-user-data-developer-policy" rel="noopener">Google Workspace API User Data and Developer Policy</a>.</p>
```

**Conditional lines (Tech picks before pasting):**
- If Disconnect does **not** call Google's revoke endpoint in this bundle (Ops item 5), replace the "Removing access" paragraph's second and third sentences with:
  `Disconnecting deletes the stored tokens immediately, so NRG Agent can no longer reach your Google account. To also remove NRG Agent from your Google account's list of connected apps, visit <a href="https://myaccount.google.com/permissions" rel="noopener">myaccount.google.com/permissions</a>.`
- **Version B** (no calendar writing in this bundle, scope `calendar.events.owned.readonly` or `calendar.events.readonly`): replace the calendar bullet with:
  `<li><strong>Your Google Calendar events, read only</strong> (Google permission "calendar.events.readonly"). NRG Agent reads the events on your calendar to show your day on the Today screen, in your morning brief and when you ask in chat. It does not create, change or delete events.</li>`
  and in block 2 replace "(to show your day and to add or update events you approve)" with "(to show your day)". Use the exact scope name Tech ships.
- If the after-hours first reply (section 3's one exception) will ever send through Gmail, the Gmail bullet must say so. Replace "When you approve a draft and tap Send, NRG Agent sends that message from your Gmail address." with "NRG Agent sends from your Gmail address only the drafts you approve with a tap, and the after-hours first reply to a new website lead if you switch it on yourself." (Ops's scope justification says tap-only; changing this also changes that text.)

---

## 5. Section 6, storage (R2 is missing)

OLD
```html
NRG Agent runs on Cloudflare's network with data stored in Cloudflare D1 and KV.
```

NEW
```html
NRG Agent runs on Cloudflare's network with data stored in Cloudflare D1, KV and R2.
```

No region claim added: the current page names no storage region, and I could not confirm one. Sections 7 (sharing: Cloudflare, Anthropic, Google listed) and 8 (retention, 30 days) already match and need no change.

---

## 6. /nrg-agent and home page integrations grid

Two stages. Stage 1 goes in this bundle if Gmail sending is not yet switched on for users at deploy time; Stage 2 is the one-line flip Roozbeh asked for once Gmail sending is live. If the bundle ships Gmail live, go straight to Stage 2.

### 6a. Email tile (`a2_site.js` line 216, and the copy in `worker.js`)

OLD
```js
  ["email", "Email", "Outlook today, Gmail planned"],
```

Stage 1, NEW
```js
  ["email", "Email", "Outlook today, Gmail sending coming soon"],
```

Stage 2, NEW
```js
  ["email", "Email", "Outlook, plus Gmail for sending"],
```

### 6b. Note under the grid (`a2_site.js` line 226, and the copy in `worker.js`)

OLD
```html
  <p class="a2-note">Live today, except WhatsApp and Gmail, which are planned. Founding members help decide what comes next.</p>`;
```

Stage 1, NEW
```html
  <p class="a2-note">Live today, except WhatsApp, which is planned, and sending from Gmail, which is coming soon. Founding members help decide what comes next.</p>`;
```

Stage 2, NEW
```html
  <p class="a2-note">Live today, except WhatsApp, which is planned. Gmail sends the emails you approve; inbox sorting works with Outlook. Founding members help decide what comes next.</p>`;
```

### 6c. NRG AI knowledge base (Tech/AI Model rebuild)

`nrg-ai/kb/03_packages.md` line 11 ends: "WhatsApp and Gmail are planned." NRG AI will repeat this to prospects.

Stage 1: `WhatsApp is planned, and sending email from Gmail is coming soon.`
Stage 2: `WhatsApp is planned. With Gmail, NRG Agent sends the emails the agent approves; it does not read a Gmail inbox, so inbox sorting is Outlook only.`

---

## 7. Optional: in-app line under the Google Connect button (Ops item 4)

Google's Workspace policy says the in-app disclosure "cannot be placed only in a privacy policy". Suggested microcopy for Tech:

- Row label: `Google Calendar and Gmail`
- Line under Connect: `NRG Agent will see your calendar events, add the ones you approve, and send the emails you approve from your Gmail. It never reads your inbox.`

---

## Sources checked (2026-11-30)
- Live https://nrgtech.ca/privacy (last updated 5 November 2026) and source `worker.js` ~26357 to 26398.
- Live https://nrgtech.ca/nrg-agent: "Outlook today, Gmail planned" tile; source `a2_site.js` 216, 226.
- `b0_agent_app.js`: `AG_GOOGLE` scopes `openid email .../calendar.events` (line 1759); `agGoogleCalendarDay` reads the primary calendar live and keeps no separate copy (1807 to 1815).
- Limited Use sentence: Google's OAuth verification FAQ (https://support.google.com/cloud/answer/9110914) gives the example: "{App's} use of information received from Google APIs will adhere to Google API Services User Data Policy, including the Limited Use requirements." The Workspace policy gives the Workspace-scope version. The first Limited Use sentence above is Google's example word for word, with the app name and links added. The second is Google's Workspace example adapted to name Gmail, Calendar and the Workspace policy. The anchor `#additional_requirements_for_specific_api_scopes` exists on the policy page.
- AI/ML: Google's Workspace API policy prohibits using user data "to create, train, or improve a machine learning or artificial intelligence model" beyond that user's personalized model; the FAQ adds that it "may not be used to train or improve foundational or frontier models".
