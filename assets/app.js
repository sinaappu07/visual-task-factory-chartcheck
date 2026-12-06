/* ChartCheck app: scroll choreography, Lab, pinned pipeline, Play, Model Arena, Findings, Mutation lab. */
(function () {
  'use strict';
  var CC = window.CC, CH = window.CCChart, DATA = window.CC_DATA || { manifest: [], findings: [], mutation: null, samples: [] };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var RM = document.documentElement.classList.contains('rm');
  var root = document.documentElement;
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.remove('on'); }, 2200); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  var TYPE_NAME = { bar: 'Bar', line: 'Line', pie: 'Pie', stacked: 'Stacked' };

  /* ===================== theme ===================== */
  var themeCharts = [];
  function applyTheme() { themeCharts.forEach(function (c) { c.redraw(); }); }
  function setMode(m) {
    lsSet('cc-mode', m);
    var eff = m === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : m;
    root.setAttribute('data-mode', eff);
    $$('#modeSeg button').forEach(function (b) { b.classList.toggle('on', b.dataset.m === m); });
    $('meta[name=theme-color]').setAttribute('content', eff === 'dark' ? '#07070d' : '#fbf7f0');
    setTimeout(applyTheme, 30);
  }
  function setPal(p) { lsSet('cc-pal', p); root.setAttribute('data-pal', p); $$('#palRow .dot').forEach(function (d) { d.classList.toggle('on', d.dataset.p === p); }); setTimeout(applyTheme, 30); }
  $('#modeBtn').addEventListener('click', function () { setMode(root.getAttribute('data-mode') === 'dark' ? 'light' : 'dark'); });
  $('#palBtn').addEventListener('click', function (e) { e.stopPropagation(); var o = $('#palPop').classList.toggle('open'); this.setAttribute('aria-expanded', o); });
  document.addEventListener('click', function (e) { if (!e.target.closest('#palPop')) $('#palPop').classList.remove('open'); });
  $$('#modeSeg button').forEach(function (b) { b.addEventListener('click', function () { setMode(b.dataset.m); }); });
  $$('#palRow .dot').forEach(function (d) { d.addEventListener('click', function () { setPal(d.dataset.p); }); });
  setMode(lsGet('cc-mode', 'dark')); setPal(lsGet('cc-pal', 'aurora'));
  $('#burger').addEventListener('click', function () { $('#navlinks').classList.toggle('open'); });
  $$('#navlinks a').forEach(function (a) { a.addEventListener('click', function () { $('#navlinks').classList.remove('open'); }); });

  /* ===================== scroll engine ===================== */
  var raf = 0;
  var progressEl = $('#progress'), nav = $('#nav');
  function onScroll() {
    var h = document.documentElement.scrollHeight - innerHeight;
    progressEl.style.transform = 'scaleX(' + (h > 0 ? scrollY / h : 0) + ')';
    nav.classList.toggle('scrolled', scrollY > 30);
    wordScroll(); pipeScroll();
    $$('[data-parallax]').forEach(function (e) { e.style.transform = 'translateY(' + (scrollY * parseFloat(e.dataset.parallax)) + 'px)'; });
  }
  addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; onScroll(); }); }, { passive: true });
  addEventListener('resize', onScroll);

  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  function watchReveals(scope) { $$('.rv:not(.in)', scope).forEach(function (n) { if (RM) n.classList.add('in'); else io.observe(n); }); }
  watchReveals();

  /* count-up */
  var cio = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return; cio.unobserve(e.target);
      var end = parseFloat(e.target.dataset.count), suf = e.target.dataset.suffix || '', t0 = performance.now();
      (function step(now) { var p = Math.min(1, (now - t0) / 1400), v = end * (1 - Math.pow(1 - p, 3)); e.target.textContent = Math.round(v) + suf; if (p < 1) requestAnimationFrame(step); })(t0);
    });
  });
  $$('[data-count]').forEach(function (n) { cio.observe(n); });
  if (DATA.mutation) { var ms = $('#statMut'); ms.dataset.count = Math.round(DATA.mutation.score * 100); }

  /* word-by-word scroll reveal */
  var wlWords = [];
  (function () {
    var text = 'Multimodal AI can describe a photo, but can it read a bar chart without guessing? Most benchmarks are frozen, hand-labelled and quietly leaked. We built a factory that makes a fresh chart, a fresh question and a proven answer, every single time.';
    var hl = { 'bar': 1, 'chart': 1, 'fresh': 1, 'proven': 1, 'factory': 1, 'guessing': 1, 'leaked': 1 };
    var wrap = $('#wl');
    text.split(' ').forEach(function (w, i) {
      var s = el('span', hl[w.toLowerCase().replace(/[^a-z]/g, '')] ? 'hl' : '', esc(w) + ' ');
      wrap.appendChild(s); wlWords.push(s);
    });
  })();
  function wordScroll() {
    var r = $('#wl').getBoundingClientRect(), vh = innerHeight;
    var p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.4)));
    var n = Math.floor(p * wlWords.length * 1.15);
    wlWords.forEach(function (w, i) { w.classList.toggle('on', RM || i < n); });
  }

  /* cursor glow + spotlight + magnetic + ripple + hero tilt */
  var glow = $('#glow'), fine = matchMedia('(pointer: fine)').matches;
  if (fine && !RM) {
    addEventListener('pointermove', function (e) { glow.classList.add('on'); glow.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)'; }, { passive: true });
    document.addEventListener('pointerleave', function () { glow.classList.remove('on'); });
  }
  function spotInit(scope) {
    $$('.spot', scope).forEach(function (n) {
      if (n.dataset.spot) return; n.dataset.spot = 1;
      var set = function (e) { var r = n.getBoundingClientRect(); n.style.setProperty('--mx', (e.clientX - r.left) + 'px'); n.style.setProperty('--my', (e.clientY - r.top) + 'px'); };
      n.addEventListener('pointermove', set);
      n.addEventListener('pointerdown', function (e) { set(e); n.classList.add('touched'); setTimeout(function () { n.classList.remove('touched'); }, 700); });
    });
  }
  spotInit();
  function magneticInit(scope) {
    if (!fine || RM) return;
    $$('.magnetic', scope).forEach(function (b) {
      if (b.dataset.mag) return; b.dataset.mag = 1;
      b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); b.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * .22) + 'px,' + ((e.clientY - r.top - r.height / 2) * .3) + 'px)'; });
      b.addEventListener('pointerleave', function () { b.style.transform = ''; });
    });
  }
  magneticInit();
  document.addEventListener('pointerdown', function (e) {
    var b = e.target.closest('.btn'); if (!b) return;
    var r = b.getBoundingClientRect(), s = Math.max(r.width, r.height), d = el('span', 'ripple');
    d.style.cssText = 'width:' + s + 'px;height:' + s + 'px;left:' + (e.clientX - r.left - s / 2) + 'px;top:' + (e.clientY - r.top - s / 2) + 'px';
    b.appendChild(d); setTimeout(function () { d.remove(); }, 750);
  });
  var hc = $('#heroCard');
  if (fine && !RM) {
    hc.addEventListener('pointermove', function (e) { var r = hc.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; hc.style.transform = 'perspective(900px) rotateY(' + (x * 9) + 'deg) rotateX(' + (-y * 9) + 'deg)'; });
    hc.addEventListener('pointerleave', function () { hc.style.transform = ''; });
  }
  setTimeout(function () { $('#h1').classList.add('lit'); }, 1500);

  /* marquee */
  (function () {
    var words = ['Fresh every seed', 'Answers from numbers', 'Verified twice', 'Bar', 'Line', 'Pie', 'Stacked', 'Truncated axes', 'Similar colours', 'No value labels', 'Mutation tested', 'Deterministic grader', 'Harbor-style export'];
    var h = ''; for (var k = 0; k < 2; k++) words.forEach(function (w) { h += '<span>' + w + '</span>'; });
    $('#marq').innerHTML = h;
  })();

  /* copy buttons */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy-target]'); if (!b) return;
    var t = $('#' + b.dataset.copyTarget).textContent;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Copied'); }, function () { toast('Select and copy manually'); });
  });

  /* tooltip */
  var tip = $('#tip');
  function showTip(html, x, y) { tip.innerHTML = html; tip.style.left = x + 'px'; tip.style.top = y + 'px'; tip.classList.add('on'); }
  function hideTip() { tip.classList.remove('on'); }
  function chartHover(s, e) {
    if (!s) return hideTip();
    var extra = s.k === 'wedge' ? ' · ' + Math.round(s.v / (this_total(s)) * 100) + '%' : '';
    showTip('<b>' + esc(s.label) + (s.sname ? ' · ' + esc(s.sname) : '') + '</b> ' + s.v + extra, e.clientX, e.clientY);
  }
  var lastTotal = 1; function this_total() { return lastTotal; }

  /* ===================== hero chart ===================== */
  var heroSpec = CC.makeSpec(2026, 'bar', 'easy');
  var heroChart = CH.create($('#heroCanvas'), { interactive: true, ratio: 0.58, onHover: function (s, e) { lastTotal = 1; if (!s) return hideTip(); showTip('<b>' + esc(s.label) + '</b> ' + s.v, e.clientX, e.clientY); } });
  themeCharts.push(heroChart);
  var heroIO = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { heroChart.set(heroSpec); heroIO.disconnect(); } });
  heroIO.observe($('#heroCanvas'));
  (function () {
    var q = $('#hcQ'), keyed = heroSpec.questions.slice(0, 3);
    keyed.forEach(function (qq, i) {
      var d = el('div', 'chip-q'); d.style.setProperty('--d', (1.6 + i * 0.35) + 's');
      d.innerHTML = '<span>' + esc(qq.text.length > 56 ? qq.text.slice(0, 54) + '…' : qq.text) + '</span><b>✓ ' + esc(qq.answer) + '</b>'; q.appendChild(d);
    });
  })();

  /* ===================== LAB ===================== */
  var lab = { type: 'bar', diff: 'easy', seed: 2026, over: {}, spec: null, answers: {} };
  var labChart = CH.create($('#labCanvas'), { ratio: 0.62, onHover: function (s, e) {
    if (!s) return hideTip();
    lastTotal = lab.spec && lab.spec.series[0] ? lab.spec.series[0].values.reduce(function (a, b) { return a + b; }, 0) : 1;
    var extra = s.k === 'wedge' ? ' · ' + Math.round(s.v / lastTotal * 100) + '%' : '';
    showTip('<b>' + esc(s.label) + (s.sname ? ' · ' + esc(s.sname) : '') + '</b> ' + s.v + ' ' + esc(lab.spec.unit) + extra, e.clientX, e.clientY);
  } });
  themeCharts.push(labChart);

  function segs(host, items, cur, cb) {
    host.innerHTML = '';
    items.forEach(function (it) { var b = el('button', it.v === cur ? 'on' : '', it.t); b.type = 'button'; b.addEventListener('click', function () { $$('button', host).forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); cb(it.v); }); host.appendChild(b); });
  }
  segs($('#labType'), CC.CHART_TYPES.map(function (t) { return { v: t, t: TYPE_NAME[t] }; }), lab.type, function (v) { lab.type = v; labBuild(); });
  segs($('#labDiff'), CC.DIFFICULTIES.map(function (t) { return { v: t, t: t[0].toUpperCase() + t.slice(1) }; }), lab.diff, function (v) { lab.diff = v; labBuild(); });

  var KNOBS = [['value_labels', 'Value labels'], ['gridlines', 'Gridlines'], ['rotate_labels', 'Rotated labels'], ['similar_colors', 'Similar colours'], ['truncated_axis', 'Truncated axis']];
  function labBuild(keepOver) {
    lab.seed = Math.max(0, Math.min(4294967295, parseInt($('#seedIn').value, 10) || 0));
    lab.spec = CC.makeSpec(lab.seed, lab.type, lab.diff);
    if (!keepOver) lab.over = {};
    lab.answers = {};
    knobsUI(); labDraw(true); questionsUI(); jsonUI(); badgesUI();
  }
  function knobsUI() {
    var host = $('#labKnobs'); host.innerHTML = '';
    KNOBS.forEach(function (k) {
      var key = k[0], on = key in lab.over ? lab.over[key] : lab.spec.knobs[key];
      var can = !(key === 'truncated_axis' && (lab.type === 'pie' || lab.type === 'stacked')) && !(key === 'gridlines' && lab.type === 'pie') && !(key === 'rotate_labels' && lab.type === 'pie');
      var b = el('button', 'tg' + (on ? ' on' : ''), '<i></i>' + k[1]); b.type = 'button'; if (!can) b.disabled = true;
      b.addEventListener('click', function () { lab.over[key] = !(key in lab.over ? lab.over[key] : lab.spec.knobs[key]); knobsUI(); labDraw(false); badgesUI(); });
      host.appendChild(b);
    });
  }
  function labDraw(anim) { labChart.set(lab.spec, { over: lab.over, animate: anim }); }
  function jsonUI() {
    var s = lab.spec, slim = { id: s.id, chart_type: s.chart_type, difficulty: s.difficulty, domain: s.domain, labels: s.labels, series: s.series, axis: s.axis, knobs: s.knobs, questions: s.questions.map(function (q) { return { id: q.id, type: q.type, text: q.text, answer: q.answer, tolerance: q.tolerance }; }) };
    $('#labJson').textContent = JSON.stringify(slim, null, 1);
    $('#reproCmd').textContent = 'python -c "import json;from chartcheck.spec import make_spec;print(json.dumps(make_spec(' + s.seed + ",'" + s.chart_type + "','" + s.difficulty + '\'),indent=1))"';
  }
  function badgesUI() {
    var s = lab.spec, host = $('#labBadges'); host.innerHTML = '';
    var bad = CC.verifySpec(s), exRead = labChart.readBack ? labChart.readBack() : null;
    var okSpec = bad.length === 0, okRender = true;
    if (exRead) okRender = CC.verifyRender(s, exRead).length === 0;
    [['Spec verified', okSpec], ['Render verified', okRender]].forEach(function (b) { host.appendChild(el('span', 'badge ' + (b[1] ? 'ok' : ''), (b[1] ? '✓ ' : '✕ ') + b[0])); });
    host.appendChild(el('span', 'badge', s.knobs.n + ' marks'));
    host.appendChild(el('span', 'badge', s.domain));
    host.appendChild(el('span', 'badge', 'hash ' + CC.hashSpec(s)));
  }
  function questionsUI() {
    var host = $('#qlist'); host.innerHTML = '';
    lab.spec.questions.forEach(function (q, qi) {
      var box = el('div', 'q'); box.dataset.id = q.id;
      box.innerHTML = '<div class="qt"><small>Q' + (qi + 1) + '</small><span>' + esc(q.text) + '</span></div>';
      var area = el('div'), res = el('div', 'qres');
      if (q.answer_type === 'number') {
        var row = el('div', 'qrow'), inp = el('input'); inp.type = 'number'; inp.placeholder = 'number'; inp.inputMode = 'numeric';
        var go = el('button', 'btn ghost sm', 'Check'); go.type = 'button';
        go.addEventListener('click', function () { checkQ(q, box, res, 'ANSWER: ' + inp.value); });
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go.click(); });
        row.appendChild(inp); row.appendChild(go); area.appendChild(row);
      } else {
        var o = el('div', 'opts');
        q.choices.forEach(function (c) {
          var b = el('button', 'opt', esc(c)); b.type = 'button';
          b.addEventListener('click', function () { $$('.opt', o).forEach(function (x) { x.classList.remove('sel'); }); b.classList.add('sel'); checkQ(q, box, res, 'ANSWER: ' + c); });
          o.appendChild(b);
        }); area.appendChild(o);
      }
      box.appendChild(area); box.appendChild(res); host.appendChild(box);
    });
  }
  function checkQ(q, box, res, resp) {
    var g = CC.grade(q, resp), ok = g.correct;
    box.classList.remove('right', 'wrong'); void box.offsetWidth; box.classList.add(ok ? 'right' : 'wrong');
    res.classList.add('on');
    res.innerHTML = (ok ? '<span class="tag ok">✓ Correct</span> ' : '<span class="tag no">✕ Not quite</span> ') + 'Verified answer: <b>' + esc(q.answer) + '</b>' + (q.answer_type === 'number' ? ' (tolerance ±' + q.tolerance + ')' : '') + '<div class="note" style="margin-top:4px">Grader: ' + esc(g.reason) + '</div>';
    if (q.answer_type === 'label') $$('.opt', box).forEach(function (o) { if (o.textContent === q.answer) o.classList.add('key'); });
  }
  $('#revealAll').addEventListener('click', function () { lab.spec.questions.forEach(function (q) { var box = $('.q[data-id=' + q.id + ']'); var res = $('.qres', box); res.classList.add('on'); res.innerHTML = '<span class="tag ok">Key</span> <b>' + esc(q.answer) + '</b>' + (q.answer_type === 'number' ? ' (±' + q.tolerance + ')' : ''); if (q.answer_type === 'label') $$('.opt', box).forEach(function (o) { o.classList.toggle('key', o.textContent === q.answer); }); }); });
  $('#resetQ').addEventListener('click', questionsUI);
  $('#seedIn').addEventListener('change', function () { labBuild(); });
  $('#seedPrev').addEventListener('click', function () { $('#seedIn').value = Math.max(0, +$('#seedIn').value - 1); labBuild(); });
  $('#seedNext').addEventListener('click', function () { $('#seedIn').value = +$('#seedIn').value + 1; labBuild(); });
  $('#seedRnd').addEventListener('click', function () { $('#seedIn').value = Math.floor(Math.random() * 99999); labBuild(); });
  $('#labReplay').addEventListener('click', function () { labChart.replay(); });
  $('#labModel').addEventListener('click', function () { $('#modelImg').src = CH.toPNG(lab.spec, lab.over); $('#modelDlg').showModal(); });
  $('#modelClose').addEventListener('click', function () { $('#modelDlg').close(); });
  /* badges need the chart drawn first (geometry exists after set) - already true as set() builds geometry synchronously */
  labBuild();

  /* ===================== PINNED PIPELINE ===================== */
  var pipeSpec = CC.makeSpec(31, 'bar', 'medium');
  var pvChart = CH.create($('#pvCanvas'), { interactive: false, fixedHeight: true });
  themeCharts.push(pvChart);
  var pv = { cur: -1, broken: false };
  var stepsLi = $$('#steps li'), pvs = $$('.pv');
  (function () {
    var chips = $('#pvChips');
    pipeSpec.series[0].values.forEach(function (v, i) { var c = el('span', '', pipeSpec.labels[i] + ' = ' + v); c.style.setProperty('--i', i); chips.appendChild(c); });
    $('#pvSeed').textContent = pipeSpec.seed;
    var q = pipeSpec.questions[0];
    var lines = ['{', '  <span class="k">"id"</span>: <span class="s">"' + pipeSpec.id + '"</span>,', '  <span class="k">"labels"</span>: ' + JSON.stringify(pipeSpec.labels.slice(0, 4)).replace(/"([^"]+)"/g, '<span class="s">"$1"</span>').replace(']', ', …]') + ',', '  <span class="k">"values"</span>: [' + pipeSpec.series[0].values.slice(0, 5).map(function (n) { return '<span class="n">' + n + '</span>'; }).join(', ') + ', …],', '  <span class="k">"axis"</span>: { <span class="k">"min"</span>: <span class="n">' + pipeSpec.axis.min + '</span>, <span class="k">"max"</span>: <span class="n">' + pipeSpec.axis.max + '</span>, <span class="k">"truncated"</span>: <span class="n">' + pipeSpec.axis.truncated + '</span> },', '  <span class="k">"questions"</span>: [{', '    <span class="k">"text"</span>: <span class="s">"' + esc(q.text) + '"</span>,', '    <span class="k">"answer"</span>: <span class="s">"' + esc(q.answer) + '"</span>   <span class="c">// from the numbers</span>', '  }, …]', '}'];
    $('#pvCode').innerHTML = lines.map(function (l, i) { return '<span class="ln" style="--i:' + i + '">' + l + '</span>'; }).join('');
    $('#pvThumb').src = CH.toPNG(pipeSpec);
    $('#pvPrompt').textContent = q.text + ' Finish with a line "ANSWER: …".';
  })();
  function verifyUI() {
    var spec = JSON.parse(JSON.stringify(pipeSpec));
    if (pv.broken) { var q0 = spec.questions[0]; q0.answer = spec.labels.filter(function (l) { return l !== q0.answer; })[0]; }
    var bad1 = CC.verifySpec(spec), ex = CH.readBack(CH.buildGeom(600, 400, pipeSpec, CH.resolveView(pipeSpec), CH.applyFault(pipeSpec, null))), bad2 = CC.verifyRender(spec, ex);
    var host = $('#pvVerify'); host.innerHTML = '';
    function row(t, ok, d) { host.appendChild(el('div', 'vrow' + (ok ? '' : ' bad'), '<span>' + t + '<div class="note">' + d + '</div></span><span class="tick">' + (ok ? '✓ pass' : '✕ REJECTED') + '</span>')); }
    row('Check 1 · independent recompute', !bad1.length, bad1.length ? esc(bad1[0]) : 'Answers re-derived by sorting, matching the key.');
    row('Check 2 · read back from the picture', !bad2.length, bad2.length ? esc(bad2[0]) : 'Bar heights read from the drawn geometry imply the same answers.');
    row('Task status', !bad1.length && !bad2.length, !bad1.length && !bad2.length ? 'Accepted into the task set.' : 'This task would never reach a model.');
  }
  $('#pvBreak').addEventListener('click', function () { pv.broken = true; verifyUI(); });
  $('#pvFix').addEventListener('click', function () { pv.broken = false; verifyUI(); });
  function typeInto(node, text, speed) { clearInterval(node._t); node.textContent = ''; var i = 0; node.classList.add('type-cursor'); node._t = setInterval(function () { node.textContent = text.slice(0, ++i); if (i >= text.length) { clearInterval(node._t); } }, speed || 16); }
  function gradeUI() {
    var host = $('#pvGrade'); host.innerHTML = '';
    var q = pipeSpec.questions[0], tries = [['ANSWER: ' + q.answer, 'exact reply'], ['It is ' + q.answer.toUpperCase() + '.\nANSWER: ' + q.answer.toUpperCase() + '.', 'verbose and shouting'], ['ANSWER: ' + pipeSpec.labels.filter(function (l) { return l !== q.answer; })[0], 'wrong label'], ['I think ' + pipeSpec.labels.slice(0, 3).join(' or '), 'hedging between labels']];
    tries.forEach(function (t, i) { var g = CC.grade(q, t[0]); var r = el('div', 'vrow' + (g.correct ? '' : ' bad'), '<span><b>' + esc(t[1]) + '</b><div class="note">' + esc(g.reason) + '</div></span><span class="tick">' + (g.correct ? '✓ correct' : '✕ incorrect') + '</span>'); r.style.opacity = 0; r.style.animation = 'chipIn .5s var(--ease) forwards'; r.style.animationDelay = (i * 160 + 100) + 'ms'; host.appendChild(r); });
  }
  function enterStep(i) {
    if (i === pv.cur) return; pv.cur = i;
    stepsLi.forEach(function (li, k) { li.classList.toggle('on', k === i); li.classList.toggle('done', k < i); });
    pvs.forEach(function (p, k) { p.classList.toggle('on', k === i); });
    if (i === 2) pvChart.set(pipeSpec);
    if (i === 3) verifyUI();
    if (i === 4) typeInto($('#pvReply'), 'Looking at the bars, ' + pipeSpec.questions[0].answer + ' is the tallest.\nANSWER: ' + pipeSpec.questions[0].answer, 18);
    if (i === 5) gradeUI();
  }
  stepsLi.forEach(function (li, i) { li.addEventListener('click', function () { var sec = $('#pipeline'), total = sec.offsetHeight - innerHeight, top = sec.offsetTop + total * ((i + 0.5) / 6); scrollTo({ top: top, behavior: RM ? 'auto' : 'smooth' }); }); });
  function pipeScroll() {
    var sec = $('#pipeline'), r = sec.getBoundingClientRect(), total = sec.offsetHeight - innerHeight;
    var p = Math.min(1, Math.max(0, -r.top / total));
    $('#steps').style.setProperty('--p', p);
    if (r.top < innerHeight && r.bottom > 0) enterStep(Math.min(5, Math.floor(p * 6)));
  }

  /* ===================== PLAY ===================== */
  var play = { mode: 'zen', round: 0, score: 0, streak: 0, best: 0, spec: null, qi: 0, locked: false, results: [], timer: 0, tl: 0, order: [] };
  var playChart = CH.create($('#playCanvas'), { ratio: 0.62, interactive: true, onHover: function (s, e) { if (!s) return hideTip(); showTip('<b>' + esc(s.label) + '</b>', e.clientX, e.clientY); } });
  themeCharts.push(playChart);
  $$('#modeCards .mode-card').forEach(function (c) { c.addEventListener('click', function () { $$('#modeCards .mode-card').forEach(function (x) { x.classList.remove('on'); }); c.classList.add('on'); play.mode = c.dataset.mode; }); });
  $('#playGo').addEventListener('click', playStart); $('#playAgain').addEventListener('click', playStart);
  $('#hudLevel').textContent = 'easy';
  function playStart() {
    play.round = 0; play.score = 0; play.streak = 0; play.best = 0; play.results = []; play.base = Math.floor(Math.random() * 90000) + 1000;
    $('#playStart').hidden = true; $('#playEnd').hidden = true; $('#playGame').hidden = false; $('#timerWrap').style.visibility = play.mode === 'blitz' ? 'visible' : 'hidden';
    playRound();
  }
  function levelFor(r) { return r < 3 ? 'easy' : r < 7 ? 'medium' : 'hard'; }
  function playRound() {
    play.locked = false; clearInterval(play.timer);
    var r = play.round, ct = CC.CHART_TYPES[(play.base + r) % 4], lvl = levelFor(r);
    play.spec = CC.makeSpec(play.base + r * 7, ct, lvl);
    var qidx = (r * 3 + play.base) % 5; if (play.spec.questions[qidx].answer_type === 'number' && r % 2 === 0) qidx = (qidx + 1) % 5;
    play.q = play.spec.questions[qidx];
    $('#hudRound').textContent = (r + 1) + '/10'; $('#hudScore').textContent = play.score; $('#hudStreak').textContent = play.streak; $('#hudLevel').textContent = lvl + ' · ' + TYPE_NAME[ct];
    $('#playQ').textContent = play.q.text; $('#playFb').innerHTML = ''; $('#playNext').hidden = true;
    var host = $('#playAns'); host.innerHTML = '';
    if (play.q.answer_type === 'number') {
      var row = el('div', 'qrow'), inp = el('input'); inp.type = 'number'; inp.placeholder = 'your estimate'; inp.inputMode = 'numeric'; inp.style.flex = 1;
      var go = el('button', 'btn pri sm', 'Lock in'); go.addEventListener('click', function () { if (inp.value !== '') playAnswer('ANSWER: ' + inp.value, null); });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go.click(); });
      row.appendChild(inp); row.appendChild(go); host.appendChild(row); setTimeout(function () { inp.focus({ preventScroll: true }); }, 50);
      host.appendChild(el('div', 'note', 'Tolerance ±' + play.q.tolerance + ' counts as correct.')).style.marginTop = '10px';
    } else {
      var g = el('div', 'ans-grid');
      var choices = play.q.answer_type === 'bool' ? play.q.choices : play.spec.questions[qidx].choices.slice();
      choices.forEach(function (c) { var b = el('button', 'ans', esc(c)); b.type = 'button'; b.addEventListener('click', function () { playAnswer('ANSWER: ' + c, b); }); g.appendChild(b); });
      host.appendChild(g);
    }
    playChart.set(play.spec, { over: { value_labels: levelFor(r) === 'easy' ? true : play.spec.knobs.value_labels } });
    if (play.mode === 'blitz') {
      play.tl = 20; var bar = $('#timerBar'); bar.style.transition = 'none'; bar.style.transform = 'scaleX(1)'; void bar.offsetWidth; bar.style.transition = 'transform 20s linear'; bar.style.transform = 'scaleX(0)';
      play.start = performance.now();
      play.timer = setInterval(function () { if (performance.now() - play.start >= 20000) { clearInterval(play.timer); playAnswer('ANSWER: ', null, true); } }, 200);
    }
  }
  function playAnswer(resp, btn, timeout) {
    if (play.locked) return; play.locked = true; clearInterval(play.timer);
    var g = CC.grade(play.q, resp), ok = g.correct, secs = (performance.now() - (play.start || performance.now())) / 1000;
    if (ok) { play.streak++; play.best = Math.max(play.best, play.streak); var pts = 100 + Math.min(5, play.streak - 1) * 20 + (play.mode === 'blitz' ? Math.round(Math.max(0, 20 - secs) * 4) : 0); play.score += pts; }
    else play.streak = 0;
    play.results.push({ lvl: play.spec.difficulty, type: play.spec.chart_type, ok: ok });
    $('#hudScore').textContent = play.score; $('#hudStreak').textContent = play.streak;
    $$('#playAns .ans').forEach(function (b) { b.disabled = true; if (b.textContent === String(play.q.answer)) b.classList.add('ok'); });
    if (btn && !ok) btn.classList.add('no');
    $('#playFb').innerHTML = (ok ? '<span class="tag ok">✓ Correct</span> ' : '<span class="tag no">✕ ' + (timeout ? 'Time is up' : 'Not quite') + '</span> ') + 'Answer: <b>' + esc(play.q.answer) + '</b>' + (play.q.answer_type === 'number' ? ' (±' + play.q.tolerance + ')' : '');
    if (ok) burst($('#playCard'), 18);
    if (!ok && play.mode === 'sudden') { setTimeout(playEnd, 1700); return; }
    var nx = $('#playNext'); nx.hidden = false; nx.textContent = play.round >= 9 ? 'See results →' : 'Next chart →';
  }
  $('#playNext').addEventListener('click', function () { play.round++; if (play.round >= 10) playEnd(); else playRound(); });
  function playEnd() {
    clearInterval(play.timer); $('#playGame').hidden = true; $('#playEnd').hidden = false;
    var right = play.results.filter(function (r) { return r.ok; }).length, n = play.results.length;
    var sc = $('#endScore'), t0 = performance.now(), tgt = play.score; (function s(now) { var p = Math.min(1, (now - t0) / 1200); sc.textContent = Math.round(tgt * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(s); })(t0);
    var pct = right / Math.max(1, n);
    $('#endMsg').textContent = right + ' of ' + n + ' right · best streak ' + play.best + '. ' + (pct >= .9 ? 'Sharper than most models.' : pct >= .6 ? 'Solid chart sense. Hard rounds are where it gets slippery.' : 'Charts are trickier than they look. That is exactly the point of this benchmark.');
    var bars = $('#endBars'); bars.innerHTML = '';
    ['easy', 'medium', 'hard'].forEach(function (l) { var rs = play.results.filter(function (r) { return r.lvl === l; }); if (!rs.length) return; var a = rs.filter(function (r) { return r.ok; }).length / rs.length; bars.appendChild(barRow(l, a, a < .6)); });
    burst($('#playCard'), pct >= .6 ? 90 : 20);
  }
  function barRow(label, frac, low, text) { var r = el('div', 'bar-row' + (low ? ' low' : ''), '<span class="t">' + esc(label) + '</span><span class="tr"><i></i></span><b>' + (text || Math.round(frac * 100) + '%') + '</b>'); setTimeout(function () { $('i', r).style.width = Math.round(frac * 100) + '%'; }, 60); return r; }

  /* confetti */
  var parts = [], cv = $('#confetti'), cx = cv.getContext('2d'), cr = 0;
  function burst(host, n) {
    if (RM) return; var r = host.getBoundingClientRect(); cv.width = r.width * 1.5; cv.height = r.height * 1.5;
    var cols = ['--a1', '--a2', '--a3', '--a4', '--a5'].map(function (v) { return getComputedStyle(root).getPropertyValue(v).trim(); });
    for (var i = 0; i < n; i++) parts.push({ x: cv.width / 2, y: cv.height * .55, vx: (Math.random() - .5) * 15, vy: -Math.random() * 15 - 3, g: .38, s: Math.random() * 8 + 4, c: cols[i % 5], a: Math.random() * 6, va: (Math.random() - .5) * .4, life: 1 });
    if (!cr) cr = requestAnimationFrame(confLoop);
  }
  function confLoop() {
    cx.clearRect(0, 0, cv.width, cv.height);
    parts = parts.filter(function (p) { return p.life > 0; });
    parts.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.vy += p.g; p.a += p.va; p.life -= .012; cx.save(); cx.globalAlpha = Math.max(0, p.life); cx.translate(p.x, p.y); cx.rotate(p.a); cx.fillStyle = p.c; cx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); cx.restore(); });
    cr = parts.length ? requestAnimationFrame(confLoop) : 0; if (!cr) cx.clearRect(0, 0, cv.width, cv.height);
  }

  /* ===================== ARENA ===================== */
  var arena = { rows: [], running: false, stop: false };
  var savedKey = lsGet('cc-key', ''); if (savedKey) { $('#apiKey').value = savedKey; $('#remember').checked = true; }
  $('#remember').addEventListener('change', function () { if (!this.checked) lsDel('cc-key'); });
  function setRing(id, frac) { var c = $(id); c.style.strokeDashoffset = 339.3 * (1 - frac); }
  function arenaPrompt(q) {
    var hint = q.answer_type === 'label' ? 'Choose exactly one of: ' + q.choices.join(', ') + '.\n' : q.answer_type === 'bool' ? 'Answer with yes or no.\n' : 'Give a single number (no units).\n';
    return 'You are looking at a chart image. Answer the question using only what the chart shows.\nQuestion: ' + q.text + '\n' + hint + "Think briefly if you need to, then finish with a single line of the form 'ANSWER: <your answer>'.";
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function askModel(key, model, dataUrl, q) {
    var body = JSON.stringify({ model: model, max_tokens: 600, messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: dataUrl.split(',')[1] } }, { type: 'text', text: arenaPrompt(q) }] }] });
    for (var a = 0; a < 5; a++) {
      var res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: body });
      if (res.ok) { var d = await res.json(); return (d.content || []).map(function (b) { return b.text || ''; }).join(''); }
      if ([429, 500, 502, 503, 529].indexOf(res.status) >= 0 && a < 4) { await sleep(1500 * Math.pow(2, a)); continue; }
      var t = ''; try { t = (await res.json()).error.message; } catch (e) {}
      throw new Error('API ' + res.status + (t ? ': ' + t : ''));
    }
  }
  function arenaSpecs() {
    var n = +$('#arenaN').value, d = $('#arenaDiff').value, s0 = parseInt($('#arenaSeed').value, 10) || 5000, out = [];
    for (var i = 0; i < n; i++) { var diff = d === 'mixed' ? CC.DIFFICULTIES[Math.floor(i / 4) % 3 === 0 && n <= 4 ? i % 3 : (i + Math.floor(i / 4)) % 3] : d; out.push(CC.makeSpec(s0 + i, CC.CHART_TYPES[i % 4], diff)); }
    return out;
  }
  async function arenaRun(solver) {
    if (arena.running) return;
    var key = $('#apiKey').value.trim(), model = $('#modelName').value.trim() || 'claude-sonnet-5-5';
    if (solver === 'model' && !/^sk-ant-/.test(key)) { toast('Paste an Anthropic API key first (starts with sk-ant-)'); $('#apiKey').focus(); return; }
    if (solver === 'model') { if ($('#remember').checked) lsSet('cc-key', key); else lsDel('cc-key'); }
    var specs = arenaSpecs(), total = specs.length * 5, done = 0, right = 0, rng = new CC.Rng(99);
    arena.rows = []; arena.running = true; arena.stop = false; arena.name = solver === 'model' ? model : 'free baseline (random guess)';
    $('#arenaBody').innerHTML = ''; $('#arenaRun').disabled = true; $('#arenaFree').disabled = true; $('#arenaStop').hidden = false; $('#dlJson').disabled = true; $('#dlCsv').disabled = true;
    $('#arenaStatus').textContent = 'Running ' + arena.name; setRing('#arenaRing', 0); $('#arenaPct').textContent = '0%';
    outer: for (var si = 0; si < specs.length; si++) {
      var sp = specs[si], png = CH.toPNG(sp);
      for (var qi = 0; qi < sp.questions.length; qi++) {
        if (arena.stop) break outer;
        var q = sp.questions[qi], resp;
        try {
          if (solver === 'model') resp = await askModel(key, model, png, q);
          else { await sleep(35); resp = 'ANSWER: ' + (q.answer_type === 'number' ? rng.int(0, sp.axis ? sp.axis.max : 100) : q.choices[rng.int(0, q.choices.length - 1)]); }
        } catch (e) { $('#arenaStatus').textContent = 'Stopped: ' + e.message; $('#arenaNote').textContent = 'Check the key, the model name and your network, then try again.'; arena.stop = true; break outer; }
        var g = CC.grade(q, resp); done++; if (g.correct) right++;
        arena.rows.push({ task_id: sp.id, chart_type: sp.chart_type, difficulty: sp.difficulty, q_id: q.id, q_type: q.type, truth: q.answer, correct: g.correct, parsed: g.parsed, reason: g.reason, response: (resp || '').slice(0, 700), knobs: sp.knobs });
        var tr = el('tr', 'rowin', '<td>' + esc(TYPE_NAME[sp.chart_type]) + ' · ' + sp.difficulty + '</td><td>' + esc(q.text.length > 46 ? q.text.slice(0, 44) + '…' : q.text) + '</td><td>' + esc(String(g.parsed).slice(0, 26)) + '</td><td>' + esc(q.answer) + '</td><td>' + (g.correct ? '<span class="tag ok">✓</span>' : '<span class="tag no">✕</span>') + '</td>');
        var body = $('#arenaBody'); body.appendChild(tr); body.parentElement.parentElement.scrollTop = 1e6;
        $('#arenaBar').style.width = (done / total * 100) + '%'; var acc = right / done; setRing('#arenaRing', acc); $('#arenaPct').textContent = Math.round(acc * 100) + '%';
        $('#arenaStatus').textContent = done + ' / ' + total + ' graded';
      }
    }
    arena.running = false; $('#arenaRun').disabled = false; $('#arenaFree').disabled = false; $('#arenaStop').hidden = true;
    if (done) { $('#dlJson').disabled = false; $('#dlCsv').disabled = false; if (!arena.stop) { $('#arenaStatus').textContent = 'Done · ' + right + '/' + done + ' correct'; $('#arenaNote').textContent = 'Slice-by-slice results are below. Download the JSON to keep it.'; burst($('#arenaStatus').closest('.panel') || $('#arena'), 0); } renderFindings(); renderLive(); }
  }
  $('#arenaRun').addEventListener('click', function () { arenaRun('model'); });
  $('#arenaFree').addEventListener('click', function () { arenaRun('free'); });
  $('#arenaStop').addEventListener('click', function () { arena.stop = true; });
  function dl(name, text, type) { var a = el('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  $('#dlJson').addEventListener('click', function () { var acc = arena.rows.filter(function (r) { return r.correct; }).length / arena.rows.length; dl('arena-' + arena.name.replace(/[^a-z0-9.-]+/gi, '_') + '.json', JSON.stringify({ solver: arena.name, created: new Date().toISOString(), n: arena.rows.length, accuracy: acc, rows: arena.rows }, null, 1), 'application/json'); });
  $('#dlCsv').addEventListener('click', function () { var h = ['task_id', 'chart_type', 'difficulty', 'q_id', 'q_type', 'truth', 'parsed', 'correct', 'reason']; var lines = [h.join(',')].concat(arena.rows.map(function (r) { return h.map(function (k) { return '"' + String(r[k]).replace(/"/g, '""') + '"'; }).join(','); })); dl('arena.csv', lines.join('\n'), 'text/csv'); });

  /* ===================== FINDINGS ===================== */
  function group(rows, fn) { var o = {}; rows.forEach(function (r) { var k = fn(r); (o[k] = o[k] || { c: 0, t: 0 }); o[k].t++; if (r.correct) o[k].c++; }); return o; }
  function summarizeRows(name, rows) {
    var by = function (fn) { var g = group(rows, fn), o = {}; Object.keys(g).sort().forEach(function (k) { o[k] = { correct: g[k].c, total: g[k].t, accuracy: g[k].c / g[k].t }; }); return o; };
    return { solver: name, n: rows.length, accuracy: rows.filter(function (r) { return r.correct; }).length / Math.max(1, rows.length),
      by_difficulty: by(function (r) { return r.difficulty; }), by_chart: by(function (r) { return r.chart_type; }), by_qtype: by(function (r) { return r.q_type; }),
      by_truncated: by(function (r) { return r.chart_type === 'bar' || r.chart_type === 'line' ? (r.knobs.truncated_axis ? 'truncated axis' : 'zero-based axis') : null; }),
      by_labels: by(function (r) { return r.knobs.value_labels ? 'value labels shown' : 'no value labels'; }), by_colors: by(function (r) { return r.knobs.similar_colors ? 'similar colours' : 'distinct colours'; }) };
  }
  var findings = (DATA.findings || []).slice(), liveSummary = null, curSolver = 0;
  function renderLive() { if (!arena.rows.length) { liveSummary = null; return; } liveSummary = summarizeRows('Your run · ' + arena.name, arena.rows); }
  function allFindings() { return (liveSummary ? [liveSummary] : []).concat(findings); }
  function renderFindings() {
    renderLive(); var list = allFindings(), pills = $('#findPills'), body = $('#findBody');
    pills.innerHTML = '';
    if (!list.length) { body.innerHTML = '<div class="empty">No results yet. Run the pipeline (<code>python -m chartcheck demo</code>) or use the Model Arena above, then results show up here.</div>'; return; }
    if (curSolver >= list.length) curSolver = 0;
    list.forEach(function (s, i) { var b = el('button', i === curSolver ? 'on' : '', esc(s.solver) + ' · ' + Math.round(s.accuracy * 100) + '%'); b.type = 'button'; b.addEventListener('click', function () { curSolver = i; renderFindings(); }); pills.appendChild(b); });
    var s = list[curSolver];
    var dims = [['by_difficulty', 'Difficulty'], ['by_chart', 'Chart type'], ['by_qtype', 'Question type'], ['by_truncated', 'Axis'], ['by_labels', 'Value labels'], ['by_colors', 'Colours']];
    var html = '<div class="find-grid"><div style="text-align:center"><div class="ring"><svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="54"/><circle class="fg" id="findRing" cx="60" cy="60" r="54"/></svg><b>' + Math.round(s.accuracy * 100) + '%</b></div><div class="note" style="margin-top:10px">' + s.n + ' questions<br>' + esc(s.solver) + '</div></div><div class="find-cols">';
    dims.forEach(function (d) { var ent = Object.keys(s[d[0]] || {}).filter(function (k) { return k !== 'null'; }); if (!ent.length) return; html += '<div><h4>' + d[1] + '</h4><div class="stack" data-dim="' + d[0] + '"></div></div>'; });
    html += '</div></div>';
    var weak = [];
    dims.forEach(function (d) { Object.keys(s[d[0]] || {}).forEach(function (k) { var v = s[d[0]][k]; if (k !== 'null' && v.total >= 6) weak.push([v.accuracy, d[1] + ': ' + k, v.correct, v.total]); }); });
    weak.sort(function (a, b) { return a[0] - b[0]; });
    html += '<div class="weak-wrap" style="margin-top:22px"><span class="lbl">Weakest slices</span><div class="weak">' + weak.slice(0, 4).map(function (w) { return '<span>' + esc(w[1]) + ' · ' + w[2] + '/' + w[3] + '</span>'; }).join('') + '</div></div>';
    body.innerHTML = html;
    $$('.stack[data-dim]', body).forEach(function (h) { var m = s[h.dataset.dim]; Object.keys(m).forEach(function (k) { if (k === 'null') return; h.appendChild(barRow(k, m[k].accuracy, m[k].accuracy < .5, Math.round(m[k].accuracy * 100) + '%')); }); });
    setTimeout(function () { setRing('#findRing', s.accuracy); }, 80);
  }
  renderFindings();

  /* mutation */
  (function () {
    var m = DATA.mutation, host = $('#mutList');
    if (!m) { host.innerHTML = '<div class="empty">Run <code>python -m chartcheck mutate</code> to generate mutation results.</div>'; return; }
    $('#mutSum').textContent = m.as_expected + ' / ' + m.total + ' behaved as expected';
    var mio = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { setRing('#mutRing', m.score); var c = 0; (function s() { c += 2; $('#mutPct').textContent = Math.min(Math.round(m.score * 100), c) + '%'; if (c < m.score * 100) requestAnimationFrame(s); })(); mio.disconnect(); } }); mio.observe($('#mutRing'));
    var last = ''; m.rows.forEach(function (r) { if (r.category !== last) { last = r.category; host.appendChild(el('span', 'lbl', esc(r.category))).style.marginTop = '8px'; } host.appendChild(barRow(r.mutant, r.as_expected / r.total, r.as_expected < r.total, r.as_expected + '/' + r.total)); });
  })();

  /* live fault injection */
  (function () {
    var spec = CC.makeSpec(77, 'bar', 'medium'), fc = CH.create($('#faultCanvas'), { interactive: false, ratio: .5 }); themeCharts.push(fc);
    var faults = [['none', 'No bug'], ['reverse_labels', 'Reverse labels'], ['sorted_values', 'Sort bars'], ['wrong_value', 'Shift one bar'], ['bad_key', 'Corrupt key']];
    segs($('#faultSeg'), faults.map(function (f) { return { v: f[0], t: f[1] }; }), 'none', run); run('none');
    function run(f) {
      var s = JSON.parse(JSON.stringify(spec)), term = $('#faultTerm');
      fc.set(s, { fault: f === 'bad_key' ? null : (f === 'none' ? null : f), animate: false });
      if (f === 'bad_key') { var q = s.questions[0]; q.answer = s.labels.filter(function (l) { return l !== q.answer; })[0]; }
      var ex = fc.readBack(), out = ['<span class="d">$ chartcheck verify --seed 77 --inject ' + f + '</span>'];
      var b1 = CC.verifySpec(s), b2 = CC.verifyRender(s, ex);
      out.push(b1.length ? '<span class="r">✕ spec check: ' + esc(b1[0]) + '</span>' : '<span class="g">✓ spec check: independent recompute agrees with the key</span>');
      out.push(b2.length ? '<span class="r">✕ render check: ' + esc(b2[0]) + '</span>' : '<span class="g">✓ render check: picture geometry matches the spec</span>');
      out.push((b1.length || b2.length) ? '<span class="r">→ TASK REJECTED · never shown to a model</span>' : '<span class="g">→ TASK ACCEPTED</span>');
      term.innerHTML = out.join('<br>');
    }
  })();

  /* ===================== GALLERY ===================== */
  (function () {
    var host = $('#gal'), S = DATA.samples || [];
    if (!S.length) { host.innerHTML = '<div class="empty">Run <code>python -m chartcheck demo</code> to generate sample task packages.</div>'; return; }
    S.forEach(function (s) {
      var c = el('button', 'gcard glass spot', '<img loading="lazy" src="' + esc(s.image) + '" alt="' + esc(s.title) + ' ' + s.chart_type + ' chart"><div class="gm"><span>' + esc(s.title) + '</span><span class="diff ' + s.difficulty + '">' + s.difficulty + ' · ' + s.chart_type + '</span></div>');
      c.type = 'button'; c.addEventListener('click', function () { if (gal.moved > 6) return; openSample(s); }); host.appendChild(c);
    });
    spotInit(host);
    var gal = { moved: 0 }, down = false, sx = 0, sl = 0;
    host.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') return; down = true; gal.moved = 0; sx = e.clientX; sl = host.scrollLeft; host.classList.add('drag'); });
    addEventListener('pointermove', function (e) { if (!down) return; var dx = e.clientX - sx; gal.moved = Math.max(gal.moved, Math.abs(dx)); host.scrollLeft = sl - dx; });
    addEventListener('pointerup', function () { down = false; host.classList.remove('drag'); });
    function openSample(s) {
      $('#dlgTitle').textContent = s.title + ' · ' + s.chart_type; $('#dlgImg').src = s.image; var qs = $('#dlgQs'); qs.innerHTML = '';
      s.questions.forEach(function (q, i) { qs.appendChild(el('div', 'q', '<div class="qt"><small>Q' + (i + 1) + '</small><span>' + esc(q.text) + '</span></div><div class="qres on">Verified answer: <b class="ans-h" style="filter:blur(7px);transition:filter .4s">' + esc(q.answer) + '</b>' + (q.type === 'number' ? ' (±' + q.tol + ')' : '') + '</div>')); });
      $('#sampleDlg').showModal();
    }
    $('#dlgShow').addEventListener('click', function () { $$('.ans-h').forEach(function (n) { n.style.filter = 'none'; }); });
    $('#dlgClose').addEventListener('click', function () { $('#sampleDlg').close(); });
    $$('dialog').forEach(function (d) { d.addEventListener('click', function (e) { if (e.target === d) d.close(); }); });
  })();

  /* active nav link */
  var secs = ['lab', 'pipeline', 'play', 'arena', 'findings', 'gallery'].map(function (id) { return $('#' + id); });
  var navIO = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) $$('#navlinks a').forEach(function (a) { a.classList.toggle('act', a.getAttribute('href') === '#' + e.target.id); }); }); }, { rootMargin: '-45% 0px -50% 0px' });
  secs.forEach(function (s) { if (s) navIO.observe(s); });

  onScroll();
  /* Lab badges rely on a drawn chart; refresh once everything is laid out. */
  setTimeout(badgesUI, 120);
})();
