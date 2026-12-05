"""Locked checks and image builds for the Factory workspace."""

import dagger
from dagger import dag, function, object_type

PLATFORM = dagger.Platform("linux/amd64")
PYTHON_IMAGE = (
    "docker.io/library/python:3.15.2-slim-bookworm"
    "@sha256:498829c717b1e59fc42f0e7865eafe4e04ca0f70a3769d4ae70ba218df54507c"
)
UV_IMAGE = (
    "ghcr.io/astral-sh/uv:0.13.12"
    "@sha256:9a080616fc96583cc7014041433121eec66b0e00d255a25b4d9ba81397716fbb"
)
NODE_IMAGE = (
    "docker.io/library/node:24.16.0-bookworm-slim"
    "@sha256:2c87ef9bd3c6a3bd4b472b4bec2ce9d16354b0c574f736c476489d09f560a203"
)
ENGINE_VERSION = "v0.21.12"
EXCLUDE = [
    "**/.git",
    "bootstrap/.factory-local",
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


def _runner(image: str, source: dagger.Directory) -> dagger.Container:
    return (
        dag.container(platform=PLATFORM)
        .from_(image)
        .with_directory("/workspace", source)
        .with_workdir("/workspace")
    )


async def _check_python(source: dagger.Directory) -> None:
    uv = dag.container(platform=PLATFORM).from_(UV_IMAGE).file("/uv")
    runner = (
        _runner(PYTHON_IMAGE, source)
        .with_file("/usr/local/bin/uv", uv)
        .with_env_variable("UV_PYTHON_DOWNLOADS", "never")
        .with_env_variable("UV_LINK_MODE", "copy")
        .with_mounted_cache("/root/.cache/uv", dag.cache_volume("factory-ci-uv"))
        .with_exec(["uv", "sync", "--locked", "--all-packages"])
    )
    for args in (
        ["ruff", "check", "apps", "tests"],
        ["ruff", "format", "--check", "apps", "tests"],
        ["mypy", "apps", "tests"],
        ["lint-imports"],
        ["pytest", "tests/unit"],
    ):
        runner = runner.with_exec(["uv", "run", "--no-sync", *args])
    await runner.sync()


async def _check_docs(source: dagger.Directory) -> None:
    await (
        _runner(NODE_IMAGE, source)
        .with_mounted_cache("/root/.npm", dag.cache_volume("factory-ci-npm"))
        .with_exec(["test", "-f", "package-lock.json"])
        .with_exec(["npm", "ci", "--no-audit", "--no-fund"])
        .with_exec(["npm", "run", "lint:docs"])
        .sync()
    )


def _image_archive(source: dagger.Directory, app: str) -> dagger.File:
    return source.docker_build(
        dockerfile=f"apps/{app}/Dockerfile", platform=PLATFORM
    ).as_tarball(forced_compression=dagger.ImageLayerCompression.Gzip)


@object_type
class FactoryCi:
    @function
    async def verify(self, workspace: dagger.Workspace) -> str:
        """Check the working tree and build both Linux app image archives."""
        engine = await dag.version()
        if engine != ENGINE_VERSION:
            msg = f"Expected Dagger engine {ENGINE_VERSION}, got {engine}."
            raise RuntimeError(msg)

        source = await _workspace_source(workspace).sync()
        await _check_python(source)
        await _check_docs(source)
        await (
            source.docker_build(dockerfile="ci/hadolint/Dockerfile", platform=PLATFORM)
            .with_exec([])
            .sync()
        )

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
