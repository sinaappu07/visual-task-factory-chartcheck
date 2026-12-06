/* ChartCheck core: seeded RNG, spec + question generator, independent recompute, grader.
   Mirrors chartcheck/{rng,spec,verify,grader}.py exactly (same RNG draw order), so a
   seed gives the same chart specification in the browser and in Python.
   Works in the browser (window.CC) and in Node (module.exports). */
(function (root) {
  'use strict';

  function Rng(seed) {
    var a = seed | 0;
    this.next = function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    this.int = function (lo, hi) { return lo + Math.floor(this.next() * (hi - lo + 1)); };
    this.shuffled = function (arr) {
      var x = arr.slice();
      for (var i = x.length - 1; i > 0; i--) {
        var j = this.int(0, i), tmp = x[i]; x[i] = x[j]; x[j] = tmp;
      }
      return x;
    };
  }

  var CHART_TYPES = ['bar', 'line', 'pie', 'stacked'];
  var DIFFICULTIES = ['easy', 'medium', 'hard'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function seq(prefix) { var o = []; for (var i = 1; i <= 12; i++) o.push(prefix + ' ' + i); return o; }

  var DOMAINS = [
    { key: 'sales', title: 'Monthly sales', unit: 'Rs lakh', noun: 'month', ordered: true, labels: MONTHS, lo: 20, hi: 95 },
    { key: 'aqi', title: 'Average AQI by city', unit: 'AQI', noun: 'city', ordered: false, labels: ['Delhi', 'Mumbai', 'Kolkata', 'Chennai', 'Bengaluru', 'Hyderabad', 'Pune', 'Jaipur', 'Lucknow', 'Patna', 'Ahmedabad', 'Surat'], lo: 60, hi: 320 },
    { key: 'branch', title: 'Students enrolled by branch', unit: 'students', noun: 'branch', ordered: false, labels: ['CSE', 'ECE', 'ME', 'CE', 'EE', 'IT', 'AI&DS', 'Chemical', 'Biotech', 'Mining', 'Textile', 'Aerospace'], lo: 40, hi: 180 },
    { key: 'overs', title: 'Runs scored per over', unit: 'runs', noun: 'over', ordered: true, labels: seq('Over'), lo: 2, hi: 24 },
    { key: 'rain', title: 'Monthly rainfall', unit: 'mm', noun: 'month', ordered: true, labels: MONTHS, lo: 5, hi: 320 },
    { key: 'opd', title: 'OPD patients by department', unit: 'patients', noun: 'department', ordered: false, labels: ['Cardiology', 'Neurology', 'Orthopedics', 'Pediatrics', 'ENT', 'Dermatology', 'Oncology', 'Radiology', 'Urology', 'Dental', 'Ophthalmology', 'Gynecology'], lo: 30, hi: 260 },
    { key: 'downloads', title: 'Weekly app downloads', unit: 'thousand', noun: 'week', ordered: true, labels: seq('Wk'), lo: 10, hi: 90 }
  ];
  var SERIES_SETS = [['2024', '2025', '2026'], ['North', 'South', 'West'], ['Online', 'Retail', 'Wholesale']];
  var DIFF = {
    easy: { nmin: 4, nmax: 5, value_labels: true, similar: false, grid: true, rotate: false, trunc: 0 },
    medium: { nmin: 6, nmax: 8, value_labels: false, similar: false, grid: true, rotate: false, trunc: null },
    hard: { nmin: 9, nmax: 12, value_labels: false, similar: true, grid: false, rotate: true, trunc: 1 }
  };

  function drawDistinct(r, n, lo, hi) {
    var used = {}, vals = [];
    for (var k = 0; k < n; k++) {
      var v = r.int(lo, hi);
      while (used[v]) v = r.int(lo, hi);
      used[v] = true; vals.push(v);
    }
    return vals;
  }
  function desc(a) { return a.slice().sort(function (x, y) { return y - x; }); }
  function uniq(a) { var m = {}, c = 0; a.forEach(function (v) { if (!m[v]) { m[v] = 1; c++; } }); return c; }
  function gapsOk(vals, g) {
    var s = desc(vals);
    if (uniq(vals) !== vals.length) return false;
    if (s[0] - s[1] < g) return false;
    if (s.length >= 3 && s[1] - s[2] < g) return false;
    return s[s.length - 2] - s[s.length - 1] >= g;
  }
  function diffsOk(vals, g) {
    var d = [];
    for (var i = 0; i < vals.length - 1; i++) d.push(vals[i + 1] - vals[i]);
    d = desc(d);
    return d[0] - d[1] >= g;
  }
  function axisFor(maxV, minV, truncated) {
    var step = maxV <= 60 ? 5 : maxV <= 150 ? 10 : maxV <= 400 ? 20 : 50;
    var amax = Math.floor((Math.floor(maxV * 112 / 100) + step - 1) / step) * step;
    var amin = truncated ? Math.floor(Math.floor(minV * 3 / 4) / 5) * 5 : 0;
    if (amin >= minV) amin = 0;
    return { min: amin, max: amax, step: step, truncated: amin > 0 };
  }
  function argmax(a) { var b = 0; for (var i = 1; i < a.length; i++) if (a[i] > a[b]) b = i; return b; }
  function argmin(a) { var b = 0; for (var i = 1; i < a.length; i++) if (a[i] < a[b]) b = i; return b; }
  function second(a) {
    var f = argmax(a), b = -1;
    for (var i = 0; i < a.length; i++) if (i !== f && (b < 0 || a[i] > a[b])) b = i;
    return b;
  }
  function pair(r, n) {
    var i = r.int(0, n - 1), j = r.int(0, n - 2);
    if (j >= i) j += 1;
    return [i, j];
  }
  function sum(a) { var s = 0; a.forEach(function (v) { s += v; }); return s; }

  function Q(i, type, text, answer, atype, choices, tol, params) {
    return { id: 'q' + i, type: type, text: text, answer: answer, answer_type: atype,
             choices: choices || null, tolerance: tol === undefined ? null : tol, params: params || {} };
  }

  function makeSpec(seed, chartType, difficulty) {
    if (CHART_TYPES.indexOf(chartType) < 0 || DIFFICULTIES.indexOf(difficulty) < 0) throw new Error('unknown chart_type/difficulty');
    var cfg = DIFF[difficulty], r = new Rng(seed);
    var cands = DOMAINS.filter(function (d) { return chartType !== 'line' || d.ordered; });
    var dom = cands[r.int(0, cands.length - 1)];
    var n = r.int(cfg.nmin, cfg.nmax);
    if (chartType === 'stacked') n = Math.min(n, 8);
    if (chartType === 'pie') n = Math.min(n, 10);
    var labels = dom.ordered ? dom.labels.slice(0, n) : r.shuffled(dom.labels).slice(0, n);
    var tr = r.next();
    var truncFlag = cfg.trunc === 1 || (cfg.trunc === null && tr < 0.5);
    var truncWanted = truncFlag && (chartType === 'bar' || chartType === 'line');
    var lo = dom.lo, hi = dom.hi, g = Math.max(2, Math.floor((hi - lo) * 4 / 100));
    var series, plotMax, plotMin, ok, attempt;

    if (chartType === 'stacked') {
      var names = SERIES_SETS[r.int(0, 2)];
      var lo2 = Math.max(1, Math.floor(lo / 3)), hi2 = Math.max(lo2 + 10, Math.floor(hi / 3));
      var rows, totals;
      ok = false;
      for (attempt = 0; attempt < 200 && !ok; attempt++) {
        var cols = [];
        for (var c = 0; c < n; c++) cols.push(drawDistinct(r, names.length, lo2, hi2));
        rows = names.map(function (_, s) { return cols.map(function (col) { return col[s]; }); });
        totals = cols.map(function (col) { return sum(col); });
        ok = gapsOk(totals, 2);
      }
      if (!ok) throw new Error('could not draw unambiguous stacked data');
      series = names.map(function (nm, s3) { return { name: nm, values: rows[s3] }; });
      plotMax = Math.max.apply(null, totals); plotMin = Math.min.apply(null, totals);
    } else {
      var vals; ok = false;
      for (attempt = 0; attempt < 200 && !ok; attempt++) {
        vals = drawDistinct(r, n, lo, hi);
        ok = gapsOk(vals, g) && (chartType !== 'line' || diffsOk(vals, g));
      }
      if (!ok) throw new Error('could not draw unambiguous data');
      series = [{ name: dom.title, values: vals }];
      plotMax = Math.max.apply(null, vals); plotMin = Math.min.apply(null, vals);
    }
    var axis = chartType === 'pie' ? null : axisFor(plotMax, plotMin, truncWanted);
    var knobs = { n: n, truncated_axis: !!(axis && axis.truncated), value_labels: cfg.value_labels,
                  similar_colors: cfg.similar, gridlines: cfg.grid, rotate_labels: cfg.rotate };
    var spec = { id: 'cc-' + seed + '-' + chartType + '-' + difficulty, seed: seed, chart_type: chartType,
                 difficulty: difficulty, domain: dom.key, title: dom.title, unit: dom.unit, noun: dom.noun,
                 ordered: dom.ordered, labels: labels, series: series, axis: axis, knobs: knobs };
    spec.questions = questions(r, spec);
    return spec;
  }

  function questions(r, spec) {
    var ct = spec.chart_type, labels = spec.labels, noun = spec.noun, unit = spec.unit, n = labels.length, qs = [];
    var i, j, a, b, p;
    if (ct === 'stacked') {
      var names = spec.series.map(function (s) { return s.name; });
      var totals = []; for (var c = 0; c < n; c++) { var t = 0; spec.series.forEach(function (s) { t += s.values[c]; }); totals.push(t); }
      var mx = Math.max.apply(null, spec.series.map(function (s) { return Math.max.apply(null, s.values); }));
      qs.push(Q(1, 'total_max', 'Which ' + noun + ' has the highest total (all segments combined)?', labels[argmax(totals)], 'label', labels));
      qs.push(Q(2, 'total_min', 'Which ' + noun + ' has the lowest total (all segments combined)?', labels[argmin(totals)], 'label', labels));
      var cc = r.int(0, n - 1);
      var col = spec.series.map(function (s) { return s.values[cc]; });
      qs.push(Q(3, 'segment_max', 'In ' + labels[cc] + ', which segment is the largest?', names[argmax(col)], 'label', names, null, { cat: labels[cc] }));
      var c2 = r.int(0, n - 1), s2 = r.int(0, names.length - 1);
      qs.push(Q(4, 'segment_value', 'What is the value of the ' + names[s2] + ' segment for ' + labels[c2] + '? (in ' + unit + ')', spec.series[s2].values[c2], 'number', null, Math.floor((mx * 8 + 99) / 100), { cat: labels[c2], series: names[s2] }));
      p = pair(r, n); i = p[0]; j = p[1];
      qs.push(Q(5, 'total_compare', 'Is the total for ' + labels[i] + ' higher than the total for ' + labels[j] + '? Answer yes or no.', totals[i] > totals[j] ? 'yes' : 'no', 'bool', ['yes', 'no'], null, { a: labels[i], b: labels[j] }));
      return qs;
    }
    var vals = spec.series[0].values, mxv = Math.max.apply(null, vals), tol = Math.floor((mxv * 6 + 99) / 100);
    if (ct === 'pie') {
      var total = sum(vals);
      qs.push(Q(1, 'max', 'Which ' + noun + ' has the largest share?', labels[argmax(vals)], 'label', labels));
      qs.push(Q(2, 'min', 'Which ' + noun + ' has the smallest share?', labels[argmin(vals)], 'label', labels));
      i = r.int(0, n - 1);
      qs.push(Q(3, 'share', 'What percentage of the total does ' + labels[i] + ' represent?', Math.floor((vals[i] * 200 + total) / (2 * total)), 'number', null, 2, { label: labels[i] }));
      p = pair(r, n); a = p[0]; b = p[1];
      qs.push(Q(4, 'compare', 'Is the share of ' + labels[a] + ' larger than the share of ' + labels[b] + '? Answer yes or no.', vals[a] > vals[b] ? 'yes' : 'no', 'bool', ['yes', 'no'], null, { a: labels[a], b: labels[b] }));
      qs.push(Q(5, 'second', 'Which ' + noun + ' has the second-largest share?', labels[second(vals)], 'label', labels));
      return qs;
    }
    qs.push(Q(1, 'max', 'Which ' + noun + ' has the highest value?', labels[argmax(vals)], 'label', labels));
    qs.push(Q(2, 'min', 'Which ' + noun + ' has the lowest value?', labels[argmin(vals)], 'label', labels));
    i = r.int(0, n - 1);
    qs.push(Q(3, 'value', 'What is the approximate value for ' + labels[i] + '? (in ' + unit + ')', vals[i], 'number', null, tol, { label: labels[i] }));
    p = pair(r, n); a = p[0]; b = p[1];
    qs.push(Q(4, 'compare', 'Is ' + labels[a] + ' higher than ' + labels[b] + '? Answer yes or no.', vals[a] > vals[b] ? 'yes' : 'no', 'bool', ['yes', 'no'], null, { a: labels[a], b: labels[b] }));
    if (ct === 'line') {
      var diffs = [], pairs = [];
      for (var k = 0; k < n - 1; k++) { diffs.push(vals[k + 1] - vals[k]); pairs.push(labels[k] + ' to ' + labels[k + 1]); }
      qs.push(Q(5, 'trend', 'Between which two consecutive ' + noun + 's is the biggest increase? Answer like \'A to B\'.', pairs[argmax(diffs)], 'label', pairs));
    } else {
      qs.push(Q(5, 'second', 'Which ' + noun + ' has the second-highest value?', labels[second(vals)], 'label', labels));
    }
    return qs;
  }

  /* ---- independent recompute (sorting based, a different code path) ---- */
  function rank(labels, vals, reverse) {
    var idx = labels.map(function (l, i) { return [vals[i], l]; });
    idx.sort(function (x, y) { return reverse ? y[0] - x[0] : x[0] - y[0]; });
    return idx.map(function (x) { return x[1]; });
  }
  function recompute(data, q) {
    var labels = data.labels, series = data.series, t = q.type, p = q.params || {}, i;
    if (series.length > 1) {
      var names = series.map(function (s) { return s.name; });
      var totals = labels.map(function (_, c) { var s = 0; series.forEach(function (x) { s += x.values[c]; }); return s; });
      var tot = {}; labels.forEach(function (l, k) { tot[l] = totals[k]; });
      if (t === 'total_max') return rank(labels, totals, true)[0];
      if (t === 'total_min') return rank(labels, totals, true).slice(-1)[0];
      if (t === 'segment_max') { var c = labels.indexOf(p.cat); return rank(names, series.map(function (s) { return s.values[c]; }), true)[0]; }
      if (t === 'segment_value') return series[names.indexOf(p.series)].values[labels.indexOf(p.cat)];
      if (t === 'total_compare') return tot[p.a] > tot[p.b] ? 'yes' : 'no';
      throw new Error('unknown stacked question type ' + t);
    }
    var vals = series[0].values, by = {}; labels.forEach(function (l, k) { by[l] = vals[k]; });
    if (t === 'max') return rank(labels, vals, true)[0];
    if (t === 'min') return rank(labels, vals, true).slice(-1)[0];
    if (t === 'second') return rank(labels, vals, true)[1];
    if (t === 'value') return by[p.label];
    if (t === 'share') return Math.floor((by[p.label] * 200 + sum(vals)) / (2 * sum(vals)));
    if (t === 'compare') return by[p.a] > by[p.b] ? 'yes' : 'no';
    if (t === 'trend') {
      var best = null;
      for (i = 0; i < vals.length - 1; i++) { var d = vals[i + 1] - vals[i]; if (best === null || d > best[0]) best = [d, labels[i] + ' to ' + labels[i + 1]]; }
      return best[1];
    }
    throw new Error('unknown question type ' + t);
  }
  /* returns array of problems (empty = verified) */
  function verifySpec(spec) {
    var bad = [];
    spec.questions.forEach(function (q) { var got = recompute(spec, q); if (got !== q.answer) bad.push(q.id + ': key=' + q.answer + ' but independent recompute=' + got); });
    return bad;
  }
  function verifyRender(spec, ex) {
    var bad = [];
    if (JSON.stringify(ex.labels) !== JSON.stringify(spec.labels)) bad.push('drawn labels [' + ex.labels.join(', ') + '] differ from spec labels');
    spec.series.forEach(function (s, k) {
      var e = ex.series[k];
      if (!e || JSON.stringify(e.values) !== JSON.stringify(s.values)) bad.push('drawn values for "' + s.name + '" differ from the spec');
    });
    if (!bad.length) spec.questions.forEach(function (q) { var got = recompute(ex, q); if (got !== q.answer) bad.push(q.id + ': picture implies ' + got + ' but key says ' + q.answer); });
    return bad;
  }

  /* ---- grader ---- */
  function clean(s) {
    s = s.replace(/→/g, ' to ').replace(/->/g, ' to ').replace(/–/g, ' to ');
    return s.replace(/[^\w&\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function norm(s) { return clean(s).toLowerCase(); }
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function whole(needle, hay) { return new RegExp('(?<!\\w)' + esc(needle) + '(?!\\w)').test(hay); }
  function extractFinal(resp) {
    if (resp == null) return '';
    var m, last = null, re = /ANSWER\s*[:\-]\s*(.+)/gi;
    while ((m = re.exec(resp)) !== null) last = m[1].trim();
    if (last !== null) return last;
    var lines = String(resp).trim().split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    return lines.length ? lines[lines.length - 1] : '';
  }
  function grade(q, resp) {
    var fin = extractFinal(resp);
    if (!fin) return { correct: false, parsed: '', reason: 'empty answer' };
    if (q.answer_type === 'bool') {
      var words = (fin.toLowerCase().match(/\b(yes|no)\b/g) || []), set = {};
      words.forEach(function (w) { set[w] = 1; });
      if (Object.keys(set).length !== 1) return { correct: false, parsed: fin, reason: 'no single yes/no found' };
      return { correct: words[0] === q.answer, parsed: words[0], reason: 'bool compare' };
    }
    if (q.answer_type === 'number') {
      var m = fin.match(/-?\d[\d,]*\.?\d*/);
      if (!m) return { correct: false, parsed: fin, reason: 'no number found' };
      var val = parseFloat(m[0].replace(/,/g, '').replace(/\.$/, ''));
      if (isNaN(val)) return { correct: false, parsed: fin, reason: 'unparseable number' };
      var okn = Math.abs(val - q.answer) <= q.tolerance;
      return { correct: okn, parsed: val, reason: '|' + val + ' - ' + q.answer + '| ' + (okn ? '<=' : '>') + ' tolerance ' + q.tolerance };
    }
    if (norm(fin) === norm(q.answer)) return { correct: true, parsed: fin, reason: 'exact label' };
    var cs = clean(fin);
    var present = q.choices.filter(function (c) { return whole(clean(c), cs); });
    if (!present.length) { var ci = cs.toLowerCase(); present = q.choices.filter(function (c) { return c.length > 2 && whole(clean(c).toLowerCase(), ci); }); }
    if (present.length === 1 && present[0] === q.answer) return { correct: true, parsed: fin, reason: 'only the true label is named' };
    if (present.length > 1) return { correct: false, parsed: fin, reason: 'hedged: several labels named' };
    return { correct: false, parsed: fin, reason: 'wrong label' };
  }

  function hashSpec(spec) { /* FNV-1a over labels + values, handy for Python/JS parity checks */
    var s = spec.labels.join('|') + '#' + spec.series.map(function (x) { return x.values.join(','); }).join(';');
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  var API = { Rng: Rng, CHART_TYPES: CHART_TYPES, DIFFICULTIES: DIFFICULTIES, DOMAINS: DOMAINS, makeSpec: makeSpec,
              recompute: recompute, verifySpec: verifySpec, verifyRender: verifyRender, grade: grade,
              extractFinal: extractFinal, hashSpec: hashSpec, axisFor: axisFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.CC = API;
})(typeof window !== 'undefined' ? window : this);
