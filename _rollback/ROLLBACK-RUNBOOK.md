# NUZUL rollback runbook for release 700ce63 (PR #43)

Prepared and tested by E1 on 14–15 Dec 2026. **Nothing in this runbook has been executed:**
- nothing was pushed, merged, reverted or deployed;
- no ruleset or setting was touched;
- the branches below exist only in the local clone `E1/repo`.

Paths are relative to `/home/claude/post_2026-12-14/E1/` unless absolute.

## Summary

| | |
|---|---|
| **Live** | `main` = `700ce63e01a27c2e344cc8ee5dbe32dadda0efdf` (tree `e4d456c4…`), deployed by Pages run 49216974786. All 301 live files match it (see `E1-release-verification.md`) |
| **Rollback reference** | `875f24039c3fe69311c4249cab495c2fafd5a395` (tree `35357d04…`) |
| **Tier A, forward fix** (§2) | Default for any problem, and the **only** path for security code. No revert |
| **Tier B, targeted revert** (§3) | 7 small code-only patches. Each one undoes one behaviour change of PR #43 and **keeps every security fix**. Each was built on a scratch branch from `700ce63`, checked to be a pure partial revert, and tested under the lock. They apply alone or all together |
| **Tier C, last resort** (§4) | Branch `rollback/full-to-875f240`: one revert commit, with tree **identical** to `875f240` (verified). It **reintroduces known vulnerabilities**, so the owner must explicitly accept the list in §4.3 |
| **Never** | Re-running the old Pages run for `875f240` (§5), weakening `protect-main`, adding `'unsafe-inline'` |
| **Time to recover** (§7) | About 1 min to prepare, about 9 min of CI, about 1 min of Pages deploy, and up to 10 min of cache: **about 11–21 min** from a ready branch to every visitor seeing the change, plus review time |

## 0. Rules every path must respect

From `gh api repos/ALQASAILI-wareeth/nuzul/rulesets/28016747`, saved in `logs/gh/ruleset_28016747.json`. Ruleset `protect-main` is active on the default branch and has **no bypass actors** (`current_user_can_bypass: never`):

| Rule | What it means for a rollback |
|---|---|
| `pull_request` | Every change reaches `main` through a PR. 0 approvals are required, but every review conversation must be resolved. The ruleset also requires extra approval for changes not attributed to a person (Copilot pull requests). Merge methods are merge, squash and rebase |
| `required_linear_history` | Use **squash** or **rebase** merge only. A merge commit is refused |
| `required_status_checks`: `tests` from GitHub Actions (app 15368), **strict** | The PR's `tests` check must pass, and the branch must be up to date with `main`. If `main` moves, rebase the branch and let CI run again |
| `non_fast_forward`, `deletion` | No force-push to `main`, and `main` cannot be deleted. Force-pushing your own **rollback branch** after a rebase is allowed, because the ruleset covers only the default branch |

**Owner rules:**
- Security fixes are never reverted, only fixed forward:
  - A-01 null-prototype maps;
  - A-02 CSP hashes, with listeners instead of inline `onsubmit`/`onerror`, and the hotel-photo `error` listener;
  - A-07 referrer policy;
  - A-10 `textContent` in `polish.js`.
- No feature is removed.
- The owner approves every merge.
- Only the lead pushes branches.

## 1. Decision tree

```
Problem on nuzultravel.com
│
├─ First confirm the live site is 700ce63 (§6, V1–V2). If it is not, this runbook does not apply as written.
│
├─ Security problem (injection, leak, partner-link tampering)?
│    └─► Tier A only. Never revert A-01/A-02/A-07/A-10, even to "go back to a known state".
│
├─ CSP violation in the console (a script, image or API call blocked)?
│    ├─ "Refused to execute inline script" ──────► A1 (refresh the hashes)
│    └─ "Refused to load/connect <host>" ────────► A2 (add that exact host to the right directive)
│
├─ Wrong data (hotel name/ID/area, city text) or wrong wording/text? ──► A3 / A4
│
├─ Caused by one of PR #43's behaviour changes (table §3)?
│    ├─ Fix forward in < ~1 h and the owner prefers that? ──► A5
│    └─ Otherwise ──► Tier B: apply the matching patch(es). They combine freely.
│
├─ Site broadly unusable, no forward fix or targeted patch in sight,
│  AND the owner accepts every reintroduced issue in §4.3 in writing?
│    └─► Tier C: open the full-revert PR from rollback/full-to-875f240.
│
└─ Not allowed: re-running Pages run 48170866109 (§5), editing protect-main, 'unsafe-inline',
   pushing to main, any change to partner IDs without owner approval.
```

## 2. Tier A: fix forward (no revert)

### Common procedure (all of A1–A5)

Run on a machine that can push; only the lead pushes, and only the owner approves the merge.

```bash
git fetch origin
git switch -c fix/<short-name> origin/main
# ... make the edit (see A1–A5) ...
bash /home/claude/post_2026-12-14/E1/rollback/finish-branch.sh
#   - bumps ?v= of every changed published .js in every page that loads it (V=<yyyymmdd>r)
#   - node tests/csp.js . --write   (refresh inline-script hashes; never adds 'unsafe-inline')
#   - node tests/csp.js . ; node tests/wording.js .   (both must pass)
SUITES="audit <relevant suites>" PORT=8901 \
  PUPPETEER=/home/claude/fix_wt/tests/node_modules/puppeteer-core CHROME=/usr/bin/google-chrome \
  flock -w 7200 /home/claude/post_2026-12-14/locks/suites.lock bash tests/run-all.sh /tmp/nz-fix-out
git add -A && git commit -m "<what was wrong> -> <fix>"
git push -u origin fix/<short-name>                 # lead only
gh pr create --base main --head fix/<short-name> --title "<fix>" --body "<symptom, cause, fix, tests>"
gh pr checks <PR-number> --watch                    # the required check `tests`, about 9 min
# owner approves, then: gh pr merge <PR-number> --squash     (or --rebase; never a merge commit)
```

Then verify (§6) and wait out the cache (§7).

### A1. CSP blocks an inline script

- **Symptom:** the console says *"Refused to execute inline script because it violates … script-src …"*, or a `securitypolicyviolation` event fires with `violatedDirective` `script-src-elem` and `blockedURI` `inline`. Inline-driven features stop: the search handler and language switch on index, and the whole results page.
- **Cause:** an inline `<script>` was edited without refreshing its hash. The other possible cause is that the HTML was changed in transit, which happens if the Cloudflare proxy is turned on with Rocket Loader or HTML minification.
- **Fix:** run `node tests/csp.js . --write`, then `node tests/csp.js .`; it must report `total 53 pass 53` on the current pages. Commit and open a PR. If Cloudflare rewrote the HTML, the owner turns Rocket Loader and minification off. That is an account setting, so it is the owner's action.
- **Never** put `'unsafe-inline'` back in `script-src`. `csp.js --write` removes it if it is there.
- **Tests:** `csp` (no browser), and `audit` (A-02: no CSP violation on home, search, results, privacy, guide and 404).

### A2. CSP blocks an external host (image, API, font, media)

- **Symptom:** *"Refused to load the image 'https://HOST/…' because it violates … img-src"*, or the same for `connect-src` (fetch), `font-src` or `media-src`.
- **Fix:** add the exact origin `https://HOST` to that one directive, in every page that needs it. `index.html`, `results.html`, `guide.html`, `privacy.html` and `404.html` share the same `img-src` and `connect-src` lists. There is a precedent: F-5 added `https://thumb.wikimedia.org` to `img-src`.

  ```bash
  sed -i "s#img-src 'self' data: #img-src 'self' data: https://HOST #" index.html results.html guide.html privacy.html 404.html
  grep -c "https://HOST" index.html results.html guide.html privacy.html 404.html   # 1 each
  node tests/csp.js .
  ```
- **Never** use a wildcard (`*`, `https:`). Do not add hosts to `script-src`. A partner host never belongs in the CSP: partner links are plain navigations.
- **Tests:** `csp`, `audit`, and after the merge the live smoke test (`scripts/live_smoke.js`), which counts CSP violations per page.

### A3. Data error (hotel name, Expedia ID, area, stars, city text)

**Where the data lives:**
- Main cities: the `HG` map in `results.html` (inline script, so the hash changes and `finish-branch.sh` refreshes it).
- Other cities: `hotels-more.js`.
- Expedia/Hotels.com IDs: `hotel-ids.js`, keyed by English name.
- Deals: `home.js`.

**A renamed hotel needs three edits:**
- change the name in its list;
- rename the key in `hotel-ids.js` (the ID itself stays the same);
- add `'Old name': ['New name', 'الاسم الجديد']` to `RENAMED` in `keep.js`, so saved favourites and trips follow.

**Limits:** never invent prices or ratings. Partner IDs (`camref`, `aid`, `creativeref`…) change only with the owner's approval.

**Tests:** `destinations`, `search`, `storage`, and `audit` (V-D-N1).

### A4. Text or wording error

- **Where the text lives:** the `T` dictionaries inside the inline scripts of `index.html` and `results.html` (the hash changes), `business.js`, `guide.js`, `home.js`, `privacy.html` and `404.html` (the last two have no inline script).
- **Check:** `node tests/wording.js .` must pass. It blocks "cheapest", "best price", "official site", «أرخص», «الموقع الرسمي» and similar claims, ignoring case and hamza spelling.

### A5. A bug in PR #43 code that you prefer to fix rather than revert

Fix it in place and add one regression check to `tests/audit.js`, in the same style as the existing ones. Use the Tier B patch for the same area (§3) as a map of exactly which lines PR #43 changed.

## 3. Tier B: targeted revert patches (security fixes are kept)

**What each patch is:** a **code-only** diff (no `?v=` bump and no CSP hash) made from the PR #43 diff (`875f240..700ce63`), with a short header. `rollback/finish-branch.sh` adds the version bumps and hashes afterwards. Because of that, the patches apply alone or stacked, in any combination.

**How they were checked:**
- **Apply:** every patch passes `git apply --check` alone on `700ce63`, and all 7 applied in sequence give exactly the union of the per-branch code (`logs/patches/apply_check.txt`). All 7 applied together with `git apply --3way` in a scratch worktree (`trees/_stack_all_test`), followed by `finish-branch.sh`, pass csp 53/53 and wording 797/797 (`logs/patches/stack_all_finish.txt`). The browser suites were run on each patch alone, not on the stack.
- **Pure partial revert** (`scripts/verify_patches.py`, output `logs/patches/verify_patches.txt`): every line a patch removes was added by PR #43, every line it adds existed in `875f240`, and on every branch the security markers are still present:
  - `nullMap`, `S22_CITY` null map, `setPrototypeOf(…, null)`;
  - the `error` listener and the submit listeners;
  - `textContent` in `polish.js`;
  - no `'unsafe-inline'`, and the referrer meta on all 5 pages.
  Result: **ALL OK** for the 7 patches.

**Apply one or more patches:**

```bash
git fetch origin && git switch -c rollback/<name> origin/main
git apply --3way /home/claude/post_2026-12-14/E1/rollback/<patch>.patch      # repeat for each patch you want
bash /home/claude/post_2026-12-14/E1/rollback/finish-branch.sh             # ?v= bump + CSP hashes + csp/wording
git add -A && git commit -m "Revert <behaviour> from PR #43 (security fixes kept)"
# then as in §2: push (lead), PR, `tests`, owner approval, squash or rebase merge, verify (§6)
```

**Test method.** Each tested branch is a local commit on `rollback/<name>` in `E1/repo`, made from `700ce63` + patch + `finish-branch.sh` (`?v=20261214r`). It was tested from its own worktree `trees/<name>` with the relevant suites under the shared lock: outputs in `logs/rollback_suites/<name>/`, driver `scripts/run_rollback_suites_one_lock.sh`.

The whole run was one hold of the lock, 05:35:37–06:01:54Z on 15 Dec. Per-run output is in `logs/rollback_suites/<name>/`, and `logs/rollback_suites/SUMMARY.txt` lists every FAIL line. In every row below, **all other checks and suites passed**, including `csp` 53/53 and `wording` 797/797 on every branch.

| # | Patch file | Reverts | Files | Behaviour after revert | Expected `audit.js` failures (written before the run) | Measured on its branch |
|---|---|---|---|---|---|---|
| b1 | `b1-hotel-renames.patch` | D-02, D-03, D-05 and the V-D-N1 migration | `hotels-more.js`, `hotel-ids.js`, `keep.js` | "Laico Tunis", "The Table Bay Hotel", "Loews Santa Monica Beach Hotel" come back, and saved items are not migrated. Expedia IDs are unchanged | V-D-N1 (1) | audit **39/39**, storage 25/25, destinations 164 cities + 48 deals BAD 0. **V-D-N1 did not fail** (see note 1). Old names confirmed in Chrome (`logs/patches/b1-hotel-renames.behaviour.txt`) |
| b2 | `b2-mytrips-outside-links.patch` | A-05 (the part that changed behaviour: the `fromOutside`/`autoOpen` rule) | `results.html` (inline, so the hash changes) | A hotel link from outside NUZUL is saved in "My trips" as soon as its sheet opens | A-05 "no My trips entry without a click" (1) | audit **38/39**: only that A-05 check fails. The other 4 A-05 checks pass. storage 25/25 |
| b3 | `b3-search-two-pass.patch` | D-06 two-pass hotel search (null maps kept) | `search.js` | "La" or "KL" inside a hotel name is read as the city again | none in `audit.js` | audit 39/39. search **58/61**: "Shangri-La hotel Jeddah", "La Mamounia Marrakech" and "Shangri-La KL" now fail. `constructor`, `__proto__` and `toString` still pass (A-01 kept) |
| b4 | `b4-business-parser.patch` | B-04, B-05, B-20 | `business-parser.js` | One city per line, a city named twice, and an impossible date are handled as on 8 Dec | B-04 ×2, B-05 ×1, B-20 ×1 | audit **31/39**: B-04 ×2, B-05 ×4 and B-20 impossible date ×2 fail (both checks loop over several sentences). The real leap day passes. probes 36/36 |
| b5 | `b5-pull-to-refresh-guard.patch` | B-02 | `ptr.js` | Dragging down inside the dates or guests panel reloads the page again | B-02 swipe ×3 (handle, title, calendar) | audit **36/39**: B-02 ×3 fail. "Pulling down … still refreshes" passes. functional 80/80 |
| b6 | `b6-deal-date-shift.patch` | B-01 = C-01 = D-01 (D-17 "Medina" kept) | `home.js` | Deal cards send their stored dates, even past ones | C-01 ×2 (both clocks) | audit **37/39**: C-01 ×2 fail. D-17 ×2 pass. destinations BAD 0 |
| b7 | `b7-30-night-note.patch` | R #18 note | `results.html` (inline, so the hash changes) | Past trips longer than 30 nights show the plain "same nights" note (still moved and capped at 30) | none (no automated check covers the note) | audit 39/39, timezones 135/135. In Chrome, a 50-night past stay shows "…the same nights from tomorrow…" on b7 and "…30 nights from tomorrow (your trip was longer)…" on the release, with dates 2026-12-16..2027-01-15 on both (`logs/patches/b7-30-night-note.behaviour.txt`) |

**Note 1 (b1, and a test gap).**
- V-D-N1 seeds a favourite under the **old** name «فندق تيبل باي». After b1 the list uses the old name again, so the favourite still shows. The check's pattern `/InterContinental Table Bay|تيبل باي/` also matches the old Arabic name.
- So `audit.js` cannot see this revert. The names were checked in Chrome instead.
- **Side effect of b1:** a favourite or trip saved under a **new** name between 14 Dec and the revert would no longer match its hotel card, because there is no reverse migration. The data stays in the visitor's browser. If that matters, add the reverse pairs to `RENAMED` in `keep.js` as a forward fix (A3).

**What Tier B never reintroduces:** A-01, A-02, A-07, A-10 and the other fixes not listed in the row you apply (privacy text, disclosure, licences, the other data fixes, the language and Back fixes, B-11/B-12/N2, C-08 and more).

**Combining patches:** applying several patches reverts exactly the union of their rows. b2 and b7 both edit `results.html`, in different places, so run `finish-branch.sh` once after the last patch.

## 4. Tier C: full revert to 875f240 (last resort)

### 4.1 The branch

- **Branch:** `rollback/full-to-875f240` in `E1/repo`, commit `726f175`, parent `700ce63`. It is **one** commit created with `git revert --no-commit 875f240..700ce63` (this reverts 700ce63, 8afd9be, d5d4bc9 and dc82ce0) followed by one commit.
- **Patch:** `rollback/c-full-revert-to-875f240.patch` (`git format-patch`, 1,492 lines).
- **Tree check:** `git rev-parse rollback/full-to-875f240^{tree}` = `35357d04ec2fd7723b3ced136db7fefec03a00d7` = `git rev-parse 875f240^{tree}`, and `git diff --quiet 875f240 rollback/full-to-875f240` is empty. There are 0 merge commits, so the history stays linear.
- **Published effect:** exactly the 18 published files that PR #43 changed go back (`logs/published_diff_875f240_700ce63.txt`):
  - `404.html`, `business-parser.js`, `business.js`, `fonts/OFL.txt`, `guide.html`, `guide.js`, `home.js`, `hotel-ids.js`, `hotels-more.js`, `index.html`, `keep.js`, `partners.js`, `polish.js`, `privacy.html`, `ptr.js`, `results.html`, `search.js`, `signature.js`.
  - No published file is added or removed.

**To use it (lead and owner only):**

```bash
git fetch origin
git switch -c rollback/full-to-875f240 origin/main      # main must still be 700ce63, see below
git revert --no-commit 875f240..700ce63 && git commit -m "Revert PR #43 (875f240..700ce63): full rollback to 875f240"
test "$(git rev-parse HEAD^{tree})" = 35357d04ec2fd7723b3ced136db7fefec03a00d7 && echo "tree = 875f240"
git push -u origin rollback/full-to-875f240            # lead only
gh pr create --base main --head rollback/full-to-875f240 --title "Full rollback to 875f240 (owner-approved)" --body "<reason; the §4.3 list accepted by the owner>"
```

Alternatively, `git am` the patch file. GitHub's "Revert" button on PR #43 also opens a revert PR. GitHub's documentation describes it as reverting "the merge commit" and does not say how a **rebase** merge is handled, so prefer the verified branch.

**If `main` has moved past `700ce63`:**
- The same command still reverts only PR #43's four commits. The later commits stay, so the tree will **not** equal `875f240` any more; check `git diff 875f240 HEAD --stat`.
- Conflicts are possible.
- The strict check means: rebase onto the new `main`, push the branch, and let CI run again.

### 4.2 It passes the ruleset without changing it

- **The `tests` check is still produced.** `base/.github/workflows/tests.yml` (the version the revert restores) still defines the job `tests:` with `name: tests`, `if: always()` and `needs: suite`, on `pull_request` to `main`. The file on the revert branch is byte-identical to `base/.github/workflows/tests.yml` (checked with `cmp`).
- **The PR's own workflow file runs.** For `pull_request`, `GITHUB_SHA` is the PR's merge commit ([GitHub Docs: events that trigger workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)), so the PR's version of the workflow is used. This is shown by PR #43 itself: the 3 suites it added to `tests.yml` (`csp`, `audit`, `visitors`) ran on its PR (`logs/gh/checkruns_574c937.json`), while `main` still had the 11-suite file.
- **This exact tree has already passed the required check.** Commit `74b027e` has the **same tree** `35357d04…` as `875f240` (`git rev-parse 74b027e^{tree}`). Its PR run 48163894566 (8 Dec, 540 s) produced the check-run `tests` = success from GitHub Actions (app 15368) (`logs/gh/checkruns_74b027e.json`).
- **The workflow does not trigger on a merge conflict:** GitHub skips `pull_request` workflows when the PR has a merge conflict (same docs page). A revert PR made from current `main` has none.
- **Coverage drops:** with the revert, CI runs the 11 base suites. `csp`, `audit` and `visitors` leave CI, and `wording.js` loses its second layer.

### 4.3 What Tier C reintroduces (the owner must accept all of it)

**Security** (this violates the "no reintroduced vulnerability" rule unless the owner explicitly accepts it):

| Finding | What comes back |
|---|---|
| **A-02** | `'unsafe-inline'` in `script-src` on every page; inline `onsubmit`/`onerror` handlers; the beacon host in the guide and 404 CSP |
| **A-01** | A crafted link such as `results.html?d=constructor` or `__proto__` crashes the results page |
| **A-07** | No explicit referrer policy |
| **A-10** | `polish.js` writes text back as HTML |
| **A-05 (part)** | A hotel link from outside NUZUL writes "My trips" without a booking tap |

**Behaviour:**
- B-01 = C-01 = D-01: past dates in deal links. D-17: "Madinah" sent to Hotels.com.
- B-02: pull-to-refresh wipes the search from inside the panels.
- B-03, B-04, B-05, B-18, B-20: business requests.
- B-06, B-08: keyboard city cards and the luxury rail without dates.
- B-09, B-10: language switch loses `#search` and gives a mixed language after Back.
- B-11, B-12, N2: impossible dates, "1 adults", more rooms than adults.
- D-06, D-07, D-08: search.
- C-08: Stay22 Mecca/Medina address.
- C-14: the dead booking.com builder returns.

**Content and data:**
- The old, incomplete privacy text: C-02, A-08, B-13, C-11, C-07 (part).
- No commission line under the booking buttons, and the Arabic disclosure without «إضافية».
- C-10, C-13, D-18: licence links, the Tajawal notice, the `bt_colosseum` label.
- D-02, D-03, D-05: old hotel names. D-09: Cancun hurricane season. D-10: Mena House label. D-12: Grindelwald and Lauterbrunnen. N1: migration of saved names.

**Measured on 15 Dec, under the lock.** The release's own `tests/audit.js` and `tests/csp.js` were run against an export of the revert tree (`trees/full-revert-with-release-audit/`), and three base suites against the revert branch itself.

| Run | Result |
|---|---|
| Release `audit.js` on the revert tree (`logs/rollback_suites/c-full-revert-release-audit/audit.txt`) | **9/39 pass, 30 fail**, which is the "30 of 39 fail on 875f240" stated in the deep-audit report |
| Release `csp.js` on the revert tree (same folder, `csp.txt`) | **33/47 pass, 14 fail**: `'unsafe-inline'` in `script-src` on all 5 pages; inline scripts without hashes on index (2), results (3) and guide (1); `onsubmit=` on the index and results forms; `onerror="…"` built as text in results. That is A-02, back |
| Base suites on `rollback/full-to-875f240` (`726f175`; `logs/rollback_suites/c-full-revert-base-suites/`) | wording **577/577**, search **51/51**, functional **80/80**. These are the base suites, which pass on the base tree. The PR's `tests` check would run 11 such suites |

The 30 failing checks are:
- **A-01 ×6:** `d=` `constructor`, `__proto__`, `toString`, `hasOwnProperty` and `valueOf` each crash with "Cannot read properties of undefined (reading 'ar')"; typing "constructor" on the home page builds `d=undefined`.
- **A-02 ×1:** the broken-photo fallback.
- **A-05 ×1:** "My trips" is written without a booking tap.
- **B-02 ×3, B-03, B-04 ×2, B-05 ×4, B-06, B-08, B-09, B-10, B-11, B-12, B-20 ×2, N2.**
- **C-01 ×2, D-17 ×1** (2027-01-20 clock).

The 9 checks that pass do so because they test behaviour that already worked on `875f240`, such as "the sheet opens by itself" and "pull still refreshes", or because the old CSP allows everything ("no CSP violation").

## 5. Re-running an old "pages build and deployment" run: researched, NOT tried

**Facts (sources read on 15 Dec 2026):**
- **A re-run uses the original commit.** "Re-runs use the same `GITHUB_SHA` (commit SHA) and `GITHUB_REF` (git ref) of the original event." Re-running run **48170866109** (head `875f240`, 8 Dec 21:56Z) would therefore build and deploy `875f240` again. ([GitHub Docs: Re-run workflows and jobs](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs))
- **It has a time limit.** A run can be re-run "up to 30 days after its initial run", at most 50 times (same page). For run 48170866109 that window ends around 2027-01-07 21:56Z.
- **It runs as the original actor.** "Re-runs use the privileges of the actor who initially triggered the workflow", and "people with write permissions to a repository can re-run workflows" (same page).
- **GitHub Pages documents re-running.** Every Pages deployment runs as a GitHub Actions workflow run, and after a build error you can re-run that workflow (the Pages docs link to the re-run page). Pushes to the publishing branch publish automatically. ([GitHub Docs: Configuring a publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site))
- **Artifacts expire after a day by default.** `actions/upload-pages-artifact` has `retention-days` default `1` and artifact name `github-pages` ([actions/upload-pages-artifact](https://github.com/actions/upload-pages-artifact)). `actions/deploy-pages` deploys an artifact uploaded earlier, in the same job or an earlier one ([actions/deploy-pages](https://github.com/actions/deploy-pages)).
  - *Inference, not tested:* re-running only the `deploy` job of an 8 Dec run would find no artifact. Re-running all jobs rebuilds from `875f240`.

**What it would mean:**
- **The site and `main` disagree.** The live site would be `875f240` while `main` stays `700ce63`. Every hash comparison against `main` would fail, and the repository would no longer describe the site.
- **No review, no tests.** There is no PR and no `tests` check: `protect-main` governs updates to the branch, not deployments.
- **It does not last.** The next merge to `main` triggers a new Pages build of `main` and silently undoes it.
- **It reintroduces everything in §4.3**, security included.
- **The team may not do it.** Deploying is outside every agent's brief; it would be an owner-only emergency action. **Recommendation: do not use it. Use Tier C, which is just as fast (§7) and stays reviewed and tested.**

## 6. Verification after any merge (forward fix or rollback)

**V1. A new Pages run succeeded for the new `main` commit:**

```bash
gh api repos/ALQASAILI-wareeth/nuzul/branches/main --jq '.commit.sha + " " + .commit.commit.tree.sha'
gh api "repos/ALQASAILI-wareeth/nuzul/actions/workflows/418637428/runs?per_page=3" --jq '.workflow_runs[] | "\(.id) \(.head_sha[0:7]) \(.status) \(.conclusion) \(.run_started_at) \(.updated_at)"'
```

**V2. Every published file is live byte for byte** (GET, at most 4 at a time, cache-busting; it takes about 15 s):

```bash
mkdir -p /tmp/nz-new && git -C E1/repo fetch origin && git -C E1/repo archive origin/main | tar -x -C /tmp/nz-new
python3 -I E1/scripts/published_set.py /tmp/nz-new /tmp/nz-new.set.json
NZ_REF=/tmp/nz-new NZ_SET=/tmp/nz-new.set.json python3 -I E1/scripts/live_fetch.py recheck   # expect: matches N, non-matching 0
```

Right after the deploy, the CDN can serve old copies for up to 600 s to requests without the cache-busting query. The script always busts the cache.

**V3. Excluded paths are still 404:** `python3 -I E1/scripts/live_fetch.py excluded` (with `NZ_SET`).

**V4. Live smoke test in Chrome:**
- `HTTPS_PROXY=<session proxy> node E1/scripts/live_smoke.js <out-dir>` loads 40 pages, with only the site and Wikipedia/Wikimedia allowed.
- Use `COMBOS=ar-mobile,en-desktop` for 20 loads.
- Expect 0 CSP violations, 0 page errors and 0 failed same-origin requests.
- Use the proxy in `HTTPS_PROXY`: the brief's port 36401 changed after a session restart.

**V5. Behaviour you reverted or fixed:** `SUITES="audit <relevant>" … tests/run-all.sh` on a local copy of the new `main`, under the lock. Expect only the failures listed for the applied patches.

## 7. Time to recover

| Step | Measured | Source |
|---|---|---|
| Prepare the branch | Tier B: about 1 min (`git apply` + `finish-branch.sh`: csp and wording take seconds). Tier C: about 1 min (one `git revert`) | this work |
| Local suite check (optional, before the PR) | audit plus 1–2 suites took **125–258 s per branch** (b6 125 s … b1 258 s), plus the wait for the shared lock (28 min on 15 Dec) | `logs/rollback_suites/*/_run.txt`, `logs/rollback_suites/_one_lock.txt` |
| CI, current 14-suite workflow (Tier A/B PRs) | **521 s, 525 s, 527 s** (the three PR #43 runs). Critical path is `suite (signature)` at 511 s; `tests` finishes about 4 s later | `logs/gh/tests_runs.json`, `logs/gh/checkruns_574c937.json` |
| CI, base 11-suite workflow (Tier C PR) | 513–546 s for the PR runs of 5–8 Dec; **540 s** for the identical tree (`74b027e`) | `logs/gh/tests_runs.json` |
| Strict "up to date" re-run | +about 9 min each time `main` moves while the PR is open | ruleset |
| Merge | Manual (owner); seconds once approved | — |
| Pages build and deploy | **39–74 s, median 46 s** (last 30 runs); 44 s for `700ce63` | `logs/gh/pages_runs.json` |
| CDN and browser cache | `cache-control: max-age=600` on every file: **up to 10 min** before every visitor has the new bytes | `logs/headers_by_type.txt` |
| **Total, ready branch to all visitors** | Tier B or C: about 1 + 9 + 1 + (0–10) = **about 11–21 min**, plus owner and review time. Tier A: the time to write the fix plus the same 11–21 min | |

The Pages re-run (§5) would save only the about 9 min of CI, and loses review, tests and permanence, so it is not worth it.

## 8. Files and branches

**Patches:**
- `rollback/b1-hotel-renames.patch` … `rollback/b7-30-night-note.patch`: code only, each with a header.
- `rollback/finish-branch.sh`: `?v=` bump, CSP hashes, csp and wording checks.
- `rollback/c-full-revert-to-875f240.patch`.

**Local branches in `E1/repo`** (never pushed; the push URL is set to `DISABLED--E1-never-pushes`):
- `rollback/b1-hotel-renames` (ad7472d)
- `rollback/b2-mytrips-outside-links` (68602c1)
- `rollback/b3-search-two-pass` (b96c8b6)
- `rollback/b4-business-parser` (7bb6fe9)
- `rollback/b5-pull-to-refresh-guard` (1b0a252)
- `rollback/b6-deal-date-shift` (4afd875)
- `rollback/b7-30-night-note` (69c9711)
- `rollback/full-to-875f240` (726f175)

Worktrees are in `trees/`. `trees/full-revert-with-release-audit/` is an export of the full revert plus the release's `audit.js` and `csp.js`.

**Scripts:**
- `scripts/make_revert_edits.py`: the exact edits.
- `scripts/build_patch_branch.sh`
- `scripts/verify_patches.py`
- `scripts/run_rollback_suites_one_lock.sh`
- `scripts/published_set.py`
- `scripts/live_fetch.py`
- `scripts/live_smoke.js`

**Logs:**
- `logs/patches/`: the finish output per patch, and the patch verification.
- `logs/rollback_suites/`: suite outputs.
- `logs/gh/`: GitHub API evidence.

**Re-check that the patches apply** (read-only, uses a temporary index):

```bash
cd E1/repo && export GIT_INDEX_FILE=/tmp/idx && git read-tree 700ce63 && for p in ../rollback/b*.patch; do git apply --cached --check "$p" && echo "OK $p"; done; unset GIT_INDEX_FILE
```

## 9. Not verified, and limits

- **Nothing was executed against GitHub.** No branch was pushed, no PR was opened, and nothing was merged or deployed. So the full path (CI on GitHub, merge, Pages) was not exercised for any tier. The timings in §7 come from earlier real runs.
- **Stacked patches:** the browser suites ran on each patch alone, not on all 7 together. Together, only `csp` and `wording` were run.
- **Tier C:** only 3 of the 11 base suites (wording, search, functional) and the release's `audit`/`csp` were run on the revert. The identical tree passed all 11 in CI on 8 Dec (`74b027e`).
- **Not tried:** the Pages re-run (§5), and GitHub's "Revert" button for a rebase-merged PR. The artifact-expiry point is an inference from the action defaults.
- **Pages API not readable:** `repos/…/pages` is refused by the session proxy (HTTP 403), so the Pages source settings were not read. The deploy chain is shown by the `dynamic` Pages runs and the `github-pages` deployments.
- **One invalid check, kept for the record.** My first b1 name check talked to a leftover local server from the b7 check, so it compared the release with b7. It is kept as `logs/patches/b1-hotel-renames.behaviour.INVALID-port-8904-was-b7-tree.txt`. The check was repeated against the right trees (`logs/patches/b1-hotel-renames.behaviour.txt`), and the leftover servers were stopped.
