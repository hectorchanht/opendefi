// lessons.json generator — roadmap step 10 (GRILLING Q4a, the OpenDeFi half).
// One source: every field is read from index.html — each <article class="lesson"> (id, truth label,
// checked date, sources) and the page's own L string table (title EN / 繁中, the DawnSci function a trap
// lesson names in its "Every figure in this lesson: DawnSci …" line). Nothing here is typed by hand.
// `node lessons.js` rewrites lessons.json; `node lessons.js --check` exits 1 if lessons.json has drifted.
// test.js fails if the committed lessons.json differs from what build() makes from the page right now.
'use strict';

const FORMAT = 'opendefi.lessons/v1';
const SITE = 'https://opendefi.dawnstudio.app/';
const DAWNSCI = 'https://dawnsci.dawnstudio.app/oracle.js';

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'" };
const unescape = s => s.replace(/&(amp|lt|gt|quot|#39|apos);/g, (_, e) => ENT[e]);
const text = s => unescape(s.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();

function table(html) {
  const m = /const L=(\{.*?\});function setLang/s.exec(html);
  if (!m) throw new Error('index.html has no L string table');
  return JSON.parse(m[1]);
}

function build(html) {
  const L = table(html);
  const arts = [...html.matchAll(/<article class="lesson"([^>]*)>(.*?)<\/article>/gs)];
  if (!arts.length) throw new Error('index.html has no <article class="lesson">');
  const lessons = arts.map(([, attrs, body]) => {
    const attr = k => { const a = new RegExp('\\s' + k + '="([^"]*)"').exec(attrs); return a ? unescape(a[1]) : null; };
    const id = attr('id');
    if (!id) throw new Error('a lesson has no id');
    const head = new RegExp('<h3><a href="#' + id + '" data-i="([^"]+)"').exec(body);
    if (!head || !L[head[1]]) throw new Error('lesson ' + id + ': heading has no string in the L table');
    const src = /<p class="src">(.*?)<\/p>/s.exec(body);
    const sources = src ? [...src[1].matchAll(/<a href="([^"]+)"[^>]*>(.*?)<\/a>/gs)].map(a => ({ url: unescape(a[1]), title: text(a[2]) })) : [];
    // A trap lesson names the DawnSci function its figures come from in its provenance line (class="pool-src").
    const prov = /<p class="pool-src" data-i="([^"]+)"/.exec(body);
    const fn = prov && L[prov[1]] ? /DawnSci ([a-z]+\.[A-Za-z]+)/.exec(L[prov[1]][0]) : null;
    return {
      id,
      url: SITE + '#' + id,
      title: { en: L[head[1]][0], zh: L[head[1]][1] },
      label: attr('data-label'),
      checked: attr('data-checked'),
      sources,
      dawnsci: fn ? { fn: fn[1], src: DAWNSCI } : null,
    };
  });
  return {
    format: FORMAT,
    site: SITE,
    generated_from: SITE + 'index.html',
    note: 'Generated from the page by lessons.js; the page is the one owner of every field. Education, never advice.',
    lessons,
  };
}

const serialize = obj => JSON.stringify(obj, null, 2) + '\n';

module.exports = { FORMAT, build, serialize };

if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const out = path.join(__dirname, 'lessons.json');
  const want = serialize(build(fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8')));
  if (process.argv.includes('--check')) {
    const have = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
    if (have !== want) { console.error('lessons.json is stale: run `node lessons.js`'); process.exit(1); }
    console.log('lessons.json is up to date');
  } else {
    fs.writeFileSync(out, want);
    console.log('wrote lessons.json (' + JSON.parse(want).lessons.length + ' lessons)');
  }
}
