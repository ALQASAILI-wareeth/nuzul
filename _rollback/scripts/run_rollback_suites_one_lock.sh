#!/bin/bash
# E1 task 4: run the relevant suites for every tier-(b) branch and the tier-(c) demonstration in ONE hold of the
# shared suites lock (one wait instead of nine). Port 8901. Each run keeps its own output folder and summary.
E1=/home/claude/post_2026-12-14/E1
L=$E1/logs/rollback_suites
LOCK=/home/claude/post_2026-12-14/locks/suites.lock
mkdir -p "$L"
echo "waiting for lock since: $(date -u +%FT%TZ)" > "$L/_one_lock.txt"
flock -w 7200 "$LOCK" bash -c '
  E1="$1"; L="$2"
  echo "lock acquired: $(date -u +%FT%TZ)" >> "$L/_one_lock.txt"
  run() { # name tree suites...
    local name="$1" tree="$2"; shift 2
    local out="$L/$name"; mkdir -p "$out"
    echo "E1 $(date -u +%FT%TZ): suites running under lock (rollback: $name)" > "$E1/STATUS.txt"
    { echo "label: $name"; echo "tree: $tree"; echo "commit: $(git -C "$tree" rev-parse HEAD 2>/dev/null || echo n/a)"; echo "suites: $*"; echo "started: $(date -u +%FT%TZ)"; } > "$out/_run.txt"
    ( cd "$tree" && SUITES="$*" PORT=8901 PUPPETEER=/home/claude/fix_wt/tests/node_modules/puppeteer-core CHROME=/usr/bin/google-chrome \
        bash tests/run-all.sh "$out" > "$out/summary.txt" 2>&1 ); local code=$?
    { echo "run-all exit: $code"; echo "finished: $(date -u +%FT%TZ)"; } >> "$out/_run.txt"
    echo "$name exit=$code" >> "$L/_one_lock.txt"
  }
  run b1-hotel-renames          $E1/trees/b1-hotel-renames          wording csp audit storage destinations
  run b2-mytrips-outside-links  $E1/trees/b2-mytrips-outside-links  wording csp audit storage
  run b3-search-two-pass        $E1/trees/b3-search-two-pass        wording csp audit search
  run b4-business-parser        $E1/trees/b4-business-parser        wording csp audit probes
  run b5-pull-to-refresh-guard  $E1/trees/b5-pull-to-refresh-guard  wording csp audit functional
  run b6-deal-date-shift        $E1/trees/b6-deal-date-shift        wording csp audit destinations
  run b7-30-night-note          $E1/trees/b7-30-night-note          wording csp audit timezones
  run c-full-revert-base-suites $E1/trees/full-to-875f240           wording search functional
  run c-full-revert-release-audit $E1/trees/full-revert-with-release-audit audit csp
  echo "lock released: $(date -u +%FT%TZ)" >> "$L/_one_lock.txt"
  echo "E1 $(date -u +%FT%TZ): rollback suites done (see logs/rollback_suites/)" > "$E1/STATUS.txt"
' _ "$E1" "$L"
echo "flock exit: $?" >> "$L/_one_lock.txt"
cat "$L/_one_lock.txt"
