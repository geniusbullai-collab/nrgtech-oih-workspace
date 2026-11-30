# Chat 4 — Ottawa Ideal Homes: website + admin fixes (password reset, admin CMA view, WordPress blogs)

_Rome brief, 2026-11-23. Read `00-coordination.md` first. Project: OIH (`_team/projects/oih.md`; memory `feedback_oih_working_rules`, `project_client_portal_home_eval_gate`, `project_admin_crm_panel`, `project_inbox_report_buttons`, `project_home_about_narges_migration`, `project_seo_sitemap_canonical`, `feedback_worker_template_literal_scripts`, `project_kv_write_limit_incident`)._

## Items
- **B7 No password reset on the sold-prices sign-in.** Narges got "Email or password is incorrect" on the website's VOW/Client-Portal sign-in (used for "See what sold" and Home Evaluation) and found no reset. Build "Forgot password": email a signed, expiring link via Resend (from the OIH sending domain), reset page, rate limit, no account enumeration (same message whether or not the email exists), audit line in the admin. Also check why her own login failed (account exists? which email? password hash path) without touching real passwords.
- **B5 (admin side) CMA made in NRG Agent not visible in the admin.** Chat 1 owns the NRG Agent side and will tell Rome what NRG Agent exposes (likely a documents list over the existing lead-key bridge). Prepare the admin side: a "Documents from NRG Agent" card/tab on the matching inquiry or contact, read-only, with Open/Download. Do not build until Rome passes you chat 1's interface; meanwhile find where in the admin it belongs (Inbox inquiry → Reports? Subscribers → contact?).
- **Q4 50 blog drafts in WordPress.** Narges wrote 50 posts over 15 weeks, saved as drafts on the WordPress.com site (site id 256551540; the public site left WordPress in August; `/blog` still renders WordPress.com posts; the admin has its own Blog editor). Answer plainly where posts live now and what she should do; then do the work: pull the 50 drafts (WordPress.com MCP tools are available in this session), map them to the 15-week schedule (artifact https://claude.ai/artifact/AY44WEzE9bKmW3RP3j7kKf), load them into the OIH blog as scheduled/draft posts, with images, canonical URLs and the same URL pattern as today's `/blog` posts. Verify whether `/blog` reads WordPress.com or D1 before deciding the path; if `/blog` still reads WordPress.com, the simplest answer may be "publish from WordPress on the schedule" plus a scheduler. Content checks the posts' facts, CREA wording (MLS®), CASL/compliance lines, and no "appraisal"/"cash back" words.
- **R1 FAQ (156 questions):** already live since 2026-11-20. Nothing to do; Rome tells Narges.

## Team
- **tech** — B7 build, B5 admin view, blog import path; `node _checks/smoke.cjs` must pass; hands Rome the single `./_checks/deploy.sh` command for Roozbeh (he runs it himself); verifies live after his "success".
- **ops** — the sign-in failure forensics (D1 read-only), Resend/DKIM check for the reset emails, cleanup list, and the owner steps.
- **content** — the 50 posts: review, fix, schedule mapping, categories/tags, excerpts, alt text.
- **qa** — reset flow click-through on phone width in a real browser (with an @nrgtech.ca test account), smoke suite, blog pages render, template-literal check (`check_live_page.py` after deploy).

## Done looks like
B7 live and verified; B5 admin side built when chat 1's interface arrives; 50 posts in the right place on the 15-week schedule with a one-paragraph answer for Narges; `PROGRESS.md` lines; §5 report with the exact deploy command (one `bash` block) when a deploy is ready.

## Rules
OIH deploy is Roozbeh's: build, smoke-test, hand over one command, wait for "success", verify live. Never touch `nrg-ai/src`. Deploy lock row `oih-ai-search`. Template-literal rules in page scripts. Header/footer unchanged. KV: no poller writes. No real client accounts created; test with @nrgtech.ca. Questions for Roozbeh in this chat, one at a time.
