#!/bin/bash
# E1 task 4(b): build one targeted-revert branch in E1/repo (LOCAL ONLY, never pushed) and write its code-only patch.
# Usage: build_patch_branch.sh <patch-name> "<one-line description>" "<finding ids>" "<expected audit failures>"
set -euo pipefail
E1=/home/claude/post_2026-12-14/E1
REL=700ce63e01a27c2e344cc8ee5dbe32dadda0efdf
name="$1"; desc="$2"; ids="$3"; expect="$4"
cd "$E1/repo"
git switch -q --detach "$REL"
git switch -q -c "rollback/$name"
python3 -I "$E1/scripts/make_revert_edits.py" "$E1/repo" "$name"
mkdir -p "$E1/logs/patches"
{
  echo "NUZUL rollback tier (b): $name"
  echo "What it does: $desc"
  echo "Reverts (PR #43, 875f240..700ce63): $ids"
  echo "Keeps: every security fix (A-01 null-prototype maps, A-02 CSP hashes and listeners, A-07 referrer, A-10 textContent)."
  echo "Base: main = $REL. Code-only diff: no ?v= bump and no CSP hash in this file."
  echo "Apply:  git switch -c rollback/$name origin/main && git apply --3way <this file> && bash finish-branch.sh"
  echo "Expected audit.js failures after applying (by design): $expect"
  echo "Prepared and tested by E1 on $(date -u +%FT%TZ); see E1/ROLLBACK-RUNBOOK.md. Never merge without the owner's approval."
  echo
  git diff --binary "$REL"
} > "$E1/rollback/$name.patch"
bash "$E1/rollback/finish-branch.sh" > "$E1/logs/patches/$name.finish.txt" 2>&1
git add -A
git -c commit.gpgsign=false commit -q -m "Rollback tier (b): $name" -m "$desc" -m "Reverts: $ids. Security fixes are kept. Prepared by E1 (local scratch branch, not pushed)."
git log --oneline -1
git diff --stat "$REL" HEAD
git switch -q --detach "$REL"
