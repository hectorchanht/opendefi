# The weekly live check has been red since the publish allowlist shipped

Priority: high
Source: `.planning/audits/drift-2026-12-29.md` D1

## Evidence

`test.js:1208` expects live `GRILLING.md` to equal the repo; `_routes.json:6` (exclude list, commit 61afecd, 2026-12-25) does not list it, so the live URL answers 404. `README.md:18` and `README.en.md:18` still promise the check. Scheduled `test` run 52322929648 (2026-12-28) failed; `node test.js --live` today: 922 passed, 1 failed, on this file only.

## Why it matters

The weekly run is the only scheduled alarm for live/repo MD5 drift and Space bridges. Permanently red, it hides the next real failure. Push CI stays green because `--live` runs only on the schedule.

## Suggested fix

Drop `GRILLING.md` from the live MD5 list and from both READMEs, and assert instead that it answers 404 (repo-only by design). Verify with `node test.js --live`.
