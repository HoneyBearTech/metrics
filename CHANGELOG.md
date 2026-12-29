# Changelog

All notable changes to this fork are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

This fork has made no releases yet, so everything is under "Unreleased". It builds on the upstream project's code as of its last maintained state, and `package.json` still carries the upstream version number.

## [Unreleased]

### Added

- Project documents: governance, support, this changelog, a security policy with private reporting, contributing and conduct guidance, the `docs/` pages, issue forms and a sign-off checkbox in the pull request template.
- A Renovate configuration (`renovate.json`) and the repository's guidelines, with the rule for when a Renovate pull request may be merged (PR #40).
- `steam` and `notable` plugin options (PR #6).
- A **Dependency review** check: a pull request that adds a package version with a known vulnerability of moderate severity or higher fails (PR #171).
- Test coverage: `npm run test-metrics` measures statement coverage with c8 across every program the tests start and prints a summary in the **Build and test** log, failing below 68% statement coverage, and the web server stops cleanly on `SIGTERM` or `SIGINT` (PR #183).
- Test cases for the `tweets`, `splatoon` and `crypto` plugins on mocked data, and cases for the core `debug_flags` decorations and local presets, which the test suite does not run yet (PR #188).

### Changed

- Dependencies updated within their current major versions (PR #4, landed on `master` through PR #7), sanitize-html 2.18.2 and simple-git 4.1.0 (PR #36).
- The Docker image runs as the ordinary `node` user (uid 1000) instead of root, and the Action hands its renders folder to that user (PR #184).
- Renovate skips major updates for faker, Vue and vue-prism-component, and waits 3 days before ordinary updates (PR #39).
- CI: lint installs without install scripts, code scanning runs alongside lint, the formatter step that changed files before testing is gone, and every job has a time limit (PR #43).
- The fork's workflows: current actions pinned to exact commits, upstream-only jobs removed, one CI workflow (PR #10).
- The spelling check passes, with its dictionary kept up to date (PR #11 and later).
- The Docker image pins its base image to a digest and installs Deno 2.9.9 from its release file, checked against a checksum, instead of running Deno's install script; Renovate proposes updates to both (PR #171).
- CI: the **Lint code** job checks formatting with dprint (`npm run formatter`); the formatter settings moved to `dprint.json` at the root, the code was formatted and five one-line doc comments became multi-line comments (PR #182).

### Fixed

- The `crypto` plugin reads its `plugin_crypto_vs_currency` input, which it received under another name, so it could not show a price (PR #188).
- The Action's `.env` file (which holds the inputs, including the token) is no longer copied into the locally built Docker image (PR #184).
- The Docker image builds on Node 24 again; ruby and `licensed` are dropped (PR #3).
- Plugins repaired after GitHub API changes: activity, habits, recently used languages, code, achievements and projects (PR #5).
- Small fixes to the lines, music, wakatime, steam and notable plugins (PR #6).
- Recent activity uses trimmed pull-request events, and recently used languages match usernames with capital letters (PR #8).
- A picture which can't be read (for example a web page sent in its place) shows the blank placeholder instead of failing the whole render, SVG pictures included (PR #172).
- The tests and the web page's preview no longer use an outside picture site, which began answering with a "Bot check" page: the mocked data's pictures come from a file in the repository (PR #172).
- The web page's preview no longer fails at random on its example WakaTime, habits, tweets and stars data, and the tests now run it with each plugin switched on and its options filled in, which raises the coverage minimum to 77% (PR #187).

### Removed

- Upstream-only workflows (PR #10).
