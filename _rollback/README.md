# NUZUL rollback kit for release 700ce63 (PR #43)

This branch only stores the rollback kit. It is not meant to be merged. Jekyll does not publish folders whose names start with `_`, so even an accidental merge would not put these files on the site.

- `ROLLBACK-RUNBOOK.md`: the decision tree.
  - Tier A, forward fix: the default.
  - Tier B, targeted reverts: they keep every security fix.
  - Tier C, full revert: a last resort that reintroduces known vulnerabilities, so it needs the owner's explicit approval.
  The runbook was written in the work folder (`E1/`). In this kit, `rollback/<file>` paths are the files in this folder.
- `b1…b7-*.patch`: Tier B patches. Apply one on a new branch from `main` with `git apply _rollback/<patch>`, then run `_rollback/finish-branch.sh`.
- `c-full-revert-to-875f240.patch`: Tier C. The same result as `git revert --no-commit 875f240..700ce63`.
- Every path goes through a pull request and the required `tests` check (ruleset `protect-main`). Nothing here changes a setting.
- `scripts/`: the helper scripts the runbook's verification steps call (published-file set, live fetch and hash, live smoke test, patch build and checks). They were written for the work folder, so adjust the absolute paths at their top before use. None of them opens a partner link.

Prepared and tested on 14–15 Dec 2026, and never executed.
