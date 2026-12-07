# Review of two major updates, and the order for the open pull requests (2026-12-07)

Sean asked: "work the open PRs". Renovate has 11 pull requests open: #144, #145, #146, #147, #149, #150, #151, #152, #153, #154 and #155. Two are major updates: #149 (`dprint`) and #153 (`puppeteer`).

The repo's guidelines let a major update in only when a review here names the pull request and recommends the exact version. This is that review. It also gives the order for all 11, and reports a problem with the spelling check that blocks eight of them.

**How each was checked:** the run tried each update in a scratch copy at the pull request's latest commit, read the release notes and checked every place the project uses the package. For `puppeteer` it also built the Docker image and ran the tests in it. Nothing in the repository was changed, and no Renovate pull request was touched.

## Recommendations

| PR | Package | From → to | Package verdict | Can the PR be merged today? |
|---|---|---|---|---|
| #149 | `dprint` | 0.65.0 → **0.66.1** | Take as is | **No**: its spelling run never started (see below) |
| #153 | `puppeteer` and `puppeteer-core` | 25.19.0 → **26.0.0** | Take as is | **No**: its spelling run never started (see below) |

Both versions are more than 3 days old. Each package's integrity hash matches the registry. Neither adds or changes an install script. npm's warning count stays at 28 with either one.

**What was tested:**

- #149 at commit `b5f37140cfb0dff4e4798154ded6e8e02ac20638`. Its lock file installs `dprint` 0.66.1.
- #153 at commit `889ad87e7fc6e13c2056fbb54d8f36ba435428aa`. Its lock file installs `puppeteer` 26.0.0 and `puppeteer-core` 26.0.0.
- Both were checked again just before this review was written (2026-12-07, 17:20 UTC). Neither had changed.

**These recommendations hold only for the versions named.** If Renovate later updates #149 or #153 to another version, repeat the affected checks before merging it. `dprint` 0.66.2 came out on 2026-12-06, so Renovate may move #149 soon.

The package verdict and the merge question are separate. The packages are fine. The pull requests can't be merged yet, because one of their required checks didn't run.

## The spelling check doesn't start on new pull requests

The repo's guidelines need both **Check Spelling** runs to pass: the one started by the push and the one started by the pull request. A check that didn't run counts as not passed.

- **What happens:** on eight pull requests the pull request's spelling run never started. GitHub records it as a "startup failure" and says: "This run likely failed because of a workflow file issue." The labeling workflow fails the same way. These are the only two workflows that start on the `pull_request_target` event.
- **It doesn't show:** the pull request page leaves these runs out, so every check looks green.
- **When it began:** the last good run was on #146 (2026-12-01, 20:29 UTC). The first failure was on #147 (2026-12-03, 19:53 UTC). `master` and its workflows haven't changed since 2026-11-29, so the cause is most likely outside the repository's files, such as an Actions setting.
- **The push run doesn't make up for it:** when a pull request is open for the branch, the push run steps aside. Its log says "check-spelling should run there" and it scans nothing. Renovate opens its pull request seconds after pushing, so this happens every time. It is green on all 11 pull requests and scanned on none of them.
- **So:** the latest changes in these eight pull requests haven't been spell-checked. On #144, #145 and #146 the pull request's run did start and did scan 693 files.

| PR | Pull request spelling run | Result | Push spelling run | Result |
|---|---|---|---|---|
| #144 | 46342206975 | passed, scanned | 46342199823 | green, stepped aside |
| #145 | 46524835728 | passed, scanned | 46524822377 | green, stepped aside |
| #146 | 46738327910 | passed, scanned | 46738308389 | green, stepped aside |
| #147 | 47189938917 | never started | 47189921505 | green, stepped aside |
| #149 | 47436128079 | never started | 47436122360 | green, stepped aside |
| #150 | 47381098617 | never started | 47381082574 | green, stepped aside |
| #151 | 47489316837 | never started | 47489306583 | green, stepped aside |
| #152 | 47489334829 | never started | 47489326872 | green, stepped aside |
| #153 | 47508639107 | never started | 47508632834 | green, stepped aside |
| #154 | 47805909622 | never started | 47805898850 | green, stepped aside |
| #155 | 47805944465 | never started | 47805929933 | green, stepped aside |

**For Sean:** the run can't read the repository's Actions settings and may not change settings or workflows. Finding the cause is yours. Until it is fixed, no new or updated pull request can meet the merge rules, because each one needs that spelling run again after every merge.

## Where the 11 pull requests stand

All 11 are really Renovate's: one verified commit each, on a `renovate/` branch in this repository. Every check that ran has passed. None has an open review thread. Nothing was merged into `master` since their checks ran. Every version is at least 3 days old. Each one still needs Sean's approval, which the ruleset asks for.

| PR | Update | Kind | Merge rules |
|---|---|---|---|
| #144 | `@octokit/graphql` 9.0.5 → 9.0.6 | patch, lock file only | all six met |
| #145 | `eslint` 10.15.0 → 10.16.0 | minor, lock file only | all six met |
| #146 | `sharp` 0.35.5 → 0.35.6 | patch, lock file only | all six met |
| #147 | `marked` 18.3.0 → 18.4.0 | minor, lock file only | spelling run never started |
| #150 | `globals` 17.14.0 → 17.15.0 | minor, lock file only | spelling run never started |
| #154 | `minimatch` 11.0.9 → 11.0.10 | security patch, lock file only | spelling run never started |
| #155 | `axios` 1.21.1 → 1.22.0 | minor, lock file only | spelling run never started |
| #151 | the spelling check's action, v0.0.26 → v0.0.27 | changes a workflow | Sean merges it; spelling run never started |
| #152 | the Node setup action, v7.1.0 → v7.2.0 | changes a workflow | Sean merges it; spelling run never started |
| #149 | `dprint` 0.65.0 → 0.66.1 | major | needs this review on `master`; spelling run never started |
| #153 | `puppeteer` 25.19.0 → 26.0.0 | major | needs this review on `master`; spelling run never started |

## Order

Renovate's pull requests share `package-lock.json`. After every merge into `master`, the next one must be updated by Renovate and pass its checks again before it is merged.

1. **First, Sean looks into why the pull request spelling runs don't start.** Every pull request needs that run again after the next merge anyway.
2. **This review's pull request.** Once it is on `master`, #149 and #153 can qualify.
3. **#154 first** (it is a security fix), **then #144, #145, #146, #147, #150 and #155**, one at a time. Each waits for Renovate to update it and for its checks to pass again, including both spelling runs.
4. **#151 and #152:** they change workflows, so they are Sean's call.
5. **#149 and #153:** as this review says, and only at the versions named above. Each also waits for Renovate's update and for its checks.

## Each update

### #149 `dprint` 0.66.1: take as is

- **Use:** a formatter, as a development dependency. Its settings are in `.github/config/dprint.json`. No workflow runs it. `CONTRIBUTING.md` says a CI check is planned. Two source files carry a `dprint-ignore` comment.
- **Release notes, 0.66.0 and 0.66.1:** faster runs, a new place and format for its cache, new environment variables that limit what it downloads, and a safer self-upgrade. The one breaking change renames an editor setting, which the project doesn't use. The formatting rules come from a separate plugin that the settings file pins. #149 doesn't change it.
- **Format check, both versions:** the same result.
  - Called with the settings file where it is, both versions stop with "No files found". The file's patterns are read from its own folder. This is the same before and after.
  - With the settings file copied to the top folder, both versions check the same 204 files and report the same 26 as not formatted. The changes they would make are identical.
  - The roadmap says six files aren't formatted. Today it is 26, with either version. That note is out of date; it isn't an effect of this update.
- **Supply chain:** the hash of 0.66.1 matches the registry, and so does the hash of its Linux program package. Both versions run the same install script, byte for byte. npm's warning count is 28 before and after.

### #153 `puppeteer` 26.0.0: take as is

- **Use:** the browser that draws every picture. `source/app/metrics/utils.mjs` starts it and makes the PDF, the resized picture, the screenshots and the animations. Nine more places open pages: the insights page in `source/app/metrics/index.mjs` and the plugins `achievements`, `music`, `skyline`, `starlists`, `support`, `topics`, `16personalities` and `screenshot`.
- **Breaking changes in `puppeteer-core` 26.0.0, checked against every browser call under `source/`:**
  - **Clicks** now scroll to the element and fail if something covers it. The project never clicks, taps or hovers.
  - **Keyboard:** holding Shift now gives capital letters for single keys. The project never types or presses keys.
  - **Targets:** the browser's target list and target events now include tab targets. The project never lists targets or pages and doesn't listen for target events. It only opens new pages and closes them.
  - **Extensions:** installing an extension returns a different value. The project installs none.
  - The `puppeteer` package itself only follows `puppeteer-core`.
- **Other fixes that touch calls the project makes:** PDF output no longer changes the options it is given, and it restores the background after a failure. The project calls it without options.
- **Chrome:** `puppeteer` 26.0.0 expects Chrome 158.0.8127.91. The image doesn't download that one (`PUPPETEER_SKIP_DOWNLOAD` is set). It installs the current stable Chrome package and points `PUPPETEER_BROWSER_PATH` at it. The image built today has Chrome 158.0.8127.107, the same major version. Node in the image is 26.14.0; `puppeteer` 26 needs 22.12 or later.
- **Docker image:** built from the commit above without errors. A second image built from `master` (25.19.0, the same Chrome) served as the comparison.
- **PDF and screenshots through the project's own code, in the image:**
  - The PDF helper returns a Buffer that starts with `%PDF` and ends with `%%EOF`: one page, 17091 bytes, the same size as with 25.19.0.
  - The resize helper returns a 480 by 120 PNG and JPEG with the right colors. Both files are byte for byte the same as with 25.19.0. The resized SVG and its hash are the same too.
  - The page calls the plugins make (opening a page, user agent, page size, waiting for an element or a condition, reading values, the screenshot recorder and the animation maker) were run against a local page. Every result is the same as with 25.19.0.
- **Tests in the image, one file at a time:** all 23 test files pass: 477 tests passed, none failed. That includes the two PDF tests (one with the real browser), the four main parts and every plugin test file. 401 were skipped by the test files themselves (cases a template or mode does not support); the community file skipped all 16 of its cases.
- **Not verified:** the plugins that read live sites weren't run against those sites. The tests use stand-ins for them, and the live sites change on their own. The calls they make were checked on a local page, as above.
- **Supply chain:** the hashes of `puppeteer` 26.0.0 and `puppeteer-core` 26.0.0 match the registry. The install script is the same file as in 25.19.0, and the image skips its download. npm's warning count is 28 before and after.
