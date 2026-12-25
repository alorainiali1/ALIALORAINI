/* The article's figure: every populated cell is one point. The points leave the map and write their own count: 712 and 4,907. Needs core.js, calc.js */
(function () {
'use strict';
var C = window.AA, K = C && C.calc, f = document.querySelector('.dots'); if (!K || !f) return;
var cv = f.querySelector('canvas'), b = f.querySelector('button'), x = cv.getContext('2d'), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, W, H, D, cells, on, hot = [], rest = [], P = null, k = 0, to = 0, t0 = 0, from = 0, raf = 0;
/* exactly n points spread evenly inside the digits */
function digits(s, n, cx, cy, w, h) {
  var c = document.createElement('canvas'), q = 3, g, d, i, j, sp, lo, hi, o, z = h; c.width = Math.ceil(w * q); c.height = Math.ceil(h * 1.3 * q); g = c.getContext('2d'); g.font = '600 100px "Inter Tight",sans-serif'; z = Math.min(h * 1.32, w / g.measureText(s).width * 100 * .97);
  g.font = '600 ' + z * q + 'px "Inter Tight",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, c.width / 2, c.height / 2); d = g.getImageData(0, 0, c.width, c.height).data;
  function grid(e) { var r = [], u, v, m = 0; for (v = e / 2; v < c.height; v += e * .866, m++) for (u = m % 2 ? e : e / 2; u < c.width; u += e) if (d[((v | 0) * c.width + (u | 0)) * 4 + 3] > 127) r.push([u, v]); return r; }
  lo = .8; hi = 80; for (i = 0; i < 26; i++) { sp = (lo + hi) / 2; if (grid(sp).length >= n) lo = sp; else hi = sp; } o = grid(lo); j = o.length - n; if (j > 0) { var e = o.length / j, keep = []; for (i = 0; i < o.length; i++) if (Math.floor((i + 1) / e + 1e-9) === Math.floor(i / e + 1e-9)) keep.push(o[i]); o = keep; while (o.length > n) o.pop(); }
  return { p: o.map(function (p) { return [cx + p[0] / q - w / 2, cy + p[1] / q - h * .65]; }), gap: lo / q };
}
function lay() {
  W = cv.clientWidth; H = cv.clientHeight; D = Math.min(devicePixelRatio || 1, 2); cv.width = W * D; cv.height = H * D; var s = Math.min(W / 76, H / 62), a = digits('712', hot.length, W / 2, H * .25, Math.min(W * .62, 430), H * .34), z = digits('4,907', rest.length, W / 2, H * .74, Math.min(W * .96, 640), H * .36);
  function put(ids, g) { var o = g.p.slice().sort(function (p, q) { return p[0] - q[0]; }); return ids.slice().sort(function (p, q) { return cells[p][0] - cells[q][0]; }).map(function (c, i) { return [W / 2 + (cells[c][0] + 1) * s, H / 2 - (cells[c][1] + 1) * s, o[i][0], o[i][1], (i * .618) % 1]; }); }
  P = [put(rest, z), put(hot, a)]; P.r = [z.gap, a.gap]; P.s = s; window.__dots = { count: [P[1].length, P[0].length], at: function () { return k; } };
}
function draw() { x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, W, H); [0, 1].forEach(function (n) { x.fillStyle = n ? '#F4DFAE' : '#a88c56'; P[n].forEach(function (p) { var u = C.ease(C.clamp(k * 1.6 - p[4] * .6, 0, 1)), r = C.mix(Math.max(.9, P.s * .34), Math.max(.55, P.r[n] * .37), u); x.beginPath(); x.arc(C.mix(p[0], p[2], u), C.mix(p[1], p[3], u), r, 0, 6.2832); x.fill(); }); }); }
function tick(now) { raf = 0; var u = C.clamp((now - t0) / 2600, 0, 1); k = C.mix(from, to, u); draw(); if (u < 1) raf = requestAnimationFrame(tick); }
function go(v) { to = v; b.textContent = b.dataset[v ? 'map' : 'num']; if (reduce) { k = v; draw(); return; } from = k; t0 = performance.now(); if (!raf) raf = requestAnimationFrame(tick); }
function start() {
  Promise.all([fetch(cv.dataset.src).then(function (r) { if (!r.ok) throw r.status; return r.arrayBuffer(); }), document.fonts ? document.fonts.load('600 100px "Inter Tight"', '0') : 0]).then(function (r) {
    cells = C.parse(r[0]).cells; on = K.crowded(cells, .5).on; cells.forEach(function (c, i) { (on[i] ? hot : rest).push(i); }); f.classList.add('on'); lay(); if (reduce) go(1); else { draw(); setTimeout(function () { go(1); }, 1100); } b.addEventListener('click', function () { go(to ? 0 : 1); });
    var z; addEventListener('resize', function () { clearTimeout(z); z = setTimeout(function () { if (cv.clientWidth !== W) { lay(); draw(); } }, 150); });
  }).catch(function () { f.hidden = true; });
}
if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); start(); } }, { threshold: .35 }); io.observe(f); } else start();
})();
