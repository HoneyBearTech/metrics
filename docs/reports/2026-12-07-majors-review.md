# Review of two major updates, and the order for the open pull requests (2026-12-07)

Updated on 2026-12-07, after #157 changed the merge rules and an Actions policy let the spelling runs start again.

Sean asked: "work the open PRs". Renovate has 11 pull requests open: #144, #145, #146, #147, #149, #150, #151, #152, #153, #154 and #155. Two are major updates: #149 (`dprint`) and #153 (`puppeteer`).

The repo's guidelines let a major update in only when a review here names the pull request and recommends the exact version. This is that review. It also gives the order for all 11, and reports a problem with the spelling check: none of the 11 can be merged today, and on eight of them the change the review looked at wasn't spell-checked at all.

**How each was checked:** the run tried each update in a scratch copy at the pull request's latest commit, read the release notes and checked every place the project uses the package. For `puppeteer` it also built the Docker image and ran the tests in it. Nothing in the repository was changed, and no Renovate pull request was touched.

## Recommendations

| PR | Package | From → to | Package verdict | Can the PR be merged today? |
|---|---|---|---|---|
| #149 | `dprint` | 0.65.0 → **0.66.1** | Take as is | **No**: its spelling run never started (see below) |
| #153 | `puppeteer` and `puppeteer-core` | 25.19.0 → **26.0.0** | Take after a change: a real run of the live-site plugins on the head to be merged | **No**: its spelling run never started (see below). The real run was done on 2026-12-07 in pull request #159 and passed apart from the achievements backup; `16personalities` couldn't be checked against a working page (see its section) |

Both versions are more than 3 days old. Each package's integrity hash matches the registry. Neither adds or changes an install script. npm's warning count stays at 28 with either one.

**What was tested:**

- #149 at commit `b5f37140cfb0dff4e4798154ded6e8e02ac20638`. Its lock file installs `dprint` 0.66.1.
- #153 at commit `889ad87e7fc6e13c2056fbb54d8f36ba435428aa`. Its lock file installs `puppeteer` 26.0.0 and `puppeteer-core` 26.0.0.
- Both were checked again just before this review was written (2026-12-07, 17:20 UTC). Neither had changed.
- Renovate updated both after #157 merged: #149 to `15e954583ed5e2522bd261db4e4c373b95c27036`, which still installs `dprint` 0.66.1, and #153 to `801cbb585b800854abef7da4625add2b2fbf3c21`, which still installs `puppeteer` and `puppeteer-core` 26.0.0. Both verdicts stand.

**These recommendations hold only for the versions named.** Rule 5 of the merge rules lets a major update in only when a review on `master` names the pull request and recommends the exact version it now updates to. If #149 or #153 moves to any other version, this review no longer qualifies it: the checks have to be repeated, and a new or updated review naming that version has to be on `master` before it is merged. `dprint` 0.66.2 came out on 2026-12-06, so Renovate may move #149 soon.

The package verdict and the merge question are separate. Nothing wrong was found in either package. For `puppeteer` the verdict asked for a real run of the live-site plugins, so it isn't "take as is". That check was run on 2026-12-07 in pull request #159 and passed apart from the achievements backup; `16personalities` couldn't be checked against a working page (see its section). Neither pull request can be merged yet, because one of their required checks didn't run.

## The spelling check didn't start on new pull requests

For **Check Spelling**, rule 3 of the repo's guidelines (as changed by #157) needs at least one run that checked the latest commit and passed, and no spelling run that failed, was cancelled or is still running (for a run that was re-run, its latest attempt counts). A run that stepped aside or never started doesn't count either way.

- **What happened:** on eight pull requests the pull request's spelling run never started. GitHub records it as a "startup failure" and says: "This run likely failed because of a workflow file issue." The labeling workflow failed the same way. These are the only two workflows that start on the `pull_request_target` event.
- **It doesn't show:** the pull request page leaves these runs out, so every check looks green.
- **When it began:** the last good run was on #146 (2026-12-01, 20:29 UTC). The first failure was on #147 (2026-12-03, 19:53 UTC).
- **Cause:** a GitHub default, not a change in the repository's files. The error on these runs reads: "GitHub restricts `pull_request_target` on public repositories by default. To allow the event trigger, configure an Actions policy."
- **Fixed:** Sean added a policy that allows it on 2026-12-07, and the runs start again. This was first seen on #158: labeling run 47894539311 succeeded and spelling run 47894539201 started. That spelling run then failed on three words in this review and its plan, which #158 fixes, so it shows red.
- **The push run doesn't make up for it:** when a pull request is open for the branch, the push run steps aside. Its log says "check-spelling should run there" and it scans nothing. Renovate opens its pull request seconds after pushing, so this usually happens. It was green on all 11 pull requests and scanned on none of them. Since #157 the rule no longer needs it to scan.
- **So:** the changes the review looked at in these eight pull requests weren't spell-checked at all.
- **#144, #145 and #146 are different:** their pull request's run did start, scanned 693 files and passed. On the commits checked, they meet the spelling part of rule 3.

The runs on the commits the review checked:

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

**The commits Renovate pushed next weren't checked either:** it updated all 11 after #157 merged, between 18:42 and 18:45 UTC, before the runs started again. On each new commit the pull request's spelling run never started and the push run stepped aside. That includes #144, #145 and #146.

## Where the 11 pull requests stand

All 11 are really Renovate's: one verified commit each, on a `renovate/` branch in this repository. On the commits the review checked (2026-12-07), every check that ran showed as passed. Renovate has pushed new commits since, so whoever merges must look at every check on the head they merge. None has an open review thread. When the review checked them, nothing had been merged into `master` since their checks ran. #157 has been merged since. Every version is at least 3 days old. Each one still needs Sean's approval, which the ruleset asks for.

The table is about the commits the review checked.

| PR | Update | Kind | Merge rules |
|---|---|---|---|
| #144 | `@octokit/graphql` 9.0.5 → 9.0.6 | patch, lock file only | spelling part of rule 3 met: the pull request's run scanned and passed |
| #145 | `eslint` 10.15.0 → 10.16.0 | minor, lock file only | spelling part of rule 3 met: the pull request's run scanned and passed |
| #146 | `sharp` 0.35.5 → 0.35.6 | patch, lock file only | spelling part of rule 3 met: the pull request's run scanned and passed |
| #147 | `marked` 18.3.0 → 18.4.0 | minor, lock file only | checks rule not met: the pull request's spelling run never started, so nothing was scanned |
| #150 | `globals` 17.14.0 → 17.15.0 | minor, lock file only | checks rule not met: the pull request's spelling run never started, so nothing was scanned |
| #154 | `minimatch` 11.0.9 → 11.0.10 | security patch, lock file only | checks rule not met: the pull request's spelling run never started, so nothing was scanned |
| #155 | `axios` 1.21.1 → 1.22.0 | minor, lock file only | checks rule not met: the pull request's spelling run never started, so nothing was scanned |
| #151 | the spelling check's action, v0.0.26 → v0.0.27 | changes a workflow | Sean merges it; spelling run never started |
| #152 | the Node setup action, v7.1.0 → v7.2.0 | changes a workflow | Sean merges it; spelling run never started |
| #149 | `dprint` 0.65.0 → 0.66.1 | major | needs this review on `master`; checks rule not met: spelling run never started |
| #153 | `puppeteer` 25.19.0 → 26.0.0 | major | needs this review on `master`; checks rule not met: spelling run never started |

## Order

Renovate's pull requests share `package-lock.json`. After every merge into `master`, the next one must be updated by Renovate and pass its checks again before it is merged.

1. **Done (2026-12-07): the pull request spelling runs start again,** and #157 settled how the push run counts.
2. **This review's pull request.** Once it is on `master`, #149 and #153 can qualify.
3. **#154 first** (it is a security fix), **then #144, #145, #146, #147, #150 and #155**, one at a time. All seven still need Renovate to update them and their checks to pass again before merging: #157 was merged into `master` after the checks reviewed here ran (rule 6), and the commits pushed next weren't spell-checked.
4. **#151 and #152:** they change workflows, so they are Sean's call.
5. **#149 and #153:** as this review says, and only at the versions named above. Each also waits for Renovate's update and for its checks. The real run of the live-site plugins that #153 needed was run on 2026-12-07 in pull request #159 and passed apart from the achievements backup; `16personalities` couldn't be checked against a working page. Both are described in its section.

## Each update

### #149 `dprint` 0.66.1: take as is

- **Use:** a formatter, as a development dependency. Its settings are in `.github/config/dprint.json`. No workflow runs it. `CONTRIBUTING.md` says a CI check is planned. Two source files carry a `dprint-ignore` comment.
- **Release notes, 0.66.0 and 0.66.1:** faster runs, a new place and format for its cache, new environment variables that limit what it downloads, and a safer self-upgrade. The one breaking change renames an editor setting, which the project doesn't use. The formatting rules come from a separate plugin that the settings file pins. #149 doesn't change it.
- **Format check, both versions:** the same result.
  - Called with the settings file where it is, both versions stop with "No files found". The file's patterns are read from its own folder. This is the same before and after.
  - With the settings file copied to the top folder, both versions check the same 204 files and report the same 26 as not formatted. The changes they would make are identical.
  - The roadmap says six files aren't formatted. Today it is 26, with either version. That note is out of date; it isn't an effect of this update.
- **Supply chain:** the hash of 0.66.1 matches the registry, and so does the hash of its Linux program package. Both versions run the same install script, byte for byte. npm's warning count is 28 before and after.
- **Commands** (from the top folder of a copy at the commit above; `<v>` is `0.65.0`, then `0.66.1`, each installed in its own empty folder outside the copy):

  ```sh
  # Uses and release notes
  grep -rn dprint . --exclude-dir=.git --exclude-dir=node_modules --exclude=package-lock.json
  grep -rn dprint .github/workflows
  gh api repos/dprint/dprint/releases
  # One version per folder, without running its install script
  npm install --ignore-scripts --no-audit --no-fund dprint@<v>
  # Format check with the settings file where it is: both versions say "No files found"
  node <folder>/node_modules/dprint/bin.cjs check --config .github/config/dprint.json
  # Format check with the settings file copied to the top folder (remove the copy afterwards)
  cp .github/config/dprint.json dprint.json
  node <folder>/node_modules/dprint/bin.cjs output-file-paths --config dprint.json --config-discovery=false
  node <folder>/node_modules/dprint/bin.cjs check --config dprint.json --config-discovery=false --incremental=false --list-different
  node <folder>/node_modules/dprint/bin.cjs check --config dprint.json --config-discovery=false --incremental=false --json
  # Integrity hash: compare with the "integrity" value of node_modules/dprint in package-lock.json
  npm view dprint@0.66.1 dist.integrity
  npm view @dprint/linux-x64-glibc@0.66.1 dist.integrity
  # Install script: the same in both versions
  npm view dprint@<v> scripts
  cmp <folder for 0.65.0>/node_modules/dprint/install.cjs <folder for 0.66.1>/node_modules/dprint/install.cjs
  cmp <folder for 0.65.0>/node_modules/dprint/install_api.cjs <folder for 0.66.1>/node_modules/dprint/install_api.cjs
  # Warning count, on master and on the commit above
  npm audit --package-lock-only
  ```

  The three outputs of the second format check (file list, list of unformatted files, changes as JSON) were sorted and compared between the two versions. They are the same.

### #153 `puppeteer` 26.0.0: take after a change (a real run of the live-site plugins on the head to be merged)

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
- **Tests in the image, one file at a time:** all 23 runs ended without an error. 22 test files passed and one, the community file, was skipped whole. 477 tests passed, none failed. That includes the two PDF tests (one with the real browser), the four main parts and every plugin test file. 401 were skipped by the test files themselves (cases a template or mode does not support); the community file skipped all 16 of its cases.
- **Not verified when this section was written, and why the verdict isn't "take as is":** no run had shown that the plugins that read live sites (`achievements`, `music`, `skyline`, `starlists`, `support`, `topics`, `16personalities`, `screenshot`) still get content from those sites with 26.0.0.
  - **What CI covered:** on the tested commit, run 47508638274 passed the Apple Music, Spotify and YouTube Music playlist cases, which open the playlist pages in the browser. The star lists, topics and screenshot cases open live pages too, and passed. These tests only check that the run succeeds, not that the section has tracks or other content: an empty track list passes. `skyline`, `support` and `16personalities` have no cases.
  - **Why it matters:** these plugins wait for real pages to load and read values out of them. If the new version loaded a page differently, a section could come out empty without any error. The first sign would be an empty or failed section in someone's picture.
  - **What was done instead:** the calls they make were run on a local page, as above, with the same results as 25.19.0. That supports the calls. It doesn't replace a real run.
  - **The change to make before taking it:** a real run of the live-site plugins on the head to be merged, once the merge order reaches it. Turn on `music` (with a playlist), `skyline`, `starlists`, `topics`, `16personalities`, `screenshot` and `achievements`. Each of these sections must have content. `support` is left out because it is deprecated: its site has moved. If the run passes, 26.0.0 can be taken with no code change. It passes only with these two as well:
    - **Achievements fallback:** when GitHub's API doesn't give its totals, the plugin reads them from github.com/search in the browser, and fails if it can't. Include one achievements run where this fallback is used (for example forced in a throwaway copy) and show that the totals are read.
    - **Browser errors:** `debug: yes` doesn't show them, because the plugins' pages don't listen for them. Record console errors and uncaught page errors on every page each plugin opens (for example with a temporary listener in a throwaway copy, never committed), on both the head to be merged and `master`, and compare them. The head must show none that `master` doesn't.
- **Supply chain:** the hashes of `puppeteer` 26.0.0 and `puppeteer-core` 26.0.0 match the registry. The install script is the same file as in 25.19.0, and the image skips its download. npm's warning count is 28 before and after.
- **Commands** (from the top folder of a copy at the commit above; the image name is only an example; a second copy at `master` gives the comparison image the same way):

  ```sh
  # Release notes and the calls the project makes
  gh api repos/puppeteer/puppeteer/releases
  grep -rn -i puppeteer source tests Dockerfile package.json
  grep -r -n -i -E '\.click\(|\.tap\(|\.hover\(|keyboard|\.press\(|\.type\(|targets?\(|waitForTarget|\.pages\(|targetcreated|extension' source --include=*.mjs
  # (the only three hits are the launch argument --disable-extensions, twice, and a file extension)
  # Docker image, and the versions in it
  docker build -t metrics:review .
  docker run --rm --entrypoint="" metrics:review google-chrome-stable --version
  docker run --rm --entrypoint="" metrics:review node --version
  docker run --rm --entrypoint="" metrics:review node -p 'require("puppeteer/package.json").version + " " + require("puppeteer-core/package.json").version'
  # PDF and screenshots: put the script below in an empty folder as check.mjs
  docker run --rm --entrypoint="" -v <folder>:/out metrics:review node /out/check.mjs
  head -c 8 <folder>/check.pdf
  file <folder>/check.pdf <folder>/check.png <folder>/check.jpeg
  cmp <folder>/check.png <folder from the master image>/check.png
  cmp <folder>/check.jpeg <folder from the master image>/check.jpeg
  # Tests: one file at a time, one container at a time, for each tests/metrics/*.test.js and tests/plugins/*.test.js
  docker run --rm --entrypoint="" metrics:review npx jest --maxWorkers=1 --verbose tests/plugins/pdf.test.js
  # Integrity hash: compare with the "integrity" values in package-lock.json
  npm view puppeteer@26.0.0 dist.integrity
  npm view puppeteer-core@26.0.0 dist.integrity
  # Install scripts: puppeteer has one, the same file in both versions; puppeteer-core has none
  npm view puppeteer@26.0.0 scripts
  npm view puppeteer-core@26.0.0 scripts
  npm pack puppeteer@25.19.0 puppeteer@26.0.0
  cmp <unpacked 25.19.0>/package/install.mjs <unpacked 26.0.0>/package/install.mjs
  # Warning count, on master and on the commit above
  npm audit --package-lock-only
  ```

  The script, in short form. The one that ran also printed the sizes, the first bytes and two pixel colors, and ran the plugins' page calls on a local page.

  ```js
  import fs from "node:fs"
  import {svg} from "/metrics/source/app/metrics/utils.mjs"
  const pdf = await svg.pdf("# Title\n\nSome *markdown* text", {paddings: "10px"})
  fs.writeFileSync("/out/check.pdf", pdf.rendered)
  const picture = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300"><rect x="0" y="0" width="480" height="120" fill="#ff0000"/><text x="20" y="70" font-size="32" fill="#ffffff">Screenshot check</text><rect x="240" y="0" width="240" height="120" fill="#0000ff"/><rect id="metrics-end" x="0" y="120" width="480" height="1" fill="none"/></svg>`
  for (const convert of ["png", "jpeg"])
    fs.writeFileSync(`/out/check.${convert}`, (await svg.resize(picture, {paddings: "0", convert})).resized)
  await svg.resize.browser.close()
  ```

#### Live-site check (2026-12-07)

**What ran:**

- The app's container image, built from `master` (`puppeteer` 25.19.0) and from the branch of pull request #159 (26.0.0, commit `6e0e4c2e4b30743af9ed3cc9d7c0efce43c009de`). Both had the same Chrome and Node.
- The same settings on both, one container at a time, one version after the other, from 20:34 to 20:39 UTC.
- The plugins: `music` (a Spotify playlist), `skyline` (pointed at GitHub City), `starlists`, `topics`, `16personalities`, `screenshot` and `achievements`.
- A read-only token made for this check.
- Two throwaway changes were needed because the token is a fine-grained one. The app's action refuses such tokens, so that rule was skipped. The token can't read two things the achievements plugin asks for, so both were replaced in its query: the `gists` field and the most popular repository's star count (`popular.stargazers`). Those two achievement values (`Gister`, and `Maintainer`, which reads a repository's stars and isn't among the 12 entries) aren't real in these runs. Both changes were the same on both sides and don't touch the browser.
- The recording of browser errors and the forced achievements backup were throwaway changes too. None of these changes was committed.

**Results:**

| Plugin | `master` (25.19.0) | Branch (26.0.0) |
|---|---|---|
| `music` | 12 tracks found, 4 shown with names | the same counts; the four tracks shown differ between the two sides, because the plugin picks them at random |
| `skyline` | an animation, decoded image size 290796 bytes | an animation, decoded image size 288668 bytes |
| `screenshot` | a 384 by 383 picture, decoded image size 27048 bytes | the identical picture (the same SHA-256) |
| `achievements` | 12 entries | the same titles, ranks and values |
| `starlists`, HoneyBearTech | no star lists | no star lists |
| `starlists`, `lowlighter` | 7 lists found, 2 shown with 2 repositories each | the same names and counts |
| `topics`, HoneyBearTech | no topics | no topics |
| `topics`, `lowlighter` | 13 topics | the same 13 topics |
| `16personalities` (not checked against a working page) | "Unexpected error" with both addresses tried | the same error |

- **Browser errors:** none showed only on the branch, and neither side had an uncaught page error. Both sides had the same console errors: refused connections to GitHub's usage statistics and to a tag manager, a script for icons that the skyline page couldn't load, and a "not found" for the personality profile. How often the first one showed varied a little from run to run.
- **Limits:** `16personalities` couldn't be checked against a working page. The runs above used a placeholder profile address that doesn't exist. A second run of only this plugin, on both versions from 21:38 to 21:39 UTC, used the profile address in the repository's test settings. The page loaded and showed a profile's results, but it no longer has the parts the plugin reads, so the section failed the same way on both, and the branch had no browser error that `master` didn't. The job's plan lets a section that already fails or is empty on `master` pass if it looks the same on both, but this doesn't show that the plugin can read a page with 26.0.0, so it isn't counted as passed. HoneyBearTech has no star lists or topics, so another public account, `lowlighter`, was used as well for those two.
- **Achievements backup:** it failed the same way on both. Forced, each version opened GitHub's search page four times, read none of the totals, and the section failed. Signed out, that page no longer shows a user count, which the plugin needs. Normal runs get the totals from GitHub's API and don't read the search page. So this condition of the check couldn't be met on either version. On 2026-12-10 Sean decided to take 26.0.0 anyway, because both this backup and `16personalities` already fail on `master`; fixing each is on the roadmap.
- **Found on `master`, not caused by the update:** `music` shows no cover picture for the tracks of a Spotify playlist. The artwork was empty on both sides.
