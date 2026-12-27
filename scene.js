/* The opening. One point of light is 500 residents of Riyadh.
   scattered points -> his name -> Riyadh from above -> towers of population -> the places he worked in.
   Inner pages use the same points for one word. WebGL, no library. Data: riyadh.bin (OpenStreetMap roads, Kontur population). */
(function () {
'use strict';
var C = window.AA, cv = document.getElementById('cv'); if (!cv) return;
var root = document.documentElement, home = cv.dataset.mode === 'home', word = cv.dataset.word, en = root.lang === 'en';
var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
var gl = cv.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' });
if (!gl || !C) { root.classList.add('nogl'); return; }
root.classList.add('gl');
try { scene(); } catch (e) { root.classList.remove('gl'); root.classList.add('nogl'); if (window.console) console.error(e); }
function scene() {

var PER = 500;                               /* residents per point */
var W = 0, H = 0, DPR = 1, narrow = false, N = 0, pts = null, roads = null, flows = null, ready = false;
var den = 1, stage = cv.parentNode, track = document.getElementById('track');
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function seg(v, a, b) { return clamp((v - a) / (b - a), 0, 1); }
function ease(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
function mix(a, b, t) { return a + (b - a) * t; }

/* ---------- programs ---------- */
function prog(v, f) {
  function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(o); return o; }
  var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p);
  var u = {}, a = {}, i, n;
  for (i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  for (i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) { n = gl.getActiveAttrib(p, i).name; a[n] = gl.getAttribLocation(p, n); }
  return { p: p, u: u, a: a };
}
var P = prog(
  'precision highp float;attribute vec4 r;attribute vec4 nm;attribute vec4 c;attribute float tall;' +
  'uniform mat4 vp;uniform vec2 sh,res,mouse;uniform float t,g,m,rise,dpr,still,vis,glow,den,gu,halo;varying float al;varying float hot;' +
  'float st(float k,float d){return smoothstep(0.,1.,clamp(k*1.5-d*.5,0.,1.));}' +
  'void main(){float a=st(g,r.z),b=st(m,fract(r.z*7.3));' +
  'vec2 dr=vec2(sin(t*.23+r.w*6.28),cos(t*.19+r.w*9.4))*.035*(1.-still);' +
  'vec2 p0=(r.xy*2.-1.)*1.08+dr;' +
  'float e=st(gu,fract(r.w*5.1));vec2 p1=mix(nm.zw,nm.xy,e)+vec2(cos(r.w*24.+e*4.),sin(r.w*24.+e*4.))*.09*e*(1.-e)*4.*(1.-still)+vec2(sin(t*1.1+r.w*6.28),cos(t*.9+r.w*8.))*.9/res*(1.-still);' +
  'float sp=mix(.42,.13,rise);vec4 q=vp*vec4(c.x+c.z*sp,c.y+c.w*sp,tall*.24*rise+.02,1.);' +
  'vec2 p2=q.xy/max(q.w,.01)+sh;' +
  'vec2 p=mix(mix(p0,p1,a),p2,b);' +
  /* the swirl on the way */
  'float s1=a*(1.-a)*4.*(1.-b);p+=vec2(cos(r.w*20.+a*3.),sin(r.w*20.+a*3.))*.06*s1;' +
  'float s2=b*(1.-b)*4.;p+=vec2(cos(r.w*30.),sin(r.w*30.))*.05*s2;' +
  'vec2 d=(p-mouse)*res*.5;float l=length(d);p+=d/max(l,1.)*max(0.,1.-l/110.)*26./res*2.*(1.-b);' +
  'gl_Position=q.w<.1&&b>.5?vec4(9.):vec4(p,0.,1.);' +
  'float depth=clamp(62./max(q.w,1.),.6,2.6);' +
  'float tw=.78+.22*sin(t*1.7+r.w*40.);' +
  'gl_PointSize=dpr*mix(mix(1.4+r.w*1.7,mix(1.35,2.15,den),a),mix(2.05,1.85,rise)*depth,b)*mix(1.,6.5,glow);' +
  'hot=mix(mix(r.w*.5,.25+r.w*.6,a),mix(.25+r.w*.5,clamp(.15+tall/11.,0.,1.),rise),b);' +
  'al=vis*tw*mix(mix(.26+.6*r.w,mix(.42+.5*r.w*r.w,1.,den),a),mix(1.,.95,rise),b)*mix(1.,mix(mix(.02,.085*den,a),.05,b)*halo,glow);}',
  'precision mediump float;uniform vec3 ca,cb;varying float al;varying float hot;void main(){float d=length(gl_PointCoord-.5)*2.;float k=smoothstep(1.,.3,d);' +
  'gl_FragColor=vec4(mix(ca,cb,hot)*al*k,1.);}');
var L = prog(
  'precision highp float;attribute vec3 v;uniform mat4 vp;uniform vec2 sh;uniform float k;varying float al;void main(){vec4 q=vp*vec4(v.xy,0.,1.);' +
  'al=v.z*k*clamp(75./max(q.w,1.),.35,1.3);gl_Position=vec4(q.xy+sh*q.w,0.,q.w);}',
  'precision mediump float;varying float al;uniform vec3 col;void main(){gl_FragColor=vec4(col*al,1.);}');

var T = prog(
  'precision highp float;attribute vec4 v;uniform mat4 vp;uniform vec2 sh;uniform float k;varying float al;varying float hi;void main(){vec4 q=vp*vec4(v.xy,v.z*k+.01,1.);' +
  'al=v.w*k;hi=clamp(v.z/3.2,0.,1.);gl_Position=vec4(q.xy+sh*q.w,0.,q.w);}',
  'precision mediump float;uniform vec3 ca,cb;varying float al;varying float hi;void main(){gl_FragColor=vec4(mix(ca*.9,cb*.97,hi)*al,1.);}');
var A = prog(C.SKYV, C.SKYF);
/* shadows of the towers, away from the real sun */
var Z = prog('precision highp float;attribute vec4 v;uniform mat4 vp;uniform vec2 sh,dir;uniform float k;varying float f;void main(){vec2 p=v.xy+vec2(-dir.y,dir.x)*v.w*.13+dir*abs(v.z)*k*step(0.,v.z);f=step(0.,v.z);vec4 q=vp*vec4(p,0.,1.);gl_Position=vec4(q.xy+sh*q.w,0.,q.w);}',
  'precision mediump float;varying float f;uniform float al;void main(){gl_FragColor=vec4(0.,0.,0.,al*(1.-f*.75));}');

var Q = prog('precision highp float;attribute vec4 v;uniform mat4 vp;uniform vec2 sh;uniform float k;void main(){vec4 q=vp*vec4(v.xy+v.zw*k,.02,1.);gl_Position=vec4(q.xy+sh*q.w,0.,q.w);}', 'precision mediump float;uniform vec3 col;void main(){gl_FragColor=vec4(col,1.);}');
function buf(data, use) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use || gl.STATIC_DRAW); return b; }
function attr(loc, b, n) { if (loc === undefined || loc < 0) return; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); }

/* ---------- data ---------- */
var B = {}, rings = null;
/* a circle around every metro station: 800 m in a straight line, then 580 m, which holds as many buildings as an 800 m walk */
function makeRings(s) { var o = [], n = 28; s.forEach(function (t) { for (var i = 0; i < n; i++) [i, i + 1].forEach(function (k) { o.push(t[2], t[3], Math.cos(k / n * 6.2832), Math.sin(k / n * 6.2832)); }); }); rings = { b: buf(new Float32Array(o)), n: o.length / 4 }; }
function makePoints(cells) {
  var r, c, tall, i, k, j = 0, carry = 0, tot = 0;
  if (cells) { for (i = 0; i < cells.length; i++) tot += cells[i][2]; N = Math.round(tot / PER); } else N = innerWidth < 760 ? 6500 : 10000;
  r = new Float32Array(N * 4); c = new Float32Array(N * 4); tall = new Float32Array(N);
  if (cells) for (i = 0; i < cells.length && j < N; i++) {
    carry += cells[i][2] / PER; k = 0;
    while (carry >= 1 && j < N) { carry--; var an = Math.random() * 6.283, d = Math.sqrt(Math.random()); c[j * 4] = cells[i][0]; c[j * 4 + 1] = cells[i][1]; c[j * 4 + 2] = Math.cos(an) * d; c[j * 4 + 3] = Math.sin(an) * d; tall[j] = k + Math.random(); k++; j++; }
  }
  for (i = 0; i < N * 4; i++) r[i] = Math.random();
  if (cells) { var q = [], z3 = []; cells.forEach(function (e) { var h = e[2] / PER * .24, m = e[2] > 2500 ? 3 : e[2] > 900 ? 2 : 1; if (e[2] < 250) return; [[-1, -1], [-1, 1], [1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (o) { z3.push(e[0], e[1], o[0] * h, o[1]); }); for (var z = 0; z < m; z++) { var ox = (z - (m - 1) / 2) * .1, a = .34 + Math.min(.4, e[2] / 9000); q.push(e[0] + ox, e[1], 0, a * .12, e[0] + ox, e[1], h, a); } }); B.col = buf(new Float32Array(q)); B.cols = q.length / 4; B.z = buf(new Float32Array(z3)); B.zn = z3.length / 4; }
  B.r = buf(r); B.c = buf(c); B.tall = buf(tall); B.nm = buf(new Float32Array(N * 4), gl.DYNAMIC_DRAW); B.q = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
}
function parse(ab) {
  var D = C.parse(ab), net = D.net, cells = D.cells, i, k;
  /* still lines */
  var out = [], wt = [.5, .3, .2, .11];
  net.forEach(function (ws, c) { ws.forEach(function (w) { for (k = 0; k < w.length / 2 - 1; k++) out.push(w[k * 2], w[k * 2 + 1], wt[c], w[k * 2 + 2], w[k * 2 + 3], wt[c]); }); });
  roads = { n: out.length / 3, b: buf(new Float32Array(out)) };
  /* long roads carry the moving light */
  var P2 = [], total = 0;
  net[0].concat(net[1]).forEach(function (w) { var s = [0], l = 0; for (k = 1; k < w.length / 2; k++) { l += Math.hypot(w[k * 2] - w[k * 2 - 2], w[k * 2 + 1] - w[k * 2 - 1]); s.push(l); } if (l > 3) { total += l; P2.push({ w: w, s: s, l: l, e: total }); } });
  var M = innerWidth < 760 ? 520 : 900, f = []; for (i = 0; i < M; i++) { var x = Math.random() * total, q = 0; while (P2[q].e < x) q++; f.push({ q: P2[q], s: Math.random() * P2[q].l, v: .9 + Math.random() * .9, len: .5 + Math.random() * .9 }); }
  flows = { f: f, a: new Float32Array(M * 4 * 6), b: gl.createBuffer() };
  return cells;
}
function at(q, s, out, o) { var lo = 0, hi = q.s.length - 1, m; s = clamp(s, 0, q.l); while (hi - lo > 1) { m = (lo + hi) >> 1; if (q.s[m] <= s) lo = m; else hi = m; } var t = (s - q.s[lo]) / ((q.s[hi] - q.s[lo]) || 1), w = q.w; out[o] = w[lo * 2] + (w[hi * 2] - w[lo * 2]) * t; out[o + 1] = w[lo * 2 + 1] + (w[hi * 2 + 1] - w[lo * 2 + 1]) * t; }
function stepFlows(dt) {
  var a = flows.a, o = 0, G = 4;
  flows.f.forEach(function (p) { p.s += p.v * dt; if (p.s - p.len > p.q.l) p.s = 0;
    for (var i = 0; i < G; i++) { at(p.q, p.s - p.len * (1 - i / G), a, o); a[o + 2] = i / G; at(p.q, p.s - p.len * (1 - (i + 1) / G), a, o + 3); a[o + 5] = (i + 1) / G; o += 6; } });
}

/* ---------- the word ---------- */
var nm = null, guest = '', gden = 1;
function setWord() {
  if (!N || !W) return; nm = new Float32Array(N * 4); den = spell(word, 0, en); if (guest) gden = spell(guest, 2, !/[\u0621-\u06CC]/.test(guest)); else for (var i = 0; i < N; i++) { nm[i * 4 + 2] = nm[i * 4]; nm[i * 4 + 3] = nm[i * 4 + 1]; }
  gl.bindBuffer(gl.ARRAY_BUFFER, B.nm); gl.bufferData(gl.ARRAY_BUFFER, nm, gl.DYNAMIC_DRAW);
}
function lay(t, x, font, wide) {   /* long names break where the letters stay largest */
  if (!home || !narrow) return [t]; var p = t.split(' '), best = [t], bw = 0, i; if (t === word) return p;
  for (var m = 0; m < 1 << (p.length - 1); m++) { var ls = [p[0]]; for (i = 1; i < p.length; i++) if (m >> (i - 1) & 1) ls.push(p[i]); else ls[ls.length - 1] += ' ' + p[i]; x.font = font(200); var w = Math.max.apply(null, ls.map(function (l) { return x.measureText(l).width; })), k = Math.min(wide / w, wide * .62 / ls.length / 200); if (k > bw) { bw = k; best = ls; } } return best;
}
function room() {   /* the part of an inner page's top that has no text: [centre x, centre y, width, height] */
  var c = cv.getBoundingClientRect(), a = 1e9, z = -1e9, t = 1e9, top = 84, r = document.createRange();
  [].forEach.call(document.querySelectorAll('.cover h1, .cover .lead, .cover .mail, .cover .row a, .cover .row button'), function (e) { r.selectNodeContents(e); [].forEach.call(r.getClientRects(), function (b) { if (!b.width) return; a = Math.min(a, b.left - c.left); z = Math.max(z, b.right - c.left); t = Math.min(t, b.top - c.top); }); });
  if (z < 0) return 0; var g = narrow ? 20 : Math.max(24, (W - 1320) / 2 + 24), h;
  if (narrow) { h = t - top - 14; return h < 40 ? 0 : [W / 2, top + h / 2, W * .8, Math.min(h, 130)]; }
  var l = en ? z + 70 : g, q = en ? W - g : a - 70; return q - l < 160 ? 0 : [(l + q) / 2, H * .54, q - l, H * .5];
}
function spell(text, off, latin) {
  var s = Math.min(1.5, DPR), o = document.createElement('canvas'), w = o.width = Math.round(W * s), h = o.height = Math.round(H * s), x = o.getContext('2d', { willReadFrequently: true });
  x.direction = latin ? 'ltr' : 'rtl'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff';
  var font = function (f) { return (latin ? '500 ' : '800 ') + f + 'px ' + (latin ? '"Inter Tight",system-ui,sans-serif' : 'Zain,Tahoma,sans-serif'); };
  var lines = lay(text, x, font, w * .84), F = 200; x.font = font(F);
  var wide = 0, asc = 0, des = 0; lines.forEach(function (l) { var m = x.measureText(l); wide = Math.max(wide, m.width); asc = Math.max(asc, m.actualBoundingBoxAscent); des = Math.max(des, m.actualBoundingBoxDescent); });
  var gap = (asc + des) * (latin ? 1.12 : 1.06), boxW = w * (home ? (narrow ? .84 : .8) : (narrow ? .86 : .56)), boxH = h * (home ? (narrow ? .4 : .42) : (narrow ? .24 : .4));
  if (!home) { var f = room(); if (f) { boxW = f[2] * s; boxH = f[3] * s; } }
  var k = Math.min(boxW / wide, boxH / (gap * lines.length)); x.font = font(F * k);
  var cy = h * (home ? (narrow ? (H < 600 ? .34 : .42) : .45) : (narrow ? .3 : .4)), cx = home || narrow ? w / 2 : (en ? w * .68 : w * .32);
  if (f) { cx = f[0] * s; cy = f[1] * s; }
  lines.forEach(function (l, i) { x.fillText(l, cx, cy + (i - (lines.length - 1) / 2) * gap * k + (asc - des) * k / 2); });
  var d = x.getImageData(0, 0, w, h).data, p = [], i;
  for (i = 0; i < w * h; i++) if (d[i * 4 + 3] > 130) p.push(i);
  var a = nm, loose = home ? 0 : .16;
  /* even spread over the letters: walk the lit pixels in equal steps */
  var order = []; for (i = 0; i < N; i++) order.push(i); for (i = N - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, tm = order[i]; order[i] = order[j]; order[j] = tm; }
  for (i = 0; i < N; i++) { var o2 = order[i] * 4 + off;
    if (!p.length || i < N * loose) { a[o2] = Math.random() * 2.1 - 1.05; a[o2 + 1] = Math.random() * 2.1 - 1.05; continue; }
    var q = p[Math.min(p.length - 1, ((i - N * loose + Math.random()) / (N * (1 - loose)) * p.length) | 0)];
    a[o2] = ((q % w) + Math.random()) / w * 2 - 1; a[o2 + 1] = 1 - (((q / w) | 0) + Math.random()) / h * 2; }
  return clamp(p.length / (s * s) / N / 6.5, .22, 1);   /* fewer pixels per point, softer points */
}

/* ---------- camera ---------- */
var vp = new Float32Array(16), sh = [0, 0];
function camera(tx, ty, dist, pitch, yaw) {
  var sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  var r = [cy, sy, 0], f = [-sy * sp, cy * sp, -cp], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  var e = [tx - f[0] * dist, ty - f[1] * dist, -f[2] * dist], fov = 1 / Math.tan(.3), asp = W / H;
  var X = [r[0], r[1], r[2], -(r[0] * e[0] + r[1] * e[1] + r[2] * e[2])], Y = [u[0], u[1], u[2], -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2])], Zf = [f[0], f[1], f[2], -(f[0] * e[0] + f[1] * e[1] + f[2] * e[2])];
  for (var i = 0; i < 4; i++) { vp[i * 4] = X[i] * fov / asp; vp[i * 4 + 1] = Y[i] * fov; vp[i * 4 + 2] = 0; vp[i * 4 + 3] = Zf[i]; }
}
function project(x, y, z) { var w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; return [((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w + sh[0] + 1) / 2 * W, (1 - ((vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w + sh[1])) / 2 * H, w]; }

/* ---------- frame ---------- */
/* scroll to scene time: the name holds a while, the flight to the city is quick */
var WY = [0, .1, .28, .48, .82, 1], WS = [0, .085, .25, .34, .9, 1];
function bend(v, a, b) { for (var i = 1; i < 5 && v > a[i]; i++); return b[i - 1] + (b[i] - b[i - 1]) * clamp((v - a[i - 1]) / (a[i] - a[i - 1]), 0, 1); }
function warp(y) { return bend(y, WY, WS); } function unwarp(s) { return bend(s, WS, WY); }
var sp = 0, birth = 0, last = 0, mx = 9, my = 9, tilt = 0, tl = 0, raf = 0, running = false, slow = 0, slowed = false, frames = 0;
var caps = [].slice.call(document.querySelectorAll('[data-in]')).map(function (e) { var v = e.dataset.in.split(','); return { e: e, a: +v[0], b: +v[1], c: +v[2], d: +v[3] }; });
var pins = [].slice.call(document.querySelectorAll('.pin')).map(function (e) { return { e: e, x: +e.dataset.x, y: +e.dataset.y }; });
var cue = document.getElementById('cue');
function captions() {
  var past = home ? clamp((scrollY - track.offsetTop - track.offsetHeight + innerHeight) / innerHeight, 0, 1) : 0, stay = 1 - (narrow ? seg(past, .4, .62) : seg(past, .12, .34));   /* the last text leaves before it meets the menu */
  caps.forEach(function (c) { var o = (c.a < 0 ? 1 : seg(sp, c.a, c.b)) * (c.d > 1 ? stay : 1 - seg(sp, c.c, c.d)); c.e.style.opacity = o; c.e.classList.toggle('off', o < .4); c.e.style.transform = 'translateY(' + ((c.a < 0 ? 0 : (1 - seg(sp, c.a, c.b)) * 26) - seg(sp, c.c, c.d) * (c.d > 1 ? 0 : 26)) + 'px)'; });
  if (cue && !guest) cue.style.opacity = 1 - seg(sp, .0, .04);
  if (clk && !guest) clk.style.opacity = 1 - seg(sp, .03, .085);
}
/* tabbing into a moment that is not on screen scrolls to it */
if (home) caps.forEach(function (c) { c.e.addEventListener('focusin', function () { if (c.e.classList.contains('off')) scrollTo({ top: track.offsetTop + (c.d > 1 ? .97 : unwarp((c.b + c.c) / 2)) * (track.offsetHeight - innerHeight), behavior: 'instant' }); }); });
/* ---------- Riyadh's hour ---------- */
var NIGHT_SUN = { el: -40, az: 0, up: true }, NIGHT = C.look(NIGHT_SUN), look = NIGHT, want = null, lookAt = -1e9, pick = -1, cur = -1, dir = -1;
var PH = en ? ['Night', 'First light', 'Sunrise', 'Daytime', 'Before sunset', 'Dusk'] : ['ليل', 'أول الضوء', 'شروق', 'نهار', 'قبل الغروب', 'بعد الغروب'];
var clk = document.getElementById('clk'), bar = document.getElementById('now'), hour = document.getElementById('hour'), nowt = document.getElementById('nowt'), nowb = document.getElementById('nowb');
function ms() { return window.__now || Date.now(); }
function put(e, t) { if (e && e.textContent !== t) e.textContent = t; }
function tick() {   /* text and slider, once a second */
  if (!hour) { want = NIGHT_SUN; return; } var n = ms(), m = pick < 0 ? C.minutes(n) : pick, s = C.sun(C.atMinute(n, m)), p = PH[C.phase(s)], c = C.clock(m, en); cur = m; want = s;
  put(clk, (en ? 'Riyadh now, ' : 'الرياض الآن ') + C.clock(C.minutes(n), en)); put(nowt, (pick < 0 ? (en ? 'Riyadh now, ' : 'الرياض الآن ') : (en ? 'Riyadh at ' : 'الرياض الساعة ')) + c + (p === PH[0] || p === PH[3] ? '' : (en ? ', ' : '، ') + (en ? p.toLowerCase() : p)));
  if (hour) { if (pick < 0) hour.value = Math.floor(m); hour.setAttribute('aria-valuetext', c + ', ' + p); nowb.hidden = pick < 0; }
}
if (hour) {
  (function () { var g = [], n = ms(); for (var i = 0; i <= 24; i++) { var k = C.look(C.sun(C.atMinute(n, Math.min(1439, i * 60)))), q = k.haze.map(function (v, j) { return Math.round(255 * Math.min(1, v * 1.5 + k.sun[j] * .3 + .02)); }); g.push('rgb(' + q + ') ' + (i / 24 * 100).toFixed(1) + '%'); } hour.style.setProperty('--day', 'linear-gradient(to right,' + g.join(',') + ')'); })();
  bar.hidden = false; if (clk) clk.hidden = false; hour.addEventListener('input', function () { pick = +hour.value; tick(); }); nowb.addEventListener('click', function () { pick = -1; tick(); hour.focus({ preventScroll: true }); }); tick();
}
function sky(now, dt) {
  if (now - lookAt > 1000) { lookAt = now; tick(); }
  var L2 = C.look(want), f = reduce || look === NIGHT ? 1 : 1 - Math.exp(-dt * 9); if (look === NIGHT) look = L2; else { var o = {}; for (var k in L2) o[k] = L2[k].length ? L2[k].map(function (v, i) { return mix(look[k][i], v, f); }) : k === 'az' ? L2[k] : mix(look[k], L2[k], f); look = o; }
  dir = mix(-1, 1, ease(seg(sp, .4, .8))); var az = look.az / 57.2958, up = seg(look.el, -6, 60);
  gl.disable(gl.BLEND); gl.useProgram(A.p); attr(A.a.v, B.q, 2); gl.uniform3fv(A.u.a, look.ground); gl.uniform3fv(A.u.b, look.haze); gl.uniform3fv(A.u.c, look.sun);
  gl.uniform2f(A.u.gp, clamp(Math.sin(az) * 1.2, -1.2, 1.2), mix(mix(-1.05, .5, up), .95, dir * .5 + .5)); gl.uniform1f(A.u.dir, dir); gl.uniform1f(A.u.hz, look.hz * mix(.72, 1, dir * .5 + .5)); gl.uniform1f(A.u.asp, W / H); gl.uniform1f(A.u.low, seg(sp, .4, .6) * (narrow ? 1 : seg(sp, .9, 1))); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
var hi = document.getElementById('hi'), said = -1;
function hello(u) { var k = u > .5 ? 1 : 0; if (k !== said) { said = k; hi.classList.toggle('b', !!k); } hi.style.opacity = 1 - seg(sp, .15, .2); if (cue) cue.style.opacity = seg(u, .8, 1) * (1 - seg(sp, 0, .04)); if (clk) clk.style.opacity = u * (1 - seg(sp, .03, .085)); }
function draw(now) {
  if (!N && !home) return; if (!birth) birth = last = now;
  var t = window.__t === undefined ? (now - birth) / 1000 : window.__t, dt = Math.min(.05, (now - last) / 1000); last = now;
  if (home) { var max = track.offsetHeight - innerHeight, y = clamp(-track.getBoundingClientRect().top / max, 0, 1); y = reduce ? (y < .25 ? 0 : y < .6 ? .29 : 1) : warp(y); sp += (y - sp) * (reduce || Math.abs(y - sp) > .5 ? 1 : 1 - Math.exp(-dt * 7)); }
  if (home && !N) { captions(); return; }
  var hold = window.__hold; if (hold !== undefined) sp = hold;
  tilt += (tl - tilt) * .04;
  var g = home ? ease(seg(sp, .05, .22)) : (reduce ? 1 : ease(seg(t, .25, 2.3))), m = home && ready ? ease(seg(sp, .34, .52)) : 0, rise = ease(seg(sp, .64, .74)) * (1 - .55 * ease(seg(sp, .7, .78))), road = seg(sp, .46, .6);
  var gu = 1; if (guest) { gu = reduce ? (sp > .05 ? 1 : 0) : Math.max(ease(seg(t, 5.2, 7.6)), ease(seg(sp, .02, .16))); g = reduce ? 1 : Math.max(g, ease(seg(t, .4, 2.6))); hello(gu); }
  gl.viewport(0, 0, cv.width, cv.height);
  if (home) sky(now, dt); else { gl.clearColor(.0196, .0196, .0196, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  if (home) {
    var c1 = ease(seg(sp, .62, .82)), c2 = ease(seg(sp, .86, .98)), side = narrow ? 0 : (en ? 1 : -1), asp = W / H;
    var fit = narrow ? 98 / Math.min(asp * 1.12, .75) * .62 : 84;
    var dist = mix(mix(fit, narrow ? 76 : 58, c1), narrow ? 112 : 84, c2), pitch = mix(mix(.0, .62, c1), .5, c2), dir = en && !narrow ? 1 : -1, yaw = mix(mix(0, dir * .5, c1), dir * .14, c2) + tilt * .1 + (reduce ? 0 : Math.sin(t * .1) * .03);
    camera(mix(mix(1, 3, c1), 3, c2), mix(mix(-2, narrow ? 2 : -1, c1), narrow ? 2 : 0, c2), dist, pitch, yaw);
    sh[0] = side * mix(mix(.36, .22, c1), .3, c2); sh[1] = narrow ? mix(.3, .28, c1) : mix(0, .04, c1);
    if (ready && road > 0) {
      gl.useProgram(L.p); gl.uniformMatrix4fv(L.u.vp, false, vp); gl.uniform2fv(L.u.sh, sh);
      attr(L.a.v, roads.b, 3); gl.uniform1f(L.u.k, road * mix(.8, .55, rise) * (1 - .35 * c2)); gl.uniform3fv(L.u.col, look.road); gl.drawArrays(gl.LINES, 0, roads.n);
      if (!reduce) stepFlows(dt * 2.2); else if (!flows.done) { stepFlows(0); flows.done = 1; }
      gl.bindBuffer(gl.ARRAY_BUFFER, flows.b); gl.bufferData(gl.ARRAY_BUFFER, flows.a, gl.DYNAMIC_DRAW); attr(L.a.v, flows.b, 3);
      gl.uniform1f(L.u.k, seg(sp, .52, .64)); gl.uniform3fv(L.u.col, look.hot); gl.drawArrays(gl.LINES, 0, flows.a.length / 3);
    }
  }
  if (B.zn && rise > .01 && look.shade > .02) { var sz = look.az / 57.2958; gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(Z.p); gl.uniformMatrix4fv(Z.u.vp, false, vp); gl.uniform2fv(Z.u.sh, sh); gl.uniform2f(Z.u.dir, -Math.sin(sz), -Math.cos(sz)); gl.uniform1f(Z.u.k, rise * Math.min(4.5, 1 / Math.tan(Math.max(look.el, 4) / 57.2958))); gl.uniform1f(Z.u.al, .62 * look.shade * rise); attr(Z.a.v, B.z, 4); gl.drawArrays(gl.TRIANGLES, 0, B.zn); gl.blendFunc(gl.ONE, gl.ONE); }
  var soft = home ? 1 - .5 * ease(seg(sp, .84, .95)) : 1, lit = look.light.map(function (v) { return v * soft; }), hot = look.hot.map(function (v) { return v * soft; });
  if (B.cols && rise > .01) { gl.useProgram(T.p); gl.uniform3fv(T.u.ca, lit); gl.uniform3fv(T.u.cb, hot); gl.uniformMatrix4fv(T.u.vp, false, vp); gl.uniform2fv(T.u.sh, sh); gl.uniform1f(T.u.k, rise); attr(T.a.v, B.col, 4); gl.drawArrays(gl.LINES, 0, B.cols); }
  if (N) {
    gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.vp, false, vp); gl.uniform2fv(P.u.sh, sh); gl.uniform2f(P.u.res, W, H); gl.uniform2f(P.u.mouse, mx, my);
    gl.uniform1f(P.u.t, t); gl.uniform1f(P.u.g, g); gl.uniform1f(P.u.m, m); gl.uniform1f(P.u.rise, rise); gl.uniform1f(P.u.den, mix(gden, den, gu)); gl.uniform1f(P.u.gu, gu); gl.uniform1f(P.u.halo, look.halo); gl.uniform3fv(P.u.ca, lit); gl.uniform3fv(P.u.cb, hot); gl.uniform1f(P.u.dpr, DPR); gl.uniform1f(P.u.still, reduce ? 1 : 0); gl.uniform1f(P.u.vis, reduce ? 1 : seg(t, 0, 1.6));
    attr(P.a.r, B.r, 4); attr(P.a.nm, B.nm, 4); attr(P.a.c, B.c, 4); attr(P.a.tall, B.tall, 1); gl.uniform1f(P.u.glow, 0); gl.drawArrays(gl.POINTS, 0, N);
    if (DPR > 1 || !slowed) { gl.uniform1f(P.u.glow, 1); gl.drawArrays(gl.POINTS, 0, N >> 1); }
  }
  if (home && rings) { var ra = seg(sp, .70, .76), rk = mix(.8, .58, ease(seg(sp, .76, .84))); if (ra > 0) { gl.useProgram(Q.p); gl.uniformMatrix4fv(Q.u.vp, false, vp); gl.uniform2fv(Q.u.sh, sh); attr(Q.a.v, rings.b, 4); gl.uniform1f(Q.u.k, .8); gl.uniform3f(Q.u.col, .30 * ra, .26 * ra, .2 * ra); gl.drawArrays(gl.LINES, 0, rings.n); [rk, rk - .03, rk - .06].forEach(function (k) { gl.uniform1f(Q.u.k, k); gl.uniform3f(Q.u.col, .95 * ra, .88 * ra, .7 * ra); gl.drawArrays(gl.LINES, 0, rings.n); }); } }
  if (home) { captions(); var on = seg(sp, .88, .95); pins.forEach(function (p) { var q = project(p.x, p.y, 0); p.e.style.opacity = on; p.e.style.transform = 'translate(' + q[0].toFixed(1) + 'px,' + q[1].toFixed(1) + 'px)'; }); }
  /* step the resolution down once if the device cannot keep up */
  if (hold === undefined && ++frames > 30 && dt > .03) { if (++slow > 40) { slow = 0; if (DPR > 1) { DPR = Math.max(1, DPR - .5); size(true); } else slowed = true; } }
}
function loop(n) { if (!running) return; raf = requestAnimationFrame(loop); draw(n); }
function run(v) { if (v === running) return; running = v; last = performance.now(); if (v) raf = requestAnimationFrame(loop); else cancelAnimationFrame(raf); }
function size(keep) {
  var w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
  if (!keep && narrow && w === W && Math.abs(h - H) < 140) return;   /* phone toolbars */
  W = w; H = h; narrow = W < 760; if (!keep) DPR = Math.min(devicePixelRatio || 1, 2); cv.width = W * DPR; cv.height = H * DPR; setWord();
}
function begin(cells) { makePoints(cells); if (cells) ready = true; size(); setWord(); root.classList.add('on'); }
/* checks the owner's signature on guest links; the signing half is not on this site */
var KEY = { kty: 'EC', crv: 'P-256', x: 'qdejp8GFiI2DUok5BZ2Md61Y2WH5t2j9PFwsokGWdhU', y: 'zypfURJSjqKDfpQPPKgUTW7v_iJFct1CEaOxJxBU8J8' };
if (home) addEventListener('hashchange', function () { C.guest(location.hash, KEY).then(function (n) { if (!n) return; face(/[\u0621-\u06CC]/.test(n) ? ARA : LAT, n).then(function () { guest = n; greet(); setWord(); birth = 0; sp = 0; scrollTo({ top: 0, behavior: 'instant' }); }); }); });
function greet() {
  root.classList.add('guest'); hi.hidden = false; said = -1; document.getElementById('hi1').textContent = en ? 'Welcome' : 'حيّاك الله'; document.getElementById('hi2').textContent = en ? 'Thanks for visiting my site.' : 'شكرًا على زيارة موقعي.';
  cv.removeAttribute('aria-hidden'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', guest + (en ? ', then ' : '، ثم ') + word);
}
var LAT = '500 80px "Inter Tight"', ARA = '800 80px Zain';
function face(f, t) { return document.fonts ? Promise.race([document.fonts.load(f, t), new Promise(function (r) { setTimeout(r, 2500); })]) : Promise.resolve(); }
var fonts = Promise.all([face(en ? LAT : ARA, word), home ? C.guest(location.hash, KEY).then(function (n) { guest = n; return n && face(/[\u0621-\u06CC]/.test(n) ? ARA : LAT, n); }) : 0]);
size();
if (home && cv.dataset.metro) fetch(cv.dataset.metro).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (d) { makeRings(d.s); }).catch(function () {});
(home ? Promise.all([fetch(cv.dataset.src).then(function (r) { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(parse).catch(function () { return null; }), fonts]).then(function (a) { if (guest) greet(); begin(a[0]); }) : fonts.then(function () { begin(null); })).then(function () { window.__ready = true; });
var vis = true, upd = function () { run(vis && !document.hidden); };
if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { vis = e[0].isIntersecting; upd(); }, { rootMargin: '60px' }).observe(track || stage);
document.addEventListener('visibilitychange', upd); upd();
var rt; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(size, 140); });
if (matchMedia('(pointer:fine)').matches && !reduce) addEventListener('pointermove', function (e) { var r = stage.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width * 2 - 1; my = 1 - (e.clientY - r.top) / r.height * 2; tl = mx; }, { passive: true });
var gone = 0; cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); run(false); gone = setTimeout(function () { root.classList.remove('gl'); root.classList.add('nogl'); }, 5000); });
cv.addEventListener('webglcontextrestored', function () { clearTimeout(gone); location.reload(); });
}
})();
