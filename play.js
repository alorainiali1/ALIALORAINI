/* The "try it" pages: one flat map of Riyadh in points (or a chart), one panel, one small file of behaviour per page.
   Needs core.js and calc.js. Text lives in the HTML (plays.py); this file only fills in numbers. */
(function () {
'use strict';
var C = window.AA, K = C && C.calc, stage = document.querySelector('.dst.px'); if (!K || !stage) return;
var root = document.documentElement, en = root.lang === 'en', id = stage.dataset.x, base = stage.dataset.up, $ = function (q) { return stage.querySelector(q); }, all = function (q) { return [].slice.call(stage.querySelectorAll(q)); };
var cv = $('canvas'), x = cv.getContext('2d'), pad = $('#pad'), panel = $('#panel'), pub = $('#live'), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
var clamp = C.clamp, mix = C.mix, seg = C.seg, ease = C.ease, TAU = Math.PI * 2, PER = 500;
var GOLD = '#D9B777', INK = '#F4F0E8', SOFT = '#BDB6A9', LINE = 'rgba(234,212,166,.22)';
var nf = function (n) { return Math.round(n).toLocaleString('en-US'); }, near = function (n) { return nf(C.round(n)); }, km = function (n) { return n < 10 ? n.toFixed(1) : String(Math.round(n * 10) / 10); }, mil = function (n) { return (n / 1e6).toFixed(1); };
var T = function (a, e) { return en ? e : a; };
function font(s, w) { return (w || 400) + ' ' + s + 'px ' + (en ? '"Inter Tight",system-ui,sans-serif' : 'Zain,Tahoma,sans-serif'); }
function num(s, w) { return (w || 300) + ' ' + s + 'px "Inter Tight",system-ui,sans-serif'; }

/* ---------- size, view, time ---------- */
var W = 0, H = 0, D = 1, narrow = false, box = { x: 0, y: 0, w: 1, h: 1 }, V = { x: 0, y: 0, s: 5, ox: 0, oy: 0 }, A = {}, tw = {}, raf = 0, last = 0, X = null, mode = '', dirty = true;
function layer() { var c = document.createElement('canvas'); return { c: c, x: c.getContext('2d'), key: '' }; }
var roads = layer(), dots = layer(), haze = layer();
function free() {   /* the part of the stage the text leaves open */
  if (window.__thumb) return { x: 16, y: 16, w: W - 32, h: H - 32 };
  var top = Math.min(78, H * .16), e = panel.querySelector('section:not([hidden])'); if (!narrow) { var w = panel.offsetWidth, m = 26; return { x: en ? w + m : m, y: top, w: W - w - m * 2, h: H - top - 26 }; }
  var y = e ? panel.offsetTop + e.offsetTop : H * .6; return { x: 14, y: top, w: W - 28, h: clamp(y - top - 14, 150, H) };
}
function fit(cx, cy, w, h) { var s = Math.min(box.w / w, box.h / h); return { x: cx, y: cy, s: s, ox: box.x + box.w / 2, oy: box.y + box.h / 2 }; }
function px(a) { return V.ox + (a - V.x) * V.s; } function py(b) { return V.oy - (b - V.y) * V.s; }
function ux(a) { return (a - V.ox) / V.s + V.x; } function uy(b) { return V.y - (b - V.oy) / V.s; }
function look(quick) { var b = free(), v0 = Object.assign({}, V); box = b; if (!X || !X.view) return; var to = X.view(); if (quick || reduce || !V.set) { Object.assign(V, to); V.set = true; A.v = 1; return; } tw.v = { t: performance.now(), d: 900, f: function (k) { for (var q in to) V[q] = mix(v0[q], to[q], k); } }; wake(); }
/* moves A[k] to v in s seconds */
function go(k, v, s, then, lin) { var a = A[k] || 0; if (reduce || !s) { delete tw[k]; A[k] = v; wake(); if (then) then(); return; } tw[k] = { t: performance.now(), d: s * 1000, f: function (u) { A[k] = mix(a, v, u); }, end: then, lin: lin }; wake(); }
function wake() { dirty = true; if (!raf) raf = requestAnimationFrame(frame); }
function frame(now) {
  raf = 0; if (!X || !X.ready) return; var busy = false; for (var k in tw) { var t = tw[k], u = clamp((now - t.t) / t.d, 0, 1); t.f(t.lin ? u : ease(u)); if (u >= 1) { if (tw[k] === t) delete tw[k]; if (t.end) t.end(); } else busy = true; }
  if (window.__hold) busy = false; paint(); dirty = false; if (busy || dirty || Object.keys(tw).length) raf = raf || requestAnimationFrame(frame);
}
function size() {
  var w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; if (w === W && narrow && Math.abs(h - H) < 100) return; W = w; H = h; narrow = W < 600 || (W < 860 && H > W); D = Math.min(devicePixelRatio || 1, 2);
  [cv, roads.c, dots.c].forEach(function (c) { c.width = W * D; c.height = H * D; }); haze.c.width = Math.ceil(W / 3); haze.c.height = Math.ceil(H / 3); roads.key = dots.key = ''; look(true); wake();
}

/* ---------- the map ---------- */
var cells = [], N = 0, P, own, paths = [], TOT = 0;
function scatter(cs, per) {   /* one point for every `per` residents, spread inside each cell */
  var o = [], ow = [], carry = 0, seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  cs.forEach(function (c, i) { carry += c[2] / per; while (carry >= 1) { carry--; var u, v; do { u = rnd() * 1.2 - .6; v = rnd() * 1.2 - .6; } while (Math.hypot(u, v) > .47); o.push(c[0] + u, c[1] + v); ow.push(i); } }); return { p: new Float32Array(o), own: ow, n: ow.length };
}
function map(d) { cells = d.cells; TOT = K.total(cells); var s = scatter(cells, PER); P = s.p; own = s.own; N = s.n;
  paths = d.net.map(function (ws) { var p = new Path2D(); ws.forEach(function (w) { p.moveTo(w[0], w[1]); for (var i = 2; i < w.length; i += 2) p.lineTo(w[i], w[i + 1]); }); return p; }); }
function road(k) {
  var key = [V.x, V.y, V.s, V.ox, V.oy].map(function (v) { return v.toFixed(3); }).join();
  if (roads.key !== key) { roads.key = key; var r = roads.x, s = V.s * D; r.setTransform(1, 0, 0, 1, 0, 0); r.clearRect(0, 0, W * D, H * D); r.setTransform(s, 0, 0, -s, (V.ox - V.x * V.s) * D, (V.oy + V.y * V.s) * D);
    paths.forEach(function (p, i) { r.strokeStyle = 'rgba(217,183,119,' + [.62, .42, .26, .15][i] + ')'; r.lineWidth = [1.3, 1, .8, .6][i] / V.s; if (i < 3 || V.s > 4) r.stroke(p); }); }
  x.globalAlpha = k; x.drawImage(roads.c, 0, 0, W, H); x.globalAlpha = 1;
}
/* points: lev(i) gives light 0..1 for each. key: redraw only when it changes */
var RAMP = [], COOL = []; (function () { for (var i = 0; i < 9; i++) { var k = i / 8, w = Math.pow(k, 2.2); RAMP.push('rgb(' + [mix(20, 255, k) | 0, mix(16, 226, Math.pow(k, 1.15)) | 0, mix(9, 168, Math.pow(k, 1.6) * .8 + w * .2) | 0] + ')'); COOL.push('rgb(' + [mix(16, 214, k) | 0, mix(18, 226, k) | 0, mix(22, 240, k) | 0] + ')'); } })();
function points(key, n, at, lev, r, ramp, al) {
  if (al === undefined) al = 1;
  key += [V.x, V.y, V.s, V.ox, V.oy].join(); if (dots.key !== key) {
    dots.key = key; var c = dots.x, L = points.b && points.b.length >= n ? points.b : (points.b = new Uint8Array(n)), i, q, z = r * 2, sx, sy, vx = V.ox - V.x * V.s - r, vy = V.oy + V.y * V.s - r, s = V.s; c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H);
    for (i = 0; i < n; i++) L[i] = clamp(Math.round(lev(i) * 8), 0, 8);
    for (q = 1; q < 9; q++) { c.fillStyle = (ramp || RAMP)[q]; for (i = 0; i < n; i++) if (L[i] === q) { sx = at[i * 2] * s + vx; sy = vy - at[i * 2 + 1] * s; if (sx > -4 && sy > -4 && sx < W && sy < H) c.fillRect(sx, sy, z, z); } }
    var h = haze.x; h.setTransform(1, 0, 0, 1, 0, 0); h.clearRect(0, 0, haze.c.width, haze.c.height); h.imageSmoothingQuality = 'high'; h.drawImage(dots.c, 0, 0, haze.c.width, haze.c.height);
  }
  x.globalAlpha = al; x.drawImage(dots.c, 0, 0, W, H); x.globalCompositeOperation = 'lighter'; x.globalAlpha = .55 * al; x.drawImage(haze.c, -1, -1, W + 2, H + 2); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
}
function ring(a, b, r, col, w, fill) { x.beginPath(); x.arc(px(a), py(b), Math.max(0, r * V.s), 0, TAU); if (fill) { x.fillStyle = fill; x.fill(); } x.strokeStyle = col; x.lineWidth = w; x.stroke(); }
function dot(a, b, col, r) { x.beginPath(); x.arc(px(a), py(b), r + 7, 0, TAU); x.fillStyle = 'rgba(217,183,119,.25)'; x.fill(); x.beginPath(); x.arc(px(a), py(b), r, 0, TAU); x.fillStyle = col; x.fill(); x.lineWidth = 2; x.strokeStyle = '#050505'; x.stroke(); }
function text(s, a, b, f, col, al, halo) { x.font = f; x.textAlign = al || 'center'; x.direction = en || /^[-\d.,%+ M×–]+$/.test(s) ? 'ltr' : 'rtl'; x.textBaseline = 'middle'; if (halo !== 0) { x.lineWidth = 5; x.lineJoin = 'round'; x.strokeStyle = 'rgba(5,5,5,.85)'; x.strokeText(s, a, b); } x.fillStyle = col; x.fillText(s, a, b); }
var tags = all('.tag').map(function (e) { return { e: e, x: +e.dataset.x, y: +e.dataset.y, n: e.hasAttribute('data-near') }; });
function names(k) { tags.forEach(function (g) { var a = px(g.x), b = py(g.y), o = g.n ? 0 : k; if (a < box.x + 4 || a > box.x + box.w - 4 || b < box.y || b > box.y + box.h) o = 0; g.e.style.opacity = o; g.e.style.transform = 'translate(' + a.toFixed(1) + 'px,' + b.toFixed(1) + 'px)'; }); }
function paint() { x.setTransform(D, 0, 0, D, 0, 0); x.fillStyle = '#050505'; x.fillRect(0, 0, W, H); if (window.__noDraw) return; X.draw(); }

/* ---------- panel ---------- */
var timer = 0;
function say(t) { clearTimeout(timer); timer = setTimeout(function () { pub.textContent = t; }, 350); }
function show(m, focus) { mode = m; stage.dataset.m = m; all('#panel section').forEach(function (e) { e.hidden = e.dataset.s.split(' ').indexOf(m) < 0; }); var end = $('.nx'); if (end) end.hidden = end.dataset.end.split(' ').indexOf(m) < 0; look(); if (focus) { var h = $('#panel section:not([hidden]) [tabindex="-1"]'); if (h) h.focus({ preventScroll: true }); } wake(); }
function put(k, v) { all('[data-f=' + k + ']').forEach(function (e) { if (e.textContent !== String(v)) e.textContent = v; }); }
function chip(k, v) { all('[data-' + k + ']').forEach(function (e) { e.setAttribute('aria-pressed', e.dataset[k] === v); }); }

/* ---------- 1. where does half the city live? ---------- */
var RAD = Math.PI / 180, CITY = function () { return fit(-1, -1, narrow ? 62 : 70, 58); };
var E = {};
E.guess = { view: CITY, start: function () { show('ask'); A.r = 0; A.c = 0; A.on = 0; },
  lev: function (i) { var a = P[i * 2], b = P[i * 2 + 1], t = Math.sin(i * 12.9898) * 43758.5; t -= Math.floor(t); var l = A.on * (.6 + .5 * t); if (A.r) { var d = Math.hypot(a - A.x, b - A.y); if (d < A.r) l = mix(.62 + .38 * t, l, A.c); } if (A.c) l = mix(l, crowd.on[own[i]] ? .7 + .3 * t : .14, A.c); return l; },
  draw: function () { road(mix(mode === 'ask' ? 1 : .42, .3, A.c)); points(['g', A.r, A.c, A.x, A.y, A.on].join(), N, P, this.lev, narrow ? .75 : 1); if (A.r > .05 && A.c < 1) { x.globalAlpha = 1 - A.c; ring(A.x, A.y, A.r, GOLD, 1.6, 'rgba(217,183,119,.05)'); dot(A.x, A.y, INK, 5); x.globalAlpha = 1; } names(mode === 'ask' ? 1 : .0); if (A.r && mode !== 'ask' && !tw.r) put('r', km(A.r)); else if (tw.r) put('r', km(A.r)); },
  tap: function (a, b) { if (mode !== 'ask' || tw.r) return; a = clamp(a, -36, 36); b = clamp(b, -32, 32); A.x = a; A.y = b; A.r = 0; A.c = 0; var r = K.radius(cells, a, b, .5), more = r - tight.r; put('v', more < .25 ? T('هذه تقريبًا أصغر دائرة ممكنة.', 'This is almost the smallest circle possible.') : T('نصف قطر دائرتك أكبر من نصف قطر أصغر دائرة بـ' + km(more) + ' كيلومتر.', 'Its radius is ' + km(more) + ' km more than the smallest possible circle.')); show('res', true); go('on', .16, 1.6); go('r', r, 2.8); say(T('احتجنا دائرة نصف قطرها ' + km(r) + ' كيلومتر', 'It took a circle with a radius of ' + km(r) + ' km')); },
  best: function () { show('best', true); go('x', tight.x, 1.4); go('y', tight.y, 1.4); go('r', tight.r, 1.4); },
  crowd: function () { show('crowd', true); go('c', 1, 1.8); }, again: function () { delete tw.r; delete tw.on; A.r = 0; A.c = 0; A.on = 0; show('ask', true); } };
var tight = { x: 3.7889, y: -2.5995, r: 14.5237 }, crowd = null;   /* K.tightest() gives this; checks/calc.test.mjs compares */

/* ---------- charts ---------- */
function plot(y0, y1, v0, v1) { var l = box.x + (narrow ? 34 : 60), r = box.x + box.w - (narrow ? 14 : 30), t = box.y + 14, b = box.y + box.h - 30; return { l: l, r: r, t: t, b: b, x: function (y) { return l + (y - y0) / (y1 - y0) * (r - l); }, y: function (v) { return b - (v - v0) / (v1 - v0) * (b - t); }, year: function (a) { return y0 + (a - l) / (r - l) * (y1 - y0); }, val: function (q) { return v0 + (b - q) / (b - t) * (v1 - v0); } }; }
function grid(p, vs, ys, al) { x.globalAlpha = al === undefined ? 1 : al; vs.forEach(function (v) { var b = p.y(v); if (b < p.t - 6 || b > p.b + 1) return; x.fillStyle = v ? 'rgba(234,212,166,.12)' : 'rgba(234,212,166,.4)'; x.fillRect(p.l, b, p.r - p.l, 1); text((v / 1e6).toFixed(v % 1e6 ? 1 : 0), p.l - 8, b, num(13, 400), SOFT, 'right', 0); }); ys.forEach(function (y) { var a = p.x(y); if (a > p.l - 4 && a < p.r + 4) text(String(y), a, p.b + 17, num(13, 400), SOFT, 'center', 0); }); x.globalAlpha = 1; }
function line(p, pts, col, w, dash) { x.beginPath(); pts.forEach(function (q, i) { x[i ? 'lineTo' : 'moveTo'](p.x(q[0]), p.y(q[1])); }); x.setLineDash(dash || []); x.strokeStyle = col; x.lineWidth = w; x.lineJoin = x.lineCap = 'round'; x.stroke(); x.setLineDash([]); }
function mark(p, y, v, col) { x.beginPath(); x.arc(p.x(y), p.y(v), 5, 0, TAU); x.fillStyle = col; x.fill(); x.lineWidth = 2; x.strokeStyle = '#050505'; x.stroke(); }
var unit = function () { return T('مليون', 'million'); };

/* ---------- 2. draw what you expect ---------- */
var M = 100, mine = [], Y0 = 1997, Y1 = 2022;
E.draw = { chart: true, drag: true, view: null, plot: function () { return plot(1987, 2022, 0, 1e7); }, start: function () { mine = []; A.v = 0; show('ask'); },
  draw: function () { var p = this.plot(), k = K.POP, i, pts; grid(p, [0, 2e6, 4e6, 6e6, 8e6, 1e7], [1987, 1997, 2007, 2022]); if (!window.__thumb) text(T('السكان بالمليون', 'Residents, millions'), en ? p.l : p.r, p.t - 8, font(en ? 13 : 15), SOFT, en ? 'left' : 'right', 0);
    if (!A.v) { x.fillStyle = 'rgba(217,183,119,.05)'; x.fillRect(p.x(Y0), p.t, p.r - p.x(Y0), p.b - p.t); }
    line(p, k.slice(0, 3), GOLD, 3); if (mine.length) { pts = []; for (i = 0; i <= M; i++) if (mine[i] !== undefined) pts.push([Y0 + i * (Y1 - Y0) / M, mine[i]]); line(p, pts, INK, 3, [2, 7]); }
    else { var a = p.x(Y0), b = p.y(k[2][1]); text(T('ارسم من هنا', 'Draw from here'), a + 16, b + 26, font(en ? 15 : 18), INK, 'left'); }
    if (A.v) { var e = mix(Y0, Y1, A.v), r = [k[2]]; k.slice(3).forEach(function (q) { if (q[0] < e) r.push(q); }); r.push([e, K.popAt(e)]); line(p, r, GOLD, 3.5); k.slice(3).forEach(function (q) { if (q[0] <= e + .01) mark(p, q[0], q[1], GOLD); }); }
    k.slice(0, 3).forEach(function (q) { mark(p, q[0], q[1], GOLD); }); if (mine.length) mark(p, Y1, mine[M] || mine[mine.length - 1], INK); },
  fill: function (i, v, j, u) { if (j === undefined) { mine[i] = v; return; } var a = Math.min(i, j), b = Math.max(i, j), n; for (n = a; n <= b; n++) mine[n] = a === b ? v : mix(i < j ? v : u, i < j ? u : v, (n - a) / (b - a)); },
  down: function (a, b, q, r) { if (mode !== 'ask' && mode !== 'set') return; var p = this.plot(), i = clamp(Math.round((p.year(q) - Y0) / (Y1 - Y0) * M), 0, M), v = clamp(p.val(r), 0, 1e7); if (!mine.length) { mine[0] = K.POP[2][1]; this.fill(0, mine[0], i, v); } else this.fill(i, v); this.i = i; this.u = v; this.tail(); },
  move: function (a, b, q, r) { if (this.i === undefined) return; var p = this.plot(), i = clamp(Math.round((p.year(q) - Y0) / (Y1 - Y0) * M), 0, M), v = clamp(p.val(r), 0, 1e7); this.fill(this.i, this.u, i, v); this.i = i; this.u = v; mine[0] = K.POP[2][1]; this.tail(); },
  tail: function () { put('m', mil(mine[this.i === undefined ? M : this.i])); wake(); }, up: function () { if (this.i === undefined) return; this.i = undefined; var n = mine.length - 1; if (n < M * .55) return; while (n < M) { n++; mine[n] = mine[n - 1]; } $('#yv').value = mine[M] / 1e6; if (mode === 'ask') show('set'); put('m', mil(mine[M])); },
  slide: function (v) { mine = []; this.fill(0, K.POP[2][1], M, v * 1e6); put('m', mil(mine[M])); if (mode === 'ask') show('set'); wake(); },
  reveal: function () { var a = mine[M], b = K.POP[5][1], d = a - b; put('v', Math.abs(d) < 35e4 ? T('توقعك دقيق جدًا.', 'That is very accurate.') : d < 0 ? T('المدينة كبرت أكثر مما توقعت.', 'The city grew more than you expected.') : T('المدينة كبرت أقل مما توقعت.', 'The city grew less than you expected.')); A.v = .001; show('res', true); go('v', 1, 2.6); say(T('الرقم الفعلي 7.0 مليون', 'The real figure is 7.0 million')); },
  again: function () { this.start(); } };

/* ---------- 3. 2002 and today ---------- */
var then = null;
E.then = { drag: true, view: CITY, start: function () { show('one'); A.w = 1; go('w', .5, 2.2); $('#wipe').value = 50; this.tell(); },
  lev: function (i) { var t = Math.sin(i * 12.9898) * 43758.5; return .55 + .45 * (t - Math.floor(t)); }, edge: function () { return box.x + A.w * box.w; },
  draw: function () { var e = this.edge(), i; road(.35); x.save(); x.beginPath(); x.rect(e, 0, W, H); x.clip(); points('t', N, P, this.lev, narrow ? .75 : 1); x.restore();
    var p = new Path2D(); then.forEach(function (g) { g.forEach(function (q, n) { p[n ? 'lineTo' : 'moveTo'](px(q[0]), py(q[1])); }); p.closePath(); });
    x.save(); x.beginPath(); x.rect(0, 0, e, H); x.clip(); x.fillStyle = 'rgba(217,183,119,.5)'; x.shadowColor = 'rgba(217,183,119,.6)'; x.shadowBlur = 24 * D; x.fill(p); x.restore(); x.strokeStyle = 'rgba(244,240,232,.75)'; x.lineWidth = 1.3; x.stroke(p);
    x.fillStyle = INK; x.fillRect(e - 1, box.y, 2, box.h); x.beginPath(); x.arc(e, box.y + box.h / 2, 17, 0, TAU); x.fillStyle = INK; x.fill(); x.strokeStyle = '#050505'; x.lineWidth = 2; for (i = -1; i < 2; i += 2) { x.beginPath(); x.moveTo(e + i * 5, box.y + box.h / 2 - 5); x.lineTo(e + i * 10, box.y + box.h / 2); x.lineTo(e + i * 5, box.y + box.h / 2 + 5); x.stroke(); }
    if (A.w > .12) text('2002', e - 12, box.y + 14, num(17, 500), INK, 'right'); if (A.w < .88) text('2023', e + 12, box.y + 14, num(17, 500), GOLD, 'left'); names(narrow ? 0 : .8); },
  down: function (a, b, q) { delete tw.w; A.w = clamp((q - box.x) / box.w, 0, 1); $('#wipe').value = A.w * 100; this.tell(); wake(); }, move: function (a, b, q) { this.down(a, b, q); }, slide: function (v) { delete tw.w; A.w = v / 100; this.tell(); wake(); },
  tell: function () { var v = Math.round($('#wipe').value); $('#wipe').setAttribute('aria-valuetext', T('2002 على ' + v + '% من الخريطة، و2023 على الباقي', '2002 on ' + v + '% of the map, 2023 on the rest')); } };

/* ---------- 4. a hundred people ---------- */
var hun = null;
E.hundred = { view: CITY, start: function () { var h = K.hundred(cells), mx = 2.37, my = -9.28; h.sort(function (a, b) { return Math.hypot(a[0] - mx, a[1] - my) - Math.hypot(b[0] - mx, b[1] - my); }); hun = { at: h, band: K.per100(K.bands(cells, mx, my, [5, 10, 15, 20, 25, 30])), from: null, to: null }; A.p = 1; hun.k = 'a'; hun.from = hun.to = 'a'; chip('k', 'a'); show('a'); },
  lev: function (i) { return .16 + (i % 3) * .05; },
  spot: function (k, n) {
    if (k === 'a') return [px(hun.at[n][0]), py(hun.at[n][1]), narrow ? 5 : 7.5];
    var i = 0, t = 0, u, w, r; if (k === 'b') { while (n >= t + hun.band[i]) t += hun.band[i++]; r = Math.min(box.h / 7, 44); u = Math.min((box.w - (narrow ? 120 : 152) - 28) / 22, 26); w = box.y + (box.h - r * 7) / 2 + r * (i + .5); return [en ? box.x + (narrow ? 120 : 152) + u * (n - t + .5) : box.x + box.w - (narrow ? 120 : 152) - u * (n - t + .5), w, Math.min(u * .38, r * .36)]; }
    var g = this.grid(), s, q; if (n < 50) { i = n < 44 ? n >> 2 : 11 + ((n - 44) / 3 | 0); q = n < 44 ? n % 4 : (n - 44) % 3; s = [[.28, .28], [.72, .28], [.28, .72], [.72, .72]][q]; } else { i = 13 + Math.floor((n - 50) * 87 / 50); s = [.5, .5]; }
    return [g.x + (i % 10 + s[0]) * g.s, g.y + (Math.floor(i / 10) + s[1]) * g.s, g.s * .15]; },
  grid: function () { var s = Math.min(box.w, box.h, 560) / 10; return { x: box.x + (box.w - s * 10) / 2, y: box.y + (box.h - s * 10) / 2, s: s }; },
  draw: function () { var i, a, b, k, me = this, f = hun.from, t = hun.to, show1 = function (z) { return z === t ? A.p : z === f ? 1 - A.p : 0; };
    if (show1('a')) { road(.34 * show1('a')); x.globalAlpha = show1('a'); points('h', N, P, this.lev, narrow ? .75 : 1, null, show1('a')); x.globalAlpha = 1; } names(narrow ? 0 : show1('a') * .7);
    var lb = T(['أقل من 5 كم', 'من 5 إلى 10 كم', 'من 10 إلى 15 كم', 'من 15 إلى 20 كم', 'من 20 إلى 25 كم', 'من 25 إلى 30 كم', 'أكثر من 30 كم'], ['Under 5 km', '5–10 km', '10–15 km', '15–20 km', '20–25 km', '25–30 km', 'Over 30 km']);
    if (show1('b')) { x.globalAlpha = show1('b'); var h = Math.min(box.h / 7, 44), y = box.y + (box.h - h * 7) / 2; for (i = 0; i < 7; i++) { text(lb[i], en ? box.x : box.x + box.w, y + h * (i + .5), font(en ? narrow ? 13 : 15 : narrow ? 15 : 18), SOFT, en ? 'left' : 'right', 0); var u = Math.min((box.w - (narrow ? 120 : 152) - 28) / 22, 26), e = (narrow ? 120 : 152) + u * hun.band[i] + 6; text(String(hun.band[i]), en ? box.x + e : box.x + box.w - e, y + h * (i + .5), num(15, 500), INK, en ? 'left' : 'right', 0); } x.globalAlpha = 1; }
    if (show1('c')) { var g = this.grid(); x.globalAlpha = show1('c'); for (i = 0; i < 100; i++) { x.fillStyle = i < 13 ? 'rgba(217,183,119,.42)' : 'rgba(234,212,166,.07)'; x.fillRect(g.x + (i % 10) * g.s + 1, g.y + Math.floor(i / 10) * g.s + 1, g.s - 2, g.s - 2); } x.globalAlpha = 1; }
    for (i = 0; i < 100; i++) { a = me.spot(f, i); b = me.spot(t, i); k = ease(clamp(A.p * 1.5 - i / 200, 0, 1)); x.beginPath(); x.arc(mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k), 0, TAU); x.fillStyle = t === 'c' || f === 'c' ? (i < 50 ? INK : GOLD) : GOLD; x.fill(); } },
  pick: function (k) { if (hun.to === k) return; hun.from = hun.to; hun.to = k; chip('k', k); show(k); A.p = 0; go('p', 1, 1.6, null, true); } };

/* ---------- 5. the middle of everyone ---------- */
var mid = null;
E.centre = { view: CITY, start: function () { mid = mid || K.mean(cells); A.m = 0; A.d = 0; this.g = null; show('ask'); },
  lev: function (i) { var t = Math.sin(i * 12.9898) * 43758.5; return (.42 + .45 * (t - Math.floor(t))) * (1 - .55 * A.d); },
  draw: function () { road(.4); var at = P, i; if (A.m) { at = this.b || (this.b = new Float32Array(P.length)); for (i = 0; i < N; i++) { var k = ease(clamp(A.m * 1.5 - (i % 97) / 194, 0, 1)); at[i * 2] = mix(P[i * 2], mid[0], k); at[i * 2 + 1] = mix(P[i * 2 + 1], mid[1], k); } }
    points('c' + A.m + '/' + A.d, N, at, this.lev, narrow ? .75 : 1); names(mode === 'ask' ? 1 : A.d * .8); if (A.d) { x.globalAlpha = A.d; x.setLineDash([4, 6]); x.beginPath(); x.moveTo(px(this.g[0]), py(this.g[1])); x.lineTo(px(mid[0]), py(mid[1])); x.strokeStyle = INK; x.lineWidth = 1.6; x.stroke(); x.setLineDash([]); ring(mid[0], mid[1], 1.6 + (1 - A.d) * 6, GOLD, 1.6); dot(mid[0], mid[1], GOLD, 7); x.globalAlpha = 1; } if (this.g) dot(this.g[0], this.g[1], INK, 5); },
  tap: function (a, b) { if (mode !== 'ask' || tw.m) return; var me = this; this.g = [clamp(a, -36, 36), clamp(b, -32, 32)]; var d = Math.hypot(this.g[0] - mid[0], this.g[1] - mid[1]); put('d', km(d)); put('v', d < 1.5 ? T('توقعك في مكانه تقريبًا.', 'You almost hit it.') : d < 5 ? T('قريب جدًا.', 'Very close.') : T('أبعد مما توقعت.', 'Further than you thought.')); show('wait'); go('m', 1, 2, function () { go('m', 0, 1.6, function () { show('res', true); go('d', 1, .9); say(T('المسافة ' + km(d) + ' كيلومتر', km(d) + ' km away')); }); }); },
  again: function () { this.start(); } };

/* ---------- 6. how a chart can mislead you ---------- */
E.trick = { chart: true, view: null, start: function () { this.n = 0; A.k = 1; show('t0'); },
  draw: function () { var n = this.n, k = A.k, p, q = K.POP, a = q[4], b = q[5]; if (n < 3 && !window.__thumb) text(T('السكان بالمليون', 'Residents, millions'), en ? box.x : box.x + box.w, box.y + 2, font(en ? 13 : 15), SOFT, en ? 'left' : 'right', 0);
    if (n === 0) { p = plot(1987, 2022, 0, 8e6); grid(p, [0, 2e6, 4e6, 6e6, 8e6], [1987, 1997, 2007, 2022]); line(p, q, GOLD, 3.5); q.forEach(function (o) { mark(p, o[0], o[1], GOLD); }); }
    if (n === 1) { var lo = mix(6.4e6, 0, k); p = plot(0, 2, lo, mix(7.1e6, 8e6, k)); grid(p, k < .5 ? [6.4e6, 6.6e6, 6.8e6, 7e6] : [0, 2e6, 4e6, 6e6, 8e6], []); var w = Math.min((p.r - p.l) * .24, 120); [[.5, a], [1.5, b]].forEach(function (o, i) { var h = p.y(o[1][1]), c = p.x(o[0]); x.fillStyle = i ? GOLD : '#8d7a55'; x.fillRect(c - w / 2, h, w, p.b - h); text(String(o[1][0]), c, p.b + 17, num(14, 400), SOFT, 'center', 0); text(mil(o[1][1]) + ' ' + (en ? 'M' : ''), c, h - 14, num(17, 500), INK, 'center', 0); }); }
    if (n === 2) { var y1 = mix(1991, 2022, k), v1 = mix(2.4e6, 8e6, k); p = plot(1987, y1 + .001, 0, v1); grid(p, k < .5 ? [0, 1e6, 2e6] : [0, 2e6, 4e6, 6e6, 8e6], k < .5 ? [1987, 1989, 1991] : [1987, 1997, 2007, 2022]); x.save(); x.beginPath(); x.rect(p.l - 8, p.t - 20, p.r - p.l + 16, p.b - p.t + 30); x.clip(); line(p, q, GOLD, 3.5); if (k > .05) { var g = Math.log(q[1][1] / q[0][1]) / 4, e = [], y; for (y = 1991; y <= 2010; y++) e.push([y, q[0][1] * Math.exp(g * (y - 1987))]); line(p, e, INK, 2, [2, 7]); } q.forEach(function (o) { mark(p, o[0], o[1], GOLD); }); x.restore(); }
    if (n === 3) { var f = q[5][1] / q[0][1], R = Math.min(box.h * .4, box.w * .31), r0 = R / f, r1 = R / Math.sqrt(f), r = mix(r0, r1, k), base = box.y + box.h / 2 + R * .9; x.fillStyle = '#8d7a55'; x.beginPath(); x.arc(box.x + box.w * .2, base - r, r, 0, TAU); x.fill(); x.fillStyle = GOLD; x.beginPath(); x.arc(box.x + box.w * .64, base - R, R, 0, TAU); x.fill(); text('1987', box.x + box.w * .2, base + 18, num(14, 400), SOFT, 'center', 0); text('2022', box.x + box.w * .64, base + 18, num(14, 400), SOFT, 'center', 0); text('1.4', box.x + box.w * .2, base - r * 2 - 16, num(17, 500), INK, 'center', 0); text('7.0', box.x + box.w * .64, base - R, num(narrow ? 34 : 54, 300), '#050505', 'center', 0); text(T('مليون', 'million'), box.x + box.w * .64, base - R + (narrow ? 28 : 44), font(en ? 15 : 18), '#050505', 'center', 0); } },
  next: function () { this.n++; if (this.n > 3) { this.start(); show('t0', true); return; } A.k = 0; show('t' + this.n, true); }, fix: function () { show('f' + this.n, true); go('k', 1, 1.6); } };

/* ---------- 7. Riyadh over other cities ---------- */
var other = {}, patch = null;
E.over = { drag: true, view: function () { return fit(0, 0, narrow ? 74 : 88, 66); }, start: function () { var ids = K.patch(cells), me = this; patch = { ids: ids, mask: K.mask(cells, ids), people: ids.reduce(function (s, i) { return s + cells[i][2]; }, 0) }; var f = new Path2D(), e = new Path2D(); ids.forEach(function (i) { C.HEX.forEach(function (h, k) { f[k ? 'lineTo' : 'moveTo'](cells[i][0] + h[0] * 1.02, cells[i][1] + h[1] * 1.02); }); f.closePath(); }); K.edges(cells, ids).forEach(function (s) { e.moveTo(s[0], s[1]); e.lineTo(s[2], s[3]); }); patch.f = f; patch.e = e; A.x = -2; A.y = 3; A.f = 0; show('one'); me.pick('tokyo'); },
  draw: function () { var o = other[this.c]; if (o) points('o' + this.c, o.s.n, o.s.p, o.lev, narrow ? .7 : .95, COOL); if (o) { x.save(); x.translate(px(A.x), py(A.y)); x.scale(V.s, -V.s); x.fillStyle = 'rgba(217,183,119,.34)'; x.fill(patch.f); x.lineWidth = 1.6 / V.s; x.strokeStyle = GOLD; x.stroke(patch.e); x.restore(); } names(0); },
  count: function () { var o = other[this.c], n = o && K.under(o.cells, patch.mask, A.x, A.y); if (!o) return; put('n', mil(n)); say(T(mil(n) + ' مليون', mil(n) + ' million')); wake(); },
  pick: function (c) { var me = this; this.c = c; chip('k', c); all('[data-c]').forEach(function (e) { e.hidden = e.dataset.c !== c; }); if (other[c]) { this.count(); return; } put('n', '…'); fetch(base + c + '.bin').then(function (r) { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(function (b) { var l = K.city(b); other[c] = { cells: l, s: scatter(l, 1000), lev: function (i) { var t = Math.sin(i * 12.9898) * 43758.5; return .3 + .5 * (t - Math.floor(t)); } }; if (me.c === c) me.count(); }).catch(function () { put('n', '–'); }); wake(); },
  down: function (a, b) { this.g = [a - A.x, b - A.y]; stage.classList.add('drag'); }, move: function (a, b) { if (!this.g) return; A.x = clamp(a - this.g[0], -30, 30); A.y = clamp(b - this.g[1], -26, 26); this.count(); }, up: function () { this.g = null; stage.classList.remove('drag'); }, key: function (dx, dy) { A.x = clamp(A.x + dx, -30, 30); A.y = clamp(A.y + dy, -26, 26); this.count(); } };

/* ---------- 8. as dense as another city ---------- */
E.dense = { view: CITY, start: function () { mid = mid || K.mean(cells); var o = [], i, a = new Float32Array(N * 2), me = this; for (i = 0; i < N; i++) o.push([Math.hypot(P[i * 2] - mid[0], P[i * 2 + 1] - mid[1]), i]); o.sort(function (p, q) { return p[0] - q[0]; }); this.rank = new Float32Array(N); o.forEach(function (p, k) { me.rank[p[1]] = Math.sqrt((k + .5) / N); }); this.a = P.slice(); this.b = P.slice(); this.at = a; A.m = 1; this.r = 0; show('one'); this.pick('now'); },
  lev: function (i) { var t = Math.sin(i * 12.9898) * 43758.5; return .5 + .45 * (t - Math.floor(t)); },
  draw: function () { var i, k = A.m, t = this.at; for (i = 0; i < N * 2; i++) t[i] = mix(this.a[i], this.b[i], k); road(.32); points('d' + this.c + k, N, t, this.lev, narrow ? .75 : 1); names(this.c === 'now' && k > .9 ? .9 : 0); var R = Math.sqrt(K.need(TOT, K.DENS.riyadh) / Math.PI); x.globalAlpha = k; if (this.c === 'now') ring(mid[0], mid[1], R, 'rgba(5,5,5,.85)', 7); x.setLineDash([3, 6]); ring(mid[0], mid[1], R, INK, this.c === 'now' ? 2.4 : 1.4); x.setLineDash([]); x.globalAlpha = 1; if (this.c !== 'now') { x.globalAlpha = k; ring(mid[0], mid[1], this.r + .25, GOLD, 1.6); x.globalAlpha = 1; } },
  pick: function (c) { if (this.c === c && !tw.m) return; var i, b = new Float32Array(N * 2), need = K.need(TOT, K.DENS[c === 'now' ? 'riyadh' : c]), was = parseInt(($('[data-f=n]').textContent || '0').replace(/,/g, ''), 10) || 0; this.a = this.at.slice(); if (!this.c) this.a = P.slice(); this.c = c; this.r = Math.sqrt(need / Math.PI); if (c === 'now') b = P; else for (i = 0; i < N; i++) { var g = Math.atan2(P[i * 2 + 1] - mid[1], P[i * 2] - mid[0]); b[i * 2] = mid[0] + Math.cos(g) * this.rank[i] * this.r; b[i * 2 + 1] = mid[1] + Math.sin(g) * this.rank[i] * this.r; }
    if (c !== 'now') even(b, this.r); this.b = b; chip('k', c); all('[data-c]').forEach(function (e) { e.hidden = e.dataset.c !== c; }); A.m = 0; A.n = was; go('m', 1, 1.9); tw.n = { t: performance.now(), d: reduce ? 1 : 1500, f: function (u) { put('n', nf(mix(was, need, u))); } }; look(); say(nf(need) + T(' كيلومترًا مربعًا', ' square kilometres')); } };
/* spreads the points evenly round the disc: same order by distance, golden-angle places, nearest free angle */
function even(b, r) { var o = [], i, j, W0 = 220; for (i = 0; i < N; i++) o.push([Math.hypot(b[i * 2] - mid[0], b[i * 2 + 1] - mid[1]), i, Math.atan2(b[i * 2 + 1] - mid[1], b[i * 2] - mid[0])]); o.sort(function (p, q) { return p[0] - q[0]; }); for (i = 0; i < N; i += W0) { var g = o.slice(i, i + W0).sort(function (p, q) { return p[2] - q[2]; }), s = g.map(function (q, k) { var z = i + k; return [Math.sqrt((z + .5) / N) * r, ((z * 2.39996323 + Math.PI) % TAU) - Math.PI]; }).sort(function (p, q) { return p[1] - q[1]; }); for (j = 0; j < g.length; j++) { b[g[j][1] * 2] = mid[0] + Math.cos(s[j][1]) * s[j][0]; b[g[j][1] * 2 + 1] = mid[1] + Math.sin(s[j][1]) * s[j][0]; } } }

/* ---------- 9. draw a shape, count the people ---------- */
E.shape = { drag: true, view: CITY, start: function () { this.p = []; this.in = null; A.i = 0; show('ask'); },
  lev: function (i) { var t = Math.sin(i * 12.9898) * 43758.5; t -= Math.floor(t); var l = .3 + .25 * t, q = E.shape.in; return q ? mix(l, q[i] ? .75 + .25 * t : .13, A.i) : l; },
  draw: function () { road(.36); points('s' + A.i + this.k, N, P, this.lev, narrow ? .75 : 1); var p = this.p; if (p.length > 1) { x.beginPath(); p.forEach(function (q, i) { x[i ? 'lineTo' : 'moveTo'](px(q[0]), py(q[1])); }); if (this.in) x.closePath(); x.lineWidth = 3; x.lineJoin = x.lineCap = 'round'; x.strokeStyle = GOLD; x.shadowColor = GOLD; x.shadowBlur = 12 * D; x.stroke(); x.shadowBlur = 0; } names(mode === 'ask' && !p.length ? 1 : 0); },
  down: function (a, b) { this.p = [[a, b]]; this.in = null; A.i = 0; this.on = true; }, move: function (a, b) { if (!this.on) return; var l = this.p[this.p.length - 1]; if (Math.hypot(a - l[0], b - l[1]) > .35) { this.p.push([a, b]); wake(); } },
  up: function () { if (!this.on) return; this.on = false; if (this.p.length < 8 || K.area(this.p) < 1) { this.p = []; wake(); if (mode === 'res') show('ask'); return; } this.done(); },
  done: function () { var p = this.p, n = K.within(cells, p), a = K.area(p), i, q = new Uint8Array(N); for (i = 0; i < N; i++) q[i] = K.inside(p, P[i * 2], P[i * 2 + 1]) ? 1 : 0; this.in = q; this.k = (this.k || 0) + 1; var big = n >= 1e5 ? nf(Math.round(n / 1e4) * 1e4) : near(n); put('n', big); put('a', nf(a)); put('p', (n / TOT * 100).toFixed(n / TOT < .1 ? 1 : 0) + '%'); show('res'); A.i = 0; go('i', 1, .9); say(T(big + ' ساكن', big + ' residents')); },
  demo: function () { var i, p = [], a; for (i = 0; i < 60; i++) { a = i / 60 * TAU; p.push([2 + 7 * (16 * Math.pow(Math.sin(a), 3)) / 16, -1 + 7 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]); } this.p = p; this.done(); show('res', true); }, again: function () { this.start(); } };

/* ---------- 10. four equal parts ---------- */
var QX = 2.793, QY = -2.549, QA = 1.35795;   /* K.quarters() gives this; checks/calc.test.mjs compares */
E.four = { drag: true, view: CITY, start: function () { A.x = -6; A.y = 6; A.a = QA - Math.PI / 2; A.z = 0; show('ask'); this.count(); },
  lev: function (i) { var t = Math.sin(i * 12.9898) * 43758.5, a = P[i * 2] - A.x, b = P[i * 2 + 1] - A.y, c = Math.cos(A.a), s = Math.sin(A.a), u = a * c + b * s > 0, v = -a * s + b * c > 0; return (.42 + .4 * (t - Math.floor(t))) * (u === v ? 1.05 : .66); },
  count: function () { this.f = K.four(cells, A.x, A.y, A.a); var s = this.f.share; put('v', s.map(function (v) { return Math.round(v * 100); }).sort(function (a, b) { return b - a; })[0] + '%'); wake(); },
  draw: function () { if (tw.x || tw.a) this.f = K.four(cells, A.x, A.y, A.a); road(.34); points(['q', A.x, A.y, A.a].join(), N, P, this.lev, narrow ? .75 : 1); var c = Math.cos(A.a), s = Math.sin(A.a), L = 120, me = this; x.save(); x.beginPath(); x.rect(0, box.y - 10, W, box.h + 24); x.clip(); x.strokeStyle = INK; x.lineWidth = 1.6; [[c, s], [-s, c]].forEach(function (d) { x.beginPath(); x.moveTo(px(A.x - d[0] * L), py(A.y - d[1] * L)); x.lineTo(px(A.x + d[0] * L), py(A.y + d[1] * L)); x.stroke(); }); x.restore(); dot(A.x, A.y, INK, 8);
    var pc = K.per100(me.f.share), R = narrow ? 12.5 : 15; [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(function (q, i) { var a = px(A.x + (q[0] * c - q[1] * s) * R * .75), b = py(A.y + (q[0] * s + q[1] * c) * R * .75); a = clamp(a, box.x + 34, box.x + box.w - 34); b = clamp(b, box.y + 16, box.y + box.h - (A.z ? 34 : 14)); var v = pc[i]; var bw = narrow ? 62 : 92, bh = narrow ? 34 : 50; x.fillStyle = 'rgba(5,5,5,.78)'; x.beginPath(); if (x.roundRect) x.roundRect(a - bw / 2 - A.z * 8, b - bh / 2, bw + A.z * 16, bh + A.z * (narrow ? 20 : 30), 9); else x.rect(a - bw / 2, b - bh / 2, bw, bh); x.fill(); text(v + '%', a, b + 1, num(narrow ? 25 : 38, 400), v === 25 ? GOLD : INK, 'center', 0); if (A.z) { x.globalAlpha = A.z; text(T(QK[i] + ' كم²', QK[i] + ' km²'), a, b + (narrow ? 22 : 32), font(en ? 14 : 17), INK, 'center', 0); x.globalAlpha = 1; } }); names(0); },
  down: function (a, b) { if (mode !== 'ask') return; this.g = [a - A.x, b - A.y]; if (Math.hypot(this.g[0], this.g[1]) > 9) { A.x = a; A.y = b; this.g = [0, 0]; } this.count(); }, move: function (a, b) { if (!this.g) return; A.x = clamp(a - this.g[0], -30, 30); A.y = clamp(b - this.g[1], -26, 26); this.count(); }, up: function () { if (this.g) this.check(); this.g = null; }, check: function () { if (mode === 'ask' && K.per100(this.f.share).every(function (v) { return v > 23 && v < 27; })) this.solve(true); }, key: function (dx, dy) { if (mode !== 'ask') return; A.x = clamp(A.x + dx, -30, 30); A.y = clamp(A.y + dy, -26, 26); this.count(); say(K.per100(this.f.share).map(function (v) { return v + '%'; }).join(' ')); this.check(); },
  solve: function (won) { var me = this; put('w', won === true ? T('أحسنت، قسّمتها بالتساوي تقريبًا', 'Well done, almost an equal split') : T('هذا هو الحل', 'This is the answer')); show('res', true); if (!QK) { var u = cells.filter(function (c) { return c[2] >= 300 * C.CELL; }); QK = K.four(u, QX, QY, QA).km2.map(function (v) { return Math.round(v / 10) * 10; }); } go('x', QX, 1.8); go('y', QY, 1.8); go('a', QA - Math.PI / 2, 1.8, function () { A.a = QA; me.f = K.four(cells, QX, QY, QA); go('z', 1, .7); }); }, again: function () { this.start(); } };
var QK = null;

/* ---------- sharing: the words carry the visitor's own number ---------- */
var CITYN = { tokyo: ['طوكيو', 'Tokyo'], london: ['لندن', 'London'], paris: ['باريس', 'Paris'], newyork: ['نيويورك', 'New York'], cairo: ['القاهرة', 'Cairo'], mumbai: ['مومباي', 'Mumbai'], dubai: ['دبي', 'Dubai'], now: ['الرياض', 'Riyadh'] };
function val(k) { var e = $('[data-f=' + k + ']'); return e ? e.textContent : ''; } function cityn() { return CITYN[X.c][en ? 1 : 0]; }
var SAY = {
  guess: function () { return T('دائرتي احتاجت ' + val('r') + ' كم لتجمع نصف سكان الرياض. كم تحتاج دائرتك؟', 'My circle needed ' + val('r') + ' km to hold half of Riyadh. How about yours?'); },
  draw: function () { return T('توقعت سكان الرياض في 2022 ' + val('m') + ' مليون، والفعلي 7.0. ارسم توقعك.', 'I guessed ' + val('m') + ' million people in Riyadh in 2022. The real figure is 7.0. Draw yours.'); },
  centre: function () { return T('توقعي لمركز سكان الرياض كان على بعد ' + val('d') + ' كم من المكان الصحيح. جرّب أنت.', 'I missed the centre of Riyadh’s population by ' + val('d') + ' km. Try it.'); },
  over: function () { return T(val('n') + ' مليون شخص يسكنون في ' + cityn() + ' على مساحة الرياض.', val('n') + ' million people live in ' + cityn() + ' on an area the size of Riyadh.'); },
  dense: function () { return T('بكثافة ' + cityn() + ' تكفي سكان الرياض مساحة ' + val('n') + ' كم².', 'At the density of ' + cityn() + ', ' + val('n') + ' km² would be enough for everyone in Riyadh.'); },
  shape: function () { return T('داخل الشكل الذي رسمته ' + val('n') + ' ساكن في الرياض. ارسم شكلك.', val('n') + ' people live inside my drawing in Riyadh. Draw yours.'); } };
function share(b) {
  var words = SAY[id] ? SAY[id]() : document.title.split(' | ')[0], u = stage.dataset.url, was = b.dataset.was || (b.dataset.was = b.textContent), tell = function (t) { b.textContent = t; pub.textContent = t; clearTimeout(b.t); b.t = setTimeout(function () { b.textContent = was; }, 2600); };
  var copy = function () { try { navigator.clipboard.writeText(words + '\n' + u).then(function () { tell(T('تم نسخ الرابط', 'Link copied')); }, function () { tell(T('لم يُنسخ', 'Could not copy')); }); } catch (e) { tell(T('لم يُنسخ', 'Could not copy')); } };
  if (navigator.share) navigator.share({ text: words, url: u }).catch(function (e) { if (!e || e.name !== 'AbortError') copy(); }); else copy();
}

/* ---------- hands ---------- */
X = E[id]; if (!X) return; var held = null, moved = 0;
function at(e) { var r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
if (X.drag) stage.classList.add('hold');
pad.addEventListener('pointerdown', function (e) { if (e.button || held || !X.ready) return; var p = at(e); held = { id: e.pointerId, p: p }; moved = 0; try { pad.setPointerCapture(e.pointerId); } catch (z) {} if (X.down) { X.down(ux(p[0]), uy(p[1]), p[0], p[1]); wake(); } });
pad.addEventListener('pointermove', function (e) { if (!held || e.pointerId !== held.id) return; var p = at(e); moved += Math.hypot(p[0] - held.p[0], p[1] - held.p[1]); held.p = p; if (X.move) { X.move(ux(p[0]), uy(p[1]), p[0], p[1]); wake(); } });
function lift(e) { if (!held || e.pointerId !== held.id) return; var p = held.p; held = null; if (X.up) X.up(); if (X.tap && e.type === 'pointerup' && moved < 9) X.tap(ux(p[0]), uy(p[1])); wake(); }
pad.addEventListener('pointerup', lift); pad.addEventListener('pointercancel', lift);
var cur = null;
pad.addEventListener('keydown', function (e) { var k = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (!X.ready) return; if (k && X.key) { e.preventDefault(); X.key(k[0], k[1]); } else if (X.tap && mode === 'ask') { cur = cur || [0, 0]; if (k) { e.preventDefault(); cur = [cur[0] + k[0], cur[1] + k[1]]; keyAt(cur); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); keyAt(null); X.tap(cur[0], cur[1]); } } });
function keyAt(c) { var o = X.draw; if (!X.base) X.base = o; X.draw = c ? function () { X.base(); dot(c[0], c[1], INK, 5); } : X.base; wake(); }
stage.addEventListener('click', function (e) { var b = e.target.closest('[data-go],[data-k]'); if (!b || !X.ready) return; if (b.dataset.k) X.pick(b.dataset.k); else if (b.dataset.go === 'share') share(b); else X[b.dataset.go](); });
stage.addEventListener('input', function (e) { if (X.ready && X.slide && e.target.type === 'range') X.slide(+e.target.value); });

/* ---------- start ---------- */
var get = function (u, k) { return fetch(base + u).then(function (r) { if (!r.ok) throw r.status; return r[k](); }); };
Promise.all([X.chart ? null : get('riyadh.bin', 'arrayBuffer'), id === 'then' ? get('then.json', 'json') : null]).then(function (r) {
  if (r[0]) map(C.parse(r[0])); then = r[1]; if (id === 'guess') crowd = K.crowded(cells, .5); X.ready = true; size(); X.start(); root.classList.add('on'); window.__ready = true; window.__pl = { A: A, V: V, box: function () { return box; }, mode: function () { return mode; }, px: px, py: py, busy: function () { return Object.keys(tw).length; }, X: X };
}).catch(function (e) { if (typeof e !== 'number' && window.console) console.error(e); stage.classList.add('off'); });
var rz; addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (X.ready) { size(); } }, 140); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (X.ready) { look(true); wake(); } });
})();
