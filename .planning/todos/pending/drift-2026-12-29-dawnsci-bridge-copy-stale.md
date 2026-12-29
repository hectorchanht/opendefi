# The Space tells learners DawnSci lacks APY and impermanent loss; it has both

Priority: medium
Source: `.planning/audits/drift-2026-12-29.md` D4

## Evidence

`space.js:35` (EN) and `space.js:36` (繁中) say they are "not in it yet". `traps.js` takes every such figure from DawnSci `il.loss` and `apy.fromRate`. Reported as KNOWN BUG at `test.js:933` since 2026-12-09 (a9c12ad).

## Why it matters

Visible, false copy on a site whose promise is honest provenance; it contradicts the trap lessons on the same page.

## Suggested fix

Rewrite both strings to name what DawnSci serves, then turn `knownBug` into `ok`.
