# Plan: placeholder-tests

**What Sean asked for:** "start the follow-up jobs to raise coverage to 80%" (issue #66: at least 80% of the code's statements run by the tests).

This is the first of the follow-up jobs. A second one, running alongside it on different files, adds test cases for the plugins that have none.

## What we found

- Coverage on `master` is 70.72%. Reaching 80% means about 1,200 more lines run by the tests. A full measurement, file by file, shows that almost all of that gap sits in one file: the script that draws the example ("preview") images on the web server's page, `source/app/web/statics/embed/app.placeholder.js`. Only 20% of its 1,490 lines are run.
- The tests already try to run that script for every plugin test case, but a mistake in the test helper (`tests/metrics/shared.js`) means it never switches any plugin on. The helper hands over plugin names as `plugin_lines`, while the script looks for `lines`. The helper also leaves the plugin settings empty, where the web page fills in each setting's default value. So every plugin's part of the preview is skipped, and the tests check almost nothing. Two more slips in the same helper: settings given as `'no'` stay the text "no", which counts as on, and the picture-wide settings (such as its size) keep a `config.` prefix the script doesn't look for.
- A few preview parts (lines, stock, stargazers, isocalendar) load a ready-made picture from the web server. In the tests that request can't work as written, so they quietly show "(could not render placeholder)" instead, and the test still passes, because it only checks that some text came back.
- A trial with the helper corrected ran 95% of the script, which would put the whole project at about 79.4%.
- The trial also turned up a real bug in the preview: the WakaTime example sometimes crashes ("Max -1 should be greater than min 0"), because its random percentages can run out. The same crash can happen on the web page itself. Other random examples may have similar rare crashes.

## What we'll change

1. **Correct the test helper** (`tests/metrics/shared.js`, the preview part), so it hands the preview script what the web page would:
   - plugins switched on by their plain names;
   - every setting filled with its default value from the plugins' own settings files, then the test case's values on top;
   - yes/no settings turned into real on/off values, read the same way the app reads them;
   - picture-wide settings without the `config.` prefix, with their defaults too.
   No test case changes.
   - *Check:* the preview tests pass for both templates the tests use (classic and terminal). The preview runs over every test case many times in a row (at least 20 rounds) without failing, to flush out rare random crashes.
2. **Make the preview's ready-made pictures load in the tests, and fail the test when one doesn't.** The few parts that load a ready-made picture use the same way of fetching as the rest of the script, which the tests already supply (on the web page this works the same as before). The test then fails if the preview contains "(could not render placeholder)". Checking that each plugin's own part appears in the preview is left to a later job.
   - *Check:* the lines, stock, stargazers and isocalendar previews contain their pictures in the tests, and the web page preview still works (checked by running the web server and opening its page).
3. **Fix the preview's random crashes** in `app.placeholder.js`: the WakaTime one, the two spots plan review found that can crash in the same way (the habits hours when trimmed, and the number of example tweets if it were set to 0), and any other the repeated runs find. Each fix is a small change to how the example numbers are drawn, and each is listed in the pull request.
   - *Check:* the repeated runs from step 1 pass. A new test in `tests/plugins/` draws the WakaTime example with a fixed sequence of "random" numbers, so it fails every time before the fix and passes after it.
4. **Raise the coverage minimum** in `.c8rc.json`. The first run on GitHub gives the new figure (about 79% expected); the minimum is then set a little below it (about 77%), as before, and the explanation inside that file gets the new figure.
   - *Check:* **Build and test** passes on this pull request with the new minimum.
5. **Update the docs:** the measured figure and the minimum in `docs/assurance-case.md`, and a `CHANGELOG.md` line. Any new words go into the spelling check's word list, `.github/actions/spelling/expect.txt`.
   - *Check:* the spelling check passes, and the formatting check (`npm run formatter`) passes on the changed code.

The job notes (roadmap, pass map, decisions log) are updated when the work is recorded, before final approval. They will also note something the research found: the SVG checker (`libxmljs2`) isn't installed in the Docker image, so the check that refuses a malformed picture doesn't run in the tests at the moment. That gets its own follow-up job.

## Who's on it

Researcher (done), Engineer, QA, Security Officer, Auditor. This changes only tests and the preview script's example data, so no second security review.

## Risks

- **Random failures in CI.** The preview draws random example data; with every plugin switched on, rare random crashes become possible failures of **Build and test**. The repeated runs in step 1 are there to find them first. If one can't be fixed simply, the pull request says so and the job stops for a decision.
- **Longer test runs.** The preview does more work, which may add up to half a minute to **Build and test** (about 10 minutes now).
- **The figure moves a little between runs**, because some music cases read a live website. The minimum keeps a margin.
- **The second job** also raises the minimum, in the same file. Whichever merges second gets updated from `master` and sets the minimum from its own measurement.

## Out of scope

Test cases for plugins with none (the second job), new tests for the web server's routes, the Action and other code (a later job, once this one's figure is known), the SVG checker that isn't installed (its own job), and the community templates test, which would need a download from GitHub.
