/* The station page: one tap puts a station on Riyadh, the residents within 800 m light up and are counted.
   Needs core.js. States: over (whole city) -> near (moving the station) -> res (score) -> scan -> best. */
(function () {
'use strict';
var C = window.AA, cv = document.getElementById('dv'); if (!C || !cv) return;
var root = document.documentElement, en = root.lang === 'en', $ = function (i) { return document.getElementById(i); };
var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, stage = cv.parentNode, pad = $('pad'), panel = $('panel');
var gl = cv.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' });
var clamp = C.clamp, mix = C.mix, seg = C.seg, ease = C.ease, nf = function (n) { return Math.round(n).toLocaleString('en-US'); };
function flat() { var p = panel.querySelector('[data-s=over] p:not(#dare)'); root.classList.add('nogl'); if (p) p.innerHTML = en ? 'This map can’t be shown on your device. Try <a href="play.html">the other ten</a>.' : 'تعذّر عرض هذه الخريطة على جهازك. جرّب <a href="play.html">التجارب الأخرى</a>.'; }
if (!gl) flat();
var W = 0, H = 0, DPR = 1, narrow = false, PER = 100, DZ = .062;

/* ---------- programs ---------- */
function prog(v, f) {
  function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
  var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p);
  var u = {}, a = {}, i, n;
  for (i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  for (i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) { n = gl.getActiveAttrib(p, i).name; a[n] = gl.getAttribLocation(p, n); }
  return { p: p, u: u, a: a };
}
var HEAD = 'precision highp float;uniform mat4 vp;uniform vec2 sh;uniform vec3 st;', IN = 'float inside(vec2 c){return st.z>0.?smoothstep(st.z+.012,st.z-.012,length(c-st.xy)):0.;}';
var P, S, L, D, K, A;
if (gl) try {
  /* residents. v: x, y, storey, chance. h: how many a station in this cell would serve, against the best */
  P = prog(HEAD + IN + 'attribute vec4 v;attribute float h;uniform float t,dpr,amp,low,dim,glow,pull,front,heat;varying float al,hot;' +
    'void main(){float i=inside(v.xy);vec3 p=vec3(v.xy,(v.z+.5)*' + DZ + '*amp*mix(low,1.,i)+.01);float w=heat*smoothstep(front+2.,front-2.,v.x),c=heat*exp(-pow((v.x-front)/1.5,2.));' +
    'p.z*=1.+w*(h*2.2-.7);p.z+=c*(.5+h*2.5);al=mix(dim*(.65+.35*v.w),1.,i);al*=mix(1.,.10+1.7*h*h,w);al+=c*.5;hot=max(max(i*(.45+.55*v.w),w*h*h),c);' +
    'if(pull>.5){float f=fract(t*.24+v.w*7.);vec2 q=mix(v.xy,st.xy,f*f*(3.-2.*f));p=vec3(q,.03+sin(f*3.1416)*.16);al=i*step(fract(v.w*13.),.55)*sin(f*3.1416);hot=1.;}' +
    'else al*=.84+.16*sin(t*1.6+v.w*50.);' +
    'vec4 q=vp*vec4(p,1.);gl_Position=vec4(q.xy+sh*q.w,0.,q.w);float s=clamp(20./max(q.w,1.),.66,2.);gl_PointSize=dpr*s*mix(1.45,2.1,max(i,w*h))*mix(1.,5.5,glow);al*=mix(1.,.06+.05*i,glow);if(al<.004)gl_Position=vec4(9.);}',
    'precision mediump float;varying float al,hot;uniform vec3 ca,cb;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(ca,cb,hot)*al*smoothstep(1.,.3,d),1.);}');
  /* stems under the points */
  S = prog(HEAD + IN + 'attribute vec4 v;uniform float amp,low,dim,front,heat;varying float al;varying float hi;void main(){float i=inside(v.xy),w=heat*smoothstep(front+2.,front-2.,v.x);' +
    'vec4 q=vp*vec4(v.xy,v.z*' + DZ + '*amp*mix(low,1.,i)*(1.+w*(v.w*2.2-.7))+.01,1.);hi=step(.01,v.z);al=mix(dim*.14,.85,i)*mix(.12,1.,hi)*mix(1.,.1+1.5*v.w*v.w,w);gl_Position=vec4(q.xy+sh*q.w,0.,q.w);}',
    'precision mediump float;varying float al,hi;uniform vec3 ca;void main(){gl_FragColor=vec4(ca*al,1.);}');
  L = prog(HEAD + IN + 'attribute vec3 v;uniform float k;varying float al;void main(){vec4 q=vp*vec4(v.xy,0.,1.);al=v.z*k*clamp(60./max(q.w,1.),.45,1.25)*(1.+inside(v.xy)*.7);gl_Position=vec4(q.xy+sh*q.w,0.,q.w);}',
    'precision mediump float;varying float al;uniform vec3 ca;void main(){gl_FragColor=vec4(ca*al,1.);}');
  /* circle on the ground */
  D = prog(HEAD + 'attribute vec2 v;varying vec2 u;void main(){u=v*2.;vec4 q=vp*vec4(st.xy+v*2.,.004,1.);gl_Position=vec4(q.xy+sh*q.w,0.,q.w);}',
    'precision highp float;varying vec2 u;uniform vec3 ca,cb;uniform float r,px,wave,k;void main(){float d=length(u),e=abs(d-r);float line=smoothstep(px*1.6,px*.4,e)+.34*exp(-e*e/(px*px*46.));' +
    'float f=d<r?.05+.10*pow(d/max(r,.01),5.):0.;float w=wave>0.?smoothstep(.07,0.,abs(d-wave*1.9))*(1.-wave)*.5:0.;float dot=smoothstep(px*4.4,px*3.2,d)+.8*exp(-d*d/(px*px*70.));gl_FragColor=vec4((ca*(line+f+w)+cb*dot)*k,1.);}');
  /* beam */
  K = prog(HEAD + 'attribute vec2 v;uniform vec3 rt;uniform float bh,bw;varying vec2 u;void main(){u=vec2(v.x,v.y*.5+.5);vec4 q=vp*vec4(vec3(st.xy,0.)+rt*v.x*bw+vec3(0.,0.,u.y*bh),1.);gl_Position=vec4(q.xy+sh*q.w,0.,q.w);}',
    'precision mediump float;varying vec2 u;uniform vec3 ca,cb;uniform float k;void main(){float x=abs(u.x);float c=exp(-x*x*260.)+.30*exp(-x*x*16.);float y=pow(1.-u.y,1.6)*smoothstep(0.,.012,u.y);gl_FragColor=vec4(mix(ca,cb,exp(-x*x*300.))*c*y*k,1.);}');
  A = prog(C.SKYV, C.SKYF);
} catch (e) { gl = null; flat(); if (window.console) console.error(e); }
function buf(d, use) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, use || gl.STATIC_DRAW); return b; }
function attr(l, b, n) { if (l === undefined || l < 0) return; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0); }

/* ---------- data ---------- */
var ix = null, find = null, B = {}, N = 0, NS = 0, NR = 0, owner = null, sown = null;
function build(d) {
  ix = C.index(d.cells); find = C.search(ix);
  var h = C.HEX, i, j, k, sites = [];   /* 19 small towers in every hexagon */
  for (i = -2; i <= 2; i++) for (j = -2; j <= 2; j++) if (Math.abs(i + j) <= 2) sites.push([(i * .7868 + j * .0453) / 5, (i * .4538 + j * .9343) / 5]);
  var out = [], st = [], own = [], so = [], carry = 0;
  d.cells.forEach(function (c, ci) {
    carry += c[2] / PER; var n = Math.floor(carry), w = [], sum = 0, cnt = []; carry -= n; if (!n) return;
    var pos = sites.map(function (s) { var q = .12 + Math.pow(Math.random(), 1.6); w.push(q); sum += q; cnt.push(0); return [c[0] + s[0] + (Math.random() - .5) * .09, c[1] + s[1] + (Math.random() - .5) * .09]; });
    for (k = 0; k < n; k++) { var r = Math.random() * sum, m = 0; while (m < 18 && (r -= w[m]) > 0) m++; out.push([pos[m][0], pos[m][1], cnt[m]++, Math.random(), ci]); }
    cnt.forEach(function (q, m) { if (q > 1) { st.push(pos[m][0], pos[m][1], 0, 0, pos[m][0], pos[m][1], q - .5, 0); so.push(ci); } });
  });
  for (i = out.length - 1; i > 0; i--) { j = (Math.random() * (i + 1)) | 0; k = out[i]; out[i] = out[j]; out[j] = k; }
  N = out.length; var a = new Float32Array(N * 4); out.forEach(function (p, q) { a[q * 4] = p[0]; a[q * 4 + 1] = p[1]; a[q * 4 + 2] = p[2]; a[q * 4 + 3] = p[3]; own.push(p[4]); });
  owner = own; sown = so; B.p = buf(a); B.h = buf(new Float32Array(N), gl.DYNAMIC_DRAW); B.sa = new Float32Array(st); B.s = buf(B.sa, gl.DYNAMIC_DRAW); NS = st.length / 4;
  var rd = [], wt = [.62, .4, .27, .16]; d.net.forEach(function (ws, c) { ws.forEach(function (w) { for (k = 0; k < w.length / 2 - 1; k++) rd.push(w[k * 2], w[k * 2 + 1], wt[c], w[k * 2 + 2], w[k * 2 + 3], wt[c]); }); });
  B.r = buf(new Float32Array(rd)); NR = rd.length / 3; B.q = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
}
function finish() { while (!find.step(500)); if (find.sent) return; find.sent = true; if (!gl) return;
  var b = find.best.n, a = new Float32Array(N), i; for (i = 0; i < N; i++) a[i] = Math.min(1, find.heat[owner[i]] / b); gl.bindBuffer(gl.ARRAY_BUFFER, B.h); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW);
  sown.forEach(function (c, k) { B.sa[k * 8 + 3] = B.sa[k * 8 + 7] = Math.min(1, find.heat[c] / b); }); gl.bindBuffer(gl.ARRAY_BUFFER, B.s); gl.bufferData(gl.ARRAY_BUFFER, B.sa, gl.DYNAMIC_DRAW); }

/* ---------- camera ---------- */
var vp = new Float32Array(16), sh = [0, 0], rt = [1, 0, 0], cam = { x: 0, y: -2, d: 200, p: .5, w: 0, sx: 0, sy: 0 }, from = null, to = null, t0 = 0, dur = 1;
function lens(c, asp) {
  var sy = Math.sin(c.w), cy = Math.cos(c.w), sp = Math.sin(c.p), cp = Math.cos(c.p), r = [cy, sy, 0], f = [-sy * sp, cy * sp, -cp], u = [r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  var e = [c.x - f[0] * c.d, c.y - f[1] * c.d, -f[2] * c.d], fv = 1 / Math.tan(.3), dt = function (a) { return a[0] * e[0] + a[1] * e[1] + a[2] * e[2]; };
  var X = [r[0], r[1], r[2], -dt(r)], Y = [u[0], u[1], u[2], -dt(u)], Z = [f[0], f[1], f[2], -dt(f)];
  for (var i = 0; i < 4; i++) { vp[i * 4] = X[i] * fv / asp; vp[i * 4 + 1] = Y[i] * fv; vp[i * 4 + 2] = 0; vp[i * 4 + 3] = Z[i]; } rt = r; sh[0] = c.sx; sh[1] = c.sy;
}
function project(x, y) { var w = vp[3] * x + vp[7] * y + vp[15]; return [((vp[0] * x + vp[4] * y + vp[12]) / w + sh[0] + 1) / 2 * W, (1 - ((vp[1] * x + vp[5] * y + vp[13]) / w + sh[1])) / 2 * H, w]; }
function ground(px, py) {   /* screen to map */
  var a = px / W * 2 - 1 - sh[0], b = 1 - py / H * 2 - sh[1], m = vp[0] - a * vp[3], n = vp[4] - a * vp[7], o = a * vp[15] - vp[12], q = vp[1] - b * vp[3], r = vp[5] - b * vp[7], s = b * vp[15] - vp[13], d = m * r - n * q;
  return [(o * r - n * s) / d, (m * s - o * q) / d];
}
var zoom = 1;
function room() {   /* on a phone the map's middle is the middle of what the text leaves free */
  var e = panel.querySelector('section:not([hidden])'); if (!narrow || !e) return 0; var y = e.getBoundingClientRect().top - stage.getBoundingClientRect().top; return 1 - (76 + clamp(y, 150, H * .9)) / H;
}
function view(k, x, y) {
  var asp = W / H, side = en ? 1 : -1, sx = narrow ? 0 : side * .30, sy = room();
  if (k === 'over') return { x: -1, y: narrow ? 0 : -1, d: Math.max((narrow ? 56 : 74) / (.619 * asp), 92), p: .8, w: 0, sx: sx, sy: sy };
  var d = Math.max((narrow ? 3.1 : 7) / (.619 * asp), 6.6) * zoom;
  return { x: x, y: y, d: d, p: k === 'low' ? 1.0 : .78, w: k === 'low' ? side * .38 : 0, sx: sx, sy: sy };
}
function fly(v, s) { from = Object.assign({}, cam); to = v; dur = reduce ? 0 : s; t0 = performance.now(); }
function step(now) {
  if (!to) return; var u = dur ? clamp((now - t0) / 1000 / dur, 0, 1) : 1, e = ease(u), k; for (k in to) cam[k] = k === 'd' ? Math.exp(mix(Math.log(from.d), Math.log(to.d), e)) : mix(from[k], to[k], e); if (u >= 1) to = null;
}

/* ---------- state ---------- */
var mode = 'over', site = null, ring = 0, ringTo = 0, count = 0, shown = 0, tries = 0, high = 0, rival = null, bestOn = 0, bestTo = 0, front = -60, heat = 0, heatTo = 0, scanT = 0, wave = 0, last = 0, spot = null, ready = false, timer = 0;
var pub = $('live');
function say(t) { clearTimeout(timer); timer = setTimeout(function () { pub.textContent = t; }, 450); }
function show(m, focus) {
  mode = m; stage.dataset.m = m;[].forEach.call(panel.children, function (e) { if (e.dataset.s) e.hidden = e.dataset.s.split(' ').indexOf(m) < 0; });
  if (focus) { var h = panel.querySelector('[data-s~="' + m + '"] [tabindex="-1"]'); if (h) h.focus({ preventScroll: true }); }
}
function write(n) { var s = nf(C.round(n));[].forEach.call(panel.querySelectorAll('.n'), function (e) { if (e.textContent !== s) e.textContent = s; }); }
function place(x, y, quick) {
  var p = C.clampSite(x, y); site = { x: p[0], y: p[1] }; count = ix.served(p[0], p[1]); site.n = count; if (reduce || quick) shown = count; write(shown);
  say(nf(C.round(count)) + (en ? ' residents' : ' ساكن'));
}
function drop(x, y) { zoom = 1; place(x, y); shown = 0; write(0); ring = 0; ringTo = C.R; heatTo = 0; bestTo = 0; wave = .001; show('near', true); fly(view('near', site.x, site.y), 2.1); }
function commit() {
  if (mode !== 'near') return; finish(); tries++; high = Math.max(high, count); var s = C.score(count, find.best.n), t;
  $('bar').style.setProperty('--v', s); $('pct').textContent = s + '%';
  t = s >= 97 ? T.top : s >= 70 ? T.near : s >= 35 ? T.mid : T.low; $('verdict').textContent = t;
  $('beat').hidden = !rival; if (rival) $('beat').textContent = (count > rival.n * 1.004 ? T.won : count < rival.n * .996 ? T.lost : T.same).replace('#', nf(C.round(rival.n)));
  shown = count; write(count); wave = .001; show('res', true); fly(view('low', site.x, site.y), 1.8);
}
function again() { show('near', true); bestTo = 0; heatTo = 0; ringTo = C.R; zoom = 1; fly(view('near', site.x, site.y), 1.4); }
function over(focus) { ringTo = 0; bestTo = 0; heatTo = 0; show('over', focus); fly(view('over'), 1.7); }
function scan() {
  finish(); var b = find.best; $('chk').textContent = nf(find.checked); $('bn').textContent = nf(C.round(b.n)); $('yn').textContent = nf(C.round(site.n)); $('yb').style.setProperty('--v', C.score(site.n, b.n));
  show('scan', true); if (reduce) { bestTo = 1; arrive(); return; }
  fly(view('over'), 1.6); front = -48; heat = 0; heatTo = 1; scanT = performance.now() + 900;
}
function arrive() { var b = find.best; spot = b; bestTo = 1; show('best', true); fly(view('low', b.x, b.y), 2.6); heatTo = 0; say(nf(C.round(b.n)) + (en ? ' residents at the best spot' : ' ساكن عند أفضل مكان')); }
var T = en ? { top: 'This is one of the best spots in Riyadh.', near: 'Close. One spot still serves more.', mid: 'Not bad, but other spots serve more people.', low: 'Well below the best spot. Try a denser neighbourhood.', won: 'Your station beats your friend’s, which serves #.', lost: 'Your friend’s station serves #, more than yours.', same: 'You and your friend are level, at #.', copied: 'Link copied.', nocopy: 'Copy the link from here:', msg: 'I put one station in Riyadh and it serves about # residents. Where would you put it?' }
  : { top: 'هذا من أفضل الأماكن في الرياض.', near: 'قريب من الأفضل، وهناك مكان يخدم أكثر.', mid: 'اختيار معقول، وهناك أماكن تخدم سكانًا أكثر.', low: 'أقل بكثير من أفضل مكان. جرّب حيًا أكثف.', won: 'محطتك أفضل من محطة صديقك. محطته تخدم #.', lost: 'محطة صديقك تخدم #، أكثر من محطتك.', same: 'تعادلت مع صديقك، عند #.', copied: 'تم نسخ الرابط.', nocopy: 'انسخ الرابط من هنا:', msg: 'جربت أحط محطة في الرياض، وتخدم تقريبًا # ساكن. وين تحطها أنت؟' };

/* ---------- drawing ---------- */
function use(p, s) { gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.vp, false, vp); gl.uniform2fv(p.u.sh, sh); if (p.u.st) gl.uniform3f(p.u.st, s ? s.x : 0, s ? s.y : 0, s ? s.r : 0); }
var look = null, lookAt = 0;
function paint(t, w, h, dpr, c, pic) {
  lens(c, w / h); if (!look || t - lookAt > 20) { look = C.look(C.sun(window.__now || Date.now())); lookAt = t; }
  var s = site && { x: site.x, y: site.y, r: ring }, far = seg(c.d, 30, 90), lum = look.ground[0] + look.haze[0] * .4, bst = bestOn > .01 && spot;
  gl.viewport(0, 0, pic ? w : w * dpr, pic ? h : h * dpr); gl.disable(gl.BLEND);
  gl.useProgram(A.p); attr(A.a.v, B.q, 2); gl.uniform3fv(A.u.a, look.ground); gl.uniform3fv(A.u.b, look.haze); gl.uniform3fv(A.u.c, look.sun); var az = look.az / 57.2958 - c.w; gl.uniform2f(A.u.gp, clamp(Math.sin(az) * 1.25, -1.25, 1.25), .75 + Math.cos(az) * .4); gl.uniform1f(A.u.dir, 1); gl.uniform1f(A.u.hz, look.hz * .8); gl.uniform1f(A.u.asp, w / h); gl.uniform1f(A.u.low, 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  use(L, s); attr(L.a.v, B.r, 3); gl.uniform1f(L.u.k, mix(1.25, .62, far) * (1 - heat * .5)); gl.uniform3fv(L.u.ca, look.road); gl.drawArrays(gl.LINES, 0, NR);
  var tgt = bst && (!s || bestOn > .5) ? { x: spot.x, y: spot.y, r: C.R * bestOn } : s, amp = mix(1, 4.6, far), low = mix(.22, .9, far), dim = mix(.5, .46, far) + lum * .3;
  use(S, tgt); attr(S.a.v, B.s, 4); gl.uniform1f(S.u.amp, amp); gl.uniform1f(S.u.low, low); gl.uniform1f(S.u.dim, dim); gl.uniform1f(S.u.front, front); gl.uniform1f(S.u.heat, heat); gl.uniform3fv(S.u.ca, look.light); gl.drawArrays(gl.LINES, 0, NS);
  use(P, tgt); attr(P.a.v, B.p, 4); attr(P.a.h, B.h, 1); var u = P.u; gl.uniform1f(u.t, reduce ? 0 : t); gl.uniform1f(u.dpr, dpr); gl.uniform1f(u.amp, amp); gl.uniform1f(u.low, low); gl.uniform1f(u.dim, dim); gl.uniform1f(u.front, front); gl.uniform1f(u.heat, heat); gl.uniform3fv(u.ca, look.light); gl.uniform3fv(u.cb, look.hot);
  gl.uniform1f(u.pull, 0); gl.uniform1f(u.glow, 0); gl.drawArrays(gl.POINTS, 0, N);
  if (!slowed) { gl.uniform1f(u.glow, 1); gl.drawArrays(gl.POINTS, 0, N >> 1); }
  if (tgt && !reduce && far < .5) { gl.uniform1f(u.pull, 1); gl.uniform1f(u.glow, 0); gl.drawArrays(gl.POINTS, 0, N); }
  if (s && (ring > .01 || bst)) mark(s, (bst ? .55 : 1) * seg(Math.max(ring, bst ? bestOn : 0), 0, .25), c, h, t, wave, bst ? Math.max(ring, .8 * bestOn) : ring);
  if (bst) mark({ x: spot.x, y: spot.y, r: C.R }, bestOn, c, h, t, wave, C.R * bestOn);
}
function mark(s, k, c, h, t, wv, r) {
  use(D, s); attr(D.a.v, B.q, 2); gl.uniform1f(D.u.r, r); gl.uniform1f(D.u.px, .619 * c.d / h * 1.25); gl.uniform1f(D.u.wave, wv); gl.uniform1f(D.u.k, k); gl.uniform3fv(D.u.ca, look.light); gl.uniform3fv(D.u.cb, look.hot); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  use(K, s); attr(K.a.v, B.q, 2); gl.uniform3fv(K.u.rt, rt); gl.uniform1f(K.u.bh, c.d * .30 * (.4 + .6 * r / C.R)); gl.uniform1f(K.u.bw, c.d * .02); gl.uniform1f(K.u.k, k * 1.1); gl.uniform3fv(K.u.ca, look.light); gl.uniform3fv(K.u.cb, look.hot); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
var tags = [].slice.call(document.querySelectorAll('.tag')).map(function (e) { return { e: e, x: +e.dataset.x, y: +e.dataset.y, n: e.hasAttribute('data-near') }; });
function labels() {
  var f = seg(cam.d, 40, 90), hide = mode === 'scan'; tags.forEach(function (g) { var q = project(g.x, g.y), o = hide ? 0 : g.n ? 1 - f : 1; if (q[2] < 1 || q[0] < 24 || q[0] > W - 24 || q[1] < 84 || q[1] > H * (narrow ? .6 : .93)) o = 0; if (site && ring > .3 && Math.hypot(g.x - site.x, g.y - site.y) < .5) o = 0;
    g.e.style.opacity = o; g.e.style.transform = 'translate(' + q[0].toFixed(1) + 'px,' + q[1].toFixed(1) + 'px)'; });
}
var lite = false, frames = 0, slow = 0, slowed = false, birth = 0, raf = 0, running = false;
function frame(now) {
  if (running) raf = requestAnimationFrame(frame); if (!ready) return; if (!birth) birth = last = now;
  var dt = Math.min(.05, (now - last) / 1000), k = 1 - Math.exp(-dt * 7); last = now;
  if (++frames > 12 && !find.done) { find.step(60); if (find.done) finish(); }
  step(now); ring += (ringTo - ring) * (reduce ? 1 : 1 - Math.exp(-dt * 3.4)); heat += (heatTo - heat) * (reduce ? 1 : k * .6); bestOn += (bestTo - bestOn) * (reduce ? 1 : k * .55);
  if (wave > 0) { wave += dt / 1.9; if (wave >= 1) wave = mode === 'near' ? 0 : .001; if (reduce) wave = 0; }
  if (mode === 'near' && Math.abs(shown - count) > .5) { shown += (count - shown) * (1 - Math.exp(-dt * (to ? 2.6 : 11))); if (Math.abs(shown - count) < 6) shown = count; write(shown); }
  if (mode === 'scan' && now > scanT) { front += dt * 27; $('chk').textContent = nf(find.checked * seg(front, -44, 44)); if (front > 46 && !bestTo) { spot = find.best; bestTo = 1; } if (front > 86) arrive(); }
  if (mode === 'over' && !to && !reduce) cam.w = Math.sin((now - birth) / 9000) * .05;
  paint((now - birth) / 1000, W, H, DPR, cam); labels();
  if (!window.__hold && frames > 40 && dt > .032) { if (++slow > 40) { slow = 0; if (DPR > 1) size(Math.max(1, DPR - .5)); else if (!slowed) slowed = true; else if (!lite) { lite = true; N = N >> 1; } } }
}
function run(v) { if (v === running) return; running = v; last = performance.now(); if (v) raf = requestAnimationFrame(frame); else cancelAnimationFrame(raf); }
function size(d) { var w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; if (!d && w === W && narrow && Math.abs(h - H) < 100) return; W = w; H = h; narrow = W < 600 || (W < 860 && H > W); DPR = d || Math.min(devicePixelRatio || 1, 2); cv.width = W * DPR; cv.height = H * DPR; if (d) return; to = null; Object.assign(cam, mode === 'over' || mode === 'scan' ? view('over') : mode === 'best' ? view('low', spot.x, spot.y) : view(mode === 'res' ? 'low' : 'near', site.x, site.y)); }

/* ---------- hands ---------- */
var fingers = {}, moved = 0, gap = 0;
function pt(e) { var r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
function follow() { place(cam.x, cam.y, true); cam.x = site.x; cam.y = site.y; }
pad.addEventListener('pointerdown', function (e) { if (e.button) return; fingers[e.pointerId] = pt(e); if (Object.keys(fingers).length === 1) moved = 0; gap = 0; try { pad.setPointerCapture(e.pointerId); } catch (x) {} });
pad.addEventListener('pointermove', function (e) {
  var a = fingers[e.pointerId]; if (!a) return; var b = pt(e), ids = Object.keys(fingers); moved += Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (mode === 'near' && moved > 5) { if (to) { to = null; Object.assign(cam, view('near', cam.x, cam.y)); }
    if (ids.length === 1) { var p = ground(a[0], a[1]), q = ground(b[0], b[1]), dx = p[0] - q[0], dy = p[1] - q[1]; cam.x += clamp(dx, -3, 3); cam.y += clamp(dy, -3, 3); follow(); stage.classList.add('drag'); lens(cam, W / H); }
    else { fingers[e.pointerId] = b; var u = fingers[ids[0]], v = fingers[ids[1]], g = Math.hypot(u[0] - v[0], u[1] - v[1]); if (gap) { zoom = clamp(zoom * gap / g, .6, 3); cam.d = view('near', cam.x, cam.y).d; } gap = g; } }
  fingers[e.pointerId] = b;
});
function up(e) { var a = fingers[e.pointerId]; delete fingers[e.pointerId]; gap = 0; if (!a) return; stage.classList.remove('drag'); if (e.type === 'pointerup' && moved < 9 && ready) { var g = ground(a[0], a[1]); if (mode === 'over') drop(g[0], g[1]); else if (mode === 'near' && !to) { place(g[0], g[1]); fly(view('near', site.x, site.y), .7); } } }
pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
pad.addEventListener('wheel', function (e) { if (mode !== 'near' || !(e.ctrlKey || e.metaKey)) return; e.preventDefault(); zoom = clamp(zoom * Math.exp(e.deltaY * .004), .6, 3); if (!to) cam.d = view('near', cam.x, cam.y).d; }, { passive: false });
pad.addEventListener('keydown', function (e) {
  var k = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key], s = e.shiftKey ? .5 : .1; if (!ready) return;
  if (k && mode === 'near') { e.preventDefault(); if (to) { to = null; Object.assign(cam, view('near', site.x, site.y)); } cam.x += k[0] * s; cam.y += k[1] * s; follow(); }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (mode === 'over') { drop(0, 0); pad.focus({ preventScroll: true }); } else if (mode === 'near') commit(); }
});
function on(i, f) { var e = $(i); if (e) e.addEventListener('click', f); }
on('go0', function () { if (ready) drop(-1.58, -.39); }); on('ok', commit); on('all', function () { over(true); }); on('re1', again); on('re2', function () { over(true); }); on('see', scan);
addEventListener('keydown', function (e) { if (e.key === 'Escape' && !dlg.open && (mode === 'near' || mode === 'res' || mode === 'best')) over(true); });

/* ---------- sharing ---------- */
var dlg = $('dlg'), link = '', words = '', file = null;
function card() {
  var w = 1080, h = 1350, o = document.createElement('canvas'), x = o.getContext('2d'), n = nf(C.round(site.n)), f = function (z, s, l) { return z + ' ' + s + 'px ' + (l ? '"Inter Tight",system-ui,sans-serif' : 'Zain,Tahoma,sans-serif'); }, m = en ? 80 : w - 80;
  o.width = w; o.height = h; x.fillStyle = '#050505'; x.fillRect(0, 0, w, h);
  if (gl) { var c = view('low', site.x, site.y), cw = cv.width, ch = cv.height, sb = bestOn, sr = ring; c.d = 8.6; c.sx = 0; c.sy = .26; cv.width = w; cv.height = h; bestOn = 0; ring = C.R; paint((performance.now() - birth) / 1000, w, h, 2.3, c, true); x.drawImage(cv, 0, 0); bestOn = sb; ring = sr; cv.width = cw; cv.height = ch; }
  var g = x.createLinearGradient(0, h * .46, 0, h * .7); g.addColorStop(0, 'rgba(5,5,5,0)'); g.addColorStop(1, 'rgba(5,5,5,.94)'); x.fillStyle = g; x.fillRect(0, h * .46, w, h * .54);
  x.textAlign = en ? 'left' : 'right'; x.direction = en ? 'ltr' : 'rtl'; x.fillStyle = '#D9B777'; x.font = f(300, 220, 1); x.direction = 'ltr'; x.fillText(n, m, 985); x.direction = en ? 'ltr' : 'rtl';
  x.fillStyle = '#F4F0E8'; x.font = f(en ? 400 : 400, en ? 46 : 56, en); x.fillText(en ? 'residents near one station, roughly' : 'ساكن تقريبًا حول محطة واحدة', m, 1066); x.fillStyle = '#BDB6A9'; x.font = f(400, en ? 34 : 42, en); x.fillText(en ? 'Where would you put it?' : 'أين تضعها أنت؟', m, 1130);
  x.fillStyle = 'rgba(234,212,166,.25)'; x.fillRect(80, 1190, w - 160, 1); x.fillStyle = '#928B7E'; x.font = f(400, 28, 1); x.direction = 'ltr'; x.textAlign = 'left'; x.fillText('Ali Aloraini | alialoraini.sa', 80, 1250); x.textAlign = 'right'; x.font = f(400, en ? 28 : 34, en); x.direction = en ? 'ltr' : 'rtl'; x.fillText(en ? 'Estimate, within 800 m' : 'تقدير ضمن 800 متر', w - 80, 1250);
  return o;
}
function share() {
  if (!site) return; link = cv.dataset.url + '#' + C.siteHash(site.x, site.y); words = T.msg.replace('#', nf(C.round(site.n))); var o = card(); file = null; $('pic').src = o.toDataURL('image/jpeg', .9);
  o.toBlob(function (b) { try { file = new File([b], 'riyadh-station.jpg', { type: 'image/jpeg' }); } catch (e) {} }, 'image/jpeg', .9);
  $('told').textContent = ''; $('lnk').hidden = true; $('send').hidden = !navigator.share; dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', '');
}
function close() { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }
function copy() { var t = words + '\n' + link, no = function () { $('told').textContent = T.nocopy; $('lnk').value = link; $('lnk').hidden = false; $('lnk').select(); }; try { navigator.clipboard.writeText(t).then(function () { $('told').textContent = T.copied; }, no); } catch (e) { no(); } }
on('sh1', share); on('sh2', share); on('cpy', copy); on('shut', close);
on('send', function () { var d = { text: words, url: link }; if (file && navigator.canShare && navigator.canShare({ files: [file] })) d.files = [file]; navigator.share(d).catch(function (e) { if (!e || e.name !== 'AbortError') copy(); }); });
dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });

/* ---------- start ---------- */
function challenge() { var p = C.siteFrom(location.hash); if (!p) return; rival = { x: p[0], y: p[1], n: ix.served(p[0], p[1]) }; $('dare').textContent = (en ? 'A friend’s station serves about # residents. Can you do better?' : 'محطة صديقك تخدم تقريبًا # ساكن. هل تجد مكانًا أفضل؟').replace('#', nf(C.round(rival.n))); $('dare').hidden = false; }
show('over');
fetch(cv.dataset.src).then(function (r) { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(function (b) {
  var d = C.parse(b); if (!gl) { ix = C.index(d.cells); return; }
  build(d); size(); challenge(); ready = true; root.classList.add('on'); window.__ready = true; window.__st = { drop: drop, state: function () { return { mode: mode, site: site, best: find.best, to: !!to, count: count, dpr: DPR }; }, cam: cam };
}).catch(function (e) { if (typeof e !== 'number' && window.console) console.error(e); flat(); stage.classList.add('off'); });
if (gl) {
  var vis = true, upd = function () { run(vis && !document.hidden); };
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { vis = e[0].isIntersecting; upd(); }).observe(stage);
  document.addEventListener('visibilitychange', upd); upd();
  var rz; addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (ready) size(); }, 140); });
  addEventListener('hashchange', function () { if (ready) challenge(); });
  var gone = 0; cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); run(false); gone = setTimeout(flat, 5000); });
  cv.addEventListener('webglcontextrestored', function () { clearTimeout(gone); location.reload(); });
}
})();
