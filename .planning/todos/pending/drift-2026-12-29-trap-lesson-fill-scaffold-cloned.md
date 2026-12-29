# Four trap lessons repeat the same DawnSci ask / refuse scaffold

Priority: low
Source: `.planning/audits/drift-2026-12-29.md` D10

## Evidence

`sweep.js repo .`: 5 clones, 30 duplicated lines. Reported pairs: `traps.js:95` with `traps.js:130` (8 lines), `:172` (6) and `:215` (6). The memo + grade-A check + refusal block is written out in `fillApy`, `fillLiq`, `fillRug` and `fillBridge`.

## Why it matters

The rule "no figure unless DawnSci graded it A" has several owners in one file; a fix must land in each.

## Suggested fix

Extract one local helper in `traps.js` (function, argument builder → `ask` + `problem`) and reuse it. No library needed.
