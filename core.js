/* Shared by the opening, the station page and the tests: map data, the service calculation, Riyadh's sun, guest names.
   No page access at load time, so node can require it: see checks/core.test.mjs */
(function (G) {
'use strict';
var C = {}, D2R = Math.PI / 180;
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function mix(a, b, t) { return a + (b - a) * t; }
C.clamp = clamp; C.mix = mix;
C.seg = function (v, a, b) { return clamp((v - a) / (b - a), 0, 1); };
C.ease = function (t) { return t * t * t * (t * (t * 6 - 15) + 10); };

/* ---------- map file: roads (OpenStreetMap) and residents per hexagon (Kontur 2023). Units: km from 24.715 N, 46.69 E ---------- */
var UNIT = 1 / 500, LAT0 = 24.715, LON0 = 46.69, KY = 110.6, KX = 111.32 * Math.cos(24.7 * D2R);
C.toXY = function (lat, lon) { return [(lon - LON0) * KX, (lat - LAT0) * KY]; };
C.parse = function (ab) {
  var d = new DataView(ab), o = 4, nc = d.getUint16(o, true), net = [], lens = [], i, j, k; o += 2;
  for (i = 0; i < nc; i++) { var n = d.getUint16(o, true), a = []; o += 2; for (j = 0; j < n; j++) { a.push(d.getUint16(o, true)); o += 2; } lens.push(a); }
  if (o % 2) o++;
  for (i = 0; i < nc; i++) { var ws = []; for (j = 0; j < lens[i].length; j++) { var w = new Float32Array(lens[i][j] * 2); for (k = 0; k < w.length; k++) { w[k] = d.getInt16(o, true) * UNIT; o += 2; } ws.push(w); } net.push(ws); }
  var m = d.getUint16(o, true), cells = []; o += 2;
  for (i = 0; i < m; i++) { cells.push([d.getInt16(o, true) * UNIT, d.getInt16(o + 2, true) * UNIT, d.getUint16(o + 4, true)]); o += 6; }
  return { net: net, cells: cells };
};

/* ---------- residents served ----------
   The cells form one lattice of equal hexagons. Residents are taken as spread evenly inside a cell,
   so a cell gives the share of its area that lies inside the service circle. */
var LA = [.7868, .4538], LB = [.0453, .9343];
C.CELL = LA[0] * LB[1] - LA[1] * LB[0];                 /* km2 */
C.HEX = (function () {
  var n = [LA, LB, [LB[0] - LA[0], LB[1] - LA[1]]], v = [], i; n = n.concat(n.map(function (p) { return [-p[0], -p[1]]; }));
  for (i = 0; i < 6; i++) { var a = n[i], b = n[(i + 1) % 6], q = 2 * (a[0] * b[1] - a[1] * b[0]), A = a[0] * a[0] + a[1] * a[1], B = b[0] * b[0] + b[1] * b[1]; v.push([(b[1] * A - a[1] * B) / q, (a[0] * B - b[0] * A) / q]); }
  return v;
})();
var HR = Math.max.apply(null, C.HEX.map(function (p) { return Math.hypot(p[0], p[1]); }));
C.R = .8;                                               /* service distance in km, straight line */
C.EDGE = { x: 40 - C.R - HR, y: 34 - C.R - HR };        /* beyond this a circle would reach outside the data */
C.clampSite = function (x, y) { return [clamp(x, -C.EDGE.x, C.EDGE.x), clamp(y, -C.EDGE.y, C.EDGE.y)]; };
/* area shared by the hexagon at (cx,cy) and a circle of radius r at the origin */
C.shared = function (cx, cy, r) {
  var s = 0, H = C.HEX, i, dc = Math.hypot(cx, cy);
  if (dc >= r + HR) return 0;
  if (dc <= r - HR) return C.CELL;
  for (i = 0; i < 6; i++) { var p = H[i], q = H[(i + 1) % 6]; s += wedge(cx + p[0], cy + p[1], cx + q[0], cy + q[1], r); }
  return Math.abs(s);
};
function arc(ax, ay, bx, by, r) { return r * r * Math.atan2(ax * by - ay * bx, ax * bx + ay * by) / 2; }
function wedge(ax, ay, bx, by, r) {
  var dx = bx - ax, dy = by - ay, a = dx * dx + dy * dy, b = 2 * (ax * dx + ay * dy), c = ax * ax + ay * ay - r * r, q = b * b - 4 * a * c;
  if (q <= 0) return arc(ax, ay, bx, by, r);
  q = Math.sqrt(q); var t1 = (-b - q) / (2 * a), t2 = (-b + q) / (2 * a);
  if (t1 >= 1 || t2 <= 0) return arc(ax, ay, bx, by, r);
  var u = Math.max(0, t1), v = Math.min(1, t2), px = ax + dx * u, py = ay + dy * u, qx = ax + dx * v, qy = ay + dy * v;
  return (u > 0 ? arc(ax, ay, px, py, r) : 0) + (px * qy - py * qx) / 2 + (v < 1 ? arc(qx, qy, bx, by, r) : 0);
}
C.index = function (cells) {
  var g = {}; cells.forEach(function (c, i) { var k = Math.floor(c[0]) + ',' + Math.floor(c[1]); (g[k] = g[k] || []).push(i); });
  function served(x, y, r) {
    r = r || C.R; var s = 0, m = r + HR, i, j, k, l, c;
    for (i = Math.floor(x - m); i <= Math.floor(x + m); i++) for (j = Math.floor(y - m); j <= Math.floor(y + m); j++) { l = g[i + ',' + j]; if (l) for (k = 0; k < l.length; k++) { c = cells[l[k]]; s += c[2] * C.shared(c[0] - x, c[1] - y, r) / C.CELL; } }
    return s;
  }
  return { cells: cells, served: served };
};
/* Looks for the best place. step(n) checks n more candidates and returns true at the end.
   Candidates: the middle, corners and half-edges of every populated cell, then a fine search around the 60 strongest. */
C.search = function (ix) {
  var off = [[0, 0]], S = { checked: 0, heat: new Float32Array(ix.cells.length), best: null }, i = 0, top = [];
  C.HEX.forEach(function (p, k) { var q = C.HEX[(k + 1) % 6]; if (k < 2) off.push(p); if (k < 3) off.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); });
  function val(x, y) { S.checked++; return ix.served(x, y); }
  S.step = function (n) {
    while (n-- > 0) {
      if (i < ix.cells.length) {
        var c = ix.cells[i]; off.forEach(function (o, k) { var p = C.clampSite(c[0] + o[0], c[1] + o[1]), v = val(p[0], p[1]); if (!k) S.heat[i] = v; top.push([v, p[0], p[1]]); });
        if (++i === ix.cells.length || top.length > 4000) { top.sort(function (a, b) { return b[0] - a[0]; }); top.length = Math.min(60, top.length); }
      } else if (top.length) {
        var t = top.shift(), h = .16; while (h > .002) { var moved = false; for (var a = 0; a < 8; a++) { var q = C.clampSite(t[1] + Math.cos(a * Math.PI / 4) * h, t[2] + Math.sin(a * Math.PI / 4) * h), w = val(q[0], q[1]); if (w > t[0]) { t = [w, q[0], q[1]]; moved = true; } } if (!moved) h /= 2; }
        if (!S.best || t[0] > S.best.n) S.best = { n: t[0], x: t[1], y: t[2] };
      } else { S.done = true; return true; }
    }
    return false;
  };
  return S;
};
C.round = function (n) { return n < 1000 ? Math.round(n / 10) * 10 : Math.round(n / 100) * 100; };   /* no false precision */
C.score = function (n, best) { return clamp(Math.floor(n / best * 100 + .05), 0, 100); };
/* a station in an address: #v-4000-4000, ten-metre steps, shifted to stay positive */
C.siteHash = function (x, y) { return 'v-' + Math.round(x * 100 + 4000) + '-' + Math.round(y * 100 + 4000); };
C.siteFrom = function (h) { var m = /^#?v-(\d{1,4})-(\d{1,4})$/.exec(h || ''); if (!m) return null; var x = (m[1] - 4000) / 100, y = (m[2] - 4000) / 100, p = C.clampSite(x, y); return p; };

/* ---------- Riyadh's own time and sun (UTC+3, no daylight saving), whatever clock the visitor has ---------- */
C.minutes = function (ms) { var m = (ms / 60000 + 180) % 1440; return m < 0 ? m + 1440 : m; };
C.atMinute = function (ms, min) { var day = Math.floor((ms / 60000 + 180) / 1440); return (day * 1440 + min - 180) * 60000; };
C.sun = function (ms, lat, lon) {
  lat = (lat === undefined ? 24.7 : lat) * D2R; lon = lon === undefined ? 46.69 : lon;
  var T = (ms / 86400000 + 2440587.5 - 2451545) / 36525, L = (280.46646 + T * (36000.76983 + T * .0003032)) % 360, M = (357.52911 + T * (35999.05029 - .0001537 * T)) * D2R, e = .016708634 - T * .000042037;
  var c = Math.sin(M) * (1.914602 - T * .004817) + Math.sin(2 * M) * .019993 + Math.sin(3 * M) * .000289, om = (125.04 - 1934.136 * T) * D2R, lam = (L + c - .00569 - .00478 * Math.sin(om)) * D2R, ob = (23.439291 - .0130042 * T + .00256 * Math.cos(om)) * D2R;
  var dec = Math.asin(Math.sin(ob) * Math.sin(lam)), y = Math.pow(Math.tan(ob / 2), 2), l2 = L * D2R;
  var eq = 4 / D2R * (y * Math.sin(2 * l2) - 2 * e * Math.sin(M) + 4 * e * y * Math.sin(M) * Math.cos(2 * l2) - .5 * y * y * Math.sin(4 * l2) - 1.25 * e * e * Math.sin(2 * M));
  var ha = ((((ms / 60000) % 1440 + eq + 4 * lon) / 4 - 180) % 360 + 540) % 360 - 180, h = ha * D2R;
  var el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h));
  var az = Math.atan2(-Math.sin(h) * Math.cos(dec), Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.cos(h) * Math.sin(lat));
  return { el: el / D2R, az: (az / D2R + 360) % 360, up: ha < 0 };
};
/* 0 night, 1 first light, 2 sunrise, 3 day, 4 before sunset, 5 dusk */
C.phase = function (s) { return s.el < -14 ? 0 : s.up ? (s.el < -.83 ? 1 : s.el < 9 ? 2 : 3) : (s.el < -.83 ? 5 : s.el < 9 ? 4 : 3); };
/* colours by height of the sun: ground, haze at the far edge, glow of the sun, light, bright light, roads; then strength of the haze, of the glow halo and of the shadows */
var NIGHT = [[.0196, .0196, .0196], [.043, .036, .026], [0, 0, 0], [.84, .65, .36], [1, .95, .84], [.82, .63, .34], .55, 1, 0];
var UP = [[-14, NIGHT], [-7, [[.024, .033, .062], [.135, .150, .270], [.200, .080, .105], [.80, .66, .47], [1, .93, .86], [.62, .56, .52], 1, .9, 0]],
  [-1, [[.052, .040, .062], [.380, .195, .175], [.330, .150, .070], [.96, .70, .42], [1, .93, .82], [.86, .60, .42], 1, .8, .1]],
  [5, [[.090, .062, .045], [.450, .285, .150], [.300, .190, .080], [1, .78, .48], [1, .96, .87], [.96, .72, .42], 1, .6, .75]],
  [22, [[.150, .115, .074], [.430, .335, .215], [.160, .120, .060], [1, .87, .64], [1, 1, .96], [1, .85, .60], 1, .42, .8]], [60, [[.172, .134, .088], [.440, .350, .232], [.120, .095, .055], [1, .90, .70], [1, 1, .98], [1, .88, .66], 1, .38, .8]]];
var DOWN = [[-14, NIGHT], [-7, [[.036, .024, .056], [.215, .095, .190], [.170, .050, .055], [.88, .62, .40], [1, .92, .82], [.74, .52, .42], 1, 1, 0]],
  [-1, [[.066, .033, .042], [.400, .150, .095], [.330, .115, .040], [1, .66, .34], [1, .92, .78], [.96, .58, .32], 1, .85, .1]],
  [5, [[.105, .064, .036], [.450, .240, .100], [.320, .165, .050], [1, .74, .38], [1, .95, .82], [1, .68, .34], 1, .6, .75]], UP[4], UP[5]];
C.look = function (s) {
  var K = s.up ? UP : DOWN, i = 0, e = clamp(s.el, K[0][0], K[5][0]); while (i < 4 && e > K[i + 1][0]) i++;
  var a = K[i], b = K[i + 1], t = clamp((e - a[0]) / (b[0] - a[0]), 0, 1), m = a[1].map(function (v, j) { return v.length ? v.map(function (q, n) { return mix(q, b[1][j][n], t); }) : mix(v, b[1][j], t); });
  return { ground: m[0], haze: m[1], sun: m[2], light: m[3], hot: m[4], road: m[5], hz: m[6], halo: m[7], shade: m[8], el: s.el, az: s.az };
};
C.clock = function (min, en) { min = Math.floor(min) % 1440; var h = Math.floor(min / 60), m = ('0' + min % 60).slice(-2); return (h % 12 || 12) + ':' + m + ' ' + (h < 12 ? (en ? 'AM' : 'ص') : (en ? 'PM' : 'م')); };
/* background pass, shared by both scenes. gp: where the sun stands on the screen; dir: +1 haze at the top, -1 at the bottom */
C.SKYV = 'attribute vec2 v;varying vec2 u;void main(){u=v;gl_Position=vec4(v,0.,1.);}';
C.SKYF = 'precision highp float;varying vec2 u;uniform vec3 a,b,c;uniform vec2 gp;uniform float dir,hz,asp,low;' +
  'float n(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}' +
  'void main(){float y=clamp(u.y*dir*.5+.5,0.,1.);vec2 d=(u-gp)*vec2(min(asp,1.6)*.75,1.);float l=dot(d,d);' +
  'vec3 k=mix(a,b,pow(y,2.4)*hz)+c*(exp(-l*1.6)+.55*exp(-l*9.));k=mix(k,vec3(.0196),low*smoothstep(-.35,-.98,u.y));' +
  'gl_FragColor=vec4(k+(n(gl_FragCoord.xy)-.5)/170.,1.);}';

/* ---------- guest names: #to-<code>. A name shows only with the owner's signature (ECDSA P-256) ---------- */
var AB = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
C.cleanName = function (s) {   /* letters of Arabic or Latin, space, dot, hyphen, apostrophe; 1 to 28 signs, 4 words at most. '' when it does not fit */
  s = String(s === undefined || s === null ? '' : s).normalize('NFC').replace(/[\u064B-\u0652\u0640]/g, '').replace(/\u2019/g, "'").replace(/\s+/g, ' ').trim();
  if (!s || s.length > 28 || s.split(' ').length > 4) return '';
  if (!/^[\u0621-\u064A\u0671\u067E\u0686\u0698\u06A4\u06A9\u06AF\u06CCA-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u017F .'-]+$/.test(s) || !/[\u0621-\u06CCA-Za-z\u00C0-\u017F]{2}/.test(s)) return '';
  return s;
};
/* bytes to letters and digits and back (base 62). A leading 1 keeps zero bytes at the start */
function rebase(a, from, to) { var out = [], i, r, q; while (a.length) { r = 0; q = []; for (i = 0; i < a.length; i++) { r = r * from + a[i]; var d = Math.floor(r / to); r -= d * to; if (q.length || d) q.push(d); } out.unshift(r); a = q; } return out; }
C.pack = function (bytes) { return rebase([1].concat([].slice.call(bytes)), 256, 62).map(function (d) { return AB[d]; }).join(''); };
C.unpack = function (s) { var d = s.split('').map(function (c) { return AB.indexOf(c); }); if (d.indexOf(-1) >= 0) return null; var b = rebase(d, 62, 256); return b[0] === 1 ? new Uint8Array(b.slice(1)) : null; };
C.message = function (name) { return new TextEncoder().encode('alialoraini.sa guest 1:' + name); };
C.makeHash = function (name, sig) { var n = new TextEncoder().encode(name), b = new Uint8Array(64 + n.length); b.set(new Uint8Array(sig)); b.set(n, 64); return 'to-' + C.pack(b); };
var EC = { name: 'ECDSA', namedCurve: 'P-256' }, SG = { name: 'ECDSA', hash: 'SHA-256' };
C.sign = function (name, jwk) { return crypto.subtle.importKey('jwk', jwk, EC, false, ['sign']).then(function (k) { return crypto.subtle.sign(SG, k, C.message(name)); }).then(function (s) { return C.makeHash(name, s); }); };
/* resolves to the name, or '' for anything unsigned, altered or malformed */
C.guest = function (hash, jwk) {
  try {
    var m = /^#?to-([0-9A-Za-z]{80,260})$/.exec(hash || ''), b = m && C.unpack(m[1]); if (!b || b.length < 66 || !crypto.subtle) return Promise.resolve('');
    var raw = new TextDecoder('utf-8', { fatal: true }).decode(b.slice(64)), name = C.cleanName(raw); if (!name || name !== raw) return Promise.resolve('');
    return crypto.subtle.importKey('jwk', jwk, EC, false, ['verify']).then(function (k) { return crypto.subtle.verify(SG, k, b.slice(0, 64), C.message(name)); }).then(function (ok) { return ok ? name : ''; }, function () { return ''; });
  } catch (e) { return Promise.resolve(''); }
};
if (typeof module === 'object' && module.exports) module.exports = C; else G.AA = C;
})(typeof window === 'undefined' ? globalThis : window);
