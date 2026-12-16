# Release and transfer checks

## Before either release trigger

Use `gh run list --workflow main.yml --branch master --event push --json databaseId,headSha,conclusion`
to find the **Build and Test Pipeline** run for the latest push that changed
a path in `on.push.paths`. The run's `headSha` identifies the last commit of
that push, even if an earlier commit triggered the path match. A push changing
only `.github/RELEASE.md` starts no run. In that case inspect the preceding
matching push. Manual dispatch skips **Finalize & Commit**.

Confirm that **Finalize & Commit** succeeded. A green PR can still have a failed
**Dependency vulnerability scanning** step. On `master` that failure stops the
build before CI updates `dist/`. Reproduce it with `npm ci` followed by
`npm audit --audit-level=moderate` at the repository root. After a dependency
fix merges, check the new push run.

Choose a tag target that includes the verified distribution and all intended
release files. Start with the separate `dist/` commit from **Finalize & Commit**
if CI pushed one, or the tested push head if the build produced no changes.
For later release files such as an updated README, choose a descendant after
checking the intervening diff. Verify that `dist/` is unchanged and that no
build inputs changed.

If a build input changed, wait for a successful push build containing that
change before tagging. If the input falls outside the push filter (for example,
`tsconfig.types.json`), open a PR adding the missing path to both
`on.push.paths` and the `lib` detection pattern in `.github/workflows/main.yml`.
Merging the workflow change triggers a build because the workflow itself is
a matching path. Repeat the distribution checks above on that push.

Both `package.json` and `package-lock.json` on the approved release tag must match
`master` exactly, including dependency versions and lockfile contents. Check this
before creating the release or dispatching the workflow. From a full checkout, run

```sh
git fetch origin master --tags
git diff --exit-code TAG origin/master -- package.json package-lock.json
```

Replace `TAG` with the release tag. The publish job repeats this check before
staging assets. Avoid merging package changes until the version bump lands.

## Current owner

Under jcputney, keep the existing release-created trigger and distribution push setup.
The release tag must match package.json, with an optional leading v. CI tests the build,
packs the tested dist, and sends the exact npm tarball and CycloneDX JSON through
eLearnKit's validation and attestation jobs. The publish job verifies SHA256SUMS and
uploads the SBOM and checksums before npm publication.

## Before moving to eLearnKit

- Keep the npm name and update the package repository URL and npm trusted publisher
  to the new GitHub owner, repository and release.yml. Verify the Pages domain,
  base path and previous documentation links.
- Install a GitHub App limited to this repository with Contents write permission.
  Configure RELEASE_APP_CLIENT_ID as a repository variable and RELEASE_APP_PRIVATE_KEY
  as an Actions secret. Confirm that only the intended automation can push generated
  distribution and version commits under the master ruleset. Test both pushes before
  publishing. The organization path does not use the personal repository's deploy key.
- Preserve CI Gate, the required approval and the custom CodeQL workflow. Select the
  eLearnKit security configuration for advanced CodeQL. Dependabot's eligible npm PRs
  queue for merge and still require an independent review.
- Confirm trusted release tags and protection for the release workflow. Test a dry run
  of the staging steps before enabling immutability.

## After transfer

Push the approved release tag, verify both package files as above, then dispatch
the workflow at that tag with `gh workflow run release.yml --ref TAG`. Publishing a
GitHub release by hand will no longer trigger npm. The workflow stages assets on a
draft, publishes the verified tarball to npm, publishes the draft, then commits the
version bump.

If npm already accepted the version, verify the registry tarball against the staged
checksum and finish the remaining GitHub steps manually. Do not retry an npm publish
for the same version. If only the version commit failed, recover that commit separately.
