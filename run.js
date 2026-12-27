/* The schedule of a plan. A task waits for others, takes some months, and ends. Gates take no time.
   No page access, so node can test it: checks/run.test.mjs. The same rule is in plans.py total(). */
(function (G) {
'use strict';
var C = {};
/* tasks: [{id, d, w:[ids]}] in an order where each comes after what it waits for. set: other durations. late: {id: months added} */
C.schedule = function (tasks, set, late) {
  var t = {}, total = 0, crit = {}, i, j, k;
  tasks.forEach(function (x) {
    var d = x.g ? 0 : (set && set[x.id] !== undefined ? set[x.id] : x.d), s = 0; if (!x.g && late && late[x.id] && d > 0) d += late[x.id];
    x.w.forEach(function (w) { s = Math.max(s, t[w].e); }); t[x.id] = { s: s, e: s + d, d: d, f: Infinity }; total = Math.max(total, s + d);
  });
  for (i = tasks.length - 1; i >= 0; i--) { k = t[tasks[i].id]; if (k.f === Infinity) k.f = total; tasks[i].w.forEach(function (w) { t[w].f = Math.min(t[w].f, k.f - k.d); }); }
  for (j in t) if (t[j].d > 0 && t[j].f === t[j].e) crit[j] = 1;
  return { t: t, total: total, crit: crit };
};
/* picks: {gate id: option number}. gives the durations those options set; mine: Ali's own options */
C.durations = function (tasks, picks) { var set = {}; tasks.forEach(function (x) { if (!x.g) return; var n = picks[x.id], o = x.o[n === undefined ? C.mine(x) : n]; for (var k in o.s) set[k] = o.s[k]; }); return set; };
C.mine = function (x) { for (var i = 0; i < x.o.length; i++) if (x.o[i].m) return i; return 0; };
/* cost of the extra design work against fewer change orders. v million riyals, u and c in percent */
C.DESIGN = .05; C.CHANGE = .10;
C.cost = function (v, u, c) { var x = v * C.DESIGN * u / 100, y = v * C.CHANGE * c / 100; return { x: x, y: y, z: y - x, b: C.DESIGN * u / C.CHANGE }; };
if (typeof module === 'object' && module.exports) module.exports = C; else G.PLAN = C;
})(this);
