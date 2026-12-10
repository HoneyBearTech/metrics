# Plan: one pull request for the waiting Renovate updates

## What Sean asked for

"the outstanding PRs, can you merge them? Or stack them for one merge?", then "include 153 too once it's checked"

## What we found

- **The team can't merge them.** The protection rules on `master` need an approval from someone other than the last pusher on every pull request, and the team never approves pull requests. One at a time, that means an approval and a merge from Sean for each, with a fresh round of checks (about half an hour) in between, because they all change `package-lock.json`.
- **All 11 open Renovate pull requests can go into one.** Seven small updates that change only `package-lock.json`, dprint 0.66.1 (cleared "take as is" by the review merged in #158), two workflow updates, and puppeteer 26.0.0 (#153), which goes in only if the live-site check the review asks for passes.
- **The live-site check needs Chrome and a GitHub token.** Chrome runs on this machine inside the app's own container image (the same image the tests use). The token is a read-only one Sean makes for this check, which only reads public data and expires within 7 days. The automation account's own token isn't used, because it can write to other repositories and the code being checked is a new release.
- **Renovate closes its own pull requests** once `master` already has what they propose.

## What we'll change

One pull request, with exactly the versions Renovate proposes:

1. **Seven small updates:** `@octokit/graphql` 9.0.6 (#144), `eslint` 10.16.0 (#145), `sharp` 0.35.6 (#146), `marked` 18.4.0 (#147), `globals` 17.15.0 (#150), `minimatch` 11.0.10 (#154, a security fix) and `axios` 1.22.0 (#155). Only `package-lock.json` changes for these. The lock file is rebuilt with releases up to the date Renovate used, so newer releases (minimatch 11.0.11, dprint 0.66.2 and others) don't slip in.
   **Checked by:** the lock file's changes match Renovate's seven pull requests put together: the same packages move to the same versions, including the helper packages each one brings with it, and nothing unrelated moves. Each named version is at least 3 days old.
2. **dprint 0.66.1** (#149): `package.json` asks for `^0.66.0` and the lock file installs 0.66.1, as in #149. Not 0.66.2, which the review didn't cover.
   **Checked by:** the same comparison with #149.
3. **Two workflow updates:** check-spelling 0.0.26 to 0.0.27 on its three lines in `.github/workflows/spelling.yml` (#151), and setup-node 7.1.0 to 7.2.0 in `.github/workflows/test.yml` (#152, used by the "Lint code" job). Each is pinned to the exact 40-character commit Renovate's pull request uses, not a version tag that can move. Nothing else in the workflows changes.
   **Checked by:** the workflow change is exactly those lines; each commit is the one the release's tag points to; each release is at least 3 days old; and the changes between the two versions are read for anything risky. "Lint code" runs on the new setup-node. The new check-spelling can't run on this pull request: the pull request's spelling run uses `master`'s workflow, and runs started by pushes step aside while a pull request is open. It runs for the first time after the merge, and its first run on `master` is checked then.
4. **puppeteer 26.0.0** (#153), only if the live-site check passes. `package.json` and the lock file change as in #153 (puppeteer and puppeteer-core 26.0.0).
   **The check**, run in the app's container image on this machine, once on `master` and once on this pull request's branch with steps 1 to 4 in place, with the same settings and the same day:
   - the plugins that read live websites are turned on: `music` (with a playlist), `skyline`, `starlists`, `topics`, `16personalities`, `screenshot` and `achievements`. Each section must have content. One exception: if a section is already empty on `master` (the roadmap says 16personalities probably is, because its website changed), it only has to look the same on both;
   - one achievements run where its backup is used (reading its totals from GitHub's search page), shown to read the totals;
   - the browser's console errors and page errors on every page these plugins open are recorded on both runs, and the branch shows none that `master` doesn't.
   The extra code needed to force the backup and record browser errors goes only in a throwaway copy and is never committed. Outputs and logs are kept with the job's notes on this machine, not on GitHub, and the result is added to the review in `docs/reports/2026-12-07-majors-review.md`.
   **If the check fails,** puppeteer 26 is taken out of this pull request again, stays as Renovate's own pull request, and the review records why.
5. **Job notes:** decisions log, pass map and roadmap. New words are checked against the spelling check's word list.

**Checked for the whole pull request:** the repository's lint and its unit tests pass here (one part at a time, as this machine allows), every check named in the repo's guidelines passes on the final commit, and every commit is signed off.

After Sean merges it, Renovate closes #144 to #147 and #149 to #155 (there is no #148) on its next run.

## Who's on it

Engineer, QA, Security Officer and Auditor, a second security review from another reviewer (dependency and workflow updates), a plan check, and a plain-English check before the final approval. No Researcher: the review in `docs/reports/2026-12-07-majors-review.md` already checked every pull request's details and ages and reviewed dprint and puppeteer in depth; the security reviews read the two workflow updates and the small updates' changes.

## Risks

- **One bad update holds up the rest.** If a check fails, the failing update is taken out of this pull request and stays as Renovate's own.
- **Newer releases.** Several packages have newer versions now. This pull request takes only the versions Renovate proposed; Renovate will offer the newer ones afterwards.
- **The workflow updates change how CI runs.** Both are a small step within the same major version, pinned to an exact commit. check-spelling 0.0.27 is only seen working after the merge; if its first run on `master` fails, a follow-up fixes or reverts it.
- **The live-site check depends on outside websites.** A site that is down on the day shows on `master` too, so the comparison still holds; if it doesn't, the check is repeated once.
- **The token.** It reads only public data, expires within 7 days, is kept in one file only Sean's account on this machine can read, and is never printed or committed. Sean can delete it on GitHub once the job is done.

## Out of scope

- Closing Renovate's pull requests by hand, or changing Renovate's settings (for example grouping small updates in future).
- Newer versions than the ones Renovate proposed.
