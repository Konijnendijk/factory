# Issue #25: Enforce Python style and typing with Ruff and mypy

## Goal and scope

Add shared Ruff and mypy settings to `pyproject.toml` for Python sources in `apps` and `tests`, including pytest examples and Behave steps and hooks. This task implements [R6](../../specs/python-app-skeletons.md#r6-python-style-and-static-verification) and [AC5](../../specs/python-app-skeletons.md#acceptance-criteria). The [issue clarification](https://github.com/Konijnendijk/factory/issues/25#issuecomment-7360110357) calls for enforcing absolute imports. Do not rewrite application or test sources, change dependency pins, or add Import Linter or Dagger integration.

## Implementation progress

- The clean starting commit `1ce16e5` provides the locked uv workspace from #22. No commits follow `task.start`. The lock already includes Ruff and mypy, but the root manifest has no settings for either tool and the checkout has no `apps` or `tests` directories.
- [x] Configure the root manifest. Use common Python source discovery for Ruff lint and format and keep lint non-fixing. Enable PEP 8 naming (`N`), import sorting (`I`), absolute imports (`TID252`), and `ANN204` for special-method return annotations. Set `C901` to 10, `PLR0912` to 12 branches, and `PLR0913` to 5 arguments. Enable mypy `disallow_untyped_defs` without globally suppressing import diagnostics.
- [x] Exercise the exact commands below after a locked development sync using disposable `apps` and `tests` trees. Remove the fixtures after testing. The diff is limited to configuration and this plan.

## Verification plan

Run these static checks from the workspace root after `uv sync --locked --all-packages`:

```sh
uv run --no-sync ruff check apps tests
uv run --no-sync ruff format --check apps tests
uv run --no-sync mypy apps tests
```

| Check | Level | Expected result |
| --- | --- | --- |
| Clean sources | Static | All three commands pass with typed, formatted examples in app code, pytest tests, and Behave step and hook files. |
| Ruff lint | Static | Introduce one violation at a time: PEP 8 naming, unsorted imports, a relative import, missing `__init__` return annotation, and each of the three structural limits. Assert the corresponding rule and a nonzero exit. Exercise the configured boundaries, not just obviously oversized functions. |
| Ruff format | Static | An isolated format deviation fails `ruff format --check`; confirm that both Ruff checks discover Python sources under both roots. |
| Mypy | Static | Separately test missing or incomplete annotations and an incompatible type in app, pytest, and Behave code. An intentionally missing import still produces a diagnostic. |
| Non-modification | Static | Compare fixture paths and file hashes before and after the checks, including failing cases. No source file changes. |
| Configured local CI | Bootstrap regression | The workflow's `node --test bootstrap/factory.test.mjs` check passes after implementation. This suite does not verify the Python configuration. |

## Verification results

- **Locked workspace:** `uv sync --locked --all-packages` succeeded with uv 0.13.12 and Python 3.15.2. The lock remained unchanged. Ruff 0.17.6 and mypy 2.4.1 came from that lock.
- **Static lint and format:** Typed app, pytest, and Behave fixtures passed the three documented checks. Negative cases verified naming, import sorting, sibling-relative imports, `__init__` return annotations, and formatting in each kind of fixture. Boundary cases verified that complexity 10, 12 branches, and five arguments do not trigger their respective rules, and the next value does. The 12-branch fixture intentionally exceeded the separate complexity limit.
- **Static typing:** Missing parameter annotations and incompatible return types each failed in app code, a pytest example, a Behave step, and a Behave hook. Only imports from the locked untyped Behave package are exempt; unrelated missing imports still fail. All checks left fixture paths and bytes unchanged, including on failure.
- **Bootstrap regression:** The configured Node suite passed all 170 tests. It does not cover the Python rules.

## Knowledge-base updates

None. Document any rule exceptions in the shared configuration. The standalone coding-style entry remains follow-up work.
