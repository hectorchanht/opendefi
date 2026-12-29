# The inlined analytics module is v1.3.0; the shared one is v1.5.0

Priority: medium
Source: `.planning/audits/drift-2026-12-29.md` D2

## Evidence

`index.html:197` sends `$lib_version` 1.3.0. `node <dawn-analytics>/scripts/check-inline.mjs index.html` exits 1 (stale or edited copy). `index.html:365` sends `duration_bucket`; the canonical module (e7dc382 / 8b90cfc, 2026-12-13) sends the standard's `duration_s`. No workflow here runs `check-inline`.

## Why it matters

OpenDeFi session lengths land under a property the standard does not declare. The copy is meant to be byte-for-byte, and nothing goes red when it falls behind (chrome, Space and DawnSci copies all have such a guard). Two of the four KNOWN BUGs (error scrub leaks a quoted snippet after an apostrophe, `test.js:1049`; opt-out in another tab ignored, `test.js:1188`) live in this module and are already filed upstream in dawn-analytics (`drift-2026-12-22-error-scrub-leaks-typed-text`, `drift-2026-12-22-opt-out-in-another-tab`).

## Suggested fix

Reuse hectorchanht/dawn-analytics `browser/dawn-analytics.js`: re-inline the current file and add `check-inline` to `test.yml`. Re-inline again when the two upstream privacy fixes land.
