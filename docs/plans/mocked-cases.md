# Plan: mocked-cases

**What Sean asked for:** "start the follow-up jobs to raise coverage to 80%" (issue #66: at least 80% of the code's statements run by the tests).

This is the second of the follow-up jobs. It runs alongside the first one (which corrects the preview tests) and touches different files.

## What we found

- The test cases aren't written by hand: each plugin's examples file (`source/plugins/<plugin>/examples.yml`) lists example setups. When the Docker image is built, a build script turns them into the test case files in `tests/cases/`, and into the examples section of each plugin's README. So a new test case goes into the examples file, then the build is run so the generated files match.
- Three plugins with examples are switched off in the tests (`test: skip: true`), so none of their code runs in the tests. They can be tested with the made-up ("mocked") data the tests already use, without any network:
  - **tweets**: a mock of the Twitter replies already exists and accepts the tests' made-up token.
  - **crypto** (a community plugin): it asks one coin-price service for two things; a small mock of those two answers is all it needs.
  - **splatoon** (a community plugin): it has its own "mocks" source, which reads sample files already in the repository. It needs a token in a particular form (a small piece of JSON), and it saves a small profile file next to its code while it runs; that file is already kept out of git by the plugin's own ignore file. It also downloads its pictures (game images) from two websites, which the tests must answer locally instead.
- Two small groups of untested options in a plugin that does have cases:
  - **core: seasonal decorations.** The `debug_flags` option can pretend it is the account's GitHub anniversary (`--cakeday`) or recolour the contribution calendars for Halloween or winter (`--halloween`, `--winter`). No case uses it. The colours only apply when a calendar plugin is on, and only one season can apply at a time.
  - **core: presets.** A preset is a reusable settings file. Reading one from a file in the repository has no case; it only works when running as the Action. The existing preset case downloads one from GitHub; it stays as it is.
- Together these add roughly 250-350 lines run by the tests, about 2-2.5 points of coverage. Some parts stay untested (for example tweets with pictures, and splatoon's link to another statistics site).
- Three other plugins have no usable cases and are left out: **support** reads a forum GitHub has closed, and **16personalities** and **skyline** read live websites through the browser.

## What we'll change

1. **Switch on the test cases for tweets, crypto and splatoon** in their examples files, with the settings they need: the made-up token for tweets (with the number of tweets set), the coin to show for crypto, and a made-up token in the right form for splatoon.
   - Splatoon runs only as the Action, because the web server in the tests replaces every token with a plain made-up word that splatoon can't read. Crypto runs as the Action and through the web server.
   - A small mock of the coin-price service's two answers is added under `tests/mocks/`. Its coin picture is included in the answer itself, so the browser doesn't fetch one.
   - The tests' picture stand-in (in `tests/mocks/index.mjs`) also answers splatoon's two picture websites with the sample picture.
   - *Check:* each new case passes in the ways it runs, and no request leaves the machine (checked by running the cases with the network switched off).
2. **Add cases for the untested core options** in the core examples file:
   - one case for the anniversary decoration, and one each for the Halloween and winter colours with a calendar plugin switched on;
   - one case that reads a preset from a small sample file kept with the tests (in the preset format the app expects), run only as the Action.
   - *Check:* the new cases pass and produce a picture without errors.
3. **Regenerate the generated files** with the project's build (`npm run build`): the test case files in `tests/cases/` and the plugins' READMEs (only their examples sections change). Record the new cases' running times in `tests/metrics/weights.json`, so the four test groups stay balanced.
   - *Check:* running the build again changes nothing; the linter and formatter (`npm run linter`, `npm run formatter`) pass.
4. **Raise the coverage minimum** in `.c8rc.json` a little below the new figure from the first run on GitHub, and update the figure in the explanation inside that file.
   - *Check:* **Build and test** passes on this pull request with the new minimum.
5. **Update the docs:** the measured figure and the minimum in `docs/assurance-case.md`, and a `CHANGELOG.md` line. New words (for example from the sample data) go into the spelling check's word list, `.github/actions/spelling/expect.txt`.
   - *Check:* the spelling check passes.

The job notes (roadmap, pass map, decisions log) are updated when the work is recorded, before final approval.

## Who's on it

Researcher (done), Engineer, QA, Security Officer, Auditor. This adds only tests and sample data, so no second security review.

## Risks

- **Longer test runs:** the new cases may add about a minute to **Build and test** (about 10 minutes now).
- **The first job** fixes the preview tests, after which every case also runs through the preview. Tweets has a preview part; crypto and splatoon don't, which the preview simply ignores. Whichever job merges second is checked against the other.
- **Both jobs raise the coverage minimum** in the same file. Whichever merges second gets updated from `master` and sets the minimum from its own measurement.
- **The tweets plugin is marked as outdated** by its makers but still works; testing it doesn't change that.

## Out of scope

The preview tests and the preview script (the first job), the shared test helper `tests/metrics/shared.js` (also the first job), the plugins that need live websites or a closed forum (support, 16personalities, skyline), whether to remove outdated plugins (Sean's decision), new tests for the web server's routes and the Action (a later job), and the community templates test, which would need a download from GitHub.
