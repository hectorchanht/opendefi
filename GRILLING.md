# OpenDeFi — roadmap step 3: grilling (2026-12-07)

Stress-test of OpenDeFi's next shape before building more. Four open questions surfaced while shipping steps 1 (seed pack) and 2 (the Space). Each is mapped as a decision tree: facts first (looked up, not asked), then the decision, its state and the recommended answer.

States (`test.js` checks every decision carries one):
- **AUTO** — a reversible implementation detail; recommended answer applied, logged in agent-board `AUTO-DECISIONS.md`.
- **OPEN** — a product, design, money or outward-facing call; it waits for the founder. The recommended answer is what an agent builds if the founder says yes.
- **SETTLED** — already decided by the page itself (END GOAL / What it is), quoted.

## Facts found (2026-12-07)

- F1. DawnSci (`hectorchanht/dawnsci`, `oracle.js`) serves 25 Grade A entries. Its rules already admit "pure mathematics that `test.js` recomputes" as Grade A, next to BIPM / NIST constants. It has a CLI (`dawnsci ask`), an MCP tool (`dawnsci_ask`) and the `dawnsci.answer/v1` JSON format. It holds no DeFi entry and no *function* (every entry is a single value, not a formula you call with inputs).
- F2. The page already settles the toy's priority: "A real interactive pool toy first, the formula as the seed, depth ladder after" (k0) and "DawnSci does every number — APY, impermanent loss, liquidation prices" (k1).
- F3. OpenDeFi `test.js` recomputes the x·y = k worked example itself (`x0=10, y0=20000`); that is a second, private copy of the math (one owner per number is not met yet).
- F4. `@dawn-studio/auth` v0.2.0 (`hectorchanht/dawn-auth`) is server-side: magic link + 6-digit code + Google, Cloudflare D1-backed, used by built apps (clipbin, OpenMusic). OpenDeFi is a static Pages site with no build and no Functions; syncing the Space needs a Pages Function + D1 binding + a sign-in UI — new infra, new personal data.
- F5. `space.js` (OpenDeFi, 210 lines) and `openinsurance/space.js` (236 lines) differ in 176 diff lines after renaming the product: same pattern, already drifting. OpenHealth and OpenLaw are building their own Spaces (step 2 tickets 2026-12-06) — a third and fourth copy are on the way.
- F6. OpenTeacher (https://openteacher.dawnstudio.app) is the teaching hall of OpenSchool; OpenDeFi links to it today and the link is live-checked weekly. No import format for an outside lesson exists yet on either side.
- F7. `PRIMARY_HOSTS` = `uniswap.org`, `ethereum.org`, `sec.gov`. The five traps need other primary records: Aave / Compound docs (liquidation), regulators and courts (rug pulls, fake APY), the hacked protocol's own post-mortem or a government attribution (bridge hacks).

## Decision tree

### Q1 — The interactive pool toy

- **Q1a — Where the x·y = k math lives.** **AUTO → DawnSci.** DawnSci gains a pure-math *function* entry (`xyk.swap`: given x, y and amount in/out → new reserves, price, price impact, with a 0.3% fee option), Grade A because its `test.js` recomputes it, exported from `oracle.js`. OpenDeFi loads it from `dawnsci.dawnstudio.app/oracle.js` and its `test.js` checks the page's worked example against DawnSci's function instead of its own copy (closes F3). Why: one owner per number (Platform Sync check 2); DawnSci's rules already admit pure math (F1); reversible — the function moves back if DawnSci declines DeFi.
- **Q1b — The toy's form.** **OPEN**. Recommended: one pool (ETH / USDC, the worked example's 10 / 20,000), one drag control "how much ETH do you take out", and live readouts the learner can check against the formula — price before / after, what you pay, the gap (price impact) — plus the curve x·y = k with your point moving along it. Paper only: no wallet, no live prices. Fees off by default, one toggle for 0.3%. EN / 繁中, works at 390 px.
- **Q1c — Live prices in the toy?** **OPEN**. Recommended: no. Historical or made-up pools only (k3: "simulation before real money"); a live feed would make the toy a trading screen.

### Q2 — Trap lessons

- **Q2a — Order.** **OPEN**. Recommended: 1 impermanent loss (it is the price of the pool the toy just showed; x3 already promises it), 2 fake APY (follows staking and the Terra lesson: "the yield is the risk"), 3 leverage liquidation, 4 rug pulls, 5 bridge hacks. Each trap ships with a real, sourced case, the way Terra does.
- **Q2b — What counts as a primary source.** **OPEN** (it defines what the page's "Primary source" badge promises). Recommended: widen `PRIMARY_HOSTS` per lesson, only to (i) the protocol's own docs (`docs.aave.com`, `docs.compound.finance`), (ii) regulators and courts (`sec.gov`, `cftc.gov`, `justice.gov`, `fca.org.uk`, `sfc.hk`), (iii) a hacked protocol's own post-mortem, and (iv) government attribution (`fbi.gov`). Never news sites, never aggregators — those stay `secondary`. `test.js` keeps a negative test for each new host class.
- **Q2c — Impermanent loss numbers.** **AUTO → DawnSci** (follows Q1a): the IL formula (`2·√r / (1 + r) − 1`) becomes a second DawnSci pure-math function; the lesson's figures are recomputed from it.

### Q3 — One Dawn account and a shared Space

- **Q3a — Sync the Space with one Dawn account now?** **OPEN** (new personal data, new infra, privacy promise on the page changes). Recommended: not yet. Keep the Space device-local; sync arrives fleet-wide once, not per product, after Q3b exists. Cost today: a Pages Function + D1 + sign-in UI per site (F4) for four static sites.
- **Q3b — Make the Space a shared `@dawn-studio` module.** **AUTO → yes, as a fleet task, not inside OpenDeFi.** One plain-JS `space.js` (no build, the same storage / import / export / forget rules and seam tests), served from one origin and loaded by OpenDeFi, OpenInsurance, OpenHealth and OpenLaw, with per-product config (storage key, rows source, bridges). Why: four copies are drifting (F5); a fix to "no silent loss" today has to land four times. Filed as its own board todo; OpenDeFi switches to it when it ships.

### Q4 — Who teaches back

- **Q4a — Bridge depth into OpenTeacher / OpenAcademy.** **AUTO → yes, as recommended** (decided 2026-12-25 by the board's standing rule that a gate with a recommended answer takes it; the founder has not ruled on it himself and can reverse it). OpenDeFi publishes its lessons in a machine-readable file (`lessons.json`: id, title EN / 繁中, truth label, checked date, sources, URL) generated from the page's own `<article class="lesson">` (one source); OpenTeacher imports it as a path; the Space's "I could teach this back" tick links to that OpenTeacher path with the lesson id. Depends on OpenTeacher agreeing a format (F6) — a cross-product call.

#### Q4a format fit — `opendefi.lessons/v1` against OpenTeacher (2026-12-25, step 11.1, read-only on OpenTeacher)

Read: OpenTeacher `src/lib/data.js`, `ladder.js`, `state.svelte.js`, `App.svelte`, `StepCard.svelte`, `BossGate.svelte`, its pedagogy playbook and its deploy workflow. Nothing was changed there.

**What maps**

| `lessons.json` | OpenTeacher | Fit |
|---|---|---|
| `title.en` / `title.zh` | step title `t.en` / `t.zh` | direct |
| `lessons[]` order | `STEPS[]` order | direct |
| `id` | none: a step is its array position | needs an id on the OpenTeacher side |
| `url` | none | new: "read the lesson" link |
| `label`, `checked`, `sources` | none on a step (its canon DB has labels) | new: shown on the card |
| `dawnsci` | none | ignored by the import |

**What is missing**

- In `lessons.json`: every field a step teaches and tests with (`teach`, `q`, `opts`, `ans`, `hint`, `good`, `bad`) and the boss questions. The file is lesson metadata, so it cannot fill a `StepCard` or pass `auditPath`. It also lacks the three key points that the playbook judges a teach-back against.
- In OpenTeacher: a second path (one `STEPS`, one `BOSS`, "6" written into the copy), progress per path (one localStorage key, saved by position), a deep link to a path or a lesson, and a teach-back card (rung 2 is defined in `ladder.js`; no component plays it and no AI judge exists).
- In the Space: the shared Dawn Space module has no per-row link beside the "I could teach this back" tick. That needs one optional config function in the module (repo dawn-studio), not a fork in `space.js`.

**What already works:** the live file answers `application/json` with `access-control-allow-origin: *` and `max-age=0, must-revalidate`, so OpenTeacher can read it in the browser with no proxy.

**Recommended contract (one)**

1. `opendefi.lessons/v1` stays as it is. OpenTeacher uses it for a *teach-back path*, a new card type next to the quiz path: title, label, checked date, sources, "read the lesson" link, then "explain it in your own words". No quiz is invented for a lesson that has none.
2. OpenTeacher reads the live URL when the path opens, not at build time: a build-time copy goes stale until OpenTeacher is next deployed. It stores no title, label or source. If the file cannot load or `format` is not `opendefi.lessons/v1`, the path says so and links to OpenDeFi.
3. OpenTeacher needs only `format` and, per lesson, `id`, `url`, `title.en`, `title.zh`, `label`, `checked`, `sources[].url`, `sources[].title`; it ignores any other field. Adding a field keeps `v1`; removing, renaming or changing the meaning of one of these makes `v2`.
4. `id` is permanent. Progress is saved per path under the lesson id, never by position. The existing `openteacher-v1-progress` key is not touched.
5. Deep link: `https://openteacher.dawnstudio.app/#path=opendefi&lesson=<id>`. An unknown id opens the path and says the lesson was not found.
6. Finishing a card is the learner's own claim and is labelled so; it does not award rung 2 until something judges it. Later, an optional `points` field (three key points, EN / 繁中, owned by the OpenDeFi page) gives that judge its yardstick.
7. Contract tests: OpenDeFi's `test.js` pins the fields in 3; OpenTeacher's test parses the live file with the same reader the page uses, and a scheduled run turns red on drift.

Studied: consumer-driven contracts (Ian Robinson, martinfowler.com: a consumer validates "just enough" and ignores what it does not use — points 3 and 7); schema.org `LearningResource` (`teaches` and `assesses` are separate properties — this file says what is taught, not how it is assessed, hence points 1 and 6).

Built 2026-12-25 as written above (step 11): the reader and the teach-back card in hectorchanht/openteacher (`src/lib/teachback.js`), the per-row link as an optional `rowLink` in the shared Dawn Space module (hectorchanht/dawn-studio), and this page's config in `space.js`. OpenAcademy was not touched. To reverse: remove `rowLink` from `space.js` and `<TeachBack>` from OpenTeacher's `App.svelte`; `lessons.json` stays as it is.

## What this settles for step 4

Step 4 = **the interactive pool toy** (settled by the page, F2), built on Q1a (AUTO, DawnSci owns the math). Its form (Q1b, Q1c) waits for the founder's yes on the recommendation above; nothing in step 4 needs Q2–Q4.

Step 4 shipped 2026-12-07 (dispatched as a standing order) on the recommended Q1b / Q1c: one paper ETH / USDC pool, no live prices, fee off by default with a 0.3% toggle; Q1a done — DawnSci `xyk.swap` (hectorchanht/dawnsci@f76c34e) owns the math. Q1b / Q1c stay OPEN in the founder's hands: a change there is a change to `pool.js`, not a rebuild.

Step 6 (fake APY, the second trap on the recommended Q2a order) shipped 2026-12-09 as a standing order: `#trap-apy`, case SEC press release 2024-134 (CoinW6, "up to a three percent return per day"). `sec.gov` was already a primary host, so Q2b was not needed and no host was added. Every figure comes from DawnSci `apy.fromRate` (hectorchanht/dawnsci@1989677). Q2a and Q2b stay OPEN; step 7 (leverage liquidation) follows the same recommended order unless the founder changes it.

Step 7 (leverage liquidation, the third trap on the recommended Q2a order) shipped 2026-12-09 as a standing order: `#trap-liq`, case Salt Blockchain Inc.'s Form 10 on EDGAR (May 2021: loans originate "below 70%" LTV, margin call "starting at an 83.33% loan-to-value ratio"). The filing sits on `sec.gov`, already a primary host, so Q2b was not needed and no host was added; Aave / Compound docs (Q2b class i) still wait for the founder. Every figure comes from DawnSci `liq.price` (hectorchanht/dawnsci@294e378). Q2a and Q2b stay OPEN; step 8 (rug pulls) follows the same recommended order unless the founder changes it.

Step 8 (rug pulls, the fourth trap on the recommended Q2a order) shipped 2026-12-09 as a standing order: `#trap-rug`, case SEC v. Eric Zhu (Litigation Release 26223 and the complaint, Jan 2025: the Game Coin pool opened with 55 billion GME and 100 BNB; unlocked LP tokens used to withdraw and dump; about $553,000 taken, "an approximate 12% decline in the price"). Both sit on `sec.gov`, already a primary host, so Q2b was not needed and no host was added; DOJ rug-pull cases (`justice.gov`, Q2b class ii) still wait for the founder. Every figure comes from DawnSci `rug.pull` (hectorchanht/dawnsci@8cbaa7e), added because no existing function gave a pull-then-dump; its dump is replayed through `xyk.swap` in DawnSci's tests. Q2a and Q2b stay OPEN; step 9 (bridge hacks) follows the same recommended order unless the founder changes it.

Step 9 (bridge hacks, the fifth and last trap on the recommended Q2a order) shipped 2026-12-09 as a standing order: `#trap-bridge`, case Solana's Wormhole bridge as ethereum.org's own bridges page prints it ("120k wETH ($325 million USD) was stolen"), with the month and "a $320 million theft of Ether" from the 21Shares Hyperliquid Staking ETF 10-K on EDGAR (February 2022), and the mechanism in ethereum.org's developer docs ("lock and mint"). Both hosts were already primary, so Q2b was not needed and no host was added; Wormhole's own post-mortem (Q2b class iii) and FBI attributions (class iv, e.g. Ronin / Harmony) still wait for the founder. The vault size is an illustration (no primary source prints it), said on the page. Every figure comes from DawnSci `bridge.drain` (hectorchanht/dawnsci@29310c7), added because no existing function gave a backing ratio. Q2a and Q2b stay OPEN. With the five recommended traps shipped, step 10 is the OpenDeFi half of Q4a: `lessons.json`, generated from the page's own lessons; the OpenTeacher import waits for that cross-product format call.

Step 10 (`lessons.json`, the OpenDeFi half of Q4a) shipped 2026-12-25 as a standing order: https://opendefi.dawnstudio.app/lessons.json, format `opendefi.lessons/v1`, generated by `lessons.js` from the page's own `<article class="lesson">` elements and string table; `test.js` is red on any drift. Q4a stays OPEN: the OpenTeacher import and the Space's teach-back link are step 11 and wait for OpenTeacher to agree the format; no format was forked into OpenTeacher.

Step 11 (teach it back, the OpenTeacher half of Q4a) shipped 2026-12-25 on the contract under Q4a. A finished card is the learner's own claim; nothing judges it yet, so it awards no OpenTeacher ladder rung. The next useful piece is the optional `points` field (contract point 6), which would give a judge its yardstick; it is not planned as a step until the founder wants it.

## Platform Sync check

1. Shared layer — PARTIAL, unchanged: the Space is still a private copy; Q3b files the fix.
2. One owner per fact — PASS for x·y = k since step 4 (DawnSci `xyk.swap`), impermanent loss since step 5 (`il.loss`), compounding / APY since step 6 (`apy.fromRate`), liquidation prices since step 7 (`liq.price`) rug pulls since step 8 (`rug.pull`) and bridge backing since step 9 (`bridge.drain`): the page, the toy, the lessons and `test.js` take every figure from DawnSci.
   Lesson metadata since step 10: the page owns it; `lessons.json` is generated from it and everyone else reads that file.
3. Bridges named — PASS: DawnSci, OpenTeacher (reads `lessons.json` live; each Space row links to its card, step 11), OpenAcademy, OpenInsurance.
4. Rebuildable from code — PASS: this record + README + `test.js`.
