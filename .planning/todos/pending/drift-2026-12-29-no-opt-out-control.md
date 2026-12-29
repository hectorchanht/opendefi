# The page source promises an analytics opt-out that does not exist

Priority: medium
Source: `.planning/audits/drift-2026-12-29.md` D3

## Evidence

The analytics comment after the string table (`index.html:88`) says "opt-out in footer/settings"; nothing on the page calls `DA.setOptOut`. Reported as KNOWN BUG at `test.js:839` since 2026-12-07 (c1673ee).

## Why it matters

A visitor can stop collection only through Do Not Track.

## Suggested fix

Add the control (check first whether the shared Dawn footer should own it), then turn `knownBug` into `ok`.
