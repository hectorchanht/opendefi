# OpenDeFi

OpenDeFi is where the money goes: open crypto worth talking about by everyone at every age — the Uniswap formula, staking, and the traps, taught honestly. Education, never advice.

Live: https://opendefi.dawnstudio.app/
Status: Fourth trap lesson live — rug pulls, every figure computed by DawnSci; earlier traps: impermanent loss, fake APY, leverage liquidation; pool toy: trade against x·y = k on paper

## Files
- `index.html` — the page (EN / 繁中; `?lang=zh` keeps 繁中 in the URL; each lesson has its own `#id`; the Space is at `#space`).
- `space.js` — the Space (roadmap step 2, OpenDeFi's founding home): tick off each lesson, keep notes. Reads lesson ids and headings from the page's own `<article class="lesson">` elements (no second copy); stores only in this browser (`localStorage` key `opendefi-space-v1`); no network call, no analytics, no numbers; download / load a JSON copy; forget wipes it. The Space itself is the shared Dawn Space module (`https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js`, repo dawn-studio, its rules owned by `lib/dawn-space/v1/dawn-space.test.js`), the same one OpenInsurance's Space runs on; this file is only OpenDeFi's config (key, rows, bridges, strings).
- `pool.js` — the pool toy (roadmap step 4, `#pool`): one ETH / USDC pool (inputs in the page's `data-x` / `data-y`), drag "ETH out", optional 0.3% fee, readouts + the x·y = k curve. Every number comes from DawnSci's Grade A function `xyk.swap` (`https://dawnsci.dawnstudio.app/oracle.js`); this file formats and draws only. Paper only: no wallet, no live prices, no network, no storage. If DawnSci does not load or refuses a trade, the toy says so and shows no number.
- `traps.js` — the trap lessons (roadmap steps 5–8): fills the impermanent-loss lesson (`#trap-il`), the fake-APY lesson (`#trap-apy`), the leverage-liquidation lesson (`#trap-liq`) and the rug-pull lesson (`#trap-rug`). Its strings hold tokens (`{hold}`, `{lp}`, `{loss}`, `{l:2}` …), never numbers; every figure comes from DawnSci's Grade A function `il.loss`, scaled to the sourced case in the article's `data-eth` / `data-p0` / `data-p1` (Uniswap docs, "Understanding Returns": 1 ETH + 100 DAI, price 100 → 120). No formula, no network, no storage. The fake-APY lesson's figures all come from DawnSci's Grade A function `apy.fromRate` (tokens `{apr}`, `{apy}`, `{growth}`, `{end}`, `{dbl}`, ladder `{L:R}` / `{d:R}`), for the sourced case in the article's `data-rate` / `data-n` / `data-dep` (SEC press release 2024-134, CoinW6: "up to a three percent return per day"). The leverage-liquidation lesson's figures all come from DawnSci's Grade A function `liq.price` (tokens `{liq}`, `{drop}`, `{hf}`, ladder `{L:V}` / `{d:V}`), for the case in the article's `data-ltv0` / `data-thr` / `data-coll` / `data-p0` (Salt Blockchain's Form 10 on sec.gov: loans originate "below 70%" LTV, margin call "starting at an 83.33% loan-to-value ratio"; the 10,000-dollar coin is an illustration). The rug-pull lesson's figures all come from DawnSci's Grade A function `rug.pull` (tokens `{take}`, `{dump}`, `{got}`, `{lefty}`, `{left}`, `{drop}`, ladder `{L:S}` / `{d:S}` / `{k:S}`), for the case in the article's `data-x` / `data-y` / `data-usd` / `data-gone` / `data-fall` / `data-when` (SEC v. Eric Zhu, Litigation Release 26223 and the complaint on sec.gov: the Game Coin pool opened with 55 billion GME and 100 BNB, about $28,196; the insider's pull-and-dump took about $553,000 and caused "an approximate 12% decline"; the 10% share in `data-share` is an illustration — the complaint does not print it). If DawnSci does not load or refuses, every figure shows "—" and the lesson says why.
- `GRILLING.md` — roadmap step 3: the four open questions, facts found, each decision with its state (AUTO / OPEN / SETTLED) and recommended answer. `test.js` checks every decision has a state and that step 4 matches the page ROADMAP.
- `test.js` — `node test.js` (fetches the shared Dawn Space module and fails unless its MD5 equals the pin in `SHARED_MD5`; `DAWN_SPACE_FILE=<path>` uses a local copy instead). Must pass before any push (CI runs it on every push; push to `main` deploys). `node test.js --live` also checks that the deployed `index.html`, `space.js`, `pool.js`, `traps.js` and `GRILLING.md` match the repo by MD5 and that every Space bridge resolves on the live sibling site (CI runs that weekly).

## Rules the tests enforce
- Every lesson is an `<article class="lesson">` with a truth label (`primary` / `secondary` / `unverified`), a `data-checked` date and https sources.
- `primary` only when every source is on a primary host (`uniswap.org`, `ethereum.org`, `sec.gov`).
- Worked-example numbers must equal DawnSci's `xyk.swap` answer (loaded from dawnsci.dawnstudio.app, MD5-pinned; `DAWNSCI_FILE=<path>` tests a local checkout) — `test.js` keeps no copy of the math; Terra figures must match SEC release 2024-73.
- STATUS and ROADMAP on the page and the `Status:` line here must say what is actually live.
- Every string exists in EN and 繁中; no Simplified characters.

## Pool toy rules (test.js fails if any breaks)
- One owner: `pool.js` types no fee, no reserves, no formula; a fake DawnSci with deliberately wrong answers must show through unchanged.
- No silent breakage: a DawnSci refusal or a failed load shows the reason and no number.
- Paper only: no network call, no storage, no analytics hook in `pool.js`.

## Trap lesson rules (test.js fails if any breaks)
- None typed: outside DawnSci tokens a trap lesson's strings hold no figure (only the 0.3% fee and the ladder's ×N labels); EN and 繁中 carry the same tokens.
- One owner: `traps.js` types no impermanent-loss formula; a fake DawnSci with deliberately wrong answers must show through unchanged.
- Source check: real DawnSci must reproduce the figures Uniswap's own docs print (LP 219.09 DAI vs hold 220 DAI; ×1.25 → 0.6% … ×5 → 25.5%).
- No silent breakage: no DawnSci or a refusal → "—" and the reason, never a number.
- One owner (fake APY): `traps.js` types no compounding formula (no `Math.pow`, `Math.log`, `**`); a fake DawnSci `apy.fromRate` must show through unchanged.
- Source check (fake APY): the case's `data-rate` / `data-n` must equal what SEC release 2024-134 prints ("up to a three percent return per day", read over a 365-day year); real DawnSci must give APR 1,095%, ×48,483 in a year, doubling every 23.4 days.
- One owner (leverage liquidation): `traps.js` types no liquidation formula; a fake DawnSci `liq.price` must show through unchanged.
- Source check (leverage liquidation): the case's `data-ltv0` / `data-thr` must equal what Salt's Form 10 prints (0.7 origination ceiling, 0.8333 margin call); real DawnSci must give the margin call at 8,400 after a 16.0% fall, health 1.19 at the start.
- One owner (rug pulls): `fillRug` types no pool formula; a fake DawnSci `rug.pull` must show through unchanged.
- Source check (rug pulls): the case's `data-x` / `data-y` / `data-usd` / `data-gone` / `data-fall` / `data-when` must equal what the SEC prints (55 billion GME + 100 BNB, ~$28,196, ~$553,000, ~12%, September 2021); real DawnSci must give, on that opening pool, pull 10% → 10 BNB, dump → 9 more, 19 taken, a 19% fall, 81 BNB left; and the SEC's ~12% must sit between DawnSci's 5% and 10% rows.
- Sources: impermanent loss is `primary` on `uniswap.org` (protocol docs); fake APY is `primary` on `sec.gov` (a regulator, already a primary host); leverage liquidation is `primary` on `sec.gov` (the lender's own registration filing on EDGAR — a filer's statement about its own terms, not a regulator finding); rug pulls is `primary` on `sec.gov` (the regulator's litigation release and complaint — allegations the defendant settled without admitting or denying). GRILLING Q2b (which new host classes count as primary) is still open for Hector; no host was added.

## Space rules (test.js fails if any breaks)
- One source: `space.js` holds no lesson id or heading; rows come from the page's lessons.
- Private: `space.js` makes no network call and has no analytics hook; its markup carries no `data-cta`.
- No numbers: the Space types and computes none. Numbers come from code or DawnSci with provenance.
- No silent loss: a malformed import is refused whole with a reason; entries for a lesson no longer published are kept and counted; blocked storage is detected and the page says so; a stored Space that cannot be read is never overwritten by the next tick.
- Bridges: DawnSci (`#oracle`, numbers), OpenTeacher and OpenAcademy (teachers), OpenInsurance's Space (the sibling Space).
- Not yet: one Dawn account (`@dawn-studio/auth`) to sync the Space across devices — named, not built. The Space runs on the one shared Dawn Space module, loaded by URL (never a copy) with its MD5 pinned in `test.js`; if it cannot load, the Space section says so.
