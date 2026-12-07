// OpenDeFi seam tests — `node test.js`. No dependencies. CI runs it on every push.
// Fails if: a lesson loses its truth label or primary source, a string is missing in either
// language, the worked example's numbers stop matching x·y=k, STATUS drifts from what is live,
// README status drifts from the page, Simplified characters slip into 繁中, the media card breaks,
// or the Space leaks data, copies lesson text, loses entries silently, or a bridge stops resolving (--live).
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
ok(/seed content pack/i.test(L.k13[0]) && /the Space/.test(L.k13[0]) && /Grilling done/.test(L.k13[0]) && /Next: the interactive pool toy/.test(L.k13[0]) && /下一步：互動 pool 玩具/.test(L.k13[1]), 'STATUS names what is live (pack + Space), grilling done, and what is next (the pool toy)');
ok(/^Space live/.test(L.k7[0]) && /^Space 已上線/.test(L.k7[1]), 'STATUS pill names the Space');
ok(/2\. The Space[^.]*— live/.test(L.k4[0]) && /3\. Grilling — done/.test(L.k4[0]) && /4\. The interactive pool toy — next/.test(L.k4[0]) && /2\. Space.*已上線.*3\. Grilling——已完成.*4\. 互動 pool 玩具——下一步/.test(L.k4[1]), 'ROADMAP: steps 1-2 live, step 3 done, step 4 (pool toy) next');

// --- the grilling record (roadmap step 3) stays honest ---------------------------
// Fails if: the page says grilling is done but the record is missing, a decision has no state,
// or the record's step 4 disagrees with the page's ROADMAP.
const grillPath = path.join(__dirname, 'GRILLING.md');
const grill = fs.existsSync(grillPath) ? fs.readFileSync(grillPath, 'utf8') : '';
ok(!!grill, 'GRILLING.md exists (ROADMAP says step 3 is done)');
const decisions = [...grill.matchAll(/^- \*\*(Q\d[a-z]) — [^*]+\*\* \*\*([A-Z]+)\b/gm)];
ok(['Q1', 'Q2', 'Q3', 'Q4'].every(q => decisions.some(d => d[1].startsWith(q))), 'GRILLING.md answers all four open questions: ' + decisions.map(d => d[1]));
decisions.forEach(d => ok(['AUTO', 'OPEN', 'SETTLED'].includes(d[2]), 'decision ' + d[1] + ' carries a state (AUTO/OPEN/SETTLED), got ' + d[2]));
ok(decisions.filter(d => d[2] === 'OPEN').every(d => new RegExp('\\*\\*' + d[1] + ' — [^\\n]*\\*\\*OPEN\\*\\*[^\\n]*Recommended').test(grill)),
  'every OPEN decision states a recommended answer');
ok(/Step 4 = \*\*the interactive pool toy\*\*/.test(grill), 'GRILLING.md step 4 matches ROADMAP step 4 (the pool toy)');
ok(!/[0-9a-f]{40}|password|api[_-]?key/i.test(grill), 'GRILLING.md carries no secrets');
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

// --- the shared Dawn Space module: load the exact pinned bytes, or fail loudly ---------------
// The Space is https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js (repo dawn-studio). This pin turns red
// the moment the shared copy changes, so every change there is re-read here before it is called fine.
// DAWN_SPACE_FILE=<path> tests against a local checkout; DAWN_SPACE_URL=<url> against a preview.
const SHARED_URL = 'https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js';
const SHARED_MD5 = '49692b9e6639cc562293aa41bde9fea5';
function loadShared() {
  let src;
  if (process.env.DAWN_SPACE_FILE) src = fs.readFileSync(process.env.DAWN_SPACE_FILE);
  else src = require('child_process').execFileSync(process.execPath, ['-e',
    'fetch(process.argv[1],{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.arrayBuffer()}).then(b=>process.stdout.write(Buffer.from(b))).catch(e=>{console.error(e.message);process.exit(1)})',
    (process.env.DAWN_SPACE_URL || SHARED_URL) + '?v=' + Date.now()]);
  const md5 = require('crypto').createHash('md5').update(src).digest('hex');
  ok(md5 === SHARED_MD5, 'shared Dawn Space md5 ' + md5 + ' == pinned ' + SHARED_MD5);
  const m = { exports: {} };
  new Function('module', 'window', src.toString('utf8'))(m, undefined);
  return m.exports;
}
global.DawnSpace = loadShared();

// --- the Space (roadmap step 2) ---------------------------------------------------------
const SP = require('./space.js');
const spSrc = fs.readFileSync(path.join(__dirname, 'space.js'), 'utf8');
const spCode = spSrc.replace(/\/\*[\s\S]*?\*\//, '');
ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\bDA\.|posthog|navigator\.|document\.cookie|import\s*\(/i.test(spCode),
  'privacy: space.js makes no network call and never touches analytics or cookies');
ok(!/\d\s*%|\$\s*\d|\d\s*(ETH|USDC|USD)\b/.test(spCode), 'no numbers: space.js types no rates or amounts');
const packIds = ls.map(l => l.id);
const titleKey = l => (/<h3><a href="#[^"]+" data-i="([^"]+)"/.exec(l.body) || [])[1];
const pack = i => ls.map(l => ({ id: l.id, title: L[titleKey(l)][i] }));
ls.forEach(l => ok(!spCode.includes("'" + l.id + "'") && !spCode.includes('"' + l.id + '"') && !spCode.includes(L[titleKey(l)][0]) && !spCode.includes(L[titleKey(l)][1]),
  'one source: space.js holds no copy of lesson ' + l.id));
// lessonsFrom reads the page (fake DOM in the shape the browser gives)
const fakeDoc = { querySelectorAll: sel => sel === 'article.lesson[id]' ? ls.map(l => ({ id: l.id, querySelector: () => ({ textContent: ' T-' + l.id + ' ' }) })) : [] };
ok(JSON.stringify(SP.lessonsFrom(fakeDoc)) === JSON.stringify(ls.map(l => ({ id: l.id, title: 'T-' + l.id }))), 'lessonsFrom reads every published lesson, in page order');
// model
const st = SP.empty();
SP.setDone(st, packIds[0], true); SP.setNote(st, packIds[1], 'where does the fee go?');
ok(SP.progress(st, packIds).done === 1 && SP.progress(st, packIds).total === 3, 'progress counts done lessons');
SP.setNote(st, packIds[2], 'x'); SP.setNote(st, packIds[2], ''); ok(!(packIds[2] in st.progress), 'empty entry is tidied away');
SP.setDone(st, 'Bad Id', true); ok(!('Bad Id' in st.progress), 'bad lesson id refused');
ok(SP.setNote(SP.empty(), 'x', 'y'.repeat(5000)).progress.x.note.length === 2000, 'notes are capped');
const rt = SP.parse(SP.serialize(st)); ok(!rt.error && JSON.stringify(rt.state) === JSON.stringify(st), 'export -> import round-trips exactly');
['nope', '[]', '{"v":2,"progress":{}}', '{"v":1}', '{"v":1,"progress":{"Bad Id":{}}}', '{"v":1,"progress":{"a":{"done":"yes"}}}',
 '{"v":1,"progress":{"a":{"note":5}}}', '{"v":1,"progress":{"a":[]}}'
].forEach(bad => ok(!!SP.parse(bad).error && !SP.parse(bad).state, 'malformed import refused whole: ' + bad));
const orph = SP.parse('{"v":1,"progress":{"retired-lesson":{"done":true,"note":"kept"}}}').state;
ok(orph && SP.progress(orph, packIds).orphans === 1 && orph.progress['retired-lesson'].note === 'kept', 'entries for unpublished lessons are kept and counted, not dropped');
// storage: fails soft and says so
const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, m }; };
const lsm = mem(); const store = SP.store(lsm);
ok(store.persistent && store.save(st) && JSON.stringify(SP.store(lsm).load()) === JSON.stringify(st), 'store saves and reloads');
lsm.m[SP.KEY] = '{corrupt'; const cs = SP.store(lsm); ok(JSON.stringify(cs.load()) === JSON.stringify(SP.empty()) && cs.bad, 'corrupt storage loads an empty Space, flagged, never throws');
ok(cs.save(SP.setDone(SP.empty(), packIds[0], true)) === false && lsm.m[SP.KEY] === '{corrupt', 'no silent loss: a tick never overwrites unreadable stored data');
ok(SP.renderHTML('en', SP.empty(), pack(0), { persistent: true, bad: true }).includes('sp-bad'), 'the page says when the stored Space could not be read');
store.clear(); ok(!(SP.KEY in lsm.m), 'forget erases the stored Space');
const dead = SP.store({ getItem() { throw new Error('x'); }, setItem() { throw new Error('blocked'); }, removeItem() {} });
ok(!dead.persistent && dead.save(st) === false && JSON.stringify(dead.load()) === JSON.stringify(SP.empty()), 'blocked storage is detected, not silently assumed');
ok(SP.renderHTML('en', st, pack(0), false).includes('class="sp-warn"') && !SP.renderHTML('en', st, pack(0), true).includes('class="sp-warn"'), 'the page warns when the browser keeps nothing');
// render
['en', 'zh'].forEach((lg, i) => {
  const h = SP.renderHTML(lg, st, pack(i), true);
  ok((h.match(/class="sp-row"/g) || []).length === 3, lg + ': one Space row per published lesson');
  packIds.forEach(id => ok(h.includes('href="#' + id + '"'), lg + ': Space row links to #' + id));
  ok(SP.BRIDGES.every(b => h.includes('href="' + b.url + '"')), lg + ': every bridge renders');
  ok(!/<script|data-cta/i.test(h), lg + ': Space has no script and no analytics hooks');
  ok(/ checked>/.test(h) && h.includes('where does the fee go?'), lg + ': saved state is shown back');
});
ok(SP.renderHTML('en', SP.empty(), pack(0), true).includes('<strong id="sp-done">0</strong>'), 'empty Space renders 0 done');
const xss = SP.setNote(SP.empty(), packIds[0], '</textarea><img src=x onerror=alert(1)>');
ok(!SP.renderHTML('en', xss, pack(0), true).includes('<img'), 'learner notes are escaped');
ok(Object.keys(SP.UI.en).every(k => SP.UI.zh[k]) && Object.keys(SP.UI.zh).every(k => SP.UI.en[k]), 'every Space string has EN and 繁中');
Object.keys(SP.UI.zh).forEach(k => ok(!SIMPLIFIED.test(SP.UI.zh[k]), 'Space string ' + k + ' 繁中 has no Simplified characters'));
SP.BRIDGES.forEach(b => ok(b.en && b.zh && !SIMPLIFIED.test(b.zh) && /^https:\/\/[a-z]+\.dawnstudio\.app\//.test(b.url), 'bridge ' + b.id + ' is a Dawn https URL with EN + 繁中'));
ok(['DawnSci', 'OpenTeacher', 'OpenAcademy'].every(p => SP.BRIDGES.some(b => b.product === p)), 'bridges named: DawnSci for numbers, OpenTeacher / OpenAcademy for teachers');
// page wiring
ok(/<script src="\/space\.js"><\/script>/.test(html) && html.indexOf('/space.js') < html.indexOf('const L='), 'page loads space.js before its own script');
ok(html.includes('<script src="' + SHARED_URL + '"></script>') && html.indexOf(SHARED_URL) < html.indexOf('src="/space.js"'), 'page loads the one shared Dawn Space module (by URL, never a copy) before space.js');
ok(SP.KEY === 'opendefi-space-v1', 'storage key unchanged since step 2: no learner loses their Space');
ok(!/function parse|getItem|setItem|createObjectURL/.test(spSrc), 'space.js is config only: the storage / import / export rules live in the shared module');
ok(/getElementById\('sp'\)/.test(spSrc) && /could not load/.test(spSrc), 'if the shared module fails to load, the Space section says so');
ok(/OpenDeFiSpace\.mount\(sp,l,OpenDeFiSpace\.lessonsFrom\(document\)/.test(html) && /mountSpace\(l\);\}/.test(html), 'page mounts the Space from its own lessons on every language switch');
ok(/<section class="block" id="space">/.test(html) && /<div id="sp"><\/div>/.test(html), 'page has the Space section (#space deep link)');

// --- live --------------------------------------------------------------------------------
async function live() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const get = async u => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u + (u.includes('?') ? '&' : '?') + 'v=' + Date.now(), { cache: 'no-store' }); if (r.ok) return Buffer.from(await r.arrayBuffer()); } catch (e) {} } return null; };
  for (const f of ['index.html', 'space.js', 'GRILLING.md']) {
    const body = await get('https://opendefi.dawnstudio.app/' + (f === 'index.html' ? '' : f));
    const local = md5(fs.readFileSync(path.join(__dirname, f)));
    ok(body && md5(body) === local, 'live ' + f + ' md5 ' + (body ? md5(body) : 'unreachable') + ' == repo ' + local);
  }
  { const b = await get(SHARED_URL); ok(b && md5(b) === SHARED_MD5, 'live shared Dawn Space md5 ' + (b ? md5(b) : 'unreachable') + ' == pinned ' + SHARED_MD5); }
  for (const b of SP.BRIDGES) {
    const body = await get(b.url.split('#')[0]);
    ok(body && (!b.anchor || body.toString('utf8').includes('id="' + b.anchor + '"')), 'live bridge ' + b.id + ' resolves' + (b.anchor ? ' with #' + b.anchor : '') + ': ' + b.url);
  }
}

(process.argv.includes('--live') ? live() : Promise.resolve()).catch(e => ok(false, 'live: ' + e.message)).then(() => {
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
});
