"""Locked checks and image builds for the Factory workspace."""

import dagger
from dagger import dag, function, object_type

PLATFORM = dagger.Platform("linux/amd64")
NODE_IMAGE = (
    "docker.io/library/node:24.16.0-bookworm-slim"
    "@sha256:2c87ef9bd3c6a3bd4b472b4bec2ce9d16354b0c574f736c476489d09f560a203"
)
ENGINE_VERSION = "v1.0.0-beta.31"
EXCLUDE = [
    "**/.git",
    "bootstrap/.factory-local",
    "ci/dagger/sdk",
    "ci/dagger/clients/core",
    "**/node_modules",
    "**/.venv",
    "**/__pycache__",
    "**/.cache",
    "**/.hypothesis",
    "**/.import_linter_cache",
    "**/.mypy_cache",
    "**/.pytest_cache",
    "**/.ruff_cache",
]


def _workspace_source(workspace: dagger.Workspace) -> dagger.Directory:
    # Local Workspace.directory passes these filters to host file sync. Do not
    # load an unfiltered directory and strip paths after the import.
    return workspace.directory("/", gitignore=True, exclude=EXCLUDE)


def _runner(base: dagger.Container, source: dagger.Directory) -> dagger.Container:
    return base.with_directory("/workspace", source).with_workdir("/workspace")


async def _check_python(source: dagger.Directory) -> None:
    tools = source.docker_build(
        dockerfile="apps/bridge/Dockerfile", platform=PLATFORM, target="python-tools"
    )
    runner = (
        _runner(tools, source)
        .with_env_variable("UV_LINK_MODE", "copy")
        .with_mounted_cache("/root/.cache/uv", dag.cache_volume("factory-ci-uv"))
        .with_exec(
            ["uv", "sync", "--locked", "--all-packages"], disable_dagger_in_dagger=True
        )
    )
    for args in (
        ["ruff", "check", "apps", "tests"],
        ["ruff", "format", "--check", "apps", "tests"],
        ["mypy", "apps", "tests"],
        ["lint-imports"],
        ["pytest", "tests/unit"],
    ):
        runner = runner.with_exec(
            ["uv", "run", "--no-sync", *args], disable_dagger_in_dagger=True
        )
    await runner.sync()


async def _check_docs(source: dagger.Directory) -> None:
    await (
        _runner(dag.container(platform=PLATFORM).from_(NODE_IMAGE), source)
        .with_mounted_cache("/root/.npm", dag.cache_volume("factory-ci-npm"))
        .with_exec(["test", "-f", "package-lock.json"], disable_dagger_in_dagger=True)
        .with_exec(
            ["npm", "ci", "--no-audit", "--no-fund"], disable_dagger_in_dagger=True
        )
        .with_exec(["npm", "run", "lint:docs"], disable_dagger_in_dagger=True)
        .sync()
    )


def _image_archive(source: dagger.Directory, app: str) -> dagger.File:
    return source.docker_build(
        dockerfile=f"apps/{app}/Dockerfile", platform=PLATFORM
    ).as_tarball(forced_compression=dagger.ImageLayerCompression.GZIP)


@object_type
class FactoryCi:
    # Don't cache the result: the current working tree is an implicit input.
    @function(cache="never")
    async def verify(self) -> str:
        """Check the working tree and build both Linux app image archives."""
        engine = await dag.version()
        # The published engine includes its revision as SemVer build metadata.
        if engine.partition("+")[0] != ENGINE_VERSION:
            msg = f"Expected Dagger engine {ENGINE_VERSION}, got {engine}."
            raise RuntimeError(msg)

        source = await _workspace_source(dag.current_workspace()).sync()
        # Lint both Dockerfiles before building the Python check tools.
        await (
            source.docker_build(dockerfile="ci/hadolint/Dockerfile", platform=PLATFORM)
            .with_exec([], disable_dagger_in_dagger=True)
            .sync()
        )
        await _check_python(source)
        await _check_docs(source)

        # All checks are evaluated above before starting either app build. Size
        # evaluates each lazy archive so failures cannot be deferred past verify.
        sizes = {}
        for app in ("bridge", "worker"):
            size = await _image_archive(source, app).size()
            if size == 0:
                msg = f"The {app} image archive is empty."
                raise RuntimeError(msg)
            sizes[app] = size
        return (
            f"Checks passed. Built linux/amd64 image archives: "
            f"bridge ({sizes['bridge']} bytes), worker ({sizes['worker']} bytes)."
        )
