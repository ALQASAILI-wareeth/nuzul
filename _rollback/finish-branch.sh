#!/bin/bash
# NUZUL rollback tier (b): finish a branch after applying one or more E1 targeted-revert patches.
# Run from the repository root, on a branch made from main (700ce63), after `git apply --3way <patch>`.
#   1. bump ?v= of every published .js file changed against BASE, in every .html page that loads it;
#   2. refresh the CSP sha256 hashes of inline scripts (node tests/csp.js . --write);
#   3. run the two quick checks that need no browser (csp, wording).
# It never touches 'unsafe-inline' (csp.js --write removes it if present) and never edits tests.
set -euo pipefail
# BASE = the commit the branch started from: the merge-base with origin/main (700ce63 today).
BASE="${BASE:-$(git merge-base HEAD origin/main 2>/dev/null || echo 700ce63e01a27c2e344cc8ee5dbe32dadda0efdf)}"
V="${V:-$(date -u +%Y%m%d)r}"
changed_js=$(git diff --name-only "$BASE" -- '*.js' | grep -v '^tests/' || true)
for js in $changed_js; do
  esc=$(printf '%s' "$js" | sed 's/[.[\*^$/]/\\&/g')
  for html in *.html; do
    sed -i -E "s/(src=\"$esc\?v=)[A-Za-z0-9]+\"/\1$V\"/" "$html"
  done
  echo "bumped $js to ?v=$V in: $(grep -l "src=\"$js?v=$V\"" *.html | tr '\n' ' ')"
done
node tests/csp.js . --write
node tests/csp.js .
node tests/wording.js .
echo "finish-branch: OK (review 'git diff $BASE' before committing)"
