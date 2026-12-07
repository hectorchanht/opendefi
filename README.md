# OpenDeFi

OpenDeFi is where the money goes: open crypto worth talking about by everyone at every age — the Uniswap formula, staking, and the traps, taught honestly. Education, never advice.

Live: https://opendefi.dawnstudio.app/
Status: Pool toy live — trade against x·y = k on paper, every number computed by DawnSci

## Files
- `index.html` — the page (EN / 繁中; `?lang=zh` keeps 繁中 in the URL; each lesson has its own `#id`; the Space is at `#space`).
- `space.js` — the Space (roadmap step 2, OpenDeFi's founding home): tick off each lesson, keep notes. Reads lesson ids and headings from the page's own `<article class="lesson">` elements (no second copy); stores only in this browser (`localStorage` key `opendefi-space-v1`); no network call, no analytics, no numbers; download / load a JSON copy; forget wipes it. The Space itself is the shared Dawn Space module (`https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js`, repo dawn-studio, its rules owned by `lib/dawn-space/v1/dawn-space.test.js`), the same one OpenInsurance's Space runs on; this file is only OpenDeFi's config (key, rows, bridges, strings).
- `pool.js` — the pool toy (roadmap step 4, `#pool`): one ETH / USDC pool (inputs in the page's `data-x` / `data-y`), drag "ETH out", optional 0.3% fee, readouts + the x·y = k curve. Every number comes from DawnSci's Grade A function `xyk.swap` (`https://dawnsci.dawnstudio.app/oracle.js`); this file formats and draws only. Paper only: no wallet, no live prices, no network, no storage. If DawnSci does not load or refuses a trade, the toy says so and shows no number.
- `GRILLING.md` — roadmap step 3: the four open questions, facts found, each decision with its state (AUTO / OPEN / SETTLED) and recommended answer. `test.js` checks every decision has a state and that step 4 matches the page ROADMAP.
- `test.js` — `node test.js` (fetches the shared Dawn Space module and fails unless its MD5 equals the pin in `SHARED_MD5`; `DAWN_SPACE_FILE=<path>` uses a local copy instead). Must pass before any push (CI runs it on every push; push to `main` deploys). `node test.js --live` also checks that the deployed `index.html` and `space.js` match the repo by MD5 and that every Space bridge resolves on the live sibling site (CI runs that weekly).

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

## Space rules (test.js fails if any breaks)
- One source: `space.js` holds no lesson id or heading; rows come from the page's lessons.
- Private: `space.js` makes no network call and has no analytics hook; its markup carries no `data-cta`.
- No numbers: the Space types and computes none. Numbers come from code or DawnSci with provenance.
- No silent loss: a malformed import is refused whole with a reason; entries for a lesson no longer published are kept and counted; blocked storage is detected and the page says so; a stored Space that cannot be read is never overwritten by the next tick.
- Bridges: DawnSci (`#oracle`, numbers), OpenTeacher and OpenAcademy (teachers), OpenInsurance's Space (the sibling Space).
- Not yet: one Dawn account (`@dawn-studio/auth`) to sync the Space across devices — named, not built. The Space runs on the one shared Dawn Space module, loaded by URL (never a copy) with its MD5 pinned in `test.js`; if it cannot load, the Space section says so.
