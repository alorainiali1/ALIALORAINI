/* Plan pages: the plan that runs month by month, the cost sums, the metro map. Sums are in run.js */
(function () {
'use strict';
var R = window.PLAN, C = window.AA, en = document.documentElement.lang === 'en', still = matchMedia('(prefers-reduced-motion: reduce)').matches;
function T(a, e) { return en ? e : a; }
function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }
function months(n) { if (en) return n + (n === 1 ? ' month' : ' months'); return n === 1 ? 'شهر واحد' : n === 2 ? 'شهرين' : n < 11 ? n + ' أشهر' : n + ' شهرًا'; }

/* ---------- the run ---------- */
[].forEach.call(document.querySelectorAll('[data-sim]'), function (box) {
  var K = JSON.parse(box.querySelector('script').textContent), q = function (s) { return box.querySelector(s); }, M = q('[data-m]'), OF = q('[data-of]'), say = q('[data-say]'), go = q('[data-go]'), rows = q('[data-rows]');
  var gates = K.filter(function (x) { return x.g; }), picks = {}, late = {}, m = 0, S, mine = R.schedule(K, R.durations(K, {})), raf = 0, last = 0, stop = null, key = '', done = false, V = {}, cur = el('i', 'cur');
  K.forEach(function (x) {
    var li = el('li', x.g ? 'gt' : ''), b = el(x.g ? 'div' : 'button', 'rw'), n = el('span', 'nm', x.g ? T('القرار ', 'Decision ') + (gates.indexOf(x) + 1) + T(': ', ': ') + x.n : x.n), tr = el('span', 'tr'), bar = el('i', 'br'), plus = el('em', 'pl3');
    if (!x.g) { b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', function () { late[x.id] = late[x.id] ? 0 : 3; b.setAttribute('aria-pressed', late[x.id] ? 'true' : 'false'); var was = S.total; calc(); shift(x, S.total - was); }); }
    bar.appendChild(el('u')); tr.appendChild(bar); n.appendChild(plus); b.appendChild(n); b.appendChild(tr); li.appendChild(b); rows.appendChild(li); V[x.id] = { li: li, b: b, bar: bar, plus: plus };
  });
  rows.parentNode.insertBefore(cur, rows);
  function calc() {
    S = R.schedule(K, R.durations(K, picks), late); var top = Math.max(S.total, 1);
    K.forEach(function (x) { var t = S.t[x.id], v = V[x.id]; v.bar.style.insetInlineStart = t.s / top * 100 + '%'; v.bar.style.width = t.d / top * 100 + '%'; v.li.classList.toggle('cr', !!S.crit[x.id]); v.li.hidden = !x.g && !t.d; v.plus.textContent = late[x.id] ? '+3' : ''; if (!x.g) v.b.setAttribute('aria-label', x.n + T('، من الشهر ', ', months ') + (t.s + 1) + T(' إلى ', ' to ') + t.e + (S.crit[x.id] ? T('، يؤخر الخطة كلها', ', delays the whole plan') : '')); });
    OF.textContent = T('من ', 'of ') + S.total; paint();
  }
  function paint() {
    M.textContent = Math.min(S.total, Math.ceil(m - 1e-6)); box.style.setProperty('--m', S.total ? m / S.total : 0);
    K.forEach(function (x) { var t = S.t[x.id], v = V[x.id]; v.li.classList.toggle('on', !x.g && m > t.s && m < t.e); v.li.classList.toggle('ok', x.g ? picks[x.id] !== undefined : m >= t.e && m > 0); v.bar.firstChild.style.width = (t.d ? Math.max(0, Math.min(1, (m - t.s) / t.d)) * 100 : 0) + '%'; });
  }
  function put() { say.textContent = ''; [].forEach.call(arguments, function (e) { if (e) say.appendChild(e); }); }
  function btns() { go.textContent = ''; [].forEach.call(arguments, function (b) { var e = el('button', 'btn' + (b[2] || ''), b[0]); e.type = 'button'; e.addEventListener('click', b[1]); go.appendChild(e); }); }
  function names(at) { return K.filter(function (x) { return !x.g && S.t[x.id].d && S.t[x.id].s <= at && S.t[x.id].e > at; }); }
  function working() { var n = names(m + 1e-6), k = n.map(function (x) { return x.id; }).join(); if (k === key) return; key = k; var u = el('ul'); n.forEach(function (x) { u.appendChild(el('li', '', x.n)); }); put(note, el('p', 'now2', T('يعمل الفريق الآن على:', 'The team is working on:')), u); }
  var note = null;
  function next() { for (var i = 0; i < gates.length; i++) if (picks[gates[i].id] === undefined) return gates[i]; return null; }
  function play() { done = false; key = ''; btns([T('إيقاف مؤقت', 'Pause'), pause, ' o']); last = 0; if (still) { var g = next(); m = g ? S.t[g.id].s : S.total; paint(); arrive(g); return; } raf = requestAnimationFrame(tick); }
  function pause() { cancelAnimationFrame(raf); raf = 0; btns([T('أكمل', 'Continue'), play], [T('من البداية', 'Start over'), reset, ' o']); }
  function tick(n) { var g = next(), end = g ? S.t[g.id].s : S.total, dt = last ? Math.min(60, n - last) : 0; last = n; m = Math.min(end, m + dt / 340); paint(); if (m >= end) { raf = 0; arrive(g); } else { working(); raf = requestAnimationFrame(tick); } }
  function arrive(g) { var had = go.contains(document.activeElement); if (g) ask(g); else finish(); if (had) { var f = go.querySelector('button'); if (f) f.focus({ preventScroll: true }); } }
  function ask(g) {
    var i = gates.indexOf(g) + 1; note = null; stop = g; V[g.id].li.classList.add('ask'); put(el('p', 'now2', T('القرار ' + i + ' من 3', 'Decision ' + i + ' of 3')), el('h3', '', g.q), el('p', '', g.y)); go.textContent = '';
    g.o.forEach(function (o, n) { var b = el('button', 'opt'); b.type = 'button'; b.appendChild(el('b', '', o.t)); b.appendChild(el('span', '', o.e)); b.addEventListener('click', function () { pick(g, n); }); go.appendChild(b); });
  }
  function pick(g, n) {
    V[g.id].li.classList.remove('ask'); stop = null; picks[g.id] = n; calc(); var a = R.mine(g); note = el('p', 'mine');
    note.textContent = n === a ? T('اخترت مثل اختياري: ', 'You chose what I would: ') + g.m : T('أنا أختار «' + g.o[a].t + '». ', 'I would choose “' + g.o[a].t + '”. ') + g.m; play(); var f = go.querySelector('button'); if (f) f.focus({ preventScroll: true });
  }
  function finish() {
    done = true; note = null; var d = S.total - mine.total, lt = Object.keys(late).filter(function (k) { return late[k]; }).length, u = el('ul', 'sum'), same = 0;
    gates.forEach(function (g) { var li = el('li'), a = R.mine(g), n = picks[g.id]; if (a === n) same++; li.appendChild(el('span', '', g.q)); li.appendChild(el('b', '', g.o[n].t)); u.appendChild(li); });
    put(el('h3', '', T('انتهت خطتك بعد ' + months(S.total) + '.', 'Your plan took ' + months(S.total) + '.')), el('p', '', (d === 0 ? T('خطتي تأخذ المدة نفسها. ', 'Mine takes the same time. ') : T('خطتي تأخذ ' + months(mine.total) + '. ', 'Mine takes ' + months(mine.total) + '. ')) + (same === 3 ? T('واتفقنا في القرارات الثلاثة.', 'We agreed on all three decisions.') : same === 0 ? T('واختلفنا في القرارات الثلاثة.', 'We differed on all three decisions.') : same === 1 ? T('واتفقنا في قرار واحد.', 'We agreed on one decision.') : T('واتفقنا في قرارين.', 'We agreed on two decisions.')) + (lt ? T(' وفي خطتك مهام متأخرة.', ' Your plan also has delayed tasks.') : '')), u);
    btns([T('جرّب قرارات أخرى', 'Try other decisions'), function () { reset(); play(); }]);
  }
  function shift(x, d) {   /* after a task is delayed or put back */
    if (raf) return; if (stop) return; var on = late[x.id];
    var p = el('p', 'mine', on ? (d > 0 ? T('تأخر «' + x.n + '» يؤخر الخطة كلها ' + months(d) + '.', 'Delaying “' + x.n + '” makes the whole plan ' + months(d) + ' late.') : T('تأخر «' + x.n + '» لا يؤخر الخطة. فيها وقت يكفي.', 'Delaying “' + x.n + '” does not move the end. There is enough slack.')) : T('عادت المهمة إلى وقتها.', 'The task is back on time.'));
    if (done) { finish(); say.insertBefore(p, say.firstChild); } else if (m > 0) put(p); else put(p, intro());
  }
  function intro() { return el('p', '', T('بقراراتي أنا، تنتهي الخطة في الشهر ' + mine.total + '. اضغط «ابدأ» وقرر بنفسك.', 'With my own decisions, the plan ends in month ' + mine.total + '. Press Start and decide for yourself.')); }
  function reset() { cancelAnimationFrame(raf); raf = 0; picks = {}; late = {}; m = 0; note = null; stop = null; done = false; key = ''; K.forEach(function (x) { V[x.id].li.classList.remove('ask'); if (!x.g) V[x.id].b.setAttribute('aria-pressed', 'false'); }); calc(); put(intro()); btns([T('ابدأ', 'Start'), play]); }
  reset(); box.classList.add('live'); window.__sim = { state: function () { return { m: m, total: S.total, picks: picks, ask: stop && stop.id, done: done }; }, skip: function () { cancelAnimationFrame(raf); raf = 0; var g = next(); m = g ? S.t[g.id].s : S.total; paint(); arrive(g); } };
});

/* ---------- cost ---------- */
[].forEach.call(document.querySelectorAll('[data-calc]'), function (box) {
  var f = {}, one = function (n) { var r = Math.round(n * 10) / 10; return (r < 0 ? '−' : '') + Math.abs(r).toLocaleString('en-US'); };
  [].forEach.call(box.querySelectorAll('[data-i]'), function (i) { f[i.dataset.i] = i; i.addEventListener('input', sum); });
  function sum() {
    for (var k in f) { var v = +f[k].value, t = f[k].dataset.u === '%' ? v + '%' : v.toLocaleString('en-US'); box.querySelector('[data-o="' + k + '"]').textContent = t; f[k].setAttribute('aria-valuetext', f[k].dataset.u === '%' ? t : t + T(' مليون ريال', ' million SAR')); }
    var r = R.cost(+f.v.value, +f.u.value, +f.c.value); ['x', 'y', 'z'].forEach(function (k) { box.querySelector('[data-r="' + k + '"]').textContent = one(r[k]); }); box.querySelector('[data-r="b"]').textContent = one(r.b) + '%'; box.classList.toggle('minus', r.z < -.049);
    if (!f.v.dataset.lab) { f.v.dataset.lab = 1; box.querySelector('[data-o="v"]').insertAdjacentText('afterend', T(' مليون ريال', ' million SAR')); }
  }
  sum();
});

/* ---------- metro ---------- */
[].forEach.call(document.querySelectorAll('[data-metro]'), function (box) {
  var cv = box.querySelector('canvas'), x = cv.getContext('2d'), tip = box.querySelector('[data-tip]'), N = box.querySelector('[data-n]'), L = box.querySelector('[data-l]'), ra = box.querySelector('[data-ra]'), D, E, W, H, dpr, s, ox, oy, base, on = -1, r = 800, to = 800, raf = 0;
  var list = [].slice.call(box.querySelectorAll('[data-st]')), hot = list.map(function (b) { return +b.dataset.st; });
  function px(a, b) { return [ox + a * s, oy - b * s]; }
  function size() {
    W = cv.clientWidth; H = cv.clientHeight; if (!W) return; dpr = Math.min(devicePixelRatio || 1, 2); cv.width = W * dpr; cv.height = H * dpr;
    s = Math.min(W / 37, H / 47); ox = W / 2 - 1.2 * s; oy = H / 2 + 5 * s;
    base = document.createElement('canvas'); base.width = cv.width; base.height = cv.height; var g = base.getContext('2d'); g.scale(dpr, dpr);
    g.lineWidth = .7; [[0, .34], [1, .2]].forEach(function (k) { g.strokeStyle = 'rgba(217,183,119,' + k[1] + ')'; g.beginPath(); E.net[k[0]].forEach(function (w) { for (var i = 0; i < w.length; i += 2) { var p = px(w[i], w[i + 1]); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } }); g.stroke(); });
    var sd = 7, rnd = function () { return (sd = sd * 16807 % 2147483647) / 2147483647; }, c = 0; g.fillStyle = 'rgba(240,207,146,.62)';
    E.cells.forEach(function (e) { c += e[2] / 500; while (c >= 1) { c--; var p = px(e[0] + (rnd() - .5) * .85, e[1] + (rnd() - .5) * .85); g.fillRect(p[0], p[1], 1.15, 1.15); } });
  }
  function draw() {
    if (!base) return; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(base, 0, 0); x.scale(dpr, dpr); var k = r / 1000 * s, f = .8 * s;
    x.setLineDash([2, 3]); x.lineWidth = 1; x.strokeStyle = 'rgba(244,240,232,.34)'; if (r < 795) { x.beginPath(); D.s.forEach(function (t) { var p = px(t[2], t[3]); x.moveTo(p[0] + f, p[1]); x.arc(p[0], p[1], f, 0, 6.2832); }); x.stroke(); } x.setLineDash([]);
    D.s.forEach(function (t, i) { var p = px(t[2], t[3]), h = hot.indexOf(i) >= 0; x.beginPath(); x.arc(p[0], p[1], k, 0, 6.2832); x.fillStyle = i === on ? 'rgba(255,255,255,.5)' : h ? 'rgba(255,224,150,.4)' : 'rgba(217,183,119,.22)'; x.fill(); x.strokeStyle = i === on ? '#fff' : 'rgba(255,226,165,' + (h ? 1 : .75) + ')'; x.lineWidth = i === on ? 2 : 1.1; x.stroke(); });
    if (on >= 0) { var q = px(D.s[on][2], D.s[on][3]), w = tip.offsetWidth; tip.style.transform = 'translate(' + Math.max(4, Math.min(W - w - 4, q[0] - w / 2)) + 'px,' + (q[1] > H * .6 ? q[1] - f - tip.offsetHeight - 8 : q[1] + f + 8) + 'px)'; }
  }
  function count() { var a = Math.floor(r / 20) * 20, b = Math.min(800, a + 20), v = D.u[a] + (D.u[b] - D.u[a]) * (r - a) / 20; N.textContent = (Math.round(v / 10000) * 10000).toLocaleString('en-US'); }
  function words() { L.textContent = to >= 790 ? T('ساكن تقريبًا ضمن 800 متر من محطة بخط مستقيم', 'residents, roughly, within 800 m of a station in a straight line') : to <= 590 ? T('ساكن تقريبًا يصلون إلى محطة بالمشي 800 متر أو أقل', 'residents, roughly, who reach a station by walking 800 m or less') : T('ساكن تقريبًا داخل هذه الدوائر', 'residents, roughly, inside these circles'); }
  function step() { raf = 0; r += (to - r) * (still ? 1 : .2); if (Math.abs(to - r) < .6) r = to; count(); draw(); if (r !== to) raf = requestAnimationFrame(step); }
  function pick(i) { on = i; tip.hidden = i < 0; if (i >= 0) { tip.textContent = ''; tip.appendChild(el('b', '', D.s[i][en ? 1 : 0])); tip.appendChild(el('span', '', T('نحو ', 'About ') + (Math.round(D.s[i][4] / 100) * 100).toLocaleString('en-US') + T(' ساكن ضمن 800 متر بخط مستقيم', ' residents within 800 m, straight line'))); } list.forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.st === i ? 'true' : 'false'); }); draw(); }
  function start() {
    Promise.all([fetch(box.dataset.src).then(function (a) { if (!a.ok) throw a.status; return a.json(); }), fetch(box.dataset.map).then(function (a) { if (!a.ok) throw a.status; return a.arrayBuffer(); })]).then(function (a) {
      D = a[0]; E = C.parse(a[1]); size(); count(); draw(); box.classList.add('on'); window.__metro = { d: D };
      ra.addEventListener('input', function () { to = +ra.value; words(); if (!raf) raf = requestAnimationFrame(step); }); list.forEach(function (b) { b.addEventListener('click', function () { pick(on === +b.dataset.st ? -1 : +b.dataset.st); }); });
      cv.addEventListener('click', function (e) { var b = cv.getBoundingClientRect(), u = e.clientX - b.left, v = e.clientY - b.top, best = -1, bd = 26; D.s.forEach(function (t, i) { var p = px(t[2], t[3]), d = Math.hypot(p[0] - u, p[1] - v); if (d < bd) { bd = d; best = i; } }); pick(best); });
      var z; addEventListener('resize', function () { clearTimeout(z); z = setTimeout(function () { if (cv.clientWidth !== W) { size(); draw(); } }, 150); });
    }).catch(function (e) { box.classList.add('bad'); if (window.console) console.error(e); });
  }
  if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); start(); } }, { rootMargin: '300px' }); io.observe(box); } else start();
});
})();
