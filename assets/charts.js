/* ChartCheck canvas renderer: animated, hoverable, themeable. Also exports a "paper"
   style (white background, fixed palette) that matches what the Python pipeline sends to models,
   and read-back of values from the drawn geometry for render verification. */
(function (root) {
  'use strict';
  var CC = root.CC;
  var DISTINCT = ['#3B82F6', '#F97316', '#10B981', '#A855F7', '#EF4444', '#EAB308', '#06B6D4', '#EC4899', '#84CC16', '#6366F1', '#14B8A6', '#F43F5E'];
  var TAU = Math.PI * 2;

  function hex(c) { c = c.trim(); if (c[0] !== '#') return [128, 128, 255]; if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3]; return [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16); }); }
  function blend(c1, c2, t) { var a = hex(c1), b = hex(c2); return '#' + [0, 1, 2].map(function (k) { return ('0' + Math.round(a[k] + (b[k] - a[k]) * t).toString(16)).slice(-2); }).join(''); }
  function shades(n, c1, c2) { var o = []; for (var i = 0; i < n; i++) o.push(blend(c1, c2, n === 1 ? 0 : i / (n - 1))); return o; }
  function ease(t) { return 1 - Math.pow(1 - t, 3); }

  function cssVar(name, fb) { var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); return v || fb; }

  function palette(style) {
    if (style === 'paper') {
      return { bg: '#ffffff', fg: '#1f2937', mute: '#6b7280', grid: 'rgba(0,0,0,0.12)', axis: '#374151', bar: '#3B82F6', line: '#F97316',
               distinct: DISTINCT, simA: '#A8C8FF', simB: '#1E3FA8', font: 'Helvetica, Arial, sans-serif', hover: '#111827' };
    }
    var dark = document.documentElement.getAttribute('data-mode') !== 'light';
    var a = [cssVar('--a1', '#7c5cff'), cssVar('--a2', '#22d3ee'), cssVar('--a3', '#34d399'), cssVar('--a4', '#ff7ab6'), cssVar('--a5', '#fbbf24')];
    var distinct = a.concat([blend(a[0], a[2], .5), blend(a[1], a[3], .5), blend(a[2], a[4], .5), blend(a[3], a[0], .5), blend(a[4], a[1], .5), blend(a[0], a[4], .5), blend(a[1], a[2], .5)]);
    return { bg: null, fg: dark ? '#f2f1f8' : '#1b1530', mute: dark ? '#a09fb5' : '#6b6483', grid: dark ? 'rgba(255,255,255,0.09)' : 'rgba(30,20,60,0.1)',
             axis: dark ? 'rgba(255,255,255,0.35)' : 'rgba(30,20,60,0.4)', bar: a[0], line: a[3], distinct: distinct,
             simA: blend(a[1], dark ? '#ffffff' : '#ffffff', .62), simB: blend(a[0], '#000000', .35),
             font: cssVar('--font-ui', 'Manrope, system-ui, sans-serif').replace(/^['"]|['"]$/g, ''), hover: dark ? '#ffffff' : '#000000', accent: a };
  }

  /* effective knobs + axis (the Lab can override some knobs on the same data) */
  function resolveView(spec, over) {
    var K = Object.assign({}, spec.knobs, over || {});
    var axis = spec.axis;
    if (axis && (spec.chart_type === 'bar' || spec.chart_type === 'line') && over && typeof over.truncated_axis === 'boolean' && over.truncated_axis !== spec.knobs.truncated_axis) {
      var vals = spec.series[0].values;
      axis = CC.axisFor(Math.max.apply(null, vals), Math.min.apply(null, vals), over.truncated_axis);
    }
    return { K: K, axis: axis };
  }

  function applyFault(spec, fault) {
    var labels = spec.labels.slice(), series = spec.series.map(function (s) { return { name: s.name, values: s.values.slice() }; });
    if (fault === 'reverse_labels') labels.reverse();
    else if (fault === 'sorted_values' && series.length === 1) series[0].values.sort(function (a, b) { return a - b; });
    else if (fault === 'wrong_value' && series.length === 1) series[0].values[0] += 17;
    return { labels: labels, series: series };
  }

  function buildGeom(W, H, spec, view, data) {
    var ct = spec.chart_type, K = view.K, n = data.labels.length, G = { ct: ct, W: W, H: H, shapes: [], n: n, data: data, K: K, axis: view.axis };
    if (ct === 'pie') {
      var legendW = K.similar_colors ? 130 : 0;
      var pw = W - legendW - 40, ph = H - 80;
      G.cx = 20 + pw / 2; G.cy = 56 + ph / 2; G.r = Math.max(30, Math.min(pw, ph) / 2 - (K.similar_colors ? 4 : 26));
      var total = 0; data.series[0].values.forEach(function (v) { total += v; });
      G.total = total;
      var a0 = -Math.PI / 2;
      data.series[0].values.forEach(function (v, i) {
        var span = v / total * TAU;
        G.shapes.push({ k: 'wedge', i: i, a0: a0, a1: a0 + span, v: v, label: data.labels[i] });
        a0 += span;
      });
      return G;
    }
    var pad = { l: 60, r: 26, t: 58, b: K.rotate_labels ? 86 : 46 };
    if (ct === 'stacked') pad.b += 26;
    var plot = { x: pad.l, y: pad.t, w: W - pad.l - pad.r, h: H - pad.t - pad.b };
    G.plot = plot;
    var ax = view.axis, span = ax.max - ax.min;
    function yOf(v) { return plot.y + plot.h - (v - ax.min) / span * plot.h; }
    G.yOf = yOf;
    var slot = plot.w / n; G.slot = slot;
    var bw = slot * 0.62;
    if (ct === 'bar') {
      data.series[0].values.forEach(function (v, i) { G.shapes.push({ k: 'bar', i: i, x: plot.x + slot * i + (slot - bw) / 2, y: yOf(v), w: bw, h: plot.y + plot.h - yOf(v), v: v, label: data.labels[i] }); });
    } else if (ct === 'line') {
      data.series[0].values.forEach(function (v, i) { G.shapes.push({ k: 'pt', i: i, x: plot.x + slot * i + slot / 2, y: yOf(v), v: v, label: data.labels[i] }); });
    } else {
      var cum = new Array(n).fill(0);
      data.series.forEach(function (s, si) {
        s.values.forEach(function (v, i) {
          G.shapes.push({ k: 'seg', i: i, s: si, x: plot.x + slot * i + (slot - bw) / 2, y: yOf(cum[i] + v), w: bw, h: yOf(cum[i]) - yOf(cum[i] + v), v: v, label: data.labels[i], sname: s.name });
          cum[i] += v;
        });
      });
    }
    return G;
  }

  function readBack(G) {
    var ex = { labels: G.shapes.length ? [] : [], series: [] }, i;
    if (G.ct === 'pie') {
      var vals = G.shapes.map(function (s) { return Math.round((s.a1 - s.a0) / TAU * G.total); });
      return { labels: G.shapes.map(function (s) { return s.label; }), series: [{ name: G.data.series[0].name, values: vals }] };
    }
    var ax = G.axis, span = ax.max - ax.min, plotH = G.plot.h;
    if (G.ct === 'bar') {
      return { labels: G.shapes.map(function (s) { return s.label; }), series: [{ name: G.data.series[0].name, values: G.shapes.map(function (s) { return Math.round(ax.min + s.h / plotH * span); }) }] };
    }
    if (G.ct === 'line') {
      return { labels: G.shapes.map(function (s) { return s.label; }), series: [{ name: G.data.series[0].name, values: G.shapes.map(function (s) { return Math.round(ax.min + (G.plot.y + plotH - s.y) / plotH * span); }) }] };
    }
    var byS = G.data.series.map(function (s) { return { name: s.name, values: [] }; });
    var labs = [];
    G.shapes.forEach(function (s) { byS[s.s].values[s.i] = Math.round(s.h / plotH * span); if (s.s === 0) labs[s.i] = s.label; });
    return { labels: labs, series: byS };
  }

  function drawText(ctx, t, x, y, o) {
    ctx.save(); ctx.font = o.font; ctx.fillStyle = o.color; ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.base || 'alphabetic';
    if (o.rot) { ctx.translate(x, y); ctx.rotate(o.rot); ctx.fillText(t, 0, 0); } else ctx.fillText(t, x, y);
    ctx.restore();
  }

  function paint(ctx, G, spec, P, p, hover, style) {
    var W = G.W, H = G.H, K = G.K, fs = style === 'paper' ? 11 : 12, ft = style === 'paper' ? 15 : 16, font = P.font, n = G.n, i;
    if (P.bg) { ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H); } else ctx.clearRect(0, 0, W, H);
    drawText(ctx, spec.title, W / 2, 30, { font: '700 ' + ft + 'px ' + font, color: P.fg, align: 'center' });
    var dim = function (idx) { return hover && hover.i !== idx ? 0.32 : 1; };
    if (G.ct === 'pie') {
      var cols = K.similar_colors ? shades(n, P.simA, P.simB) : P.distinct.slice(0, n);
      G.shapes.forEach(function (s, idx) {
        var mid = (s.a0 + s.a1) / 2, pop = hover && hover.i === idx ? 9 : 0;
        var cx = G.cx + Math.cos(mid) * pop, cy = G.cy + Math.sin(mid) * pop;
        var end = s.a0 + (s.a1 - s.a0) * p;
        ctx.save(); ctx.globalAlpha = dim(idx);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, G.r, s.a0, end); ctx.closePath();
        ctx.fillStyle = cols[idx]; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = style === 'paper' ? '#fff' : (P.bg || 'rgba(0,0,0,0.0)') || '#000'; ctx.strokeStyle = style === 'paper' ? '#ffffff' : cssVar('--canvas', '#10101c'); ctx.stroke();
        ctx.restore();
        if (!K.similar_colors && p > 0.97) {
          var lr = G.r + 16, lx = G.cx + Math.cos(mid) * lr, ly = G.cy + Math.sin(mid) * lr;
          var txt = s.label + (K.value_labels ? ' ' + Math.round(s.v / G.total * 100) + '%' : '');
          drawText(ctx, txt, lx, ly, { font: fs + 'px ' + font, color: P.fg, align: Math.cos(mid) >= 0 ? 'left' : 'right', base: 'middle' });
        }
      });
      if (K.similar_colors) {
        G.shapes.forEach(function (s, idx) {
          var y = 64 + idx * 20, x = W - 124;
          ctx.save(); ctx.globalAlpha = dim(idx); ctx.fillStyle = cols[idx]; ctx.fillRect(x, y, 14, 10); ctx.restore();
          drawText(ctx, s.label, x + 20, y + 9, { font: fs + 'px ' + font, color: P.fg });
        });
      }
      return;
    }
    var plot = G.plot, ax = G.axis;
    for (var v = ax.min; v <= ax.max; v += ax.step) {
      var y = G.yOf(v);
      if (K.gridlines) { ctx.beginPath(); ctx.moveTo(plot.x, y); ctx.lineTo(plot.x + plot.w, y); ctx.strokeStyle = P.grid; ctx.lineWidth = 1; ctx.stroke(); }
      drawText(ctx, String(v), plot.x - 8, y, { font: fs + 'px ' + font, color: P.mute, align: 'right', base: 'middle' });
    }
    ctx.beginPath(); ctx.moveTo(plot.x, plot.y); ctx.lineTo(plot.x, plot.y + plot.h); ctx.lineTo(plot.x + plot.w, plot.y + plot.h); ctx.strokeStyle = P.axis; ctx.lineWidth = 1; ctx.stroke();
    drawText(ctx, spec.unit, 14, plot.y + plot.h / 2, { font: fs + 'px ' + font, color: P.mute, align: 'center', rot: -Math.PI / 2 });
    G.data.labels.forEach(function (lab, idx) {
      var cx = plot.x + G.slot * idx + G.slot / 2, base = plot.y + plot.h + 18;
      if (K.rotate_labels) drawText(ctx, lab, cx + 4, base - 4, { font: fs + 'px ' + font, color: P.fg, align: 'right', rot: -Math.PI / 4 });
      else drawText(ctx, lab, cx, base, { font: fs + 'px ' + font, color: P.fg, align: 'center' });
    });
    var q = ease(Math.min(1, p));
    if (G.ct === 'bar') {
      var cols2 = K.similar_colors ? shades(n, P.simA, P.simB) : null;
      G.shapes.forEach(function (s, idx) {
        var h = s.h * q;
        ctx.save(); ctx.globalAlpha = dim(idx);
        var grd = ctx.createLinearGradient(0, s.y, 0, s.y + s.h);
        var base = cols2 ? cols2[idx] : P.bar;
        grd.addColorStop(0, base); grd.addColorStop(1, style === 'paper' ? base : blend(base, '#000000', 0.25));
        ctx.fillStyle = grd; roundRect(ctx, s.x, s.y + s.h - h, s.w, h, 5, style === 'paper'); ctx.fill();
        if (hover && hover.i === idx) { ctx.lineWidth = 2; ctx.strokeStyle = P.hover; ctx.stroke(); }
        ctx.restore();
        if (K.value_labels && p > 0.97) drawText(ctx, String(s.v), s.x + s.w / 2, s.y - 8, { font: '600 ' + fs + 'px ' + font, color: P.fg, align: 'center', alpha: dim(idx) });
      });
    } else if (G.ct === 'line') {
      var pts = G.shapes, total = 0, segLen = [];
      for (i = 1; i < pts.length; i++) { var l = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); segLen.push(l); total += l; }
      var want = total * q, acc = 0;
      ctx.save(); ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = P.line;
      var g2 = ctx.createLinearGradient(plot.x, 0, plot.x + plot.w, 0);
      if (style === 'paper') { g2.addColorStop(0, P.line); g2.addColorStop(1, P.line); } else { g2.addColorStop(0, P.accent[3]); g2.addColorStop(1, P.accent[0]); }
      ctx.strokeStyle = g2; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
      for (i = 1; i < pts.length; i++) {
        if (acc + segLen[i - 1] <= want) { ctx.lineTo(pts[i].x, pts[i].y); acc += segLen[i - 1]; }
        else { var f = (want - acc) / segLen[i - 1]; ctx.lineTo(pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f, pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f); break; }
      }
      ctx.stroke(); ctx.restore();
      var shown = 0, a2 = 0;
      pts.forEach(function (s, idx) {
        if (idx > 0) a2 += segLen[idx - 1];
        if (a2 <= want + 0.01) {
          ctx.save(); ctx.globalAlpha = dim(idx);
          ctx.beginPath(); ctx.arc(s.x, s.y, hover && hover.i === idx ? 8 : 5.5, 0, TAU);
          ctx.fillStyle = style === 'paper' ? P.line : (P.bg || cssVar('--canvas', '#10101c')); ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = style === 'paper' ? P.line : P.accent[3]; ctx.stroke();
          ctx.restore();
          if (K.value_labels && p > 0.97) drawText(ctx, String(s.v), s.x, s.y - 12, { font: '600 ' + fs + 'px ' + font, color: P.fg, align: 'center' });
        }
      });
    } else {
      var sc = K.similar_colors ? shades(G.data.series.length, P.simA, P.simB) : P.distinct.slice(0, G.data.series.length);
      G.shapes.forEach(function (s) {
        var h = s.h * q;
        ctx.save(); ctx.globalAlpha = dim(s.i);
        ctx.fillStyle = sc[s.s]; ctx.fillRect(s.x, G.yOf(0) - (G.yOf(0) - s.y - s.h) * q - h, s.w, h);
        if (hover && hover.i === s.i && hover.s === s.s) { ctx.lineWidth = 2; ctx.strokeStyle = P.hover; ctx.strokeRect(s.x, G.yOf(0) - (G.yOf(0) - s.y - s.h) * q - h, s.w, h); }
        ctx.restore();
        if (K.value_labels && p > 0.97) drawText(ctx, String(s.v), s.x + s.w / 2, s.y + s.h / 2, { font: '600 ' + (fs - 1) + 'px ' + font, color: '#ffffff', align: 'center', base: 'middle' });
      });
      var lx = plot.x + plot.w / 2 - G.data.series.length * 46, ly = G.H - 16;
      G.data.series.forEach(function (s, si) {
        ctx.fillStyle = sc[si]; ctx.fillRect(lx + si * 92, ly - 9, 14, 10);
        drawText(ctx, s.name, lx + si * 92 + 20, ly, { font: fs + 'px ' + font, color: P.fg });
      });
    }
  }

  function roundRect(ctx, x, y, w, h, r, square) {
    ctx.beginPath();
    if (square || h < r * 2) { ctx.rect(x, y, w, Math.max(0, h)); return; }
    ctx.moveTo(x, y + h); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h); ctx.closePath();
  }

  function hitTest(G, x, y) {
    var i, s;
    if (G.ct === 'pie') {
      var dx = x - G.cx, dy = y - G.cy;
      if (Math.hypot(dx, dy) > G.r + 8) return null;
      var a = Math.atan2(dy, dx); if (a < -Math.PI / 2) a += TAU;
      for (i = 0; i < G.shapes.length; i++) { s = G.shapes[i]; if (a >= s.a0 && a < s.a1) return s; }
      return null;
    }
    if (G.ct === 'line') {
      var best = null, bd = 28;
      G.shapes.forEach(function (p) { var d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } });
      return best;
    }
    for (i = G.shapes.length - 1; i >= 0; i--) { s = G.shapes[i]; if (x >= s.x && x <= s.x + s.w && y >= s.y - 2 && y <= s.y + s.h + 2) return s; }
    if (G.plot) { var idx = Math.floor((x - G.plot.x) / G.slot); if (idx >= 0 && idx < G.n && y > G.plot.y - 10 && y < G.plot.y + G.plot.h) { return G.shapes.filter(function (q) { return q.i === idx; })[0] || null; } }
    return null;
  }

  function create(canvas, opts) {
    opts = opts || {};
    var style = opts.style || 'theme', spec = null, over = null, fault = null, G = null, P = null, W = 0, H = 0, raf = 0, t0 = 0, dur = 900, prog = 1, hover = null, dpr = 1;
    var ctx = canvas.getContext('2d');
    var self = {};

    function size() {
      var r = canvas.getBoundingClientRect();
      W = Math.max(280, r.width); H = Math.max(240, r.width * (opts.ratio || 0.62));
      if (opts.fixedHeight) H = r.height || H;
      dpr = Math.min(2.5, root.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      if (!opts.fixedHeight) canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function rebuild() {
      if (!spec) return;
      P = palette(style);
      var view = resolveView(spec, over);
      G = buildGeom(W, H, spec, view, applyFault(spec, fault));
    }
    function draw(p) { if (!G) return; paint(ctx, G, spec, P, p, hover, style); }
    function loop(now) {
      if (!t0) t0 = now;
      prog = Math.min(1, (now - t0) / dur);
      draw(prog);
      if (prog < 1) raf = requestAnimationFrame(loop); else raf = 0;
    }
    function play() { cancelAnimationFrame(raf); t0 = 0; prog = 0; raf = requestAnimationFrame(loop); }
    self.set = function (s, o) {
      o = o || {};
      spec = s; over = o.over || null; fault = o.fault || null; hover = null;
      size(); rebuild();
      if (o.animate === false || (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches)) { prog = 1; draw(1); } else play();
    };
    self.redraw = function () { if (!spec) return; size(); rebuild(); draw(prog); };
    self.replay = function () { if (spec) play(); };
    self.setHover = function (h) { hover = h; if (!raf) draw(prog); };
    self.geometry = function () { return G; };
    self.readBack = function () { return readBack(G); };
    self.hit = function (cx, cy) { var r = canvas.getBoundingClientRect(); return G ? hitTest(G, cx - r.left, cy - r.top) : null; };
    self.canvasRect = function () { return canvas.getBoundingClientRect(); };
    if (opts.interactive !== false) {
      var move = function (e) {
        var s = self.hit(e.clientX, e.clientY);
        var nh = s ? { i: s.i, s: s.s } : null;
        var changed = (hover && hover.i) !== (nh && nh.i) || (hover && hover.s) !== (nh && nh.s) || !hover !== !nh;
        if (changed) self.setHover(nh);
        if (opts.onHover) opts.onHover(s, e);
      };
      canvas.addEventListener('pointermove', move);
      canvas.addEventListener('pointerdown', move);
      canvas.addEventListener('pointerleave', function () { self.setHover(null); if (opts.onHover) opts.onHover(null); });
    }
    if (root.ResizeObserver) { var ro = new ResizeObserver(function () { if (spec) self.redraw(); }); ro.observe(canvas); }
    return self;
  }

  /* offscreen PNG exactly like the Python pipeline (white paper style, 900x560) */
  function toPNG(spec, over) {
    var c = document.createElement('canvas'); c.width = 900; c.height = 560;
    var ctx = c.getContext('2d'), P = palette('paper'), view = resolveView(spec, over);
    var G = buildGeom(900, 560, spec, view, applyFault(spec, null));
    paint(ctx, G, spec, P, 1, null, 'paper');
    return c.toDataURL('image/png');
  }

  root.CCChart = { create: create, toPNG: toPNG, palette: palette, blend: blend, shades: shades, buildGeom: buildGeom, readBack: readBack, applyFault: applyFault, resolveView: resolveView };
})(typeof window !== 'undefined' ? window : this);
