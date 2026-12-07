# Guidelines for this repository

This is HoneyBearTech's fork of the GitHub profile metrics generator (upstream: lowlighter/metrics, no longer maintained). It carries the fork's own fixes; nothing goes back upstream. Job notes live in `docs/`: `roadmap.md`, `pass-map.md`, `decisions-log.md`, plans in `docs/plans/` and reviews in `docs/reports/`.

## Checks

Every pull request runs these checks: **Lint code**, **Build and test** (the Docker image build plus the full test suite), **Analyze code** and **CodeQL** (code scanning), **Check Spelling** and **DCO sign-off** (every commit except merge commits and Renovate's or Dependabot's carries a `Signed-off-by` line). `master` has no required checks set, so this file names them.

## Merging

The team may merge a pull request from Renovate only when all of these hold. Check them with `gh pr view <number> --json author,baseRefName,headRefName,isCrossRepository,commits,files,statusCheckRollup,body`. Commit signatures: `gh api repos/HoneyBearTech/metrics/pulls/<number>/commits --jq '.[].commit.verification.verified'`.

1. **It is really Renovate's.** The author is `app/renovate`, it targets `master`, the branch is a `renovate/` branch in this repository (not from a fork), and every commit on it was made by Renovate and shows as verified (signed by GitHub). If anyone else pushed to it, the owner merges it.
2. **It changes only `package.json` and `package-lock.json`.** Updates to anything else, such as files under `.github/`, `action.yml`, the `Dockerfile` or `renovate.json`, stay for the owner to merge. So do lock file maintenance, pin, digest and replacement updates.
3. **Its checks have passed on its latest commit.** Every check run named in the Checks section passed. For **Check Spelling**, at least one run checked the latest commit and passed, and no spelling run for that commit failed, was cancelled or is still running (for a run that was re-run, its latest attempt counts). A run that stepped aside without checking doesn't count either way, and neither does a run that never started. Renovate opens its pull request right after pushing, so the run started by the push usually steps aside, and the pull request's own run does the checking. The pull request page leaves out runs that never started, so list every run for the commit (`gh run list -R HoneyBearTech/metrics --commit <sha> --limit 100 --json name,event,status,conclusion,databaseId`; if it lists 100 runs, run it again with a higher `--limit`); a run that never started shows `startup_failure`. Then read the log of each spelling run that passed (`gh run view <id> -R HoneyBearTech/metrics --log`): a run that checked shows a "Spell checking (N) files" line, and one that stepped aside has no such line. Any other check that didn't run counts as not passed. None of its other checks or statuses (including any `renovate/` status, such as Renovate's release-age wait) is failing or still running; only the spelling **Report** jobs may be skipped.
4. **The new version is at least 3 days old.** Every package version the pull request names in its list of changes was published at least 3 days ago (`npm view <package> time`); sub-packages that change only inside `package-lock.json` aren't checked. Renovate's security updates skip its own 3-day wait, so this is checked here. The owner can merge an urgent security fix sooner.
5. **It is a patch or minor update, or a reviewed major.** Decide from the version change in the pull request, not from Renovate's labels. A change of the first number is major, and so is a change of the middle number below 1.0 (for example 0.32 to 0.35). A major update qualifies only when a review on `master` in `docs/reports/` names that pull request and recommends the exact version it now updates to.
6. **One at a time.** No other pull request was merged into `master` since its checks last ran. Renovate's pull requests share `package-lock.json` and Renovate only updates one on its own when it conflicts, so after each merge, tick the next pull request's rebase/retry checkbox in its description (or wait for Renovate to update it), then wait for its checks to pass again.

Merge with squash (`gh pr merge <number> --squash`), the method the repository's recent merges use.

Everything else, including the team's own pull requests, is merged by the owner.
