# The README file list omits the publish allowlist and shared tooling

Priority: low
Source: `.planning/audits/drift-2026-12-29.md` D8

## Evidence

`README.en.md:9-18` and `README.md:9-18` do not mention `_routes.json`, `dawn-publish.json`, `functions/_middleware.js`, `dawn-chrome.json`, `scripts/dawn-chrome.mjs`, `404.html` or `.smoke/`. There is no `CLAUDE.md` or `AGENTS.md`, so the README is the only rulebook.

## Why it matters

A new site file answers 404 until it is on the allowlist. CI catches that, but only after a push. D1 is the same gap: the allowlist changed and a dependent rule did not.

## Suggested fix

Add these files to both READMEs with their check / sync commands, plus a short CLAUDE.md that points to the README rules.
