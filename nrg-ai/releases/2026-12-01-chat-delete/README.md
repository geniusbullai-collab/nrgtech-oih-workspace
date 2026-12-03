# Frozen release: NRG Agent chat delete (2026-12-01), on top of the market-conditional release

- **Why.** On 2026-12-01 at 15:12 UTC, Narges (tenant 1, owner, user 3) typed "Delete G smith in my contact". NRG Agent replied "I can't delete contacts from here either…" and made no tool call.
  - Live D1, read-only: `ag_messages` 945/946. Its chat_usage event 1647 shows Haiku 5.5, 1 round, `tools: []`.
- **Root cause.**
  1. **The model copied an old reply.** On 2026-11-30 at 05:45 UTC she asked "Remove G smith from my client list". The reply, "I can't delete clients from here" (914), was true then: the live build was 2026-11-25T00:56:02Z, and `archive_client` only went live with the 2026-11-30T15:45 build.
  2. **That refusal stayed in context.** It was still inside the 24-message history window. Haiku anchored on it, hence "either".
  3. **Nothing countered it.** The tool description pointed "delete" to archive. The system prompt said nothing about client delete or archive. "Contact" was read as the phone's address book ("contacts app").
  - The name match was not the cause, because no call was made. "G smith" matches "G Smith" (id 1845) exactly.
  - `archive_client` has never been called on live: there are no client_archived or client_deleted events.
- **What changes** (only `frozen/src/b0_agent_app.js` and `frozen/src/b0_team.js`, B0 block):
  - **AG_DESC_ARCHIVE.** Any delete, remove, erase, get-rid-of, archive, close or hide of a client or contact calls `archive_client`. "Contacts" means NRG Agent clients.
    - Delete, erase, wipe, get rid of and "permanently" give `action delete`, which shows the tap-to-confirm card (Roozbeh's rule).
    - Archive, close, hide, drop and "remove (from list)" give archive.
    - Restore, unarchive and "bring back" give restore.
    - Several matches: ask which. No match: say so and offer find_clients. Never say it can't delete.
  - **System prompt.** One sentence: you can delete, archive and restore clients, and never say you can't, even if an earlier reply did.
  - **App note.** A turn-only note (`agClientDeleteNote`, never stored, so history stays byte-stable) on messages that ask to delete, remove or archive someone. It is skipped when the message is about a to-do, note, document, email, event, alert, deal or a field of the client.
  - **Name matching** (`agClientArchiveTool`):
    - "in my contacts" and "from my client list" are stripped from the name.
    - A word match is added ("G. Smith" and "smith g").
    - A no-match result carries a reply_rule.
  - **Follow Up Boss block.** The wording is now "is linked to Follow Up Boss". The reply_rule says to give the reason as a fact about the record and ask about archiving, never "I can't delete". The block logic is unchanged: Follow Up Boss and Mailchimp clients, and clients on a deal, can only be archived.
- **Tests.**
  - `scripts/test_chat_delete_local.mjs`: self-contained, mocked Anthropic, 43/43.
  - `scripts/eval_chat_delete_model.mjs`: REAL Haiku 5.5 through the worker's /api/chat, with her history (old refusal included) in a throwaway SQLite.
    - Before (live 13:48:13Z): 3/11.
    - After: 24/24 (11 phrasings x2, plus "Delete G smith" then "Yes" x2).
  - Existing suites on the build, isolated TMPDIR DB, servers on :8791 and :8790:
    - market_archive 45/45
    - team 102/102
    - product_gaps 111/111
    - clients_list 48/48
    - whatsapp 43/43
    - accuracy ALL PASSED (fresh server process; B5 dedupe flake as before)
    - showings 272/272
    - docs, deals and library ALL PASSED
    - journey --local-agent 5/5
    - ESLint OK, lint_routes OK
- **Build:** run `zsh build.sh <NEW_DIR>`. It fetches FRESH LIVE, which must be build 2026-12-01T13:48:13Z (= market-conditional, sha a8e03d5a… verified).
  - Expected sha256, excluding the AG_BUILD line, from two builds: `c3da497434c3e079ec41f3aebe51bf6e357e36bb93a07ccbfcaeb7ea51bdcfa0`.
  - `frozen/src/b0_agent_app.js` sha256 starts with `25bda367`; `frozen/src/b0_team.js` with `7666bb58`.
- **Cost.**
  - About +370 tokens on the cached prefix, read at Haiku's $0.01/MTok: about $0.000004 a turn.
  - There is one cache rewrite after the deploy.
  - On delete turns the note adds about 60 uncached tokens.
- **Deploy** (Rome, under the lock):
  1. Copy `NEW_DIR/src/worker.js` into `nrg-ai/src/`.
  2. Run `deploy_worker.sh`. The journey steps are unchanged.
- **After deploy:** copy both frozen modules into `nrg-ai/src/`, and the two scripts into `nrg-ai/scripts/`.
- **Live check:** as journey-test, chat "delete client <test name>". You should get a client_delete card, and the test row is removed after.
