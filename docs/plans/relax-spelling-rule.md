# Plan: relax the spelling part of the merge rules

## What Sean asked for

"relax the spelling rule": the part of rule 3 in the repo's guidelines (the rules for when the team may merge a Renovate pull request) that needs both Check Spelling runs to pass.

## What we found

- **Rule 3 can't be met as written.** The spelling check runs twice on a pull request: once when the branch is pushed, and once for the pull request itself. The push run is set to step aside when a pull request is already open for the branch, and Renovate opens its pull request seconds after pushing. So on every Renovate pull request the push run reports success without checking anything (its log shows every spelling step skipped). Read strictly, "both runs passed" is never true. Found on 2026-12-07 while checking the 11 open Renovate pull requests (#144 to #155).
- **The pull request's own run is the one that really checks.** On #144, #145 and #146 it scanned the whole repository and passed.
- **A separate problem:** since about 2026-12-03 the pull request's own spelling run, and the labeling workflow, don't start at all on new pull requests ("startup failure"). The pull request page doesn't show these runs, so the checks there look green. Most likely an Actions setting; this job doesn't change that, and until it's fixed no pull request gets a real spelling check after it is opened.

## What we'll change

1. **Rule 3 in the repo's guidelines.** Replace "including both **Check Spelling** runs" with this:
   - At least one Check Spelling run checked the pull request's latest commit and passed.
   - A run that stepped aside without checking (its log shows the spelling steps skipped) doesn't count, and neither does a run that never started.
   - Usually the pull request's own run is the one that checks, since Renovate opens its pull request right after pushing.
   - How to see it: list every run for the commit, because the pull request page leaves out runs that never started, and read the spelling run's log. The rule gives the two commands for this.

   The rest of rule 3 stays as it is. So does the rest of the merge rules, including that only the owner merges the team's own pull requests.
   **Checked by:** reading the new rule against #144 (its pull request run checked and passed, so it meets the new rule) and against #155 (no run checked, so it still doesn't). The commands in the rule have to give those answers when run as written.
2. **Spelling of this change.** Every new word in the change and the notes is checked against the spelling check's word lists before it's pushed. After this pull request is opened, GitHub won't check its spelling (the problem above).
   **Checked by:** a word-by-word check against `.github/actions/spelling/expect.txt` and the check's dictionaries; any new word is added to `expect.txt` in the same pull request.
3. **Job notes:** decisions log, pass map and roadmap in `docs/` (the roadmap gets the startup failure as an open item for the owner).

## Who's on it

Engineer (the rule change), QA (the two example pull requests and the word check), Security Officer and Auditor (whether the looser rule still keeps the spelling check meaningful), a second security review from another reviewer (the rule decides when dependency updates may be merged), and a plain-English check before the final approval. No Researcher and no plan check: the change is a few lines and the facts were checked on 2026-12-07.

## Risks

- **Looser in one way only.** The rule still needs a real, passing spelling check of the latest commit. It no longer needs two, one of which never checks anything for Renovate.
- **While pull request runs don't start, no Renovate pull request can meet the rule** (none gets a real check). That's the separate problem above, for the owner.
- **The review in #156 says #144 to #146 fail rule 3.** Under the new rule they'd meet it. #156 isn't merged; it needs a follow-up anyway (three words its last commit added aren't in the word lists), and that follow-up can bring it in line.

## Out of scope

- Fixing why pull request runs don't start, and any change to the spelling or labeling workflows or repository settings.
- Merging any Renovate pull request (the protection rules on `master` need the owner's approval on each one).
- The guidelines' out-of-date line "`master` has no required checks set".
