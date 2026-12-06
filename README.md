# OpenDeFi

OpenDeFi is where the money goes: open crypto worth talking about by everyone at every age — the Uniswap formula, staking, and the traps, taught honestly. Education, never advice.

Live: https://opendefi.dawnstudio.app/
Status: First lessons live — the seed pack: x·y = k, staking, and the Terra crash

## Files
- `index.html` — the page (EN / 繁中; `?lang=zh` keeps 繁中 in the URL; each lesson has its own `#id`).
- `test.js` — `node test.js`. Must pass before any push (CI runs it on every push; push to `main` deploys).

## Rules the tests enforce
- Every lesson is an `<article class="lesson">` with a truth label (`primary` / `secondary` / `unverified`), a `data-checked` date and https sources.
- `primary` only when every source is on a primary host (`uniswap.org`, `ethereum.org`, `sec.gov`).
- Worked-example numbers are recomputed from x·y = k by the test; Terra figures must match SEC release 2024-73.
- STATUS on the page and the `Status:` line here must say what is actually live.
- Every string exists in EN and 繁中; no Simplified characters.
