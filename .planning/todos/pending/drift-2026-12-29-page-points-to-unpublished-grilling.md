# The page sends readers to GRILLING.md, which the site no longer serves

Priority: low
Source: `.planning/audits/drift-2026-12-29.md` D7

## Evidence

Strings `k4` and `k13` on `index.html:88` (EN and 繁中) say decisions are "recorded in GRILLING.md"; https://opendefi.dawnstudio.app/GRILLING.md answers 404 since 61afecd.

## Why it matters

A visitor cannot follow the pointer. It is plain text, so no link check catches it.

## Suggested fix

Drop the filename from the public copy, or publish the decisions in a form meant for readers. Decide together with D1.
