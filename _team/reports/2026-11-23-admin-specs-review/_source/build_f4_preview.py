#!/usr/bin/env python3
"""Builds F4-recommended-preview.html: the recommended OIH admin "Today" home,
shown once at desktop (1280) and once at phone width (390), with numbered callouts.

The app markup is written once (APP) and inserted into both frames; CSS container
queries switch the phone frame to the live phone-first layer's shell (dark top bar,
bottom tabs, stacked cards). Static, inline CSS only, one tiny inline script that
scales the desktop frame to fit the window. Run:

    python3 _team/reports/2026-11-23-admin-specs-review/_source/build_f4_preview.py
"""
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "F4-recommended-preview.html"

ICON = {
    "menu": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    "today": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/></svg>',
    "inbox": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13l2.5-7.5A2 2 0 0 1 7.4 4h9.2a2 2 0 0 1 1.9 1.5L21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 13h5l1.5 2.5h5L16 13h5"/></svg>',
    "chat": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.6A8 8 0 1 1 21 12z"/></svg>',
    "cal": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    "more": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/></svg>',
}


def co(n, where):
    """Numbered callout badge. where = 'd' (desktop frame) or 'm' (phone frame)."""
    return f'<span class="co {where}" aria-label="Callout {n}">{n}</span>'


APP = f"""
<div class="app">
  <header class="m-top">
    <button class="m-menu" type="button" aria-label="Menu">{ICON['menu']}</button>
    <span class="m-title">Today</span>
    <button class="m-haipa" type="button">Ask HAIPA</button>
    {co(11, 'm')}
  </header>

  <aside class="side">
    {co(1, 'd')}
    <div class="logo"><span class="hmark">H</span><div><b>Ottawa Ideal Homes</b><small>Admin</small></div></div>
    <button class="ask" type="button">Ask HAIPA<kbd>&#8997;H</kbd>{co(2, 'd')}</button>
    <nav class="nav">
      <a class="on">Today</a>
      <p class="grp">Clients</p>
      <a>Inbox<i class="b">4</i></a>
      <a>Live Chat<i class="b">1</i></a>
      <a>Contacts &amp; Occasions<i class="b">3</i></a>
      <a>Calendar</a>
      <p class="grp">Business</p>
      <a>Sold Listings</a>
      <a class="later">Deals<em>later</em></a>
      <p class="grp">Marketing</p>
      <a>Blog</a>
      <a>Market Update</a>
      <a>Video Studio<i class="b">1</i></a>
      <a>Google Ads</a>
      <a>Meta Ads</a>
      <a>Google Business</a>
      <a>Analytics</a>
      <p class="grp">Settings</p>
      <a>Integrations</a>
      <a>Account</a>
    </nav>
    <div class="user"><span class="av">N</span><div><b>Narges</b><small>Sign out</small></div></div>
  </aside>

  <main class="main"><div class="col">
    <div class="head">
      {co(3, 'd').replace('class="co d"','class="co d l"')}{co(4, 'd')}
      <div>
        <h1>Good morning, Narges</h1>
        <p>Monday, November 24 &middot; <strong>4 things need you</strong></p>
      </div>
      <span class="sample">Sample data</span>
    </div>

    <section class="kpis">
      {co(5, 'd')}{co(12, 'm')}
      <div class="kpi"><span class="k">New inquiries &middot; 7 days</span><b>12</b><span class="s red">3 not replied yet</span></div>
      <div class="kpi"><span class="k">Waiting on you</span><b>4</b><span class="s">Oldest 2 days</span></div>
      <div class="kpi"><span class="k">First reply &middot; median</span><b>1 h 40 m</b><span class="s">Goal: under 5 min</span></div>
      <div class="kpi"><span class="k">Birthdays &amp; anniversaries</span><b>3</b><span class="s">Next 7 days</span></div>
    </section>

    <div class="two">
      <section class="card needs">
        {co(6, 'd')}{co(13, 'm')}
        <div class="ch"><h2>Needs you today</h2><a>All inquiries</a></div>
        <ul>
          <li class="need r"><span class="dot"></span><div class="t"><b>3 new inquiries not replied yet</b><span>Oldest 2 days &middot; Home Evaluation, HAI chat, listing inquiry</span></div><button class="pill" type="button">Open Inbox</button></li>
          <li class="need r"><span class="dot"></span><div class="t"><b>Client B replied to your email</b><span>Pre-approval estimate &middot; 1 h ago</span></div><button class="pill" type="button">Reply</button></li>
          <li class="need a"><span class="dot"></span><div class="t"><b>Comparison report ready to send</b><span>Client C &middot; Home Evaluation, 2 homes</span></div><button class="pill" type="button">Review report</button></li>
          <li class="need g"><span class="dot"></span><div class="t"><b>Video Studio script waiting for approval</b><span>December market video &middot; HAIPA drafted it</span></div><button class="pill ghost" type="button">Review</button></li>
        </ul>
      </section>
      <section class="card sched">
        {co(7, 'd')}
        <div class="ch"><h2>Today&rsquo;s schedule</h2><a>Calendar</a></div>
        <ul>
          <li><time>10:00</time><div class="t"><b>Showing &middot; Client A</b><span>12 Sample Cres, Kanata</span><span class="mls">MLS&reg; X0000001</span></div></li>
          <li><time>1:30</time><div class="t"><b>Listing appointment</b><span>Home Evaluation report ready</span></div></li>
          <li><time>4:00</time><div class="t"><b>Home inspection &middot; Client D</b><span>Conditional</span></div></li>
          <li><time>7:00</time><div class="t"><b>Farsi buyer seminar prep</b><span>Seminar Nov 26</span></div></li>
        </ul>
      </section>
    </div>

    <section class="card pipe">
      {co(8, 'd')}
      <div class="ch"><h2>Inquiries by stage</h2><a>Open Inbox</a></div>
      <ol class="stages">
        <li><b>6</b><span>New</span></li>
        <li><b>14</b><span>Replied</span></li>
        <li><b>3</b><span>Meeting booked</span></li>
        <li><b>5</b><span>Waiting on client</span></li>
        <li><b>41</b><span>Closed this year</span></li>
      </ol>
      <p class="note">Conditional and Firm stages arrive with the Deals module.</p>
    </section>

    <div class="grid2">
      {co(9, 'd')}
      <section class="card">
        <div class="ch"><h2>My listings</h2><a>Sold Listings</a></div>
        <ul class="rows">
          <li><div class="t"><b>88 Example Ave, Westboro</b><span class="mls">MLS&reg; X0000002</span></div><span class="v">12 days</span></li>
          <li><div class="t"><b>301&ndash;40 Sample St, Centretown</b><span class="mls">MLS&reg; X0000003</span></div><span class="v amber">34 days &middot; price review</span></li>
          <li><div class="t"><b>5 Placeholder Way, Orl&eacute;ans</b><span class="mls">MLS&reg; X0000004</span></div><span class="v">Coming soon</span></li>
        </ul>
      </section>
      <section class="card">
        <div class="ch"><h2>Where leads came from</h2><span class="per">This month</span></div>
        <ul class="bars">
          <li><span>Home Evaluation</span><i style="--w:100%"></i><b>9</b></li>
          <li><span>HAI chat</span><i style="--w:78%"></i><b>7</b></li>
          <li><span>Live chat</span><i style="--w:56%"></i><b>5</b></li>
          <li><span>Listing inquiries</span><i style="--w:44%"></i><b>4</b></li>
          <li><span>Pre-approval estimate</span><i style="--w:22%"></i><b>2</b></li>
        </ul>
      </section>
      <section class="card">
        <div class="ch"><h2>Marketing this week</h2><a>Analytics</a></div>
        <ul class="rows">
          <li><div class="t"><b>Blog posts</b></div><span class="v">2 of 4</span></li>
          <li><div class="t"><b>December Market Update</b></div><span class="v amber">Draft</span></li>
          <li><div class="t"><b>Video Studio</b></div><span class="v">1 waiting</span></li>
          <li><div class="t"><b>Ads &middot; Google + Meta</b><span>7 days</span></div><span class="v">$184 &middot; 5 leads</span></li>
        </ul>
      </section>
      <section class="card">
        {co(10, 'd')}
        <div class="ch"><h2>Stay in touch</h2><a>Occasions</a></div>
        <ul class="rows">
          <li><div class="t"><b>Birthdays this week</b></div><span class="v">2</span></li>
          <li><div class="t"><b>Home anniversaries this month</b></div><span class="v">3</span></li>
          <li class="dim"><div class="t"><b>Past clients not contacted in 90 days</b><span>Needs Follow Up Boss last-contact dates</span></div><span class="v">later</span></li>
        </ul>
        <button class="pill wide" type="button">Draft check-ins with HAIPA</button>
      </section>
    </div>
  </div></main>

  <nav class="m-tabs" aria-label="Main">
    {co(14, 'm')}
    <a class="on">{ICON['today']}<span>Today</span></a>
    <a>{ICON['inbox']}<span>Inbox</span><i class="b">4</i></a>
    <a>{ICON['chat']}<span>Chat</span><i class="b">1</i></a>
    <a>{ICON['cal']}<span>Calendar</span></a>
    <a>{ICON['more']}<span>More</span></a>
  </nav>
</div>
"""

DESKTOP_NOTES = [
    ("Kept", "Sidebar grouped under Narges&rsquo;s headings: Clients, Business, Marketing, Settings.",
     "Every item is a panel that is live today, in the same dark #1D1D1F sidebar. Subscribers is renamed &ldquo;Contacts &amp; Occasions&rdquo; (her Contacts idea). The Team group is hidden until a second agent has a login. Deals is shown greyed as the place the R2 Deals module will go."),
    ("Kept", "Ask HAIPA sits at the top of the sidebar, as Narges drew it.",
     "It is a white pill on the dark sidebar. The shortcut label shows the live Option+H shortcut instead of the mockup&rsquo;s &#8984;J."),
    ("Kept", "&ldquo;Good morning, Narges &middot; 4 things need you&rdquo; header.",
     "The count is the number of rows in Needs you today: inquiries whose status needs action, plus approvals waiting in Video Studio and Google Business."),
    ("Dropped for now", "Removed: search, the Me / Team toggle, the date filter, + New and Invite agent.",
     "OIH has one agent, so the Me / Team toggle and Invite agent have nothing to show. Today always means today, so the date filter goes. Search stays inside Inbox for now. A global search (&#8984;K) can come later."),
    ("Simplified", "Six number cards become four, and every one is a number the admin already has.",
     "GCI, active buyers, active listings and closing in 30 days all need the Deals and Goals modules first (R2 spec), and the mockup could only show them as placeholders like $[YTD]. First reply time is worked out from inquiry and reply timestamps the admin already stores. Tech has not built that calculation yet. Narges&rsquo;s 5-minute goal is kept."),
    ("Kept", "Needs you today is still the main block. Each row has one button.",
     "The teal, red and amber become the admin&rsquo;s live status colours: red #B3261E means overdue or a client replied, amber #8A6100 means due today, slate means routine. Buttons are off-black pills."),
    ("Kept", "Today&rsquo;s schedule, read from the Calendar panel.",
     "Any row tied to a listing shows the MLS&reg; number under the address."),
    ("Simplified", "The seven-stage pipeline becomes five inquiry stages that exist today.",
     "New, Replied, Meeting booked, Waiting on client and Closed come from the Inbox statuses. Narges&rsquo;s Active client, Conditional and Firm stages need the Deals module."),
    ("Simplified", "Three rows of three cards become one 2&times;2 grid inside a 980 px column.",
     "Active buyers and Closing soon are dropped until Deals exists. My listings shows the MLS&reg; number under every address. Mortgage calculator is removed from the lead sources because it never sends anything to the server, so it creates no lead."),
    ("Kept", "Stay in touch, using birthdays and anniversaries from the live Occasions data.",
     "&ldquo;Not contacted in 90 days&rdquo; is greyed until we read last-contact dates from Follow Up Boss. HAIPA drafts the check-ins and Narges sends them herself."),
]

PHONE_NOTES = [
    ("Kept", "Top bar unchanged from the live phone layer.",
     "Dark bar, menu, panel name and the purple Ask HAIPA button. The sidebar on the left becomes the slide-in drawer, exactly as today."),
    ("Simplified", "Number cards become a 2&times;2 grid with no sideways scroll.",
     "Text wraps inside each card, so nothing is wider than the screen at 390 or 360 px."),
    ("Simplified", "Every block becomes a full-width card in the same order as desktop.",
     "In Needs you today the button drops under the text and is 44 px tall. The pipeline becomes five equal cells. The Team table and lead routing are not used on the phone at all."),
    ("Changed", "Bottom tabs: Today / Inbox / Chat / Calendar / More.",
     "Today replaces the HAIPA tab, because Ask HAIPA is already in the top bar on every screen. Badges work the same way as today."),
]

TAG = {"Kept": "kept", "Simplified": "simp", "Dropped for now": "drop", "Changed": "simp"}


def notes(items, start):
    out = []
    for i, (tag, head, body) in enumerate(items):
        n = start + i
        out.append(
            f'<li><span class="num">{n}</span><div><span class="tag {TAG[tag]}">{tag}</span>'
            f'<b>{head}</b><p>{body}</p></div></li>'
        )
    return "\n".join(out)


SWATCHES = [
    ("#18181B", "#1D1D1F", "Ink, buttons, sidebar"),
    ("#52525B", "#6E6E73", "Secondary text"),
    ("#F4F4F2", "#F5F5F7", "Page background"),
    ("#E4E4E7", "#EBEBED", "Card borders"),
    ("#0F766E", "#1D1D1F", "Accent (teal removed)"),
    ("#DC2626", "#B3261E", "Overdue"),
    ("#D97706", "#8A6100", "Due today"),
]


def swatches():
    out = []
    for old, new, label in SWATCHES:
        out.append(
            f'<li><span class="sw" style="background:{old}"></span><span class="arr">&rarr;</span>'
            f'<span class="sw" style="background:{new}"></span><span class="sl"><b>{new}</b>'
            f'<small>{label} &middot; was {old}</small></span></li>'
        )
    return "\n".join(out)


CSS = r"""
:root{--ink:#1d1d1f;--slate:#6e6e73;--fog:#f5f5f7;--white:#ffffff;--hair:#d2d2d7;--line:#ebebed;
--red:#b3261e;--red-bg:#ffe9e5;--badge:#e5484d;--amber:#8a6100;--amber-bg:#fff3cd;--haipa:#5b3ec9;
--font:Inter,-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--white);color:var(--ink);font-family:var(--font);font-size:15px;line-height:1.5;overflow-x:hidden}
.wrap{max-width:1320px;margin:0 auto;padding:40px 16px 80px}
.eyebrow{font-size:13px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--slate);margin:0 0 8px}
h1.pt{font-size:clamp(28px,4vw,40px);font-weight:600;letter-spacing:-.02em;line-height:1.1;margin:0 0 12px}
.lede{font-size:17px;color:var(--slate);max-width:760px;margin:0 0 16px}
.flag{display:inline-block;background:var(--fog);border:1px solid var(--line);border-radius:980px;padding:6px 14px;font-size:13px;color:var(--ink);margin:0 8px 8px 0}
.sec{margin-top:56px}
.sec h2.st{font-size:24px;font-weight:600;letter-spacing:-.01em;margin:0 0 4px}
.sec p.ss{color:var(--slate);margin:0 0 20px}
.swatches{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px}
.swatches li{display:flex;align-items:center;gap:8px;background:var(--fog);border-radius:14px;padding:10px 12px}
.sw{width:26px;height:26px;border-radius:8px;border:1px solid rgba(0,0,0,.08);flex:0 0 auto}
.arr{color:var(--slate)}
.sl{display:flex;flex-direction:column;min-width:0}.sl b{font-size:13.5px}.sl small{font-size:12px;color:var(--slate)}

/* frames */
.stage{position:relative;overflow:hidden;border-radius:18px;border:1px solid var(--line);background:var(--fog)}
.stage-in{width:1280px;transform-origin:0 0}
.frame{container-type:inline-size;container-name:app}
.frame-d{width:1280px}
.phone-row{display:flex;gap:40px;align-items:flex-start;flex-wrap:wrap}
.frame-m{width:min(390px,100%);border:1px solid var(--hair);border-radius:28px;overflow:clip;background:var(--fog);flex:0 0 auto;box-shadow:0 20px 50px rgba(0,0,0,.08)}
.notes{list-style:none;padding:0;margin:24px 0 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px 28px}
.phone-row .notes{flex:1 1 320px;margin-top:0;grid-template-columns:1fr}
.notes li{display:flex;gap:12px;align-items:flex-start}
.notes .num{flex:0 0 26px;height:26px;border-radius:50%;background:var(--ink);color:#fff;font-size:13px;font-weight:600;display:flex;align-items:center;justify-content:center;margin-top:1px}
.notes b{display:block;font-size:15px;font-weight:600;margin:2px 0 2px}
.notes p{margin:0;color:var(--slate);font-size:14px}
.tag{display:inline-block;font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;border-radius:980px;padding:2px 9px;margin-bottom:2px}
.tag.kept{background:var(--ink);color:#fff}
.tag.simp{border:1px solid var(--ink);color:var(--ink)}
.tag.drop{border:1px solid var(--hair);color:var(--slate)}
.foot{margin-top:56px;border-top:1px solid var(--line);padding-top:20px;color:var(--slate);font-size:14px}
.foot b{color:var(--ink)}

/* callout badges */
.co{position:absolute;z-index:5;width:24px;height:24px;border-radius:50%;background:var(--ink);color:#fff;font:600 12.5px/24px var(--font);text-align:center;box-shadow:0 0 0 3px #fff;top:-10px;right:-10px;font-style:normal}
.co.m{display:none}
.co.l{left:-14px;right:auto}
.side>.co{right:12px;top:12px;box-shadow:0 0 0 3px var(--ink);background:#fff;color:var(--ink)}
.ask .co{top:-8px;left:-8px;right:auto;box-shadow:0 0 0 3px var(--ink);background:#fff;color:var(--ink)}

/* ---------- the app (desktop layout) ---------- */
.app{position:relative;display:grid;grid-template-columns:240px 1fr;background:var(--fog);color:var(--ink);font-family:var(--font);min-height:100%}
.m-top,.m-tabs{display:none}
.side{position:relative;background:var(--ink);color:#fff;padding:24px 16px;display:flex;flex-direction:column;gap:14px}
.logo{display:flex;align-items:center;gap:10px;padding:0 8px 6px}
.hmark{width:30px;height:30px;border-radius:8px;background:#fff;color:var(--ink);font-weight:700;display:flex;align-items:center;justify-content:center;font-size:16px}
.logo b{display:block;font-size:13.5px;font-weight:600}.logo small{display:block;font-size:12px;color:rgba(255,255,255,.6)}
.ask{position:relative;display:flex;align-items:center;justify-content:space-between;border:none;border-radius:980px;background:#fff;color:var(--ink);font:600 14px var(--font);padding:10px 16px;cursor:pointer}
.ask kbd{font:500 12px var(--font);color:var(--slate)}
.nav{display:flex;flex-direction:column;gap:1px}
.nav a{display:flex;align-items:center;padding:8px 12px;border-radius:10px;color:rgba(255,255,255,.72);font-size:14px;font-weight:500;cursor:pointer}
.nav a.on{background:rgba(255,255,255,.14);color:#fff}
.nav a.later{color:rgba(255,255,255,.38)}
.nav a em{margin-left:auto;font-style:normal;font-size:11px;border:1px solid rgba(255,255,255,.25);border-radius:980px;padding:0 7px}
.nav .grp{margin:14px 12px 4px;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:rgba(255,255,255,.45)}
.b{margin-left:auto;background:var(--badge);color:#fff;font-style:normal;font-size:11px;font-weight:700;border-radius:999px;padding:1px 7px;line-height:16px}
.user{margin-top:auto;display:flex;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.12);padding:14px 8px 0}
.av{width:32px;height:32px;border-radius:50%;background:rgba(255,255,255,.16);display:flex;align-items:center;justify-content:center;font-weight:600;font-size:13px}
.user b{display:block;font-size:13px}.user small{font-size:12px;color:rgba(255,255,255,.6)}

.main{padding:32px 40px 40px;min-width:0}
.col{max-width:980px;margin:0 auto;display:flex;flex-direction:column;gap:20px}
.head{position:relative;display:flex;align-items:flex-end;justify-content:space-between;gap:12px}
.head h1{font-size:30px;font-weight:600;letter-spacing:-.02em;margin:0}
.head p{margin:4px 0 0;color:var(--slate);font-size:15px}.head p strong{color:var(--ink);font-weight:600}
.sample{flex:0 0 auto;font-size:11.5px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--amber);background:var(--amber-bg);border-radius:980px;padding:4px 10px}

.kpis{position:relative;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.kpi{background:#fff;border:1px solid var(--line);border-radius:14px;padding:16px 18px;display:flex;flex-direction:column;gap:2px;min-width:0}
.kpi .k{font-size:13px;color:var(--slate);font-weight:500}
.kpi b{font-size:28px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums;line-height:1.2}
.kpi .s{font-size:12.5px;color:var(--slate)}.kpi .s.red{color:var(--red);font-weight:600}

.card{position:relative;background:#fff;border:1px solid var(--line);border-radius:14px;padding:18px 20px;min-width:0}
.ch{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:10px}
.ch h2{font-size:17px;font-weight:600;margin:0;letter-spacing:-.01em}
.ch a,.ch .per{font-size:13px;color:var(--slate);white-space:nowrap}.ch a{cursor:pointer;text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--hair)}
.card ul,.card ol{list-style:none;margin:0;padding:0}
.t{display:flex;flex-direction:column;min-width:0}
.t b{font-size:14.5px;font-weight:600}.t span{font-size:13px;color:var(--slate)}
.t .mls{font-size:12px;color:var(--slate);font-variant-numeric:tabular-nums}

.two{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:16px}
.need{display:grid;grid-template-columns:10px minmax(0,1fr) auto;gap:12px;align-items:center;padding:12px 0;border-top:1px solid var(--line)}
.need:first-child{border-top:none;padding-top:4px}
.dot{width:8px;height:8px;border-radius:50%;background:var(--slate)}
.need.r .dot{background:var(--red)}.need.a .dot{background:#c9820a}.need.g .dot{background:var(--hair)}
.pill{border:none;border-radius:980px;background:var(--ink);color:#fff;font:500 13px var(--font);padding:9px 16px;cursor:pointer;white-space:nowrap}
.pill.ghost{background:#fff;color:var(--ink);border:1px solid var(--hair)}
.pill.wide{margin-top:12px;width:100%}
.sched li{display:grid;grid-template-columns:44px minmax(0,1fr);gap:10px;padding:10px 0;border-top:1px solid var(--line)}
.sched li:first-child{border-top:none;padding-top:4px}
.sched time{font-size:13.5px;font-weight:600;font-variant-numeric:tabular-nums;padding-top:1px}

.stages{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.stages li{background:var(--fog);border-radius:10px;padding:12px 14px;display:flex;flex-direction:column;min-width:0}
.stages li:first-child{background:var(--ink);color:#fff}.stages li:first-child span{color:rgba(255,255,255,.7)}
.stages b{font-size:22px;font-weight:600;font-variant-numeric:tabular-nums}
.stages span{font-size:12.5px;color:var(--slate);overflow-wrap:anywhere}
.note{margin:10px 0 0;font-size:12.5px;color:var(--slate)}

.grid2{position:relative;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.rows li{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--line)}
.rows li:first-child{border-top:none;padding-top:2px}
.rows .v{font-size:13.5px;font-weight:600;font-variant-numeric:tabular-nums;text-align:right;flex:0 0 auto;max-width:48%}
.rows .v.amber{color:var(--amber)}
.rows li.dim .t b,.rows li.dim .v{color:var(--slate);font-weight:500}
.bars li{display:grid;grid-template-columns:150px minmax(0,1fr) 28px;align-items:center;gap:10px;padding:7px 0;font-size:13.5px}
.bars i{display:block;height:8px;border-radius:980px;background:linear-gradient(var(--ink),var(--ink)) 0 0/var(--w) 100% no-repeat,var(--fog)}
.bars b{text-align:right;font-variant-numeric:tabular-nums}

/* ---------- phone layout: same breakpoint as the live mobile layer (860px) ---------- */
@container app (max-width: 860px){
  .co.d{display:none}.co.m{display:block}
  .app{display:block}
  .side{display:none}
  .m-top{display:flex;position:sticky;top:0;z-index:20;align-items:center;gap:6px;min-height:54px;padding:0 10px 0 4px;background:var(--ink);color:#fff}
  .m-top .co{top:44px;right:12px}
  .m-menu{width:44px;height:44px;border:none;background:none;color:#fff;display:flex;align-items:center;justify-content:center;padding:0}
  .m-menu svg{width:24px;height:24px}
  .m-title{flex:1;font-size:17px;font-weight:600}
  .m-haipa{border:none;background:var(--haipa);color:#fff;border-radius:980px;padding:8px 14px;font:600 13.5px var(--font)}
  .main{padding:16px 12px 20px}
  .col{gap:12px}
  .head{align-items:flex-start;flex-direction:column;gap:8px}
  .head h1{font-size:24px}
  .kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .kpis .co{top:-8px;right:-4px}
  .kpi{padding:12px 14px}.kpi b{font-size:22px}.kpi .k{font-size:12.5px}
  .two,.grid2{grid-template-columns:minmax(0,1fr);gap:12px}
  .card{padding:14px 14px}
  .card .co{top:-8px;right:-4px}
  .need{grid-template-columns:10px minmax(0,1fr);row-gap:8px}
  .need .pill{grid-column:2;width:100%;min-height:44px;font-size:14px}
  .stages{gap:4px}
  .stages li{padding:10px 6px;align-items:center;text-align:center}
  .stages b{font-size:18px}.stages span{font-size:11px;line-height:1.25}
  .bars li{grid-template-columns:minmax(0,118px) minmax(0,1fr) 24px;font-size:13px}
  .pill.wide{min-height:44px;font-size:14px}
  .m-tabs{display:flex;position:sticky;bottom:0;z-index:20;background:rgba(255,255,255,.97);border-top:1px solid #e5e5ea}
  .m-tabs .co{top:-14px;right:auto;left:2px}
  .m-tabs a{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 2px 10px;font-size:11px;font-weight:500;color:#8a8a8f;position:relative}
  .m-tabs a.on{color:var(--ink)}
  .m-tabs svg{width:24px;height:24px}
  .m-tabs .b{position:absolute;top:3px;left:calc(50% + 5px);margin:0;font-size:10.5px;padding:0 5px;min-width:16px;text-align:center}
}
@media (max-width:600px){.wrap{padding-top:28px}.sec{margin-top:40px}.phone-row{gap:24px}}
"""

SCRIPT = r"""
(function(){
  function fit(){
    var stages=document.querySelectorAll('.stage');
    for(var i=0;i<stages.length;i++){
      var s=stages[i],inner=s.firstElementChild,k=Math.min(1,s.clientWidth/1280);
      inner.style.transform='scale('+k+')';
      s.style.height=Math.ceil(inner.offsetHeight*k)+'px';
    }
  }
  window.addEventListener('resize',fit);
  window.addEventListener('load',fit);
  fit();
})();
"""

PAGE = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Recommended Today home</title>
<style>{CSS}</style>
</head>
<body>
<div class="wrap">
  <p class="eyebrow">F4 &middot; Design review &middot; OIH admin</p>
  <h1 class="pt">Today: recommended admin home</h1>
  <p class="lede">This is Narges&rsquo;s &ldquo;Today &mdash; Solo agent view&rdquo; mockup, redrawn in the OIH admin kit and fitted to the phone layer she already uses. Each number points to one change from her version and says whether it was kept, simplified or dropped.</p>
  <span class="flag">Preview only: nothing here is built or live</span><span class="flag">Names, addresses, MLS&reg; numbers and counts are sample data</span><span class="flag">Team view: not used for a one-agent brokerage</span>

  <section class="sec">
    <h2 class="st">Palette swap</h2>
    <p class="ss">The mockup used zinc greys and a teal accent. The admin&rsquo;s live colours replace them, all in Inter.</p>
    <ul class="swatches">
{swatches()}
    </ul>
  </section>

  <section class="sec">
    <h2 class="st">Desktop &middot; 1280 px</h2>
    <p class="ss">The sidebar is 240 px and the content sits in a 980 px column. Badges 1&ndash;10 match the notes below. On a narrow window the frame shrinks to fit.</p>
    <div class="stage"><div class="stage-in"><div class="frame frame-d">{APP}</div></div></div>
    <ol class="notes">
{notes(DESKTOP_NOTES, 1)}
    </ol>
  </section>

  <section class="sec">
    <h2 class="st">Phone &middot; 390 px</h2>
    <p class="ss">This is the same page under the live phone layer (it switches at 860 px). Badges 11&ndash;14 match the notes.</p>
    <div class="phone-row">
      <div class="frame frame-m">{APP}</div>
      <ol class="notes">
{notes(PHONE_NOTES, 11)}
      </ol>
    </div>
  </section>

  <div class="foot">
    <p><b>Not on this page on purpose.</b> GCI and goals, active buyers, closing in 30 days, conditions and transactions all wait for the Deals module (R2 spec) and a Goals setting. The Team view (agent table, lead routing, commission splits) waits for a second agent. A global &#8984;K search is not built yet.</p>
    <p><b>Built with</b> <code>_source/build_f4_preview.py</code>. It uses inline CSS, Inter with system fallbacks, and one small inline script that scales the desktop frame.</p>
  </div>
</div>
<script>{SCRIPT}</script>
</body>
</html>
"""

OUT.write_text(PAGE, encoding="utf-8")
print(f"wrote {OUT} ({len(PAGE):,} bytes)")

# Phone-only export (for sending to Narges): the same APP markup and CSS in a bare
# 390 px frame, with callout badges hidden and no review-sheet content. Usage:
#   python3 build_f4_preview.py --phone-only /path/to/phone.html
import sys
if "--phone-only" in sys.argv:
    phone_out = Path(sys.argv[sys.argv.index("--phone-only") + 1])
    PHONE = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=390, initial-scale=1">
<title>Today on phone</title>
<style>{CSS}
body{{background:var(--fog)}}
.frame-m{{width:390px;border:0;border-radius:0;box-shadow:none}}
.co{{display:none !important}}
</style></head>
<body><div class="frame frame-m">{APP}</div></body></html>
"""
    phone_out.write_text(PHONE, encoding="utf-8")
    print(f"wrote {phone_out} ({len(PHONE):,} bytes)")
