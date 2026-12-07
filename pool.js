/* OpenDeFi pool toy — roadmap step 4: one ETH / USDC pool you can trade against on paper.
 * Every number shown comes from DawnSci's Grade A function xyk.swap
 * (https://dawnsci.dawnstudio.app/oracle.js, repo hectorchanht/dawnsci, recomputed there against
 * Uniswap v2 getAmountIn). This file only reads the pool's inputs from the page, formats what DawnSci
 * returns, and turns it into pixels. It does no pool arithmetic of its own (test.js feeds it a fake
 * DawnSci and fails if anything shown is not what that fake returned).
 *  - Inputs: the mount element's data-x / data-y (the pool) and data-out / data-max / data-step (the slider).
 *  - Paper only: no wallet, no live prices, no network call, no analytics hook.
 *  - If DawnSci did not load, or refuses an input, the toy says so and shows no number.
 * Exposes window.OpenDeFiPool and module.exports for tests.
 */
(function (root) {
  'use strict';

  var UI = {
    en: {
      take: 'ETH you take out of the pool', fee: 'Charge the 0.3% swap fee (Uniswap v2)',
      before: 'Price before', after: 'Price after', pay: 'You pay', avg: 'You paid per ETH', impact: 'Price impact',
      pool: 'Pool after your trade', k: 'k before → after',
      perEth: 'USDC per ETH', usdc: 'USDC', eth: 'ETH',
      curve: 'The curve x·y = k: every point is a pool with the same k. Your trade slides the dot up and left.',
      axisX: 'ETH in the pool', axisY: 'USDC in the pool', start: 'start', you: 'after',
      src: 'Every number: DawnSci xyk.swap (Grade A, recomputed against Uniswap v2)',
      down: 'The pool cannot run: DawnSci, which computes every number here, did not load. Nothing is estimated in its place — reload to try again.',
      refused: 'DawnSci refused this trade: '
    },
    zh: {
      take: '你從 pool 取走的 ETH', fee: '收取 0.3% 兌換手續費（Uniswap v2）',
      before: '交易前價格', after: '交易後價格', pay: '你付出', avg: '你每 ETH 實付', impact: 'Price impact',
      pool: '交易後的 pool', k: 'k 交易前 → 後',
      perEth: 'USDC／ETH', usdc: 'USDC', eth: 'ETH',
      curve: 'x·y = k 曲線：線上每一點都是 k 相同的 pool。你的交易令圓點向左上滑。',
      axisX: 'pool 內 ETH', axisY: 'pool 內 USDC', start: '起點', you: '交易後',
      src: '每個數字：DawnSci xyk.swap（A 級，對照 Uniswap v2 重新計算）',
      down: 'Pool 無法運作：負責計算此處每個數字的 DawnSci 未能載入。不會以估算代替——請重新載入再試。',
      refused: 'DawnSci 拒絕此交易：'
    }
  };

  function swapOf(D) { return D && D.xyk && typeof D.xyk.swap === 'function' ? D.xyk.swap : null; }
  function feeOf(D, on) { return on && D && D.XYK_FEES ? D.XYK_FEES[D.XYK_FEES.length - 1] : 0; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function n(v, d) { return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function pct(v) { return v.toLocaleString('en-US', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

  // Pool inputs, read from the page (the one place they are written).
  function cfgFrom(el) {
    var d = el.dataset || {};
    return { x: Number(d.x), y: Number(d.y), out: Number(d.out), max: Number(d.max), step: Number(d.step) };
  }

  // One trade: DawnSci's answer, or why there is none.
  function trade(D, cfg, out, feeOn) {
    var S = swapOf(D);
    if (!S) return { down: true };
    return S({ x: cfg.x, y: cfg.y, out: out, fee: feeOf(D, feeOn) });
  }

  function readoutsHTML(lang, r) {
    var u = UI[lang];
    if (r.down) return '<p class="pool-warn" role="status">' + esc(u.down) + '</p>';
    if (r.grade !== 'A') return '<p class="pool-warn" role="status">' + esc(u.refused + ((r.why && r.why[lang]) || '')) + '</p>';
    function cell(label, val, unit, cls) {
      return '<div class="pool-cell' + (cls ? ' ' + cls : '') + '"><dt>' + esc(label) + '</dt><dd><b>' + esc(val) + '</b>' + (unit ? ' <span>' + esc(unit) + '</span>' : '') + '</dd></div>';
    }
    return '<dl class="pool-read">' +
      cell(u.pay, n(r.pay, 2), u.usdc, 'pool-key') +
      cell(u.impact, pct(r.impact), '', 'pool-key pool-gap') +
      cell(u.before, n(r.priceBefore, 2), u.perEth) +
      cell(u.avg, n(r.avgPrice, 2), u.perEth) +
      cell(u.after, n(r.priceAfter, 2), u.perEth) +
      cell(u.pool, n(r.x1, 2) + ' ' + u.eth + ' · ' + n(r.y1, 2), u.usdc) +
      cell(u.k, n(r.k0, 0) + ' → ' + n(r.k1, 0), '', 'pool-wide') +
      '</dl>';
  }

  // The curve: every point is DawnSci's (x1, y1) for one slider position. Pixels only below.
  var W = 320, H = 220, PL = 46, PR = 12, PT = 14, PB = 34;
  function curve(D, cfg, feeOn) {
    var pts = [{ x: cfg.x, y: cfg.y }], out, r;
    for (var i = 1; ; i++) {
      out = Number((cfg.step * i).toFixed(6));
      if (out > cfg.max) break;
      r = trade(D, cfg, out, feeOn);
      if (r.grade !== 'A') return null;
      pts.push({ x: r.x1, y: r.y1 });
    }
    return pts;
  }
  function svgHTML(lang, cfg, pts, r) {
    var u = UI[lang];
    if (!pts || !r || r.grade !== 'A') return '';
    var yMax = pts[pts.length - 1].y;
    var sx = function (v) { return (PL + v / cfg.x * (W - PL - PR)).toFixed(1); };
    var sy = function (v) { return (H - PB - v / yMax * (H - PT - PB)).toFixed(1); };
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + sx(p.x) + ' ' + sy(p.y); }).join('');
    return '<figure class="pool-fig"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(u.curve) + '">' +
      '<line class="ax" x1="' + PL + '" y1="' + (H - PB) + '" x2="' + (W - PR) + '" y2="' + (H - PB) + '"/>' +
      '<line class="ax" x1="' + PL + '" y1="' + PT + '" x2="' + PL + '" y2="' + (H - PB) + '"/>' +
      '<text class="tk" x="' + (W - PR) + '" y="' + (H - 10) + '" text-anchor="end">' + esc(u.axisX) + '</text>' +
      '<text class="tk" x="' + (PL - 6) + '" y="' + (PT + 4) + '" text-anchor="end" transform="rotate(-90 ' + (PL - 30) + ' ' + PT + ')">' + esc(u.axisY) + '</text>' +
      '<path class="cv" d="' + d + '"/>' +
      '<line class="gd" x1="' + sx(r.x1) + '" y1="' + sy(r.y1) + '" x2="' + sx(r.x1) + '" y2="' + (H - PB) + '"/>' +
      '<line class="gd" x1="' + PL + '" y1="' + sy(r.y1) + '" x2="' + sx(r.x1) + '" y2="' + sy(r.y1) + '"/>' +
      '<circle class="p0" cx="' + sx(cfg.x) + '" cy="' + sy(cfg.y) + '" r="5"/>' +
      '<text class="tk" x="' + sx(cfg.x) + '" y="' + (Number(sy(cfg.y)) - 10) + '" text-anchor="end">' + esc(u.start) + '</text>' +
      '<circle class="p1" cx="' + sx(r.x1) + '" cy="' + sy(r.y1) + '" r="7"/>' +
      '<text class="tk tk1" x="' + (Number(sx(r.x1)) + 10) + '" y="' + (Number(sy(r.y1)) + 4) + '">' + esc(u.you) + '</text>' +
      '</svg><figcaption>' + esc(u.curve) + '</figcaption></figure>';
  }

  // Mount into the page. Re-callable on language switch; keeps the learner's slider and fee choice.
  function mount(el, lang, D, doc) {
    if (!el) return;
    var u = UI[lang] || UI.en, cfg = cfgFrom(el);
    var prev = el.querySelector && el.querySelector('#pool-out');
    var out = prev ? Number(prev.value) : cfg.out;
    var feeBox = el.querySelector && el.querySelector('#pool-fee');
    var feeOn = feeBox ? !!feeBox.checked : false;
    if (!swapOf(D)) { el.innerHTML = readoutsHTML(lang, { down: true }); return; }
    el.innerHTML =
      '<div class="pool-ctl"><label for="pool-out">' + esc(u.take) + ' <output id="pool-outv" for="pool-out"></output></label>' +
      '<input id="pool-out" type="range" min="' + cfg.step + '" max="' + cfg.max + '" step="' + cfg.step + '" value="' + out + '">' +
      '<label class="pool-fee"><input id="pool-fee" type="checkbox"' + (feeOn ? ' checked' : '') + '> ' + esc(u.fee) + '</label></div>' +
      '<div id="pool-read" aria-live="polite"></div><div id="pool-fig"></div>' +
      '<p class="pool-src">' + esc(u.src) + ' — <a href="https://dawnsci.dawnstudio.app/#f-xyk-swap" rel="noopener">dawnsci.dawnstudio.app</a></p>';
    var range = el.querySelector('#pool-out'), fee = el.querySelector('#pool-fee');
    var pts = curve(D, cfg, feeOn);
    function update() {
      var o = Number(range.value), r = trade(D, cfg, o, fee.checked);
      el.querySelector('#pool-outv').textContent = n(o, 1) + ' ' + u.eth;
      el.querySelector('#pool-read').innerHTML = readoutsHTML(lang, r);
      el.querySelector('#pool-fig').innerHTML = svgHTML(lang, cfg, pts, r);
    }
    range.addEventListener('input', update);
    fee.addEventListener('change', function () { pts = curve(D, cfg, fee.checked); update(); });
    update();
  }

  var api = { UI: UI, cfgFrom: cfgFrom, trade: trade, readoutsHTML: readoutsHTML, curve: curve, svgHTML: svgHTML, mount: mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.OpenDeFiPool = api;
})(typeof window !== 'undefined' ? window : null);
