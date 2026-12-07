/* OpenDeFi trap lessons — roadmap step 5: the first trap, impermanent loss (#trap-il).
 * Every figure in the lesson comes from DawnSci's Grade A function il.loss
 * (https://dawnsci.dawnstudio.app/oracle.js, repo hectorchanht/dawnsci, recomputed there from two
 * xyk.swap pool states). The lesson's strings hold tokens, not numbers; this file fills them:
 *  - {eth} {p0} {p1}  the sourced case's inputs, read from the article's data-eth / data-p0 / data-p1
 *  - {r}              the price ratio DawnSci is asked about (p1 / p0)
 *  - {dep} {hold} {lp} {gap} {loss}  the case: deposit value, value if held, value in the pool, the gap, the loss
 *  - {l:N}            the loss for a price move of ×N (one decimal, as Uniswap's docs print it)
 * It types no formula: a fake DawnSci with deliberately wrong answers must show through unchanged (test.js).
 * If DawnSci did not load, or refuses an input, every token shows "—" and the lesson says why. No number is guessed.
 * Exposes window.OpenDeFiTraps and module.exports for tests.
 */
(function (root) {
  'use strict';

  var MSG = {
    en: { down: 'The figures in this lesson could not load: DawnSci, which computes them, did not answer. Nothing is estimated in its place — reload to try again.', refused: 'DawnSci refused a figure in this lesson: ' },
    zh: { down: '本課數字無法載入：負責計算的 DawnSci 未有回應。不會以估算代替——請重新載入再試。', refused: 'DawnSci 拒絕計算本課一個數字：' }
  };
  var DASH = '—';

  function lossOf(D) { return D && D.il && typeof D.il.loss === 'function' ? D.il.loss : null; }
  function num(v, d) { return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function trim(v) { return v.toLocaleString('en-US', { maximumFractionDigits: 4 }); }
  function pct(loss, d) { return num(-loss * 100, d) + '%'; }

  // fill(text, D, cfg, lang) → { text, problem }. problem is null, 'down' or a DawnSci refusal (its `why`).
  function fill(text, D, cfg, lang) {
    var IL = lossOf(D), problem = null;
    if (!IL) problem = 'down';
    var memo = {};
    function ask(r) {
      if (!IL) return null;
      if (!(r in memo)) memo[r] = IL({ r: r });
      var a = memo[r];
      if (!a || a.grade !== 'A') { if (!problem) problem = (a && a.why) || 'down'; return null; }
      return a;
    }
    var r = cfg.p1 / cfg.p0, dep = 2 * cfg.eth * cfg.p0;
    var out = String(text).replace(/\{(l:)?([a-z0-9.]+)\}/g, function (m, isLadder, k) {
      if (isLadder) { var a = ask(Number(k)); return a ? pct(a.loss, 1) : DASH; }
      if (k === 'eth') return trim(cfg.eth);
      if (k === 'p0') return trim(cfg.p0);
      if (k === 'p1') return trim(cfg.p1);
      if (k === 'r') return trim(r);
      if (k === 'dep') return trim(dep);
      var c = ask(r);
      if (!c) return DASH;
      if (k === 'hold') return num(dep * c.holdValue, 2);
      if (k === 'lp') return num(dep * c.lpValue, 2);
      if (k === 'gap') return num(dep * (c.holdValue - c.lpValue), 2);
      if (k === 'loss') return pct(c.loss, 2);
      return m;
    });
    return { text: out, problem: problem };
  }

  function config(el) {
    var g = function (k) { return Number(el.getAttribute('data-' + k)); };
    return { eth: g('eth'), p0: g('p0'), p1: g('p1') };
  }

  // mount(article, lang, D, doc): fill every string in the article (already set by the page from L), say so on failure.
  function mount(el, lang, D, doc) {
    var cfg = config(el), problem = null;
    Array.prototype.forEach.call(el.querySelectorAll('[data-i]'), function (e) {
      var f = fill(e.textContent, D, cfg, lang);
      e.textContent = f.text;
      if (f.problem && !problem) problem = f.problem;
    });
    var w = doc.getElementById(el.id + '-warn');
    if (!problem) { if (w) w.parentNode.removeChild(w); return null; }
    var m = MSG[lang] || MSG.en;
    if (!w) { w = doc.createElement('p'); w.id = el.id + '-warn'; w.className = 'pool-warn'; w.setAttribute('role', 'status'); el.appendChild(w); }
    w.textContent = problem === 'down' ? m.down : m.refused + (problem[lang] || problem.en || '');
    return problem;
  }

  var api = { fill: fill, config: config, mount: mount, MSG: MSG };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.OpenDeFiTraps = api;
})(typeof window !== 'undefined' ? window : this);
