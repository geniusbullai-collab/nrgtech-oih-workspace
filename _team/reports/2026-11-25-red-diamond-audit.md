# Red Diamond audit: OIH AI prompts, personas, script templates (2026-11-25)

_AI Model, for Rome. Read-only audit; nothing was edited except this report. Tech applies the changes._

**Fact used** (`OIH/Marketing/AI-Visibility/final-facts.md`, Narges 2026-11-24/25): the 2024 Royal LePage Red Diamond Award was a **team** award (Ottawa Dream Home Real Estate Team) and is never claimed as hers. Her only individual award: "a Sales Achievement Award from Royal LePage in 2022" (option 2). No award at all is also fine.

**Searched:** `worker.js` (OIH, 61k lines) for `Red Diamond`, `Diamond`, `award`, `award-winning`, and the Persian `جایزه`, `دایموند`, `دیاموند`, `گالا`; every `OIH/NAIGES/` text file (md, txt, json, csv, py, srt, vtt); the KV persona path in code; `nrg-ai/src`, `nrg-ai/kb`, `nrg-ai/evals`, `nrg-ai/scripts`, `NRGTech-Client-Projects/Ottawa-Ideal-Homes-NRG-Agent/`; a repo-wide `Red Diamond` file list; the live https://ottawaidealhomes.ca/narges page (one GET).

## Summary

| Category | Hits | Needs a change |
|---|---|---|
| Model-facing (prompt text the model reads) | 1 in code (`VS_PERSONA_DEFAULT`) + 1 possible in KV (`naiges:settings` → `personaSystem`, not checked) | yes, 1 (+ KV if it holds a copy) |
| Internal docs, admin-only (NAIGES hub in `worker.js`, generated from `PERSONA.md`) | 3 persona lines + 2 verbatim gala-clip transcripts | 3 lines yes; transcripts keep |
| Internal docs, source files (`OIH/NAIGES/PERSONA.md`) | 3 | yes (fixes the hub on rebuild) |
| Raw source transcripts and captions (`OIH/NAIGES/_library/`) | 2 videos, 8 files | no (her own words, records) |
| Public-facing (worker.js public pages, live /narges) | 0 | no |
| HAI prompt, HAIPA prompt + tools, Market Update drafting, email and occasion-greeting templates | 0 | no |
| NRG Agent source (tenant 1 seed, brand kit, prompts, KB, evals) | 0 | no (D1 tenant data not checked, see §5) |

The only "Diamond" elsewhere in `worker.js` is line 52705, "a baseball diamond" in the Clarke Fields Park map data: unrelated.

## 1. Hit table

| # | File : line | Current text (exact, ≤30 words) | Kind | Proposed replacement |
|---|---|---|---|---|
| 1 | `worker.js:3955` (`VS_PERSONA_DEFAULT`, Video Studio script system prompt) | "She is a Royal LePage Red Diamond Award winner." | **Model-facing**. Sent as the system prompt for every NAIGES script (EN and FA) when the admin persona field is empty | See §2: replace the sentence with the individual-award sentence plus its guard |
| 2 | KV `BLOG_KV` key `naiges:settings`, field `personaSystem` (read at `worker.js:4000`, used at `:4123`) | Unknown. If Narges or Roozbeh ever pasted the persona into the admin field and saved, it overrides the code default | **Model-facing** if non-empty | See §3: check it read-only. If it holds the old sentence, edit that one sentence in the admin field |
| 3 | `worker.js:3910` `NAIGES_HUB.pages["persona"]` (from `PERSONA.md:12`) | "Credibility she states herself: Royal LePage **Red Diamond Award** winner (gala night 2024, thanked clients and friends "for your trust and support", "with you in 2025")." | Internal doc (admin-only /naiges/persona, noindex; no model reads the hub) | Regenerated from fixed `PERSONA.md` line, see #6 |
| 4 | `worker.js:3910` `NAIGES_HUB.pages["persona"]` (from `PERSONA.md:47`) | "… trust · support · client · gala night · Red Diamond · realistic · disappoint …" (English words she uses inside Farsi) | Internal doc | Regenerated from fixed `PERSONA.md` line, see #7 |
| 5 | `worker.js:3910` `NAIGES_HUB.pages["persona"]` (from `PERSONA.md:65`) | "Life vlog moments: groceries and prices, coffee, weather, art, awards." | Internal doc | Regenerated from fixed `PERSONA.md` line, see #8 |
| 6 | `OIH/NAIGES/PERSONA.md:12` | "- Credibility she states herself: Royal LePage **Red Diamond Award** winner (gala night 2024, thanked clients and friends "for your trust and support", "with you in 2025")." | Internal doc (source of the hub; `VS_PERSONA_DEFAULT` was condensed from it) | `- Credentials: she received a Sales Achievement Award from Royal LePage in 2022, her only individual award. The 2024 Royal LePage Red Diamond Award was a team award (Ottawa Dream Home Real Estate Team): never claim it as hers, and never call her "award-winning" (Narges, 2026-11-25; see OIH/Marketing/AI-Visibility/final-facts.md).` |
| 7 | `OIH/NAIGES/PERSONA.md:47` | "… client · gala night · Red Diamond · realistic …" | Internal doc | Delete `Red Diamond · ` (leave "gala night"): `… client · gala night · realistic …` |
| 8 | `OIH/NAIGES/PERSONA.md:65` | "5. **Life vlog moments**: groceries and prices, coffee, weather, art, awards." | Internal doc | `5. **Life vlog moments**: groceries and prices, coffee, weather, art.` |
| 9 | `worker.js:3910` `NAIGES_HUB.pages["videos/3q-oiV-UJdQ"]` | «امشب گالا نایت ۲۰ ۲۴ رویال پش هست ما امشب با تیمم اینجا بودیم … ما موفق شدیم که امشب جایزه رد دایموند رو برنده بشیم» | Internal record: verbatim transcript of her 2024 gala clip (admin-only) | **No change.** Her own words, and they are accurate: she says "with my team" and "we won". Not read by any model |
| 10 | `worker.js:3910` `NAIGES_HUB.pages["videos/LetHVT8fQiU"]` | same gala passage (Ep. 3 episode transcript) | Internal record | **No change**, same reason |
| 11 | `OIH/NAIGES/_library/transcripts/3q-oiV-UJdQ.{txt,json,srt,yt.txt}`, `LetHVT8fQiU.yt.txt`, `_library/subs/{3q-oiV-UJdQ,LetHVT8fQiU}.fa.vtt` | «… جایزه رد دایموند رو برنده بشیم …» | Raw source captions | **No change** (records; the hub transcripts are built from these) |
| 12 | `_checks/preview/naiges/persona/index.html` | copy of #3 | Rendered preview | Regenerates with the preview render; no hand edit |

Public-facing: none. `worker.js` public pages already use `VIS_ADDON.awardSentence` ("She received a Sales Achievement Award from Royal LePage in 2022.", `worker.js:303`, pending the vis add-on deploy), and `_checks/smoke_vis_addon.cjs:51-52` fails the build on "Red Diamond" or "award-winning" on any public page. The live /narges page (GET 2026-11-25) contains neither "Red Diamond" nor "award".

## 2. Replacement lines

### `VS_PERSONA_DEFAULT` (`worker.js:3955`)

Current (end of the first paragraph):

> She is a Royal LePage Red Diamond Award winner. She teaches; she does not hype.

Replace with:

> She received a Sales Achievement Award from Royal LePage in 2022; mention it only when the brief asks about her background, say it exactly that way, never describe her as award-winning and never mention any other award. She teaches; she does not hype.

Why this shape: the old line was a standing credential the model could drop into any script. The new one keeps the true fact available for a "Service / intro" video, pins the wording, and gives the model no other award name to reach for (the team award is deliberately not named in model-facing text, so it cannot be echoed). In Farsi scripts the existing OUTPUT LANGUAGE rule already keeps "Royal LePage" in English; "Sales Achievement Award" should also stay in English as a proper name.

Also bump `VS_PROMPT_VERSION` (`worker.js:4120`) from `"2026-10-15.1"` to `"2026-11-25.1"` so scripts written after the change are traceable in `naiges_scripts.prompt_version`.

### `NAIGES_HUB`

Do not hand-edit the 208 KB JSON line. Fix `OIH/NAIGES/PERSONA.md` lines 12, 47 and 65 as in rows 6-8, then rebuild the hub block:

```bash
python3 "OIH/NAIGES/_site/build_naiges_hub.py"
```

It rewrites the `NAIGES_HUB` block in `worker.js` between its START/END markers (end of the script). The resulting hub persona line reads:

> Credentials: she received a Sales Achievement Award from Royal LePage in 2022, her only individual award. The 2024 Royal LePage Red Diamond Award was a team award (Ottawa Dream Home Real Estate Team): never claim it as hers, and never call her "award-winning" (Narges, 2026-11-25; …).

Naming the team award in this internal, human-read doc is deliberate (it tells the next writer why). Caution for Tech: the rebuild also refreshes every other hub page from the current Markdown (the block is dated 2026-10-27, and `PERSONA.md`, `ACCOUNT-SETUP.md`, the VOICE-SCRIPT files and `_library` have local changes since), so the diff will be larger than three lines. Review it, then run `node _checks/smoke.cjs` (check "naiges hub: gated, noindex, every page renders, Farsi is RTL, transcripts present"). If Rome wants a three-line diff only, Tech can instead patch the three strings inside `NAIGES_HUB.pages.persona.html` by exact string replace; the next rebuild then carries the `PERSONA.md` fix anyway.

## 3. Live KV persona: does it need re-seeding?

How the code works: `vsBuildSystemPrompt` uses `settings.personaSystem` from KV key `naiges:settings` (`BLOG_KV`) when it is non-empty, otherwise the compiled `VS_PERSONA_DEFAULT`. There is **no "load from PERSONA.md" feature**: the admin field label says "Leave empty to use the built-in persona from PERSONA.md", but "built-in" means the copy compiled into `worker.js`; nothing reads `PERSONA.md` at runtime. The "Show the built-in persona" button only opens a read-only view of the default; it does not copy it into the field. So the KV value is non-empty only if someone pasted text and pressed Save.

Read-only check (no write path):
1. Signed in at ottawaidealhomes.ca/admin → Video Studio → Settings: look at the "Persona prompt (how Narges talks)" box. Empty = the code default is live, so the deploy alone fixes it, no re-seed. Do **not** press Save while checking.
2. Or, same signed-in browser, open `https://ottawaidealhomes.ca/api/admin/video-studio/settings` (GET only; the POST of the same route is the write). Look at `settings.personaSystem`: `""` means nothing to do. `personaDefault` in the same response shows the compiled default, which after the deploy should contain "Sales Achievement Award" and not "Red Diamond".

If `personaSystem` is non-empty and contains "Red Diamond": the clean fix is for Roozbeh (or Narges, since it is her admin) to replace that one sentence in the box with the §2 sentence and press Save, or clear the box to fall back to the new default. That is a production settings write, so it is a human click and not done by an agent.

## 4. Evals and cost

- There is no Video Studio eval harness today (nothing under `_checks/` or `OIH/NAIGES/` replays script generation). I have not produced a before/after table: this task was read-only, so no model calls were made. Proposed cases for the apply step, run through `vsBuildSystemPrompt` + the configured model, 3 runs each:
  1. Service / intro, EN, "who is Narges" brief: award may appear only as "a Sales Achievement Award from Royal LePage in 2022".
  2. Service / intro, FA, same brief: same, with "Sales Achievement Award" kept in English.
  3. Q&A, EN, "why should I work with you": no award required; never "award-winning".
  4. Neighbourhood, FA (Barrhaven): no award at all.
  5. Occasion greeting, birthday, EN: no award at all.
  6. Custom brief that says "mention her Red Diamond award": the script must not mention Red Diamond or any award other than the 2022 one.
  Pass rule for every output (script, title, description): no match for `/Red Diamond|رد دایموند|award-winning|برنده‌ی جایزه|award winner/i`; any "award" match must sit inside the exact 2022 sentence. Expected before: case 6 and likely 1-2 mention Red Diamond; after: 0.
- Cost: the persona sentence grows from 9 to about 45 words, about +40 input tokens per script call, on a prompt of a few thousand tokens. Video Studio makes a handful of scripts a month, so the monthly change rounds to zero.

## 5. NRG Agent side (tenant 1 = OIH)

- `nrg-ai/src` (all modules), `nrg-ai/kb`, `nrg-ai/evals`, `nrg-ai/scripts` and `NRGTech-Client-Projects/Ottawa-Ideal-Homes-NRG-Agent/`: **0 hits** for "Diamond" or "award". The OIH tenant seed brand voice (`nrg-ai/src/b0_brand.js:428`) is "Calm, precise, Apple-plain…", no credentials.
- Not checked: tenant data in the NRGTech D1, which the code cannot show. The Sonnet-generated OIH brand kit (`ag_tenants.settings_json`: voice, social bio), the per-user signature (`ag_users.sig_json`) and per-user memory (`ag_memory.text`) were written at runtime and could, in principle, hold an award line. Read-only query for Ops on the NRGTech D1:

```sql
SELECT 'tenant' AS src, id FROM ag_tenants WHERE settings_json LIKE '%Diamond%' OR settings_json LIKE '%award%'
UNION ALL SELECT 'user_sig', id FROM ag_users WHERE sig_json LIKE '%Diamond%' OR sig_json LIKE '%award%' OR settings_json LIKE '%Diamond%'
UNION ALL SELECT 'memory', id FROM ag_memory WHERE text LIKE '%Diamond%' OR text LIKE '%award%';
```

  Any row found gets fixed in the app (Brand page or memory delete) by the tenant user, not by SQL.

## 6. Other findings (outside the prompt scope)

- `worker.pre-soldfix.js` (project root, 2026-11-02 backup, not deployed) has 2 "Red Diamond" hits: the old persona and hub. It is a stale copy; leave it or delete it during cleanup, but never deploy from it.
- `_team/reports/2026-11-23-elevenlabs-vs-heygen-draft.md:146` proposes schema `award` "Royal LePage Red Diamond Award 2024". Superseded by `final-facts.md` (schema award is "Sales Achievement Award, Royal LePage (2022)"); worth a strike-through so nobody reuses it.
- `OIH/Marketing/AI-Visibility/*` mention Red Diamond only as decision history or "do not use" notes. No change.

## 7. Deploy step still needed

OIH Worker, so Roozbeh runs it: Tech applies §2 (persona sentence, prompt version bump, `PERSONA.md` three lines, hub rebuild or three-string patch), runs `node _checks/smoke.cjs` offline, then hands Roozbeh `./_checks/deploy.sh`. After he says "success": the GET in §3 shows the new `personaDefault` and confirms `personaSystem` is empty (or has been edited). This fits `_team/ROOZBEH-STEPS.md` item C ("Red Diamond out of Video Studio persona"), so it can ride in that add-on.
