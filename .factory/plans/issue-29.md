# Issue #29: Add a pinned Hadolint stage for both app Dockerfiles

## Goal and scope

Provide a standalone lint container for the Dockerfile checks in [R11 and AC10](../../specs/python-app-skeletons.md#r11-dockerfile-linting). The stage takes the repository-root working-tree input that Dagger will also pass to the app builds. It checks both app Dockerfiles together, reports findings with the affected path, and fails on warnings or errors without rewriting the files. Hadolint stays out of both app images.

The [issue clarification](https://github.com/Konijnendijk/factory/issues/29#issuecomment-7360420520) leaves orchestration to [#31](https://github.com/Konijnendijk/factory/issues/31). That issue wires the stage into Dagger, shares the filtered input with both builds, and verifies that a lint pass still requires both builds. Do not add a host launcher or change Factory's configured check for #29.

## Progress

- [x] Reviewed the starting diff and confirmed the task checkout contains only this untracked plan; the task branch is `factory/issue-29` at `dbc506e`.
- [x] Added the standalone runner at `ci/hadolint/Dockerfile` with Hadolint `v2.14.0`, the recorded OCI digest, repository-relative copies of both Dockerfiles, and the warning-threshold default command.
- [x] Built the runner with the checkout root as context. Clean lint exited `0`; both original files' SHA-256 values remained unchanged (`bridge`: `a611f206f031675fc9a9af6ba90b267f89ebdc9ce666fc591561cd09b546130c`; `worker`: `e911d53ed1293aebc4018540bc07c4f956b585f158e46e961328c9bcbf8cb9dc`).
- [x] In separate warning cases, lint exited `1` and reported `apps/bridge/Dockerfile:11 DL3003` and `apps/worker/Dockerfile:11 DL3003`; each modified app Dockerfile still built successfully (build status `0`). After restoring, the original SHA-256 values matched. A disposable worker syntax error exited `1` and reported `apps/worker/Dockerfile:18:1`. Lint did not modify the inputs.
- [x] Committed the runner and plan together in `cb935f4` (`Add pinned standalone Hadolint runner`).
- [x] Ran the exact configured local CI command after that commit from the control workspace: `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/c2e211e58a576492-Vozymm/task.json`. It passed: 170 tests, 0 failures, 0 skipped.

## Original verification (Hadolint v2.14.0)

- Reviewed the changes since `dbc506e`. Only the lint runner and this plan changed. The `v2.14.0` tag resolves to the digest in `ci/hadolint/Dockerfile`, and the rebuilt runner reports version `2.14.0`.
- Reran the runner from the checkout root. The clean files passed. In separate disposable cases, each buildable warning failed with `DL3003` and the affected path. The worker syntax error also failed and reported `apps/worker/Dockerfile:18:1`. Both warning variants built successfully. SHA-256 checks before and after each lint run confirmed that neither input changed.
- Reran configured local CI through `bootstrap/local-ci.mjs` using the task file. All 170 tests passed with no failures or skips.

## PR #46 feedback: upgrade Hadolint to v2.15.1

The [selected review](https://github.com/Konijnendijk/factory/pull/46#pullrequestreview-6195156785) has an empty summary and one [inline request](https://github.com/Konijnendijk/factory/pull/46#discussion_r4804632343) to use `v2.15.1`. Update the standalone runner's release and digest together. Preserve both input paths, the warning threshold, and the read-only behavior. No app Dockerfile or Factory check configuration changes are planned. Shared input wiring and the check that a passing lint stage still requires both image builds belong to [#31](https://github.com/Konijnendijk/factory/issues/31).

### Baseline evidence

- The feedback checkout started clean at `4d2bdd4`, with no commits or changes since the feedback start. The runner still pins `v2.14.0`. The earlier container results apply only to that version.
- `docker buildx imagetools inspect` resolved the official `docker.io/hadolint/hadolint:v2.15.1` tag to the OCI index `sha256:32dac94127fd60b7b7e3fbfc65e1383b9b5e25c9bfd7b8536de7a539fe68a12d`. The index includes Linux amd64 and arm64 images.
- Configured local CI for this feedback job passed at the baseline: 170 tests, 0 failures, 0 skips. The bootstrap test suite does not exercise Hadolint.

### Upgrade results

- [x] Updated only the `FROM` line in `ci/hadolint/Dockerfile`. The official `v2.15.1` tag resolves to the pinned OCI index digest.
- [x] Built the pinned runner from the checkout root on Linux amd64. It reported Hadolint `2.15.1`. The default command linted both clean Dockerfiles with no findings and exited `0`.
- [x] Built both disposable warning variants successfully (exit `0`). Lint exited `1` for each variant and reported `DL3003` at `apps/bridge/Dockerfile:11` or `apps/worker/Dockerfile:11`, respectively.
- [x] Added an invalid instruction to a disposable worker Dockerfile. Lint exited `1` and reported the syntax error at `apps/worker/Dockerfile:18:1`.
- [x] Compared both input SHA-256 hashes before and after each lint run. All hashes matched, and neither app Dockerfile in the checkout changed. Removed the disposable contexts.
- [x] Reviewed implementation commit `a4c01bb` against feedback start `4d2bdd4`. Only the runner's `FROM` line and this plan changed. The input paths and warning threshold stayed the same.
- [x] Independently confirmed the registry digest, built the runner from the checkout root, and verified version `2.15.1`. The clean lint run exited `0` with no findings, and both input hashes matched before and after the run.
- [x] Reran configured local CI after the implementation commit: `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/1fa884dc724ef181-RY3yVi/task.json`. All 170 tests passed with no failures or skips.

No work remains for this review. Dagger integration remains in [#31](https://github.com/Konijnendijk/factory/issues/31).

## Verification plan

| Check | Level | Expected result |
| --- | --- | --- |
| Runner configuration | Configuration review | The recorded release and digest resolve to the official runner image. The runner consumes current files from the supplied directory, and its default command targets both repository-relative paths at warning threshold. |
| Both real Dockerfiles | Containerized static check | Build the lint runner with the actual checkout as context and run its default command. Confirm the Hadolint version and a zero exit status. Check that the input files are unchanged. |
| Warning in bridge, then worker | Containerized static and build checks | In separate checkout-local disposable contexts, prefix the existing `uv sync` command in one Dockerfile with `cd /workspace &&` while it already runs in `/workspace`. Confirm the edited file still builds. Then run the lint stage with the other Dockerfile clean. Each lint run must fail, report warning `DL3003` with the affected relative path, and leave the bytes of both files unchanged from before lint. Remove disposable inputs after testing. |
| Error in one Dockerfile | Containerized static check | In a disposable context, add an invalid instruction to one Dockerfile. Assert the lint stage fails with the affected relative path and leaves both input files unchanged. |
| Configured local CI | Bootstrap regression | Run the exact task check through `bootstrap/local-ci.mjs`. It does not exercise Hadolint; the containerized checks cover the lint acceptance criteria. |

## Evidence at start

- `factory/issue-29` was clean at `dbc506e`, the task start. No implementation commits, plan, or Dagger module existed for this task.
- The bridge and worker Dockerfiles from #23 and #24 are already present. Both use a digest-pinned multi-stage build and an absolute build working directory of `/workspace`. Their prior plans record successful image builds and startup checks; those checks did not verify Hadolint.
- `docker buildx imagetools inspect` resolved the Hadolint `v2.14.0` tag to the proposed digest with Linux amd64 and arm64 manifests. The amd64 image configuration uses `/bin/hadolint`. The local Docker engine reports Linux amd64. No lint stage or Hadolint run has been verified yet.
- The planner ran configured local CI against the starting checkout: `node --test bootstrap/factory.test.mjs` passed all 170 tests, with no failures or skips.

## Knowledge-base updates

None. Record the release and digest in the CI runner definition. Shared testing guidance and Dagger integration are separate work.
