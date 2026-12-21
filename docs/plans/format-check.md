# Plan: format-check

**What Sean asked for:** "work on issue 63" (issue #63: enforce the coding standards in CI with a formatter check).

## What we found

- The repository has formatter settings (`.github/config/dprint.json`), but CI doesn't check them. The old formatter step only reformatted the copy CI was testing and checked nothing, so it was removed in PR #43. The roadmap was waiting on Renovate's formatter update, which is now merged (version 0.67).
- The settings file doesn't work where it is. The formatter reads the file paths in it relative to the settings file's own folder (`.github/config/`), not the repository root, so it finds no files at all. The review of the formatter update (`docs/reports/2026-12-07-majors-review.md`) showed older versions did the same. For the same reason, the line that should skip the quick-start templates doesn't work either. Those templates aren't plain code (they hold placeholders filled in later), so the formatter can't read them and reports an error.
- With the settings file at the repository root, the formatter flags **27 files**, not the six the roadmap lists: app code under `source/`, test files under `tests/`, one build script and the linter settings. In total about 90 lines change. Most changes are spacing and line breaks. Some go further: import lists are sorted, some quotes change, and braces around one-line `if` blocks are removed. None of this should change what the code does.
- After formatting, the linter reports 5 errors. The formatter puts a space after `/**` in five one-line comments (in `source/app/metrics/verify.mjs`, `source/app/metrics/mask.mjs` and `source/app/web/instance.mjs`), and a linter rule forbids that space. The formatter has no setting to avoid it, and the linter rule can't allow it without also loosening it for every other comment.
- The formatter downloads its code plugin from the formatter's website when it runs. That plugin is pinned to a version, but not to a checksum.

## What we'll change

1. **Move the formatter settings to the repository root** (`.github/config/dprint.json` becomes `dprint.json`), so the formatter and code editors find the file on their own and its paths mean what they say. Its contents stay the same, apart from two things: the plugin address gets its checksum, so a changed download is refused, and the line that skips the quick-start templates works again.
   - *Check:* `npx dprint output-file-paths` lists the app, test and script files, and none under `node_modules/` or the quick-start templates. `npx dprint check --incremental=false` reports the same 27 files and no read errors. A fresh download of the plugin matches the checksum.
2. **Rewrite the five clashing comments** as ordinary multi-line comments (`/**` on its own line, the text on the next line starting with ` * `), the style the plugin files already use (for example `source/plugins/base/index.mjs`). Both the formatter and the linter accept that layout, and no settings change.
   - *Check:* after step 3, `npm run linter` passes with no errors.
3. **Format the 27 files**, in a commit of its own that changes nothing else, so it's easy to review.
   - *Check:* the formatter check and the linter pass, and the full test suite passes in CI (**Build and test**). The tests don't run the Action's own entry file (`source/app/action/index.mjs`) or the web pages' browser scripts, so any changes there are read line by line and the entry file is checked with `node --check`. Import sorting is the only change that could in theory change behaviour.
4. **Add a "Check formatting" step to the Lint code job** in `.github/workflows/test.yml`, after the linter step. It runs a new `npm run formatter` command (`dprint check`, added to `package.json` next to `linter`), using the formatter version locked in `package-lock.json`, so CI and local runs agree and nothing is downloaded from npm. The install comment in that job is updated, since it says the linter is the only reason install scripts are skipped. The job keeps its name, and no new outside action is added. This job changes a workflow file, which this repository's rules allow when the approved plan says so.
   - *Check:* on this pull request, **Lint code** runs the new step and passes. On a throwaway local branch with one unformatted line, `npm run formatter` fails.
5. **Update the docs.** In `CONTRIBUTING.md`, replace "a CI check for it is planned" with how to run the check (`npm run formatter`) and how to fix what it reports (`npx dprint fmt`), and point to the settings file's new place. In `docs/assurance-case.md`, keep "there is no coverage measurement" and drop only the part about the formatter. Add the formatter check to the list of pull request checks in `docs/security.md`, and a line under "Changed" in `CHANGELOG.md`. Any new words go into the spelling dictionary.
   - *Check:* both spelling check runs pass on this pull request.

The roadmap, decisions log and pass map are updated when the work is recorded, before final approval. The pull request closes issue #63. Afterwards, Sean updates the `coding_standards_enforced` answer on the Best Practices form.

## Who's on it

Researcher (done), Engineer, QA, Security Officer, Auditor.

## Risks

- **Conflicts with open pull requests:** formatting 27 files can conflict with other open pull requests that touch them (including the coverage and container jobs running at the same time). Whichever merges second gets updated from `master`.
- **Formatter updates can turn Lint red:** when Renovate updates the formatter and the new version formats differently, Lint fails on that pull request until the files are formatted again. That is the check doing its job, but such updates may need a small formatting commit before they can merge.
- **Download at run time:** if the formatter's website is down, the formatter can't fetch its plugin, so Lint fails until the site is back. With the checksum, a changed plugin is refused rather than used.
- **Failing Lint skips Build and test:** the tests don't run until the formatting is fixed, so a formatting slip hides test results.
- **Local runs can be stale:** the settings keep a local record of files already checked, so a local check after a settings change can miss files. CI always starts fresh; the checks above turn the record off.

## Out of scope

Moving the linter's old formatting rules to a separate style package (a roadmap item of its own), the roughly 2,900 hidden linter warnings, test coverage (#66) and the container user (#67).
