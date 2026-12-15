#!/usr/bin/env python3
"""List the files GitHub Pages publishes from a NUZUL tree, with SHA-256.
Rules: _config.yml excludes studio, README.md, tests; Jekyll also skips names starting with '.' or '_'
(and '#', or ending with '~'); Jekyll's default excludes (node_modules, Gemfile, vendor) never publish.
Usage: python3 -I published_set.py <tree-dir> <out.json>
"""
import hashlib, json, os, sys

tree, out = sys.argv[1], sys.argv[2]
EXCL_CFG = ('studio', 'README.md', 'tests')
pub, excl = [], []
for root, dirs, files in os.walk(tree):
    dirs[:] = [d for d in dirs if d != '.git']
    for fn in files:
        p = os.path.relpath(os.path.join(root, fn), tree)
        if p == '.git' or os.path.islink(os.path.join(tree, p)):
            continue
        parts = p.split('/')
        why = None
        if parts[0] in EXCL_CFG:
            why = '_config.yml exclude: ' + parts[0]
        elif any(x.startswith(('.', '_', '#')) or x.endswith('~') for x in parts):
            why = 'jekyll: name starts with . or _ (or #/~)'
        elif any(x in ('node_modules', 'Gemfile', 'Gemfile.lock', 'vendor') for x in parts):
            why = 'jekyll default exclude'
        (excl if why else pub).append((p, why))
pub.sort(); excl.sort()
man = [{'path': p, 'bytes': os.path.getsize(os.path.join(tree, p)),
        'sha256': hashlib.sha256(open(os.path.join(tree, p), 'rb').read()).hexdigest()} for p, _ in pub]
json.dump({'tree': os.path.abspath(tree), 'published': man, 'excluded': [{'path': p, 'why': w} for p, w in excl]},
          open(out, 'w'), indent=1, ensure_ascii=False)
print('published', len(man), 'files,', sum(x['bytes'] for x in man), 'bytes; excluded', len(excl), '->', out)
