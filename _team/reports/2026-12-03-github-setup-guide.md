# GitHub setup for this repo (Roozbeh, 2026-12-03)

Why: the working folder has 32 commits but no remote, so everything is only on this Mac. Both SSH keys on this Mac (`github_oih`, `github_genius_bull`) authenticate to GitHub as the account **geniusbullai-collab**, so the new repo goes under that account (private, like genius-bull).

## Your part (browser, about 2 minutes)

1. Open https://github.com/new while signed in as **geniusbullai-collab**.
2. Repository name: `nrgtech-oih-workspace`. Owner: geniusbullai-collab. Visibility: **Private**.
3. Leave every "Initialize this repository" box unticked (no README, no .gitignore, no licence).
4. Click **Create repository**. Ignore the commands GitHub shows.
5. Confirm the key is on the account: https://github.com/settings/keys should list a key titled like "OIH" or "NRGTech" (the `github_oih` key). It already authenticates, so this is only a check.
6. Reply "repo created".

## Claude's part (after your reply)

    git remote add origin git@github.com-oih:geniusbullai-collab/nrgtech-oih-workspace.git
    git push -u origin main

The first push is about 5 GB (media committed in October) and can take 20–60 minutes on home upload speed. Then `git status -sb` must show `## main...origin/main` with nothing to commit.

## What was cleaned before the push
- History rewritten to drop `_claude-backup/memory/` and `_claude-backup/transcripts/` from every commit (they held two OIH Cloudflare tokens and 350 MB of old transcript archives). A safety tag `pre-hq-retire-rewrite-2026-12-03` points at the old history until the push is verified, then it is deleted.
- The remaining exposure is the rotation list in `2026-12-03-token-rotation-guide.md`; rotate token 1 (OIH Cloudflare) first.
