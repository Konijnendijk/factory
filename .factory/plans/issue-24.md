# Issue #24: Build a runnable Python Temporal worker skeleton

## Goal and scope

Build a worker image that runs a foreground Python process without Temporal or credentials. This issue covers the worker portion of [R1, R3, AC1, and AC2](../../specs/python-app-skeletons.md#r3-worker-startup). Do not add a Temporal SDK or service, polling, workflows, activities, or unused runtime dependencies. The bridge, Behave scenario, shared static checks, and Dagger CI are separate work.

## Implementation

- Registered `apps/worker` in the workspace and regenerated the shared lock with uv 0.13.12. The worker has no runtime dependencies. Its typed Python module waits in the foreground without network or Temporal access and exits cleanly on termination.
- Added a repository-root Docker build with digest-pinned Python 3.15.2 and uv 0.13.12. The builder validates the full workspace lock, installs only the selected app without default dependency groups, and copies only that environment into the non-root runtime. The Dockerfile-specific context excludes local caches and other app source while retaining workspace manifests for lock validation.
- Documented building the worker image under **Develop** and running, inspecting, stopping, and removing the container under **Run** in the root README.

## Earlier PR #41 README review

[Earlier feedback](https://github.com/Konijnendijk/factory/pull/41#discussion_r4791182763): Fold the worker instructions into the existing README **Develop** and **Run** sections. This is a documentation-only change.

- [x] Moved the repository-root image build and Linux container engine prerequisite to **Develop**. Put the worker's start, inspection, stop, and removal commands directly under **Run**, without a separate **Worker skeleton** heading. Kept the bootstrap setup link and the expected `true 0` output.
- [x] Reviewed the README diff against the feedback and the worker Dockerfile. Verified that all five Docker commands are unchanged and in build-to-cleanup order, with the same image tag and container name.
- [x] Verified the committed follow-up (`c3acf4f`). The diff from the reviewed head changes only the README and this plan and passes `git diff --check`. Configured local CI passed all 170 bootstrap tests with no failures.

## Rebase onto current main

- Rebased PR #41 onto `bf6d558`. Kept the worker instructions and workspace member, preserved the removal of the unused Dagger SDK group, and regenerated `uv.lock` with pinned uv `0.13.12`.
- The worker sources and Dockerfile are unchanged from the previous PR tip. `uv lock --check`, the Linux image build, the no-network worker smoke check and clean shutdown, and all 170 bootstrap tests passed after the rebase.

## PR #41 follow-up: document only worker startup

[Selected feedback](https://github.com/Konijnendijk/factory/pull/41#discussion_r4804005999) asks to document only how to start the worker in the reviewed **Run** block. Keep the image build under **Develop** and leave the unrelated bootstrap setup link and worker implementation unchanged.

- [x] Kept the build link and the existing `docker run` command. Removed the inspection, expected `true 0` output, and stop and removal instructions.
- [x] Reviewed the README diff: **Run** gives only the worker startup step, the image tag matches the unchanged **Develop** build command, and the bootstrap setup link is unchanged. `git diff --check` passed, and configured local CI passed all 170 bootstrap tests before commit. The worker image and entry point are unchanged; prior runtime evidence is retained below.

Baseline: The checkout was clean at `c86ce58` with no commits after the task start. The reviewed inspection and cleanup instructions are still present. Configured local CI passed all 170 bootstrap tests before this edit; those tests do not check the README instructions.

## Tests and evidence

| Check | Level | Result |
| --- | --- | --- |
| Local worker startup | Process smoke | Locked workspace sync passed. The installed worker was still running after two seconds without Temporal. |
| Image build | Build integration | Built from the repository root with Docker Desktop's Linux/amd64 engine (29.1.3). The builder installed only `factory-worker`. |
| Missing and stale locks | Build integration | Separate disposable contexts failed: the missing lock was rejected while copying build inputs, and uv rejected the stale lock during `--locked` sync after the app gained a dependency. No lock was created or rewritten. |
| Image startup and shutdown | Container smoke | With networking and restarts disabled, the same foreground Python process remained alive across three seconds with zero restarts. `docker stop` gave exit code 0. |
| Image isolation | Build integration | The runtime Python environment contained only `factory-worker` and ran as user 65532. A disposable build with a second workspace member and its own dependency also contained only `factory-worker`. |
| Static and bootstrap checks | Regression | Ruff lint and format checks and mypy with `--disallow-untyped-defs` passed for the worker. The configured Node suite passed all 170 tests. |

## Knowledge-base updates

None. Document worker startup in the README. The spec's shared testing best-practices entry is separate work.
