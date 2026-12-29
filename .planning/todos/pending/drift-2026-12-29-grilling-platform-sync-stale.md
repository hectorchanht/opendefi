# GRILLING.md still says the Space is a private copy

Priority: low
Source: `.planning/audits/drift-2026-12-29.md` D6

## Evidence

`GRILLING.md:100` says "PARTIAL, unchanged: the Space is still a private copy; Q3b files the fix". The Space moved to the shared module in 38c1c29, and `README.en.md:12` says so.

## Why it matters

The decision record contradicts the README and the code; an agent could redo finished work.

## Suggested fix

Mark check 1 PASS, naming the shared module and its MD5 pin in `test.js`.
