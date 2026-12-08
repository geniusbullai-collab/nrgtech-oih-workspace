(function () {
  'use strict';
  var S = { me: null, month: '2026-12', posts: [], plan: null, sel: null, tab: 'post', view: 'grid', fPlatform: '', fStatus: '', chat: {}, busy: false };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var PF = { instagram: 'IG', facebook: 'FB', tiktok: 'TT', youtube: 'YT', gbp: 'GBP' };
  var PFN = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube', gbp: 'Google Business' };
  var STN = { idea: 'Idea', drafting: 'Drafting', pending_approval: 'Waiting for Narges', changes_requested: 'Changes requested', approved: 'Approved · scheduled', publishing: 'Publishing…', published: 'Published', partly_published: 'Partly published', failed: 'Failed', posted_manually: 'Posted manually', skipped: 'Skipped' };
  var PILLARS = ['Market & rates', 'Buyer education', 'Seller education', 'Ideal Buyer Program', 'Lifestyle Ottawa', 'Relationship', 'Proof'];
  var toastT; function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 3200); }
  function api(path, opts) {
    opts = opts || {}; var init = { method: opts.method || (opts.body ? 'POST' : 'GET'), headers: {} };
    if (opts.body && !(opts.body instanceof FormData)) { init.headers['content-type'] = 'application/json'; init.body = JSON.stringify(opts.body); } else if (opts.body) init.body = opts.body;
    return fetch(path, init).then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error(j.message || j.error || ('HTTP ' + r.status)); e.code = j.error; e.data = j; throw e; } return j; }); });
  }
  function monthLabel(m) { var p = m.split('-'); return new Date(+p[0], +p[1] - 1, 1).toLocaleString('en-CA', { month: 'long', year: 'numeric' }); }
  function shiftMonth(m, d) { var p = m.split('-'); var dt = new Date(+p[0], +p[1] - 1 + d, 1); return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0'); }
  function todayKey() { var p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()); var g = function (k) { return p.find(function (x) { return x.type === k; }).value; }; return g('year') + '-' + g('month') + '-' + g('day'); }
  function when(p) { var d = new Date(p.publishAt || Date.now()); return d.toLocaleString('en-CA', { timeZone: 'America/Toronto', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }

  function load() {
    return api('/api/social/posts?month=' + S.month).then(function (d) { S.posts = d.posts; S.plan = d.adPlan; if (d.seeded) toast('December plan loaded into the calendar'); render(); if (S.sel) { var f = S.posts.find(function (p) { return p.id === S.sel.id; }); if (f) { S.sel = f; renderDrawer(); } } });
  }
  function visible() { return S.posts.filter(function (p) { return (!S.fPlatform || p.platforms.indexOf(S.fPlatform) !== -1) && (!S.fStatus || (S.fStatus === 'needs' ? ['idea', 'drafting', 'changes_requested', 'failed', 'partly_published'].indexOf(p.status) !== -1 : p.status === S.fStatus)); }); }
  function cardHtml(p) {
    return '<div class="card st-' + p.status + '" data-id="' + p.id + '"><div class="t">' + esc(p.title || '(untitled)') + '</div><div class="m">' + p.platforms.map(function (x) { return '<span class="pf">' + PF[x] + '</span>'; }).join('') + ' ' + esc(p.time) + (p.boost && p.boost.suggested ? ' · $' : '') + (p.media.length ? ' · ' + p.media.length + ' file' + (p.media.length > 1 ? 's' : '') : '') + '</div></div>';
  }
  function render() {
    $('month-label').textContent = monthLabel(S.month);
    var ps = visible(), c = function (f) { return S.posts.filter(f).length; };
    $('summary').innerHTML = [['Posts', S.posts.length], ['Need work', c(function (p) { return ['idea', 'drafting', 'changes_requested', 'failed', 'partly_published'].indexOf(p.status) !== -1; })], ['With Narges', c(function (p) { return p.status === 'pending_approval'; })], ['Scheduled', c(function (p) { return p.status === 'approved'; })], ['Published', c(function (p) { return ['published', 'posted_manually'].indexOf(p.status) !== -1; })], ['Ad plan', S.plan && S.plan.items && S.plan.items.length ? '$' + (S.plan.planned || 0) + ' · ' + (STN[S.plan.status] || S.plan.status) : 'none']].map(function (t) { return '<div class="tile"><b>' + esc(t[1]) + '</b><span>' + esc(t[0]) + '</span></div>'; }).join('');
    var host = $('cal');
    if (S.view === 'list') {
      host.className = 'list';
      host.innerHTML = '<table><thead><tr><th>When</th><th>Post</th><th>Platforms</th><th>Status</th><th>Boost</th></tr></thead><tbody>' + ps.map(function (p) { return '<tr data-id="' + p.id + '"><td>' + esc(p.date) + '<br>' + esc(p.time) + '</td><td><b>' + esc(p.title) + '</b><br><span style="color:#6e6e73">' + esc(p.pillar) + ' · ' + esc(p.format) + '</span></td><td>' + p.platforms.map(function (x) { return '<span class="pf">' + PF[x] + '</span> '; }).join('') + '</td><td><span class="badge b-' + p.status + '">' + esc(STN[p.status] || p.status) + '</span></td><td>' + (p.boost && p.boost.suggested ? '$' + p.boost.daily + '/d × ' + p.boost.days : '') + '</td></tr>'; }).join('') + '</tbody></table>';
    } else {
      host.className = 'grid';
      var p = S.month.split('-'), first = new Date(+p[0], +p[1] - 1, 1), days = new Date(+p[0], +p[1], 0).getDate(), pad = first.getDay(), tk = todayKey();
      var h = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(function (d) { return '<div class="dow">' + d + '</div>'; }).join('');
      for (var i = 0; i < pad; i++) h += '<div class="day pad"></div>';
      for (var d = 1; d <= days; d++) { var key = S.month + '-' + String(d).padStart(2, '0'); var items = ps.filter(function (x) { return x.date === key; }); h += '<div class="day' + (key === tk ? ' today' : '') + '"><div class="dn"><span>' + d + '</span><button type="button" title="New post" data-new="' + key + '">+</button></div>' + items.map(cardHtml).join('') + '</div>'; }
      host.innerHTML = h;
    }
  }
  function open(p) { S.sel = p; S.tab = S.tab === 'studio' && !S.me.connections.studio ? 'post' : S.tab; renderDrawer(); $('drawer').classList.add('open'); }
  function close() { $('drawer').classList.remove('open'); S.sel = null; }
  function field(label, name, val, type, opts) {
    if (type === 'textarea') return '<div class="f"><label>' + label + '</label><textarea name="' + name + '"' + (opts && opts.rows ? ' style="min-height:' + opts.rows * 22 + 'px"' : '') + '>' + esc(val) + '</textarea></div>';
    if (type === 'select') return '<div class="f"><label>' + label + '</label><select name="' + name + '">' + opts.map(function (o) { return '<option value="' + esc(o) + '"' + (o === val ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></div>';
    return '<div class="f"><label>' + label + '</label><input name="' + name + '" type="' + (type || 'text') + '" value="' + esc(val) + '" /></div>';
  }
  function renderDrawer() {
    var p = S.sel; if (!p) return;
    $('d-title').textContent = p.title || 'New post';
    $('d-status').innerHTML = '<span class="badge b-' + p.status + '">' + esc(STN[p.status] || p.status) + '</span>';
    var tabs = $('d-tabs'); Array.prototype.forEach.call(tabs.children, function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === S.tab); });
    var b = $('d-body'), locked = ['publishing', 'published'].indexOf(p.status) !== -1, isAdmin = S.me.actor.kind === 'admin';
    if (S.tab === 'post') {
      var h = '';
      if (p.status === 'changes_requested' && p.approval && p.approval.note) h += '<div class="note warn"><b>Narges asked for changes:</b> ' + esc(p.approval.note) + '</div><br>';
      if (p.status === 'pending_approval') h += '<div class="note">Sent to Narges ' + (p.approval && p.approval.emailed ? 'by email' : '(email did not go out: ' + esc(p.approval && p.approval.emailError) + ')') + ' on ' + esc(new Date(p.approval.submittedAt).toLocaleString('en-CA')) + '. Editing the post withdraws it.</div><br>';
      if (p.status === 'approved') h += '<div class="note ok">Approved by Narges. It publishes itself at ' + esc(when(p)) + ' to ' + p.platforms.filter(function (x) { return S.me.manualPlatforms.indexOf(x) === -1; }).map(function (x) { return PFN[x]; }).join(', ') + (p.platforms.some(function (x) { return S.me.manualPlatforms.indexOf(x) !== -1; }) ? '. TikTok is posted by hand from the media tab.' : '.') + '</div><br>';
      if (p.error) h += '<div class="note err">' + esc(p.error) + '</div><br>';
      if (p.publish) { var pl = Object.keys(p.publish).filter(function (k) { return p.publish[k] && (p.publish[k].id || p.publish[k].manual); }); if (pl.length) h += '<div class="note ok">Live: ' + pl.map(function (k) { var r = p.publish[k]; return r.url ? '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + PFN[k] + '</a>' : PFN[k] + (r.manual ? ' (manual)' : ''); }).join(' · ') + '</div><br>'; }
      h += '<form id="pf">' + '<div class="row2">' + field('Date', 'date', p.date, 'date') + field('Time (Ottawa)', 'time', p.time, 'time') + '</div>';
      h += '<div class="f"><label>Platforms</label><div class="chips">' + Object.keys(PFN).map(function (k) { return '<label class="chip' + (p.platforms.indexOf(k) !== -1 ? ' on' : '') + '"><input type="checkbox" name="platforms" value="' + k + '"' + (p.platforms.indexOf(k) !== -1 ? ' checked' : '') + ' style="display:none"> ' + PFN[k] + '</label>'; }).join('') + '</div></div>';
      h += field('Title / idea', 'title', p.title) + '<div class="row2">' + field('Pillar', 'pillar', p.pillar, 'select', PILLARS.indexOf(p.pillar) === -1 ? [p.pillar].concat(PILLARS) : PILLARS) + field('Format', 'format', p.format) + '</div>';
      h += field('Hook (first line / on-screen)', 'hook', p.hook, 'textarea', { rows: 2 }) + field('Caption', 'caption', p.caption, 'textarea', { rows: 6 });
      if (p.lang !== 'en') h += field('Persian caption', 'captionFa', p.captionFa, 'textarea', { rows: 4 });
      h += field('Hashtags', 'hashtags', p.hashtags, 'textarea', { rows: 2 }) + '<div class="row2">' + field('Call to action', 'cta', p.cta) + field('Link (site path, {platform} allowed)', 'link', p.link) + '</div>';
      h += field('KPI to watch', 'kpi', p.kpi) + field('Stories companion', 'stories', p.stories) + '<div class="row2">' + field('Language', 'lang', p.lang, 'select', ['en', 'fa', 'en+fa']) + field('Category', 'category', p.category) + '</div>';
      h += '<div class="f ro"><label>Why this, now (research)</label><div class="v">' + esc(p.why || '—') + '</div></div><div class="f ro"><label>How to build it</label><div class="v">' + esc(p.how || '—') + '</div></div>';
      h += '<div class="f"><label>Boost suggestion</label><div class="row2"><label class="chip' + (p.boost.suggested ? ' on' : '') + '"><input type="checkbox" name="boostSuggested"' + (p.boost.suggested ? ' checked' : '') + ' style="display:none"> Suggest a boost</label><span></span></div><div class="row2" style="margin-top:8px"><div class="f"><label>Budget per day (CAD)</label><input name="boostDaily" type="number" min="0" placeholder="e.g. 15" value="' + esc(p.boost.daily || '') + '" /></div><div class="f"><label>Days</label><input name="boostDays" type="number" min="0" placeholder="e.g. 5" value="' + esc(p.boost.days || '') + '" /></div></div><textarea name="boostReason" placeholder="Why boost this one" style="margin-top:8px">' + esc(p.boost.reason || '') + '</textarea></div>';
      if (p.script && p.script.script) h += '<div class="f ro"><label>Video script (' + esc(p.script.language || 'en') + (p.script.durationSec ? ', ' + p.script.durationSec + ' s' : '') + ')</label><div class="v">' + esc(p.script.hook ? p.script.hook + '\n\n' : '') + esc(p.script.script) + (p.script.shots && p.script.shots.length ? '\n\nShots:\n' + esc(p.script.shots.map(function (s, i) { return (i + 1) + '. ' + s; }).join('\n')) : '') + (p.script.disclosure ? '\n\n' + esc(p.script.disclosure) : '') + '</div></div>';
      h += '</form>';
      h += '<div class="actions">' + (!locked ? '<button class="pill" id="save">Save</button>' : '');
      if (['idea', 'drafting', 'changes_requested', 'failed', 'partly_published'].indexOf(p.status) !== -1) h += '<button class="pill" id="submit">Send to Narges for approval</button>';
      if (p.status === 'pending_approval') h += '<button class="pill ghost" data-act="withdraw">Withdraw</button>';
      if (p.status === 'approved' && isAdmin) h += '<button class="pill ghost" data-act="publish_now">Publish now (admin)</button>';
      if (['approved', 'drafting', 'changes_requested', 'failed', 'partly_published', 'idea'].indexOf(p.status) !== -1) h += '<button class="pill ghost" data-act="mark_posted">Mark posted manually</button>';
      if (['published', 'partly_published', 'failed', 'posted_manually', 'skipped'].indexOf(p.status) !== -1 && p.status !== 'published') h += '<button class="pill ghost" data-act="reopen">Reopen</button>';
      h += '<button class="pill ghost" data-act="duplicate">Duplicate</button>' + (p.status !== 'skipped' && !locked ? '<button class="pill ghost" data-act="skip">Skip</button>' : '') + (!locked ? '<button class="pill danger" id="del">Delete</button>' : '') + '</div>';
      b.innerHTML = h;
      Array.prototype.forEach.call(b.querySelectorAll('.chip input'), function (i) { i.addEventListener('change', function () { i.parentNode.classList.toggle('on', i.checked); }); });
    } else if (S.tab === 'studio') {
      if (!S.me.connections.studio) { b.innerHTML = '<div class="note err">HAIPA is not connected on this site yet.</div>'; return; }
      var log = S.chat[p.id] || (S.chat[p.id] = []);
      b.innerHTML = '<div class="chat"><div class="chips" style="margin-bottom:8px">' + [['Write the caption', 'Write the hook, caption, call to action and hashtags for this post, in the OIH voice, with sources for any number. Save them.'], ['Design the graphic', 'Design the main graphic for this post with the best template for it (4:5), then save alt text.'], ['Make a carousel', 'Build a 5-6 slide carousel for this post (4:5), one idea per slide, source line on the last slide.'], ['Reel script', 'Write the reel / short script for this post: hook, 35-45 seconds spoken, shot list and on-screen text. Save it.'], ['Persian version', 'Write the Persian caption and hook for this post (natural Farsi, not a literal translation) and save them.'], ['Story frames', 'Design 3 Story frames (9:16) that tease this post, and save the Stories plan.'], ['Check facts', 'Check every number and claim in this post against the market snapshot and a web search; list what is confirmed, what to fix, and fix the caption.']].map(function (q) { return '<button type="button" class="chip" data-q="' + esc(q[1]) + '">' + esc(q[0]) + '</button>'; }).join('') + '</div><div class="chat-log" id="chat-log">' + (log.length ? '' : '<div class="msg a">I have the post "' + esc(p.title) + '". Tell me what to build, or tap a quick action.</div>') + log.map(function (m) { return '<div class="msg ' + m.k + '">' + esc(m.t) + '</div>'; }).join('') + '</div><div class="chat-in"><textarea id="chat-text" placeholder="Ask HAIPA Social Studio…"></textarea><button class="pill" id="chat-send"' + (S.busy ? ' disabled' : '') + '>Send</button></div></div>';
      var cl = $('chat-log'); cl.scrollTop = cl.scrollHeight;
    } else if (S.tab === 'media') {
      b.innerHTML = '<div class="note">Instagram and Facebook post the files below in this order (1 file = image or reel, several images = carousel). YouTube uses the first video. TikTok: download the vertical video and post it by hand, then mark the post as posted.</div><br><div class="media">' + p.media.map(function (m) { return '<div class="it">' + (m.kind === 'video' ? '<video src="' + esc(m.url) + '" controls preload="metadata"></video>' : '<img src="' + esc(m.url) + '" alt="" loading="lazy" />') + (!locked ? '<button class="rm" data-rm="' + m.id + '" title="Remove">×</button>' : '') + '<span class="lb">' + esc(m.source === 'haipa' ? 'HAIPA · ' + (m.template || 'graphic') : m.name || m.kind) + '</span></div>'; }).join('') + '</div><br>' + (!locked ? '<div class="actions"><label class="pill ghost">Upload image or video<input type="file" id="up" accept=".jpg,.jpeg,.png,.webp,.mp4" multiple style="display:none"></label>' + p.media.map(function (m) { return '<a class="pill ghost sm" href="' + esc(m.url) + '" download>Download ' + esc(m.kind) + '</a>'; }).join('') + '</div>' : '');
    } else {
      b.innerHTML = '<ul class="hist" id="hist"><li>Loading…</li></ul>';
      api('/api/social/posts?id=' + p.id).then(function (d) { $('hist').innerHTML = d.events.length ? d.events.map(function (e) { return '<li><b>' + esc(e.event.replace(/_/g, ' ')) + '</b> ' + (e.detail && typeof e.detail === 'object' ? esc(JSON.stringify(e.detail).slice(0, 200)) : esc(e.detail || '')) + '<span>' + esc(e.actor || 'system') + ' · ' + esc(new Date(e.at).toLocaleString('en-CA')) + '</span></li>'; }).join('') : '<li>No activity yet.</li>'; });
    }
  }
  function readForm() {
    var f = $('pf'), o = {};
    Array.prototype.forEach.call(f.querySelectorAll('[name]'), function (el) { if (el.name === 'platforms') return; if (el.name.indexOf('boost') === 0) return; o[el.name] = el.value; });
    o.platforms = Array.prototype.map.call(f.querySelectorAll('input[name=platforms]:checked'), function (c) { return c.value; });
    o.boost = { suggested: f.querySelector('[name=boostSuggested]').checked, daily: +f.querySelector('[name=boostDaily]').value || 0, days: +f.querySelector('[name=boostDays]').value || 0, reason: f.querySelector('[name=boostReason]').value, objective: S.sel.boost.objective || 'engagement' };
    return o;
  }
  function save() { var body = readForm(); body.id = S.sel.id; return api('/api/social/posts', { body: body }).then(function (d) { S.sel = d.post; toast('Saved'); return load(); }); }
  function act(a, extra) { var body = { id: S.sel.id, action: a }; if (extra) for (var k in extra) body[k] = extra[k]; return api('/api/social/posts/action', { body: body }).then(function (d) { S.sel = d.post; if (a === 'submit') toast(d.emailed ? 'Sent to Narges for approval' : 'Saved as pending, but the email failed: ' + d.emailError); else if (a === 'publish_now') toast(d.errors && d.errors.length ? d.errors.join(' | ') : 'Published'); else toast('Done'); return load(); }).catch(function (e) { toast(e.message); }); }
  function sendChat(text) {
    if (S.busy || !text.trim()) return; var p = S.sel, log = S.chat[p.id]; log.push({ k: 'u', t: text }); S.busy = true; renderDrawer();
    var cl = $('chat-log'), live = document.createElement('div'); live.className = 'msg a'; live.textContent = '…'; cl.appendChild(live); var step = document.createElement('div'); step.className = 'msg s'; cl.appendChild(step);
    var msgs = log.filter(function (m) { return m.k === 'u' || m.k === 'a'; }).map(function (m) { return { role: m.k === 'u' ? 'user' : 'assistant', content: m.t }; });
    fetch('/api/social/studio', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ postId: p.id, messages: msgs }) }).then(function (r) {
      if (!r.ok) return r.json().then(function (j) { throw new Error(j.message || j.error); });
      var rd = r.body.getReader(), dec = new TextDecoder(), buf = '', txt = '';
      function handle(o) {
        if (o.type === 'text') { txt += o.text; live.textContent = txt; cl.scrollTop = cl.scrollHeight; }
        else if (o.type === 'text_reset') { txt = ''; live.textContent = '…'; }
        else if (o.type === 'step') { step.textContent = o.text; }
        else if (o.type === 'post') { S.sel = o.post; var i = S.posts.findIndex(function (x) { return x.id === o.post.id; }); if (i !== -1) S.posts[i] = o.post; render(); $('d-title').textContent = o.post.title; }
        else if (o.type === 'media') { step.textContent = 'Graphic ready'; }
        else if (o.type === 'done') { log.push({ k: 'a', t: o.text }); if (o.post) { S.sel = o.post; } }
        else if (o.type === 'error') { log.push({ k: 'a', t: 'Something went wrong: ' + o.message }); }
      }
      return rd.read().then(function go(res) { if (res.done) { if (buf.trim()) { try { handle(JSON.parse(buf)); } catch (e) {} } return; } buf += dec.decode(res.value, { stream: true }); var lines = buf.split('\n'); buf = lines.pop(); lines.forEach(function (l) { if (l.trim()) { try { handle(JSON.parse(l)); } catch (e) {} } }); return rd.read().then(go); });
    }).catch(function (e) { log.push({ k: 'a', t: 'Something went wrong: ' + e.message }); }).then(function () { S.busy = false; renderDrawer(); load(); });
  }
  function upload(files) {
    var seq = Promise.resolve(); Array.prototype.forEach.call(files, function (f) { seq = seq.then(function () { var fd = new FormData(); fd.append('file', f); fd.append('postId', S.sel.id); toast('Uploading ' + f.name + '…'); return api('/api/social/upload', { body: fd }).then(function (d) { S.sel = d.post; }); }); });
    seq.then(function () { toast('Uploaded'); return load(); }).catch(function (e) { toast(e.message); });
  }
  // --- ad plan ---
  function renderPlan() {
    var pl = S.plan || { items: [], total: 0, status: 'draft' }, m = $('plan-body'); var planned = pl.items.reduce(function (a, it) { return a + it.daily * it.days; }, 0);
    var h = '<div class="note">' + (S.me.connections.ads ? 'Meta Ads is connected. Narges approves the budget from this plan, then gets one email per boost once its post is live; a boost starts only when she approves that email (Housing category, Ottawa 25 km, 18+) and stops after its days.' : 'Meta Ads is not connected on this site; the plan can still be approved and will start when the connection exists.') + '</div><br>';
    if (pl.status === 'pending_approval') h += '<div class="note warn">Sent to Narges on ' + esc(new Date(pl.approval.submittedAt).toLocaleString('en-CA')) + '. Saving a change withdraws it.</div><br>';
    if (pl.status === 'approved') h += '<div class="note ok">Approved by Narges on ' + esc(new Date(pl.approval.approvedAt).toLocaleString('en-CA')) + '.</div><br>';
    if (pl.status === 'changes_requested') h += '<div class="note warn">Narges asked for changes: ' + esc(pl.approval && pl.approval.note) + '</div><br>';
    h += '<div class="row2"><div class="f"><label>Month budget (CAD)</label><input id="plan-total" type="number" min="0" value="' + esc(pl.total || 300) + '" /></div><div class="f"><label>Planned</label><div class="v" style="padding:9px 0;font-weight:600">$' + planned + '</div></div></div>';
    h += '<div class="plan"><table><thead><tr><th>Date</th><th>Post</th><th>$/day</th><th>Days</th><th>Goal</th><th>Why</th><th></th></tr></thead><tbody>' + pl.items.map(function (it, i) { var r = it.result ? '<div class="note ok" style="padding:4px 8px;font-size:11px">Live (Narges approved)</div>' : it.error ? '<div class="note err" style="padding:4px 8px;font-size:11px">' + esc(it.error) + ' <button type="button" class="chip" data-pretry="' + i + '">Ask again</button></div>' : it.declined ? '<div class="note warn" style="padding:4px 8px;font-size:11px">Skipped by Narges' + (it.declined.note ? ': ' + esc(it.declined.note) : '') + ' <button type="button" class="chip" data-pretry="' + i + '">Ask again</button></div>' : it.ask ? '<div class="note" style="padding:4px 8px;font-size:11px">Boost email sent to Narges, waiting</div>' : pl.status === 'approved' ? '<div class="note" style="padding:4px 8px;font-size:11px">Budget approved; her boost email goes out when the post is live</div>' : ''; return '<tr data-i="' + i + '"><td>' + esc(it.date) + '</td><td>' + esc(it.title) + r + '</td><td><input class="pd" type="number" value="' + esc(it.daily) + '" min="1"></td><td><input class="pn" type="number" value="' + esc(it.days) + '" min="1"></td><td><select class="po"><option value="engagement"' + (it.objective !== 'traffic' ? ' selected' : '') + '>Engagement</option><option value="traffic"' + (it.objective === 'traffic' ? ' selected' : '') + '>Website clicks</option></select></td><td style="font-size:12px;color:#6e6e73">' + esc(it.reason) + '</td><td><button type="button" class="chip" data-prm="' + i + '">×</button></td></tr>'; }).join('') + '</tbody></table></div>';
    h += '<div class="f" style="margin-top:12px"><label>Add a post</label><select id="plan-add"><option value="">Choose…</option>' + S.posts.filter(function (p) { return !pl.items.some(function (it) { return it.postId === p.id; }); }).map(function (p) { return '<option value="' + p.id + '">' + esc(p.date + ' · ' + p.title) + '</option>'; }).join('') + '</select></div>';
    h += '<div class="actions"><button class="pill ghost" id="plan-suggest">Suggest a plan for this budget</button><button class="pill" id="plan-save">Save</button>' + (pl.items.length && pl.status !== 'pending_approval' && pl.status !== 'approved' ? '<button class="pill" id="plan-submit">Send to Narges for approval</button>' : '') + (pl.status === 'pending_approval' ? '<button class="pill ghost" id="plan-withdraw">Withdraw</button>' : '') + '</div>';
    m.innerHTML = h;
  }
  function planItemsFromTable() { var pl = S.plan; return Array.prototype.map.call($('plan-body').querySelectorAll('tbody tr'), function (tr) { var it = pl.items[+tr.getAttribute('data-i')]; return { postId: it.postId, title: it.title, date: it.date, daily: +tr.querySelector('.pd').value, days: +tr.querySelector('.pn').value, objective: tr.querySelector('.po').value, reason: it.reason }; }); }
  function planApi(action, extra) { var body = { month: S.month, action: action }; if (extra) for (var k in extra) body[k] = extra[k]; return api('/api/social/adplan', { body: body }).then(function (d) { S.plan = d.plan; if (action === 'submit') toast(d.emailed ? 'Ad plan sent to Narges' : 'Email failed: ' + d.emailError); renderPlan(); render(); }).catch(function (e) { toast(e.message); }); }
  // --- settings ---
  function renderSettings() {
    var c = S.me.connections, m = $('settings-body');
    m.innerHTML = '<div class="f"><label>Connections</label><div class="note">' + [['Instagram', c.instagram], ['Facebook Page', c.facebook], ['YouTube', c.youtube], ['Google Business Profile', c.gbp], ['Meta Ads (boosts)', c.ads], ['HAIPA (Claude)', c.studio], ['Graphics renderer', c.graphics], ['Approval emails', c.email], ['TikTok', c.tiktok]].map(function (x) { return (x[1] ? '✓ ' : '— ') + x[0] + (x[1] ? '' : x[0] === 'TikTok' ? ' (manual: download + post)' : ' (not connected)'); }).join('<br>') + '</div></div>' + (S.me.actor.kind === 'admin' ? '<div class="f"><label>Executive password (set or rotate)</label><input id="pw" type="password" autocomplete="new-password" placeholder="At least 10 characters" /></div><div class="actions"><button class="pill" id="pw-save">Save password</button></div><div class="note">Share it with the social media executive by phone or in person. Rotating it signs out the old one. Approvals always go to ' + esc(S.me.approver) + '.</div>' : '<div class="note">Signed in with the executive password. Narges and Roozbeh set or rotate it from the admin side.</div>');
  }
  // --- events ---
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-id]'); if (t && !e.target.closest('.drawer')) { var p = S.posts.find(function (x) { return x.id === t.getAttribute('data-id'); }); if (p) open(p); return; }
    var n = e.target.closest('[data-new]'); if (n) { api('/api/social/posts', { body: { date: n.getAttribute('data-new'), time: '12:00', title: '', platforms: ['instagram', 'facebook'], pillar: 'Buyer education' } }).then(function (d) { S.tab = 'post'; return load().then(function () { open(d.post); }); }); return; }
    if (e.target.id === 'save') { e.preventDefault(); save().catch(function (x) { toast(x.message); }); }
    if (e.target.id === 'submit') { e.preventDefault(); save().then(function () { return act('submit'); }).catch(function (x) { toast(x.message); }); }
    if (e.target.id === 'del') { e.preventDefault(); if (confirm('Delete this post from the calendar?')) api('/api/social/posts/delete', { body: { id: S.sel.id } }).then(function () { close(); return load(); }).catch(function (x) { toast(x.message); }); }
    var a = e.target.closest('[data-act]'); if (a) { e.preventDefault(); var action = a.getAttribute('data-act'); if (action === 'mark_posted') { var note = prompt('Where / when was it posted? (optional)') || ''; act(action, { note: note }); } else if (action === 'duplicate') { var dt = prompt('Date for the copy (YYYY-MM-DD)', S.sel.date); if (dt) act(action, { date: dt }); } else act(action); }
    var tb = e.target.closest('#d-tabs button'); if (tb) { S.tab = tb.getAttribute('data-tab'); renderDrawer(); }
    if (e.target.id === 'd-close') close();
    var q = e.target.closest('[data-q]'); if (q) sendChat(q.getAttribute('data-q'));
    if (e.target.id === 'chat-send') { var ta = $('chat-text'); var v = ta.value; ta.value = ''; sendChat(v); }
    var rm = e.target.closest('[data-rm]'); if (rm) api('/api/social/media/remove', { body: { id: S.sel.id, mediaId: rm.getAttribute('data-rm') } }).then(function (d) { S.sel = d.post; renderDrawer(); load(); });
    if (e.target.id === 'prev') { S.month = shiftMonth(S.month, -1); load(); } if (e.target.id === 'next') { S.month = shiftMonth(S.month, 1); load(); }
    if (e.target.id === 'view-grid') { S.view = 'grid'; render(); } if (e.target.id === 'view-list') { S.view = 'list'; render(); }
    var fp = e.target.closest('[data-fp]'); if (fp) { S.fPlatform = S.fPlatform === fp.getAttribute('data-fp') ? '' : fp.getAttribute('data-fp'); Array.prototype.forEach.call(document.querySelectorAll('[data-fp]'), function (c) { c.classList.toggle('on', c.getAttribute('data-fp') === S.fPlatform); }); render(); }
    var fs = e.target.closest('[data-fs]'); if (fs) { S.fStatus = S.fStatus === fs.getAttribute('data-fs') ? '' : fs.getAttribute('data-fs'); Array.prototype.forEach.call(document.querySelectorAll('[data-fs]'), function (c) { c.classList.toggle('on', c.getAttribute('data-fs') === S.fStatus); }); render(); }
    if (e.target.id === 'open-plan') { renderPlan(); $('plan-modal').classList.add('open'); }
    if (e.target.id === 'open-settings') { renderSettings(); $('settings-modal').classList.add('open'); }
    if (e.target.classList.contains('modal-bg')) e.target.classList.remove('open');
    if (e.target.id === 'plan-suggest') planApi('suggest', { total: +$('plan-total').value });
    if (e.target.id === 'plan-save') planApi('save', { total: +$('plan-total').value, items: planItemsFromTable() });
    if (e.target.id === 'plan-submit') planApi('save', { total: +$('plan-total').value, items: planItemsFromTable() }).then(function () { return planApi('submit'); });
    if (e.target.id === 'plan-withdraw') planApi('withdraw');
    var prm = e.target.closest('[data-prm]'); if (prm) { S.plan.items.splice(+prm.getAttribute('data-prm'), 1); renderPlan(); }
    var prt = e.target.closest('[data-pretry]'); if (prt) { planApi('retry', { postId: S.plan.items[+prt.getAttribute('data-pretry')].postId }); }
    if (e.target.id === 'pw-save') { api('/api/social/password', { body: { password: $('pw').value } }).then(function () { toast('Password saved'); $('pw').value = ''; }).catch(function (x) { toast(x.message); }); }
    if (e.target.id === 'signout') { api('/api/social/logout', { body: {} }).then(function () { location.reload(); }); }
    if (e.target.id === 'export') { location.href = '/api/social/export.csv?month=' + S.month; }
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'up') upload(e.target.files);
    if (e.target.id === 'plan-add') { var p = S.posts.find(function (x) { return x.id === e.target.value; }); if (p) { S.plan.items = (S.plan.items || []).concat([{ postId: p.id, title: p.title, date: p.date, daily: p.boost.daily || 10, days: p.boost.days || 3, objective: p.boost.objective || 'engagement', reason: p.boost.reason || '' }]); renderPlan(); } }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'chat-text') { e.preventDefault(); $('chat-send').click(); } if (e.key === 'Escape') close(); });
  api('/api/social/me').then(function (me) { S.me = me; $('who').textContent = me.actor.kind === 'admin' ? me.actor.name + ' (admin)' : 'Executive'; if (me.actor.kind !== 'admin') $('open-settings').textContent = 'Connections'; return load(); }).catch(function () { location.reload(); });
})();
