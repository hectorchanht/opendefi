/* OpenDeFi Space — roadmap step 2: the learner's founding home for working through the lessons.
 * Pattern: the Dawn Space as first shipped by OpenInsurance (openinsurance.dawnstudio.app/#space, space.js) —
 * same model, same storage rules, same export / import / forget, same bridge checks. Not a shared module yet:
 * no @dawn-studio Space package exists, so this file mirrors that shape instead of inventing a new one.
 * Rules (test.js fails if any breaks):
 *  - One source for the lessons: rows come from the page's own <article class="lesson"> elements (id + heading).
 *    The Space stores only lesson ids plus the learner's own entries — never a copy of lesson text.
 *  - No numbers: the Space shows and computes none. Numbers come from code or DawnSci with provenance.
 *  - Private: everything lives in this browser (localStorage). This file makes no network call and never
 *    touches analytics. Export / import is a local JSON file; Forget wipes it.
 *  - Nothing the learner wrote is lost silently: entries for a lesson no longer published are kept and counted;
 *    a malformed import is refused with a reason, never half-applied; blocked storage is detected and said.
 * Bridges: DawnSci (numbers), OpenTeacher and OpenAcademy (teachers), OpenInsurance's Space (the sibling Space).
 * One Dawn account (@dawn-studio/auth) sync is named, not built: until it exists the Space is device-local.
 * Plain script, no build, no deps. Exposes window.OpenDeFiSpace and module.exports for tests.
 */
(function (root) {
  'use strict';

  var KEY = 'opendefi-space-v1';
  var VERSION = 1;
  var NOTE_MAX = 2000;

  var BRIDGES = [
    { id: 'dawnsci', url: 'https://dawnsci.dawnstudio.app/#oracle', anchor: 'oracle', product: 'DawnSci',
      en: 'Numbers — the number Oracle: every value with its source, or a refusal. DeFi figures (APY, impermanent loss) are not in it yet.',
      zh: '數字——數字 Oracle：每個數值均附來源，否則拒答。DeFi 數字（APY、impermanent loss）尚未收錄。' },
    { id: 'openteacher', url: 'https://openteacher.dawnstudio.app/', anchor: '', product: 'OpenTeacher',
      en: 'Teachers — ask to be taught any lesson here deeper, at your own level.',
      zh: '老師——此處任何一課，均可請它按你的程度再深入教。' },
    { id: 'openacademy', url: 'https://openacademy.dawnstudio.app/', anchor: '', product: 'OpenAcademy',
      en: 'The school — every Dawn Space, a real school.',
      zh: '學校——每個 Dawn Space，都是一所真正的學校。' },
    { id: 'openinsurance-space', url: 'https://openinsurance.dawnstudio.app/#space', anchor: 'space', product: 'OpenInsurance',
      en: 'The sibling Space — the same private home, for a family working through insurance.',
      zh: '姊妹 Space——同一種私人據點，供家庭逐篇讀通保險。' }
  ];

  var UI = {
    en: {
      privacy: 'Your Space lives only in this browser. Nothing you tick or write here is sent to Dawn or anyone else — not even to our anonymous page analytics. No account, no wallet, no sign-up.',
      progress: 'lessons worked through', of: 'of', notePh: 'What I still do not get, or want to ask…', noteLabel: 'Your note',
      done: 'I could teach this back',
      tools: 'Keep or move your Space', exp: 'Download a copy', imp: 'Load a copy', forget: 'Forget everything on this device',
      forgetConfirm: 'Erase your Space from this browser? Download a copy first if you want to keep it.',
      saved: 'Saved in this browser.', forgotten: 'Erased from this browser.', loaded: 'Copy loaded.',
      noStorage: 'This browser is not keeping data (private mode or blocked storage). Your entries last until you close the tab — download a copy to keep them.',
      badFile: 'That file is not an OpenDeFi Space copy: ', orphans: 'entries kept for lessons no longer published',
      bridges: 'Bridges to the rest of Dawn',
      account: 'One Dawn account to carry your Space across devices is planned, not built. Until then, move it with a downloaded copy.'
    },
    zh: {
      privacy: '你的 Space 只存於此瀏覽器。你在此剔選或寫下的任何內容，均不會傳給 Dawn 或任何人——連我們的匿名網頁分析亦收不到。無須帳戶、錢包或註冊。',
      progress: '課已讀通', of: '／', notePh: '仍未明白、或想發問之處……', noteLabel: '你的筆記',
      done: '我能反過來教這課',
      tools: '保存或搬走你的 Space', exp: '下載副本', imp: '載入副本', forget: '在此裝置忘記一切',
      forgetConfirm: '從此瀏覽器刪除你的 Space？如欲保留，請先下載副本。',
      saved: '已存於此瀏覽器。', forgotten: '已從此瀏覽器刪除。', loaded: '副本已載入。',
      noStorage: '此瀏覽器不保存資料（私密模式或儲存被封鎖）。你寫下的內容只保留至關閉分頁——如欲保留，請下載副本。',
      badFile: '此檔案並非 OpenDeFi Space 副本：', orphans: '條紀錄屬已下架課程，照樣保留',
      bridges: '通往 Dawn 其他部分',
      account: '以一個 Dawn 帳戶在不同裝置帶上你的 Space——已計劃，未建成。在此之前，請以下載副本搬移。'
    }
  };

  // ---------------------------------------------------------------- model (pure)
  function empty() { return { v: VERSION, progress: {} }; }
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  var ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

  // Returns { state } or { error }. Never partially applies: either the whole input is valid or nothing is.
  function parse(input) {
    var o;
    try { o = typeof input === 'string' ? JSON.parse(input) : input; } catch (e) { return { error: 'not JSON' }; }
    if (!isObj(o)) return { error: 'not an object' };
    if (o.v !== VERSION) return { error: 'unknown version ' + o.v };
    if (!isObj(o.progress)) return { error: 'missing progress' };
    var s = empty(), k;
    for (k in o.progress) {
      if (!Object.prototype.hasOwnProperty.call(o.progress, k)) continue;
      var p = o.progress[k];
      if (!ID.test(k) || !isObj(p)) return { error: 'bad entry ' + k };
      if (p.done !== undefined && typeof p.done !== 'boolean') return { error: 'bad done flag on ' + k };
      if (p.note !== undefined && (typeof p.note !== 'string' || p.note.length > NOTE_MAX)) return { error: 'bad note on ' + k };
      s.progress[k] = { done: !!p.done, note: p.note || '' };
    }
    return { state: s };
  }
  function serialize(s) { return JSON.stringify(s); }

  function entry(s, id) { return s.progress[id] || (s.progress[id] = { done: false, note: '' }); }
  function tidy(s, id) { var p = s.progress[id]; if (p && !p.done && !p.note) delete s.progress[id]; }
  function setDone(s, id, done) { if (!ID.test(id)) return s; entry(s, id).done = !!done; tidy(s, id); return s; }
  function setNote(s, id, note) { if (!ID.test(id)) return s; entry(s, id).note = String(note || '').slice(0, NOTE_MAX); tidy(s, id); return s; }

  // ids: the currently published lesson ids (from the page). Orphans are kept, only counted.
  function progress(s, ids) {
    var done = ids.filter(function (id) { return s.progress[id] && s.progress[id].done; }).length;
    var orphans = Object.keys(s.progress).filter(function (id) { return ids.indexOf(id) < 0; }).length;
    return { done: done, total: ids.length, orphans: orphans };
  }

  // The lessons, read from the page itself: the one source. doc is any object with querySelectorAll.
  function lessonsFrom(doc) {
    return Array.prototype.map.call(doc.querySelectorAll('article.lesson[id]'), function (a) {
      var h = a.querySelector('h3');
      return { id: a.id, title: (h && h.textContent || a.id).trim() };
    });
  }

  // ---------------------------------------------------------------- storage (fails soft, says so)
  function store(ls) {
    var ok = true;
    try { var t = '__od_probe'; ls.setItem(t, '1'); ls.removeItem(t); } catch (e) { ok = false; }
    return {
      persistent: ok,
      load: function () {
        if (!ok) return empty();
        var raw; try { raw = ls.getItem(KEY); } catch (e) { return empty(); }
        if (!raw) return empty();
        var r = parse(raw);
        return r.state || empty();
      },
      save: function (s) { if (!ok) return false; try { ls.setItem(KEY, serialize(s)); return true; } catch (e) { return false; } },
      clear: function () { try { ls.removeItem(KEY); } catch (e) {} }
    };
  }

  // ---------------------------------------------------------------- render
  function esc(x) { return String(x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // pack: { id, title } list of the published lessons in the current language.
  function renderHTML(lang, s, pack, persistent) {
    var l = lang === 'zh' ? 'zh' : 'en', u = UI[l], h = [];
    var pr = progress(s, pack.map(function (d) { return d.id; }));
    h.push('<p class="sp-private">' + esc(u.privacy) + '</p>');
    if (!persistent) h.push('<p class="sp-warn" role="status">' + esc(u.noStorage) + '</p>');
    h.push('<p class="sp-count"><strong id="sp-done">' + pr.done + '</strong> ' + esc(u.of) + ' ' + pr.total + ' ' + esc(u.progress) +
      (pr.orphans ? ' · ' + pr.orphans + ' ' + esc(u.orphans) : '') + '</p>');
    h.push('<ol class="sp-list">');
    pack.forEach(function (d) {
      var p = s.progress[d.id] || { done: false, note: '' };
      h.push('<li class="sp-row" data-id="' + esc(d.id) + '">' +
        '<div class="sp-head"><a class="sp-title" href="#' + esc(d.id) + '">' + esc(d.title) + '</a>' +
        '<label class="sp-check"><input type="checkbox" data-sp="done"' + (p.done ? ' checked' : '') + '> <span>' + esc(u.done) + '</span></label></div>' +
        '<label class="sp-note"><span class="sr">' + esc(u.noteLabel) + ' — ' + esc(d.title) + '</span>' +
        '<textarea data-sp="note" rows="2" maxlength="' + NOTE_MAX + '" placeholder="' + esc(u.notePh) + '">' + esc(p.note) + '</textarea></label></li>');
    });
    h.push('</ol>');
    h.push('<h3>' + esc(u.tools) + '</h3><div class="sp-tools">' +
      '<button type="button" data-sp="export">' + esc(u.exp) + '</button>' +
      '<label class="sp-file"><input type="file" accept="application/json,.json" data-sp="import"><span>' + esc(u.imp) + '</span></label>' +
      '<button type="button" class="sp-danger" data-sp="forget">' + esc(u.forget) + '</button></div>');
    h.push('<p class="sp-status" role="status" aria-live="polite" id="sp-status"></p>');
    h.push('<h3>' + esc(u.bridges) + '</h3><ul class="sp-bridges">' + BRIDGES.map(function (b) {
      return '<li><a href="' + esc(b.url) + '" rel="noopener">' + esc(b.product) + '</a> — ' + esc(b[l]) + '</li>'; }).join('') + '</ul>');
    h.push('<p class="sp-lead">' + esc(u.account) + '</p>');
    return h.join('');
  }

  // ---------------------------------------------------------------- browser wiring (thin: every change goes through the pure model)
  var mounted = null;
  function mount(el, lang, pack, ls, doc) {
    var st = mounted ? mounted.st : store(ls);
    var s = mounted ? mounted.s : st.load();
    mounted = { st: st, s: s };
    var u = UI[lang === 'zh' ? 'zh' : 'en'];
    function draw() { el.innerHTML = renderHTML(lang, mounted.s, pack, st.persistent); }
    function say(msg) { var x = el.querySelector('#sp-status'); if (x) x.textContent = msg; }
    function commit(msg) {
      st.save(mounted.s);
      var c = el.querySelector('#sp-done');
      if (c) c.textContent = progress(mounted.s, pack.map(function (d) { return d.id; })).done;
      say(msg || (st.persistent ? u.saved : ''));
    }
    draw();
    el.oninput = el.onchange = function (ev) {
      var t = ev.target, kind = t.getAttribute('data-sp'), row = t.closest('[data-id]');
      if (kind === 'done' && ev.type === 'change') { setDone(mounted.s, row.getAttribute('data-id'), t.checked); commit(); }
      else if (kind === 'note' && ev.type === 'input') { setNote(mounted.s, row.getAttribute('data-id'), t.value); commit(); }
      else if (kind === 'import' && ev.type === 'change' && t.files && t.files[0]) {
        t.files[0].text().then(function (txt) {
          var r = parse(txt);
          if (r.error) { say(u.badFile + r.error); return; }
          mounted.s = r.state; st.save(mounted.s); draw(); say(u.loaded);
        });
      }
    };
    el.onclick = function (ev) {
      var kind = ev.target.getAttribute && ev.target.getAttribute('data-sp');
      if (kind === 'export') {
        var a = doc.createElement('a');
        a.href = URL.createObjectURL(new Blob([serialize(mounted.s)], { type: 'application/json' }));
        a.download = 'opendefi-space.json';
        doc.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      } else if (kind === 'forget') {
        if (!root.confirm || root.confirm(u.forgetConfirm)) { st.clear(); mounted.s = empty(); draw(); say(u.forgotten); }
      }
    };
  }

  var api = {
    KEY: KEY, VERSION: VERSION, BRIDGES: BRIDGES, UI: UI,
    empty: empty, parse: parse, serialize: serialize, setDone: setDone, setNote: setNote,
    progress: progress, lessonsFrom: lessonsFrom, store: store, renderHTML: renderHTML, mount: mount
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.OpenDeFiSpace = api;
})(typeof window !== 'undefined' ? window : null);
