/* The opening. One point of light is 500 residents of Riyadh.
   scattered points -> his name -> Riyadh from above -> towers of population -> the places he worked in.
   Inner pages use the same points for one word. WebGL, no library. Data: riyadh.bin (OpenStreetMap roads, Kontur population). */
(function () {
'use strict';
var cv = document.getElementById('cv'); if (!cv) return;
var root = document.documentElement, home = cv.dataset.mode === 'home', word = cv.dataset.word, en = root.lang === 'en';
var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
var gl = cv.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' });
if (!gl) { root.classList.add('nogl'); return; }
root.classList.add('gl');

var PER = 500, UNIT = 1 / 500;               /* residents per point; file unit in km */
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
  'precision highp float;attribute vec4 r;attribute vec2 nm;attribute vec4 c;attribute float tall;' +
  'uniform mat4 vp;uniform vec2 sh,res,mouse;uniform float t,g,m,rise,dpr,still,vis,glow,den;varying float al;varying float hot;' +
  'float st(float k,float d){return smoothstep(0.,1.,clamp(k*1.5-d*.5,0.,1.));}' +
  'void main(){float a=st(g,r.z),b=st(m,fract(r.z*7.3));' +
  'vec2 dr=vec2(sin(t*.23+r.w*6.28),cos(t*.19+r.w*9.4))*.035*(1.-still);' +
  'vec2 p0=(r.xy*2.-1.)*1.08+dr;' +
  'vec2 p1=nm+vec2(sin(t*1.1+r.w*6.28),cos(t*.9+r.w*8.))*.9/res*(1.-still);' +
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
  'gl_PointSize=dpr*mix(mix(1.4+r.w*1.7,mix(1.35,2.15,den),a),mix(1.55,1.85,rise)*depth,b)*mix(1.,6.5,glow);' +
  'hot=mix(mix(r.w*.5,.25+r.w*.6,a),mix(.25+r.w*.5,clamp(.15+tall/11.,0.,1.),rise),b);' +
  'al=vis*tw*mix(mix(.26+.6*r.w,mix(.42+.5*r.w*r.w,1.,den),a),mix(.8,.95,rise),b)*mix(1.,mix(mix(.02,.085*den,a),.05,b),glow);}',
  'precision mediump float;varying float al;varying float hot;void main(){float d=length(gl_PointCoord-.5)*2.;float k=smoothstep(1.,.3,d);' +
  'gl_FragColor=vec4(mix(vec3(.84,.65,.36),vec3(1.,.95,.84),hot)*al*k,1.);}');
var L = prog(
  'precision highp float;attribute vec3 v;uniform mat4 vp;uniform vec2 sh;uniform float k;varying float al;void main(){vec4 q=vp*vec4(v.xy,0.,1.);' +
  'al=v.z*k*clamp(75./max(q.w,1.),.35,1.3);gl_Position=vec4(q.xy+sh*q.w,0.,q.w);}',
  'precision mediump float;varying float al;uniform vec3 col;void main(){gl_FragColor=vec4(col*al,1.);}');

var T = prog(
  'precision highp float;attribute vec4 v;uniform mat4 vp;uniform vec2 sh;uniform float k;varying float al;varying float hi;void main(){vec4 q=vp*vec4(v.xy,v.z*k+.01,1.);' +
  'al=v.w*k;hi=clamp(v.z/3.2,0.,1.);gl_Position=vec4(q.xy+sh*q.w,0.,q.w);}',
  'precision mediump float;varying float al;varying float hi;void main(){gl_FragColor=vec4(mix(vec3(.80,.58,.28),vec3(1.,.93,.78),hi)*al,1.);}');

function buf(data, use) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use || gl.STATIC_DRAW); return b; }
function attr(loc, b, n) { if (loc === undefined || loc < 0) return; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); }

/* ---------- data ---------- */
var B = {};
function makePoints(cells) {
  var r, c, tall, i, k, j = 0, carry = 0, tot = 0;
  if (cells) { for (i = 0; i < cells.length; i++) tot += cells[i][2]; N = Math.round(tot / PER); } else N = innerWidth < 760 ? 6500 : 10000;
  r = new Float32Array(N * 4); c = new Float32Array(N * 4); tall = new Float32Array(N);
  if (cells) for (i = 0; i < cells.length && j < N; i++) {
    carry += cells[i][2] / PER; k = 0;
    while (carry >= 1 && j < N) { carry--; var an = Math.random() * 6.283, d = Math.sqrt(Math.random()); c[j * 4] = cells[i][0]; c[j * 4 + 1] = cells[i][1]; c[j * 4 + 2] = Math.cos(an) * d; c[j * 4 + 3] = Math.sin(an) * d; tall[j] = k + Math.random(); k++; j++; }
  }
  for (i = 0; i < N * 4; i++) r[i] = Math.random();
  if (cells) { var q = []; cells.forEach(function (e) { var h = e[2] / PER * .24, m = e[2] > 2500 ? 3 : e[2] > 900 ? 2 : 1; if (e[2] < 250) return; for (var z = 0; z < m; z++) { var ox = (z - (m - 1) / 2) * .1, a = .34 + Math.min(.4, e[2] / 9000); q.push(e[0] + ox, e[1], 0, a * .12, e[0] + ox, e[1], h, a); } }); B.col = buf(new Float32Array(q)); B.cols = q.length / 4; }
  B.r = buf(r); B.c = buf(c); B.tall = buf(tall); B.nm = buf(new Float32Array(N * 2), gl.DYNAMIC_DRAW);
}
function parse(ab) {
  var d = new DataView(ab), o = 4, nc = d.getUint16(o, true), net = [], i, j, k, lens = []; o += 2;
  for (i = 0; i < nc; i++) { var n = d.getUint16(o, true), a = []; o += 2; for (j = 0; j < n; j++) { a.push(d.getUint16(o, true)); o += 2; } lens.push(a); }
  if (o % 2) o++;
  for (i = 0; i < nc; i++) { var ws = []; for (j = 0; j < lens[i].length; j++) { var w = new Float32Array(lens[i][j] * 2); for (k = 0; k < w.length; k++) { w[k] = d.getInt16(o, true) * UNIT; o += 2; } ws.push(w); } net.push(ws); }
  var m = d.getUint16(o, true), cells = []; o += 2;
  for (i = 0; i < m; i++) { cells.push([d.getInt16(o, true) * UNIT, d.getInt16(o + 2, true) * UNIT, d.getUint16(o + 4, true)]); o += 6; }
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
function setWord() {
  if (!N || !W) return;
  var s = Math.min(1.5, DPR), o = document.createElement('canvas'), w = o.width = Math.round(W * s), h = o.height = Math.round(H * s), x = o.getContext('2d', { willReadFrequently: true });
  x.direction = en ? 'ltr' : 'rtl'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff';
  var font = function (f) { return (en ? '500 ' : '800 ') + f + 'px ' + (en ? '"Inter Tight",system-ui,sans-serif' : 'Zain,Tahoma,sans-serif'); };
  var lines = home && narrow ? word.split(' ') : [word], F = 200; x.font = font(F);
  var wide = 0, asc = 0, des = 0; lines.forEach(function (l) { var m = x.measureText(l); wide = Math.max(wide, m.width); asc = Math.max(asc, m.actualBoundingBoxAscent); des = Math.max(des, m.actualBoundingBoxDescent); });
  var gap = (asc + des) * (en ? 1.12 : 1.06), boxW = w * (home ? (narrow ? .84 : .8) : (narrow ? .86 : .56)), boxH = h * (home ? (narrow ? .4 : .42) : (narrow ? .24 : .4));
  var k = Math.min(boxW / wide, boxH / (gap * lines.length)); x.font = font(F * k);
  var cy = h * (home ? (narrow ? .42 : .45) : (narrow ? .3 : .4)), cx = home || narrow ? w / 2 : (en ? w * .68 : w * .32);
  lines.forEach(function (l, i) { x.fillText(l, cx, cy + (i - (lines.length - 1) / 2) * gap * k + (asc - des) * k / 2); });
  var d = x.getImageData(0, 0, w, h).data, p = [], i;
  for (i = 0; i < w * h; i++) if (d[i * 4 + 3] > 130) p.push(i);
  var a = new Float32Array(N * 2), loose = home ? 0 : .16;
  /* even spread over the letters: walk the lit pixels in equal steps */
  var order = []; for (i = 0; i < N; i++) order.push(i); for (i = N - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, tm = order[i]; order[i] = order[j]; order[j] = tm; }
  for (i = 0; i < N; i++) { var o2 = order[i] * 2;
    if (!p.length || i < N * loose) { a[o2] = Math.random() * 2.1 - 1.05; a[o2 + 1] = Math.random() * 2.1 - 1.05; continue; }
    var q = p[Math.min(p.length - 1, ((i - N * loose + Math.random()) / (N * (1 - loose)) * p.length) | 0)];
    a[o2] = ((q % w) + Math.random()) / w * 2 - 1; a[o2 + 1] = 1 - (((q / w) | 0) + Math.random()) / h * 2; }
  den = clamp(p.length / (s * s) / N / 6.5, .22, 1);   /* fewer pixels per point, softer points */
  gl.bindBuffer(gl.ARRAY_BUFFER, B.nm); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW);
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
var sp = 0, birth = 0, last = 0, mx = 9, my = 9, tilt = 0, tl = 0, raf = 0, running = false, slow = 0, slowed = false, frames = 0;
var caps = [].slice.call(document.querySelectorAll('[data-in]')).map(function (e) { var v = e.dataset.in.split(','); return { e: e, a: +v[0], b: +v[1], c: +v[2], d: +v[3] }; });
var pins = [].slice.call(document.querySelectorAll('.pin')).map(function (e) { return { e: e, x: +e.dataset.x, y: +e.dataset.y }; });
var cue = document.getElementById('cue');
function captions() {
  caps.forEach(function (c) { var o = (c.a < 0 ? 1 : seg(sp, c.a, c.b)) * (c.d > 1 ? 1 : 1 - seg(sp, c.c, c.d)); c.e.style.opacity = o; c.e.style.visibility = o < .01 ? 'hidden' : 'visible'; c.e.style.transform = 'translateY(' + ((c.a < 0 ? 0 : (1 - seg(sp, c.a, c.b)) * 26) - seg(sp, c.c, c.d) * (c.d > 1 ? 0 : 26)) + 'px)'; });
  if (cue) cue.style.opacity = 1 - seg(sp, .0, .04);
}
function draw(now) {
  if (!birth) birth = last = now;
  var t = (now - birth) / 1000, dt = Math.min(.05, (now - last) / 1000); last = now;
  if (home) { var max = track.offsetHeight - innerHeight, y = clamp(-track.getBoundingClientRect().top / max, 0, 1); sp += (y - sp) * (reduce || Math.abs(y - sp) > .5 ? 1 : 1 - Math.exp(-dt * 7)); }
  var hold = window.__hold; if (hold !== undefined) sp = hold;
  tilt += (tl - tilt) * .04;
  var g = home ? ease(seg(sp, .05, .22)) : (reduce ? 1 : ease(seg(t, .25, 2.3))), m = home && ready ? ease(seg(sp, .34, .52)) : 0, rise = ease(seg(sp, .64, .8)), road = seg(sp, .46, .6);
  gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(.0196, .0196, .0196, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  if (home) {
    var c1 = ease(seg(sp, .62, .82)), c2 = ease(seg(sp, .82, .97)), side = narrow ? 0 : (en ? 1 : -1), asp = W / H;
    var fit = narrow ? 98 / Math.min(asp * 1.12, .75) * .62 : 84;
    var dist = mix(mix(fit, narrow ? 76 : 58, c1), narrow ? 188 : 92, c2), pitch = mix(mix(.0, 1.04, c1), .74, c2), yaw = mix(mix(0, (en ? 1 : -1) * .5, c1), (en ? 1 : -1) * .14, c2) + tilt * .1 + (reduce ? 0 : Math.sin(t * .1) * .03);
    camera(mix(mix(1, 3, c1), narrow ? -13.5 : -11, c2), mix(mix(-2, -2, c1), narrow ? 2 : -3, c2), dist, pitch, yaw);
    sh[0] = side * mix(mix(.36, .22, c1), .3, c2); sh[1] = narrow ? mix(.3, .28, c1) : mix(0, .04, c1);
    if (ready && road > 0) {
      gl.useProgram(L.p); gl.uniformMatrix4fv(L.u.vp, false, vp); gl.uniform2fv(L.u.sh, sh);
      attr(L.a.v, roads.b, 3); gl.uniform1f(L.u.k, road * mix(1.15, .55, rise)); gl.uniform3f(L.u.col, .82, .63, .34); gl.drawArrays(gl.LINES, 0, roads.n);
      if (!reduce) stepFlows(dt * 2.2); else if (!flows.done) { stepFlows(0); flows.done = 1; }
      gl.bindBuffer(gl.ARRAY_BUFFER, flows.b); gl.bufferData(gl.ARRAY_BUFFER, flows.a, gl.DYNAMIC_DRAW); attr(L.a.v, flows.b, 3);
      gl.uniform1f(L.u.k, seg(sp, .52, .64)); gl.uniform3f(L.u.col, 1, .86, .6); gl.drawArrays(gl.LINES, 0, flows.a.length / 3);
    }
  }
  if (B.cols && rise > .01) { gl.useProgram(T.p); gl.uniformMatrix4fv(T.u.vp, false, vp); gl.uniform2fv(T.u.sh, sh); gl.uniform1f(T.u.k, rise); attr(T.a.v, B.col, 4); gl.drawArrays(gl.LINES, 0, B.cols); }
  if (N) {
    gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.vp, false, vp); gl.uniform2fv(P.u.sh, sh); gl.uniform2f(P.u.res, W, H); gl.uniform2f(P.u.mouse, mx, my);
    gl.uniform1f(P.u.t, t); gl.uniform1f(P.u.g, g); gl.uniform1f(P.u.m, m); gl.uniform1f(P.u.rise, rise); gl.uniform1f(P.u.den, den); gl.uniform1f(P.u.dpr, DPR); gl.uniform1f(P.u.still, reduce ? 1 : 0); gl.uniform1f(P.u.vis, reduce ? 1 : seg(t, 0, 1.6));
    attr(P.a.r, B.r, 4); attr(P.a.nm, B.nm, 2); attr(P.a.c, B.c, 4); attr(P.a.tall, B.tall, 1); gl.uniform1f(P.u.glow, 0); gl.drawArrays(gl.POINTS, 0, N);
    if (DPR > 1 || !slowed) { gl.uniform1f(P.u.glow, 1); gl.drawArrays(gl.POINTS, 0, N >> 1); }
  }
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
var fonts = document.fonts ? Promise.race([document.fonts.load(en ? '500 80px "Inter Tight"' : '800 80px Zain', word), new Promise(function (r) { setTimeout(r, 2500); })]) : Promise.resolve();
size();
(home ? Promise.all([fetch(cv.dataset.src).then(function (r) { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(parse).catch(function () { return null; }), fonts]).then(function (a) { begin(a[0]); }) : fonts.then(function () { begin(null); })).then(function () { window.__ready = true; });
var vis = true, upd = function () { run(vis && !document.hidden); };
if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { vis = e[0].isIntersecting; upd(); }, { rootMargin: '60px' }).observe(track || stage);
document.addEventListener('visibilitychange', upd); upd();
var rt; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(size, 140); });
if (matchMedia('(pointer:fine)').matches && !reduce) addEventListener('pointermove', function (e) { var r = stage.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width * 2 - 1; my = 1 - (e.clientY - r.top) / r.height * 2; tl = mx; }, { passive: true });
cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); run(false); root.classList.remove('gl'); root.classList.add('nogl'); });
})();
