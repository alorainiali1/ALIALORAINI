/* menu, header, reveal, copy, share, card tilt */
(function () {
'use strict';
var R = document.documentElement, en = R.lang === 'en', q = function (s) { return document.querySelector(s); };
R.classList.remove('nojs');
var b = q('.burger'), nav = q('.nav');
var rest = [q('main'), q('.foot'), q('.me')];
function menu(o) { R.classList.toggle('open', o); b.setAttribute('aria-expanded', o); rest.forEach(function (e) { if (e) { if (o) e.setAttribute('inert', ''); else e.removeAttribute('inert'); } }); if (o) setTimeout(function () { var a = nav.querySelector('a'); if (a) a.focus({ preventScroll: true }); }, 60); }
b.addEventListener('click', function () { menu(!R.classList.contains('open')); });
addEventListener('keydown', function (e) { if (e.key === 'Escape' && R.classList.contains('open')) { menu(false); b.focus(); } });
nav.addEventListener('click', function (e) { if (e.target.closest('a')) menu(false); });
addEventListener('pageshow', function () { menu(false); });
var top = q('.top'), st = q('.track') || q('.cover');
function head() { var y = st ? st.offsetTop + st.offsetHeight - 80 : 30; top.classList.toggle('solid', scrollY > y); }
addEventListener('scroll', head, { passive: true }); head();
var rv = [].slice.call(document.querySelectorAll('.rv'));
if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -7% 0px' }); rv.forEach(function (e) { io.observe(e); }); }
else rv.forEach(function (e) { e.classList.add('in'); });
var say = q('#say'), cp = q('#copy'), sh = q('#share');
function tell(t) { if (say) say.textContent = t; }
if (cp) cp.addEventListener('click', function () { var m = cp.dataset.v; try { navigator.clipboard.writeText(m).then(function () { tell(en ? 'Email copied.' : 'تم نسخ البريد.'); }, function () { tell(m); }); } catch (e) { tell(m); } });
if (sh) { if (!navigator.share) sh.hidden = true; sh.addEventListener('click', function () { navigator.share({ title: en ? 'Ali Aloraini' : 'علي العريني', url: sh.dataset.v }).catch(function () {}); }); }
var pr = q('#print'); if (pr) pr.addEventListener('click', function () { window.print(); });
addEventListener('beforeprint', function () { [].forEach.call(document.querySelectorAll('details'), function (d) { d.open = true; }); });
var f = q('.face');
if (f && matchMedia('(pointer:fine)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
  f.addEventListener('pointermove', function (e) { var r = f.getBoundingClientRect(); f.style.transform = 'perspective(1000px) rotateY(' + ((e.clientX - r.left) / r.width - .5) * 8 + 'deg) rotateX(' + -((e.clientY - r.top) / r.height - .5) * 8 + 'deg)'; });
  f.addEventListener('pointerleave', function () { f.style.transform = ''; });
}
})();
