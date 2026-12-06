// OpenDeFi seam tests — `node test.js`. No dependencies. CI runs it on every push.
// Fails if: a lesson loses its truth label or primary source, a string is missing in either
// language, the worked example's numbers stop matching x·y=k, STATUS drifts from what is live,
// README status drifts from the page, Simplified characters slip into 繁中, or the media card breaks.
'use strict';
const fs = require('fs');
const path = require('path');

let failed = 0, passed = 0;
function ok(cond, name) { if (cond) passed++; else { failed++; console.error('FAIL ' + name); } }

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const readme = fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8');

// --- strings ------------------------------------------------------------------
const m = /const L=(\{.*?\});function setLang/s.exec(html);
ok(!!m, 'page has the L string table');
const L = m ? JSON.parse(m[1]) : {};
const keys = [...html.matchAll(/data-i="([^"]+)"/g)].map(x => x[1]);
keys.forEach(k => ok(Array.isArray(L[k]) && L[k].length === 2 && L[k][0].trim() && L[k][1].trim(),
  'string ' + k + ' exists in EN and 繁中'));
Object.keys(L).forEach(k => ok(keys.includes(k), 'string ' + k + ' is used on the page (no orphans)'));

// --- truth labels + sources ---------------------------------------------------
const LABELS = ['primary', 'secondary', 'unverified'];
// Hosts that count as a primary source: the protocol itself, the chain's own docs, a regulator.
const PRIMARY_HOSTS = ['uniswap.org', 'ethereum.org', 'sec.gov'];
function hostOf(u) { try { return new URL(u).host.replace(/^www\./, ''); } catch (e) { return ''; } }
function isPrimary(u) {
  const h = hostOf(u);
  return u.startsWith('https://') && PRIMARY_HOSTS.some(p => h === p || h.endsWith('.' + p));
}
function lessonProblems(l) {
  const p = [];
  if (!LABELS.includes(l.label)) p.push('label must be one of ' + LABELS.join('/'));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(l.checked || '') || isNaN(Date.parse(l.checked))) p.push('needs data-checked date');
  if (!l.sources.length) p.push('needs at least one source');
  if (l.label === 'primary' && !l.sources.every(isPrimary)) p.push('primary label needs every source on a primary host');
  if (l.sources.some(u => !u.startsWith('https://'))) p.push('sources must be https');
  return p;
}
function lessons(doc) {
  return [...doc.matchAll(/<article class="lesson" id="([^"]+)" data-label="([^"]*)" data-checked="([^"]*)">(.*?)<\/article>/gs)]
    .map(a => ({ id: a[1], label: a[2], checked: a[3], body: a[4],
      sources: [...a[4].matchAll(/<p class="src">(.*?)<\/p>/gs)].flatMap(s => [...s[1].matchAll(/href="([^"]+)"/g)].map(h => h[1])) }));
}
const ls = lessons(html);
ok(ls.map(l => l.id).join(',') === 'xyk,staking,crash-terra-2022', 'seed pack = x·y=k, staking, one crash: ' + ls.map(l => l.id));
ls.forEach(l => ok(lessonProblems(l).length === 0, 'lesson ' + l.id + ': ' + lessonProblems(l).join('; ')));
ls.forEach(l => ok(l.body.includes('href="#' + l.id + '"'), 'lesson ' + l.id + ' heading links to its own URL (#' + l.id + ')'));
ls.forEach(l => ok(/class="pill lbl-(primary|secondary|unverified)"/.test(l.body), 'lesson ' + l.id + ' shows its truth label'));
// Negative cases: the guard must actually bite.
ok(lessonProblems({ label: 'primary', checked: '2026-12-06', sources: ['https://cryptonews.example/terra'] }).length > 0,
  'a lesson claiming primary from a non-primary host is rejected');
ok(lessonProblems({ label: 'official', checked: '2026-12-06', sources: ['https://ethereum.org/staking/'] }).length > 0,
  'an unknown truth label is rejected');
ok(lessonProblems({ label: 'primary', checked: '', sources: ['https://ethereum.org/staking/'] }).length > 0,
  'a lesson with no checked date is rejected');

// --- numbers: the worked example is computed, not typed ------------------------
const x0 = 10, y0 = 20000, k = x0 * y0, x1 = x0 - 1, y1 = k / x1, pay = y1 - y0;
const fmt = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
['x2'].forEach(key => [0, 1].forEach(i => {
  const t = (L[key] || [])[i] || '';
  ok(t.includes('200,000') && t.includes(fmt(y1)) && t.includes(fmt(pay)) && t.includes((y0 / x0).toLocaleString('en-US')),
    'x·y=k worked example matches the math (' + ['EN', '繁中'][i] + '): k=' + k + ' y1=' + fmt(y1) + ' pay=' + fmt(pay));
}));
ok(/0\.3%/.test(L.x3[0]) && /0\.3%/.test(L.x3[1]), 'Uniswap v2 fee is stated as 0.3% in both languages');
ok(/32 ETH/.test(L.t1[0]) && /32 ETH/.test(L.t1[1]), 'staking minimum 32 ETH in both languages');
ok(/\$40 billion/.test(L.c2[0]) && /400 億/.test(L.c2[1]) && /\$4\.5 billion/.test(L.c2[0]) && /45 億/.test(L.c2[1]),
  'Terra figures match SEC 2024-73 in both languages');

// --- STATUS stays true ----------------------------------------------------------
ok(!/No features are live|first release in preparation/i.test(L.k7[0] + L.k13[0]), 'STATUS no longer says nothing is live');
ok(/x·y = k/.test(L.k7[0]) && /staking/.test(L.k7[0]) && /Terra/.test(L.k7[0]), 'STATUS pill names the live lessons');
ok(/seed content pack/i.test(L.k13[0]) && /Next: the Space/.test(L.k13[0]), 'STATUS names what is live and what is next');
const rs = /^Status: (.*)$/m.exec(readme);
ok(rs && rs[1].trim() === L.k7[0], 'README status matches the page STATUS pill');

// --- 繁中 only --------------------------------------------------------------------
const SIMPLIFIED = /[这们个说时发对会来为后么认证价钱币网络应该实际运动门开关数据则于与过还进东业见学习协议资产风险贷币]/;
Object.keys(L).forEach(k => ok(!SIMPLIFIED.test(L[k][1]), 'string ' + k + ' 繁中 has no Simplified characters: ' + (L[k][1].match(SIMPLIFIED) || [''])[0]));

// --- URL = state + media card ------------------------------------------------------
ok(/\.get\('lang'\)==='zh'/.test(html) && /history\.replaceState/.test(html), 'language lives in the URL (?lang=zh)');
['og:title', 'og:description', 'og:image', 'og:url'].forEach(p => ok(new RegExp('property="' + p + '" content="[^"]+"').test(html), 'media card has ' + p));
ok(fs.existsSync(path.join(__dirname, 'og.png')), 'og.png exists');
ok(/rel="canonical" href="https:\/\/opendefi\.dawnstudio\.app\/"/.test(html), 'canonical link present');

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
