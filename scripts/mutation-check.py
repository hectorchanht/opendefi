#!/usr/bin/env python3
"""Proves test.js can fail: breaks one line of product code at a time, in a temp copy, and expects a red suite.

    python3 scripts/mutation-check.py      exit 0 = every break was caught by a named assertion

The repo itself is never changed. Runbook: .planning/runbooks/coverage-burn.md
Add a (file, old text, new text) row for each path a coverage burn covers; old text must occur exactly once.
"""
import os, re, shutil, subprocess, sys, tempfile, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.realpath(__file__)))
GATE, CHROME = 'functions/_middleware.js', 'scripts/dawn-chrome.mjs'
MUTANTS = [
    (GATE, "if (isPublic(url.pathname) ||", "if (true ||"),
    (GATE, "path.startsWith(r.slice(0, -1)) : path === r", "path.startsWith(r.slice(0, -1)) : path.startsWith(r)"),
    (GATE, "status: 404", "status: 200"),
    (GATE, "request.method === 'HEAD' ? null : page.body", "page.body"),
    (GATE, "new URL('/404', url)", "url"),
    (GATE, "|| hit(config.functions, url.pathname)", ""),
    ('_routes.json', '    "/traps.js"', '    "/trap.js"'),
    ('_routes.json', '    "/traps.js"', '    "/traps.js",\n    "/test.js"'),
    ('lessons.js', "if (!id) throw new Error('a lesson has no id');", ""),
    ('lessons.js', "process.exit(1); }", "}"),
    ('lessons.js', "process.argv.includes('--check')", "false"),
    ('lessons.js', "url: unescape(a[1])", "url: a[1]"),
    (CHROME, "if (!res.ok)", "if (false)"),
    (CHROME, "if (cmd === 'check' &&", "if (false &&"),
    (CHROME, "r.status ?? 1", "r.status ?? 0"),
    (CHROME, "fs.rmSync(dir", "0 && fs.rmSync(dir"),
]


def read(path):
    with open(path, encoding='utf8') as f:
        return f.read()


def main():
    files = subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT, text=True).split('\0')[:-1]
    with tempfile.TemporaryDirectory(prefix='opendefi-mutants-') as tmp:
        tmp = os.path.realpath(tmp)
        # Download the two shared modules once; test.js still checks their MD5.
        env, suite = dict(os.environ), read(os.path.join(ROOT, 'test.js'))
        for var, const in (('DAWNSCI_FILE', 'DAWNSCI_URL'), ('DAWN_SPACE_FILE', 'SHARED_URL')):
            if var not in env:
                url = re.search(r"const " + const + r" = '([^']+)'", suite).group(1)
                env[var] = os.path.join(tmp, var + '.js')
                req = urllib.request.Request(url, headers={'user-agent': 'mutation-check'})
                with urllib.request.urlopen(req, timeout=20) as r, open(env[var], 'wb') as f:
                    f.write(r.read())

        def run(job):
            i, mutant = job
            copy = os.path.join(tmp, str(i))
            for name in files:
                dest = os.path.join(copy, name)
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                shutil.copyfile(os.path.join(ROOT, name), dest)
            if mutant:
                name, old, new = mutant
                source = read(os.path.join(copy, name))
                if source.count(old) != 1:
                    return False, 'STALE   %s | %s (found %d times)' % (name, old, source.count(old))
                with open(os.path.join(copy, name), 'w', encoding='utf8') as f:
                    f.write(source.replace(old, new))
            r = subprocess.run(['node', 'test.js'], cwd=copy, env=env, capture_output=True, text=True, timeout=120)
            fails = [l for l in r.stderr.splitlines() if l.startswith('FAIL')]
            if not mutant:
                return r.returncode == 0, 'BASELINE exit %d %s' % (r.returncode, (fails or [''])[0])
            caught = r.returncode != 0 and bool(fails)
            return caught, '%s  %s | %s | %s' % ('CAUGHT' if caught else 'MISSED', name, old.strip()[:45], (fails or ['no named failure'])[0][:100])

        ok, line = run(('base', None))
        print(line)
        if not ok:
            return 1  # a suite that is already red proves nothing
        with ThreadPoolExecutor(4) as pool:
            results = list(pool.map(run, enumerate(MUTANTS)))
    for _, line in results:
        print(line)
    caught = sum(good for good, _ in results)
    print('%d of %d breaks caught' % (caught, len(results)))
    return 0 if caught == len(results) else 1


if __name__ == '__main__':
    sys.exit(main())
