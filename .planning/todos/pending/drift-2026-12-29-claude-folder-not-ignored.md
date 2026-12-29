# No .gitignore, so agent worktrees are scanned as repo code

Priority: medium
Source: `.planning/audits/drift-2026-12-29.md` D5

## Evidence

There is no `.gitignore`; `git status` in the main checkout always shows `?? .claude/`, which holds 8 worktrees (this one included). `sweep.js repo .` in the main checkout reports 147 clones / 14,023 duplicated lines; in a clean worktree, 5 / 30.

## Why it matters

A duplicate-code audit run from the main checkout records a false baseline, and a careless `git add -A` could stage the folder.

## Suggested fix

Add `.gitignore` with `.claude/worktrees/`. The sweep passes `--no-gitignore`, so also exclude `.claude/worktrees` in agent-board `tools/dup-sweep/sweep.js`; until then run it from a clean worktree.
