# Chat history (redacted), moved from Claude-HQ on 2026-12-03

- `transcripts-2026-12-03.tar.gz.part*` — every Claude Code transcript that ran in this folder up to 2026-12-03 (94 top-level chats, their `subagents/` transcripts, one worktree chat), as `.jsonl`, with API keys, tokens, passwords, private keys, JWTs, `Bearer` values, `token=`/`key=`/`sig=`/`code=` URL parameters and `NAME_TOKEN=value` lines replaced by `<REDACTED>`. Split into 45 MB parts for GitHub. `INDEX.md` lists each chat with its date, size, main project (by keyword count) and first message.
- `chat-merges-2026-10-29/` — the readable transcripts, digests and HANDOVER files of the chats merged on 2026-10-29 (NRGTech group and OIH group), clean of secrets. Their raw bundles stayed out of git.

Restore the transcripts:

    cat transcripts-2026-12-03.tar.gz.part* > transcripts-2026-12-03.tar.gz
    shasum -a 256 -c transcripts-2026-12-03.tar.gz.sha256
    tar -xzf transcripts-2026-12-03.tar.gz      # -> transcripts/<chat-id>.jsonl, transcripts/<chat-id>/subagents/*.jsonl

The unredacted originals remain under `~/.claude/projects/` on Roozbeh's Mac only.
