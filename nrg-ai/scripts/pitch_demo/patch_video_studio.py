#!/usr/bin/env python3
"""Adds the OIH Video Studio demo slide + Video Studio copy to the /pitch deck (2026-10-21).
Run from nrg-ai/src after fetch_worker.sh:  python3 ../scripts/pitch_demo/patch_video_studio.py
All replacements are exact-match and asserted (count == 1)."""
import json, sys

P = "worker.js"
s = open(P, encoding="utf-8").read()


def rep(old, new, count=1):
    global s
    n = s.count(old)
    assert n == count, "expected %d got %d for: %r" % (count, n, old[:90])
    s = s.replace(old, new)


# ---------- 1. data (real first video, nv_mvgz5l1kcea7d75c5c, published 2026-10-20) ----------
video = {
    "brief": [
        ["Video type", "Neighbourhood"],
        ["Area", "Kanata"],
        ["Language", "English"],
        ["Format", "Reel / Short (9:16)"],
        ["Look / setting", "A — office desk"],
        ["Call to action", "DM me / send a message"],
    ],
    "title": "Should You Live in Kanata? Ottawa Neighbourhood Guide",
    "script": [
        "If you are new in Canada and you're trying to figure out where to live in Ottawa, let's talk about Kanata.",
        "Kanata is Ottawa's tech corridor, and it's also one of the most family-friendly suburbs in the city. [...]",
        "The first thing you need to know is that Kanata splits into two sides. Kanata North has Beaverbrook, Kanata Lakes, and Morgan's Grant. Kanata South has Katimavik, Bridlewood, and Glen Cairn. [...]",
        "[...]",
        "I'm always here to help. Send me a message or DM me.",
    ],
    "facts": [
        {"claim": "Family-friendly streets, newer builds, strong schools, and Ottawa's largest technology employment hub, all in one fast-growing west-end community.", "source": "ottawaidealhomes.ca community page: Kanata"},
        {"claim": "Earl of March Secondary School — A well-regarded public high school known for strong academic programs and extracurriculars.", "source": "ottawaidealhomes.ca community page: Kanata"},
        {"claim": "Katimavik — Centrally located and home to the Canadian Tire Centre.", "source": "ottawaidealhomes.ca community page: Kanata"},
    ],
    "caption": "Thinking about Kanata? Here's what to know before you choose a side.",
    "disclosure": "This video features an AI-generated likeness and voice of Narges Shahsavarani, created and used with her consent.",
    "hashtags": ["Kanata", "OttawaRealEstate", "OttawaHomes", "NewToCanada", "Newcomers"],
    "url": "youtube.com/watch?v=5tkCtgO6-pM",
}
block = json.dumps(video, indent=2, ensure_ascii=False)
block = "\n".join(("  " + ln if i else ln) for i, ln in enumerate(block.split("\n")))
rep('    ]\n  }\n};\n\nconst PITCH_DECK_CSS = `', '    ]\n  },\n  "video": ' + block + '\n};\n\nconst PITCH_DECK_CSS = `')

# ---------- 2. CSS ----------
css = """
  .deck-ai-card.wide { grid-column: 1 / -1; }

  .vs-wrap { height: 100%; display: flex; flex-direction: column; padding: 1.1em 1.8em .8em; }
  .vs-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 1em; }
  .vs-title { font-size: 1.45em; font-weight: 700; letter-spacing: -.02em; margin-top: .15em; }
  .vs-pill { display: inline-block; padding: .3em .9em; border-radius: 999px; font-size: .8em; font-weight: 600; white-space: nowrap; transition: background .3s ease, color .3s ease; }
  .vs-pill.gray { background: #f0f0f2; color: #6e6e73; }
  .vs-pill.amber { background: #fff4e0; color: #8a5a00; }
  .vs-pill.green { background: #e6f4ec; color: #177a44; }
  .vs-steps { display: flex; gap: .5em; margin-top: .85em; }
  .vs-step { flex: 1; display: flex; align-items: center; gap: .55em; padding-bottom: .55em; border-bottom: 2px solid #e5e5ea; font-size: .82em; color: #8e8e93; font-weight: 600; transition: color .3s ease, border-color .3s ease; }
  .vs-step i { display: flex; align-items: center; justify-content: center; width: 1.7em; height: 1.7em; border-radius: 50%; border: 1px solid #d2d2d7; font-style: normal; font-size: .85em; flex: none; transition: background .3s ease, border-color .3s ease, color .3s ease; }
  .vs-step.now { color: #1d1d1f; border-bottom-color: #1d1d1f; }
  .vs-step.now i { background: #1d1d1f; border-color: #1d1d1f; color: #fff; }
  .vs-step.done { color: #177a44; border-bottom-color: #177a44; }
  .vs-step.done i { background: #177a44; border-color: #177a44; color: #fff; }
  .vs-stage { flex: 1; min-height: 0; margin-top: .9em; display: flex; flex-direction: column; }
  .vs-form { display: grid; grid-template-columns: repeat(3, 1fr); gap: .7em; }
  .vs-btn { align-self: center; margin-top: 1.1em; padding: .7em 1.7em; border-radius: 999px; background: #1d1d1f; color: #fff; font-weight: 600; font-size: .92em; transition: transform .2s ease, box-shadow .2s ease, background .3s ease; white-space: nowrap; }
  .vs-btn.press { transform: scale(.94); box-shadow: 0 0 0 .35em rgba(29,29,31,.15); }
  .vs-btn.sm { margin: 0; padding: .45em 1.2em; font-size: .85em; }
  .vs-btn.ok { background: #177a44; box-shadow: none; transform: none; }
  .vs-writing { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .9em; font-size: 1.05em; color: #3a3a3c; }
  .vs-dots { display: flex; gap: .35em; }
  .vs-dots i { display: block; width: .55em; height: .55em; border-radius: 50%; background: #a1a1a6; animation: haiDot 1s ease-in-out infinite; }
  .vs-dots i:nth-child(2) { animation-delay: .15s; }
  .vs-dots i:nth-child(3) { animation-delay: .3s; }
  .vs-split { display: grid; grid-template-columns: 1.4fr 1fr; gap: 1.1em; flex: 1; min-height: 0; }
  .vs-card { border: 1px solid #e5e5ea; border-radius: .9em; padding: .8em 1.05em; background: #fff; min-height: 0; overflow: hidden; }
  .vs-cardk { font-size: .68em; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: #6e6e73; }
  .vs-script p { font-size: .8em; line-height: 1.45; margin-top: .55em; opacity: 0; transition: opacity .4s ease; }
  .vs-script p.show { opacity: 1; }
  .vs-script p.cut { color: #8e8e93; }
  .vs-fact { margin-top: .6em; opacity: 0; transition: opacity .4s ease; }
  .vs-fact.show { opacity: 1; }
  .vs-fact div { font-size: .76em; line-height: 1.4; }
  .vs-fact em { display: block; font-style: normal; font-size: .64em; color: #8e8e93; margin-top: .2em; }
  .vs-gate { margin-top: .7em; display: flex; align-items: center; justify-content: space-between; gap: 1em; padding: .55em 1em; border-radius: .8em; background: #fff8ea; border: 1px solid #f1dfb8; font-size: .8em; color: #6b4a00; transition: background .3s ease, border-color .3s ease, color .3s ease; }
  .vs-gate.ok { background: #e6f4ec; border-color: #bfe3cc; color: #177a44; }
  .vs-voice { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1em; }
  .vs-wave { display: flex; align-items: center; gap: .22em; height: 5em; }
  .vs-wave i { display: block; width: .3em; height: 100%; border-radius: 99px; background: #1d1d1f; transform: scaleY(.15); animation: vsWave 1.1s ease-in-out infinite; }
  .vs-wave.still i { animation: none; transform: scaleY(.28); background: #177a44; }
  @keyframes vsWave { 0%, 100% { transform: scaleY(.15); } 50% { transform: scaleY(1); } }
  .vs-note { font-size: .92em; color: #3a3a3c; text-align: center; max-width: 34em; line-height: 1.5; }
  .vs-ok { font-size: .92em; font-weight: 700; color: #177a44; opacity: 0; transition: opacity .4s ease; }
  .vs-ok.show { opacity: 1; }
  .vs-review { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; gap: 1.8em; }
  .vs-phone { width: 8.6em; height: 15em; border-radius: 1.1em; background: linear-gradient(170deg, #2b3a42, #101418); position: relative; overflow: hidden; flex: none; border: .22em solid #1d1d1f; box-shadow: 0 .5em 1.4em rgba(0,0,0,.25); }
  .vs-phone .ai { position: absolute; top: .6em; left: .6em; padding: .18em .65em; border-radius: 99px; background: rgba(255,255,255,.2); color: #fff; font-size: .6em; font-weight: 700; letter-spacing: .06em; }
  .vs-phone svg { position: absolute; left: 50%; top: 34%; width: 4.6em; height: 4.6em; margin: -2.3em 0 0 -2.3em; color: rgba(255,255,255,.35); }
  .vs-phone .cap { position: absolute; left: .6em; right: .6em; bottom: 1.5em; text-align: center; color: #fff; font-weight: 800; font-size: .8em; line-height: 1.25; }
  .vs-rcol { max-width: 24em; }
  .vs-rcol .vs-line { font-size: .86em; color: #3a3a3c; margin-top: .45em; }
  .vs-pub { display: grid; grid-template-columns: 1.4fr 1fr; gap: 1.1em; flex: 1; min-height: 0; }
  .vs-row { margin-top: .55em; }
  .vs-row b { display: block; font-size: .64em; letter-spacing: .1em; text-transform: uppercase; color: #6e6e73; }
  .vs-row span { display: block; font-size: .8em; line-height: 1.4; margin-top: .1em; }
  .vs-tags { display: flex; flex-wrap: wrap; gap: .35em; margin-top: .25em; }
  .vs-tags span { padding: .15em .7em; border-radius: 99px; background: #f5f5f7; border: 1px solid #e5e5ea; font-size: .72em; margin: 0; }
  .vs-check { display: flex; gap: .55em; margin-top: .65em; font-size: .8em; line-height: 1.4; opacity: 0; transition: opacity .4s ease; }
  .vs-check.show { opacity: 1; }
  .vs-check::before { content: "✓"; color: #177a44; font-weight: 800; }
  .vs-live { margin-top: .8em; padding: .6em .9em; border-radius: .8em; background: #e6f4ec; border: 1px solid #bfe3cc; color: #177a44; font-size: .8em; font-weight: 600; opacity: 0; transition: opacity .4s ease; }
  .vs-live.show { opacity: 1; }
"""
# the template literal needs the check mark written as a real character, not an escape
css = css.replace('"\\\\2713"', '"✓"')
rep("  .se-step { display: flex;", css.lstrip("\n") + "\n  .se-step { display: flex;")

# ---------- 3. slide ----------
slide = """    <section class="deck-slide deck-demo" data-label="Demo: Video Studio" data-demo="video" data-dwell="45">
      <div class="deck-slide-inner">
        <div class="deck-demo-head">
          <div>
            <div class="eyebrow deck-reveal">Live demo · Video Studio</div>
            <h2 class="deck-h2 deck-reveal">A topic in. A published video out. Approved at every step.</h2>
          </div>
          <button type="button" class="deck-replay deck-reveal" data-replay>↻ Replay</button>
        </div>
        <div class="demo-frame deck-reveal">
          <div class="demo-chrome"><i></i><i></i><i></i><div class="demo-url">ottawaidealhomes.ca/admin · Video Studio</div></div>
          <div class="demo-screen" data-screen></div>
        </div>
        <div class="demo-caption deck-reveal"><b>Replayed from the studio's first real video</b>, published October 20, 2026. The script, facts and publishing details are the stored records; the voice and video steps are shown compressed (in production they take minutes). The video features an AI-generated likeness and voice of Narges Shahsavarani, created and used with her consent, and is disclosed as AI-generated.</div>
      </div>
    </section>

"""
rep("""    </section>

  </main>
</div>

<script>""", """    </section>

""" + slide + """  </main>
</div>

<script>""")

# ---------- 4. JS builder ----------
js = r"""    // ----- Video Studio -----
    function buildVideo(screen, run) {
      var d = DEMO.video, st = {}, tl = newTimeline(run);
      var STATUS = {
        draft: ['Draft', 'gray'],
        review: ['Script — waiting for approval', 'amber'],
        sapp: ['Script approved', 'green'],
        voiced: ['Voice approved', 'green'],
        rendering: ['Rendering', 'amber'],
        vreview: ['Video — waiting for approval', 'amber'],
        vapp: ['Video approved', 'green'],
        pub: ['Published', 'green']
      };
      function setStatus(key) {
        st.pill.textContent = STATUS[key][0];
        st.pill.className = 'vs-pill ' + STATUS[key][1];
      }
      function setStep(i) {
        st.steps.forEach(function(el, n) {
          el.className = 'vs-step' + (n < i ? ' done' : (n === i ? ' now' : ''));
          el.firstChild.textContent = n < i ? '✓' : String(n + 1);
        });
      }
      function stage(node) {
        st.stage.textContent = '';
        node.classList.add('demo-fade-in');
        st.stage.appendChild(node);
      }
      function press(btn) {
        btn.classList.add('press');
        run.ids.push(setTimeout(function() { btn.classList.remove('press'); btn.classList.add('ok'); }, 330));
      }
      function reset() {
        screen.textContent = '';
        st = {};
        var wrap = h('div', 'vs-wrap');
        var head = h('div', 'vs-head');
        var left = h('div');
        left.appendChild(h('div', 'kick', 'Video Studio'));
        left.appendChild(h('div', 'vs-title', 'New video'));
        head.appendChild(left);
        st.pill = h('span', 'vs-pill gray', 'Draft');
        head.appendChild(st.pill);
        wrap.appendChild(head);
        var steps = h('div', 'vs-steps');
        st.steps = ['Brief', 'Script', 'Voice', 'Video', 'Publish'].map(function(t, i) {
          var el = h('div', 'vs-step');
          el.appendChild(h('i', '', String(i + 1)));
          el.appendChild(h('span', '', t));
          steps.appendChild(el);
          return el;
        });
        wrap.appendChild(steps);
        st.stage = h('div', 'vs-stage');
        wrap.appendChild(st.stage);
        screen.appendChild(wrap);
        setStep(0);
        var form = h('div', 'vs-form');
        st.form = form;
        st.stage.appendChild(form);
        st.go = h('div', 'vs-btn', 'Write the script');
        st.stage.appendChild(st.go);
        st.go.style.visibility = 'hidden';
      }

      // 1. brief
      tl.wait(700);
      d.brief.forEach(function(kv) {
        tl.run(function() {
          var t = h('div', 'ev-tile demo-fade-in');
          t.appendChild(h('div', 'k', kv[0]));
          t.appendChild(h('div', 'v', kv[1]));
          st.form.appendChild(t);
        });
        tl.wait(450);
      });
      tl.wait(300);
      tl.run(function() { st.go.style.visibility = 'visible'; st.go.classList.add('demo-fade-in'); });
      tl.wait(900);
      tl.run(function() { press(st.go); });
      tl.wait(700);

      // 2. script + facts, then approval gate
      tl.run(function() {
        setStep(1);
        var w = h('div', 'vs-writing');
        w.appendChild(h('div', '', "Writing the script the way Narges talks…"));
        var dots = h('div', 'vs-dots');
        dots.appendChild(h('i'));
        dots.appendChild(h('i'));
        dots.appendChild(h('i'));
        w.appendChild(dots);
        stage(w);
      });
      tl.wait(1700);
      tl.run(function() {
        var box = h('div', 'vs-split');
        var sc = h('div', 'vs-card vs-script');
        sc.appendChild(h('div', 'vs-cardk', 'Script · English · about 60 seconds'));
        st.paras = d.script.map(function(t) {
          var p = h('p', t === '[...]' ? 'cut' : '', t);
          sc.appendChild(p);
          return p;
        });
        var fx = h('div', 'vs-card');
        fx.appendChild(h('div', 'vs-cardk', 'Facts it may use · each with a source'));
        st.facts = d.facts.map(function(f) {
          var el = h('div', 'vs-fact');
          el.appendChild(h('div', '', f.claim));
          el.appendChild(h('em', '', '✓ ' + f.source));
          fx.appendChild(el);
          return el;
        });
        box.appendChild(sc);
        box.appendChild(fx);
        var col = h('div', 'vs-split-wrap');
        col.style.cssText = 'display:flex;flex-direction:column;flex:1;min-height:0;';
        box.style.flex = '1';
        col.appendChild(box);
        st.gate = h('div', 'vs-gate');
        st.gate.appendChild(h('span', '', 'Nothing is voiced, rendered or posted until an approver signs off.'));
        st.gbtn = h('div', 'vs-btn sm', 'Approve script');
        st.gate.appendChild(st.gbtn);
        st.gate.style.visibility = 'hidden';
        col.appendChild(st.gate);
        stage(col);
      });
      d.script.forEach(function(t, i) {
        tl.wait(550);
        tl.run(function() {
          if (st.paras && st.paras[i]) st.paras[i].classList.add('show');
          if (st.facts && st.facts[i]) st.facts[i].classList.add('show');
        });
      });
      tl.wait(500);
      tl.run(function() { setStatus('review'); st.gate.style.visibility = 'visible'; st.gate.classList.add('demo-fade-in'); });
      tl.wait(1800);
      tl.run(function() { press(st.gbtn); });
      tl.wait(500);
      tl.run(function() { st.gate.classList.add('ok'); st.gbtn.textContent = '✓ Approved'; setStatus('sapp'); });
      tl.wait(1100);

      // 3. voice
      tl.run(function() {
        setStep(2);
        var v = h('div', 'vs-voice');
        st.wave = h('div', 'vs-wave');
        for (var i = 0; i < 34; i++) {
          var b = h('i');
          b.style.animationDelay = ((i * 83) % 1100) + 'ms';
          st.wave.appendChild(b);
        }
        v.appendChild(st.wave);
        v.appendChild(h('div', 'vs-note', "Voicing the approved script with Narges's own cloned voice, created with her consent."));
        st.vok = h('div', 'vs-ok', '✓ Voice checked and approved');
        v.appendChild(st.vok);
        stage(v);
      });
      tl.wait(3000);
      tl.run(function() { st.wave.classList.add('still'); st.vok.classList.add('show'); setStatus('voiced'); });
      tl.wait(1100);

      // 4. video: render, then review + approval
      tl.run(function() {
        setStep(3);
        setStatus('rendering');
        var c = h('div');
        c.style.cssText = 'flex:1;display:flex;flex-direction:column;justify-content:center;';
        c.appendChild(h('div', 'ev-q', 'Rendering the video…'));
        var p = h('div', 'ev-prog');
        p.style.width = '100%';
        var tr = h('div', 'ev-track');
        var bar = h('i');
        bar.style.transition = 'width 3.4s linear';
        tr.appendChild(bar);
        p.appendChild(tr);
        st.lines = h('div', 'ev-lines');
        ['Placing Narges in the chosen setting', 'Syncing her voice and lips', 'Adding captions, vertical 9:16'].forEach(function(x) { st.lines.appendChild(h('div', '', '✓ ' + x)); });
        p.appendChild(st.lines);
        c.appendChild(p);
        stage(c);
        run.ids.push(setTimeout(function() { bar.style.width = '100%'; }, 40));
      });
      [600, 1100, 1100].forEach(function(w, i) {
        tl.wait(w);
        tl.run(function() { if (st.lines && st.lines.children[i]) st.lines.children[i].classList.add('show'); });
      });
      tl.wait(900);
      tl.run(function() {
        setStatus('vreview');
        var r = h('div', 'vs-review');
        var ph = h('div', 'vs-phone');
        ph.appendChild(h('div', 'ai', 'AI-GENERATED'));
        ph.appendChild(svgEl('<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/></svg>'));
        ph.appendChild(h('div', 'cap', "Kanata is Ottawa's tech corridor,"));
        var col = h('div', 'vs-rcol');
        col.appendChild(h('div', 'ev-q', 'Video ready for review'));
        col.firstChild.style.textAlign = 'left';
        col.appendChild(h('div', 'vs-line', 'Vertical 9:16 · captions on · AI-generated label baked in'));
        col.appendChild(h('div', 'vs-line', "Watch it through, then approve — or send it back."));
        st.vgate = h('div', 'vs-gate');
        st.vgate.appendChild(h('span', '', 'Waiting for an approver'));
        st.vbtn = h('div', 'vs-btn sm', 'Approve video');
        st.vgate.appendChild(st.vbtn);
        col.appendChild(st.vgate);
        r.appendChild(ph);
        r.appendChild(col);
        stage(r);
      });
      tl.wait(2200);
      tl.run(function() { press(st.vbtn); });
      tl.wait(500);
      tl.run(function() { st.vgate.classList.add('ok'); st.vgate.firstChild.textContent = 'Approved'; st.vbtn.textContent = '✓ Approved'; setStatus('vapp'); });
      tl.wait(1200);

      // 5. publish
      tl.run(function() {
        setStep(4);
        var box = h('div', 'vs-pub');
        var l = h('div', 'vs-card');
        l.appendChild(h('div', 'vs-cardk', 'YouTube · Short'));
        function row(k, v) { var r = h('div', 'vs-row'); r.appendChild(h('b', '', k)); r.appendChild(h('span', '', v)); l.appendChild(r); }
        row('Title', d.title);
        row('Description starts with', d.disclosure);
        row('Caption', d.caption);
        var tr = h('div', 'vs-row');
        tr.appendChild(h('b', '', 'Hashtags'));
        var tg = h('div', 'vs-tags');
        d.hashtags.forEach(function(x) { tg.appendChild(h('span', '', '#' + x)); });
        tr.appendChild(tg);
        l.appendChild(tr);
        var rt = h('div', 'vs-card');
        rt.appendChild(h('div', 'vs-cardk', 'Before it goes out'));
        st.checks = ['Marked as AI-generated on YouTube', 'Disclosure line added to the description', 'Script, voice and video approvals on file'].map(function(x) {
          var c = h('div', 'vs-check', x);
          rt.appendChild(c);
          return c;
        });
        st.pbtn = h('div', 'vs-btn sm', 'Publish now');
        st.pbtn.style.cssText = 'display:inline-block;margin-top:.9em;';
        rt.appendChild(st.pbtn);
        st.live = h('div', 'vs-live', 'Published · ' + d.url);
        rt.appendChild(st.live);
        box.appendChild(l);
        box.appendChild(rt);
        stage(box);
      });
      [0, 1, 2].forEach(function(i) {
        tl.wait(650);
        tl.run(function() { if (st.checks && st.checks[i]) st.checks[i].classList.add('show'); });
      });
      tl.wait(1300);
      tl.run(function() { press(st.pbtn); });
      tl.wait(700);
      tl.run(function() { setStep(5); setStatus('pub'); st.pbtn.textContent = '✓ Published'; st.live.classList.add('show'); });
      tl.wait(6500);
      return { reset: reset, tl: tl };
    }

"""
rep("    function stop(slide) {\n      var run = runs[slide.getAttribute('data-demo')];", js + "    function stop(slide) {\n      var run = runs[slide.getAttribute('data-demo')];")
rep("    register('search', buildSearch);\n", "    register('search', buildSearch);\n    register('video', buildVideo);\n")

# ---------- 5. counts ----------
rep('id="deckTotal">15<', 'id="deckTotal">16<')
rep('id="ssCount">1 / 15<', 'id="ssCount">1 / 16<')

# ---------- 6. deck content ----------
rep('''      d: "Inside the CRM, an AI assistant drafts replies, summarizes inquiries, and helps the team respond faster — AI working behind the scenes, not just customer-facing."
    }
  ];''', '''      d: "Inside the CRM, an AI assistant drafts replies, summarizes inquiries, and helps the team respond faster — AI working behind the scenes, not just customer-facing."
    },
    {
      wide: true,
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="#4fa7b8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="14" height="12" rx="2"/><path d="M22 8l-6 4 6 4z"/></svg>`,
      h: "AI Video Studio",
      d: "Turns a topic into a finished, published video in the agent's own likeness and voice. The studio writes the script from verified facts, then voices and renders it — and the agent approves the script, the voice and the final video before anything is posted. Created with the agent's consent and labelled as AI-generated. Built and used at Ottawa Ideal Homes; its first video went live on YouTube on October 20, 2026. Watch it work in the demo at the end of this deck."
    }
  ];''')
rep('''<div class="deck-ai-card deck-reveal">''', '''<div class="deck-ai-card deck-reveal${c.wide ? " wide" : ""}">''')
rep('{ n: "08", h: "AI Tools for Real Estate", d: "AI concierges and assistants, around the clock." },',
    '{ n: "08", h: "AI Tools for Real Estate", d: "AI concierges and assistants, around the clock." },\n        { n: "12", h: "AI Video Studio", d: "Scripts, voice and video in your own likeness, approved by you first." },')
rep("          <p>An AI-powered home valuation assistant, a custom CRM and admin hub,", "          <p>An AI-powered home valuation assistant, an AI video studio, a custom CRM and admin hub,")
rep("Website, CRM, MLS data, marketing, and AI, run by one accountable team built exclusively for Canadian real estate.",
    "Website, CRM, MLS data, marketing, AI, and video, run by one accountable team built exclusively for Canadian real estate.")

open(P, "w", encoding="utf-8").write(s)
print("patched OK")
