Brief G from the OIH onboarding chat — website lead key: fix the uppercase banner, make the lookup forgiving, log refusals.

WHAT HAPPENED (verified live 2026-11-09): every lead the OIH site posted to POST /api/leads/in since go-live on 2026-11-04 was refused with 401, silently. Zero `lead_in` rows existed in ag_events until 15:18 UTC today. Root cause: in nrg-ai/src/b0_agent_app.js, agAdminTenantsHtml (around line 594) prints the make-key notice as `<div class="admin-badge won">Website lead key for … : nrgl_…</div>`, and `.admin-badge` (worker.js CSS, around line 10455) has `text-transform: uppercase`. Safari and Chrome copy the transformed text, so the owner pasted `NRGL_…` into the OIH secret both times. agLeadKeyLookup (around line 830) requires `^nrgl_[a-f0-9]{32}$` and hashes the key as given, so the uppercased key never matched. Proof: the owner's key was 37 characters and failed only the lowercase test; lowercasing it and re-setting the secret gave HTTP 200 at once, and a real OIH contact-form inquiry (OIH inquiry 163) became a lead in under 2 seconds.

The OIH secret is now correct (lowercase), so OIH works today. Fix the trap before the next tenant.

PLEASE BUILD (module edit + patch script + gates + hand the deploy to the owner, as usual):
1. Banner: render the key in its own element with no transform and easy copying, e.g. `<code style="text-transform:none;font-family:var(--font-mono);user-select:all;">nrgl_…</code>` inside the notice, or give the notice a class without `text-transform`. Check any other one-time value shown in an `.admin-badge`.
2. Lookup: in agLeadKeyLookup, `key = String(key || "").trim().toLowerCase()` before the regex, so an uppercased or padded paste still works.
3. Refusals visible: on every early return in agLeadInbound (unknown key, bad JSON, no owner, lead without email/phone) call `agLog(env, null, "lead_refused", reason + " · " + (key ? key.slice(0, 9) + "…" : "no key"))`, and show "last lead received" and "last refusal" on Admin → Customers → Website leads. Today a dead hand-off is invisible to everyone.
4. Small: `lead_reply` job_usage rows carry `cost_usd: null` and no model field (seen 2026-11-09 15:18:47 UTC), so the admin usage card under-counts lead replies. Meter it like the other jobs.

VERIFY: journey step for the admin page still passes; make a key for the journey tenant, paste it UPPERCASED into a curl to /api/leads/in → 200; a wrong key → 401 plus one `lead_refused` event; Admin → Customers shows the last refusal.

Nothing else in the OIH onboarding work touches your files. Full context: NRGTech-Client-Projects/Ottawa-Ideal-Homes-NRG-Agent/STATUS.md and BRIEFS-FOR-DEPLOYMENT-CHAT.md.
