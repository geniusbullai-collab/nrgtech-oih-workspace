/* NRG Agent · Brokerage demo: scenes. Assembled into index.html by demo-video-kit/assemble.py.
   All people, addresses, prices and numbers are invented sample data. Office Today, the review queue, the audit log and routing
   to a team follow the live P5 console (nrg-ai/src/b0_today.js, 2026-12-04). */
var OFFICE = { name:"Northgate Realty", legal:"Northgate Realty Inc., Brokerage", site:"northgaterealty.ca", sms:"+1 613 555 0199" };
var TEAM = { name:OFFICE.name, site:OFFICE.site };
var P = {
  helen:{ n:"Helen Marsh", i:"HM", c:"#2d4f7c", role:"Broker of record" },
  daniel:{ n:"Daniel Okafor", i:"DO", c:"#1f7d90", role:"Team lead · Team Kanata" },
  jonas:{ n:"Jonas Weber", i:"JW", c:"#6b79d6", role:"agent · Team Kanata" },
  priya:{ n:"Priya Raman", i:"PR", c:"#a5670f", role:"agent · Team Kanata" },
  luc:{ n:"Luc Bergeron", i:"LB", c:"#2f6b4f", role:"Team lead · Team Orléans" },
  amira:{ n:"Amira Hassan", i:"AH", c:"#8a4b2f", role:"Team lead · Team Westboro" }
};
var TEAMS = [["Team Kanata", P.daniel, 5], ["Team Orléans", P.luc, 4], ["Team Westboro", P.amira, 5]];
window.TODAY_LINK = "Me · Team";
window.TODAY_DATE = "Tuesday, December 9";
function monogram(size) { return h("span", { class:"monogram", style:"background:var(--team);color:#fff" + (size ? ";width:" + size + "px;height:" + size + "px;font-size:" + Math.round(size * 0.54) + "px;border-radius:14px" : "") }, "N"); }
function sig(p) { return p.n + " · REALTOR® · " + OFFICE.legal + " · 613 555 0150"; }

/* 0 · title */
scene("title", 13000, [{ at:0, n:"", text:"A morning at a brokerage on NRG Agent. <b>Every name, address and number here is sample data.</b>" }], function(t, A) {
  var el = h("div", { class:"title" }, [
    h("div", { html:MARK, style:"width:120px;height:120px" }),
    h("div", { class:"mono" }, "NRGTECH · APP.NRGTECH.CA"),
    h("h1", { html:"NRG Agent <span>· Brokerage</span>" }),
    h("p", {}, "Every agent gets an assistant. Every team lead sees their team. The broker of record sees the office, the review queue and the audit log."),
    h("p", { style:"font-size:20px;color:#8fd3df;font-family:var(--mono);letter-spacing:.06em" }, "ONE MORNING AT " + OFFICE.name.toUpperCase() + ", OTTAWA  ·  3 TEAMS · 14 AGENTS · 1 BROKER OF RECORD")
  ]);
  Array.prototype.forEach.call(el.children, function(c, i) { fade(c, t, 200 + i * 350, 700); });
  A.appendChild(el);
}, true);

/* 1 · website lead */
var SARAH_MSG = "Hi, we're looking for a 3-bedroom in Kanata or Stittsville under $750k, ideally with a yard. Could we see a few this weekend?";
scene("lead", 20000, [
  { at:0, n:1, text:"A buyer fills in the contact form on the brokerage website." },
  { at:7800, n:1, text:"NRG Agent gets the lead the same second, <b>routes it to the right team and agent</b>, and lands on his phone with a client record, a to-do and a first reply, already drafted." }
], function(t, A) {
  var submitted = t >= 7000;
  var brandRow = h("div", { style:"display:flex;align-items:center;gap:14px" }, [monogram(), h("div", {}, [h("div", { style:"font-weight:800;font-size:20px" }, OFFICE.name), h("div", { class:"lbl" }, "Ottawa · Kanata · Orléans · Westboro · 14 agents")])]);
  var form = h("div", { class:"panel" }, [
    h("div", { class:"bar" }, [h("span", { class:"dots", html:"<i></i><i></i><i></i>" }), h("div", { class:"url" }, OFFICE.site + "/contact")]),
    h("div", { class:"body" }, submitted ? [
      brandRow,
      fade(h("div", { style:"margin-top:40px;text-align:center;padding:40px 20px" }, [h("div", { style:"font-size:48px" }, "✓"), h("div", { style:"font-size:26px;font-weight:800;margin-top:10px" }, "Thanks, Sarah."), h("div", { style:"font-size:16px;color:var(--muted);margin-top:8px" }, "One of our Kanata agents will be in touch today.")]), t, 7000, 500)
    ] : [
      brandRow,
      h("div", { style:"font-size:24px;font-weight:800;margin-top:22px;letter-spacing:-.02em" }, "Tell us what you're looking for"),
      h("div", { class:"field" }, [h("label", {}, "Name"), h("div", { class:"in", html:typed("Sarah Mitchell", t, 400, 20) + (t < 1300 ? caret(t) : "") })]),
      h("div", { class:"field" }, [h("label", {}, "Email"), h("div", { class:"in", html:typed("sarah.m@example.com", t, 1400, 24) })]),
      h("div", { class:"field" }, [h("label", {}, "Phone"), h("div", { class:"in", html:typed("613 555 0142", t, 2300, 22) })]),
      h("div", { class:"field" }, [h("label", {}, "Message"), h("div", { class:"in ta", html:typed(SARAH_MSG, t, 2900, 40) + (t > 2900 && t < 6300 ? caret(t) : "") })]),
      h("div", { class:"cb" }, [h("i", { class:t >= 6000 ? "on" : "" }, t >= 6000 ? "✓" : ""), "You may contact me by email and text"]),
      h("span", { class:"wbtn" + (pressing(t, 6700) ? " press" : ""), style:"position:relative" }, ["Send", tapAt(t, 6700, 40, 24)])
    ])
  ]);
  var arrow = h("div", { class:"arrow", style:"opacity:" + ez(t, 7200, 500) }, [h("span", { class:"lb" }, "rule 1 · Team Kanata")]);
  var needs = [];
  if (t >= 8200) needs.push(fade(need("lead", "★", "Sarah Mitchell · website lead", "3-bed, Kanata/Stittsville, under $750k · reply drafted", "8:02"), t, 8200, 400));
  if (t >= 8200) needs.push(fade(need("todo", "☐", "Reply to Sarah Mitchell", "To-do · today", "today"), t, 8600, 400));
  var ph = phone({ who:P.jonas, time:"8:02", badge:t >= 8200 ? 1 : null }, todayView({ who:P.jonas, leads:t >= 8200 ? 1 : 0, notc:t >= 8200 ? 1 : 0, drafts:t >= 8200 ? 1 : 0, appts:2, needs:needs }), [
    pushCard(t, 7600, "Routed to you · Sarah Mitchell", "Website lead, Kanata / Stittsville → Team Kanata, round robin. Client saved, to-do added, first reply drafted for your tap.", { hold:7000 })
  ]);
  A.appendChild(h("div", { class:"row" }, [form, arrow, ph]));
});

/* 2 · routing by team */
scene("routing", 23000, [
  { at:0, n:2, text:"The broker's <b>office routing rules send each lead to a team</b>: by area, by source, by language. Inside the team, round robin or the team's own rules." },
  { at:10600, n:2, text:"Sarah went to Team Kanata, then to Jonas. <b>The routing log keeps every step</b>; no reply in 15 minutes and the lead moves to the next agent, team lead told." }
], function(t, A) {
  var rules = [
    ["Website leads · Kanata, Stittsville", "Team Kanata · round robin"],
    ["Website and portal leads · Orléans, French", "Team Orléans · round robin"],
    ["Everything else", "Team Westboro · round robin"],
    ["Seller inquiries", "The team lead of that team"],
    ["No reply after 15 minutes", "Next agent in the team, team lead told"]
  ];
  var lap = laptop(t, { url:"app.nrgtech.ca · Office", tab:"Team" }, [
    h("div", { class:"dhead" }, [h("h2", { html:"Lead routing <small>" + OFFICE.name + " · office rules</small>" }), h("span", { class:"chip team" }, "Routing on · 3 teams · 14 agents")]),
    h("div", { class:"card", style:"padding:4px 16px" }, rules.map(function(r, i) { return h("div", { class:"rule" + (i === 0 && t >= 5500 && t < 9000 ? " sel" : ""), style:"font-size:13.5px" }, [h("span", { class:"n" }, String(i + 1)), h("span", { class:"if" }, r[0]), h("span", { class:"arr" }, "→"), h("span", { class:"to" }, r[1])]); })),
    h("div", { class:"h6", style:"margin-top:16px" }, [h("span", {}, "Routing log"), h("span", { class:"link" }, "Export CSV")]),
    h("div", { class:"card log" }, [
      t >= 6200 ? fade(h("div", { html:'<span class="t">08:02</span><span class="hl">Sarah Mitchell</span><span>website · Kanata → <span class="hl">Team Kanata</span> (rule 1) → <span class="hl">Jonas Weber</span> (round robin)</span>' }), t, 6200, 400) : null,
      h("div", { html:'<span class="t">07:48</span><span class="hl">Omar Haddad</span><span>Realtor.ca · Orléans → <span class="hl">Team Orléans</span> (rule 2) → <span class="hl">Luc Bergeron</span></span>' }),
      h("div", { html:'<span class="t">Yest.</span><span class="hl">Grace Lin</span><span>website · Centretown → <span class="hl">Team Westboro</span> (rule 3) → Amira; no reply 15 min → <span class="hl">Noah Clarke</span>, team lead told</span>' }),
      h("div", { html:'<span class="t">Yest.</span><span class="hl">Marie Tremblay</span><span>seller inquiry · Orléans → <span class="hl">Luc Bergeron</span> (rule 4, team lead)</span>' })
    ])
  ], P.helen);
  var ph = phone({ who:P.jonas, time:"8:02", badge:1 }, todayView({ who:P.jonas, leads:1, notc:1, drafts:1, appts:2, needs:[need("lead", "★", "Sarah Mitchell · website lead", "3-bed, Kanata/Stittsville, under $750k · reply drafted", "8:02"), need("todo", "☐", "Reply to Sarah Mitchell", "To-do · today", "today")] }), [
    pushCard(t, 10000, "Routed to you · Sarah Mitchell", "Team Kanata, round robin. Reply within 15 minutes or it moves to Priya; Daniel is told.", { hold:6500 })
  ]);
  ph.style.transform = "scale(.82)"; ph.style.marginLeft = "-70px"; ph.style.marginRight = "-30px";
  A.appendChild(h("div", { class:"row", style:"gap:30px" }, [lap, ph]));
});

/* 3 · approve and send */
var DRAFT_SARAH = "Hi Sarah,\n\nThanks for reaching out to Northgate Realty. A 3-bedroom with a yard in Kanata or Stittsville under $750k is very doable right now, and this weekend works on my side.\n\nWould Saturday morning or Sunday afternoon suit you for a first look at a few homes? If you can share your must-haves and how soon you'd like to move, I'll line up the right ones.";
var DRAFT_ADD = " Happy to send a shortlist tonight as well.";
scene("approve", 25000, [
  { at:0, n:3, text:"Jonas opens the <b>Needs you</b> row on his phone. The lead's details, the consent record and the drafted reply are already there." },
  { at:8800, n:3, text:"He changes one line..." },
  { at:12500, n:3, text:"...and taps <b>Send</b>. The email goes out from his own Outlook address, with the brokerage signature. <b>Nothing leaves without a tap.</b>" },
  { at:20200, n:3, text:"A minute later it is in Sarah's inbox. The send is in the office audit log." }
], function(t, A) {
  var open = t >= 1800, editing = t >= 7000, sent = t >= 13000;
  var addTxt = editing ? typed(DRAFT_ADD, t, 7800, 26) : "";
  var bodyHtml = DRAFT_SARAH.replace(/\n/g, "<br>") + (addTxt ? '<span class="add">' + addTxt + '</span>' : "") + (editing && !typedDone(DRAFT_ADD, t, 7800, 26) ? caret(t) : "") + "<br><br>Best,<br>Jonas";
  var overlays = [];
  if (open && !sent) {
    overlays.push(scrim(t, 1800));
    overlays.push(sheet(t, 1800, [
      h("h4", {}, "Sarah Mitchell"),
      h("div", { class:"sub" }, "Website lead · 8:02 · Kanata / Stittsville · 3 bed · under $750k"),
      h("div", { style:"display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap" }, [h("span", { class:"chip grn" }, "Consent · email + text"), h("span", { class:"chip" }, "Client saved"), h("span", { class:"chip amb" }, "To-do: reply today")]),
      h("div", { class:"draft" }, [h("div", { class:"to" }, "To sarah.m@example.com · from jonas@" + OFFICE.site + " (Outlook)"), h("div", { class:"subj" }, "Your Kanata / Stittsville search"), h("div", { html:bodyHtml }), h("div", { class:"sig" }, sig(P.jonas))]),
      h("div", { class:"btnrow", style:"margin-top:12px;position:relative" }, [btn("Send", "pri", pressing(t, 12600)), btn("Edit", "", pressing(t, 7000)), btn("Handled", "ghost"), btn("Snooze", "ghost"), btn("Dismiss", "ghost"), tapAt(t, 7000, 108, 20), tapAt(t, 12600, 36, 20)])
    ]));
  }
  if (sent) overlays.push(toast(t, 13000, "Sent via Outlook · signature added · Sarah marked contacted · logged", 5000));
  var needs = sent ? [fade(need("todo", "☑", "Reply to Sarah Mitchell", "Done just now", "8:04", "done"), t, 13000, 400)] : [need("lead", "★", "Sarah Mitchell · website lead", "3-bed, Kanata/Stittsville, under $750k · reply drafted", "8:02"), need("todo", "☐", "Reply to Sarah Mitchell", "To-do · today", "today")];
  var ph = phone({ who:P.jonas, time:sent ? "8:04" : "8:03", badge:sent ? null : 1 }, todayView({ who:P.jonas, leads:1, notc:sent ? 0 : 1, drafts:sent ? 0 : 1, appts:2, needs:needs }), overlays.concat([tapAt(t, 1500, 190, 330)]));
  var mailPhone = h("div", { class:"panel", style:"width:560px;opacity:" + ez(t, 14500, 600) }, [
    h("div", { class:"bar" }, [h("span", { class:"dots", html:"<i></i><i></i><i></i>" }), h("div", { class:"url" }, "Sarah's inbox · mail")]),
    h("div", { class:"body", style:"padding:22px 26px" }, [
      h("div", { class:"lbl" }, "From Jonas Weber · " + OFFICE.name + " · 8:04"),
      h("div", { style:"font-size:20px;font-weight:800;margin:8px 0 14px" }, "Your Kanata / Stittsville search"),
      h("div", { style:"font-size:14.5px;line-height:1.5;color:#2a2c33", html:DRAFT_SARAH.replace(/\n/g, "<br>") + DRAFT_ADD + "<br><br>Best,<br>Jonas" }),
      h("div", { style:"margin-top:16px;border-top:1px solid var(--line);padding-top:12px;display:flex;gap:12px;align-items:center" }, [monogram(), h("div", { style:"font-size:12.5px;color:var(--muted);line-height:1.45" }, [h("b", { style:"color:var(--ink)" }, "Jonas Weber"), h("br"), "REALTOR® · " + OFFICE.legal, h("br"), "613 555 0150 · " + OFFICE.site])])
    ])
  ]);
  mailPhone.style.transform = "translateY(" + (20 * (1 - ez(t, 14500, 600))) + "px)";
  A.appendChild(h("div", { class:"row" }, [mailPhone, ph]));
});

/* 4 · the team lead's Team Today */
scene("teamlead", 24000, [
  { at:0, n:4, text:"Daniel is a <b>team lead inside the brokerage</b>. His Today has a Me / Team switch for his own team only." },
  { at:7200, n:4, text:"Team Kanata on one screen: today's leads, who is not contacted, what needs the team lead, his agents <b>ranked by GCI against their goals</b>, the team's schedule. He nudges Priya on a condition due Thursday." }
], function(t, A) {
  var team = t >= 2600, nudged = t >= 15500;
  var main;
  if (!team) {
    main = [h("div", { class:"dhead" }, [h("h2", { html:"Today <small>Tuesday, December 9</small>" }), h("div", { class:"seg", style:"position:relative" }, [h("span", { class:"on" }, "Me"), h("span", {}, "Team"), tapAt(t, 2200, 108, 16)])]),
      h("div", { class:"dgrid", style:"grid-template-columns:repeat(4,1fr)" }, [tile("New leads today", 0), tile("Not contacted", 0), tile("Drafts waiting", 1), tile("Appointments", 2)]),
      h("div", { class:"h6", style:"margin-top:16px" }, [h("span", {}, "Needs you today")]), h("div", { class:"card", style:"padding:2px 16px" }, [need("todo", "☐", "Team huddle agenda", "4:00 pm", "today"), need("mail", "✉", "Reply to Helen: Q1 goals", "From the email “Goals for 2027” (Helen Marsh)", "Fri")])];
  } else {
    var agents = [[P.priya, 186400, 240000, 9, "2 offers out"], [P.jonas, 162000, 220000, 11, "Sarah contacted 8:04"], [{ n:"Mei Chen", i:"MC", c:"#2f6b4f" }, 141200, 200000, 7, "listing photos 11:30"], [{ n:"Ravi Patel", i:"RP", c:"#b4432f" }, 98500, 180000, 6, "2 showings today"]];
    var rankEl = h("div", { class:"card", style:"padding:4px 14px" }, agents.map(function(a, i) { var pace = Math.round(a[1] / (a[2] * 0.94) * 100); return h("div", { class:"rank" }, [h("span", { class:"pos" }, String(i + 1)), h("span", { class:"av", style:"background:" + a[0].c }, a[0].i), h("div", { class:"nm" }, [h("b", {}, a[0].n), h("span", {}, a[3] + " leads this month · " + a[4]), h("div", { class:"bar2" }, [h("i", { style:"width:" + Math.min(100, a[1] / a[2] * 100) + "%" })])]), h("div", { class:"gci" }, [h("b", {}, money(a[1])), h("span", {}, "of " + money(a[2]) + " · pace " + pace + "%")])]); }));
    var sched = [["10:00", P.jonas, "Buyer consult · Kanata office · Mitchells"], ["11:30", P.priya, "Listing photos · 42 Maple Crescent · Nguyen"], ["2:00", { i:"MC", c:"#2f6b4f" }, "Showing · 14 Castlefrank Rd"], ["3:00", P.priya, "Call · Emma Walsh · inspection"], ["4:00", P.daniel, "Team huddle"]];
    var needsLead = [
      nudged ? fade(h("div", { class:"need" }, [h("div", { class:"ic todo" }, "→"), h("div", { class:"tx" }, [h("b", {}, "Nudged Priya · inspection condition · 1204-210 Lees"), h("span", {}, "By Daniel Okafor · 9:12 · Priya notified · logged")]), h("span", { class:"when" }, "9:12")]), t, 15500, 400)
        : h("div", { class:"need" + (t >= 13000 ? " sel" : ""), style:"position:relative" }, [h("div", { class:"ic todo" }, "!"), h("div", { class:"tx" }, [h("b", {}, "Condition due in 48 h · 1204-210 Lees · Walsh"), h("span", {}, "Priya Raman · inspection condition · Thursday")]), h("span", { class:"when" }, "Thu"), t >= 13000 ? h("span", { class:"btn sm pri" + (pressing(t, 14800) ? " press" : ""), style:"margin-left:8px" }, "Nudge") : null, tapAt(t, 14800, 470, 26)]),
      need("lead", "!", "Grace Lin · not contacted · handed to Noah", "Team Westboro, not yours · shown for the office", "9:56", ""),
      need("todo", "☐", "Review: Nguyen listing · price review 30+ days", "Draft review", "today")
    ];
    main = [h("div", { class:"dhead" }, [h("h2", { html:"Today <small>Team Kanata · Tuesday, December 9</small>" }), h("div", { class:"seg" }, [h("span", {}, "Me"), h("span", { class:"on" }, "Team")])]),
      h("div", { class:"dgrid" }, [tile("New leads today", 3), tile("Not contacted", 1, null, true), tile("Speed to lead", "6", "min median"), tile("Showings today", 4), tile("Team GCI 2026", "$588k", "of $840k · pace 70%")]),
      h("div", { class:"dcols" }, [
        h("div", {}, [h("div", { class:"h6" }, [h("span", {}, "Needs the team lead"), h("span", { class:"link" }, "Routing log")]), h("div", { class:"card", style:"padding:2px 14px" }, needsLead.slice(0, 1).concat([needsLead[2]])), h("div", { class:"h6", style:"margin-top:14px" }, [h("span", {}, "Monday team brief")]), h("div", { class:"card", style:"font-size:12.5px;line-height:1.5" }, "Last week: 11 new leads, 10 contacted within the hour, 2 offers, 1 firm. This week: 6 showings, 1 closing Friday (Haddad).")]),
        h("div", {}, [h("div", { class:"h6" }, [h("span", {}, "Agents · ranked by GCI"), h("span", { class:"link" }, "Goals")]), rankEl]),
        h("div", {}, [h("div", { class:"h6" }, [h("span", {}, "Team schedule"), h("span", { class:"link" }, "Calendar")]), h("div", { class:"card", style:"padding:4px 14px" }, sched.map(function(s) { return h("div", { class:"sched" }, [h("span", { class:"tm" }, s[0]), h("span", { class:"av", style:"background:" + s[1].c }, s[1].i), h("span", { style:"flex:1" }, s[2])]); }))])
      ])];
  }
  var lap = laptop(t, { url:"app.nrgtech.ca/?tab=today", tab:"Today" }, main, P.daniel);
  var ph = phone({ who:P.priya, time:"9:12", badge:3 }, todayView({ who:P.priya, leads:1, notc:0, drafts:1, appts:2, needs:[nudged ? fade(need("todo", "!", "Nudge from Daniel · inspection condition", "1204-210 Lees · Emma Walsh · due Thursday", "9:12"), t, 16300, 400) : null, need("lead", "★", "Grace Lin · website lead", "Condo, Centretown · reply drafted", "8:40"), need("todo", "☐", "Confirm photographer · 42 Maple Crescent 11:30", "Nguyen listing", "11:00")] }), [pushCard(t, 16000, "Nudge from Daniel Okafor", "Inspection condition on 1204-210 Lees is due Thursday. Emma Walsh is waiting on the inspector's time.", { hold:7000 })]);
  ph.style.transform = "scale(.82)"; ph.style.marginLeft = "-70px"; ph.style.marginRight = "-30px";
  A.appendChild(h("div", { class:"row", style:"gap:30px" }, [lap, ph]));
});

/* 5 · Office Today */
scene("office", 34000, [
  { at:0, n:5, text:"Helen, the broker of record, opens Today and switches to <b>Office</b>: every team, every agent." },
  { at:6500, n:5, text:"One screen: the office's leads, what needs the broker, <b>teams at a glance</b> with GCI pace, agents active today, and the <b>compliance review queue</b> built from the deal record." },
  { at:18400, n:5, text:"A firm deal with every record in place: she opens it and taps <b>Review</b>. Off the queue, into the audit log." },
  { at:26000, n:5, text:"A deal missing its deposit record: one tap <b>nudges the agent</b>, and Priya's phone gets it." }
], function(t, A) {
  var office = t >= 2600, open = t >= 18500 && t < 22500, reviewed = t >= 22500, nudged = t >= 28500;
  var main;
  if (!office) {
    main = [h("div", { class:"dhead" }, [h("h2", { html:"Today <small>Tuesday, December 9</small>" }), h("div", { class:"seg", style:"position:relative" }, [h("span", { class:"on" }, "Me"), h("span", {}, "Team"), h("span", {}, "Office"), tapAt(t, 2200, 168, 16)])]),
      h("div", { class:"dgrid", style:"grid-template-columns:repeat(4,1fr)" }, [tile("New leads today", 0), tile("Not contacted", 0), tile("Drafts waiting", 0), tile("Appointments", 1)]),
      h("div", { class:"h6", style:"margin-top:16px" }, [h("span", {}, "Needs you today")]), h("div", { class:"card", style:"padding:2px 16px" }, [need("mail", "✉", "RECO: brokerage renewal documents", "From the email “Renewal 2027” (RECO) · to-do added", "Dec 19"), need("todo", "☐", "Trust reconciliation · November", "4:00 pm", "today")])];
  } else {
    var teamsEl = h("div", { class:"card", style:"padding:4px 14px" }, [[TEAMS[0], 3, "3 of 3", 588000, 840000], [TEAMS[1], 4, "3 of 4", 452000, 700000], [TEAMS[2], 2, "1 of 2", 381000, 560000]].map(function(r, i) { var tm = r[0]; return h("div", { class:"rank" }, [h("span", { class:"pos" }, String(i + 1)), h("span", { class:"av", style:"background:" + tm[1].c }, tm[1].i), h("div", { class:"nm" }, [h("b", {}, tm[0] + " · " + tm[2] + " agents"), h("span", {}, r[1] + " leads today · " + r[2] + " contacted < 1 h · lead " + tm[1].n.split(" ")[0]), h("div", { class:"bar2" }, [h("i", { style:"width:" + Math.min(100, r[3] / r[4] * 100) + "%" })])]), h("div", { class:"gci" }, [h("b", {}, money(r[3])), h("span", {}, "of " + money(r[4]) + " · pace " + Math.round(r[3] / (r[4] * 0.94) * 100) + "%")])]); }));
    var queue = [
      reviewed ? fade(h("div", { class:"need" }, [h("div", { class:"ic sms" }, "✓"), h("div", { class:"tx" }, [h("b", {}, "9 Fable St · Reyes · firm · reviewed"), h("span", {}, "By Helen Marsh · 9:31 · deal_reviewed in the audit log")]), h("span", { class:"when" }, "9:31")]), t, 22500, 400)
        : h("div", { class:"need" + (open ? " sel" : ""), style:"position:relative" }, [h("div", { class:"ic lead" }, "✓"), h("div", { class:"tx" }, [h("b", {}, "9 Fable St · Reyes · firm · ready to approve"), h("span", {}, "Team Kanata · Priya Raman · every record in place · closing Jan 15")]), h("span", { class:"when" }, "today"), tapAt(t, 17900, 420, 26)]),
      nudged ? fade(h("div", { class:"need" }, [h("div", { class:"ic todo" }, "→"), h("div", { class:"tx" }, [h("b", {}, "42 Maple Cres · Nguyen · nudged Priya"), h("span", {}, "Missing Deposit, Lawyer · By Helen Marsh · 9:32 · Priya notified")]), h("span", { class:"when" }, "9:32")]), t, 28500, 400)
        : h("div", { class:"need" + (t >= 26500 && !nudged ? " sel" : ""), style:"position:relative" }, [h("div", { class:"ic todo" }, "!"), h("div", { class:"tx" }, [h("b", {}, "42 Maple Cres · Nguyen · conditional · 2 missing records"), h("span", {}, "Missing Deposit, Lawyer · Team Kanata · Priya Raman")]), h("span", { class:"when" }, "Fri"), t >= 26500 ? h("span", { class:"btn sm pri" + (pressing(t, 27800) ? " press" : ""), style:"margin-left:8px" }, "Nudge") : null, tapAt(t, 27800, 470, 26)]),
      h("div", { class:"need" }, [h("div", { class:"ic todo" }, "!"), h("div", { class:"tx" }, [h("b", {}, "1204-210 Lees · Walsh · conditional · 1 missing record"), h("span", {}, "Missing Irrevocable until · Team Kanata · Priya Raman · inspection Thu")]), h("span", { class:"when" }, "Thu")])
    ];
    var audit = [
      reviewed ? fade(h("div", { html:'<span class="t">09:31</span><span>deal_reviewed · <span class="hl">Helen Marsh</span> · 9 Fable St (Reyes)</span>' }), t, 22500, 300) : null,
      h("div", { html:'<span class="t">09:12</span><span>team_nudge · <span class="hl">Daniel Okafor</span> → Priya Raman · 1204-210 Lees</span>' }),
      h("div", { html:'<span class="t">08:04</span><span>mail_sent · <span class="hl">Jonas Weber</span> → Sarah Mitchell · Outlook</span>' }),
      h("div", { html:'<span class="t">08:02</span><span>lead_routed · Sarah Mitchell → Team Kanata → <span class="hl">Jonas Weber</span></span>' }),
      h("div", { html:'<span class="t">07:48</span><span>lead_routed · Omar Haddad → Team Orléans → <span class="hl">Luc Bergeron</span></span>' })
    ];
    main = [h("div", { class:"dhead" }, [h("h2", { html:"Today <small>" + OFFICE.name + " · office · Tuesday, December 9</small>" }), h("div", { class:"seg" }, [h("span", {}, "Me"), h("span", {}, "Team"), h("span", { class:"on" }, "Office")])]),
      h("div", { class:"dgrid", style:"grid-template-columns:repeat(6,1fr)" }, [tile("New leads today", 9), tile("Not contacted", 2, null, true), tile("Needs you", 4, "across the office"), tile("Review queue", reviewed ? 2 : 3, reviewed ? "2 missing" : "2 missing · 1 ready"), tile("Agents active today", "11", "/ 14"), tile("Office GCI 2026", "$1.42M", "of $2.1M · pace 72%")]),
      h("div", { class:"dcols", style:"grid-template-columns:1.15fr 1fr .85fr" }, [
        h("div", { style:"position:relative" }, [h("div", { class:"h6" }, [h("span", {}, "Compliance review queue · from the deal record"), h("span", { class:"link" }, "Deals")]), h("div", { class:"card", style:"padding:2px 14px;position:relative" }, queue.concat([open ? fade(h("div", { class:"pop", style:"right:10px;top:40px;width:300px" }, [h("div", { class:"ph" }, "Compliance review of 9 Fable St"), h("div", { style:"font-size:12.5px;line-height:1.5;padding:4px 10px;color:var(--muted)" }, [h("b", { style:"color:var(--ink)" }, "Tom & Ana Reyes · buyers · Priya Raman"), h("br"), "Firm Dec 5 · $815,000 · deposit $40,000 received Dec 6", h("br"), "Lawyer Hartley Law · completion Jan 15 · FINTRAC ID on file", h("br"), "Buyer representation agreement signed · 2 of 2 signatures"]), h("div", { class:"btnrow", style:"padding:6px 10px 4px;position:relative" }, [btn("Review", "pri sm", pressing(t, 21800)), btn("Open deal", "sm ghost"), tapAt(t, 21800, 36, 16)])]), t, 18500, 300) : null]))]),
        h("div", {}, [h("div", { class:"h6" }, [h("span", {}, "Teams at a glance"), h("span", { class:"link" }, "Office report")]), teamsEl, h("div", { class:"h6", style:"margin-top:14px" }, [h("span", {}, "Agents active today · 11 of 14")]), h("div", { class:"card", style:"font-size:12.5px;line-height:1.5;color:var(--muted)" }, "3 not yet today: Noah Clarke (Westboro), Sam Oduya (Orléans), Lina Haddad (Orléans). 0 never signed in.")]),
        h("div", {}, [h("div", { class:"h6" }, [h("span", {}, "Audit log · today"), h("span", { class:"link" }, "All")]), h("div", { class:"card log", style:"font-size:11.5px" }, audit)])
      ])];
  }
  var overlays = [];
  var lap = laptop(t, { url:"app.nrgtech.ca/?tab=today", tab:"Today" }, main, P.helen);
  if (reviewed && t < 27000) { var tst = toast(t, 22500, "9 Fable St reviewed and off the queue · audit log updated", 4000); if (tst) { tst.style.position = "absolute"; tst.style.left = "340px"; tst.style.right = "auto"; tst.style.width = "520px"; tst.style.bottom = "120px"; lap.querySelector(".scr").appendChild(tst); } }
  var ph = phone({ who:P.priya, time:"9:32", badge:nudged ? 4 : 3 }, todayView({ who:P.priya, leads:1, notc:0, drafts:1, appts:2, needs:[nudged ? fade(need("todo", "!", "Nudge from Helen · deposit record · 42 Maple Cres", "Nguyen deal · add the deposit receipt and the lawyer", "9:32"), t, 29500, 400) : null, need("todo", "!", "Nudge from Daniel · inspection condition", "1204-210 Lees · due Thursday", "9:12"), need("lead", "★", "Grace Lin · website lead", "Condo, Centretown · reply drafted", "8:40")] }), [pushCard(t, 29000, "Nudge from Helen Marsh", "42 Maple Crescent (Nguyen): the deal record is missing the deposit receipt and the lawyer. Please add them.", { hold:5000 })].concat(overlays));
  ph.style.transform = "scale(.82)"; ph.style.marginLeft = "-70px"; ph.style.marginRight = "-30px";
  A.appendChild(h("div", { class:"row", style:"gap:30px" }, [lap, ph]));
});

/* 6 · audit log */
scene("audit", 18000, [
  { at:0, n:6, text:"The <b>audit log</b> is the office's record: every send, hand-over, deal change, routing decision, export and sign-in, by whom and when." },
  { at:9200, n:6, text:"Helen filters by team or agent and <b>exports the CSV</b> for the file." }
], function(t, A) {
  var groups = ["All", "Sends", "Hand-overs", "Deals", "Routing", "Exports", "Sign-ins"];
  var selG = t >= 6000 ? "Deals" : "All";
  var rows = [
    ["09:31", "deal_reviewed", P.helen, "9 Fable St · Reyes · firm · reviewed", "Deals"],
    ["09:32", "team_nudge", P.helen, "→ Priya Raman · 42 Maple Cres · deposit, lawyer", "Hand-overs"],
    ["09:12", "team_nudge", P.daniel, "→ Priya Raman · 1204-210 Lees · inspection condition", "Hand-overs"],
    ["08:51", "deal_updated", P.priya, "42 Maple Cres · Nguyen · status conditional → firm date set", "Deals"],
    ["08:04", "mail_sent", P.jonas, "→ Sarah Mitchell · “Your Kanata / Stittsville search” · Outlook", "Sends"],
    ["08:02", "lead_routed", { n:"rules", i:"⚙", c:"#9196a0" }, "Sarah Mitchell → Team Kanata → Jonas Weber (rule 1)", "Routing"],
    ["07:48", "lead_routed", { n:"rules", i:"⚙", c:"#9196a0" }, "Omar Haddad → Team Orléans → Luc Bergeron (rule 2)", "Routing"],
    ["07:40", "signed_in", P.luc, "iPhone · Ottawa", "Sign-ins"],
    ["Yest.", "cma", P.priya, "CMA · 42 Maple Crescent · 9 pages · emailed", "Deals"],
    ["Yest.", "team_export", P.daniel, "Team Kanata · month · CSV", "Exports"]
  ];
  var shown = rows.filter(function(r) { return selG === "All" || r[4] === selG; });
  var lap = laptop(t, { url:"app.nrgtech.ca · Office · Audit log", tab:"Team" }, [
    h("div", { class:"dhead" }, [h("h2", { html:"Audit log <small>" + OFFICE.name + " · 1,284 events this month</small>" }), h("div", { class:"btnrow", style:"position:relative" }, [h("span", { class:"btn sm" + (pressing(t, 11800) ? " press" : "") }, "Export CSV"), tapAt(t, 11800, 48, 16)])]),
    h("div", { style:"display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap;position:relative" }, groups.map(function(g) { return h("span", { class:"chip" + (g === selG ? "" : " ghost"), style:g === selG ? "" : "background:var(--surface);border:1px solid var(--line);color:var(--muted)" }, g); }).concat([h("span", { class:"chip ind" }, "Team: all"), h("span", { class:"chip ind" }, "Agent: all"), tapAt(t, 5700, 252, 12)])),
    h("div", { class:"card", style:"padding:4px 14px" }, shown.map(function(r, i) { return fade(h("div", { class:"rank", style:"gap:12px" }, [h("span", { class:"pos", style:"width:46px" }, r[0]), h("span", { class:"av", style:"background:" + r[2].c }, r[2].i), h("div", { class:"nm" }, [h("b", {}, r[1]), h("span", {}, r[2].n + " · " + r[3])]), h("span", { class:"chip" + (r[4] === "Sends" ? " grn" : r[4] === "Deals" ? " ind" : r[4] === "Routing" ? "" : r[4] === "Exports" ? " amb" : " team") }, r[4])]), t, 400 + i * 120, 300); })),
    t >= 12300 ? (function() { var tst = toast(t, 12300, "nrg-agent-audit-2026-12-09.csv · 1,284 rows · export logged", 4500); if (tst) { tst.style.position = "absolute"; tst.style.left = "340px"; tst.style.right = "auto"; tst.style.width = "520px"; tst.style.bottom = "30px"; } return tst; })() : null
  ], P.helen);
  A.appendChild(h("div", { class:"row" }, [lap]));
});

/* 7 · CMA in the office brand */
var CMA_ASK = "Make a CMA for 42 Maple Crescent, Barrhaven, for Linh and Tuan Nguyen";
var CMA_MAIL = "Email it to them with a short note";
var COMPS = [["38 Maple Cres", "3 bd · 2.5 ba", "$829,000", "Nov 21", "18"], ["12 Larkin Dr", "3 bd · 3 ba", "$845,000", "Nov 6", "12"], ["71 Beatrice Dr", "3 bd · 2.5 ba", "$799,900", "Oct 28", "31"], ["105 Stoneway Dr", "4 bd · 3 ba", "$862,500", "Oct 14", "22"], ["9 Fable St", "3 bd · 2.5 ba", "$815,000", "Sep 30", "26"]];
scene("cma", 32000, [
  { at:0, n:7, text:"Any agent in the office asks for a <b>CMA in plain English</b>. No forms, no exports." },
  { at:5600, n:7, text:"NRG Agent pulls the <b>sold comparables from the brokerage's MLS® feed</b>, one feed for the whole office, and builds the report in the office brand." },
  { at:16500, n:7, text:"The nine-page PDF is ready in the app and in Documents. She asks for the covering email..." },
  { at:24500, n:7, text:"...reads the draft and taps <b>Send</b>. The CMA goes to the Nguyens as an attachment, and the send is logged." }
], function(t, A) {
  var chat = [];
  if (t < 3400) chat.push(h("div", { class:"bub ai" }, "Morning Priya. Two appointments today and the Nguyens' listing photos at 11:30. What do you need?"));
  if (t >= 3400) chat.push(h("div", { class:"bub me" }, CMA_ASK));
  var steps = [["Found 42 Maple Crescent, Barrhaven · 3 bed · 2.5 bath · detached", 4200], ["Sold comparables · Barrhaven · 6 months · 3–4 bed detached", 6200], ["7 sold · 4 active · median sold $824,500 · 21 days on market", 8800], ["Building the report in the Northgate brand", 11000]];
  if (t >= 3800) chat.push(h("div", { class:"bub ai", style:"min-width:82%" }, [h("div", { class:"steps" }, steps.map(function(s) { var done = t >= s[1] + 1800, run = t >= s[1] && !done; if (t < s[1]) return null; return fade(h("div", { class:"step" + (done ? " done" : run ? " run" : "") }, [h("span", { class:"dot" }, done ? "✓" : ""), s[0]]), t, s[1], 300); }))]));
  if (t >= 13500) chat.push(fade(h("div", { class:"bub ai", style:"min-width:88%" }, [
    h("div", { class:"doccard" }, [h("div", { class:"pdf" }), h("div", {}, [h("b", {}, "CMA · 42 Maple Crescent"), h("span", {}, "9 pages · PDF · 7 sold, 4 active comps"), h("span", { style:"color:var(--ink);font-weight:700;margin-top:3px" }, "Suggested range $812,000 – $838,000")])]),
    h("div", { style:"font-size:13px;margin-top:8px;color:var(--muted)" }, "Saved to Documents. Want it as Word or PowerPoint, or emailed to Linh and Tuan?")
  ]), t, 13500, 400));
  if (t >= 19600) chat.push(h("div", { class:"bub me" }, CMA_MAIL));
  if (t >= 20600) chat.push(fade(h("div", { class:"bub ai", style:"min-width:90%" }, [
    h("div", { class:"draft" }, [h("div", { class:"to" }, "To Linh & Tuan Nguyen · from priya@" + OFFICE.site), h("div", { class:"subj" }, "Your market analysis · 42 Maple Crescent"), h("div", { html:"Hi Linh and Tuan,<br><br>As promised, here is the market analysis for your home. Based on seven recent sales nearby, I'd suggest a list price between $812,000 and $838,000. Let's go over it at the photo shoot on Tuesday.<br><br>Talk soon,<br>Priya" }), h("div", { style:"margin-top:8px" }, [h("span", { class:"chip ind" }, "📎 CMA-42-Maple-Crescent.pdf · 1.8 MB")])]),
    h("div", { class:"btnrow", style:"margin-top:10px;position:relative" }, [btn("Send", "pri sm", pressing(t, 25500)), btn("Edit", "sm"), btn("Dismiss", "sm ghost"), tapAt(t, 25500, 36, 16)])
  ]), t, 20600, 400));
  var composerTxt = t < 3400 ? typed(CMA_ASK, t, 300, 30) : (t >= 16800 && t < 19600 ? typed(CMA_MAIL, t, 16800, 26) : "");
  var inner = h("div", { style:"display:flex;flex-direction:column;height:100%" }, [h("div", { class:"chat" }, chat), h("div", { class:"composer" }, [composerTxt ? h("span", { html:composerTxt + caret(t) }) : h("span", { class:"ph" }, "Ask NRG Agent…"), h("span", { class:"go" }, "↑")])]);
  var overlays = [];
  if (t >= 26000) overlays.push(toast(t, 26000, "Sent to Linh & Tuan Nguyen · 1 attachment · via Outlook · logged", 4000));
  var ph = phone({ who:P.priya, time:"9:40", tab:"Chat" }, [inner], overlays);
  var cma = h("div", { class:"cma", style:"opacity:" + ez(t, 12000, 700) }, [
    h("div", { class:"pg cover" }, [h("span", { class:"monogram" }, "N"), h("div", { class:"eb", style:"margin-top:18px" }, "Comparative market analysis"), h("h3", {}, "42 Maple Crescent, Barrhaven"), h("p", {}, "Prepared for Linh & Tuan Nguyen"), h("p", { style:"margin-top:6px" }, "December 9, 2026"), h("div", { class:"foot" }, ["Priya Raman · REALTOR®", h("br"), OFFICE.legal, h("br"), "Data: the brokerage MLS® feed · sold and active listings, last 6 months"])]),
    h("div", { class:"pg" }, [h("div", { class:"lbl" }, "Sold comparables · 6 months"), h("table", {}, [h("tr", {}, ["Address", "Beds/baths", "Sold", "Date", "DOM"].map(function(x) { return h("th", {}, x); }))].concat(COMPS.map(function(c) { return h("tr", {}, [h("td", {}, c[0]), h("td", {}, c[1]), h("td", { class:"r" }, c[2]), h("td", {}, c[3]), h("td", { class:"r" }, c[4])]); }))), h("div", { class:"rng" }, [h("span", {}, "Suggested list range"), h("b", {}, "$812,000 – $838,000"), h("span", {}, "Median sold $824,500 · 21 days on market · 2 of 5 comps sold over asking")])])
  ]);
  cma.style.transform = "translateY(" + (20 * (1 - ez(t, 12000, 700))) + "px)";
  A.appendChild(h("div", { class:"row" }, [cma, ph]));
});

/* 8 · office report + team briefs */
scene("report", 20000, [
  { at:0, n:8, text:"Monday 7:30: each team lead gets the <b>team brief</b> for their own team..." },
  { at:8600, n:8, text:"...and Helen gets the <b>office report</b>: every team side by side, speed to lead, leads not handed over, closings in 30 days, office GCI against goal." }
], function(t, A) {
  var brief = h("div", { class:"bub ai", style:"min-width:92%" }, [h("div", { style:"font-weight:700;margin-bottom:6px" }, "Monday team brief · Team Kanata"), h("div", { html:"<b>Last week:</b> 11 new leads, 10 contacted within the hour, 2 offers, 1 firm ($815k, Reyes).<br><b>This week:</b> 6 showings booked, 1 closing Friday (Haddad).<br><b>Watch:</b> Grace Lin's hand-over not opened; 42 Maple Cres missing its deposit record.<br><b>Pace:</b> team GCI $588k of $840k, 70%. Priya ahead of goal; Ravi has two offers out.<br><br><b>Best first action:</b> clear the review queue items for your team before the huddle." })]);
  var inner = h("div", { style:"display:flex;flex-direction:column;height:100%" }, [h("div", { class:"chat" }, [h("div", { class:"lbl", style:"text-align:center;margin:6px 0" }, "Monday 7:30 am · team brief"), fade(brief, t, 1200, 500)]), h("div", { class:"composer" }, [h("span", { class:"ph" }, "Ask NRG Agent…"), h("span", { class:"go" }, "↑")])]);
  var ph = phone({ who:P.daniel, time:"7:30", tab:"Chat" }, [inner], [pushCard(t, 300, "Your Monday team brief · Team Kanata", "11 leads, 10 contacted within the hour, 2 offers, 1 firm. Best first action: clear the review queue before the huddle.", { hold:5500 })]);
  var rowsT = [["Team Kanata", "11", "10", "6 min", "0", "2", "1", "70%"], ["Team Orléans", "9", "7", "14 min", "1", "1", "1", "67%"], ["Team Westboro", "6", "4", "22 min", "1", "1", "0", "71%"]];
  var panel = h("div", { class:"panel", style:"width:760px;opacity:" + ez(t, 7600, 600) }, [
    h("div", { class:"bar" }, [h("span", { class:"dots", html:"<i></i><i></i><i></i>" }), h("div", { class:"url" }, "Outlook · helen@" + OFFICE.site)]),
    h("div", { class:"body", style:"padding:22px 28px" }, [
      h("div", { class:"lbl" }, "From NRG Agent · Monday, December 7 · 7:30"),
      h("div", { style:"font-size:22px;font-weight:800;margin:8px 0 12px;letter-spacing:-.02em" }, "Monday office report · " + OFFICE.name),
      h("div", { style:"display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px" }, [tile("New leads", 26, "last wk"), tile("Contacted < 1 h", "21", "of 26"), tile("Closings · 30 d", 5, "$3.9M"), tile("Office GCI", "72%", "of $2.1M")]),
      h("table", { style:"width:100%;border-collapse:collapse;font-size:12.5px" }, [h("tr", {}, ["Team", "Leads", "< 1 h", "Speed", "Not handed", "Offers", "Firm", "GCI pace"].map(function(x) { return h("th", { style:"text-align:left;font-family:var(--mono);font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);padding:6px 4px;border-bottom:1px solid var(--line)" }, x); }))].concat(rowsT.map(function(r) { return h("tr", {}, r.map(function(c, j) { return h("td", { style:"padding:6px 4px;border-bottom:1px solid var(--line)" + (j ? ";font-family:var(--mono)" : ";font-weight:700") }, c); })); }))),
      h("div", { style:"font-size:13.5px;line-height:1.6;margin-top:12px", html:"<b>Watch:</b> Team Westboro's speed to lead slipped to 22 minutes (two leads moved on after 15 min). Two deals in the review queue are missing records. Trust reconciliation due Friday." }),
      h("div", { style:"margin-top:12px;display:flex;gap:8px" }, [h("span", { class:"chip team" }, "Export CSV"), h("span", { class:"chip" }, "Open Office Today")])
    ])
  ]);
  panel.style.transform = "translateY(" + (20 * (1 - ez(t, 7600, 600))) + "px)";
  A.appendChild(h("div", { class:"row" }, [panel, ph]));
});

/* 9 · office facts + brand */
var FACT_Q = "Where does the deposit go, and by when?";
scene("facts", 20000, [
  { at:0, n:9, text:"<b>Office facts and the brand kit</b> reach every team and every agent: the brokerage, the trust account instructions, the lawyer, the clause bank, the signature. A team adds its own on top." },
  { at:12000, n:9, text:"Ask in chat and the answer comes from the office's own facts, not from the internet." }
], function(t, A) {
  var facts = [["Brokerage", OFFICE.legal + " · 1200 Richmond Rd, Ottawa"], ["Deposit", "Within 24 hours of acceptance, to " + OFFICE.legal + " in trust; receipt to the deal record"], ["Lawyer", "Hartley Law · Nadia Hartley · 613 555 0170"], ["Financing condition", "5 business days, buyer's sole discretion, Schedule A clause 1"], ["Inspection condition", "5 business days, buyer's sole discretion"], ["Sign-off", "“Best,” first name, " + OFFICE.name], ["Team Kanata adds", "Lender: Kavita Rao · Meridian Mortgages · 613 555 0161"]];
  var panel = h("div", { class:"panel" }, [
    h("div", { class:"bar" }, [h("span", { class:"dots", html:"<i></i><i></i><i></i>" }), h("div", { class:"url" }, "app.nrgtech.ca · Office · facts and brand")]),
    h("div", { class:"body", style:"padding:22px 28px" }, [
      h("div", { class:"lbl" }, "Office facts · in every agent's assistant, every team"),
      h("div", { class:"card", style:"margin-top:10px;padding:4px 14px" }, facts.map(function(f, i) { return h("div", { class:"rule" + (f[0] === "Deposit" && t >= 12300 ? " sel" : ""), style:"font-size:13.5px;opacity:" + ez(t, 300 + i * 180, 300) }, [h("span", { style:"width:150px;color:var(--muted);font-weight:600;flex:none" }, f[0]), h("span", { style:"flex:1" }, f[1])]); })),
      h("div", { class:"lbl", style:"margin-top:18px" }, "Brand kit · " + OFFICE.name + " · every team, every signature"),
      h("div", { style:"display:flex;gap:14px;align-items:center;margin-top:10px;opacity:" + ez(t, 1800, 500) }, [monogram(56), h("div", { style:"display:flex;gap:6px" }, ["#2d4f7c", "#e7dcc5", "#13131a", "#f6f7f9"].map(function(c) { return h("span", { style:"width:34px;height:34px;border-radius:10px;background:" + c + ";border:1px solid var(--line)" }); })), h("div", { style:"font-size:13px;color:var(--muted);line-height:1.45;margin-left:6px" }, [h("b", { style:"color:var(--ink)" }, "Voice: clear, plain, no jargon."), h("br"), "Inter · navy · sand · signature, profile, cover and app icon from the logo"])])
    ])
  ]);
  var chat = [];
  if (t >= 10900) chat.push(h("div", { class:"bub me" }, FACT_Q));
  if (t >= 10300) chat.push(fade(h("div", { class:"bub ai" }, [h("div", { html:"The deposit goes to <b>" + OFFICE.legal + ", in trust, within 24 hours of acceptance</b>. Add the receipt to the deal record; that clears the review queue item for 42 Maple Crescent." }), h("div", { style:"margin-top:8px" }, [h("span", { class:"chip team" }, "From office facts · " + OFFICE.name)])]), t, 12300, 400));
  if (t >= 15400) chat.push(h("div", { class:"bub me" }, "Add the receipt from today's email to the Nguyen deal"));
  if (t >= 14700) chat.push(fade(h("div", { class:"bub ai" }, "Attached the deposit receipt (Hartley Law, 9:50) to 42 Maple Crescent. Deposit recorded; 1 record still missing: Lawyer."), t, 16700, 400));
  var composerTxt = t < 10900 ? typed(FACT_Q, t, 7400, 28) : (t >= 13700 && t < 15400 ? typed("Add the receipt from today's email to the Nguyen deal", t, 13700, 36) : "");
  var inner = h("div", { style:"display:flex;flex-direction:column;height:100%" }, [h("div", { class:"chat" }, chat), h("div", { class:"composer" }, [composerTxt ? h("span", { html:composerTxt + caret(t) }) : h("span", { class:"ph" }, "Ask NRG Agent…"), h("span", { class:"go" }, "↑")])]);
  var ph = phone({ who:P.priya, time:"9:52", tab:"Chat" }, [inner]);
  A.appendChild(h("div", { class:"row" }, [panel, ph]));
});

/* 10 · closing */
scene("close", 22000, [{ at:0, n:"", text:"Brokerage plan <b>$648 a month</b> for 15 agents, $19.99 per extra seat up to 50 · 14-day free trial, no card · <b>nrgtech.ca/nrg-agent</b>" }], function(t, A) {
  var items = ["Website and portal leads in, replies drafted", "Office routing by team, then the team's rules", "One tap to send: Outlook, text, signature", "Team leads see their team; the broker sees the office", "Compliance review queue from the deal record", "Audit log: every send, hand-over, deal, export", "CMA from one office feed, in the office brand", "Office facts and brand on every team", "Monday team briefs and the office report"];
  var el = h("div", { class:"title", style:"gap:14px" }, [
    h("div", { html:MARK, style:"width:96px;height:96px" }),
    h("h1", { html:"NRG Agent <span>· Brokerage</span>", style:"font-size:64px" }),
    h("p", { style:"font-size:26px" }, "Nothing leaves without a tap. Every agent equipped, every team lead informed, the broker in control."),
    h("div", { class:"checks" }, items.map(function(x, i) { return fade(h("div", {}, [h("i", {}, "✓"), x]), t, 1200 + i * 220, 400); })),
    fade(h("div", { class:"mono", style:"margin-top:26px;font-size:20px" }, "START YOUR 14-DAY FREE TRIAL · NRGTECH.CA/NRG-AGENT"), t, 4200, 600),
    fade(h("p", { style:"font-size:16px;color:#6b6e7a" }, "All names, addresses, prices and numbers in this video are sample data. Made by NRGTech, Ottawa."), t, 5000, 600)
  ]);
  Array.prototype.forEach.call(el.children, function(c, i) { if (i < 3) fade(c, t, 100 + i * 300, 600); });
  A.appendChild(el);
}, true);
