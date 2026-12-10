/* OpenDeFi trap lessons — roadmap step 5: impermanent loss (#trap-il); roadmap step 6: fake APY (#trap-apy);
 * roadmap step 7: leverage liquidation (#trap-liq); roadmap step 8: rug pulls (#trap-rug); roadmap step 9: bridge hacks (#trap-bridge).
 * Every figure in the lesson comes from DawnSci's Grade A function il.loss
 * (https://dawnsci.dawnstudio.app/oracle.js, repo hectorchanht/dawnsci, recomputed there from two
 * xyk.swap pool states). The lesson's strings hold tokens, not numbers; this file fills them:
 *  - {eth} {p0} {p1}  the sourced case's inputs, read from the article's data-eth / data-p0 / data-p1
 *  - {r}              the price ratio DawnSci is asked about (p1 / p0)
 *  - {dep} {hold} {lp} {gap} {loss}  the case: deposit value, value if held, value in the pool, the gap, the loss
 *  - {l:N}            the loss for a price move of ×N (one decimal, as Uniswap's docs print it)
 * The fake-APY lesson (#trap-apy) takes every figure from DawnSci's Grade A function apy.fromRate
 * (recomputed there with exact BigInt fractions, period by period). Its tokens:
 *  - {rate} {n} {dep}  the sourced case's inputs, read from data-rate / data-n / data-dep (rate per period, periods a year, deposit)
 *  - {apr} {apy} {growth} {end} {dbl}  DawnSci's answer: simple yearly rate, compounded yearly yield, ×growth, the deposit after a year, periods to double
 *  - {L:R} {d:R}       a ladder row: the per-period rate R as a label, and the APY DawnSci gives for R over n periods
 * The leverage-liquidation lesson (#trap-liq) takes every figure from DawnSci's Grade A function liq.price
 * (recomputed there with exact BigInt fractions and a price bracket). Its tokens:
 *  - {ltv0} {thr} {coll} {p0} {debt}  the case's inputs, read from data-ltv0 / data-thr / data-coll / data-p0
 *    (starting loan-to-value, the margin-call LTV, coins deposited, one coin's price); debt = ltv0 · coll · p0
 *  - {liq} {drop} {hf}  DawnSci's answer: the coin price at the margin call, the fall to reach it, the starting health factor
 *  - {L:V} {d:V}       a ladder row: starting LTV V as a label, and the fall DawnSci gives before the margin call
 * The rug-pull lesson (#trap-rug, roadmap step 8) takes every figure from DawnSci's Grade A function rug.pull
 * (recomputed there with exact BigInt fractions and replayed through xyk.swap). Its tokens:
 *  - {x} {y} {usd} {gone} {fall} {s}  read from data-x / data-y / data-usd / data-gone / data-fall / data-share:
 *    the opening pool (tokens, coin), what it was worth, what the insider took, the fall the source prints, the share pulled
 *  - {take} {dump} {got} {lefty} {left} {drop}  DawnSci's answer: coin out by the pull, coin out by the dump, the insider's
 *    total, coin still in the pool, the part of the coin left, the price fall
 *  - {when}            the month of the pull, from data-when (YYYY-MM), written per language
 *  - {L:S} {d:S} {k:S}  a ladder row: share S as a label, the fall DawnSci gives for S, the coin left
 * The bridge-hack lesson (#trap-bridge, roadmap step 9) takes every figure from DawnSci's Grade A function bridge.drain
 * (recomputed there with exact BigInt fractions and a first-come redemption run). Its tokens:
 *  - {vault} {stolen} {usd} {sec} {when}  read from data-vault / data-stolen / data-usd / data-sec / data-when: the
 *    illustrated vault (ETH, one per wETH), the wETH stolen, and the dollars ethereum.org and the SEC filing print
 *    (written as "325 million" / "3.25 億": the source's own figure in words, not a computed one)
 *  - {after} {redeem} {backing} {short} {paid} {haircut}  DawnSci's answer for that vault with {stolen} unbacked
 *    copies: wETH out, ETH per wETH, backing as a percent, ETH missing, wETH paid in full first-come, the pro-rata loss
 *  - {V:N} {r:N}       a ladder row: vault size N as a label, and the ETH one wETH redeems for that vault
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

  // fillApy(text, D, cfg, lang) → { text, problem } — the fake-APY lesson. Same contract as fill().
  function apyOf(D) { return D && D.apy && typeof D.apy.fromRate === 'function' ? D.apy.fromRate : null; }
  function fillApy(text, D, cfg, lang) {
    var F = apyOf(D), problem = null;
    if (!F) problem = 'down';
    var memo = {};
    function ask(rate) {
      if (!F) return null;
      if (!(rate in memo)) memo[rate] = F({ rate: rate, n: cfg.n });
      var a = memo[rate];
      if (!a || a.grade !== 'A') { if (!problem) problem = (a && a.why) || 'down'; return null; }
      return a;
    }
    var pc = function (v, d) { return num(v * 100, d) + '%'; };
    var out = String(text).replace(/\{(L:|d:)?([a-z0-9.]+)\}/g, function (m, row, k) {
      if (row === 'L:') return trim(Number(k) * 100) + '%';
      if (row === 'd:') { var a = ask(Number(k)); return a ? pc(a.apy, 1) : DASH; }
      if (k === 'rate') return trim(cfg.rate * 100) + '%';
      if (k === 'n') return trim(cfg.n);
      if (k === 'dep') return trim(cfg.dep);
      var c = ask(cfg.rate);
      if (!c) return DASH;
      if (k === 'apr') return pc(c.apr, 0);
      if (k === 'apy') return pc(c.apy, 0);
      if (k === 'growth') return num(c.growth, 0);
      if (k === 'end') return num(cfg.dep * c.growth, 0);
      if (k === 'dbl') return num(c.doubling, 1);
      return m;
    });
    return { text: out, problem: problem };
  }
  function configApy(el) {
    var g = function (k) { return Number(el.getAttribute('data-' + k)); };
    return { rate: g('rate'), n: g('n'), dep: g('dep') };
  }
  // fillLiq(text, D, cfg, lang) → { text, problem } — the leverage-liquidation lesson. Same contract as fill().
  function liqOf(D) { return D && D.liq && typeof D.liq.price === 'function' ? D.liq.price : null; }
  function fillLiq(text, D, cfg, lang) {
    var F = liqOf(D), problem = null;
    if (!F) problem = 'down';
    var memo = {};
    function ask(ltv) {
      if (!F) return null;
      if (!(ltv in memo)) memo[ltv] = F({ collateral: cfg.coll, debt: ltv * cfg.coll * cfg.p0, threshold: cfg.thr, price: cfg.p0 });
      var a = memo[ltv];
      if (!a || a.grade !== 'A') { if (!problem) problem = (a && a.why) || 'down'; return null; }
      return a;
    }
    var pc = function (v, d) { return num(v * 100, d) + '%'; };
    var out = String(text).replace(/\{(L:|d:)?([a-z0-9.]+)\}/g, function (m, row, k) {
      if (row === 'L:') return trim(Number(k) * 100) + '%';
      if (row === 'd:') { var a = ask(Number(k)); return a ? pc(a.drop, 1) : DASH; }
      if (k === 'ltv0') return trim(cfg.ltv0 * 100) + '%';
      if (k === 'thr') return trim(cfg.thr * 100) + '%';
      if (k === 'coll') return trim(cfg.coll);
      if (k === 'p0') return trim(cfg.p0);
      if (k === 'debt') return trim(cfg.ltv0 * cfg.coll * cfg.p0);
      var c = ask(cfg.ltv0);
      if (!c) return DASH;
      if (k === 'liq') return num(c.liqPrice, 0);
      if (k === 'drop') return pc(c.drop, 1);
      if (k === 'hf') return num(c.health, 2);
      return m;
    });
    return { text: out, problem: problem };
  }
  function configLiq(el) {
    var g = function (k) { return Number(el.getAttribute('data-' + k)); };
    return { ltv0: g('ltv0'), thr: g('thr'), coll: g('coll'), p0: g('p0') };
  }
  // when('2021-09', lang) → 'September 2021' / '2021 年 9 月' — the case's month, read from data-when (a date, not a figure).
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function when(ym, lang) {
    var m = /^(\d{4})-(\d{2})$/.exec(ym || '');
    if (!m || +m[2] < 1 || +m[2] > 12) return DASH;
    return lang === 'zh' ? m[1] + ' 年 ' + (+m[2]) + ' 月' : MONTHS[+m[2] - 1] + ' ' + m[1];
  }
  // fillRug(text, D, cfg, lang) → { text, problem } — the rug-pull lesson. Same contract as fill().
  function rugOf(D) { return D && D.rug && typeof D.rug.pull === 'function' ? D.rug.pull : null; }
  function fillRug(text, D, cfg, lang) {
    var F = rugOf(D), problem = null;
    if (!F) problem = 'down';
    var memo = {};
    function ask(share) {
      if (!F) return null;
      if (!(share in memo)) memo[share] = F({ x: cfg.x, y: cfg.y, share: share, fee: 0 });
      var a = memo[share];
      if (!a || a.grade !== 'A') { if (!problem) problem = (a && a.why) || 'down'; return null; }
      return a;
    }
    var pc = function (v, d) { return num(v * 100, d) + '%'; };
    var out = String(text).replace(/\{(L:|d:|k:)?([a-z0-9.]+)\}/g, function (m, row, k) {
      if (row === 'L:') return trim(Number(k) * 100) + '%';
      if (row === 'd:') { var a = ask(Number(k)); return a ? pc(a.drop, 1) : DASH; }
      if (row === 'k:') { var b = ask(Number(k)); return b ? pc(b.left, 0) : DASH; }
      if (k === 'x') return trim(cfg.x);
      if (k === 'y') return trim(cfg.y);
      if (k === 'usd') return trim(cfg.usd);
      if (k === 'gone') return trim(cfg.gone);
      if (k === 'fall') return trim(cfg.fall * 100) + '%';
      if (k === 's') return trim(cfg.share * 100) + '%';
      if (k === 'when') return when(cfg.when, lang);
      var c = ask(cfg.share);
      if (!c) return DASH;
      if (k === 'take') return trim(c.takeY);
      if (k === 'dump') return trim(c.dumpY);
      if (k === 'got') return trim(c.gotY);
      if (k === 'lefty') return trim(c.y1);
      if (k === 'left') return pc(c.left, 0);
      if (k === 'drop') return pc(c.drop, 0);
      return m;
    });
    return { text: out, problem: problem };
  }
  function configRug(el) {
    var g = function (k) { return Number(el.getAttribute('data-' + k)); };
    return { x: g('x'), y: g('y'), usd: g('usd'), gone: g('gone'), fall: g('fall'), share: g('share'), when: el.getAttribute('data-when') || '' };
  }
  // fillBridge(text, D, cfg, lang) → { text, problem } — the bridge-hack lesson. Same contract as fill().
  function bridgeOf(D) { return D && D.bridge && typeof D.bridge.drain === 'function' ? D.bridge.drain : null; }
  // money(325000000, 'en') → '325 million'; 'zh' → '3.25 億' — a source's printed dollar figure, in words.
  function money(v, lang) { return lang === 'zh' ? trim(v / 1e8) + ' 億' : trim(v / 1e6) + ' million'; }
  function fillBridge(text, D, cfg, lang) {
    var F = bridgeOf(D), problem = null;
    if (!F) problem = 'down';
    var memo = {};
    function ask(vault) {
      if (!F) return null;
      if (!(vault in memo)) memo[vault] = F({ locked: vault, wrapped: vault, minted: cfg.stolen, drained: 0 });
      var a = memo[vault];
      if (!a || a.grade !== 'A') { if (!problem) problem = (a && a.why) || 'down'; return null; }
      return a;
    }
    var pc = function (v, d) { return num(v * 100, d) + '%'; };
    var out = String(text).replace(/\{(V:|r:)?([a-z0-9.]+)\}/g, function (m, row, k) {
      if (row === 'V:') return trim(Number(k));
      if (row === 'r:') { var a = ask(Number(k)); return a ? num(a.redeem, 2) : DASH; }
      if (k === 'vault') return trim(cfg.vault);
      if (k === 'stolen') return trim(cfg.stolen);
      if (k === 'usd') return money(cfg.usd, lang);
      if (k === 'sec') return money(cfg.sec, lang);
      if (k === 'when') return when(cfg.when, lang);
      var c = ask(cfg.vault);
      if (!c) return DASH;
      if (k === 'after') return trim(c.wrappedAfter);
      if (k === 'redeem') return num(c.redeem, 2);
      if (k === 'backing') return pc(c.backing, 0);
      if (k === 'short') return trim(c.shortfall);
      if (k === 'paid') return trim(c.lockedAfter);
      if (k === 'haircut') return pc(c.haircut, 0);
      return m;
    });
    return { text: out, problem: problem };
  }
  function configBridge(el) {
    var g = function (k) { return Number(el.getAttribute('data-' + k)); };
    return { vault: g('vault'), stolen: g('stolen'), usd: g('usd'), sec: g('sec'), when: el.getAttribute('data-when') || '' };
  }
  // Each trap lesson: its article id → how to read its inputs and fill its strings.
  var LESSONS = { 'trap-il': { config: function (el) { return config(el); }, fill: function (t, D, c, l) { return fill(t, D, c, l); } },
                  'trap-apy': { config: configApy, fill: fillApy },
                  'trap-liq': { config: configLiq, fill: fillLiq },
                  'trap-rug': { config: configRug, fill: fillRug },
                  'trap-bridge': { config: configBridge, fill: fillBridge } };

  function config(el) {
    var g = function (k) { return Number(el.getAttribute('data-' + k)); };
    return { eth: g('eth'), p0: g('p0'), p1: g('p1') };
  }

  // mount(article, lang, D, doc): fill every string in the article (already set by the page from L), say so on failure.
  function mount(el, lang, D, doc) {
    var kind = LESSONS[el.id] || LESSONS['trap-il'], cfg = kind.config(el), problem = null;
    Array.prototype.forEach.call(el.querySelectorAll('[data-i]'), function (e) {
      var f = kind.fill(e.textContent, D, cfg, lang);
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

  var api = { fill: fill, config: config, fillApy: fillApy, configApy: configApy, fillLiq: fillLiq, configLiq: configLiq, fillRug: fillRug, configRug: configRug, fillBridge: fillBridge, configBridge: configBridge, LESSONS: Object.keys(LESSONS), mount: mount, MSG: MSG };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.OpenDeFiTraps = api;
})(typeof window !== 'undefined' ? window : this);
