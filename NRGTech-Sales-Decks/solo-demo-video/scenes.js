/* NRG Agent · Pro (solo agent) demo: scenes. Assembled into index.html by demo-video-kit/assemble.py.
   All people, addresses, prices and numbers are invented sample data. */
var ME = { n:"Nadia Khoury", i:"NK", c:"#8a4b2f", role:"REALTOR®" };
var BIZ = { name:"Nadia Khoury Real Estate", site:"nadiakhoury.ca", brokerage:"Capital Crest Realty, Brokerage", phone:"613 555 0150", sms:"+1 613 555 0199" };
var P = { me:ME };
var TEAM = { name:BIZ.name, site:BIZ.site };
window.TODAY_LINK = "";
window.TODAY_DATE = "Tuesday, December 9";
var SIG = ME.n + " · REALTOR® · " + BIZ.brokerage + " · " + BIZ.phone;
function monogram(size) { return h("span", { class:"monogram", style:"background:var(--team);color:#fff" + (size ? ";width:" + size + "px;height:" + size + "px;font-size:" + Math.round(size * 0.54) + "px;border-radius:14px" : "") }, "N"); }

/* 0 · title */
scene("title", 12000, [{ at:0, n:"", text:"A day with a solo agent on NRG Agent Pro. <b>Every name, address and number here is sample data.</b>" }], function(t, A) {
  var el = h("div", { class:"title" }, [
    h("div", { html:MARK, style:"width:120px;height:120px" }),
    h("div", { class:"mono" }, "NRGTECH · APP.NRGTECH.CA"),
    h("h1", { html:"NRG Agent <span>· Pro</span>" }),
    h("p", {}, "Your own AI assistant: leads in, replies drafted, one tap to send, and your live MLS® feed in your pocket."),
    h("p", { style:"font-size:20px;color:#8fd3df;font-family:var(--mono);letter-spacing:.06em" }, "ONE DAY WITH " + ME.n.toUpperCase() + ", REALTOR® · OTTAWA")
  ]);
  Array.prototype.forEach.call(el.children, function(c, i) { fade(c, t, 200 + i * 350, 700); });
  A.appendChild(el);
}, true);

/* 1 · website lead */
var SARAH_MSG = "Hi, we're looking for a 3-bedroom in Kanata or Stittsville under $750k, ideally with a yard. Could we see a few this weekend?";
scene("lead", 20000, [
  { at:0, n:1, text:"A buyer fills in the contact form on Nadia's website." },
  { at:7800, n:1, text:"NRG Agent gets the lead the same second: <b>a client record, a to-do and a first reply, already drafted</b>, land on her phone." }
], function(t, A) {
  var submitted = t >= 7000;
  var brandRow = h("div", { style:"display:flex;align-items:center;gap:14px" }, [monogram(), h("div", {}, [h("div", { style:"font-weight:800;font-size:20px" }, BIZ.name), h("div", { class:"lbl" }, "Ottawa · Kanata · Barrhaven · Orléans")])]);
  var form = h("div", { class:"panel" }, [
    h("div", { class:"bar" }, [h("span", { class:"dots", html:"<i></i><i></i><i></i>" }), h("div", { class:"url" }, BIZ.site + "/contact")]),
    h("div", { class:"body" }, submitted ? [
      brandRow,
      fade(h("div", { style:"margin-top:40px;text-align:center;padding:40px 20px" }, [h("div", { style:"font-size:48px" }, "✓"), h("div", { style:"font-size:26px;font-weight:800;margin-top:10px" }, "Thanks, Sarah."), h("div", { style:"font-size:16px;color:var(--muted);margin-top:8px" }, "Nadia will be in touch today.")]), t, 7000, 500)
    ] : [
      brandRow,
      h("div", { style:"font-size:24px;font-weight:800;margin-top:22px;letter-spacing:-.02em" }, "Tell me what you're looking for"),
      h("div", { class:"field" }, [h("label", {}, "Name"), h("div", { class:"in", html:typed("Sarah Mitchell", t, 400, 20) + (t < 1300 ? caret(t) : "") })]),
      h("div", { class:"field" }, [h("label", {}, "Email"), h("div", { class:"in", html:typed("sarah.m@example.com", t, 1400, 24) })]),
      h("div", { class:"field" }, [h("label", {}, "Phone"), h("div", { class:"in", html:typed("613 555 0142", t, 2300, 22) })]),
      h("div", { class:"field" }, [h("label", {}, "Message"), h("div", { class:"in ta", html:typed(SARAH_MSG, t, 2900, 40) + (t > 2900 && t < 6300 ? caret(t) : "") })]),
      h("div", { class:"cb" }, [h("i", { class:t >= 6000 ? "on" : "" }, t >= 6000 ? "✓" : ""), "You may contact me by email and text"]),
      h("span", { class:"wbtn" + (pressing(t, 6700) ? " press" : ""), style:"position:relative" }, ["Send", tapAt(t, 6700, 40, 24)])
    ])
  ]);
  var arrow = h("div", { class:"arrow", style:"opacity:" + ez(t, 7200, 500) }, [h("span", { class:"lb" }, "lead key · instant")]);
  var needs = [];
  if (t >= 8200) needs.push(fade(need("lead", "★", "Sarah Mitchell · website lead", "3-bed, Kanata/Stittsville, under $750k · reply drafted", "8:02"), t, 8200, 400));
  if (t >= 8200) needs.push(fade(need("todo", "☐", "Reply to Sarah Mitchell", "To-do · today", "today"), t, 8600, 400));
  var ph = phone({ who:ME, time:"8:02", badge:t >= 8200 ? 1 : null }, todayView({ who:ME, leads:t >= 8200 ? 1 : 0, notc:t >= 8200 ? 1 : 0, drafts:t >= 8200 ? 1 : 0, appts:3, needs:needs }), [
    pushCard(t, 7600, "New website lead · Sarah Mitchell", "Kanata / Stittsville buyer, under $750k. Client saved, to-do added, first reply drafted for your tap.", { hold:7000 })
  ]);
  A.appendChild(h("div", { class:"row" }, [form, arrow, ph]));
});

/* 2 · approve and send */
var DRAFT_SARAH = "Hi Sarah,\n\nThanks for reaching out. A 3-bedroom with a yard in Kanata or Stittsville under $750k is very doable right now, and this weekend works on my side.\n\nWould Saturday morning or Sunday afternoon suit you for a first look at a few homes? If you can share your must-haves and how soon you'd like to move, I'll line up the right ones.";
var DRAFT_ADD = " Happy to send a shortlist tonight as well.";
scene("approve", 24000, [
  { at:0, n:2, text:"Nadia opens the <b>Needs you</b> row on her phone. The lead's details, the consent record and the drafted reply are already there." },
  { at:8200, n:2, text:"She changes one line..." },
  { at:12500, n:2, text:"...and taps <b>Send</b>. The email goes out from her own Outlook address, with her signature. <b>Nothing leaves without a tap.</b>" },
  { at:19600, n:2, text:"A minute later it is in Sarah's inbox, signature and all." }
], function(t, A) {
  var open = t >= 1800, editing = t >= 7000, sent = t >= 13000;
  var addTxt = editing ? typed(DRAFT_ADD, t, 7800, 26) : "";
  var bodyHtml = DRAFT_SARAH.replace(/\n/g, "<br>") + (addTxt ? '<span class="add">' + addTxt + '</span>' : "") + (editing && !typedDone(DRAFT_ADD, t, 7800, 26) ? caret(t) : "") + "<br><br>Best,<br>Nadia";
  var overlays = [];
  if (open && !sent) {
    overlays.push(scrim(t, 1800));
    overlays.push(sheet(t, 1800, [
      h("h4", {}, "Sarah Mitchell"),
      h("div", { class:"sub" }, "Website lead · 8:02 · Kanata / Stittsville · 3 bed · under $750k"),
      h("div", { style:"display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap" }, [h("span", { class:"chip grn" }, "Consent · email + text"), h("span", { class:"chip" }, "Client saved"), h("span", { class:"chip amb" }, "To-do: reply today")]),
      h("div", { class:"draft" }, [h("div", { class:"to" }, "To sarah.m@example.com · from nadia@" + BIZ.site + " (Outlook)"), h("div", { class:"subj" }, "Your Kanata / Stittsville search"), h("div", { html:bodyHtml }), h("div", { class:"sig" }, SIG)]),
      h("div", { class:"btnrow", style:"margin-top:12px;position:relative" }, [btn("Send", "pri", pressing(t, 12600)), btn("Edit", "", pressing(t, 7000)), btn("Handled", "ghost"), btn("Snooze", "ghost"), btn("Dismiss", "ghost"), tapAt(t, 7000, 108, 20), tapAt(t, 12600, 36, 20)])
    ]));
  }
  if (sent) overlays.push(toast(t, 13000, "Sent via Outlook · signature added · Sarah marked contacted", 5000));
  var needs = sent ? [fade(need("todo", "☑", "Reply to Sarah Mitchell", "Done just now", "8:04", "done"), t, 13000, 400)] : [need("lead", "★", "Sarah Mitchell · website lead", "3-bed, Kanata/Stittsville, under $750k · reply drafted", "8:02"), need("todo", "☐", "Reply to Sarah Mitchell", "To-do · today", "today")];
  var ph = phone({ who:ME, time:sent ? "8:04" : "8:03", badge:sent ? null : 1 }, todayView({ who:ME, leads:1, notc:sent ? 0 : 1, drafts:sent ? 0 : 1, appts:3, needs:needs }), overlays.concat([tapAt(t, 1500, 190, 330)]));
  var mailPhone = h("div", { class:"panel", style:"width:560px;opacity:" + ez(t, 14500, 600) }, [
    h("div", { class:"bar" }, [h("span", { class:"dots", html:"<i></i><i></i><i></i>" }), h("div", { class:"url" }, "Sarah's inbox · mail")]),
    h("div", { class:"body", style:"padding:22px 26px" }, [
      h("div", { class:"lbl" }, "From " + ME.n + " · 8:04"),
      h("div", { style:"font-size:20px;font-weight:800;margin:8px 0 14px" }, "Your Kanata / Stittsville search"),
      h("div", { style:"font-size:14.5px;line-height:1.5;color:#2a2c33", html:DRAFT_SARAH.replace(/\n/g, "<br>") + DRAFT_ADD + "<br><br>Best,<br>Nadia" }),
      h("div", { style:"margin-top:16px;border-top:1px solid var(--line);padding-top:12px;display:flex;gap:12px;align-items:center" }, [monogram(), h("div", { style:"font-size:12.5px;color:var(--muted);line-height:1.45" }, [h("b", { style:"color:var(--ink)" }, ME.n), h("br"), "REALTOR® · " + BIZ.brokerage, h("br"), BIZ.phone + " · " + BIZ.site])])
    ])
  ]);
  mailPhone.style.transform = "translateY(" + (20 * (1 - ez(t, 14500, 600))) + "px)";
  A.appendChild(h("div", { class:"row" }, [mailPhone, ph]));
});

/* 3 · inbox triage: portal lead */
scene("inbox", 21000, [
  { at:0, n:3, text:"A Realtor.ca inquiry lands in Nadia's Outlook. NRG Agent reads the inbox every five minutes, <b>recognises the portal lead</b> and files the rest: a lawyer's email becomes a to-do, newsletters stay quiet." },
  { at:10800, n:3, text:"The reply is drafted and waiting for her tap. Consent is implied by the inquiry, and the record says so." }
], function(t, A) {
  var mails = [
    { f:"Realtor.ca", i:"R", s:"New inquiry – 88 Chapel Hill Dr, Orléans", p:"Hi, is parking included with this unit? Could I see it this week? Omar Haddad, 613 555 0177", when:"9:14", isNew:true, tri:t >= 3000 ? ["Portal lead", "Today"] : null },
    { f:"Hartley Law", i:"HL", s:"Re: 42 Maple Crescent – closing documents", p:"Hi Nadia, we still need the survey for the Nguyen file before Thursday...", when:"8:51", tri:["Client matter", "To-do added"] },
    { f:"OREB", i:"O", s:"Market update: November statistics", p:"Resale volumes for November and the year to date...", when:"8:30", tri:["Newsletter"] },
    { f:"Rogers Business", i:"RB", s:"Your invoice is ready", p:"Account 2231 · amount due December 20", when:"7:58", tri:["Automated"] }
  ];
  var ol = h("div", { class:"panel" }, [
    h("div", { class:"bar" }, [h("span", { class:"dots", html:"<i></i><i></i><i></i>" }), h("div", { class:"url" }, "Outlook · nadia@" + BIZ.site)]),
    h("div", {}, mails.map(function(m) {
      var el = h("div", { class:"mail" + (m.isNew ? " new" : "") }, [h("div", { class:"av" }, m.i), h("div", { class:"mt" }, [h("div", { class:"l1" }, [h("b", {}, m.f), h("span", {}, m.when)]), h("div", { class:"s" }, m.s), h("div", { class:"p" }, m.p), m.tri ? h("div", { class:"tri" }, m.tri.map(function(x, j) { return h("span", { class:"chip " + (x === "Portal lead" ? "" : x === "Today" ? "red" : x === "To-do added" ? "amb" : "grn"), style:"opacity:" + (m.isNew ? ez(t, 3000 + j * 350, 300) : 1) }, (x === "Portal lead" ? "★ " : "") + x); })) : null])]);
      if (m.isNew) fade(el, t, 600, 500);
      return el;
    }))
  ]);
  var arrow = h("div", { class:"arrow", style:"opacity:" + ez(t, 6500, 500) }, [h("span", { class:"lb" }, "triage · every 5 min")]);
  var needs = [];
  if (t >= 7600) needs.push(fade(need("lead", "★", "Omar Haddad · Realtor.ca", "88 Chapel Hill Dr · parking, showing this week · reply drafted", "9:14"), t, 7600, 400));
  needs.push(need("mail", "✉", "Send the Nguyens' survey to Hartley Law", "From the email “Re: 42 Maple Crescent – closing documents”", "Thu"));
  needs.push(need("todo", "☐", "Showing confirmation · 12 Larkin Dr", "To-do · 2:00 pm", "today"));
  var overlays = [pushCard(t, 7200, "New portal lead · Omar Haddad", "Realtor.ca inquiry about 88 Chapel Hill Dr. Client saved, reply drafted for your tap.", { hold:4200 })];
  if (t >= 11200) { overlays.push(scrim(t, 11200)); overlays.push(sheet(t, 11200, [
    h("h4", {}, "Omar Haddad"), h("div", { class:"sub" }, "Realtor.ca lead · 9:14 · 88 Chapel Hill Dr, Orléans"),
    h("div", { style:"display:flex;gap:6px;margin-bottom:10px" }, [h("span", { class:"chip grn" }, "Consent · implied (inquiry)"), h("span", { class:"chip ind" }, "Listing: 2 bed condo · $429,900")]),
    h("div", { class:"draft" }, [h("div", { class:"to" }, "To omar.h@example.com · from nadia@" + BIZ.site), h("div", { class:"subj" }, "88 Chapel Hill Dr – parking and a showing"), h("div", { html:"Hi Omar,<br><br>Thanks for your interest in 88 Chapel Hill Dr. Yes, one underground parking space is included, and the unit is still available. I can show it Thursday late afternoon or Saturday morning; which works better for you?<br><br>Best,<br>Nadia" }), h("div", { class:"sig" }, SIG)]),
    h("div", { class:"btnrow", style:"margin-top:12px" }, [btn("Send", "pri"), btn("Edit"), btn("Handled", "ghost"), btn("Snooze", "ghost")])
  ])); }
  overlays.push(tapAt(t, 10900, 190, 330));
  var ph = phone({ who:ME, time:"9:15", badge:t >= 7600 ? 2 : 1 }, todayView({ who:ME, leads:t >= 7600 ? 2 : 1, notc:t >= 7600 ? 1 : 0, drafts:t >= 7600 ? 1 : 0, appts:3, needs:needs }), overlays);
  A.appendChild(h("div", { class:"row" }, [ol, arrow, ph]));
});

/* 4 · live comps in chat (Pro) */
var COMPS_Q = "What sold on Maple Crescent in Barrhaven in the last 90 days?";
var SOLDS = [["38 Maple Cres", "3 bd · 2.5 ba · detached", "$829,000", "Nov 21", "18 days"], ["12 Larkin Dr", "3 bd · 3 ba · detached", "$845,000", "Nov 6", "12 days"], ["71 Beatrice Dr", "3 bd · 2.5 ba · detached", "$799,900", "Oct 28", "31 days"], ["9 Fable St", "3 bd · 2.5 ba · detached", "$815,000", "Sep 30", "26 days"]];
scene("comps", 19000, [
  { at:0, n:4, text:"Between showings, Nadia asks the chat a market question. The answer comes from <b>her own live MLS® feed</b>, sold prices included." },
  { at:9600, n:4, text:"Four sales and the actives, in seconds. No portal, no spreadsheet, no one to call." }
], function(t, A) {
  var chat = [];
  if (t >= 3200) chat.push(h("div", { class:"bub me" }, COMPS_Q));
  var steps = [["Searching the MLS® feed · Barrhaven · sold · 90 days", 3800], ["4 sold · 4 active · median sold $822,000", 5600]];
  if (t >= 3800 && t < 7600) chat.push(h("div", { class:"bub ai", style:"min-width:82%" }, [h("div", { class:"steps" }, steps.map(function(s) { var done = t >= s[1] + 1500, run = t >= s[1] && !done; if (t < s[1]) return null; return fade(h("div", { class:"step" + (done ? " done" : run ? " run" : "") }, [h("span", { class:"dot" }, done ? "✓" : ""), s[0]]), t, s[1], 300); }))]));
  if (t >= 7600) chat.push(fade(h("div", { class:"bub ai", style:"min-width:92%" }, [
    h("div", { style:"font-weight:700;margin-bottom:6px" }, "Four sales on and around Maple Crescent, last 90 days:"),
    h("div", {}, SOLDS.map(function(s, i) { return h("div", { style:"display:flex;justify-content:space-between;gap:8px;padding:5px 0;border-top:" + (i ? "1px solid var(--line)" : "0") + ";font-size:12.5px" }, [h("span", {}, [h("b", {}, s[0]), h("span", { style:"color:var(--muted)" }, " · " + s[3])]), h("span", { style:"font-family:var(--mono)" }, s[2])]); })),
    h("div", { style:"font-size:12.5px;margin-top:8px;color:var(--muted)" }, "Median $822,000, 22 days on market, 2 of 4 over asking. 4 active now from $799,900 to $869,000. Want a CMA for 42 Maple?"),
    h("div", { style:"margin-top:8px" }, [h("span", { class:"chip" }, "Live MLS® feed · sold data")])
  ]), t, 7600, 400));
  var composerTxt = t < 3200 ? typed(COMPS_Q, t, 300, 30) : "";
  var inner = h("div", { style:"display:flex;flex-direction:column;height:100%" }, [h("div", { class:"chat" }, chat), h("div", { class:"composer" }, [composerTxt ? h("span", { html:composerTxt + caret(t) }) : h("span", { class:"ph" }, "Ask NRG Agent…"), h("span", { class:"go" }, "↑")])]);
  var ph = phone({ who:ME, time:"11:48", tab:"Chat" }, [inner]);
  var feed = h("div", { class:"panel", style:"opacity:" + ez(t, 4200, 600) }, [
    h("div", { class:"bar" }, [h("span", { class:"dots", html:"<i></i><i></i><i></i>" }), h("div", { class:"url" }, "Nadia's MLS® feed · sold · Barrhaven · 90 days")]),
    h("div", { class:"body", style:"padding:18px 24px" }, [
      h("div", { class:"lbl" }, "Sold comparables · 3–4 bed detached"),
      h("div", { style:"display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px" }, SOLDS.map(function(s, i) { return fade(h("div", { class:"card", style:"padding:0;overflow:hidden" }, [h("div", { style:"height:92px;background:linear-gradient(135deg," + ["#c9d6cf", "#d8cfc4", "#cfd5e2", "#d9d2c6"][i] + ",#eef0f3)" }), h("div", { style:"padding:10px 12px" }, [h("b", { style:"display:block;font-size:14px" }, s[0]), h("span", { style:"font-size:12px;color:var(--muted)" }, s[1]), h("div", { style:"display:flex;justify-content:space-between;margin-top:6px;font-size:12.5px" }, [h("span", { style:"font-family:var(--mono);font-weight:600" }, s[2]), h("span", { style:"color:var(--muted)" }, "sold " + s[3] + " · " + s[4])])])]), t, 5000 + i * 300, 400); })),
      h("div", { style:"margin-top:12px;display:flex;gap:8px" }, [h("span", { class:"chip" }, "Sold data · VOW"), h("span", { class:"chip ind" }, "Updated 11:45")])
    ])
  ]);
  A.appendChild(h("div", { class:"row" }, [feed, ph]));
});

/* 5 · CMA */
var CMA_ASK = "Make a CMA for 42 Maple Crescent, Barrhaven, for Linh and Tuan Nguyen";
var CMA_MAIL = "Email it to them with a short note";
var COMPS = [["38 Maple Cres", "3 bd · 2.5 ba", "$829,000", "Nov 21", "18"], ["12 Larkin Dr", "3 bd · 3 ba", "$845,000", "Nov 6", "12"], ["71 Beatrice Dr", "3 bd · 2.5 ba", "$799,900", "Oct 28", "31"], ["105 Stoneway Dr", "4 bd · 3 ba", "$862,500", "Oct 14", "22"], ["9 Fable St", "3 bd · 2.5 ba", "$815,000", "Sep 30", "26"]];
scene("cma", 32000, [
  { at:0, n:5, text:"Nadia asks for a <b>CMA in plain English</b>. No forms, no exports." },
  { at:5300, n:5, text:"NRG Agent pulls the <b>sold comparables from her MLS® feed</b>, prices the home and builds the report in her brand." },
  { at:16500, n:5, text:"The nine-page PDF is ready in the app and in Documents. She asks for the covering email..." },
  { at:24500, n:5, text:"...reads the draft and taps <b>Send</b>. The CMA goes to the Nguyens as an attachment." }
], function(t, A) {
  var chat = [];
  if (t < 3400) chat.push(h("div", { class:"bub ai" }, "Want a CMA for 42 Maple? Say the word and I'll build it from these comps."));
  if (t >= 3400) chat.push(h("div", { class:"bub me" }, CMA_ASK));
  var steps = [["Found 42 Maple Crescent, Barrhaven · 3 bed · 2.5 bath · detached", 4200], ["Sold comparables · Barrhaven · 6 months · 3–4 bed detached", 6200], ["7 sold · 4 active · median sold $824,500 · 21 days on market", 8800], ["Building the report in your brand", 11000]];
  if (t >= 3800) chat.push(h("div", { class:"bub ai", style:"min-width:82%" }, [h("div", { class:"steps" }, steps.map(function(s) { var done = t >= s[1] + 1800, run = t >= s[1] && !done; if (t < s[1]) return null; return fade(h("div", { class:"step" + (done ? " done" : run ? " run" : "") }, [h("span", { class:"dot" }, done ? "✓" : ""), s[0]]), t, s[1], 300); }))]));
  if (t >= 13500) chat.push(fade(h("div", { class:"bub ai", style:"min-width:88%" }, [
    h("div", { class:"doccard" }, [h("div", { class:"pdf" }), h("div", {}, [h("b", {}, "CMA · 42 Maple Crescent"), h("span", {}, "9 pages · PDF · 7 sold, 4 active comps"), h("span", { style:"color:var(--ink);font-weight:700;margin-top:3px" }, "Suggested range $812,000 – $838,000")])]),
    h("div", { style:"font-size:13px;margin-top:8px;color:var(--muted)" }, "Saved to Documents. Want it as Word or PowerPoint, or emailed to Linh and Tuan?")
  ]), t, 13500, 400));
  if (t >= 19600) chat.push(h("div", { class:"bub me" }, CMA_MAIL));
  if (t >= 20600) chat.push(fade(h("div", { class:"bub ai", style:"min-width:90%" }, [
    h("div", { class:"draft" }, [h("div", { class:"to" }, "To Linh & Tuan Nguyen · from nadia@" + BIZ.site), h("div", { class:"subj" }, "Your market analysis · 42 Maple Crescent"), h("div", { html:"Hi Linh and Tuan,<br><br>As promised, here is the market analysis for your home. Based on seven recent sales nearby, I'd suggest a list price between $812,000 and $838,000. Let's go over it at the photo shoot on Tuesday.<br><br>Talk soon,<br>Nadia" }), h("div", { style:"margin-top:8px" }, [h("span", { class:"chip ind" }, "📎 CMA-42-Maple-Crescent.pdf · 1.8 MB")])]),
    h("div", { class:"btnrow", style:"margin-top:10px;position:relative" }, [btn("Send", "pri sm", pressing(t, 25500)), btn("Edit", "sm"), btn("Dismiss", "sm ghost"), tapAt(t, 25500, 36, 16)])
  ]), t, 20600, 400));
  var composerTxt = t < 3400 ? typed(CMA_ASK, t, 300, 30) : (t >= 16800 && t < 19600 ? typed(CMA_MAIL, t, 16800, 26) : "");
  var inner = h("div", { style:"display:flex;flex-direction:column;height:100%" }, [h("div", { class:"chat" }, chat), h("div", { class:"composer" }, [composerTxt ? h("span", { html:composerTxt + caret(t) }) : h("span", { class:"ph" }, "Ask NRG Agent…"), h("span", { class:"go" }, "↑")])]);
  var overlays = [];
  if (t >= 26000) overlays.push(toast(t, 26000, "Sent to Linh & Tuan Nguyen · 1 attachment · via Outlook", 4000));
  var ph = phone({ who:ME, time:"11:52", tab:"Chat" }, [inner], overlays);
  var cma = h("div", { class:"cma", style:"opacity:" + ez(t, 12000, 700) }, [
    h("div", { class:"pg cover" }, [h("span", { class:"monogram" }, "N"), h("div", { class:"eb", style:"margin-top:18px" }, "Comparative market analysis"), h("h3", {}, "42 Maple Crescent, Barrhaven"), h("p", {}, "Prepared for Linh & Tuan Nguyen"), h("p", { style:"margin-top:6px" }, "December 9, 2026"), h("div", { class:"foot" }, [ME.n + " · REALTOR®", h("br"), BIZ.brokerage, h("br"), "Data: Nadia's MLS® feed · sold and active listings, last 6 months"])]),
    h("div", { class:"pg" }, [h("div", { class:"lbl" }, "Sold comparables · 6 months"), h("table", {}, [h("tr", {}, ["Address", "Beds/baths", "Sold", "Date", "DOM"].map(function(x) { return h("th", {}, x); }))].concat(COMPS.map(function(c) { return h("tr", {}, [h("td", {}, c[0]), h("td", {}, c[1]), h("td", { class:"r" }, c[2]), h("td", {}, c[3]), h("td", { class:"r" }, c[4])]); }))), h("div", { class:"rng" }, [h("span", {}, "Suggested list range"), h("b", {}, "$812,000 – $838,000"), h("span", {}, "Median sold $824,500 · 21 days on market · 2 of 5 comps sold over asking")])])
  ]);
  cma.style.transform = "translateY(" + (20 * (1 - ez(t, 12000, 700))) + "px)";
  A.appendChild(h("div", { class:"row" }, [cma, ph]));
});

/* 6 · to-dos + text */
var SMS = "Hi Emma, it's Nadia. On the inspection condition for 1204-210 Lees: the inspector can do Thursday 10 am or Friday 2 pm. Which works for you?";
scene("todos", 26000, [
  { at:0, n:6, text:"The <b>to-do list fills itself</b>: from leads, from chat, and from the inbox. The lawyer's email is already a to-do with the email attached." },
  { at:7200, n:6, text:"Nadia opens one. Done, snooze, edit, delete, or <b>let NRG Agent act on it</b>." },
  { at:13900, n:6, text:"She asks for a text. It is drafted with the consent check already done..." },
  { at:18500, n:6, text:"...one tap, sent from her texting number. The to-do is checked off." }
], function(t, A) {
  var open = t >= 7200, drafting = t >= 13700, sent = t >= 19000;
  var todos = [
    sent ? fade(need("todo", "☑", "Call Emma Walsh about the inspection condition", "Texted · done just now", "5:00 pm", "done"), t, 19000, 300) : need("todo", "☐", "Call Emma Walsh about the inspection condition", "Emma Walsh · buyer · 1204-210 Lees Ave", "5:00 pm"),
    need("todo", "☐", "Status certificate for 1204-210 Lees to Emma", "Emma Walsh · from chat", "Fri"),
    need("mail", "✉", "Send the Nguyens' survey to Hartley Law", "From the email “Re: 42 Maple Crescent – closing documents” (Hartley Law, lawyer)", "Thu"),
    need("todo", "☐", "Confirm photographer · 42 Maple Crescent 11:30", "Nguyen listing", "Tue")
  ];
  var overlays = [];
  if (open) {
    overlays.push(scrim(t, 7200));
    var kids = [h("h4", {}, "Call Emma Walsh about the inspection condition"), h("div", { class:"sub" }, "Due today 5:00 pm · Emma Walsh · buyer · 1204-210 Lees Ave"),
      h("div", { style:"display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap" }, [h("span", { class:"chip grn" }, "Consent · express (text ok)"), h("span", { class:"chip" }, "Offer conditional · inspection by Fri")])];
    if (!drafting) kids.push(h("div", { class:"btnrow", style:"position:relative" }, [btn("Done", "pri"), btn("Snooze"), btn("Edit"), btn("Delete", "ghost"), tapAt(t, 13200, 260, 60)]));
    if (!drafting) kids.push(h("div", { class:"btnrow", style:"margin-top:8px" }, [btn("Draft a text to Emma", "sm" + (pressing(t, 13200) ? " press" : "")), btn("Draft an email", "sm"), btn("Ask NRG Agent", "sm ghost")]));
    if (drafting) {
      var smsTxt = typed(SMS, t, 14100, 55);
      kids.push(h("div", { class:"draft" }, [h("div", { class:"to" }, "Text to Emma Walsh · 613 555 0188 · from " + BIZ.sms), h("div", { html:smsTxt + (typedDone(SMS, t, 14100, 55) ? "" : caret(t)) })]));
      kids.push(h("div", { class:"btnrow", style:"margin-top:12px;position:relative" }, [btn("Send text", "pri", pressing(t, 18400)), btn("Edit"), btn("Dismiss", "ghost"), tapAt(t, 18400, 50, 20)]));
    }
    overlays.push(sheet(t, 7200, kids));
  }
  if (sent) { overlays = [toast(t, 19000, "Text sent to Emma Walsh · to-do marked done", 4500)]; }
  overlays.push(tapAt(t, 6900, 190, 420));
  var ph = phone({ who:ME, time:"12:40", badge:4 }, todayView({ who:ME, leads:2, notc:0, drafts:1, appts:3, needs:[need("lead", "★", "Grace Lin · website lead", "Condo, Centretown · reply drafted", "8:40")], todos:todos }), overlays);
  var em = h("div", { class:"panel", style:"width:520px;opacity:" + ez(t, 20000, 600) }, [
    h("div", { class:"bar" }, [h("span", { class:"dots", html:"<i></i><i></i><i></i>" }), h("div", { class:"url" }, "Emma's phone · Messages")]),
    h("div", { class:"imsg" }, [h("div", { class:"lbl", style:"text-align:center;margin-bottom:6px" }, BIZ.sms + " · " + ME.n), h("div", { class:"smsbubble", style:"align-self:flex-end;background:#e9e9eb" }, "Thanks Nadia, offer is in! When can the inspector come?"), h("div", { class:"smsbubble" }, SMS)])
  ]);
  em.style.transform = "translateY(" + (20 * (1 - ez(t, 20000, 600))) + "px)";
  A.appendChild(h("div", { class:"row" }, [em, ph]));
});

/* 7 · tomorrow's route + a note with new listings */
var ROUTE_Q = "Plan tomorrow's showings";
var ALERT_Q = "Send Sarah the two new Kanata listings";
scene("route", 24000, [
  { at:0, n:7, text:"“Plan tomorrow's showings.” NRG Agent reads the calendar and <b>orders the stops with drive times</b> and a Maps link." },
  { at:9500, n:7, text:"The morning check of the feed found <b>two new listings for Sarah</b>. One line, and the note to her is drafted with both, ready to send." }
], function(t, A) {
  var chat = [];
  if (t >= 2600) chat.push(h("div", { class:"bub me" }, ROUTE_Q));
  var stops = [["10:00", "12 Larkin Dr, Barrhaven", "start · Hendersons"], ["10:50", "9 Fable St, Barrhaven", "9 min drive"], ["11:40", "71 Beatrice Dr, Barrhaven", "7 min drive"], ["1:15", "1204-210 Lees Ave", "22 min drive · Emma, inspection"]];
  if (t >= 3600) chat.push(fade(h("div", { class:"bub ai", style:"min-width:92%" }, [
    h("div", { style:"font-weight:700;margin-bottom:6px" }, "Wednesday, 4 stops, 38 minutes of driving:"),
    h("div", {}, stops.map(function(s, i) { return h("div", { style:"display:flex;gap:10px;padding:5px 0;border-top:" + (i ? "1px solid var(--line)" : "0") + ";font-size:12.5px" }, [h("span", { style:"font-family:var(--mono);color:var(--teal);width:40px;flex:none" }, s[0]), h("span", {}, [h("b", {}, s[1]), h("span", { style:"display:block;color:var(--muted);font-size:11.5px" }, s[2])])]); })),
    h("div", { style:"margin-top:8px;display:flex;gap:6px" }, [h("span", { class:"chip" }, "Open in Google Maps"), h("span", { class:"chip ind" }, "Add to calendar")])
  ]), t, 3600, 400));
  if (t >= 12400) chat.push(h("div", { class:"bub me" }, ALERT_Q));
  if (t >= 13400) chat.push(fade(h("div", { class:"bub ai", style:"min-width:92%" }, [
    h("div", { class:"draft" }, [h("div", { class:"to" }, "To Sarah Mitchell · from nadia@" + BIZ.site), h("div", { class:"subj" }, "Two new listings in Kanata for you"), h("div", { html:"Hi Sarah,<br><br>Two homes came on this morning that fit what you told me:<br>• 14 Castlefrank Rd, 3 bed, 2.5 bath, fenced yard, $729,900<br>• 27 Beaverbrook Cres, 3 bed, 2 bath, big lot, $745,000<br><br>Want to add them to Saturday?<br><br>Best,<br>Nadia" })]),
    h("div", { class:"btnrow", style:"margin-top:10px;position:relative" }, [btn("Send", "pri sm", pressing(t, 20200)), btn("Edit", "sm"), btn("Dismiss", "sm ghost"), tapAt(t, 20200, 36, 16)])
  ]), t, 13400, 400));
  var composerTxt = t < 2600 ? typed(ROUTE_Q, t, 300, 26) : (t >= 10000 && t < 12400 ? typed(ALERT_Q, t, 10000, 30) : "");
  var inner = h("div", { style:"display:flex;flex-direction:column;height:100%" }, [h("div", { class:"chat" }, chat), h("div", { class:"composer" }, [composerTxt ? h("span", { html:composerTxt + caret(t) }) : h("span", { class:"ph" }, "Ask NRG Agent…"), h("span", { class:"go" }, "↑")])]);
  var overlays = [];
  if (t >= 20700) overlays.push(toast(t, 20700, "Sent to Sarah Mitchell · via Outlook · note on her record", 3000));
  var ph = phone({ who:ME, time:"4:32", tab:"Chat" }, [inner], overlays);
  var alerts = h("div", { class:"panel", style:"width:620px;opacity:" + ez(t, 8800, 600) }, [
    h("div", { class:"bar" }, [h("span", { class:"dots", html:"<i></i><i></i><i></i>" }), h("div", { class:"url" }, "Morning brief · new listings for your buyers")]),
    h("div", { class:"body", style:"padding:20px 24px" }, [
      h("div", { class:"lbl" }, "Listing alerts · from Nadia's MLS® feed · 7:30"),
      h("div", { style:"font-size:18px;font-weight:800;margin:8px 0 12px" }, "2 new listings match Sarah Mitchell"),
      h("div", { style:"display:grid;grid-template-columns:1fr 1fr;gap:12px" }, [["14 Castlefrank Rd, Kanata", "3 bd · 2.5 ba · fenced yard", "$729,900", "#c9d6cf"], ["27 Beaverbrook Cres, Kanata", "3 bd · 2 ba · 60 ft lot", "$745,000", "#d8cfc4"]].map(function(l) { return h("div", { class:"card", style:"padding:0;overflow:hidden" }, [h("div", { style:"height:96px;background:linear-gradient(135deg," + l[3] + ",#eef0f3)" }), h("div", { style:"padding:10px 12px" }, [h("b", { style:"display:block;font-size:14px" }, l[0]), h("span", { style:"font-size:12px;color:var(--muted)" }, l[1]), h("div", { style:"font-family:var(--mono);font-weight:600;margin-top:6px;font-size:13px" }, l[2])])]); })),
      h("div", { style:"font-size:13px;color:var(--muted);margin-top:12px;line-height:1.5" }, "Sarah Mitchell · 3 bed · Kanata / Stittsville · under $750k · consent: email + text. Also: 1 new listing for Grace Lin (Centretown condo).")
    ])
  ]);
  alerts.style.transform = "translateY(" + (20 * (1 - ez(t, 8800, 600))) + "px)";
  A.appendChild(h("div", { class:"row" }, [alerts, ph]));
});

/* 8 · my facts, brand, memory */
var REM_Q = "Remember: the Hendersons want a south-facing yard and nothing on a busy road";
var FACT_Q = "What's my standard financing condition?";
scene("facts", 23000, [
  { at:0, n:8, text:"<b>Her facts and her brand kit</b> live inside the assistant: brokerage, lawyer, lender, standard clauses, sign-off and voice. Every draft uses them." },
  { at:10500, n:8, text:"Tell it something once and <b>it remembers</b>..." },
  { at:16000, n:8, text:"...ask, and the answer comes from her own facts, not from the internet." }
], function(t, A) {
  var facts = [["Brokerage", BIZ.brokerage + " · 1200 Richmond Rd, Ottawa"], ["Lawyer", "Hartley Law · Nadia Hartley · 613 555 0170"], ["Lender", "Kavita Rao · Meridian Mortgages · 613 555 0161"], ["Financing condition", "5 business days, buyer's sole discretion, Schedule A clause 1"], ["Inspection condition", "5 business days, buyer's sole discretion"], ["Deposit", "Within 24 hours of acceptance, to the listing brokerage in trust"], ["Sign-off", "“Best,” first name"]];
  var panel = h("div", { class:"panel" }, [
    h("div", { class:"bar" }, [h("span", { class:"dots", html:"<i></i><i></i><i></i>" }), h("div", { class:"url" }, "app.nrgtech.ca · More · my facts and brand")]),
    h("div", { class:"body", style:"padding:22px 28px" }, [
      h("div", { class:"lbl" }, "My facts · in every draft"),
      h("div", { class:"card", style:"margin-top:10px;padding:4px 14px" }, facts.map(function(f, i) { return h("div", { class:"rule" + (f[0] === "Financing condition" && t >= 17500 ? " sel" : ""), style:"font-size:13.5px;opacity:" + ez(t, 300 + i * 180, 300) }, [h("span", { style:"width:150px;color:var(--muted);font-weight:600;flex:none" }, f[0]), h("span", { style:"flex:1" }, f[1])]); })),
      h("div", { class:"lbl", style:"margin-top:18px" }, "Brand kit · " + BIZ.name),
      h("div", { style:"display:flex;gap:14px;align-items:center;margin-top:10px;opacity:" + ez(t, 1800, 500) }, [monogram(56), h("div", { style:"display:flex;gap:6px" }, ["#8a4b2f", "#e7dcc5", "#13131a", "#f6f7f9"].map(function(c) { return h("span", { style:"width:34px;height:34px;border-radius:10px;background:" + c + ";border:1px solid var(--line)" }); })), h("div", { style:"font-size:13px;color:var(--muted);line-height:1.45;margin-left:6px" }, [h("b", { style:"color:var(--ink)" }, "Voice: warm, plain, no jargon."), h("br"), "Inter · terracotta · sand · signature, profile, cover and app icon from the logo"])])
    ])
  ]);
  var chat = [];
  if (t >= 9900) chat.push(h("div", { class:"bub me" }, REM_Q));
  if (t >= 10800) chat.push(fade(h("div", { class:"bub ai" }, [h("div", { html:"Noted on <b>the Hendersons'</b> record: south-facing yard, no busy road. I'll use it when I match listings for them." }), h("div", { style:"margin-top:8px" }, [h("span", { class:"chip amb" }, "Remembered · Henderson, Mark & Julie")])]), t, 10800, 400));
  if (t >= 16500) chat.push(h("div", { class:"bub me" }, FACT_Q));
  if (t >= 17400) chat.push(fade(h("div", { class:"bub ai" }, [h("div", { html:"Your standard financing condition is <b>5 business days, at the buyer's sole discretion</b>, Schedule A clause 1 in your clause bank. Want me to add it to the Hendersons' offer note?" }), h("div", { style:"margin-top:8px" }, [h("span", { class:"chip" }, "From your facts")])]), t, 17400, 400));
  var composerTxt = t < 9900 ? typed(REM_Q, t, 6700, 34) : (t >= 14100 && t < 16500 ? typed(FACT_Q, t, 14100, 28) : "");
  var inner = h("div", { style:"display:flex;flex-direction:column;height:100%" }, [h("div", { class:"chat" }, chat), h("div", { class:"composer" }, [composerTxt ? h("span", { html:composerTxt + caret(t) }) : h("span", { class:"ph" }, "Ask NRG Agent…"), h("span", { class:"go" }, "↑")])]);
  var ph = phone({ who:ME, time:"5:05", tab:"Chat" }, [inner]);
  A.appendChild(h("div", { class:"row" }, [panel, ph]));
});

/* 9 · morning brief + evening wrap */
scene("briefs", 19000, [
  { at:0, n:9, text:"Every morning at 7:30 the <b>morning brief</b>: appointments, to-dos, new leads, drafts waiting, new listings for her buyers, and the best first action." },
  { at:10000, n:9, text:"At 9 pm the <b>evening wrap</b>: what moved today, what waits tomorrow. Nothing went out without a tap." }
], function(t, A) {
  var brief = h("div", { class:"bub ai", style:"min-width:92%" }, [h("div", { style:"font-weight:700;margin-bottom:6px" }, "Good morning, Nadia."), h("div", { html:"<b>3 appointments:</b> 10:00 Hendersons at 12 Larkin Dr; 11:30 listing photos at 42 Maple Crescent; 3:00 call with Emma Walsh.<br><b>4 to-dos</b> due today, 1 overdue (status certificate).<br><b>1 new lead</b> overnight: Grace Lin, condo in Centretown, reply drafted.<br><b>2 drafts</b> waiting for your tap.<br><b>2 new listings</b> for Sarah Mitchell.<br><b>Birthday Thursday:</b> Tuan Nguyen.<br><br><b>Best first action:</b> send the Nguyens their CMA before the photo shoot." })]);
  var inner = h("div", { style:"display:flex;flex-direction:column;height:100%" }, [h("div", { class:"chat" }, [h("div", { class:"lbl", style:"text-align:center;margin:6px 0" }, "7:30 am · morning brief"), fade(brief, t, 1200, 500)]), h("div", { class:"composer" }, [h("span", { class:"ph" }, "Ask NRG Agent…"), h("span", { class:"go" }, "↑")])]);
  var ph = phone({ who:ME, time:"7:30", tab:"Chat" }, [inner], [pushCard(t, 300, "Your morning brief", "3 appointments, 4 to-dos, 1 new lead, 2 drafts waiting, 2 new listings for Sarah. Best first action: send the Nguyens their CMA.", { hold:5500 })]);
  var wrap = h("div", { class:"panel", style:"width:640px;opacity:" + ez(t, 8600, 600) }, [
    h("div", { class:"bar" }, [h("span", { class:"dots", html:"<i></i><i></i><i></i>" }), h("div", { class:"url" }, "9:00 pm · evening wrap")]),
    h("div", { class:"body", style:"padding:22px 28px" }, [
      h("div", { class:"lbl" }, "From NRG Agent · Tuesday, December 9 · 9:00 pm"),
      h("div", { style:"font-size:22px;font-weight:800;margin:8px 0 12px;letter-spacing:-.02em" }, "Today, in one minute"),
      h("div", { style:"display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px" }, [tile("Leads", 2, "replied"), tile("Sent", 5, "with a tap"), tile("To-dos", "4", "done"), tile("CMA", 1, "sent")]),
      h("div", { style:"font-size:14.5px;line-height:1.6", html:"<b>Moved:</b> Sarah and Omar replied to; CMA sent to the Nguyens; Emma texted about the inspector; two Kanata listings sent to Sarah.<br><b>Tomorrow:</b> 4 showings from 10:00 (route ready); status certificate to Emma; Buyer Guide to Sarah tonight 7:00 (to-do).<br><b>Waiting on you:</b> 1 draft (Grace Lin follow-up)." }),
      h("div", { style:"margin-top:14px;display:flex;gap:8px" }, [h("span", { class:"chip" }, "Nothing sent without a tap"), h("span", { class:"chip ind" }, "Open Today")])
    ])
  ]);
  wrap.style.transform = "translateY(" + (20 * (1 - ez(t, 8600, 600))) + "px)";
  A.appendChild(h("div", { class:"row" }, [wrap, ph]));
});

/* 10 · closing */
scene("close", 22000, [{ at:0, n:"", text:"NRG Agent Pro <b>$128.99 a month</b> with your MLS® feed · Assist $49.99 without · 14-day free trial, no card · <b>nrgtech.ca/nrg-agent</b>" }], function(t, A) {
  var items = ["Website and portal leads in, replies drafted", "One tap to send: Outlook, text, signature", "Live MLS® search and sold comparables", "CMA from your feed, branded PDF", "To-dos from email, chat and leads", "Tomorrow's route with drive times", "New listings matched to your buyers", "Your facts, your brand, your notes remembered", "Morning brief and evening wrap"];
  var el = h("div", { class:"title", style:"gap:14px" }, [
    h("div", { html:MARK, style:"width:96px;height:96px" }),
    h("h1", { html:"NRG Agent <span>· Pro</span>", style:"font-size:64px" }),
    h("p", { style:"font-size:26px" }, "Nothing leaves without a tap. Every client, note and deadline in your pocket, with your own MLS® feed behind it."),
    h("div", { class:"checks" }, items.map(function(x, i) { return fade(h("div", {}, [h("i", {}, "✓"), x]), t, 1200 + i * 220, 400); })),
    fade(h("div", { class:"mono", style:"margin-top:26px;font-size:20px" }, "START YOUR 14-DAY FREE TRIAL · NRGTECH.CA/NRG-AGENT"), t, 4200, 600),
    fade(h("p", { style:"font-size:16px;color:#6b6e7a" }, "All names, addresses, prices and numbers in this video are sample data. Made by NRGTech, Ottawa."), t, 5000, 600)
  ]);
  Array.prototype.forEach.call(el.children, function(c, i) { if (i < 3) fade(c, t, 100 + i * 300, 600); });
  A.appendChild(el);
}, true);
