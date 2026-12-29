# The shared chrome runner fails when the checkout path contains a space

Priority: low
Source: `.planning/audits/coverage-2026-12-29.md`

## Evidence

`scripts/dawn-chrome.mjs` builds the repo path from `new URL(import.meta.url).pathname`, which stays percent-encoded. In a checkout at
`…/a b/`, `node scripts/dawn-chrome.mjs check` exits 1 with `…/a%20b/dawn-chrome.json not found`.

## Why it matters

The check and `sync` cannot run from such a folder. It fails loudly, never a false pass.

## Suggested fix

Use `fileURLToPath(import.meta.url)`. If the runner is copied from dawn-studio, fix it there first.
