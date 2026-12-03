# Claude workspace backup (OIH + NRGTech)

> **2026-12-03:** `memory/` and `transcripts/` were removed from this folder (and from git history before the first GitHub push) because they held plain-text tokens and were superseded: the live memory is `.claude/memory/` and the redacted chat archive is `.claude/history/`. `scheduled-tasks/` stays. `chat-merges/*/raw/` stays on disk only (gitignored); the readable parts are copied to `.claude/history/chat-merges-2026-10-29/`.

Snapshot of the Claude Code state that lives outside the project folder.

- `memory/` — the auto-memory files from `~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`
- `scheduled-tasks/` — the NRGTech weekly-post task definitions from `~/.claude/scheduled-tasks/`
- `transcripts/` — every chat transcript (`*.jsonl`) from this project, tarred and split into 90 MB parts
  because GitHub refuses single files over 100 MB. Bearer tokens and API keys were replaced with `<REDACTED>`.

Restore the transcripts:

    cat transcripts/transcripts.tar.gz.part* > transcripts.tar.gz
    shasum -a 256 transcripts.tar.gz   # compare with transcripts.tar.gz.sha256
    tar -xzf transcripts.tar.gz        # -> transcripts/*.jsonl
    cp transcripts/*.jsonl ~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/

- `chat-merges/<date>-<group>/` — when a set of chats is merged and archived, that folder holds their readable transcripts (`readable/`), detailed digests (`digests/`), a `HANDOVER.md` with the consolidated state and open items, and a redacted raw JSONL bundle (`raw/`, split into 90 MB parts). First one: `chat-merges/2026-10-29-nrgtech/` (General, NRG AI, Website, Meetings & Comms, Social Media + the HAI-fix fork).
