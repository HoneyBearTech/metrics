# Plan: keep the tests working without an outside picture site

## What Sean asked for

"Yes, fix tests first": repair **Build and test**, which now fails on every pull request, before finishing the work on #64 and #65 (pull request #171).

## What we found

- **The cause is outside this repository.** The tests' sample data takes its profile and album pictures from an outside picture site. That site now answers automated visits with a "Bot check" web page instead of a picture.
- **It isn't a change of ours.** The last run on `master` (2026-12-16) passed. The same code plus one plan document failed on 2026-12-17 with 202 failed tests, and both builds had the same Node image, Chrome and system packages.
- **Five sample data files use that site:** GitHub profile, Twitter, Last.fm, Spotify and YouTube Music.
- **A sixth mention is in the web page's preview** (`source/app/web/statics/embed/app.placeholder.js`). Nothing loads that address, but it shouldn't stay.
- **It also shows a weakness in the app.** When a picture can't be loaded, the app is meant to use a small blank placeholder. That works when the download fails, but not when the download is something other than a picture: then the whole image fails to render. The same can happen to a real user.

## What we'll change

1. **Use a picture stored with the tests.** The five sample data files under `tests/mocks/api/` point at a made-up address that can't exist on the internet. The tests' setup file (`tests/mocks/index.mjs`) already stands in for GitHub and other services; it will also answer downloads of that one address with a small stored picture, and leave every other download alone. The app still downloads, reads and resizes a picture as it does for real, so the tests keep checking that part. The web page's preview uses the blank picture it already has. *Check:* nothing in the repository's code or tests uses the outside picture site, a new test proves the made-up address gives the stored picture and not the blank placeholder, and the full test suite passes on GitHub.
2. **Use the placeholder when a download isn't a picture** (`imgb64` in `source/app/metrics/utils.mjs`). Reading and resizing move inside the part that already handles a failed download. SVG pictures, which skip that part today, get the same protection. Real pictures come out exactly as before. *Check:* new tests, using a small local web server and no outside site, give the function a web page instead of a picture (and instead of an SVG) and expect the placeholder, or nothing where the caller asked for no placeholder. They also give it real pictures with and without resizing. The web page tests fail on today's code.
3. **Record it:** the changelog, the job notes (pass map, decisions log, and a roadmap item for the tests' other outside addresses), and any new words in the spelling dictionary. *Check:* the linter and the spelling check pass.

## Who's on it

Engineer, QA, Security Officer and Auditor. No separate research step: the findings above cover it. It isn't security-sensitive, so there's no second security review.

## Risks

- **A broken picture is quieter than before.** A user whose picture can't be read now gets a blank placeholder instead of an error. The reason is still written to the debug log.
- **The tests still reach a few other outside sites** for emoji and game pictures. Those work today, but could break the same way.

## Out of scope

- Removing the tests' other outside addresses. It goes on the roadmap.
- The work on #64 and #65. Once this is merged, pull request #171 is brought up to date and its tests run again.
