/* three real situations: choose, then see what he decided */
(function () {
'use strict';
[].forEach.call(document.querySelectorAll('.dz'), function (d) {
  var b = [].slice.call(d.querySelectorAll('.opt')), a = d.querySelector('.dza'), s = d.querySelector('.same');
  d.classList.add('live'); a.setAttribute('aria-live', 'polite');
  b.forEach(function (x, i) { x.addEventListener('click', function () {
    b.forEach(function (y) { y.setAttribute('aria-pressed', y === x); });
    s.textContent = i + 1 === +d.dataset.mine ? s.dataset.y : s.dataset.n;
    d.classList.add('open');
  }); });
});
})();
