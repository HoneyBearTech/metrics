# Plan: non-root-image

**What Sean asked for:** "work on issue 67" (issue #67: run the container as a non-root user, or explain why it can't).

## What we found

- The Docker image runs everything as `root`, the all-powerful user inside the container. The base image already has an ordinary user, `node`, that could run metrics instead. If a plugin or a website it reads were ever abused to run code, that code would then have far fewer rights.
- The Action builds this image itself and starts it with its own `docker run` command. That command lives in `source/app/action/run.sh`, which the build copies into `action.yml`. It shares only two things with the runner: the event file, which anyone can read, and the folder the images are written to (`/metrics_renders`).
- A trial build with the `node` user passed the tests that were run on this machine: the plugin tests for the web server, languages, browsers and PDF, and one of the four parts of the main suite. Chrome already starts in the way that works without root (its own sandbox stays off, as in most containers, and turning it on as `node` crashes Chrome under Docker's default settings).
- **One thing breaks:** the Action creates the images folder with `sudo`, so it belongs to `root`, and the `node` user can't write the finished image into it. The fix is to give that folder, and anything already in it, to the `node` user right after creating it.
- So the honest answer is "yes, it can". The "explain why it can't" route isn't needed.

## What we'll change

1. **Run metrics as the `node` user in the `Dockerfile`.** The steps that need root (installing Chrome, fonts, Deno and the build tools) stay as they are. The repository is copied in already owned by `node` (changing the owner in a later step would store every file in the image twice). The image then switches to `node` before installing the packages, building and running. Chrome keeps its current settings.
   - *Check:* the image builds, and `docker run --entrypoint="" <image> id` shows the `node` user. The full test suite passes in CI (**Build and test**). On this machine, the plugin tests and each part of the main suite run one at a time, plus the community templates test, which writes into the templates folder.
2. **Give the images folder to the container's user in the Action.** In `source/app/action/run.sh`, right after `sudo mkdir -p /metrics_renders`, the folder and anything already in it are handed to the `node` user's number (1000), so the container can write and overwrite images there. `action.yml` is regenerated from it the usual way, so both stay the same. The finished images stay readable by the rest of the workflow, as now.
   - *Check:* a local run of the Action's exact `docker run` command, with test data, writes its image into a folder made the same way, including one that already holds a file owned by `root`. Without the new line, the same run fails to write, which shows the line is what fixes it.
3. **Update the docs.** `docs/security.md` and the least-privilege part of `docs/assurance-case.md` say the container runs as an ordinary user, and that Chrome still runs without its own sandbox. `docs/installing.md` and the Docker setup page (`.github/readme/partials/documentation/setup/docker.md`) note that a settings file mounted into the container must be readable by user 1000, and an output folder writable by it. `CHANGELOG.md` gets a line under "Changed". Any new words go into the spelling dictionary.
   - *Check:* the spelling check passes on this pull request.

The roadmap, decisions log and pass map are updated when the work is recorded, before final approval. The pull request closes issue #67. Afterwards, Sean updates the `hardening` answer on the Best Practices form.

## Who's on it

Researcher (done), Engineer, QA, Security Officer, Second Security Reviewer (this changes how the image runs and file permissions), Auditor.

## Risks

- **Anyone running the image themselves:** people who mount their own folders into the container (for example a settings file for the web server, or an output folder) need them readable, or writable for output, by user 1000. The docs will say so.
- **Self-hosted runners without `sudo`:** the Action already needs `sudo` to create the folder today, so nothing new breaks there.
- **Persistent self-hosted runners:** the Action reuses an image it has already built, if one with the same tag is there, so an older root image would keep being used until it is removed. Images an older run left in `/metrics_renders` are handed to user 1000 by step 2. GitHub-hosted runners start fresh every time.
- **Tests this machine can't run all at once:** the full suite runs only in CI. The Action itself isn't run by CI, so step 2's local check is the proof for it.
- **Conflicts:** `CHANGELOG.md` and the docs are also changed by the formatter and coverage jobs running alongside this one. Whichever merges second gets updated from `master`.

## Out of scope

Turning on Chrome's own sandbox (it would need a looser Docker security setting, which is worse), pinning Chrome and the Debian packages (a separate roadmap item), and the other two issues in this batch (#63 formatter check, #66 test coverage).
