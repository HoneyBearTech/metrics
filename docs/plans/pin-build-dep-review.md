# Plan: pin the Docker build inputs and review new dependencies

## What Sean asked for

"Yes, 64 and 65": issue #64 (pin the Docker base image and Deno) and issue #65 (a dependency review check on pull requests).

## What we found

- **The base image isn't fixed.** The `Dockerfile` starts from `node:26-trixie-slim`, a name whose contents change over time, so two builds of the same commit can differ.
- **Deno is installed by a script downloaded and run on the spot,** with no version and no check that the download is the right one. Only the Splatoon plugin uses Deno.
- **No pull request check looks at new dependencies.** The data it needs is already available from GitHub for this repository.
- **The new check wouldn't have held up recent updates.** We looked up the last 25 merged pull requests in GitHub's data: none added a package version with a known vulnerability.

## What we'll change

1. **Pin the base image** (`Dockerfile`). Keep the readable name and add the exact fingerprint (digest) of today's `node:26-trixie-slim`, the one that covers all processor types. *Check:* the image builds, the Node version is the same as today's, and the full test suite passes inside it.
2. **Pin Deno** (`Dockerfile`). Download one named release, 2.9.9 for 64-bit Linux (the same type Chrome already needs here), from Deno's GitHub releases. Compare the download's fingerprint (checksum) with the one written in the `Dockerfile`, and stop the build if they differ. Deno goes in the same place as today (`/usr/local/bin/deno`). *Check:* `deno --version` in the built image says 2.9.9, a build with a wrong checksum fails, and Deno treats the Splatoon plugin's script the same way as in an image built from today's `master`.
3. **Keep both pins up to date** (`renovate.json`). Renovate already updates a pinned base image. Add one rule so it also updates Deno's version and checksum together (Renovate's source for files attached to GitHub releases). *Check:* Renovate's own validator accepts the file, and a local trial run that starts from the older Deno 2.9.8 proposes 2.9.9 with the right checksum.
4. **Add the dependency review check** (new file `.github/workflows/dependency-review.yml`), shown on pull requests as **Dependency review**. On every pull request, it fails when the pull request adds a package version with a known vulnerability of moderate severity or higher. It follows the other workflows: it can only read the repository, it has a time limit, and the actions it uses are pinned to exact commits. *Check:* a workflow linter run by hand finds nothing, and the check runs and passes on this pull request. This pull request changes no packages, so that alone doesn't prove much; the lookup of 25 past pull requests above is the evidence for Renovate's, and the team also confirms the check on the first Renovate pull request after the merge.
5. **Update the documents that describe this.** The lists of pull request checks in the repository's guidelines file, `CONTRIBUTING.md`, `docs/security.md` and `docs/dependencies.md`; the "not pinned" notes in `docs/dependencies.md`, `docs/assurance-case.md` and `docs/roadmap.md`; the changelog; and the job notes (roadmap, pass map and decisions log). New words go in the spelling dictionary. *Check:* no document still says these inputs are unpinned, and the spelling check passes.

**This adds a CI workflow file.** The team normally leaves those to Sean, so approving this plan also approves the job lead adding that one file to this pull request. No existing workflow changes.

## Who's on it

Engineer, QA, Security Officer, Auditor and a second security reviewer, because this touches the build and CI. There is no separate research step: the findings above cover it.

## Risks

- **More update pull requests.** The base image is rebuilt often, and each rebuild now arrives as a Renovate pull request. The merge rule leaves changes to the `Dockerfile` to Sean. Until one is merged, the image doesn't get that rebuild's security fixes.
- **The merge rule gets one more check.** Once **Dependency review** is in the guidelines file's list, the team may merge a Renovate pull request only when it passes too.
- **A real update could be blocked** if its new version has a known vulnerability that isn't fixed yet. That is the point of the check, but it would need a decision each time.
- **Deno moves from "whatever is newest" to 2.9.9.** That is today's newest release, so nothing should change now. The Splatoon plugin's live download needs a real account, so it can't be tested here.

## Out of scope

- Google Chrome and the Debian packages still install at their newest versions, so builds are more repeatable but not identical.
- Checking licences of new dependencies.
- Making the new check required in the repository's merge settings. Sean can add **Dependency review** there after this merges.
- The other open issues: #63 (formatting), #66 (test coverage) and #67 (non-root container).
