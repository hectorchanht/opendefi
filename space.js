/* OpenDeFi Space — roadmap step 2: the learner's founding home for working through the lessons.
 * The Space itself is the shared Dawn Space module (https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js,
 * repo dawn-studio, owned by its seam suite lib/dawn-space/v1/dawn-space.test.js): device-local storage,
 * export / import (malformed refused whole), forget, orphans kept and counted, unreadable or blocked storage
 * said out loud, no network, no analytics. This file is only OpenDeFi's config for it:
 *  - Storage key `opendefi-space-v1` (unchanged since step 2, so no learner loses a tick).
 *  - Rows: the page's own <article class="lesson"> elements (id + heading) — this file holds no lesson text.
 *  - No numbers: the Space shows and computes none. Numbers come from code or DawnSci with provenance.
 *  - Row link: beside "I could teach this back", each row links to the same lesson on OpenTeacher's teach-back path,
 *    which reads this site's lessons.json live. The id is the page's own; no lesson is named here.
 *  - Bridges: DawnSci (numbers), OpenTeacher and OpenAcademy (teachers), OpenInsurance's Space (the sibling Space).
 * One Dawn account (@dawn-studio/auth) sync is named, not built: until it exists the Space is device-local.
 * test.js pins the shared module's MD5. Exposes window.OpenDeFiSpace and module.exports for tests.
 */
(function (root) {
  'use strict';
  var DS = (root && root.DawnSpace) || (typeof globalThis !== 'undefined' && globalThis.DawnSpace);
  if (!DS) { // the shared module did not load: say so where the Space would be, never fail silently
    var el = root && root.document && root.document.getElementById('sp');
    if (el) el.innerHTML = '<p class="sp-warn" role="status">The Space could not load (dawnstudio.app unreachable). Nothing on this device was changed — reload to try again. ／ Space 無法載入（未能連上 dawnstudio.app）。此裝置上的資料未有改動——請重新載入再試。</p>';
    return;
  }

  var api = DS.checklist({
    key: 'opendefi-space-v1',
    file: 'opendefi-space.json',
    href: function (id) { return '#' + id; },
    checkFirst: false,
    rowLink: {
      href: function (id) { return 'https://openteacher.dawnstudio.app/#path=opendefi&lesson=' + id; },
      en: 'Teach it back on OpenTeacher', zh: '到 OpenTeacher 反過來教'
    },
    bridges: [
      { id: 'dawnsci', url: 'https://dawnsci.dawnstudio.app/#oracle', anchor: 'oracle', product: 'DawnSci',
        en: 'Numbers — the number Oracle: every value with its source, or a refusal. The x·y = k math behind the pool toy lives there (xyk.swap); APY and impermanent loss are not in it yet.',
        zh: '數字——數字 Oracle：每個數值均附來源，否則拒答。pool 玩具的 x·y = k 計算即在其中（xyk.swap）；APY、impermanent loss 尚未收錄。' },
      { id: 'openteacher', url: 'https://openteacher.dawnstudio.app/#path=opendefi', anchor: '', product: 'OpenTeacher',
        en: 'Teachers — every lesson here as a teach-back card: read it, close it, then explain it in your own words.',
        zh: '老師——此處每一課均為一張反過來教的卡：讀完、合上，再用自己的話講一次。' },
      { id: 'openacademy', url: 'https://openacademy.dawnstudio.app/', anchor: '', product: 'OpenAcademy',
        en: 'The school — every Dawn Space, a real school.',
        zh: '學校——每個 Dawn Space，都是一所真正的學校。' },
      { id: 'openinsurance-space', url: 'https://openinsurance.dawnstudio.app/#space', anchor: 'space', product: 'OpenInsurance',
        en: 'The sibling Space — the same private home, for a family working through insurance.',
        zh: '姊妹 Space——同一種私人據點，供家庭逐篇讀通保險。' }
    ],
    strings: {
      en: {
        privacy: 'Your Space lives only in this browser. Nothing you tick or write here is sent to Dawn or anyone else — not even to our anonymous page analytics. No account, no wallet, no sign-up.',
        progress: 'lessons worked through', of: 'of', notePh: 'What I still do not get, or want to ask…', noteLabel: 'Your note',
        done: 'I could teach this back',
        tools: 'Keep or move your Space', exp: 'Download a copy', imp: 'Load a copy', forget: 'Forget everything on this device',
        forgetConfirm: 'Erase your Space from this browser? Download a copy first if you want to keep it.',
        saved: 'Saved in this browser.', forgotten: 'Erased from this browser.', loaded: 'Copy loaded.',
        noStorage: 'This browser is not keeping data (private mode or blocked storage). Your entries last until you close the tab — download a copy to keep them.',
        badStore: 'The Space saved in this browser could not be read, so it was left untouched and nothing new is saved over it. Load a copy, or forget it to start fresh.',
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
        badStore: '此瀏覽器所存的 Space 無法讀取，故原封不動，亦不會以新內容覆蓋。請載入副本，或忘記它重新開始。',
        badFile: '此檔案並非 OpenDeFi Space 副本：', orphans: '條紀錄屬已下架課程，照樣保留',
        bridges: '通往 Dawn 其他部分',
        account: '以一個 Dawn 帳戶在不同裝置帶上你的 Space——已計劃，未建成。在此之前，請以下載副本搬移。'
      }
    }
  });

  // The lessons, read from the page itself: the one source.
  api.lessonsFrom = function (doc) { return DS.rowsFrom(doc, 'article.lesson[id]', 'h3'); };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.OpenDeFiSpace = api;
})(typeof window !== 'undefined' ? window : null);
