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
// README.md is the Traditional Chinese default, README.en.md the English text beside it (conv-678): every README pin covers both.
const readme = fs.readFileSync(path.join(__dirname, 'README.en.md'), 'utf8');
const readmeZh = fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8');
const inReadmes = (en, zh, ...both) => en.test(readme) && zh.test(readmeZh) && both.every(re => re.test(readme) && re.test(readmeZh));

// --- strings ------------------------------------------------------------------
const m = /const L=(\{.*?\});function setLang/s.exec(html);
ok(!!m, 'page has the L string table');
const L = m ? JSON.parse(m[1]) : {};
const keys = [...html.matchAll(/data-i="([^"]+)"/g)].map(x => x[1]);
keys.forEach(k => ok(Array.isArray(L[k]) && L[k].length === 2 && L[k][0].trim() && L[k][1].trim(),
  'string ' + k + ' exists in EN and 繁中'));
Object.keys(L).forEach(k => ok(keys.includes(k) || new RegExp('\\bL\\.' + k + '\\b').test(html), 'string ' + k + ' is used on the page (no orphans)'));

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
  return [...doc.matchAll(/<article class="lesson" id="([^"]+)" data-label="([^"]*)" data-checked="([^"]*)"[^>]*>(.*?)<\/article>/gs)]
    .map(a => ({ id: a[1], label: a[2], checked: a[3], body: a[4],
      sources: [...a[4].matchAll(/<p class="src">(.*?)<\/p>/gs)].flatMap(s => [...s[1].matchAll(/href="([^"]+)"/g)].map(h => h[1])) }));
}
const ls = lessons(html);
ok(ls.map(l => l.id).join(',') === 'xyk,staking,crash-terra-2022,trap-il,trap-apy,trap-liq,trap-rug,trap-bridge', 'lessons = seed pack (x·y=k, staking, one crash) + the traps (impermanent loss, fake APY, leverage liquidation, rug pulls, bridge hacks): ' + ls.map(l => l.id));
ok((html.match(/<article class="lesson"/g) || []).length === ls.length, 'every <article class="lesson"> on the page is parsed and checked (none slips past the label/source guard)');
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

// --- DawnSci: the one owner of the pool math (roadmap step 4, GRILLING Q1a) -----------------
// The x·y = k numbers come from DawnSci's Grade A function xyk.swap, loaded the way the page loads it:
// https://dawnsci.dawnstudio.app/oracle.js (repo hectorchanht/dawnsci, recomputed there against Uniswap v2).
// The MD5 pin turns red the moment DawnSci's copy changes, so every change there is re-read here first.
// DAWNSCI_FILE=<path> tests against a local checkout; DAWNSCI_URL=<url> against a preview.
const DAWNSCI_URL = 'https://dawnsci.dawnstudio.app/oracle.js';
const DAWNSCI_MD5 = 'f2081de66395d7e0fb5507a0580f7a09'; // re-pinned 2026-12-09 for bridge.drain (hectorchanht/dawnsci@29310c7)
function loadDawnSci() {
  let src;
  if (process.env.DAWNSCI_FILE) src = fs.readFileSync(process.env.DAWNSCI_FILE);
  else src = require('child_process').execFileSync(process.execPath, ['-e',
    'fetch(process.argv[1],{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.arrayBuffer()}).then(b=>process.stdout.write(Buffer.from(b))).catch(e=>{console.error(e.message);process.exit(1)})',
    (process.env.DAWNSCI_URL || DAWNSCI_URL) + '?v=' + Date.now()]);
  const md5 = require('crypto').createHash('md5').update(src).digest('hex');
  loadDawnSci.src = src.toString('utf8');
  ok(md5 === DAWNSCI_MD5, 'DawnSci oracle.js md5 ' + md5 + ' == pinned ' + DAWNSCI_MD5);
  const m = { exports: {} };
  new Function('module', 'window', src.toString('utf8'))(m, undefined);
  return m.exports;
}
const DS = loadDawnSci();
const SWAP = DS.xyk && DS.xyk.swap;
ok(typeof SWAP === 'function' && Array.isArray(DS.XYK_FEES), 'DawnSci exports xyk.swap and its fee list');

// --- numbers: the worked example is DawnSci's answer, not a copy of the math -----------------
const poolTag = (/<div id="pool-toy"[^>]*>/.exec(html) || [''])[0];
const pAttr = k => Number((new RegExp('data-' + k + '="([^"]+)"').exec(poolTag) || [])[1]);
const W1 = SWAP({ x: pAttr('x'), y: pAttr('y'), out: 1, fee: 0 });
const fmt = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
ok(W1.grade === 'A', 'DawnSci answers the worked example (pool ' + pAttr('x') + ' / ' + pAttr('y') + ', take 1)');
['x2'].forEach(key => [0, 1].forEach(i => {
  const t = (L[key] || [])[i] || '';
  ok(W1.grade === 'A' && t.includes(W1.k0.toLocaleString('en-US')) && t.includes(fmt(W1.y1)) && t.includes(fmt(W1.pay)) && t.includes(W1.priceBefore.toLocaleString('en-US')) &&
    t.includes(pAttr('x') + ' ETH') && t.includes(pAttr('y').toLocaleString('en-US') + ' USDC'),
    'x·y=k worked example matches DawnSci xyk.swap (' + ['EN', '繁中'][i] + '): k=' + W1.k0 + ' y1=' + fmt(W1.y1) + ' pay=' + fmt(W1.pay));
}));
ok(!/x0\s*\*\s*y0|k\s*\/\s*x1/.test(fs.readFileSync(__filename, 'utf8').replace(/ok\(!\/x0[^\n]*\n/, '')), 'one owner: test.js keeps no copy of the x·y = k math');
ok(/0\.3%/.test(L.x3[0]) && /0\.3%/.test(L.x3[1]), 'Uniswap v2 fee is stated as 0.3% in both languages');
ok(/32 ETH/.test(L.t1[0]) && /32 ETH/.test(L.t1[1]), 'staking minimum 32 ETH in both languages');
ok(/\$40 billion/.test(L.c2[0]) && /400 億/.test(L.c2[1]) && /\$4\.5 billion/.test(L.c2[0]) && /45 億/.test(L.c2[1]),
  'Terra figures match SEC 2024-73 in both languages');

// --- STATUS stays true ----------------------------------------------------------
ok(!/No features are live|first release in preparation/i.test(L.k7[0] + L.k13[0]), 'STATUS no longer says nothing is live');
ok(/x·y = k/.test(L.k7[0]) && /DawnSci/.test(L.k7[0]) && /x·y = k/.test(L.k7[1]) && /DawnSci/.test(L.k7[1]), 'STATUS pill names what is new and live: the pool toy, numbers by DawnSci');
ok(/seed content pack/i.test(L.k13[0]) && /the Space/.test(L.k13[0]) && /the pool toy/.test(L.k13[0]) && /xyk\.swap/.test(L.k13[0]) && /first trap lesson, impermanent loss/.test(L.k13[0]) && /il\.loss/.test(L.k13[0]) && /il\.loss/.test(L.k13[1]) && /second trap lesson, fake APY/.test(L.k13[0]) && /apy\.fromRate/.test(L.k13[0]) && /apy\.fromRate/.test(L.k13[1]) && /third trap lesson, leverage liquidation/.test(L.k13[0]) && /liq\.price/.test(L.k13[0]) && /第三課陷阱：槓桿清算/.test(L.k13[1]) && /liq\.price/.test(L.k13[1]) && /fourth trap lesson, rug pulls/.test(L.k13[0]) && /rug\.pull/.test(L.k13[0]) && /第四課陷阱：rug pull/.test(L.k13[1]) && /rug\.pull/.test(L.k13[1]) && /fifth trap lesson, bridge hacks/.test(L.k13[0]) && /bridge\.drain/.test(L.k13[0]) && /第五課陷阱：跨鏈橋被盜/.test(L.k13[1]) && /bridge\.drain/.test(L.k13[1]) && /Grilling done/.test(L.k13[0]) && /lessons\.json, every lesson's title/.test(L.k13[0]) && /lessons\.json：以本頁生成/.test(L.k13[1]) && /and teach it back: OpenTeacher reads that file live/.test(L.k13[0]) && /及學完再教：OpenTeacher 直接讀取該檔案/.test(L.k13[1]) && /Not live yet: anything that checks a teach-back/.test(L.k13[0]) && /尚未上線：核對你講得對不對/.test(L.k13[1]) && !/Not live yet:[^.]*(impermanent loss|APY|liquidation|rug|bridge)/.test(L.k13[0]) && !/尚未上線：[^。]*(APY|liquidation|清算|rug|跨鏈橋)/.test(L.k13[1]), 'STATUS names what is live (pack + Space + pool toy + five traps + lessons.json + teach it back), grilling done, and that nothing checks a teach-back yet');
ok(/^Teach it back live — .*OpenTeacher/.test(L.k7[0]) && /^學完再教已上線——.*OpenTeacher/.test(L.k7[1]) && /impermanent loss, fake APY, leverage liquidation, rug pulls, bridge hacks/.test(L.k7[0]) && /impermanent loss、假 APY、槓桿清算、rug pull、跨鏈橋被盜/.test(L.k7[1]) && /pool toy/.test(L.k7[0]) && /pool 玩具/.test(L.k7[1]), 'STATUS pill names teach it back (and keeps the five traps and the pool toy)');
ok(/2\. The Space[^.]*— live/.test(L.k4[0]) && /3\. Grilling — done/.test(L.k4[0]) && /4\. The interactive pool toy — live/.test(L.k4[0]) && /5\. The first trap lesson — live/.test(L.k4[0]) && /6\. The second trap lesson, fake APY — live/.test(L.k4[0]) && /7\. The third trap lesson, leverage liquidation — live/.test(L.k4[0]) && /8\. The fourth trap lesson, rug pulls — live/.test(L.k4[0]) && /9\. The fifth trap lesson, bridge hacks — live/.test(L.k4[0]) && /10\. lessons\.json — live/.test(L.k4[0]) && /11\. Teach it back — live \(December 2026\): OpenTeacher reads lessons\.json/.test(L.k4[0]) && !/— next\b/.test(L.k4[0]) && /5\. 首課陷阱——已上線.*6\. 第二課陷阱：假 APY——已上線.*7\. 第三課陷阱：槓桿清算[^—]*——已上線.*8\. 第四課陷阱：rug pull——已上線.*9\. 第五課陷阱：跨鏈橋被盜[^—]*——已上線.*10\. lessons\.json——已上線.*11\. 學完再教——已上線（2026 年 12 月）：OpenTeacher 直接讀取 lessons\.json/.test(L.k4[1]), 'ROADMAP: steps 1-2 live, step 3 done, steps 4-9 (pool toy, five traps: impermanent loss, fake APY, leverage liquidation, rug pulls, bridge hacks) live, step 10 (lessons.json) live, step 11 (teach it back on OpenTeacher) live');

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
ok(rs && rs[1].trim() === L.k7[0], 'README.en.md status matches the page STATUS pill (EN)');
const rz = /^狀態：(.*)$/m.exec(readmeZh);
ok(rz && rz[1].trim() === L.k7[1], 'README.md status matches the page STATUS pill (繁中)');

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
const SHARED_MD5 = 'b8cab9dd3a1ec3bad361a68d1af46e52'; // re-pinned 2026-12-25 for the optional rowLink (hectorchanht/dawn-studio)
function loadShared() {
  let src;
  if (process.env.DAWN_SPACE_FILE) src = fs.readFileSync(process.env.DAWN_SPACE_FILE);
  else src = require('child_process').execFileSync(process.execPath, ['-e',
    'fetch(process.argv[1],{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.arrayBuffer()}).then(b=>process.stdout.write(Buffer.from(b))).catch(e=>{console.error(e.message);process.exit(1)})',
    (process.env.DAWN_SPACE_URL || SHARED_URL) + '?v=' + Date.now()]);
  const md5 = require('crypto').createHash('md5').update(src).digest('hex');
  loadShared.src = src.toString('utf8');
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
const TEACH_PATH = 'https://openteacher.dawnstudio.app/#path=opendefi'; // the deep link OpenTeacher's parseHash() reads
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
ok(SP.progress(st, packIds).done === 1 && SP.progress(st, packIds).total === packIds.length, 'progress counts done lessons');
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
  ok((h.match(/class="sp-row"/g) || []).length === ls.length, lg + ': one Space row per published lesson');
  packIds.forEach(id => ok(h.includes('href="#' + id + '"'), lg + ': Space row links to #' + id));
  ok(SP.BRIDGES.every(b => h.includes('href="' + b.url + '"')), lg + ': every bridge renders');
  ok(!/<script|data-cta/i.test(h), lg + ': Space has no script and no analytics hooks');
  // Teach it back (roadmap step 11): every row links to its own card on OpenTeacher, by the page's lesson id.
  packIds.forEach(id => ok(h.includes('<a class="sp-link" href="' + TEACH_PATH + '&amp;lesson=' + id + '"'), lg + ': Space row ' + id + ' links to its OpenTeacher card'));
  ok((h.match(/class="sp-link"/g) || []).length === ls.length && h.includes(['>Teach it back on OpenTeacher<', '>到 OpenTeacher 反過來教<'][i]), lg + ': one teach-back link per lesson, in that language');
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
ok(/OpenDeFiSpace\.mount\(sp,l,OpenDeFiSpace\.lessonsFrom\(document\)/.test(html) && /mountSpace\(l\);mountPool\(l\);mountTraps\(l\);mountMore\(l\);\}/.test(html), 'page mounts the Space from its own lessons on every language switch');
ok(/<section class="block" id="space">/.test(html) && /<div id="sp"><\/div>/.test(html), 'page has the Space section (#space deep link)');

// --- the pool toy (roadmap step 4): every number from DawnSci, none computed here ---------------
// Fails if: the toy shows a number DawnSci did not return, hides a refusal or a failed load behind a number,
// keeps its own copy of the pool math, fee or reserves, calls the network, or drifts from the worked example.
const PL = require('./pool.js');
const plSrc = fs.readFileSync(path.join(__dirname, 'pool.js'), 'utf8');
const plCode = plSrc.replace(/\/\*[\s\S]*?\*\//, '');
ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\bDA\.|posthog|localStorage|document\.cookie|import\s*\(/i.test(plCode), 'paper only: pool.js makes no network call, stores nothing, no analytics');
ok(!/0\.003|0\.997|\b997\b|20000|20,000|\* *\(1 *- *fee|y *\* *out|k *\/ *x/.test(plCode), 'one owner: pool.js types no fee, no reserves and no x·y = k formula');
ok(/<section class="block" id="pool">/.test(html) && poolTag && pAttr('x') > 0 && pAttr('y') > 0 && pAttr('out') === 1 && pAttr('max') < pAttr('x') && pAttr('step') > 0, 'page has the #pool section; its inputs (pool, slider) live in one place: ' + poolTag);
ok(html.includes('<script src="' + DAWNSCI_URL + '"></script>') && html.indexOf(DAWNSCI_URL) < html.indexOf('src="/pool.js"') && html.indexOf('src="/pool.js"') < html.indexOf('const L='), 'page loads DawnSci oracle.js (by URL, never a copy), then pool.js, before its own script');
ok(/OpenDeFiPool\.mount\(el,l,window\.DawnSciOracle,document\)/.test(html) && /could not load/.test(html), 'page mounts the toy with DawnSci on every language switch, and says so if pool.js is missing');
const cfg = { x: pAttr('x'), y: pAttr('y'), out: pAttr('out'), max: pAttr('max'), step: pAttr('step') };
// Sentinel: a fake DawnSci whose answers are deliberately not x·y = k. The toy must show exactly them.
const FAKE = { XYK_FEES: [0, 0.5], calls: [], xyk: { swap: a => { FAKE.calls.push(a); return { grade: 'A', x1: 7.77, y1: 31313.13, k0: 424242, k1: 525252, pay: 1111.11, priceBefore: 3333.33, priceAfter: 5555.55, avgPrice: 6666.66, impact: 0.4444 }; } } };
['en', 'zh'].forEach(lg => {
  const h = PL.readoutsHTML(lg, PL.trade(FAKE, cfg, 1, false));
  ['1,111.11', '3,333.33', '5,555.55', '6,666.66', '44.44%', '7.77', '31,313.13', '424,242', '525,252'].forEach(v => ok(h.includes(v), lg + ': toy shows DawnSci\'s ' + v + ' as given'));
  ['2,222.22', '22,222.22', '2,000.00', '200,000', '11.11%', '9.00'].forEach(v => ok(!h.includes(v), lg + ': toy computes nothing itself (true-math ' + v + ' must not appear)'));
});
FAKE.calls.length = 0; PL.trade(FAKE, cfg, 2.5, true);
ok(FAKE.calls.length === 1 && FAKE.calls[0].x === cfg.x && FAKE.calls[0].y === cfg.y && FAKE.calls[0].out === 2.5 && FAKE.calls[0].fee === 0.5, 'fee toggle passes DawnSci its own fee (XYK_FEES), slider passes out unchanged');
FAKE.calls.length = 0; const fpts = PL.curve(FAKE, cfg, false);
ok(fpts.length === 1 + Math.round(cfg.max / cfg.step) && fpts[0].x === cfg.x && fpts[0].y === cfg.y && fpts.slice(1).every(p => p.x === 7.77 && p.y === 31313.13), 'curve points are DawnSci\'s (x1, y1), one per slider step, from the pool start');
// Real DawnSci through the toy: the worked example.
const real = PL.trade(DS, cfg, 1, false);
ok(real.grade === 'A' && PL.readoutsHTML('en', real).includes(fmt(W1.pay)) && PL.readoutsHTML('en', real).includes(fmt(W1.y1)), 'toy at the default slider shows the worked example\'s pay and new USDC pile');
const realFee = PL.trade(DS, cfg, 1, true);
ok(realFee.grade === 'A' && realFee.pay > real.pay && realFee.k1 > realFee.k0, 'fee on: you pay more and k grows (DawnSci)');
const svg = PL.svgHTML('en', cfg, PL.curve(DS, cfg, false), real);
ok(/<svg[^>]*role="img"[^>]*aria-label="[^"]+"/.test(svg) && /<path class="cv" d="M[\d. L]+"/.test(svg) && (svg.match(/<circle/g) || []).length === 2 && !/NaN|undefined/.test(svg), 'curve renders: labelled svg, one path, start + after points, no NaN');
// No silent breakage: refusal and failed load show words, never a number.
['en', 'zh'].forEach(lg => {
  const rf = PL.readoutsHTML(lg, PL.trade(DS, cfg, cfg.x, false));
  ok(rf.includes('class="pool-warn"') && rf.includes(PL.UI[lg].refused) && !/\d/.test(rf.replace(/0\.3%|x·y = k|v2/g, '')), lg + ': DawnSci refusal (take the whole pool) shown with its reason, no number');
  const dn = PL.readoutsHTML(lg, PL.trade(null, cfg, 1, false));
  ok(dn.includes('class="pool-warn"') && dn === '<p class="pool-warn" role="status">' + PL.UI[lg].down + '</p>', lg + ': DawnSci not loaded → the toy says so, shows nothing estimated');
  ok(PL.svgHTML(lg, cfg, null, { down: true }) === '', lg + ': no curve without DawnSci');
});
ok(Object.keys(PL.UI.en).every(k => PL.UI.zh[k]) && Object.keys(PL.UI.zh).every(k => PL.UI.en[k]), 'every pool string has EN and 繁中');
Object.keys(PL.UI.zh).forEach(k => ok(!SIMPLIFIED.test(PL.UI.zh[k]), 'pool string ' + k + ' 繁中 has no Simplified characters'));
// mount: real DOM-shaped fake, slider and fee wired, choice kept across a language switch.
{
  const mk = () => { const nodes = {}; const el = { dataset: { x: String(cfg.x), y: String(cfg.y), out: '1', max: String(cfg.max), step: String(cfg.step) },
    set innerHTML(v) { this._h = v; for (const k in nodes) delete nodes[k];
      if (v.includes('id="pool-out"')) { nodes['#pool-out'] = { value: (/id="pool-out"[^>]*value="([^"]+)"/.exec(v) || [])[1], ev: {}, addEventListener(t, f) { this.ev[t] = f; } };
        nodes['#pool-fee'] = { checked: / checked>/.test(v), ev: {}, addEventListener(t, f) { this.ev[t] = f; } };
        ['#pool-outv', '#pool-read', '#pool-fig'].forEach(id => { nodes[id] = { textContent: '', innerHTML: '' }; }); } },
    get innerHTML() { return this._h; }, querySelector: q => nodes[q] || null }; return { el, nodes }; };
  const { el, nodes } = mk();
  PL.mount(el, 'en', DS, null);
  ok(nodes['#pool-read'].innerHTML.includes(fmt(W1.pay)) && nodes['#pool-outv'].textContent === '1.0 ETH' && nodes['#pool-fig'].innerHTML.includes('<svg'), 'mount: opens on the worked example with readouts and curve');
  nodes['#pool-out'].value = '4'; nodes['#pool-out'].ev.input();
  const r4 = SWAP({ x: cfg.x, y: cfg.y, out: 4, fee: 0 });
  ok(nodes['#pool-read'].innerHTML.includes(fmt(r4.pay)) && nodes['#pool-outv'].textContent === '4.0 ETH', 'mount: dragging the slider re-asks DawnSci: take 4 → pay ' + fmt(r4.pay));
  nodes['#pool-fee'].checked = true; nodes['#pool-fee'].ev.change();
  const r4f = SWAP({ x: cfg.x, y: cfg.y, out: 4, fee: DS.XYK_FEES[DS.XYK_FEES.length - 1] });
  ok(nodes['#pool-read'].innerHTML.includes(fmt(r4f.pay)), 'mount: fee toggle re-asks DawnSci with the 0.3% fee: pay ' + fmt(r4f.pay));
  PL.mount(el, 'zh', DS, null);
  ok(nodes['#pool-read'].innerHTML.includes(PL.UI.zh.pay) && nodes['#pool-read'].innerHTML.includes(fmt(r4f.pay)) && / checked>/.test(el.innerHTML) && /value="4"/.test(el.innerHTML), 'mount: language switch keeps the slider and fee choice');
  const d2 = mk(); PL.mount(d2.el, 'zh', undefined, null);
  ok(d2.el.innerHTML.includes(PL.UI.zh.down) && !d2.el.innerHTML.includes('pool-out'), 'mount: without DawnSci the toy shows the reason, no controls, no numbers');
}

// --- coverage burn 2026-12-07: run the page's own scripts, not just grep them ----------------
const vm = require('vm');
let knownBugs = 0;
function knownBug(cond, name) { if (!cond) { knownBugs++; console.warn('KNOWN BUG ' + name); } }

// (a) The inline page script: language switch, URL state, Space mount, blocked storage.
// Fails if: a language switch leaves strings, aria-pressed or <html lang> stale, ?lang=zh is not honoured
// or written back, other URL params are lost, or blocked storage is passed to the Space as if it worked.
// --- the first trap lesson (roadmap step 5): impermanent loss, every figure from DawnSci il.loss ----------
// Fails if: a figure is typed into the lesson, traps.js keeps its own IL formula, a figure is not what DawnSci
// returned, DawnSci's answer stops reproducing the cited source's printed figures, or a failed load / refusal hides behind a number.
const TR = require('./traps.js');
const trSrc = fs.readFileSync(path.join(__dirname, 'traps.js'), 'utf8');
const trCode = trSrc.replace(/\/\*[\s\S]*?\*\//, '');
const IL = DS.il && DS.il.loss;
ok(typeof IL === 'function', 'DawnSci exports il.loss');
const trap = ls.find(l => l.id === 'trap-il');
ok(!!trap && trap.label === 'primary' && trap.sources.length >= 1 && trap.sources.every(isPrimary), 'trap-il lesson is primary-labelled, every source on a primary host: ' + (trap ? trap.sources : 'missing'));
ok(!!trap && trap.sources.includes('https://developers.uniswap.org/docs/protocols/v2/concepts/understanding-returns'), 'trap-il cites Uniswap\'s own "Understanding Returns" (protocol docs, uniswap.org)');
const trapTag = (/<article class="lesson" id="trap-il"[^>]*>/.exec(html) || [''])[0];
const tcfg = { eth: Number((/data-eth="([^"]+)"/.exec(trapTag) || [])[1]), p0: Number((/data-p0="([^"]+)"/.exec(trapTag) || [])[1]), p1: Number((/data-p1="([^"]+)"/.exec(trapTag) || [])[1]) };
ok(JSON.stringify(TR.config({ getAttribute: k => (new RegExp(k + '="([^"]+)"').exec(trapTag) || [])[1] })) === JSON.stringify(tcfg) && tcfg.eth === 1 && tcfg.p0 === 100 && tcfg.p1 === 120, 'the sourced case\'s inputs live in one place (data-eth / data-p0 / data-p1): ' + JSON.stringify(tcfg));
const trapKeys = trap ? [...trap.body.matchAll(/data-i="([^"]+)"/g)].map(x => x[1]).filter(k => /^i\d$/.test(k)) : [];
ok(trapKeys.join(',') === 'i0,i1,i2,i3,i4,i5', 'trap-il strings: ' + trapKeys);
// None typed: outside the tokens, the lesson strings carry no figure but the 0.3% fee, the ladder's own ×N labels and "1 ETH =".
trapKeys.forEach(k => [0, 1].forEach(i => {
  const bare = L[k][i].replace(/\{[^}]+\}/g, '').replace(/0\.3%/g, '').replace(/×\d+(\.\d+)?/g, '').replace(/1 ETH =/g, '').replace(/x·y = k/g, '');
  ok(!/\d/.test(bare), 'none typed: ' + k + ' (' + ['EN', '繁中'][i] + ') holds no figure outside DawnSci tokens: ' + (bare.match(/.{0,12}\d.{0,12}/) || [''])[0]);
}));
['i2', 'i3'].forEach(k => ok((L[k][0].match(/\{[^}]+\}/g) || []).sort().join() === (L[k][1].match(/\{[^}]+\}/g) || []).sort().join(), k + ': EN and 繁中 carry the same DawnSci tokens'));
[0, 1].forEach(i => [...L.i3[i].matchAll(/×(\d+(?:\.\d+)?) → (?:落後 )?\{l:([\d.]+)\}/g)].forEach(m => ok(m[1] === m[2], 'ladder label ×' + m[1] + ' asks DawnSci about the same move ({l:' + m[2] + '})')));
ok((L.i3[0].match(/\{l:/g) || []).length === 7, 'ladder has seven moves (six up, one halving)');
ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\bDA\.|posthog|localStorage|document\.cookie|import\s*\(/i.test(trCode), 'paper only: traps.js makes no network call, stores nothing, no analytics');
ok(!/Math\.sqrt|\bsqrt\b|\*\*\s*0\.5|1\s*\+\s*r\b|2\s*\*\s*Math/.test(trCode), 'one owner: traps.js types no impermanent-loss formula');
// Sentinel: a fake DawnSci whose answers are deliberately wrong. The lesson must show exactly them.
const TFAKE = { calls: [], il: { loss: a => { TFAKE.calls.push(a.r); return { grade: 'A', loss: -0.4321, lpValue: 3.5, holdValue: 4.25 }; } } };
['en', 'zh'].forEach((lg, i) => {
  const f2 = TR.fill(L.i2[i], TFAKE, tcfg, lg), f3 = TR.fill(L.i3[i], TFAKE, tcfg, lg);
  ok(f2.problem === null && f2.text.includes('850.00') && f2.text.includes('700.00') && f2.text.includes('150.00') && f2.text.includes('43.21%') && !/\{/.test(f2.text), lg + ': case shows DawnSci\'s answer scaled to the deposit, as given (fake: 850.00 / 700.00 / 150.00 / 43.21%)');
  ok(!f2.text.includes('219.09') && !f2.text.includes('220.00') && !f2.text.includes('0.41%'), lg + ': traps.js computes nothing itself (true figures must not appear with a fake DawnSci)');
  ok((f3.text.match(/43\.2%/g) || []).length === 7 && !/\{/.test(f3.text), lg + ': every ladder figure is DawnSci\'s');
});
ok(TFAKE.calls.includes(1.2) && [1.25, 1.5, 2, 3, 4, 5, 0.5].every(r => TFAKE.calls.includes(r)), 'DawnSci is asked about r = p1 / p0 = 1.2 and each ladder move');
// Real DawnSci through the lesson: the figures Uniswap's own docs print (Understanding Returns, checked 2026-12-07).
const realEn = TR.fill(L.i2[0], DS, tcfg, 'en').text, realZh = TR.fill(L.i2[1], DS, tcfg, 'zh').text;
[realEn, realZh].forEach((t, i) => ok(t.includes('219.09 DAI') && t.includes('220.00 DAI') && t.includes('0.91 DAI') && t.includes('200 DAI') && t.includes('×1.2') && t.includes('120 DAI'), ['EN', '繁中'][i] + ': DawnSci reproduces the source case — LP 219.09 DAI vs hold 220 DAI, 0.91 DAI behind: ' + t));
ok(realEn.includes('impermanent loss of 0.41%'), 'case loss 0.41% (DawnSci il.loss(1.2))');
const ladderEn = TR.fill(L.i3[0], DS, tcfg, 'en').text;
// Uniswap docs: "a 1.25x price change results in a 0.6% loss relative to HODL" … 1.50x 2.0%, 2x 5.7%, 3x 13.4%, 4x 20.0%, 5x 25.5%; halving = doubling.
[['1.25', '0.6%'], ['1.5', '2.0%'], ['2', '5.7%'], ['3', '13.4%'], ['4', '20.0%'], ['5', '25.5%'], ['0.5', '5.7%']].forEach(([r, v]) => ok(new RegExp('×' + r.replace('.', '\\.') + ' → (?:' + v.replace('.', '\\.') + ' behind|' + v.replace('.', '\\.') + ')').test(ladderEn), 'ladder ×' + r + ' → ' + v + ' (DawnSci == Uniswap docs): ' + ladderEn));
// No silent breakage: no DawnSci, or a refusal, shows "—" and a reason — never a number.
['en', 'zh'].forEach((lg, i) => {
  const d = TR.fill(L.i2[i], null, tcfg, lg);
  ok(d.problem === 'down' && !/\{|219|220\.00|0\.41/.test(d.text) && d.text.includes('—'), lg + ': DawnSci missing → every figure "—", problem "down"');
  const REF = { il: { loss: () => ({ grade: 'R', reason: 'bad-input', why: { en: 'nope-en', zh: 'nope-zh' } }) } };
  const rf = TR.fill(L.i3[i], REF, tcfg, lg);
  ok(rf.problem && rf.problem.en === 'nope-en' && !/%/.test(rf.text.replace(/0\.3%/g, '')), lg + ': DawnSci refusal → no figure, its reason carried');
});
{ // mount() on a fake article: fills, warns, and clears the warning once DawnSci answers.
  const kids = [], warns = {};
  const mk = k => ({ dataset: { i: k }, textContent: L[k][0] });
  const art = { id: 'trap-il', getAttribute: k => (new RegExp(k + '="([^"]+)"').exec(trapTag) || [])[1], querySelectorAll: () => kids, appendChild: w => { warns[w.id] = w; w.parentNode = { removeChild: x => { delete warns[x.id]; } }; } };
  const doc = { getElementById: id => warns[id] || null, createElement: () => ({ setAttribute() {} }) };
  trapKeys.forEach(k => kids.push(mk(k)));
  ok(TR.mount(art, 'en', null, doc) === 'down' && warns['trap-il-warn'] && /could not load/.test(warns['trap-il-warn'].textContent) && warns['trap-il-warn'].className === 'pool-warn', 'mount without DawnSci: the lesson says its figures could not load');
  kids.length = 0; trapKeys.forEach(k => kids.push(mk(k)));
  ok(TR.mount(art, 'en', DS, doc) === null && !warns['trap-il-warn'] && kids.find(e => e.dataset.i === 'i2').textContent.includes('219.09'), 'mount with DawnSci: figures filled, warning cleared');
  kids.length = 0; trapKeys.forEach(k => kids.push({ dataset: { i: k }, textContent: L[k][1] }));
  TR.mount(art, 'zh', null, doc);
  ok(/本課數字無法載入/.test(warns['trap-il-warn'].textContent), 'mount without DawnSci in 繁中: warning in 繁中');
}
ok(html.indexOf('src="/pool.js"') < html.indexOf('src="/traps.js"') && html.indexOf('src="/traps.js"') < html.indexOf('const L=') && /OpenDeFiTraps\.mount\(el,l,window\.DawnSciOracle,document\)/.test(html) && /The lesson figures could not load/.test(html), 'page loads traps.js after DawnSci, fills the lesson on every language switch, and says so if traps.js is missing');
ok(inReadmes(/impermanent loss/, /無常損失/, /traps\.js/), 'README documents traps.js and the impermanent-loss lesson');

// --- the second trap lesson (roadmap step 6): fake APY, every figure from DawnSci apy.fromRate ----------
// Fails if: a figure is typed into the lesson, traps.js keeps its own compounding formula, a figure is not what
// DawnSci returned, the case's inputs stop matching what the SEC release prints, or a failed load / refusal hides behind a number.
const APYF = DS.apy && DS.apy.fromRate;
ok(typeof APYF === 'function', 'DawnSci exports apy.fromRate');
const tap = ls.find(l => l.id === 'trap-apy');
const SEC_CW6 = 'https://www.sec.gov/newsroom/press-releases/2024-134';
ok(!!tap && tap.label === 'primary' && tap.sources.length >= 1 && tap.sources.every(isPrimary), 'trap-apy lesson is primary-labelled, every source on a primary host (sec.gov, a regulator): ' + (tap ? tap.sources : 'missing'));
ok(!!tap && tap.sources.includes(SEC_CW6), 'trap-apy cites SEC press release 2024-134 (SEC v. CoinW6)');
ok(!!tap && tap.checked === '2026-12-09' && /2026-12-09/.test(L.lp8[0]) && /2026-12-09/.test(L.lp8[1]) && tap.body.includes('data-i="lp8"'), 'trap-apy pill shows the date its source was checked');
const apyTag = (/<article class="lesson" id="trap-apy"[^>]*>/.exec(html) || [''])[0];
const acfgEl = { getAttribute: k => (new RegExp(k + '="([^"]+)"').exec(apyTag) || [])[1] };
const acfg = TR.configApy(acfgEl);
// The SEC release (checked 2026-12-09) prints, for CoinW6: "the schemers claimed that investors could earn up to a three
// percent return per day" from its "staking, mining, and yield farming products". The case reads that over a 365-day year.
const SEC_PRINTS = { quote: 'up to a three percent return per day', rate: 0.03, perYear: 365 };
ok(acfg.rate === SEC_PRINTS.rate && acfg.n === SEC_PRINTS.perYear && acfg.dep > 0, 'the case\'s inputs (data-rate / data-n) are what SEC 2024-134 prints — "' + SEC_PRINTS.quote + '" over a 365-day year: ' + JSON.stringify(acfg));
ok(/staking, mining, and yield farming/.test(L.a2[0]) && /staking、mining 及 yield farming/.test(L.a2[1]), 'trap-apy quotes the SEC\'s own product words (staking, mining, and yield farming)');
ok(/taxes or fees/.test(L.a4[0]) && /稅款或費用/.test(L.a4[1]) && /fictitious/.test(L.a4[0]) && /alleg/i.test(L.a2[0] + L.a4[0] + L.a5[0]) && /指稱/.test(L.a4[1] + L.a5[1]), 'trap-apy says what the SEC alleges (fictitious balances, "taxes or fees" to withdraw) and that these are allegations');
const apyKeys = tap ? [...tap.body.matchAll(/data-i="([^"]+)"/g)].map(x => x[1]).filter(k => /^a\d$/.test(k)) : [];
ok(apyKeys.join(',') === 'a0,a1,a2,a3,a4,a5', 'trap-apy strings: ' + apyKeys);
// None typed: outside the tokens, the fake-APY strings carry no figure at all (the platform's name, CoinW6, aside).
apyKeys.forEach(k => [0, 1].forEach(i => {
  const bare = L[k][i].replace(/\{[^}]+\}/g, '').replace(/CoinW6/g, '');
  ok(!/\d/.test(bare), 'none typed: ' + k + ' (' + ['EN', '繁中'][i] + ') holds no figure outside DawnSci tokens: ' + (bare.match(/.{0,12}\d.{0,12}/) || [''])[0]);
}));
['a2', 'a3'].forEach(k => ok((L[k][0].match(/\{[^}]+\}/g) || []).sort().join() === (L[k][1].match(/\{[^}]+\}/g) || []).sort().join(), k + ': EN and 繁中 carry the same DawnSci tokens'));
[0, 1].forEach(i => [...L.a3[i].matchAll(/\{L:([\d.]+)\}(?: a day)? → \{d:([\d.]+)\}/g)].forEach(m => ok(m[1] === m[2], 'ladder label {L:' + m[1] + '} asks DawnSci about the same rate ({d:' + m[2] + '})')));
ok((L.a3[0].match(/\{d:/g) || []).length === 5 && (L.a3[0].match(/\{L:/g) || []).length === 5, 'fake-APY ladder has five daily rates');
ok(!/Math\.pow|Math\.log|Math\.exp|\*\*|LN2|log1p/.test(trCode), 'one owner: traps.js types no compounding formula (no pow / log / **)');
// Sentinel: a fake DawnSci whose apy.fromRate answers are deliberately wrong. The lesson must show exactly them.
const AFAKE = { calls: [], apy: { fromRate: a => { AFAKE.calls.push(a); return { grade: 'A', apr: 7.77, apy: 12.345, growth: 13.345, doubling: 9.87 }; } } };
['en', 'zh'].forEach((lg, i) => {
  const f2 = TR.fillApy(L.a2[i], AFAKE, acfg, lg), f3 = TR.fillApy(L.a3[i], AFAKE, acfg, lg);
  ok(f2.problem === null && f2.text.includes('777%') && f2.text.includes('1,235%') && f2.text.includes('×13') && f2.text.includes('13,345') && f2.text.includes('9.9') && !/\{/.test(f2.text), lg + ': fake-APY case shows DawnSci\'s answer as given (fake: APR 777%, APY 1,235%, ×13, 13,345 dollars, 9.9 days): ' + f2.text);
  ok(!f2.text.includes('1,095%') && !f2.text.includes('48,483') && !f2.text.includes('23.4'), lg + ': traps.js computes nothing itself (true figures must not appear with a fake DawnSci)');
  ok((f3.text.match(/1,234\.5%/g) || []).length === 5 && !/\{/.test(f3.text), lg + ': every fake-APY ladder figure is DawnSci\'s');
});
ok(AFAKE.calls.some(a => a.rate === 0.03 && a.n === 365) && [0.0001, 0.001, 0.005, 0.01, 0.03].every(r => AFAKE.calls.some(a => a.rate === r && a.n === 365)), 'DawnSci is asked about the case (3% a day, 365 periods) and each ladder rate');
// Real DawnSci through the lesson: the SEC's 3% a day, compounded.
const aEn = TR.fillApy(L.a2[0], DS, acfg, 'en').text, aZh = TR.fillApy(L.a2[1], DS, acfg, 'zh').text;
[aEn, aZh].forEach((t, i) => ok(t.includes('3%') && t.includes('365') && t.includes('1,095%') && t.includes('4,848,172%') && t.includes('×48,483') && t.includes('48,482,725') && t.includes('1,000') && t.includes('23.4'), ['EN', '繁中'][i] + ': DawnSci on the SEC case — 3% a day → APR 1,095%, APY 4,848,172%, 1,000 → 48,482,725 dollars, doubling every 23.4 days: ' + t));
const aLadder = TR.fillApy(L.a3[0], DS, acfg, 'en').text;
[['0.01%', '3.7%'], ['0.1%', '44.0%'], ['0.5%', '517.5%'], ['1%', '3,678.3%'], ['3%', '4,848,172.5%']].forEach(([r, v]) => ok(aLadder.includes(r + (r === '0.01%' ? ' a day' : '') + ' → ' + v), 'fake-APY ladder ' + r + ' a day → ' + v + ' a year (DawnSci apy.fromRate): ' + aLadder));
// No silent breakage: no DawnSci, or a refusal, shows "—" and a reason — never a number.
['en', 'zh'].forEach((lg, i) => {
  const d = TR.fillApy(L.a2[i], null, acfg, lg);
  ok(d.problem === 'down' && !/\{|1,095|48,48|23\.4/.test(d.text) && d.text.includes('—'), lg + ': fake-APY lesson, DawnSci missing → every figure "—", problem "down"');
  const REFA = { apy: { fromRate: () => ({ grade: 'R', reason: 'bad-input', why: { en: 'nope-en', zh: 'nope-zh' } }) } };
  const rf = TR.fillApy(L.a3[i], REFA, acfg, lg);
  ok(rf.problem && rf.problem.en === 'nope-en' && !/→ [\d,.]+%/.test(rf.text), lg + ': fake-APY lesson, DawnSci refusal → no figure, its reason carried');
  const ok2 = TR.fillApy(L.a2[i], DS, acfg, lg);
  ok(ok2.problem === null && !/[{}]/.test(ok2.text) && !/[{}]/.test(TR.fillApy(L.a3[i], DS, acfg, lg).text), lg + ': fake-APY strings — every token filled by DawnSci, none printed raw');
});
ok(TR.fillApy('{hodl}', DS, acfg, 'en').text === '{hodl}', 'fillApy: an unknown token is left visible (the string guard above catches a typo)');
{ // mount() routes #trap-apy to the APY filler and warns on failure.
  const warns = {};
  const kids = apyKeys.map(k => ({ dataset: { i: k }, textContent: L[k][0] }));
  const art = { id: 'trap-apy', getAttribute: acfgEl.getAttribute, querySelectorAll: () => kids, appendChild: w => { warns[w.id] = w; w.parentNode = { removeChild: x => { delete warns[x.id]; } }; } };
  const doc = { getElementById: id => warns[id] || null, createElement: () => ({ setAttribute() {} }) };
  ok(TR.mount(art, 'en', { il: DS.il }, doc) === 'down' && /could not load/.test(warns['trap-apy-warn'].textContent), 'mount #trap-apy with a DawnSci lacking apy.fromRate: says its figures could not load (no IL fallback)');
  kids.forEach((e, j) => { e.textContent = L[apyKeys[j]][0]; });
  ok(TR.mount(art, 'en', DS, doc) === null && !warns['trap-apy-warn'] && kids.find(e => e.dataset.i === 'a2').textContent.includes('1,095%'), 'mount #trap-apy with DawnSci: figures filled, warning cleared');
}
ok(TR.LESSONS.join() === 'trap-il,trap-apy,trap-liq,trap-rug,trap-bridge' && /\['trap-il','trap-apy','trap-liq','trap-rug','trap-bridge'\]\.forEach/.test(html), 'page mounts every trap lesson traps.js knows (trap-il, trap-apy, trap-liq, trap-rug, trap-bridge)');
ok(inReadmes(/fake-APY lesson/, /假 APY 課/, /apy\.fromRate/, /2024-134/), 'README documents the fake-APY lesson and its source');

// --- the third trap lesson (roadmap step 7): leverage liquidation, every figure from DawnSci liq.price ----------
// Fails if: a figure is typed into the lesson, traps.js keeps its own liquidation formula, a figure is not what
// DawnSci returned, the case's lines stop matching what Salt's SEC filing prints, or a failed load / refusal hides behind a number.
const LIQF = DS.liq && DS.liq.price;
ok(typeof LIQF === 'function', 'DawnSci exports liq.price');
const tlq = ls.find(l => l.id === 'trap-liq');
const SALT_F10 = 'https://www.sec.gov/Archives/edgar/data/1686400/000143774921011871/slbc20210505_1012g.htm';
ok(!!tlq && tlq.label === 'primary' && tlq.sources.length >= 1 && tlq.sources.every(isPrimary), 'trap-liq lesson is primary-labelled, every source on a primary host (sec.gov, the lender\'s filing with the regulator): ' + (tlq ? tlq.sources : 'missing'));
ok(!!tlq && tlq.sources.includes(SALT_F10), 'trap-liq cites Salt Blockchain\'s Form 10 on sec.gov (EDGAR)');
ok(!!tlq && tlq.checked === '2026-12-09' && /2026-12-09/.test(L.lp9[0]) && /2026-12-09/.test(L.lp9[1]) && tlq.body.includes('data-i="lp9"'), 'trap-liq pill shows the date its source was checked');
const liqTag = (/<article class="lesson" id="trap-liq"[^>]*>/.exec(html) || [''])[0];
const lcfgEl = { getAttribute: k => (new RegExp(k + '="([^"]+)"').exec(liqTag) || [])[1] };
const lcfg = TR.configLiq(lcfgEl);
// Salt Blockchain Form 10 (filed May 2021, Item 1, "Digital Asset-Backed Loans"; checked 2026-12-09) prints: "Salt Lending
// originates loans with a loan-to-value ratio below 70% … borrowers are alerted of margin call requirements starting at an
// 83.33% loan-to-value ratio", and "Salt Lending has the ability to sell the borrower's collateral assets to repay the loan
// principal if a margin call is not cured". The case starts at the origination ceiling and asks where the margin call comes.
const SALT_PRINTS = { origination: 0.7, marginCall: 0.8333, quote: 'margin call requirements starting at an 83.33% loan-to-value ratio' };
ok(lcfg.ltv0 === SALT_PRINTS.origination && lcfg.thr === SALT_PRINTS.marginCall && lcfg.coll > 0 && lcfg.p0 > 0, 'the case\'s lines (data-ltv0 / data-thr) are what Salt\'s Form 10 prints — loans "below 70%", "' + SALT_PRINTS.quote + '": ' + JSON.stringify(lcfg));
ok(/is typically caused by declining values of the underlying digital assets/.test(L.v4[0]) && /通常由相關數碼資產價值下跌引起/.test(L.v4[1]), 'trap-liq quotes the filing\'s own words on timing (margin calls are typically caused by declining values)');
ok(/illustration/.test(L.v5[0]) && /示例/.test(L.v5[1]) && /Education, never advice/.test(L.v4[0]) && /只是教育，從不構成建議/.test(L.v4[1]), 'trap-liq says the coin price is an illustration (only the LTV lines are sourced) and that it is education, never advice');
const liqKeys = tlq ? [...tlq.body.matchAll(/data-i="([^"]+)"/g)].map(x => x[1]).filter(k => /^v\d$/.test(k)) : [];
ok(liqKeys.join(',') === 'v0,v1,v2,v3,v4,v5', 'trap-liq strings: ' + liqKeys);
// None typed: outside the tokens, the liquidation strings carry no figure at all.
liqKeys.forEach(k => [0, 1].forEach(i => {
  const bare = L[k][i].replace(/\{[^}]+\}/g, '');
  ok(!/\d/.test(bare), 'none typed: ' + k + ' (' + ['EN', '繁中'][i] + ') holds no figure outside DawnSci tokens: ' + (bare.match(/.{0,12}\d.{0,12}/) || [''])[0]);
}));
['v2', 'v3', 'v5'].forEach(k => ok((L[k][0].match(/\{[^}]+\}/g) || []).sort().join() === (L[k][1].match(/\{[^}]+\}/g) || []).sort().join(), k + ': EN and 繁中 carry the same DawnSci tokens'));
[0, 1].forEach(i => [...L.v3[i].matchAll(/\{L:([\d.]+)\}[^{]*\{d:([\d.]+)\}/g)].forEach(m => ok(m[1] === m[2], 'ladder label {L:' + m[1] + '} asks DawnSci about the same starting LTV ({d:' + m[2] + '})')));
ok((L.v3[0].match(/\{d:/g) || []).length === 4 && (L.v3[0].match(/\{L:/g) || []).length === 4, 'liquidation ladder has four starting LTVs');
ok(!/threshold\s*\)|\/\s*\(\s*[a-z.]*coll|1\s*-\s*[a-z.]*\/|health\s*=|liqPrice\s*=/.test(trCode), 'one owner: traps.js types no liquidation formula (no debt / (collateral·threshold), no 1 − p/p0, no health =)');
// Sentinel: a fake DawnSci whose liq.price answers are deliberately wrong. The lesson must show exactly them.
const LFAKE = { calls: [], liq: { price: a => { LFAKE.calls.push(a); return { grade: 'A', liqPrice: 1234.4, drop: 0.4321, health: 3.21, ltv: 0.5, liquidatable: false }; } } };
['en', 'zh'].forEach((lg, i) => {
  const f2 = TR.fillLiq(L.v2[i], LFAKE, lcfg, lg), f3 = TR.fillLiq(L.v3[i], LFAKE, lcfg, lg);
  ok(f2.problem === null && f2.text.includes('1,234') && f2.text.includes('43.2%') && f2.text.includes('3.21') && !/\{/.test(f2.text), lg + ': liquidation case shows DawnSci\'s answer as given (fake: 1,234 dollars, 43.2% fall, health 3.21): ' + f2.text);
  ok(!f2.text.includes('8,400') && !f2.text.includes('16.0%') && !f2.text.includes('1.19'), lg + ': traps.js computes nothing itself (true figures must not appear with a fake DawnSci)');
  ok((f3.text.match(/43\.2%/g) || []).length === 4 && !/\{/.test(f3.text), lg + ': every liquidation ladder figure is DawnSci\'s');
});
ok(LFAKE.calls.every(a => a.collateral === lcfg.coll && a.threshold === SALT_PRINTS.marginCall && a.price === lcfg.p0) && [0.25, 0.5, 0.7, 0.8].every(v => LFAKE.calls.some(a => Math.abs(a.debt - v * lcfg.coll * lcfg.p0) < 1e-9)), 'DawnSci is asked about the case (margin call 83.33%) at each starting LTV');
// Real DawnSci through the lesson: Salt's lines, 70% → 83.33%.
const lEn = TR.fillLiq(L.v2[0], DS, lcfg, 'en').text, lZh = TR.fillLiq(L.v2[1], DS, lcfg, 'zh').text;
[lEn, lZh].forEach((t, i) => ok(t.includes('70%') && t.includes('83.33%') && t.includes('10,000') && t.includes('7,000') && t.includes('8,400') && t.includes('16.0%') && t.includes('1.19'), ['EN', '繁中'][i] + ': DawnSci on Salt\'s lines — borrow 7,000 against 10,000 (70%), margin call at 83.33% when the coin hits 8,400, a 16.0% fall, health 1.19 at the start: ' + t));
const lLadder = TR.fillLiq(L.v3[0], DS, lcfg, 'en').text;
[['25%', '70.0%'], ['50%', '40.0%'], ['70%', '16.0%'], ['80%', '4.0%']].forEach(([v, d]) => ok(new RegExp(v + '(?: LTV)? → (?:it takes a )?' + d.replace('.', '\\.')).test(lLadder), 'liquidation ladder: start at ' + v + ' LTV → a ' + d + ' fall brings the margin call (DawnSci liq.price): ' + lLadder));
// No silent breakage: no DawnSci, or a refusal, shows "—" and a reason — never a number.
['en', 'zh'].forEach((lg, i) => {
  const d = TR.fillLiq(L.v2[i], null, lcfg, lg);
  ok(d.problem === 'down' && !/\{|8,400|16\.0|1\.19/.test(d.text) && d.text.includes('—'), lg + ': liquidation lesson, DawnSci missing → every DawnSci figure "—", problem "down"');
  const REFL = { liq: { price: () => ({ grade: 'R', reason: 'bad-input', why: { en: 'nope-en', zh: 'nope-zh' } }) } };
  const rf = TR.fillLiq(L.v3[i], REFL, lcfg, lg);
  ok(rf.problem && rf.problem.en === 'nope-en' && !/\d+\.\d%/.test(rf.text), lg + ': liquidation lesson, DawnSci refusal → no figure, its reason carried');
  const ok3 = TR.fillLiq(L.v2[i], DS, lcfg, lg);
  ok(ok3.problem === null && [2, 3, 5].every(n => !/[{}]/.test(TR.fillLiq(L['v' + n][i], DS, lcfg, lg).text)), lg + ': liquidation strings — every token filled by DawnSci, none printed raw');
});
ok(TR.fillLiq('{hodl}', DS, lcfg, 'en').text === '{hodl}', 'fillLiq: an unknown token is left visible (the string guard above catches a typo)');
{ // mount() routes #trap-liq to the liquidation filler and warns on failure.
  const warns = {};
  const kids = liqKeys.map(k => ({ dataset: { i: k }, textContent: L[k][0] }));
  const art = { id: 'trap-liq', getAttribute: lcfgEl.getAttribute, querySelectorAll: () => kids, appendChild: w => { warns[w.id] = w; w.parentNode = { removeChild: x => { delete warns[x.id]; } }; } };
  const doc = { getElementById: id => warns[id] || null, createElement: () => ({ setAttribute() {} }) };
  ok(TR.mount(art, 'en', { il: DS.il, apy: DS.apy }, doc) === 'down' && /could not load/.test(warns['trap-liq-warn'].textContent), 'mount #trap-liq with a DawnSci lacking liq.price: says its figures could not load (no other filler)');
  kids.forEach((e, j) => { e.textContent = L[liqKeys[j]][0]; });
  ok(TR.mount(art, 'en', DS, doc) === null && !warns['trap-liq-warn'] && kids.find(e => e.dataset.i === 'v2').textContent.includes('8,400'), 'mount #trap-liq with DawnSci: figures filled, warning cleared');
}
ok(inReadmes(/leverage-liquidation lesson/, /槓桿清算課/, /liq\.price/, /Salt/), 'README documents the leverage-liquidation lesson and its source');

// --- the fourth trap lesson (roadmap step 8): rug pulls, every figure from DawnSci rug.pull ----------
// Fails if: a figure is typed into the lesson, traps.js keeps its own pool / rug formula, a figure is not what
// DawnSci returned, the case's numbers stop matching what the SEC prints, or a failed load / refusal hides behind a number.
const RUGF = DS.rug && DS.rug.pull;
ok(typeof RUGF === 'function', 'DawnSci exports rug.pull');
const trg = ls.find(l => l.id === 'trap-rug');
const ZHU_LR = 'https://www.sec.gov/enforcement-litigation/litigation-releases/lr-26223', ZHU_COMP = 'https://www.sec.gov/files/litigation/complaints/2025/comp26223.pdf';
ok(!!trg && trg.label === 'primary' && trg.sources.length >= 1 && trg.sources.every(isPrimary), 'trap-rug lesson is primary-labelled, every source on a primary host (sec.gov, a regulator — no new host class, GRILLING Q2b untouched): ' + (trg ? trg.sources : 'missing'));
ok(!!trg && trg.sources.includes(ZHU_LR) && trg.sources.includes(ZHU_COMP), 'trap-rug cites SEC Litigation Release 26223 and the complaint (SEC v. Eric Zhu)');
ok(!!trg && trg.checked === '2026-12-09' && /2026-12-09/.test(L.lp10[0]) && /2026-12-09/.test(L.lp10[1]) && trg.body.includes('data-i="lp10"'), 'trap-rug pill shows the date its source was checked');
const rugTag = (/<article class="lesson" id="trap-rug"[^>]*>/.exec(html) || [''])[0];
const rcfgEl = { getAttribute: k => (new RegExp(k + '="([^"]+)"').exec(rugTag) || [])[1] };
const rcfg = TR.configRug(rcfgEl);
// SEC v. Eric Zhu, No. 3:25-cv-00054 (M.D. La., filed 16 Jan 2025; checked 2026-12-09). The complaint prints (¶50) "Zhu deposited
// the remaining 55 billion GME tokens into the GME Liquidity Pool. Zhu also deposited into the Pool 100 BNB … worth the equivalent of
// approximately $28,196"; (¶59) "On September 17, 2021 and September 18, 2021 … Zhu used the unlocked LP tokens to withdraw GME and
// BNB"; (¶60) "Zhu's sales of GME caused an approximate 12% decline in the price of GME, and caused panic and suspicion among GME
// investors"; (¶61) "worth approximately $553,000". Litigation Release 26223 prints the same $553,000 and 12%.
const ZHU_PRINTS = { x: 55e9, y: 100, usd: 28196, gone: 553000, fall: 0.12, when: '2021-09' };
ok(Object.keys(ZHU_PRINTS).every(k => rcfg[k] === ZHU_PRINTS[k]) && rcfg.share > 0 && rcfg.share < 1, 'the case\'s numbers (data-x / -y / -usd / -gone / -fall / -when) are what the SEC prints — 55 billion GME + 100 BNB (~$28,196), ~$553,000 taken, ~12% fall, September 2021: ' + JSON.stringify(rcfg));
ok(/panic and suspicion among GME investors/.test(L.u2[0]) && /恐慌及懷疑/.test(L.u2[1]), 'trap-rug quotes the complaint\'s own words on the effect ("panic and suspicion among GME investors")');
ok(/illustration/.test(L.u6[0]) && /示例/.test(L.u6[1]) && /does not print Zhu's share/.test(L.u6[0]) && /Education, never advice/.test(L.u5[0]) && /只是教育，從不構成建議/.test(L.u5[1]), 'trap-rug says the share is an illustration (the complaint does not print it) and that it is education, never advice');
const rugKeys = trg ? [...trg.body.matchAll(/data-i="([^"]+)"/g)].map(x => x[1]).filter(k => /^u\d$/.test(k)) : [];
ok(rugKeys.join(',') === 'u0,u1,u2,u3,u4,u5,u6', 'trap-rug strings: ' + rugKeys);
// None typed: outside the tokens, the rug-pull strings carry no figure at all (not even the year — {when} carries it).
rugKeys.forEach(k => [0, 1].forEach(i => {
  const bare = L[k][i].replace(/\{[^}]+\}/g, '');
  ok(!/\d/.test(bare), 'none typed: ' + k + ' (' + ['EN', '繁中'][i] + ') holds no figure outside DawnSci tokens: ' + (bare.match(/.{0,12}\d.{0,12}/) || [''])[0]);
}));
['u2', 'u3', 'u4', 'u6'].forEach(k => ok((L[k][0].match(/\{[^}]+\}/g) || []).sort().join() === (L[k][1].match(/\{[^}]+\}/g) || []).sort().join(), k + ': EN and 繁中 carry the same DawnSci tokens'));
[0, 1].forEach(i => [...L.u4[i].matchAll(/\{L:([\d.]+)\}[^{]*\{d:([\d.]+)\}/g)].forEach(m => ok(m[1] === m[2], 'ladder label {L:' + m[1] + '} asks DawnSci about the same share ({d:' + m[2] + '})')));
ok((L.u4[0].match(/\{d:/g) || []).length === 5 && (L.u4[0].match(/\{L:/g) || []).length === 5 && /\{k:0\.9\}/.test(L.u4[0]), 'rug-pull ladder has five shares, and the last says how much coin is left');
const rugCode = trCode.slice(trCode.indexOf('function fillRug'), trCode.indexOf('function configRug'));
ok(rugCode.length > 0 && !/\*\s*\(|\/\s*\(|1\s*-\s*[a-z.]*share|Math\./.test(rugCode.replace(/num\(v \* 100, d\)|cfg\.(share|fall) \* 100|Number\(k\) \* 100/g, '')), 'one owner: fillRug types no pool formula (no getAmountOut, no 1 − share, no Math.*) — only DawnSci figures × 100 for percent');
// Sentinel: a fake DawnSci whose rug.pull answers are deliberately wrong. The lesson must show exactly them.
const RFAKE = { calls: [], rug: { pull: a => { RFAKE.calls.push(a); return { grade: 'A', takeY: 1.5, dumpY: 2.25, gotY: 3.75, y1: 4.5, left: 0.375, drop: 0.4321, priceBefore: 1, priceAfter: 2, x1: 1, takeX: 1 }; } } };
['en', 'zh'].forEach((lg, i) => {
  const f3 = TR.fillRug(L.u3[i], RFAKE, rcfg, lg), f4 = TR.fillRug(L.u4[i], RFAKE, rcfg, lg);
  ok(f3.problem === null && ['1.5', '2.25', '3.75', '4.5', '38%', '43%'].every(v => f3.text.includes(v)) && !/\{/.test(f3.text), lg + ': rug-pull case shows DawnSci\'s answer as given (fake: 1.5 + 2.25 = 3.75 BNB, 4.5 left, 38%, 43% fall): ' + f3.text);
  ok(!/\b19\b|\b81\b|19%|81%/.test(f3.text), lg + ': traps.js computes nothing itself (true figures must not appear with a fake DawnSci)');
  ok((f4.text.match(/43\.2%/g) || []).length === 5 && f4.text.includes('38%') && !/\{/.test(f4.text), lg + ': every rug-pull ladder figure is DawnSci\'s');
});
ok(RFAKE.calls.every(a => a.x === ZHU_PRINTS.x && a.y === ZHU_PRINTS.y && a.fee === 0) && [0.05, 0.1, 0.25, 0.5, 0.9].every(v => RFAKE.calls.some(a => a.share === v)), 'DawnSci is asked about the SEC\'s opening pool (55 billion GME / 100 BNB, fee off) at each share');
// Real DawnSci through the lesson.
const rEn = TR.fillRug(L.u3[0], DS, rcfg, 'en').text, rZh = TR.fillRug(L.u3[1], DS, rcfg, 'zh').text;
[rEn, rZh].forEach((t, i) => ok(t.includes('10%') && /\b10 /.test(t) && /\b9 /.test(t) && /\b19 /.test(t) && t.includes('19%') && /\b81 /.test(t) && t.includes('81%'), ['EN', '繁中'][i] + ': DawnSci on the opening pool — pull 10%: 10 BNB, dump: 9 more, insider takes 19, price −19%, 81 BNB (81%) left: ' + t));
const rLadder = TR.fillRug(L.u4[0], DS, rcfg, 'en').text;
[['5%', '9.8%'], ['10%', '19.0%'], ['25%', '43.8%'], ['50%', '75.0%'], ['90%', '99.0%']].forEach(([v, d]) => ok(new RegExp('(?:^|[ ;:])' + v + ' → (?:the price falls )?' + d.replace('.', '\\.')).test(rLadder), 'rug-pull ladder: pull ' + v + ' → the price falls ' + d + ' (DawnSci rug.pull): ' + rLadder));
ok(rLadder.includes('only 1% of the coin left'), 'rug-pull ladder: pull 90% → 1% of the coin left');
// Source check against DawnSci: the SEC's ~12% sits between the ladder's first two rows (fee off).
ok(RUGF({ x: rcfg.x, y: rcfg.y, share: 0.05, fee: 0 }).drop < ZHU_PRINTS.fall && ZHU_PRINTS.fall < RUGF({ x: rcfg.x, y: rcfg.y, share: 0.1, fee: 0 }).drop && /between the first two rows/.test(L.u4[0]), 'the SEC\'s ~12% fall sits between DawnSci\'s 5% and 10% rows, as the lesson says');
ok(TR.fillRug('{when}', DS, rcfg, 'en').text === 'September 2021' && TR.fillRug('{when}', DS, rcfg, 'zh').text === '2021 年 9 月' && TR.fillRug('{when}', DS, Object.assign({}, rcfg, { when: '2021-13' }), 'en').text === '—', '{when} writes the month per language; a bad date shows "—"');
// No silent breakage: no DawnSci, or a refusal, shows "—" and a reason — never a number.
['en', 'zh'].forEach((lg, i) => {
  const d = TR.fillRug(L.u3[i], null, rcfg, lg);
  ok(d.problem === 'down' && !/\{|\b19\b|\b81\b|\b9\b/.test(d.text) && d.text.includes('—'), lg + ': rug-pull lesson, DawnSci missing → every DawnSci figure "—", problem "down"');
  const REFR = { rug: { pull: () => ({ grade: 'R', reason: 'bad-input', why: { en: 'nope-en', zh: 'nope-zh' } }) } };
  const rf = TR.fillRug(L.u4[i], REFR, rcfg, lg);
  ok(rf.problem && rf.problem.en === 'nope-en' && !/\d+\.\d%/.test(rf.text), lg + ': rug-pull lesson, DawnSci refusal → no figure, its reason carried');
  ok(['u2', 'u3', 'u4', 'u6'].every(k => { const f = TR.fillRug(L[k][i], DS, rcfg, lg); return f.problem === null && !/[{}]/.test(f.text); }), lg + ': rug-pull strings — every token filled by DawnSci, none printed raw');
});
ok(TR.fillRug('{hodl}', DS, rcfg, 'en').text === '{hodl}', 'fillRug: an unknown token is left visible (the string guard above catches a typo)');
{ // mount() routes #trap-rug to the rug-pull filler and warns on failure.
  const warns = {};
  const kids = rugKeys.map(k => ({ dataset: { i: k }, textContent: L[k][0] }));
  const art = { id: 'trap-rug', getAttribute: rcfgEl.getAttribute, querySelectorAll: () => kids, appendChild: w => { warns[w.id] = w; w.parentNode = { removeChild: x => { delete warns[x.id]; } }; } };
  const doc = { getElementById: id => warns[id] || null, createElement: () => ({ setAttribute() {} }) };
  ok(TR.mount(art, 'en', { il: DS.il, apy: DS.apy, liq: DS.liq }, doc) === 'down' && /could not load/.test(warns['trap-rug-warn'].textContent), 'mount #trap-rug with a DawnSci lacking rug.pull: says its figures could not load (no other filler)');
  kids.forEach((e, j) => { e.textContent = L[rugKeys[j]][0]; });
  ok(TR.mount(art, 'en', DS, doc) === null && !warns['trap-rug-warn'] && kids.find(e => e.dataset.i === 'u3').textContent.includes('19 BNB'), 'mount #trap-rug with DawnSci: figures filled, warning cleared');
}
ok(inReadmes(/rug-pull lesson/, /rug pull 課/, /rug\.pull/, /Zhu/), 'README documents the rug-pull lesson and its source');

// --- the fifth trap lesson (roadmap step 9): bridge hacks, every figure from DawnSci bridge.drain ----------
// Fails if: a figure is typed into the lesson, traps.js keeps its own backing formula, a figure is not what
// DawnSci returned, the case's numbers stop matching what ethereum.org and the SEC filing print, or a failed
// load / refusal hides behind a number.
const BRF = DS.bridge && DS.bridge.drain;
ok(typeof BRF === 'function', 'DawnSci exports bridge.drain');
const tbr = ls.find(l => l.id === 'trap-bridge');
const ETH_BRIDGES = 'https://ethereum.org/bridges/', ETH_BRIDGES_DEV = 'https://ethereum.org/developers/docs/bridges/',
  SEC_21SH = 'https://www.sec.gov/Archives/edgar/data/2090011/000121390026102705/ea0304858-10k_21shares.htm';
ok(!!tbr && tbr.label === 'primary' && tbr.sources.length >= 1 && tbr.sources.every(isPrimary), 'trap-bridge lesson is primary-labelled, every source on a primary host (ethereum.org, sec.gov — no new host class, GRILLING Q2b untouched): ' + (tbr ? tbr.sources : 'missing'));
ok(!!tbr && [ETH_BRIDGES, ETH_BRIDGES_DEV, SEC_21SH].every(u => tbr.sources.includes(u)), 'trap-bridge cites ethereum.org (bridges page + developer docs) and the 21Shares 10-K on EDGAR');
ok(!tbr || !tbr.sources.some(u => /fbi\.gov|wormhole|rekt|chainalysis/.test(u)), 'trap-bridge cites no post-mortem or FBI attribution (Q2b classes iii / iv wait for Hector)');
ok(!!tbr && tbr.checked === '2026-12-09' && /2026-12-09/.test(L.lp11[0]) && /2026-12-09/.test(L.lp11[1]) && tbr.body.includes('data-i="lp11"'), 'trap-bridge pill shows the date its sources were checked');
const brTag = (/<article class="lesson" id="trap-bridge"[^>]*>/.exec(html) || [''])[0];
const bcfgEl = { getAttribute: k => (new RegExp(k + '="([^"]+)"').exec(brTag) || [])[1] };
const bcfg = TR.configBridge(bcfgEl);
// ethereum.org/bridges/ (checked 2026-12-09, page last updated 25 Nov 2026) prints: "One recent hack was Solana's Wormhole
// bridge, where 120k wETH ($325 million USD) was stolen during the hack". ethereum.org/developers/docs/bridges/ prints
// "Lock and mint – Lock assets on the source chain and mint assets on the destination chain." The 21Shares Hyperliquid
// Staking ETF 10-K (fiscal year to 30 June 2026, on EDGAR) prints: "in February of 2022, a vulnerability in a smart
// contract for Wormhole, a bridge between the Ethereum and Solana blockchain led to a $320 million theft of Ether".
const WH_PRINTS = { stolen: 120000, usd: 325000000, sec: 320000000, when: '2022-02' };
ok(Object.keys(WH_PRINTS).every(k => bcfg[k] === WH_PRINTS[k]) && bcfg.vault > 0, 'the case\'s numbers (data-stolen / -usd / -sec / -when) are what the sources print — 120k wETH, $325 million (ethereum.org), $320 million, February 2022 (SEC filing): ' + JSON.stringify(bcfg));
ok(/120k wETH \(\$325 million USD\)/.test(tbr ? tbr.body : '') && /\$320 million theft of Ether/.test(tbr ? tbr.body : '') && /Lock and mint/.test(tbr ? tbr.body : ''), 'trap-bridge source links quote the sources\' own words (120k wETH ($325 million USD); $320 million theft of Ether; Lock and mint)');
ok(/lock and mint/.test(L.w1[0]) && /lock and mint/.test(L.w1[1]), 'trap-bridge names the mechanism in ethereum.org\'s words ("lock and mint") in both languages');
ok(/illustration/.test(L.w6[0]) && /示例/.test(L.w6[1]) && /does not print how much ETH the bridge held/.test(L.w6[0]) && /Education, never advice/.test(L.w5[0]) && /只是教育，從不構成建議/.test(L.w5[1]), 'trap-bridge says the vault is an illustration (ethereum.org does not print it) and that it is education, never advice');
const brKeys = tbr ? [...tbr.body.matchAll(/data-i="([^"]+)"/g)].map(x => x[1]).filter(k => /^w\d$/.test(k)) : [];
ok(brKeys.join(',') === 'w0,w1,w2,w3,w4,w5,w6', 'trap-bridge strings: ' + brKeys);
// None typed: outside the tokens, the bridge strings carry no figure at all (not even the year — {when} carries it).
brKeys.forEach(k => [0, 1].forEach(i => {
  const bare = L[k][i].replace(/\{[^}]+\}/g, '');
  ok(!/\d/.test(bare), 'none typed: ' + k + ' (' + ['EN', '繁中'][i] + ') holds no figure outside DawnSci tokens: ' + (bare.match(/.{0,12}\d.{0,12}/) || [''])[0]);
}));
['w2', 'w3', 'w4', 'w6'].forEach(k => ok((L[k][0].match(/\{[^}]+\}/g) || []).sort().join() === (L[k][1].match(/\{[^}]+\}/g) || []).sort().join(), k + ': EN and 繁中 carry the same DawnSci tokens'));
[0, 1].forEach(i => [...L.w4[i].matchAll(/\{V:([\d.]+)\}[^{]*\{r:([\d.]+)\}/g)].forEach(m => ok(m[1] === m[2], 'ladder label {V:' + m[1] + '} asks DawnSci about the same vault ({r:' + m[2] + '})')));
ok((L.w4[0].match(/\{r:/g) || []).length === 5 && (L.w4[0].match(/\{V:/g) || []).length === 5 && /\{V:120000\}/.test(L.w4[0]) && /\{V:12000000\}/.test(L.w4[0]), 'bridge ladder has five vaults, from one theft\'s size to a hundred times it');
const brCode = trCode.slice(trCode.indexOf('function fillBridge'), trCode.indexOf('function configBridge'));
ok(brCode.length > 0 && !/\*\s*\(|\/\s*\(|\b1\s*-|Math\.|cfg\.vault\s*[-+*/]|cfg\.stolen\s*[-+*/]|\.(lockedAfter|wrappedAfter|shortfall|redeem|backing)\s*[-+*/]/.test(brCode.replace(/num\(v \* 100, d\)/g, '')), 'one owner: fillBridge types no backing formula (no vault ± stolen, no 1 − x, no Math.*) — only DawnSci figures, × 100 for percent');
// Sentinel: a fake DawnSci whose bridge.drain answers are deliberately wrong. The lesson must show exactly them.
const BFAKE = { calls: [], bridge: { drain: a => { BFAKE.calls.push(a); return { grade: 'A', lockedAfter: 111, wrappedAfter: 222, backingBefore: 1, backing: 0.4321, redeem: 0.37, haircut: 0.63, shortfall: 333, unpaid: 0.5 }; } } };
['en', 'zh'].forEach((lg, i) => {
  const f3 = TR.fillBridge(L.w3[i], BFAKE, bcfg, lg), f4 = TR.fillBridge(L.w4[i], BFAKE, bcfg, lg);
  ok(f3.problem === null && ['222', '0.37', '43%', '333', '111', '63%'].every(v => f3.text.includes(v)) && !/\{/.test(f3.text), lg + ': bridge case shows DawnSci\'s answer as given (fake: 222 wETH, 0.37 ETH each, 43%, 333 short, 111 paid, 63% lost): ' + f3.text);
  ok(!/480,000|0\.75|75%|25%/.test(f3.text), lg + ': traps.js computes nothing itself (true figures must not appear with a fake DawnSci)');
  ok((f4.text.match(/0\.37/g) || []).length === 5 && !/\{/.test(f4.text), lg + ': every bridge ladder figure is DawnSci\'s');
});
ok(BFAKE.calls.every(a => a.minted === WH_PRINTS.stolen && a.drained === 0 && a.locked === a.wrapped) && [120000, 240000, 360000, 1200000, 12000000].every(v => BFAKE.calls.some(a => a.locked === v)), 'DawnSci is asked about the 120k wETH ethereum.org prints, minted with nothing behind them, for each vault (one ETH per wETH before)');
// Real DawnSci through the lesson.
const bEn = TR.fillBridge(L.w3[0], DS, bcfg, 'en').text, bZh = TR.fillBridge(L.w3[1], DS, bcfg, 'zh').text;
[bEn, bZh].forEach((t, i) => ok(t.includes('360,000') && t.includes('480,000') && t.includes('0.75') && t.includes('75%') && t.includes('120,000') && t.includes('25%'), ['EN', '繁中'][i] + ': DawnSci on a 360,000 ETH vault + 120k unbacked wETH — 480,000 wETH, 0.75 ETH each (75%), 120,000 ETH short, 25% lost pro rata, first 360,000 paid: ' + t));
const bLadder = TR.fillBridge(L.w4[0], DS, bcfg, 'en').text;
[['120,000 ETH', '0.50'], ['240,000', '0.67'], ['360,000', '0.75'], ['1,200,000', '0.91'], ['12,000,000', '0.99']].forEach(([v, r]) => ok(new RegExp('(?:of |; )' + v + ' → ' + r.replace('.', '\\.')).test(bLadder), 'bridge ladder: vault ' + v + ' → ' + r + ' ETH per wETH (DawnSci bridge.drain): ' + bLadder));
ok(BRF({ locked: 12000000, wrapped: 12000000, minted: 120000 }).redeem < 1 && /a hundred times the theft leaves every copy short/.test(L.w4[0]), 'even a vault a hundred times the theft leaves each wETH redeeming less than one ETH (DawnSci), as the lesson says');
ok(TR.fillBridge('{when}', DS, bcfg, 'en').text === 'February 2022' && TR.fillBridge('{when}', DS, bcfg, 'zh').text === '2022 年 2 月', '{when} writes the month per language');
ok(TR.fillBridge('{usd} / {sec}', DS, bcfg, 'en').text === '325 million / 320 million' && TR.fillBridge('{usd} / {sec}', DS, bcfg, 'zh').text === '3.25 億 / 3.2 億', 'the sources\' dollar figures are written in words per language (325 million / 3.25 億), not recomputed');
// No silent breakage: no DawnSci, or a refusal, shows "—" and a reason — never a number.
['en', 'zh'].forEach((lg, i) => {
  const d = TR.fillBridge(L.w3[i], null, bcfg, lg);
  ok(d.problem === 'down' && !/\{|480,000|0\.75|75%/.test(d.text) && d.text.includes('—'), lg + ': bridge lesson, DawnSci missing → every DawnSci figure "—", problem "down"');
  const REFR = { bridge: { drain: () => ({ grade: 'R', reason: 'bad-input', why: { en: 'nope-en', zh: 'nope-zh' } }) } };
  const rf = TR.fillBridge(L.w4[i], REFR, bcfg, lg);
  ok(rf.problem && rf.problem.en === 'nope-en' && !/\d\.\d\d/.test(rf.text), lg + ': bridge lesson, DawnSci refusal → no figure, its reason carried');
  ok(['w2', 'w3', 'w4', 'w6'].every(k => { const f = TR.fillBridge(L[k][i], DS, bcfg, lg); return f.problem === null && !/[{}]/.test(f.text); }), lg + ': bridge strings — every token filled, none printed raw');
});
ok(TR.fillBridge('{hodl}', DS, bcfg, 'en').text === '{hodl}', 'fillBridge: an unknown token is left visible (the string guard above catches a typo)');
{ // mount() routes #trap-bridge to the bridge filler and warns on failure.
  const warns = {};
  const kids = brKeys.map(k => ({ dataset: { i: k }, textContent: L[k][0] }));
  const art = { id: 'trap-bridge', getAttribute: bcfgEl.getAttribute, querySelectorAll: () => kids, appendChild: w => { warns[w.id] = w; w.parentNode = { removeChild: x => { delete warns[x.id]; } }; } };
  const doc = { getElementById: id => warns[id] || null, createElement: () => ({ setAttribute() {} }) };
  ok(TR.mount(art, 'en', { il: DS.il, apy: DS.apy, liq: DS.liq, rug: DS.rug }, doc) === 'down' && /could not load/.test(warns['trap-bridge-warn'].textContent), 'mount #trap-bridge with a DawnSci lacking bridge.drain: says its figures could not load (no other filler)');
  kids.forEach((e, j) => { e.textContent = L[brKeys[j]][0]; });
  ok(TR.mount(art, 'en', DS, doc) === null && !warns['trap-bridge-warn'] && kids.find(e => e.dataset.i === 'w3').textContent.includes('480,000 wETH'), 'mount #trap-bridge with DawnSci: figures filled, warning cleared');
}
ok(inReadmes(/bridge-hack lesson/, /跨鏈橋被盜課/, /bridge\.drain/, /Wormhole/), 'README documents the bridge-hack lesson and its source');

const pageJs = (/<script>(const L=[\s\S]*?)<\/script>/.exec(html) || [])[1] || '';
ok(!!pageJs, 'page inline script found');
function runPage(href, { blockStorage = false, noSpace = false } = {}) {
  const els = keys.map(k => ({ dataset: { i: k }, textContent: '' }));
  const attr = () => { const a = {}; return { a, setAttribute(k, v) { a[k] = String(v); }, onclick: null }; };
  const byId = { 'b-en': attr(), 'b-zh': attr(), sp: { id: 'sp' } };
  const mounts = [], urls = [];
  const loc = { href };
  Object.defineProperty(loc, 'search', { get: () => new URL(loc.href).search });
  const sb = {
    URL, URLSearchParams, location: loc,
    history: { replaceState(s, t, u) { urls.push(String(u)); loc.href = String(u); } },
    document: { documentElement: { lang: '' }, querySelectorAll: s => (s === '[data-i]' ? els : []), getElementById: id => byId[id] || null },
  };
  sb.window = sb;
  Object.defineProperty(sb, 'localStorage', { get() { if (blockStorage) throw new Error('SecurityError'); return { getItem: () => null, setItem() {}, removeItem() {} }; } });
  if (!noSpace) sb.OpenDeFiSpace = { lessonsFrom: d => (d === sb.document ? ['rows'] : null), mount: (...a) => mounts.push(a) };
  vm.runInNewContext(pageJs, sb);
  const text = k => els.find(e => e.dataset.i === k).textContent;
  return { sb, byId, mounts, urls, text, els };
}
{
  const p = runPage('https://opendefi.dawnstudio.app/');
  ok(p.els.every(e => e.textContent === L[e.dataset.i][0]), 'page: default load fills every string in EN');
  ok(p.sb.document.documentElement.lang === 'en' && p.byId['b-en'].a['aria-pressed'] === 'true' && p.byId['b-zh'].a['aria-pressed'] === 'false', 'page: default EN sets <html lang> and aria-pressed');
  ok(p.mounts.length === 1 && p.mounts[0][0] === p.byId.sp && p.mounts[0][1] === 'en' && p.mounts[0][2][0] === 'rows' && p.mounts[0][4] === p.sb.document, 'page: Space mounted once on load, in EN, from the page lessons');
  p.byId['b-zh'].onclick();
  ok(p.els.every(e => e.textContent === L[e.dataset.i][1]), 'page: 繁中 button switches every string');
  ok(p.sb.document.documentElement.lang === 'zh-Hant' && p.byId['b-zh'].a['aria-pressed'] === 'true' && p.byId['b-en'].a['aria-pressed'] === 'false', 'page: 繁中 sets <html lang=zh-Hant> and aria-pressed');
  ok(p.urls.at(-1) === 'https://opendefi.dawnstudio.app/?lang=zh', 'page: 繁中 writes ?lang=zh to the URL: ' + p.urls.at(-1));
  ok(p.mounts.length === 2 && p.mounts[1][1] === 'zh', 'page: Space re-mounted in 繁中 on switch');
  p.byId['b-en'].onclick();
  ok(p.urls.at(-1) === 'https://opendefi.dawnstudio.app/' && p.text('k12') === L.k12[0], 'page: EN removes ?lang from the URL and restores EN');
}
{
  const p = runPage('https://opendefi.dawnstudio.app/?lang=zh&ref=x#space');
  ok(p.text('k12') === L.k12[1] && p.mounts[0][1] === 'zh', 'page: ?lang=zh on load opens in 繁中');
  p.byId['b-en'].onclick();
  ok(p.urls.at(-1) === 'https://opendefi.dawnstudio.app/?ref=x#space', 'page: switching language keeps other params and the #space deep link: ' + p.urls.at(-1));
}
ok(runPage('https://opendefi.dawnstudio.app/?lang=fr').text('k12') === L.k12[0], 'page: unknown ?lang falls back to EN');
{
  const p = runPage('https://opendefi.dawnstudio.app/', { blockStorage: true });
  const st = p.mounts[0] && p.mounts[0][3];
  let threw = false; try { st.getItem('x'); } catch (e) { threw = true; }
  ok(threw && typeof st.removeItem === 'function', 'page: blocked localStorage reaches the Space as storage that throws (so it warns), not a silent stand-in');
}
{
  let threw = null; try { runPage('https://opendefi.dawnstudio.app/?lang=zh', { noSpace: true }); } catch (e) { threw = e; }
  ok(!threw, 'page: strings still switch when the Space module failed to load (no crash)' + (threw ? ': ' + threw.message : ''));
}

// --- lesson previews (design-lint T17, conv-463 / Dawn-App-Playbook §E) ------------------------------
// Each lesson card shows a clamped preview (~8 body lines at 360px) with a "Read the whole lesson" button;
// the full text opens in place, a #lesson deep link opens that lesson, and without JS nothing is clamped.
// Fails if: the clamp applies without JS, a long lesson is not clamped or has no way to its full text, a short
// lesson gets a pointless button, the toggle lies in aria-expanded or its label, a language switch duplicates
// buttons or drops a reader's open lesson, or a #lesson link lands on a clamped card.
ok(/\.lesson\.clamp\{max-height:[^}]*overflow:hidden/.test(html) && !/\.lesson\{[^}]*max-height/.test(html),
  'lesson clamp lives only on .lesson.clamp (added by script), so without JS every lesson shows in full');
ok(/@media print\{\.lesson\.clamp\{max-height:none\}/.test(html), 'printing a page prints every lesson in full');
function runLessons(href, sizes) {
  const els = keys.map(k => ({ dataset: { i: k }, textContent: '' }));
  const attr = () => { const a = {}; return { a, setAttribute(k, v) { a[k] = String(v); }, onclick: null }; };
  const byId = { 'b-en': attr(), 'b-zh': attr() };
  const listeners = {};
  const cls = () => { const c = new Set(); return { add: x => c.add(x), remove: x => c.delete(x), contains: x => c.has(x), toggle: (x, on) => (on ? c.add(x) : c.delete(x)) }; };
  const created = [];
  const arts = Object.entries(sizes).map(([id, h]) => {
    const a = { id, dataset: {}, classList: cls(), nextElementSibling: null, scrollHeight: h, scrolled: 0,
      get clientHeight() { return this.classList.contains('clamp') ? Math.min(h, 336) : h; },
      after(b) { this.nextElementSibling = b; }, querySelectorAll: () => [], insertAdjacentHTML() {}, getBoundingClientRect: () => ({ top: -50 }), scrollIntoView() { this.scrolled++; } };
    a.classList.add('lesson'); byId[id] = a; return a;
  });
  const doc = { documentElement: { lang: '' }, getElementById: id => byId[id] || null,
    querySelectorAll: s => (s === '[data-i]' ? els : s === 'article.lesson[id]' ? arts : []),
    createElement: () => { const b = { classList: cls(), hidden: false, textContent: '', a: {}, setAttribute(k, v) { this.a[k] = String(v); } }; Object.defineProperty(b, 'className', { set(v) { v.split(' ').forEach(x => b.classList.add(x)); } }); created.push(b); return b; } };
  const u = new URL(href);
  const sb = { URL, URLSearchParams, setTimeout, clearTimeout, document: doc,
    location: { href, search: u.search, hash: u.hash }, history: { replaceState() {} },
    addEventListener: (e, f) => { listeners[e] = f; } };
  sb.window = sb;
  Object.defineProperty(sb, 'localStorage', { get: () => ({ getItem: () => null, setItem() {}, removeItem() {} }) });
  vm.runInNewContext(pageJs, sb);
  return { sb, byId, arts, created, listeners, btn: id => byId[id].nextElementSibling };
}
{
  const p = runLessons('https://opendefi.dawnstudio.app/', { xyk: 900, short: 200 });
  const b = p.btn('xyk'), s = p.btn('short');
  ok(p.byId.xyk.classList.contains('clamp') && b && !b.hidden && b.a['aria-expanded'] === 'false' && b.a['aria-controls'] === 'xyk' && b.textContent === L.mo[0],
    'lesson preview: a long lesson loads clamped, with a visible "' + L.mo[0] + '" button (aria-expanded=false) controlling it');
  ok(!p.byId.short.classList.contains('clamp') && s && s.hidden, 'lesson preview: a lesson that already fits is not clamped and its button stays hidden');
  b.onclick();
  ok(!p.byId.xyk.classList.contains('clamp') && b.a['aria-expanded'] === 'true' && b.textContent === L.ml[0], 'lesson preview: the button opens the full lesson in place (aria-expanded=true, "' + L.ml[0] + '")');
  p.byId['b-zh'].onclick();
  ok(p.created.length === 2 && !p.byId.xyk.classList.contains('clamp') && b.textContent === L.ml[1], 'lesson preview: a language switch keeps the open lesson open, relabels in 繁中, adds no second button');
  b.onclick();
  ok(p.byId.xyk.classList.contains('clamp') && b.a['aria-expanded'] === 'false' && b.textContent === L.mo[1] && p.byId.xyk.scrolled === 1, 'lesson preview: closing clamps again and scrolls the lesson back into view when its top is off-screen');
}
{
  const p = runLessons('https://opendefi.dawnstudio.app/#trap-il', { xyk: 900, 'trap-il': 1400 });
  ok(!p.byId['trap-il'].classList.contains('clamp') && p.btn('trap-il').a['aria-expanded'] === 'true' && p.byId.xyk.classList.contains('clamp'), 'lesson preview: a #trap-il deep link loads that lesson open, the others stay previews');
  p.sb.location.hash = '#xyk'; p.listeners.hashchange && p.listeners.hashchange();
  ok(typeof p.listeners.hashchange === 'function' && !p.byId.xyk.classList.contains('clamp'), 'lesson preview: following a lesson link (#xyk heading, a Space row) opens that lesson');
  p.sb.location.hash = '#%E0%A4%A'; let threw = null; try { p.listeners.hashchange(); } catch (e) { threw = e; }
  ok(!threw, 'lesson preview: a malformed #hash does not throw');
}
ok(inReadmes(/Read the whole lesson/, /閱讀全課/, /design-lint T17/), 'README documents the lesson preview clamp (design-lint T17)');

// (b) space.js when the shared module did not load: says so where the Space would be.
// Fails if: the fallback throws, stays silent, or still exposes a half-built OpenDeFiSpace.
{
  const sp = { innerHTML: '' };
  const win = { document: { getElementById: id => (id === 'sp' ? sp : null) } };
  let threw = null; try { vm.runInNewContext(spSrc, { window: win }); } catch (e) { threw = e; }
  ok(!threw && /class="sp-warn"/.test(sp.innerHTML) && /could not load/.test(sp.innerHTML) && /無法載入/.test(sp.innerHTML) && !SIMPLIFIED.test(sp.innerHTML),
    'space.js fallback: no shared module -> EN + 繁中 warning in #sp, no throw');
  ok(!('OpenDeFiSpace' in win), 'space.js fallback: exposes no half-built OpenDeFiSpace');
  let threw2 = null; try { vm.runInNewContext(spSrc, { window: { document: { getElementById: () => null } } }); } catch (e) { threw2 = e; }
  ok(!threw2, 'space.js fallback: no #sp element -> still no throw');
}

// (c) Analytics never carries Space content (the Space privacy line promises "not even to our anonymous page analytics").
// Fails if: a click on a Space control or note sends its text, an unexpected event or property appears,
// or Do Not Track / the opt-out flag stops being honoured.
const daJs = (/<script>\s*(\/\* Dawn Game Analytics[\s\S]*?)<\/script>/.exec(html) || [])[1] || '';
ok(!!daJs, 'analytics script found');
function runDA({ dnt = '', off = false, beacon = 'ok', fetchFails = false, seed = {}, width = 1280, noCrypto = false, blockStorage = false } = {}) {
  const sent = [], winL = {}, docL = {}, timers = [];
  let ids = 0;
  const store = {}; if (off) store['dawn-analytics-off'] = '1';
  store['opendefi-space-v1'] = JSON.stringify({ v: 1, progress: { xyk: { done: true, note: 'MY-SECRET-NOTE' } } });
  Object.assign(store, seed);
  class Blob { constructor(parts) { this.s = parts.join(''); } }
  const sb = {
    URL, Blob, JSON, Date, Math, Object, String, parseInt,
    crypto: noCrypto ? undefined : { randomUUID: () => '00000000-0000-4000-8000-' + String(ids++).padStart(12, '0') },
    setInterval: (f, ms) => { timers.push({ f, ms }); return timers.length; }, clearInterval: i => { if (timers[i - 1]) timers[i - 1].cleared = true; },
    navigator: { doNotTrack: dnt, sendBeacon: beacon === 'none' ? undefined : (u, b) => { if (beacon === 'throw') throw new Error('blocked'); if (beacon === 'refuse') return false; sent.push({ u, via: 'beacon', body: JSON.parse(b.s) }); return true; } },
    fetch: (u, o) => { if (fetchFails) throw new Error('blocked'); sent.push({ u, via: 'fetch', o, body: JSON.parse(o.body) }); return Promise.resolve(); },
    location: { pathname: '/', host: 'opendefi.dawnstudio.app', origin: 'https://opendefi.dawnstudio.app', href: 'https://opendefi.dawnstudio.app/' },
    document: { documentElement: { lang: 'en' }, visibilityState: 'visible', addEventListener: (t, f) => { docL[t] = f; } },
    addEventListener: (t, f) => { winL[t] = f; },
    innerWidth: width,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
  };
  if (blockStorage) Object.defineProperty(sb, 'localStorage', { get() { throw new Error('SecurityError'); } });
  sb.window = sb;
  vm.runInNewContext(daJs, sb);
  const node = (attrs, parent, closestA) => ({ getAttribute: k => attrs[k] || null, parentNode: parent, closest: () => closestA || null });
  const click = target => docL.click && docL.click({ target });
  return { sb, sent, winL, docL, click, node, store, timers };
}
{
  const d = runDA();
  const space = d.node({ id: 'sp' }, d.sb.document);
  {
    d.click(d.node({ value: 'MY-SECRET-NOTE', 'aria-label': 'Your note' }, space));          // typing area of a note
    d.click(d.node({ type: 'checkbox', 'data-id': 'xyk' }, space));                          // ticking a lesson
    d.click(d.node({}, space, { href: 'https://dawnsci.dawnstudio.app/#oracle' }));         // a Space bridge
    d.click(d.node({}, space, { href: '#xyk' }));                                           // a Space row link (same host)
  }
  d.sb.DA.flush(); d.winL.pagehide && d.winL.pagehide();
  const evs = d.sent.flatMap(s => s.body.batch);
  const blob = JSON.stringify(evs);
  ok(d.sent.length > 0 && d.sent.every(s => s.u === 'https://us.i.posthog.com/batch/'), 'analytics: sends only to the PostHog batch endpoint');
  ok(evs.every(e => ['session_start', 'return_visit', 'pageview', 'outbound', 'cta_click', 'session_end'].includes(e.event)), 'analytics: only the declared events: ' + [...new Set(evs.map(e => e.event))]);
  ok(!/MY-SECRET-NOTE|opendefi-space|xyk|"done"|progress/.test(blob), 'analytics: no Space note, tick, lesson id or storage key ever leaves the page');
  const outs = evs.filter(e => e.event === 'outbound');
  ok(outs.length === 1 && outs[0].properties.dest === 'dawnsci.dawnstudio.app' && !('url' in outs[0].properties), 'analytics: a bridge click sends only the destination host, once; same-host Space links send nothing');
  const allowed = ['game', 'product_type', 'game_version', 'lang', 'session_id', 'is_returning', 'platform', '$lib', '$lib_version', 'page', 'dest', 'cta_id', 'days_since_last', 'duration_bucket',
    // v1.2.0 pseudonymous guardrails (no IP stored, no person profile) — pinned below
    '$ip', '$geoip_disable', '$process_person_profile'];
  ok(evs.every(e => Object.keys(e.properties).every(k => allowed.includes(k))), 'analytics: every property is on the allow-list');
  ok(evs.every(e => e.properties.$ip === '0.0.0.0' && e.properties.$geoip_disable === true && e.properties.$process_person_profile === false),
    'analytics: every event pins $ip to 0.0.0.0, GeoIP off, no person profile (module v1.2.0 guardrails)');
  // Fixed in the canonical module v1.2.0 (flush before disable): session_end now goes out at pagehide.
  ok(evs.some(e => e.event === 'session_end'), 'analytics: session_end is sent at pagehide (module v1.2.0)');
}
['1'].forEach(dnt => { const d = runDA({ dnt }); d.click(d.node({}, d.sb.document, { href: 'https://dawnstudio.app/' })); d.sb.DA.flush(); d.winL.pagehide && d.winL.pagehide();
  ok(d.sent.length === 0 && !('dawn-anon-id' in d.store), 'analytics: Do Not Track = nothing sent, no anon id stored'); });
{ const d = runDA({ off: true }); d.click(d.node({}, d.sb.document, { href: 'https://dawnstudio.app/' })); d.sb.DA.flush();
  ok(d.sent.length === 0, 'analytics: opt-out flag = nothing sent'); }
{ const d = runDA(); d.sb.DA.setOptOut(true); const n = d.sent.length; d.click(d.node({}, d.sb.document, { href: 'https://dawnstudio.app/' })); d.sb.DA.flush();
  ok(d.sent.length === n && d.store['dawn-analytics-off'] === '1' && !('dawn-anon-id' in d.store), 'analytics: setOptOut(true) stops sending and forgets the anon id'); }
// The page comment promises "opt-out in footer/settings"; nothing on the page calls DA.setOptOut, so only DNT opts out.
// Reported, not fixed (coverage burn is test-only). Counted as KNOWN BUG so CI stays green until the product fix lands.
knownBug(/DA\.setOptOut\(\s*(true|false|![^)]*|[a-z.]+checked)/.test(html.replace(/\/\*[\s\S]*?\*\//g, '')),
  'analytics: index.html says "opt-out in footer/settings" but the page has no control that calls DA.setOptOut — visitors cannot opt out except via Do Not Track');

// --- coverage burn 2026-12-09: the page wires the pool toy and the trap lesson, and their failure paths ----------
// Fails if: a language switch leaves the trap figures stale or unfilled, a missing traps.js / pool.js stays silent or
// leaves raw {tokens} on screen, the warning is stacked once per switch, a DawnSci refusal is hidden behind a number,
// a trap string carries a token traps.js does not know (it would print raw), or the curve draws a partial line.
function runPageFull(href, { traps = true, pool = true, oracle = DS } = {}) {
  const els = keys.map(k => ({ dataset: { i: k }, textContent: '' }));
  const trapEls = els.filter(e => trapKeys.includes(e.dataset.i));
  const attr = () => { const a = {}; return { a, setAttribute(k, v) { a[k] = String(v); }, onclick: null }; };
  const byId = { 'b-en': attr(), 'b-zh': attr() };
  const poolEl = { innerHTML: '' }, poolMounts = [];
  const trapEl = { id: 'trap-il', inserted: [],
    getAttribute: k => (new RegExp(k + '="([^"]+)"').exec(trapTag) || [])[1],
    querySelectorAll: s => (s === '[data-i]' ? trapEls : []),
    insertAdjacentHTML(pos, h) { this.inserted.push(h); const id = (/id="([^"]+)"/.exec(h) || [])[1]; if (id) byId[id] = { html: h }; },
    appendChild(w) { byId[w.id] = w; w.parentNode = { removeChild: x => { delete byId[x.id]; } }; } };
  byId['pool-toy'] = poolEl; byId['trap-il'] = trapEl;
  const loc = { href };
  Object.defineProperty(loc, 'search', { get: () => new URL(loc.href).search });
  const sb = {
    URL, URLSearchParams, location: loc, history: { replaceState(s, t, u) { loc.href = String(u); } },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { documentElement: { lang: '' }, querySelectorAll: s => (s === '[data-i]' ? els : []), getElementById: id => byId[id] || null,
      createElement: () => ({ setAttribute() {} }) },
  };
  sb.window = sb;
  sb.DawnSciOracle = oracle;
  if (traps) sb.OpenDeFiTraps = TR;
  if (pool) sb.OpenDeFiPool = { mount: (...a) => poolMounts.push(a) };
  vm.runInNewContext(pageJs, sb);
  const text = k => els.find(e => e.dataset.i === k).textContent;
  return { sb, byId, poolEl, poolMounts, trapEl, text };
}
{
  const p = runPageFull('https://opendefi.dawnstudio.app/');
  ok(p.text('i2').includes('219.09 DAI') && !/\{/.test(p.text('i2')) && !p.byId['trap-il-warn'], 'page: trap lesson filled by DawnSci on load (EN), no warning');
  p.byId['b-zh'].onclick();
  ok(p.text('i2').includes('219.09 DAI') && /[一-鿿]/.test(p.text('i2')) && !/\{/.test(p.text('i2')), 'page: 繁中 switch refills the trap lesson from fresh 繁中 strings (no stale EN figures, no raw tokens)');
  p.byId['b-en'].onclick();
  ok(p.text('i2') === TR.fill(L.i2[0], DS, tcfg, 'en').text, 'page: switching back to EN shows exactly what traps.js fills from the EN string');
  ok(p.poolMounts.length === 3 && p.poolMounts.every(a => a[0] === p.poolEl && a[2] === DS && a[3] === p.sb.document) && p.poolMounts.map(a => a[1]).join() === 'en,zh,en',
    'page: pool toy mounted with DawnSci on load and on every language switch: ' + p.poolMounts.map(a => a[1]));
}
{
  const p = runPageFull('https://opendefi.dawnstudio.app/', { traps: false });
  ok(trapKeys.every(k => !/\{/.test(p.text(k))) && p.text('i2').includes('—') && !/219|220\.00/.test(p.text('i2')), 'page: traps.js missing → every token shows "—", no raw {token}, no number');
  p.byId['b-zh'].onclick(); p.byId['b-en'].onclick();
  ok(p.trapEl.inserted.length === 1 && /could not load/.test(p.byId['trap-il-warn'].html) && /無法載入/.test(p.byId['trap-il-warn'].html), 'page: traps.js missing → one EN + 繁中 warning, not one per language switch');
  ok(trapKeys.every(k => !/\{/.test(p.text(k))), 'page: traps.js missing → still no raw {token} after switching language');
}
{
  const p = runPageFull('https://opendefi.dawnstudio.app/', { oracle: null });
  ok(p.text('i2').includes('—') && p.byId['trap-il-warn'] && /could not load/.test(p.byId['trap-il-warn'].textContent), 'page: DawnSci missing → trap lesson shows "—" and says its figures could not load');
  p.byId['b-zh'].onclick();
  ok(/本課數字無法載入/.test(p.byId['trap-il-warn'].textContent), 'page: DawnSci missing → the warning follows the language switch into 繁中');
  ok(p.poolMounts.length === 2 && p.poolMounts.every(a => a[2] === null), 'page: DawnSci missing → pool toy still mounted (it says so itself) with no oracle');
}
{
  const p = runPageFull('https://opendefi.dawnstudio.app/?lang=zh', { pool: false });
  ok(p.poolEl.innerHTML === '<p class="pool-warn" role="status">The pool toy could not load. ／ Pool 玩具無法載入。</p>', 'page: pool.js missing → #pool-toy says so in EN + 繁中, no crash');
}
// traps.js mount: a DawnSci refusal is shown with its reason, in the page's language; it never hides behind a number.
{
  const REF = { il: { loss: () => ({ grade: 'R', why: { en: 'ratio out of range', zh: '比率超出範圍' } }) } };
  const warns = {};
  const kids = trapKeys.map(k => ({ dataset: { i: k }, textContent: L[k][1] }));
  const art = { id: 'trap-il', getAttribute: k => (new RegExp(k + '="([^"]+)"').exec(trapTag) || [])[1], querySelectorAll: () => kids,
    appendChild: w => { warns[w.id] = w; w.parentNode = { removeChild: x => { delete warns[x.id]; } }; } };
  const doc = { getElementById: id => warns[id] || null, createElement: () => ({ setAttribute() {} }) };
  const pr = TR.mount(art, 'zh', REF, doc);
  ok(pr && pr.zh === '比率超出範圍' && warns['trap-il-warn'].textContent === TR.MSG.zh.refused + '比率超出範圍', 'traps mount: DawnSci refusal → 繁中 warning carries DawnSci\'s own reason');
  ok(kids.every(e => !/\{/.test(e.textContent)) && !/\d\.\d+%/.test(kids.map(e => e.textContent).join(' ').replace(/0\.3%/g, '')), 'traps mount: refusal → no raw token and no loss figure on screen');
  const prEn = TR.fill('{loss}', { il: { loss: () => ({ grade: 'R', why: { en: 'only-en' } }) } }, tcfg, 'en');
  ok(prEn.text === '—' && prEn.problem.en === 'only-en', 'traps fill: refusal with an EN-only reason still yields "—" and carries the reason');
}
// Every token in every trap string is one traps.js knows: an unknown {token} would be printed raw to the learner.
trapKeys.forEach(k => [0, 1].forEach(i => {
  const f = TR.fill(L[k][i], DS, tcfg, ['en', 'zh'][i]);
  ok(f.problem === null && !/[{}]/.test(f.text), 'trap string ' + k + ' (' + ['EN', '繁中'][i] + '): every token filled by DawnSci, none printed raw');
}));
ok(TR.fill('{hodl}', DS, tcfg, 'en').text === '{hodl}', 'traps fill: an unknown token is left visible (so the string guard above is what catches a typo)');
// The curve never draws a partial line: one refusal anywhere on the slider range and there is no curve at all.
{
  let n = 0;
  const HALF = { XYK_FEES: [0, 0.003], xyk: { swap: a => (++n > 10 ? { grade: 'R', why: { en: 'x', zh: 'x' } } : { grade: 'A', x1: cfg.x - a.out, y1: cfg.y + a.out }) } };
  ok(PL.curve(HALF, cfg, false) === null && PL.svgHTML('en', cfg, null, { grade: 'A', x1: 9, y1: 1 }) === '', 'pool curve: DawnSci refuses part of the range → no curve drawn, not a partial one');
  const pts = PL.curve(DS, cfg, false);
  ok(Math.abs(pts.at(-1).x - (cfg.x - cfg.max)) < 1e-9, 'pool curve: reaches the slider max exactly (' + cfg.max + ' ETH out), float steps do not drop the last point');
}
// Bridges tell the truth about DawnSci: since roadmap step 5 the impermanent-loss figures come from DawnSci il.loss.
// Reported, not fixed (coverage burn is test-only). Counted as KNOWN BUG so CI stays green until the copy is updated.
const dsBridge = SP.BRIDGES.find(b => b.id === 'dawnsci') || {};
knownBug(!(typeof IL === 'function' && (/impermanent loss (are|is) not in it/i.test(dsBridge.en || '') || /impermanent loss 尚未/.test(dsBridge.zh || ''))),
  'space.js: the DawnSci bridge says "impermanent loss is not in it yet" (EN + 繁中), but DawnSci il.loss exists and computes every #trap-il figure');

// --- lessons.json (roadmap step 10): the lessons in one machine-readable file, generated from the page ----------
// Fails if: the committed file differs from what lessons.js makes from index.html right now, a lesson is missing or
// extra, an entry would not pass the page's own label / source guard, or a trap lesson names no real DawnSci function.
// Expected values come from this file's own page parser (lessons(), above), not from the generator.
const LJ = require('./lessons.js');
const ljPath = path.join(__dirname, 'lessons.json');
const ljRaw = fs.existsSync(ljPath) ? fs.readFileSync(ljPath, 'utf8') : '';
ok(ljRaw === LJ.serialize(LJ.build(html)), 'lessons.json equals what lessons.js makes from the page (stale? run `node lessons.js`)');
let lj = { lessons: [] }; try { lj = JSON.parse(ljRaw); } catch (e) { ok(false, 'lessons.json parses: ' + e.message); }
ok(lj.format === 'opendefi.lessons/v1', 'lessons.json names its format');
ok(lj.lessons.map(l => l.id).join(',') === ls.map(l => l.id).join(','), 'lessons.json: every lesson on the page, in page order, none extra: ' + lj.lessons.map(l => l.id));
const headKey = l => (/<h3>.*?data-i="([^"]+)"/s.exec(l.body) || [])[1];
ls.forEach((l, i) => {
  const e = lj.lessons[i] || { title: {}, sources: [] }, t = L[headKey(l)] || [];
  ok(e.url === 'https://opendefi.dawnstudio.app/#' + l.id, 'lessons.json ' + l.id + ': url is the lesson\'s own #id');
  ok(t[0] && e.title.en === t[0] && e.title.zh === t[1], 'lessons.json ' + l.id + ': title EN / 繁中 is the page heading');
  ok(e.label === l.label && e.checked === l.checked && e.sources.map(s => s.url).join() === l.sources.join(), 'lessons.json ' + l.id + ': label, checked date and sources are the page\'s');
  const p = lessonProblems({ label: e.label, checked: e.checked, sources: e.sources.map(s => s.url) });
  ok(!p.length && e.sources.every(s => s.title && !/[<>]|&\w+;/.test(s.title)), 'lessons.json ' + l.id + ': passes the page\'s label / source guard, source titles are plain text: ' + p.join('; '));
  const fn = e.dawnsci && e.dawnsci.fn.split('.').reduce((o, k) => o && o[k], DS);
  ok(l.id.startsWith('trap-') ? typeof fn === 'function' && e.dawnsci.src === DAWNSCI_URL : e.dawnsci === null, 'lessons.json ' + l.id + ': a trap names a function DawnSci really exports, other lessons name none');
});
ok(['trap-il:il.loss', 'trap-apy:apy.fromRate', 'trap-liq:liq.price', 'trap-rug:rug.pull', 'trap-bridge:bridge.drain'].every(x => lj.lessons.some(l => l.dawnsci && l.id + ':' + l.dawnsci.fn === x)), 'lessons.json: each trap names its own DawnSci function');
// The fields OpenTeacher needs (its src/lib/teachback.js readLessons(), GRILLING Q4a contract point 3). Removing, renaming or
// changing the meaning of one breaks its teach-back path: that is a new `format`, agreed there first. Adding a field is fine.
const consumerNeeds = f => f.format === 'opendefi.lessons/v1' && f.lessons.length > 0 && f.lessons.every(l =>
  /^[a-z0-9]+(-[a-z0-9]+)*$/.test(l.id || '') && String(l.url).startsWith('https://opendefi.dawnstudio.app/') && l.title && l.title.en && l.title.zh && l.label &&
  /^\d{4}-\d{2}-\d{2}$/.test(l.checked) && Array.isArray(l.sources) && l.sources.length > 0 && l.sources.every(s => s.title && /^https:\/\//.test(s.url)));
ok(consumerNeeds(lj), 'lessons.json keeps every field OpenTeacher reads (contract v1)');
['id', 'url', 'title', 'label', 'checked', 'sources'].forEach(k => { const c = JSON.parse(ljRaw); delete c.lessons[0][k]; ok(!consumerNeeds(c), 'contract check bites: a lesson without ' + k + ' is caught'); });
// The drift check bites: a page edit that is not regenerated no longer matches, and a broken page is refused, not half-exported.
ok(LJ.serialize(LJ.build(html.replace('data-label="primary"', 'data-label="secondary"'))) !== ljRaw, 'lessons.json drift: a changed label on the page is caught');
['<article class="lesson"', 'const L={'].forEach(cut => { let threw = false; try { LJ.build(html.split(cut).join('<x ')); } catch (e) { threw = true; } ok(threw, 'lessons.js refuses a page without ' + cut); });
ok(/<link rel="alternate" type="application\/json" href="\/lessons\.json"/.test(html), 'the page head points to lessons.json');
ok([readme, readmeZh].every(r => /opendefi\.lessons\/v1/.test(r) && r.includes(TEACH_PATH + '&lesson=<id>')), 'README names lessons.json, its format, and the OpenTeacher deep link');
// --- coverage burn 2026-12-14: analytics v1.3.0 client error capture + the 404 page ----------------------
// Fails if: an uncaught error or rejection stops becoming exactly one `error` event, a Space note / e-mail / long number /
// URL token in an error message reaches PostHog, a source path keeps its query or fragment, the 5-per-page cap or the
// same-error-once rule breaks, a failed resource load counts as a JS error, Do Not Track still installs the listeners,
// the module assigns window.onerror (clobbering the page's own), or the 404 page loses its noindex / way home / 繁中 line.
{
  const errEvs = d => d.sent.flatMap(s => s.body.batch).filter(e => e.event === 'error');
  // One uncaught error → one event, sent at once (no flush call: the page may be about to die).
  {
    const d = runDA();
    ok(typeof d.winL.error === 'function' && typeof d.winL.unhandledrejection === 'function', 'analytics errors: the page init (no errors:false) installs the error + unhandledrejection listeners');
    ok(d.sb.onerror === undefined && d.sb.onunhandledrejection === undefined, 'analytics errors: listeners are added, window.onerror is never assigned (a page handler keeps working)');
    d.winL.error({ message: 'Uncaught SyntaxError: Unexpected token \'M\', "MY-SECRET-NOTE" is not valid JSON', filename: 'https://opendefi.dawnstudio.app/space.js?v=123#xyk', lineno: 12, colno: 3, error: null });
    const e = errEvs(d);
    ok(e.length === 1, 'analytics errors: one uncaught error → one `error` event, flushed immediately (got ' + e.length + ')');
    const p = (e[0] || {}).properties || {};
    ok(p.error_kind === 'error' && p.line === 12 && p.col === 3 && p.page_path === '/', 'analytics errors: carries error_kind, line, col and page path');
    ok(p.source === '/space.js', 'analytics errors: a same-origin source is its path only — no query, no fragment (got ' + p.source + ')');
    ok(typeof p.message === 'string' && !/MY-SECRET-NOTE|^Uncaught/.test(p.message) && p.message.includes('SyntaxError'), 'analytics errors: a Space note quoted in a JSON.parse message never leaves the page; the "Uncaught" prefix goes (got ' + p.message + ')');
    const allowedErr = ['game', 'product_type', 'game_version', 'lang', 'session_id', 'is_returning', 'platform', '$lib', '$lib_version', '$ip', '$geoip_disable', '$process_person_profile',
      'error_kind', 'message', 'source', 'line', 'col', 'page_path'];
    ok(e.every(x => Object.keys(x.properties).every(k => allowedErr.includes(k))) && !('stack' in p), 'analytics errors: only the declared error properties, no stack');
    ok(p.$ip === '0.0.0.0' && p.$geoip_disable === true && p.$process_person_profile === false, 'analytics errors: error events keep the no-IP / no-profile guardrails');
    d.winL.error({ message: 'Uncaught SyntaxError: Unexpected token \'M\', "MY-SECRET-NOTE" is not valid JSON', filename: 'https://opendefi.dawnstudio.app/space.js?v=999', lineno: 12, colno: 3, error: null });
    ok(errEvs(d).length === 1, 'analytics errors: the same error again (only the query differs) is not sent twice');
  }
  // Scrub: e-mail, long numbers, URL tokens; length cap; cross-origin source keeps origin + path only.
  {
    const d = runDA();
    d.winL.error({ message: 'Error: save failed for bob.lee@example.com order 1234567 at https://api.example.com/v1/x?token=abc123#frag', filename: 'https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js?k=SECRETKEY#h', lineno: 1, colno: 1, error: null });
    const p = (errEvs(d)[0] || {}).properties || {};
    ok(!/bob\.lee|example\.com order|1234567|token=|abc123|frag/.test(p.message || 'x') && /\[email\]/.test(p.message) && /https:\/\/api\.example\.com\/v1\/x/.test(p.message),
      'analytics errors: e-mail, 5+ digit numbers and URL queries are stripped from the message, the URL path kept (got ' + p.message + ')');
    ok(p.source === 'https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js', 'analytics errors: a cross-origin source is origin + path, never its query or fragment (got ' + p.source + ')');
    d.winL.error({ message: 'RangeError: ' + 'x'.repeat(500), filename: '', lineno: 2, colno: 0, error: null });
    ok((errEvs(d)[1] || { properties: { message: 'y'.repeat(999) } }).properties.message.length <= 200, 'analytics errors: the message is capped at 200 characters');
  }
  // Not a JS error: a failed <img>/<script> load dispatches a bare Event with no message.
  {
    const d = runDA();
    d.winL.error({ type: 'error', target: {} });
    d.winL.error({ message: '', filename: 'https://opendefi.dawnstudio.app/og.png' });
    d.winL.error(null);
    ok(errEvs(d).length === 0, 'analytics errors: a bare Event (failed resource load) or an empty message is not a client error');
  }
  // At most 5 per page load.
  {
    const d = runDA();
    for (let i = 0; i < 8; i++) d.winL.error({ message: 'TypeError: boom ' + 'abcdefgh'[i], filename: 'https://opendefi.dawnstudio.app/traps.js', lineno: i + 1, colno: 1, error: null });
    ok(errEvs(d).length === 5, 'analytics errors: 8 distinct errors → at most 5 events per page load (got ' + errEvs(d).length + ')');
  }
  // Unhandled rejections: an Error reason, a non-error reason, a reason that throws when read.
  {
    const d = runDA();
    d.winL.unhandledrejection({ reason: new TypeError('DS.xyk.swap is not a function') });
    d.winL.unhandledrejection({ reason: 42 });
    let threw = false;
    try { d.winL.unhandledrejection({ reason: { name: 'Error', get message() { throw new Error('nope'); } } }); } catch (x) { threw = true; }
    const ms = errEvs(d).map(x => x.properties);
    ok(!threw && ms.every(x => x.error_kind === 'rejection' && x.source === '' && x.line === 0), 'analytics errors: rejections are kind "rejection", no source, and a hostile reason never throws into the page');
    ok(ms.length === 3 && ms[0].message === 'TypeError: DS.xyk.swap is not a function' && ms[1].message === 'non-error rejection' && ms[2].message === 'unreadable rejection',
      'analytics errors: Error reason → "Name: message"; other reasons → "non-error rejection"; unreadable → "unreadable rejection" (got ' + JSON.stringify(ms.map(x => x.message)) + ')');
  }
  // Do Not Track and the opt-out flag: no listener at all, so no error is ever even scrubbed.
  {
    const a = runDA({ dnt: '1' }), b = runDA({ off: true });
    ok(!a.winL.error && !a.winL.unhandledrejection && !b.winL.error && !b.winL.unhandledrejection, 'analytics errors: Do Not Track / opt-out flag → the error listeners are never installed');
    const c = runDA(); c.sb.DA.setOptOut(true); const n = c.sent.length;
    c.winL.error({ message: 'TypeError: late', filename: '', lineno: 1, colno: 1, error: null });
    ok(c.sent.length === n, 'analytics errors: after setOptOut(true) an error sends nothing');
  }
  // Reported, not fixed (coverage burn is test-only; the module is the fleet-shared Dawn Analytics block, owned by dawn-studio).
  // The scrub pairs quotes left to right, so an apostrophe earlier in the message ("Can't") swallows the opening quote of
  // the user's snippet and leaves the snippet itself in the message — against the header's "quoted text ... stripped".
  {
    const d = runDA();
    d.winL.error({ message: "Error: Can't save note 'MY-SECRET-NOTE'", filename: '', lineno: 1, colno: 1, error: null });
    const msg = ((errEvs(d)[0] || {}).properties || {}).message || '';
    knownBug(!/MY-SECRET-NOTE/.test(msg), 'analytics scrub: an apostrophe before a quoted snippet ("Can\'t save note \'X\'") leaks the snippet to PostHog (sent: ' + msg + ')');
  }
}
// The 404 page (Dawn 404 v1 stub): unknown paths answer 404 with a way home, in both languages, and are not indexed.
{
  const p404 = fs.readFileSync(path.join(__dirname, '404.html'), 'utf8');
  ok(/<meta name="robots" content="noindex">/.test(p404), '404: noindex (a dead URL never lands in search results)');
  ok(/<a href="\/">/.test(p404) && /<title>[^<]*OpenDeFi<\/title>/.test(p404), '404: names OpenDeFi and links home (/)');
  ok(/找不到這一頁/.test(p404) && /返回 OpenDeFi/.test(p404) && !SIMPLIFIED.test(p404), '404: says it in 繁中 too, no Simplified characters');
  ok(/<script src="https:\/\/dawnstudio\.app\/lib\/dawn-404\/v1\/dawn-404\.js" data-product="opendefi"/.test(p404), '404: loads the shared Dawn 404 module as product opendefi');
  ok(!/posthog|phc_/i.test(p404), '404: carries no analytics key of its own (the shared module owns that)');
}

// --- coverage burn 2026-12-21: the browser boot, ungraded answers, HTML escaping, analytics delivery, resize ------------
// Fails if: a script stops exposing its window global (every test above loads the modules through module.exports, so a page
// where nothing mounts would still be green), a lesson is left with a raw {token} or a warning after a real boot, a figure
// DawnSci did not grade A reaches the screen, DawnSci's refusal text is written as live HTML, analytics is lost or throws when
// sendBeacon / storage / crypto is missing, a caller can smuggle a $ property, or a resize leaves a lesson cut off.
// One fake article per trap lesson, built from the page's own markup and strings.
function trapArticle(l, i, registry) {
  const tag = (new RegExp('<article[^>]*id="' + l.id + '"[^>]*>').exec(html) || [''])[0];
  const nodes = [...l.body.matchAll(/data-i="([^"]+)"/g)].map(x => ({ dataset: { i: x[1] }, textContent: L[x[1]][i] }));
  return { id: l.id, nodes, getAttribute: k => (new RegExp(' ' + k + '="([^"]*)"').exec(tag) || [])[1] || null,
    querySelectorAll: s => (s === '[data-i]' ? nodes : []), text: () => nodes.map(e => e.textContent).join('\n'),
    appendChild(w) { registry[w.id] = w; w.parentNode = { removeChild: x => { delete registry[x.id]; } }; } };
}
const newEl = () => ({ setAttribute() {}, textContent: '' });
const trapLs = ls.filter(l => TR.LESSONS.includes(l.id));
// (a) Boot: every script in the page's own order, as a browser runs it — `window` only, no `module`.
{
  const SRC = { 'https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js': loadShared.src, [DAWNSCI_URL]: loadDawnSci.src, '/space.js': spSrc, '/pool.js': plSrc,
    '/traps.js': fs.readFileSync(path.join(__dirname, 'traps.js'), 'utf8') };
  const LANG = 'https://dawnstudio.app/lib/dawn-lang/v1/dawn-lang.js'; // carries the language across Dawn apps; tested in dawn-studio
  const all = [...html.matchAll(/<script src="([^"]+)"/g)].map(x => x[1]), OFFLINE = 'https://dawnstudio.app/lib/dawn-offline/v1/dawn-offline.js', order = all.filter(u => u !== LANG && u !== OFFLINE); // saves the site on the device; tested in dawn-studio
  ok(all[0] === LANG, 'boot: the language carrier loads before every other script: ' + all);
  ok(all.at(-1) === OFFLINE && /^self\.DAWN_OFFLINE = /m.test(fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8')), 'boot: the offline script loads last and sw.js lists what it saves');
  ok(order.length === 5 && order.every(u => SRC[u]), 'boot: the page loads exactly the five known scripts: ' + order);
  const byId = { 'b-en': { setAttribute() {} }, 'b-zh': { setAttribute() {} }, sp: { id: 'sp' } };
  const arts = trapLs.map(l => (byId[l.id] = trapArticle(l, 0, byId)));
  const sub = {};
  ['#pool-outv', '#pool-read', '#pool-fig'].forEach(k => { sub[k] = {}; });
  sub['#pool-out'] = { value: String(cfg.out), addEventListener() {} }; sub['#pool-fee'] = { checked: false, addEventListener() {} };
  byId['pool-toy'] = { dataset: { x: String(cfg.x), y: String(cfg.y), out: String(cfg.out), max: String(cfg.max), step: String(cfg.step) }, innerHTML: '',
    querySelector(q) { return this.innerHTML ? sub[q] || null : null; } };
  const sb = { URL, URLSearchParams, setTimeout, clearTimeout, location: { href: 'https://opendefi.dawnstudio.app/', search: '', hash: '' }, history: { replaceState() {} },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { documentElement: {}, getElementById: id => byId[id] || null, createElement: newEl,
      querySelectorAll: s => (s === '[data-i]' ? arts.flatMap(a => a.nodes) : []) } };
  sb.window = sb;
  const spaceMounts = [];
  let threw = null;
  try {
    const ctx = vm.createContext(sb);
    order.forEach(u => vm.runInContext(SRC[u], ctx, { filename: u }));
    if (sb.OpenDeFiSpace) sb.OpenDeFiSpace.mount = (...a) => spaceMounts.push(a);
    vm.runInContext(pageJs, ctx);
  } catch (e) { threw = e; }
  ok(!threw, 'boot: the five scripts and the page script run in page order without throwing' + (threw ? ': ' + threw.message : ''));
  ok(['DawnSpace', 'DawnSciOracle', 'OpenDeFiSpace', 'OpenDeFiPool', 'OpenDeFiTraps'].every(g => sb[g]), 'boot: every global the page reads is on window');
  ok(spaceMounts.length === 1 && spaceMounts[0][0] === byId.sp, 'boot: the Space is mounted into #sp');
  ok(String(sub['#pool-read'].innerHTML).includes(fmt(W1.pay)), 'boot: the pool toy shows the worked example (' + fmt(W1.pay) + ')');
  ok(arts.length === 5, 'boot: five trap lessons on the page');
  const check = when => arts.forEach(a => ok(!/[{}]|—\s*%|NaN|undefined/.test(a.text()) && !byId[a.id + '-warn'], 'boot: ' + a.id + ' filled by the real DawnSci, no raw token, no warning (' + when + ')'));
  check('EN');
  if (byId['b-zh'].onclick) byId['b-zh'].onclick();
  check('繁中');
}
// (b) An answer DawnSci did not grade A is never shown, for all five lessons, even when it carries plausible figures.
{
  const lie = why => new Proxy({ grade: 'B', why }, { get: (t, k) => (k in t ? t[k] : 777.77) });
  const oracle = ans => ({ il: { loss: ans }, apy: { fromRate: ans }, liq: { price: ans }, rug: { pull: ans }, bridge: { drain: ans } });
  trapLs.forEach(l => {
    const run = (ans, i) => { const reg = {}; const a = trapArticle(l, i, reg); const pr = TR.mount(a, ['en', 'zh'][i], oracle(ans), { getElementById: id => reg[id] || null, createElement: newEl }); return { a, pr, warn: (reg[l.id + '-warn'] || {}).textContent }; };
    const why = run(() => lie({ en: 'only-en' }), 1);
    ok(!/777|77,7/.test(why.a.text()) && why.a.text().includes('—') && !/[{}]/.test(why.a.text()), l.id + ': a grade-B answer shows "—", never its figure');
    ok(why.warn === TR.MSG.zh.refused + 'only-en', l.id + ': a refusal with only an EN reason still shows that reason in 繁中 (got ' + why.warn + ')');
    [['no answer', () => null], ['grade B, no reason', () => lie(undefined)]].forEach(([name, ans]) => {
      const r = run(ans, 0);
      ok(r.pr === 'down' && r.warn === TR.MSG.en.down && !/777|77,7/.test(r.a.text()), l.id + ': ' + name + ' → the "could not load" warning, no figure, no "undefined"');
    });
  });
}
// (c) The pool toy writes innerHTML: DawnSci's refusal text must land as text, not markup.
{
  const evil = '<img src=x onerror="alert(1)"> & more';
  const h = PL.readoutsHTML('en', { grade: 'R', why: { en: evil } });
  ok(!/<img/.test(h) && h.includes('&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; more'), 'pool: refusal text from DawnSci is HTML-escaped');
  ok(['en', 'zh'].every(lg => [{ grade: 'R' }, { grade: 'R', why: {} }].every(r => !/undefined|null/.test(PL.readoutsHTML(lg, r)))), 'pool: a refusal with no reason shows no "undefined"');
}
// (d) Analytics delivery and identity.
{
  const evs = d => d.sent.flatMap(s => s.body.batch);
  ['none', 'refuse', 'throw'].forEach(beacon => {
    const d = runDA({ beacon }); d.sb.DA.flush();
    ok(d.sent.length === 1 && d.sent[0].via === 'fetch' && d.sent[0].o.keepalive === true && d.sent[0].o.method === 'POST' && evs(d).some(e => e.event === 'pageview'), 'analytics delivery: sendBeacon ' + beacon + ' → the same batch goes once by keepalive fetch');
  });
  { let threw = null; try { const d = runDA({ beacon: 'throw', fetchFails: true }); d.sb.DA.flush(); d.winL.pagehide(); } catch (e) { threw = e; }
    ok(!threw, 'analytics delivery: beacon and fetch both blocked → the page never sees an exception'); }
  { const d = runDA(); const q = d.sb.DA._state.queue.length;
    for (let i = q; i < 9; i++) d.sb.DA.track('t', {});
    ok(d.sent.length === 0, 'analytics delivery: 9 events wait in the queue');
    d.sb.DA.track('t', {});
    ok(d.sent.length === 1 && evs(d).length === 10 && d.sb.DA._state.queue.length === 0, 'analytics delivery: the 10th event flushes one batch of 10');
    d.sb.DA.track('t', {}); d.timers[0].f();
    ok(d.timers.length === 1 && d.timers[0].ms === 5000 && d.sent.length === 2, 'analytics delivery: the 5 s timer flushes what is queued');
    d.timers[0].f(); ok(d.sent.length === 2, 'analytics delivery: an empty queue sends nothing');
    d.sb.DA.track('t', {}); d.docL.visibilitychange(); ok(d.sent.length === 2, 'analytics delivery: visibilitychange while visible sends nothing');
    d.sb.document.visibilityState = 'hidden'; d.docL.visibilitychange(); ok(d.sent.length === 3, 'analytics delivery: hiding the tab flushes'); }
  { let d = null, threw = null; try { d = runDA({ blockStorage: true }); d.sb.DA.flush(); d.sb.DA.resetId(); d.sb.DA.setOptOut(true); } catch (e) { threw = e; }
    ok(!threw && evs(d).length > 0 && evs(d).every(e => e.distinct_id && !e.properties.is_returning), 'analytics: blocked localStorage → works for this page, a new visitor each time, never throws'); }
  { const d = runDA({ noCrypto: true }); d.sb.DA.flush();
    ok(evs(d).every(e => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(e.distinct_id)), 'analytics: no crypto.randomUUID → the fallback ID is a valid v4 UUID'); }
  { const d = runDA(); d.sb.DA.track('t', { $ip: '1.2.3.4', $set: { email: 'x' }, $process_person_profile: true, fine: 1 }); d.sb.DA.flush();
    const p = evs(d).find(e => e.event === 't').properties;
    ok(p.$ip === '0.0.0.0' && !('$set' in p) && p.$process_person_profile === false && p.fine === 1, 'analytics guardrail: caller $-properties are dropped, plain ones kept'); }
  { const d = runDA({ seed: { 'dawn-anon-id': 'old-id', 'dawn-last-visit': String(Date.now() - 3.5 * 86400000) } });
    d.sb.DA.flush();
    const rv = evs(d).find(e => e.event === 'return_visit');
    ok(rv && rv.properties.days_since_last === 3 && rv.properties.is_returning === true && evs(d).every(e => e.distinct_id === 'old-id'), 'analytics: a return after 3.5 days keeps the ID and reports 3 whole days');
    d.sb.DA.track('before', {}); const id = d.sb.DA.resetId(); d.sb.DA.track('after', {}); d.sb.DA.flush();
    const by = n => evs(d).find(e => e.event === n);
    ok(id && id !== 'old-id' && d.store['dawn-anon-id'] === id && by('before').distinct_id === 'old-id' && by('after').distinct_id === id, 'analytics resetId: queued events leave under the old ID, later ones under the new stored ID');
    ok(by('after').properties.is_returning === false && by('after').properties.session_id !== by('before').properties.session_id, 'analytics resetId: a new person — not returning, new session'); }
  { const d = runDA({ dnt: '1', seed: { 'dawn-anon-id': 'old-id' } });
    ok(d.sb.DA.resetId() === '' && !('dawn-anon-id' in d.store) && d.sent.length === 0, 'analytics resetId under Do Not Track: forgets the ID, makes none, sends nothing'); }
  { const d = runDA(); d.sb.DA.setOptOut(true);
    ok(evs(d).at(-1).event === 'analytics_optout' && d.timers[0].cleared, 'analytics opt-out: analytics_optout is the last event, the timer stops');
    d.winL.pagehide(); ok(!evs(d).some(e => e.event === 'session_end'), 'analytics opt-out: no session_end afterwards');
    d.sb.DA.setOptOut(false); ok(!('dawn-analytics-off' in d.store), 'analytics opt-in again: the opt-out flag is cleared for the next visit'); }
  [[0, 'mobile'], [640, 'mobile'], [641, 'tablet'], [1024, 'tablet'], [1025, 'desktop']].forEach(([width, want]) => { const d = runDA({ width }); d.sb.DA.flush();
    ok(evs(d)[0].properties.platform === want, 'analytics: width ' + width + ' → ' + want); });
  [[30, '<60'], [90, '60-300'], [600, '300-900'], [2000, '>900']].forEach(([sec, want]) => { const d = runDA(); d.sb.DA._state.startedAt = Date.now() - sec * 1000; d.winL.pagehide();
    const e = evs(d).find(x => x.event === 'session_end'); ok(e && e.properties.duration_bucket === want, 'analytics: a ' + sec + ' s session → duration bucket ' + want); });
  { const d = runDA(); const doc = d.sb.document;
    d.click(d.node({}, d.node({ 'data-cta': 'inner' }, d.node({ 'data-cta': 'outer' }, doc))));
    d.click(d.node({}, doc, { href: 'mailto:a@b.co' })); d.click(d.node({}, doc, { href: 'http://[bad' })); d.sb.DA.flush();
    const c = evs(d).filter(e => e.event === 'cta_click');
    ok(c.length === 1 && c[0].properties.cta_id === 'inner' && !evs(d).some(e => e.event === 'outbound'), 'analytics clicks: the nearest data-cta counts once; mailto and malformed links send no outbound and never throw'); }
  // Opt-out set in another tab of this site while this tab is open: the next track() sees it. The timer and pagehide do not.
  { const d = runDA(); d.store['dawn-analytics-off'] = '1'; d.sb.DA.track('t', {}); d.sb.DA.flush(); d.winL.pagehide();
    ok(d.sent.length === 0, 'analytics: opt-out from another tab → the next track() stops collection and drops the queue'); }
  { const d = runDA(); d.store['dawn-analytics-off'] = '1'; d.winL.pagehide();
    knownBug(d.sent.length === 0, 'analytics: opt-out set in another tab is ignored by flush() and pagehide — this tab still sends: ' + evs(d).map(e => e.event)); }
}
// (e) Resize: once, after the last resize event, each lesson is measured again.
{
  const p = runLessons('https://opendefi.dawnstudio.app/', { xyk: 900, short: 200 });
  const pending = new Map(); let id = 0;
  p.sb.setTimeout = f => { pending.set(++id, f); return id; }; p.sb.clearTimeout = i => pending.delete(i);
  ok(typeof p.listeners.resize === 'function', 'resize: the page listens for it');
  p.byId.xyk.scrollHeight = 300; p.byId.short.scrollHeight = 900;
  p.listeners.resize(); p.listeners.resize(); p.listeners.resize();
  ok(pending.size === 1 && p.byId.xyk.classList.contains('clamp'), 'resize: a burst of resizes leaves one pending re-measure');
  pending.forEach(f => f());
  ok(!p.byId.xyk.classList.contains('clamp') && p.btn('xyk').hidden, 'resize: a lesson that now fits is unclamped, its button hidden');
  ok(p.byId.short.classList.contains('clamp') && !p.btn('short').hidden, 'resize: a lesson that no longer fits gets its preview and a visible button (never cut off with no way to open)');
}

// --- coverage burn 2026-12-29: the publish gate, the lessons.json generator's command line, the shared chrome runner ------
// Fails if: the gate serves a repo-only file, blocks a file the page needs, or answers anything but a plain 404; `node lessons.js`
// writes or passes a wrong lessons.json, or accepts a broken lesson; or scripts/dawn-chrome.mjs passes without a check having run.
const os = require('os');
const { spawnSync } = require('child_process');
const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'opendefi-test-'));

// (a) functions/_middleware.js runs on Cloudflare for every path not in _routes.json `exclude`. Same source, imports handed in.
const ROUTES = JSON.parse(fs.readFileSync(path.join(__dirname, '_routes.json'), 'utf8'));
const PUBLISH = JSON.parse(fs.readFileSync(path.join(__dirname, 'dawn-publish.json'), 'utf8'));
function loadGate(routes = ROUTES, config = PUBLISH) {
  const src = fs.readFileSync(path.join(__dirname, 'functions', '_middleware.js'), 'utf8')
    .replace(/^import (\w+) from '\.\.\/([\w.-]+)';$/gm, (_, name, file) => 'const ' + name + ' = files[' + JSON.stringify(file) + '];')
    .replace(/^export (?=const|function|async)/gm, '');
  return new Function('files', src + '\nreturn { isPublic, publish, onRequest };')({ '_routes.json': routes, 'dawn-publish.json': config });
}
async function ask(gate, p, method = 'GET') {
  const calls = { next: 0, assets: [] };
  const res = await gate.onRequest({
    request: new Request('https://opendefi.dawnstudio.app' + p, { method }),
    env: { ASSETS: { fetch: async u => { calls.assets.push(String(u)); return new Response('NOT-FOUND-PAGE', { status: 200, headers: { 'x-from': 'assets' } }); } } },
    next: async () => { calls.next++; return new Response('SERVED'); },
  });
  return { res, calls, body: await res.text() };
}
async function publishGate() {
  const gate = loadGate();
  // Every file in the repo is either on the allowlist or answers 404: nothing in between, no list of names to keep up here.
  const walk = d => fs.readdirSync(path.join(__dirname, d), { withFileTypes: true }).flatMap(e =>
    ['.git', '.claude', '.codegraph', 'node_modules'].includes(e.name) ? [] : e.isDirectory() ? walk(d + e.name + '/') : ['/' + d + e.name]);
  const listed = f => ROUTES.exclude.includes(f) || (f === '/index.html' && ROUTES.exclude.includes('/')) || ROUTES.exclude.includes(f.replace(/\.html$/, ''));
  const files = walk('');
  const secret = files.filter(f => !listed(f));
  ok(['/README.md', '/GRILLING.md', '/test.js', '/_routes.json', '/dawn-publish.json', '/functions/_middleware.js', '/scripts/dawn-chrome.mjs', '/.github/workflows/test.yml', '/.smoke/check-site.py'].every(f => secret.includes(f)), 'publish gate: notes, tests, workflows and tooling are not on the allowlist');
  for (const f of secret) {
    const { res, calls, body } = await ask(gate, f);
    ok(res.status === 404 && calls.next === 0 && body === 'NOT-FOUND-PAGE', 'publish gate: repo-only ' + f + ' answers 404 and its content is never reached');
  }
  for (const f of files.filter(listed)) ok((await ask(gate, f)).calls.next === 1, 'publish gate: site file ' + f + ' is served');
  for (const p of ROUTES.exclude.filter(p => p !== '/' && p !== '/404')) ok(files.includes(p), 'publish gate: allowlisted ' + p + ' exists in the repo');

  // Whatever the page, the 404 page or the web manifest loads from this site must be published, or the site breaks silently.
  const own = [html, fs.readFileSync(path.join(__dirname, '404.html'), 'utf8')].flatMap(h => [...h.matchAll(/(?:src|href)="(\/(?!\/)[^"#?]*)/g)].map(x => x[1]))
    .concat([...html.matchAll(/content="https:\/\/opendefi\.dawnstudio\.app(\/[^"#?]+)"/g)].map(x => x[1]), JSON.parse(fs.readFileSync(path.join(__dirname, 'site.webmanifest'), 'utf8')).icons.map(i => i.src));
  ok(['/space.js', '/pool.js', '/traps.js', '/lessons.json', '/og.png'].every(p => own.includes(p)), 'publish gate: the page\'s own files were found');
  for (const p of new Set(own)) ok(gate.isPublic(p), 'publish gate: ' + p + ', which the site loads or links, is published');

  for (const p of ['/', '/index', '/index.html', '/404', '/404.html', '/404/', '/?lang=zh', '/pool.js?v=1']) ok((await ask(gate, p)).calls.next === 1, 'publish gate: ' + p + ' reaches the site');
  for (const p of ['/README', '/readme.md', '/README.md/', '/README.md?x=/pool.js', '/%52EADME.md', '//README.md', '/pool.js/../test.js', '/pool.js.map', '/pool', '/pool.jsx', '/x/pool.js', '/index.html.bak', '/.git/config', '/.env', '/functions/', '/no-such-page'])
    ok((await ask(gate, p)).res.status === 404, 'publish gate: ' + p + ' answers 404');

  const { res, calls } = await ask(gate, '/README.md?v=1');
  ok(calls.assets.join() === 'https://opendefi.dawnstudio.app/404', 'publish gate: the refusal shows this site\'s own 404 page, not the asked-for file: ' + calls.assets);
  ok(/^text\/html/.test(res.headers.get('content-type')) && res.headers.get('cache-control') === 'no-store' && res.headers.get('x-content-type-options') === 'nosniff' && !res.headers.has('x-from'), 'publish gate: the 404 is HTML, never cached, and copies no asset header');
  const head = await ask(gate, '/README.md', 'HEAD');
  ok(head.res.status === 404 && head.body === '', 'publish gate: HEAD on a repo-only file is a 404 with no body');
  ok((await ask(gate, '/README.md', 'POST')).res.status === 404, 'publish gate: POST gets no way round');

  const g2 = loadGate({ exclude: ['/', '/img/*'] }, { functions: ['/api/*', '/hook'] });
  for (const [p, served] of [['/img/a/b.png', true], ['/imgs/a.png', false], ['/api/x', true], ['/hook', true], ['/hook/x', false], ['/hooks', false]])
    ok(((await ask(g2, p)).calls.next === 1) === served, 'publish gate: wildcard and function rules: ' + p + (served ? ' passes' : ' answers 404'));
}

// (b) lessons.js: broken lessons stop the build, and the command line CI and the README rely on tells the truth.
{
  const page = (attrs, body, L = { t: ['A &amp; B', '甲'], p: ['Every figure: DawnSci il.loss', ''] }) =>
    'const L=' + JSON.stringify(L) + ';function setLang(){}<article class="lesson"' + attrs + '>' + body + '</article>';
  const h = '<h3><a href="#a" data-i="t">x</a></h3>';
  const err = p => { try { LJ.build(p); return ''; } catch (e) { return e.message; } };
  ok(/no id/.test(err(page('', h))), 'lessons.js: a lesson without an id stops the build');
  ok(/lesson a: heading/.test(err(page(' id="a"', ''))) && /lesson a: heading/.test(err(page(' id="a"', h, {}))), 'lessons.js: a missing heading, or one with no string, stops the build and names the lesson');
  ok(/lesson b: heading/.test(err(page(' id="b"', h))), 'lessons.js: a heading that links to another lesson stops the build');
  const bare = LJ.build(page(' id="a"', h)).lessons[0];
  ok(bare.label === null && bare.checked === null && bare.dawnsci === null && Array.isArray(bare.sources) && !bare.sources.length, 'lessons.js: missing label, date, sources and DawnSci line come out empty, never invented');
  const full = LJ.build(page(' id="a" data-label="primary"', h + '<p class="pool-src" data-i="p"></p><p class="src"><a href="https://x.org/?a=1&amp;b=2" rel="x"><b>Q&amp;A</b>\n  &lt;one&gt; &amp;lt;</a></p>')).lessons[0];
  ok(full.sources.length === 1 && full.sources[0].url === 'https://x.org/?a=1&b=2' && full.sources[0].title === 'Q&A <one> &lt;' && full.dawnsci.fn === 'il.loss', 'lessons.js: source URLs and titles are decoded exactly once: ' + JSON.stringify(full.sources));

  const dir = tmpDir();
  try {
    const out = path.join(dir, 'lessons.json');
    const cli = (...args) => spawnSync(process.execPath, [path.join(dir, 'lessons.js'), ...args], { cwd: os.tmpdir(), encoding: 'utf8' });
    for (const f of ['lessons.js', 'index.html']) fs.copyFileSync(path.join(__dirname, f), path.join(dir, f));
    let r = cli('--check');
    ok(r.status === 1 && /stale/.test(r.stderr) && !fs.existsSync(out), 'lessons.js --check: a missing lessons.json is red, and nothing is written');
    r = cli();
    ok(r.status === 0 && fs.readFileSync(out, 'utf8') === ljRaw && r.stdout.includes('(' + lj.lessons.length + ' lessons)'), 'lessons.js: writes the committed file, byte for byte, from any folder');
    ok(cli('--check').status === 0, 'lessons.js --check: green right after a write');
    fs.writeFileSync(path.join(dir, 'index.html'), html.replace('data-label="primary"', 'data-label="secondary"'));
    r = cli('--check');
    ok(r.status === 1 && fs.readFileSync(out, 'utf8') === ljRaw, 'lessons.js --check: a changed page is red, and the old file is left alone');
    fs.writeFileSync(path.join(dir, 'index.html'), '<html></html>');
    ok(cli().status !== 0 && fs.readFileSync(out, 'utf8') === ljRaw, 'lessons.js: a broken page fails and does not overwrite the good file');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

// (c) scripts/dawn-chrome.mjs: CI trusts its exit code. The download is replaced by a stand-in component; the runner is the real one.
{
  const dir = tmpDir();
  try {
    const run = (component, args = ['check'], status = 200) => {
      const stub = 'globalThis.fetch = async () => new Response(' + JSON.stringify(component) + ', { status: ' + status + ' });';
      return spawnSync(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(stub), path.join(__dirname, 'scripts', 'dawn-chrome.mjs'), ...args],
        { encoding: 'utf8', env: { ...process.env, TMPDIR: dir, TEMP: dir, TMP: dir } });
    };
    const echo = 'console.log("dawn-chrome: OK " + JSON.stringify(process.argv.slice(2)));';
    let r = run(echo);
    ok(r.status === 0 && r.stdout.includes(JSON.stringify(['check', __dirname])), 'dawn-chrome: runs the fetched component on this repo and passes its OK on: ' + r.stdout + r.stderr);
    ok(run(echo, []).stdout.includes('["check"') && run(echo, ['sync']).stdout.includes('["sync"'), 'dawn-chrome: the default is check; sync is passed on');
    r = run(echo, ['check'], 503);
    ok(r.status === 1 && /HTTP 503/.test(r.stderr) && !/OK/.test(r.stdout), 'dawn-chrome: a failed download is red and says why');
    r = run('');
    ok(r.status === 1 && /did not run/.test(r.stderr), 'dawn-chrome: a component that exits 0 without saying OK is red, never a silent pass');
    r = run('console.error("header drifted"); process.exit(3);');
    ok(r.status === 3 && /header drifted/.test(r.stderr), 'dawn-chrome: the component\'s failure code and message come through');
    ok(run('process.kill(process.pid, "SIGKILL");').status === 1, 'dawn-chrome: a killed component is red');
    ok(!fs.readdirSync(dir).some(f => f.startsWith('dawn-chrome-')), 'dawn-chrome: no downloaded copy is left behind');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

// --- live --------------------------------------------------------------------------------
async function live() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const get = async u => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u + (u.includes('?') ? '&' : '?') + 'v=' + Date.now(), { cache: 'no-store' }); if (r.ok) return Buffer.from(await r.arrayBuffer()); } catch (e) {} } return null; };
  for (const f of ['index.html', 'space.js', 'pool.js', 'traps.js', 'lessons.json', 'GRILLING.md']) {
    const body = await get('https://opendefi.dawnstudio.app/' + (f === 'index.html' ? '' : f));
    const local = md5(fs.readFileSync(path.join(__dirname, f)));
    ok(body && md5(body) === local, 'live ' + f + ' md5 ' + (body ? md5(body) : 'unreachable') + ' == repo ' + local);
  }
  {
    const r = await fetch('https://opendefi.dawnstudio.app/lessons.json?v=' + Date.now(), { cache: 'no-store' });
    const ct = r.headers.get('content-type') || '';
    ok(r.status === 200 && /^application\/json\b/.test(ct), 'live lessons.json is served as application/json, got ' + r.status + ' ' + ct);
  }
  { const b = await get(SHARED_URL); ok(b && md5(b) === SHARED_MD5, 'live shared Dawn Space md5 ' + (b ? md5(b) : 'unreachable') + ' == pinned ' + SHARED_MD5); }
  { // The teach-back link resolves: the OpenTeacher build that is live reads this file, this format and this deep link.
    const page = String(await get('https://openteacher.dawnstudio.app/') || '');
    const js = await Promise.all([...page.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map(m => get('https://openteacher.dawnstudio.app' + m[1])));
    const app = js.map(String).join('\n');
    ['https://opendefi.dawnstudio.app/lessons.json', 'opendefi.lessons/v1', '#path='].forEach(x => ok(app.includes(x), 'live OpenTeacher app knows ' + x));
  }
  for (const b of SP.BRIDGES) {
    const body = await get(b.url.split('#')[0]);
    ok(body && (!b.anchor || body.toString('utf8').includes('id="' + b.anchor + '"')), 'live bridge ' + b.id + ' resolves' + (b.anchor ? ' with #' + b.anchor : '') + ': ' + b.url);
  }
}

publishGate().catch(e => ok(false, 'publish gate: ' + e.message)).then(() => process.argv.includes('--live') ? live() : null).catch(e => ok(false, 'live: ' + e.message)).then(() => {
  console.log(passed + ' passed, ' + failed + ' failed' + (knownBugs ? ', ' + knownBugs + ' known bug(s) reported' : ''));
  process.exit(failed ? 1 : 0);
});
