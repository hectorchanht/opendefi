# The test workflow runs on Node 20, past end of life

Priority: low
Source: `.planning/audits/drift-2026-12-29.md` D9

## Evidence

`.github/workflows/test.yml:14` pins Node 20 (end of life April 2026); `.github/workflows/dawn-publish.yml:18` uses 24.

## Why it matters

No security fixes, and two Node versions across the CI of one small repo.

## Suggested fix

Set `test.yml` to 24 and confirm the suite and chrome check pass.
