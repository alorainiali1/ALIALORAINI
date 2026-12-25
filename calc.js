/* The sums behind the "try it" pages. No page access, so node can require it: see checks/calc.test.mjs. Needs core.js */
(function (G) {
'use strict';
var C = typeof module !== 'undefined' && module.exports ? require('./core.js') : G.AA, K = {};
/* 19 even sample points inside a cell, for shapes that are not circles */
K.SAMP = (function () { var o = [], i, j; for (i = -2; i <= 2; i++) for (j = -2; j <= 2; j++) if (Math.abs(i + j) <= 2) o.push([(i * .7868 + j * .0453) / 5, (i * .4538 + j * .9343) / 5]); return o; })();
K.total = function (cells) { var s = 0; cells.forEach(function (c) { s += c[2]; }); return s; };
/* average place of all residents */
K.mean = function (cells) { var x = 0, y = 0, s = 0; cells.forEach(function (c) { x += c[0] * c[2]; y += c[1] * c[2]; s += c[2]; }); return [x / s, y / s]; };
/* radius in km of the circle around (x,y) that holds the share f of all residents */
K.radius = function (cells, x, y, f) {
  var a = cells.map(function (c) { return [Math.hypot(c[0] - x, c[1] - y), c]; }).sort(function (p, q) { return p[0] - q[0]; }), want = K.total(cells) * f, hr = .56;
  function held(r) { var s = 0, i; for (i = 0; i < a.length; i++) { if (a[i][0] > r + hr) break; s += a[i][0] < r - hr ? a[i][1][2] : a[i][1][2] * C.shared(a[i][1][0] - x, a[i][1][1] - y, r) / C.CELL; } return s; }
  var lo = 0, hi = 120, i, m; for (i = 0; i < 26; i++) { m = (lo + hi) / 2; if (held(m) < want) lo = m; else hi = m; } return hi;
};
/* smallest such circle: steps downhill from the average place */
K.tightest = function (cells, f) {
  var p = K.mean(cells), t = [K.radius(cells, p[0], p[1], f), p[0], p[1]], h = 3, a, q, r, moved;
  while (h > .02) { moved = false; for (a = 0; a < 8; a++) { q = [t[1] + Math.cos(a * Math.PI / 4) * h, t[2] + Math.sin(a * Math.PI / 4) * h]; r = K.radius(cells, q[0], q[1], f); if (r < t[0] - 1e-6) { t = [r, q[0], q[1]]; moved = true; } } if (!moved) h /= 2; }
  return { r: t[0], x: t[1], y: t[2] };
};
/* the most crowded cells that together hold the share f: returns a flag per cell and how many */
K.crowded = function (cells, f) { var o = cells.map(function (c, i) { return i; }).sort(function (a, b) { return cells[b][2] - cells[a][2]; }), want = K.total(cells) * f, s = 0, on = new Uint8Array(cells.length), n = 0; while (s < want) { on[o[n]] = 1; s += cells[o[n++]][2]; } return { on: on, n: n }; };
/* winding test, so a line that crosses itself still has an inside */
K.inside = function (p, x, y) { var w = 0, i, a, b; for (i = 0; i < p.length; i++) { a = p[i]; b = p[(i + 1) % p.length]; if (a[1] <= y) { if (b[1] > y && (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]) > 0) w++; } else if (b[1] <= y && (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]) < 0) w--; } return w !== 0; };
function box(p) { var b = [1e9, 1e9, -1e9, -1e9]; p.forEach(function (q) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); }); return b; }
/* residents inside a drawn shape */
K.within = function (cells, p) { var b = box(p), s = 0; cells.forEach(function (c) { if (c[0] < b[0] - .6 || c[0] > b[2] + .6 || c[1] < b[1] - .6 || c[1] > b[3] + .6) return; var k = 0; K.SAMP.forEach(function (q) { if (K.inside(p, c[0] + q[0], c[1] + q[1])) k++; }); s += c[2] * k / 19; }); return s; };
/* km2 inside a drawn shape, on a fine grid */
K.area = function (p) { var b = box(p), n = 160, w = (b[2] - b[0]) / n, h = (b[3] - b[1]) / n, i, j, k = 0; if (!w || !h) return 0; for (i = 0; i < n; i++) for (j = 0; j < n; j++) if (K.inside(p, b[0] + (i + .5) * w, b[1] + (j + .5) * h)) k++; return k * w * h; };
/* share of people and of cells in each of the four parts made by two crossing lines at (x,y) turned by a. Order: +u+v, -u+v, -u-v, +u-v */
K.four = function (cells, x, y, a) {
  var c = Math.cos(a), s = Math.sin(a), n = [0, 0, 0, 0], m = [0, 0, 0, 0], t = 0;
  cells.forEach(function (q) { var i, u, v, k, dx = q[0] - x, dy = q[1] - y; u = dx * c + dy * s; v = -dx * s + dy * c; t += q[2];
    if (Math.abs(u) > .56 && Math.abs(v) > .56) { k = u > 0 ? v > 0 ? 0 : 3 : v > 0 ? 1 : 2; n[k] += q[2]; m[k]++; }
    else for (i = 0; i < 19; i++) { u = (dx + K.SAMP[i][0]) * c + (dy + K.SAMP[i][1]) * s; v = -(dx + K.SAMP[i][0]) * s + (dy + K.SAMP[i][1]) * c; k = u > 0 ? v > 0 ? 0 : 3 : v > 0 ? 1 : 2; n[k] += q[2] / 19; m[k] += 1 / 19; } });
  return { share: n.map(function (v) { return v / t; }), km2: m.map(function (v) { return v * C.CELL; }) };
};
/* turns two square-crossing lines until every part holds a quarter */
K.quarters = function (cells) {
  function med(a) { var c = Math.cos(a), s = Math.sin(a), l = []; cells.forEach(function (q) { K.SAMP.forEach(function (p) { l.push([(q[0] + p[0]) * c + (q[1] + p[1]) * s, q[2]]); }); }); l.sort(function (p, q) { return p[0] - q[0]; }); var h = K.total(cells) * 19 / 2, t = 0, i = 0; while ((t += l[i][1]) < h) i++; return l[i][0]; }
  function at(a) { var u = med(a), v = med(a + Math.PI / 2), c = Math.cos(a), s = Math.sin(a), x = u * c - v * s, y = u * s + v * c, f = K.four(cells, x, y, a); return { x: x, y: y, a: a, d: f.share[0] - .25, f: f }; }
  var lo = at(0), hi, k, m, i; for (k = 1; k <= 9; k++) { hi = at(k * Math.PI / 18); if (hi.d * lo.d <= 0) break; lo = hi; }
  for (i = 0; i < 16; i++) { m = at((lo.a + hi.a) / 2); if (m.d * lo.d > 0) lo = m; else hi = m; } return m;
};
/* the main built-up patch: touching cells above 1,500 residents per km2, the UN and EU line for an urban centre */
K.patch = function (cells) {
  var g = {}, key = function (x, y) { return Math.round(x * 5) + ',' + Math.round(y * 5); }, best = [], nb = [[.7868, .4538], [.0453, .9343], [-.7415, .4805]]; nb = nb.concat(nb.map(function (p) { return [-p[0], -p[1]]; }));
  cells.forEach(function (c, i) { if (c[2] >= 1500 * C.CELL) g[key(c[0], c[1])] = i; });
  function find(x, y) { var a, b, k; for (a = -1; a <= 1; a++) for (b = -1; b <= 1; b++) { k = (Math.round(x * 5) + a) + ',' + (Math.round(y * 5) + b); if (g[k] !== undefined) return k; } return null; }
  Object.keys(g).forEach(function (k) { if (g[k] === undefined) return; var q = [g[k]], o = []; delete g[k]; while (q.length) { var c = q.pop(); o.push(c); nb.forEach(function (d) { var f = find(cells[c][0] + d[0], cells[c][1] + d[1]); if (f) { q.push(g[f]); delete g[f]; } }); } if (o.length > best.length) best = o; });
  return best;
};
/* a 100 m stencil of some cells, to lay over another city */
K.mask = function (cells, ids) {
  var W = 960, H = 840, m = new Uint8Array(W * H), k = 0; ids.forEach(function (i) { var c = cells[i], x, y, u, v; for (x = Math.floor((c[0] - .6 + 48) * 10); x <= (c[0] + .6 + 48) * 10; x++) for (y = Math.floor((c[1] - .6 + 42) * 10); y <= (c[1] + .6 + 42) * 10; y++) { u = (x + .5) / 10 - 48 - c[0]; v = (y + .5) / 10 - 42 - c[1]; if (hexin(u, v) && !m[y * W + x]) { m[y * W + x] = 1; k++; } } });
  return { km2: k / 100, has: function (x, y) { x = Math.floor((x + 48) * 10); y = Math.floor((y + 42) * 10); return x >= 0 && y >= 0 && x < W && y < H && m[y * W + x] === 1; } };
};
function hexin(x, y) { var h = C.HEX, i, a, b; for (i = 0; i < 6; i++) { a = h[i]; b = h[(i + 1) % 6]; if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < -1e-9) return false; } return true; }
K.under = function (cells, mask, dx, dy) { var s = 0; cells.forEach(function (c) { var k = 0; K.SAMP.forEach(function (q) { if (mask.has(c[0] + q[0] - dx, c[1] + q[1] - dy)) k++; }); s += c[2] * k / 19; }); return s; };
/* outline of a set of cells: edges used once, as [x1,y1,x2,y2] */
K.edges = function (cells, ids) { var m = {}, h = C.HEX, o = []; ids.forEach(function (i) { for (var k = 0; k < 6; k++) { var a = h[k], b = h[(k + 1) % 6], c = cells[i], id = Math.round((c[0] + (a[0] + b[0]) / 2) * 8) + ',' + Math.round((c[1] + (a[1] + b[1]) / 2) * 8); if (m[id]) m[id] = 2; else m[id] = [c[0] + a[0], c[1] + a[1], c[0] + b[0], c[1] + b[1]]; } }); for (var k in m) if (m[k] !== 2) o.push(m[k]); return o; };
/* splits everyone into 100 groups of the same size, neighbours together: cut across the longer side each time. Gives the middle of each group */
K.hundred = function (cells) {
  var p = []; cells.forEach(function (c) { K.SAMP.forEach(function (s) { p.push([c[0] + s[0], c[1] + s[1], c[2] / 19]); }); });
  function cut(l, n, ax) { l.sort(function (a, b) { return a[ax] - b[ax]; }); var t = 0, i, o = [], w = 0, k = 1, g = []; l.forEach(function (q) { t += q[2]; }); for (i = 0; i < l.length; i++) { g.push(l[i]); w += l[i][2]; if (w >= t * k / n && k < n) { o.push(g); g = []; k++; } } o.push(g); return o; }
  var out = [], N = [5, 5, 2, 2];
  (function go(l, d) { var x = 0, y = 0, s = 0, u = 0, v = 0; l.forEach(function (q) { x += q[0] * q[2]; y += q[1] * q[2]; s += q[2]; }); x /= s; y /= s; if (d === 4) { out.push([x, y, s]); return; } l.forEach(function (q) { u += q[2] * (q[0] - x) * (q[0] - x); v += q[2] * (q[1] - y) * (q[1] - y); }); cut(l, N[3 - d], u > v ? 0 : 1).forEach(function (g) { go(g, d + 1); }); })(p, 0); return out;
};
/* whole numbers that add up to 100 */
K.per100 = function (v) { var t = v.reduce(function (a, b) { return a + b; }, 0), r = v.map(function (x) { return x / t * 100; }), f = r.map(Math.floor), left = 100 - f.reduce(function (a, b) { return a + b; }, 0); r.map(function (x, i) { return [x - f[i], i]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, left).forEach(function (q) { f[q[1]]++; }); return f; };
/* residents by distance in km from a place, one count per band */
K.bands = function (cells, x, y, at) { var o = at.map(function () { return 0; }); o.push(0); cells.forEach(function (c) { K.SAMP.forEach(function (s) { var d = Math.hypot(c[0] + s[0] - x, c[1] + s[1] - y), i = 0; while (i < at.length && d >= at[i]) i++; o[i] += c[2] / 19; }); }); return o; };
/* another city's file: count, then x, y (2 m steps) and people */
K.city = function (ab) { var d = new DataView(ab), n = d.getUint16(0, true), o = [], i; for (i = 0; i < n; i++) o.push([d.getInt16(2 + i * 6, true) / 500, d.getInt16(4 + i * 6, true) / 500, d.getUint16(6 + i * 6, true)]); return o; };
/* where the people fit at a given density */
K.need = function (people, perKm2) { return people / perKm2; };
/* population of Riyadh city. Royal Commission for Riyadh City study of 1437 AH, table 1-3; the last one is the 2022 census */
K.POP = [[1987, 1389500], [1991, 2083400], [1997, 3116800], [2004, 4260192], [2016, 6506700], [2022, 7009120]];
/* residents per km2 in 2020: European Commission JRC, by way of Our World in Data */
K.DENS = { riyadh: 6069, cairo: 15688, mumbai: 26696, paris: 6773, dubai: 5266 };
K.popAt = function (y) { var p = K.POP, i = 1; if (y <= p[0][0]) return p[0][1]; while (i < p.length - 1 && y > p[i][0]) i++; return C.mix(p[i - 1][1], p[i][1], C.clamp((y - p[i - 1][0]) / (p[i][0] - p[i - 1][0]), 0, 1)); };
C.calc = K; if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : this);
