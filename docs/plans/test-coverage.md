# Plan: test-coverage

**What Sean asked for:** "work on issue 66" (issue #66: measure test coverage and reach 80% statement coverage).

## What we found

- Nothing measures test coverage today, that is, how much of the code the tests actually run. The assurance case and the roadmap list it as a known gap.
- The test tool's own coverage option can't see the code. The tests start the Action, the web server and each test scenario as separate programs, and the test tool only measures its own program. Node can record coverage in every program it starts, though, and a small, widely used tool (`c8`) turns those records into a report.
- A partial measurement (the plugin tests and one of the four parts of the main suite) ran about a third of the code under `source/`. Most of what wasn't run is code the Node tests can't run: two Deno scripts in the splatoon community plugin (one of them a bundled outside file of about 7,500 statements, already skipped by code scanning) and four browser scripts for the web pages. Leaving those out, the partial number was about 60%, and the whole suite should land somewhere between 55% and 70%. **That is well short of 80%.** Closing the gap means new tests for the core app (`source/app/metrics/utils.mjs`, the Action, the web server) and for about 20 plugins that the tests barely touch: a lot of test work, best done in steps.
- The tests stop the web server with a forced kill, so the server never writes its coverage record, and everything it runs is counted as not covered.

## What we'll change

This job makes CI measure and report coverage, and fail if it drops. Reaching 80% is left to follow-up jobs, so **issue #66 stays open** after this one.

1. **Add the coverage tool** `c8` (version 12.0.0, released July 2026) as a development dependency: it's installed only for testing and never used when the Action or the web server runs. Its settings go in a new `.c8rc.json`. They count the code under `source/` and leave out only code the Node tests can't run: the two Deno scripts in the splatoon community plugin (`source/plugins/community/splatoon/**/*.ts`) and the four browser-only scripts under `source/app/web/statics/` (`app.js`, `embed/app.js`, `insights/script.js`, `oauth/script.js`). The preview script `embed/app.placeholder.js` stays counted, because the tests do run it. The reasons are written down in the docs and, as a text field (the settings file can't hold comments), in the settings. Tests, build scripts and installed packages aren't counted. The pull request description says why the new dependency is needed.
   - *Check:* the **Dependency review** check passes on this pull request (no known vulnerabilities in the new packages).
2. **Measure coverage in the existing test command.** `npm run test-metrics` (the command CI already runs in **Build and test**) runs both of its test runs under one coverage recording, so they add up to a single report, and prints a short coverage summary at the end of the log. No workflow file changes.
   - *Check:* the CI log of **Build and test** ends with the coverage summary. Run locally on one test part (this machine can't run the whole suite), the same summary appears.
3. **Let the web server stop cleanly.** The web server gets a proper shutdown: when it is asked to stop, it closes its connections and its timers and exits normally, so its coverage is recorded. For anyone running the server, this also means it shuts down cleanly when stopped. The tests ask the server to stop and wait until it has, with a forced kill as a fallback after a few seconds. A new focused test starts the server, asks it to stop and checks that it exits promptly and cleanly.
   - *Check:* the new test passes, the test runs don't hang, and coverage of the web server's files goes up from near zero.
4. **Fail CI when statement coverage drops.** The first CI run on this pull request reports the real number. A second commit then turns on the check for **statement** coverage only (the measure the Best Practices badge asks for), set a few points below that number, since the live-site music cases make it move a little between runs. From then on, a pull request that removes tests or adds much untested code fails **Build and test**.
   - *Check:* **Build and test** passes on this pull request with the check on. Locally, the same report with a threshold just above the measured number fails.
5. **Update the docs.** `CONTRIBUTING.md` (test policy) says how coverage is measured and where to see it. `docs/assurance-case.md` gives the measured figure instead of "no coverage measurement". `docs/dependencies.md` gets `c8` where it lists what the tests use, if it lists them. `CHANGELOG.md` gets a line under "Added". Any new words go into the spelling dictionary.
   - *Check:* both spelling check runs pass.

When the work is recorded, the roadmap gets the follow-up jobs that raise coverage area by area (the core app first, then the plugins with almost no coverage), each one raising the threshold. Once 80% is reached, Sean can answer the "80% statement coverage" question (`test_statement_coverage80`) on the Best Practices form.

## Who's on it

Researcher (done), Engineer, QA, Security Officer, Second Security Reviewer (this adds a dependency), Auditor.

## Risks

- **Slower tests:** recording coverage makes the tests somewhat slower (probably 5 to 30%). The test step takes about 8 minutes in CI, well inside the job's 60-minute limit. The bigger risk is the 60-second limit per test case: a few cases already take about 40 seconds. If any slows past the limit, its limit goes up rather than the case being dropped.
- **Disk and memory in the test container:** every program the tests start (well over a hundred) writes a coverage record of a few megabytes, and the report reads them all at the end. That should fit in the CI machine's space; if it doesn't, the records are trimmed to the project's own files.
- **Threshold failures that aren't real:** a few cases reach live websites, so coverage can move slightly between runs. The margin below today's figure allows for that. If it isn't enough, the threshold comes down a point.
- **Leaving code out of the count:** the exclusions make the figure higher than a count of everything. They are only code that can't run under Node (Deno and browser scripts). If Sean would rather count everything, the figure today is about 40%.
- **A new development dependency:** `c8` and the packages it brings are only used to run the tests. Renovate keeps them up to date like the others, which means a few more update pull requests. Under the repo's guidelines, a future major update of `c8` needs a written review before the team can merge it.
- **Conflicts:** `package.json` and `package-lock.json` change, so open Renovate pull requests may need a rebase after this merges.

## Out of scope

Writing the new tests to reach 80% (follow-up jobs), uploading coverage to an outside service, the Action's own insights server, which isn't stopped before the Action exits (harmless here: the web server tests cover that code), and the other two issues in this batch (#63 formatter check, #67 container user).
