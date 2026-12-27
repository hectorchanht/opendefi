# OpenDeFi

**[繁體中文](README.md) | [English](README.en.md)**

OpenDeFi 是金錢的去處：值得每個年齡的每個人談論的開放 crypto — Uniswap 公式、staking，以及種種陷阱，均誠實教授。只是教育，從不構成建議。

網站：https://opendefi.dawnstudio.app/
狀態：學完再教已上線——在此讀完一課，再到 OpenTeacher 用自己的話講一次；五課陷阱，每個數字均由 DawnSci 計算：impermanent loss、假 APY、槓桿清算、rug pull、跨鏈橋被盜；pool 玩具：在紙上與 x·y = k 交易

## 檔案
- `index.html` — 頁面（EN / 繁中；`?lang=zh` 令 URL 保持繁中；每課均有自己的 `#id`；Space 位於 `#space`）。
- `space.js` — Space（roadmap 第 2 步，OpenDeFi 的創始據點）：逐課剔選，寫下筆記。課程 id 及標題讀取自頁面本身的 `<article class="lesson">` 元素（不設第二份副本）；只儲存於此瀏覽器（`localStorage` key `opendefi-space-v1`）；沒有 network call，沒有 analytics，沒有數字；可下載／載入 JSON 副本；「忘記」會將其清除。Space 本身是共用的 Dawn Space module（`https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js`，repo dawn-studio，其規則由 `lib/dawn-space/v1/dawn-space.test.js` 掌管），與 OpenInsurance 的 Space 所用者相同；此檔案只是 OpenDeFi 的設定（key、列、bridge、字串）。
- `pool.js` — pool 玩具（roadmap 第 4 步，`#pool`）：一個 ETH / USDC pool（輸入值在頁面的 `data-x` / `data-y`），拖動「ETH out」，可選 0.3% 手續費，附讀數及 x·y = k 曲線。每個數字均來自 DawnSci 的 Grade A function `xyk.swap`（`https://dawnsci.dawnstudio.app/oracle.js`）；此檔案只負責格式化及繪圖。只在紙上：沒有錢包，沒有即時價格，沒有 network，沒有 storage。若 DawnSci 未能載入或拒絕某宗交易，玩具會如實說明，且不顯示任何數字。
- `traps.js` — 陷阱課（roadmap 第 5–9 步）：填入 impermanent loss（無常損失）課（`#trap-il`）、假 APY 課（`#trap-apy`）、槓桿清算課（`#trap-liq`）、rug pull 課（`#trap-rug`）及跨鏈橋被盜課（`#trap-bridge`）。其字串只含 token（`{hold}`、`{lp}`、`{loss}`、`{l:2}` …），永不含數字；每個數字均來自 DawnSci 的 Grade A function `il.loss`，並按該 article 的 `data-eth` / `data-p0` / `data-p1` 所載、有來源的案例換算（Uniswap docs，"Understanding Returns"：1 ETH + 100 DAI，價格 100 → 120）。沒有公式，沒有 network，沒有 storage。假 APY 課的數字全部來自 DawnSci 的 Grade A function `apy.fromRate`（token `{apr}`、`{apy}`、`{growth}`、`{end}`、`{dbl}`，階梯 `{L:R}` / `{d:R}`），案例有來源，載於該 article 的 `data-rate` / `data-n` / `data-dep`（SEC 新聞稿 2024-134，CoinW6："up to a three percent return per day"）。槓桿清算課的數字全部來自 DawnSci 的 Grade A function `liq.price`（token `{liq}`、`{drop}`、`{hf}`，階梯 `{L:V}` / `{d:V}`），案例載於該 article 的 `data-ltv0` / `data-thr` / `data-coll` / `data-p0`（Salt Blockchain 於 sec.gov 的 Form 10：貸款以 "below 70%" 的 LTV 發放，margin call "starting at an 83.33% loan-to-value ratio"；價值 10,000 美元的幣僅作說明）。rug pull 課的數字全部來自 DawnSci 的 Grade A function `rug.pull`（token `{take}`、`{dump}`、`{got}`、`{lefty}`、`{left}`、`{drop}`，階梯 `{L:S}` / `{d:S}` / `{k:S}`），案例載於該 article 的 `data-x` / `data-y` / `data-usd` / `data-gone` / `data-fall` / `data-when`（SEC v. Eric Zhu，Litigation Release 26223 及 sec.gov 上的起訴書：Game Coin pool 以 550 億 GME 及 100 BNB 開設，約值 28,196 美元；內部人的 pull-and-dump 取走約 553,000 美元，並造成 "an approximate 12% decline"；`data-share` 的 10% 份額僅作說明，起訴書並未載明）。若 DawnSci 未能載入或拒絕計算，每個數字均顯示「—」，該課並會說明原因。
- `lessons.json` — 將各課收於同一個 machine-readable 檔案（roadmap 第 10 步，https://opendefi.dawnstudio.app/lessons.json），格式為 `opendefi.lessons/v1`：每課一個 entry，含 `id`、`url`、`title`（`en` / `zh`）、`label`、`checked`、`sources`（`url` + `title`），陷阱課另有 `dawnsci`（其數字所來自的 function；其他課為 `null`）。此檔案由程式產生，切勿手動修改。
- `lessons.js` — 產生器：`index.html` 內任何一課有改動後，執行 `node lessons.js` 並 commit 兩個檔案（`node lessons.js --check` 只作檢查）。未完成之前，`test.js` 及 CI 均為紅色。
- `GRILLING.md` — roadmap 第 3 步：四條未決問題、所得事實，以及每項決定的狀態（AUTO / OPEN / SETTLED）與建議答案。`test.js` 會檢查每項決定均有狀態，且第 4 步與頁面的 ROADMAP 一致。
- `test.js` — `node test.js`（會 fetch 共用的 Dawn Space module，其 MD5 與 `SHARED_MD5` 所鎖定者不同即 fail；`DAWN_SPACE_FILE=<path>` 可改用本機副本）。任何 push 之前必須通過（CI 於每次 push 執行；push 到 `main` 即 deploy）。`node test.js --live` 另會檢查：已 deploy 的 `index.html`、`space.js`、`pool.js`、`traps.js`、`lessons.json` 及 `GRILLING.md` 的 MD5 與 repo 一致；`lessons.json` 以 `application/json` 提供；線上的 OpenTeacher app 會讀取此檔案及 deep link；每條 Space bridge 在線上的姊妹網站均可到達（CI 每週執行）。

## Tests 強制執行的規則
- 每課均為 `<article class="lesson">`，附真實度標籤（`primary` / `secondary` / `unverified`）、`data-checked` 日期及 https 來源。
- 所有來源均屬 primary host（`uniswap.org`、`ethereum.org`、`sec.gov`），方可標為 `primary`。
- 演算例子的數字必須等於 DawnSci `xyk.swap` 的答案（由 dawnsci.dawnstudio.app 載入，以 MD5 鎖定；`DAWNSCI_FILE=<path>` 可測試本機 checkout）；`test.js` 不保留任何算式副本；Terra 的數字必須與 SEC 新聞稿 2024-73 相符。
- 頁面的 STATUS 與 ROADMAP，以及此處的 `狀態：` 一行（`README.en.md` 的 `Status:`），必須如實說明目前已上線的內容。
- 每個字串均有 EN 及繁中；不得有簡體字。
- 課程卡片為 preview（design-lint T17，conv-463）：頁面 script 會將每篇長課截至 360px 下約 8 行內文，並加上 "Read the whole lesson" /「閱讀全課」按鈕，在原位展開（`aria-expanded`）；`#lesson` 連結（標題、Space 的列）會展開該課；本已放得下的課不設按鈕。截短只靠 script 加上的 `.lesson.clamp` class，故沒有 JS 時及列印時，每課均會完整顯示。

## Pool 玩具規則（任何一項不符，test.js 即 fail）
- 單一擁有者：`pool.js` 不寫入任何手續費、儲備或公式；刻意給出錯誤答案的假 DawnSci，其答案必須原樣顯示。
- 不可無聲故障：DawnSci 拒絕或載入失敗時，顯示原因而不顯示數字。
- 只在紙上：`pool.js` 內沒有 network call，沒有 storage，沒有 analytics hook。

## 陷阱課規則（任何一項不符，test.js 即 fail）
- 不手寫數字：除 DawnSci token 之外，陷阱課的字串不含任何數字（只有 0.3% 手續費及階梯的 ×N 標籤例外）；EN 與繁中載有相同的 token。
- 單一擁有者：`traps.js` 不寫入 impermanent loss 公式；刻意給出錯誤答案的假 DawnSci，其答案必須原樣顯示。
- 來源核對：真正的 DawnSci 必須重現 Uniswap 自家 docs 所載的數字（LP 219.09 DAI 對持有 220 DAI；×1.25 → 0.6% … ×5 → 25.5%）。
- 不可無聲故障：沒有 DawnSci 或遭拒絕 → 顯示「—」及原因，永不顯示數字。
- 單一擁有者（假 APY）：`traps.js` 不寫入複利公式（沒有 `Math.pow`、`Math.log`、`**`）；假 DawnSci 的 `apy.fromRate` 必須原樣顯示。
- 來源核對（假 APY）：案例的 `data-rate` / `data-n` 必須等於 SEC 新聞稿 2024-134 所載（"up to a three percent return per day"，以一年 365 日計）；真正的 DawnSci 必須得出 APR 1,095%、一年 ×48,483、每 23.4 日翻一倍。
- 單一擁有者（槓桿清算）：`traps.js` 不寫入清算公式；假 DawnSci 的 `liq.price` 必須原樣顯示。
- 來源核對（槓桿清算）：案例的 `data-ltv0` / `data-thr` 必須等於 Salt 的 Form 10 所載（發放上限 0.7、margin call 0.8333）；真正的 DawnSci 必須得出：下跌 16.0% 後於 8,400 觸發 margin call，起始健康系數（health）為 1.19。
- 單一擁有者（rug pull）：`fillRug` 不寫入 pool 公式；假 DawnSci 的 `rug.pull` 必須原樣顯示。
- 來源核對（rug pull）：案例的 `data-x` / `data-y` / `data-usd` / `data-gone` / `data-fall` / `data-when` 必須等於 SEC 所載（550 億 GME + 100 BNB、約 28,196 美元、約 553,000 美元、約 12%、2021 年 9 月）；真正的 DawnSci 在該起始 pool 上必須得出：抽走 10% → 10 BNB，倒貨 → 再得 9，合共取走 19，下跌 19%，餘下 81 BNB；而 SEC 的約 12% 必須介乎 DawnSci 的 5% 與 10% 兩列之間。
- 單一擁有者（跨鏈橋被盜）：`fillBridge` 不寫入儲備支持公式（沒有金庫 ± 被盜額，沒有 1 − x）；假 DawnSci 的 `bridge.drain` 必須原樣顯示。
- 來源核對（跨鏈橋被盜）：案例的 `data-stolen` / `data-usd` / `data-sec` / `data-when` 必須等於來源所載（ethereum.org：Wormhole，"120k wETH ($325 million USD)"；EDGAR 上 21Shares Hyperliquid Staking ETF 的 10-K：2022 年 2 月，"a $320 million theft of Ether"）；以一個僅作說明的 360,000 ETH 金庫，支持 360,000 wETH 另加 120,000 枚沒有支持的 wETH，真正的 DawnSci 必須得出：480,000 wETH，每枚 0.75 ETH（75%），短缺 120,000 ETH，按比例計損失 25%；階梯（金庫 120,000 → 12,000,000 ETH）為每枚 wETH 0.50 / 0.67 / 0.75 / 0.91 / 0.99 ETH。金庫規模僅作說明，頁面上亦已註明：ethereum.org 並未載明其規模，亦未載明被盜的 wETH 何以變成沒有任何支持。
- 來源：impermanent loss 以 `uniswap.org` 為 `primary`（協議 docs）；假 APY 以 `sec.gov` 為 `primary`（監管機構，本已是 primary host）；槓桿清算以 `sec.gov` 為 `primary`（貸款機構自身於 EDGAR 的登記文件，屬申報人對自身條款的陳述，並非監管機構的裁定）；rug pull 以 `sec.gov` 為 `primary`（監管機構的 litigation release 及起訴書，屬指控，被告在不承認亦不否認之下和解）；跨鏈橋被盜以 `ethereum.org`（該鏈自身的 docs：跨鏈橋被盜的數字及 "lock and mint"）及 `sec.gov`（某基金於 EDGAR 的 10-K 風險因素，屬申報人對第三方被盜事件的自述，只用於月份及其美元金額）為 `primary`。Wormhole 自身的事後檢討（Q2b class iii）及 FBI 的歸因（class iv）有待 Hector 決定。GRILLING Q2b（哪些新的 host 類別可算作 primary）仍待 Hector 決定；並未新增任何 host。

## lessons.json 規則（任何一項不符，test.js 即 fail）
- 單一擁有者：頁面。`lessons.json` 必須等於 `lessons.js` 此刻由 `index.html` 產生的結果；任何偏差即為紅色。其他各方均讀取此檔案，無人另存副本。
- 完整：頁面上每一課均在其中，次序與頁面相同，並無多餘；每個 entry 均須通過與頁面相同的真實度標籤及來源檢查。
- 讀取方：OpenTeacher 的 teach-back 路徑（roadmap 第 11 步，repo openteacher，`src/lib/teachback.js`）在學習者開啟該路徑時讀取線上檔案，不保留副本，故此處新增一課，該處即會出現，無須人手步驟。Contract：GRILLING Q4a。Deep link：`https://openteacher.dawnstudio.app/#path=opendefi&lesson=<id>`，故課程的 `id` 永久不變。
- 雙方均有 contract test：此處的 `test.js` 鎖定 OpenTeacher 所讀取的每個欄位；OpenTeacher 則每日以其頁面所用的 reader 解析線上檔案。新增欄位仍屬 `v1`；移除、改名或更改其所讀欄位的含義，則須採用新的 `format`，並先與 OpenTeacher 議定。

## Space 規則（任何一項不符，test.js 即 fail）
- 單一來源：`space.js` 不含任何課程 id 或標題；各列均來自頁面的課程。
- 私隱：`space.js` 沒有 network call，亦沒有 analytics hook；其 markup 不帶 `data-cta`。
- 沒有數字：Space 不寫入亦不計算任何數字。數字來自 code，或來自附有出處的 DawnSci。
- 不可無聲遺失：格式錯誤的匯入會整份拒絕，並說明原因；已不再發布的課程，其 entry 會保留並計數；storage 被封鎖時會偵測得到，頁面亦會說明；已儲存而無法讀取的 Space，永不會被下一次剔選覆寫。
- 學完再教：每列均連結至同一課在 OpenTeacher 的卡片（`rowLink`，共用 module 的一個選項）。連結只帶課程 id：剔選或筆記均不會離開此瀏覽器。學習者在該處所做的屬其自行聲稱，由 OpenTeacher 存於其自身的 storage；在統一的 Dawn 帳號出現之前，兩者並不同步。
- Bridges：DawnSci（`#oracle`，數字）、OpenTeacher 及 OpenAcademy（老師）、OpenInsurance 的 Space（姊妹 Space）。
- 尚未完成：以統一的 Dawn 帳號（`@dawn-studio/auth`）在不同裝置之間同步 Space，已列明，尚未建造。Space 在唯一的共用 Dawn Space module 上運行，以 URL 載入（永不另存副本），其 MD5 鎖定於 `test.js`；若未能載入，Space 部分會如實說明。
