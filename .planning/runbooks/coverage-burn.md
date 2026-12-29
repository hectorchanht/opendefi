# Runbook: coverage burn

1. `node test.js`: record passed / failed / known bugs. `node test.js --live` also checks the deployed site.
2. Read the newest `.planning/audits/coverage-*.md` ("Still untested") and pick the gaps that would break silently.
3. Add a dated section to `test.js`, above the `// --- live ---` section. Tests only: report bugs, do not fix them.
   A bug gets a file in `.planning/todos/pending/` in the same commit.
4. Add one row per new path to `MUTANTS` in `scripts/mutation-check.py`, then run `python3 scripts/mutation-check.py`.
   It works on temp copies. `MISSED` = the test cannot fail; `STALE` = the product line changed, so update the row.
5. Run `test.js` on the Node version in `.github/workflows/test.yml` too: `npx -y node@<version> test.js`.
6. Write `.planning/audits/coverage-<date>.md`, commit, merge.
