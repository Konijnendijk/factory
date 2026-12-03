"""Host-side helpers for selecting tracked lint inputs."""

from __future__ import annotations

import os
import stat
import subprocess
from pathlib import Path


def _is_regular_lint_file(root: Path, relative_path: str) -> bool:
    """Check for a regular file without traversing symlinks or junctions."""
    path = Path(relative_path)
    if path.is_absolute() or ".." in path.parts:
        return False

    current = root
    try:
        for index, part in enumerate(path.parts):
            current /= part
            info = os.lstat(current)
            if stat.S_ISLNK(info.st_mode):
                return False
            # Windows reports a junction as a directory, not as a symlink.
            if os.name == "nt" and info.st_reparse_tag == stat.IO_REPARSE_TAG_MOUNT_POINT:
                return False
            if index < len(path.parts) - 1 and not stat.S_ISDIR(info.st_mode):
                return False
        return bool(path.parts) and stat.S_ISREG(info.st_mode)
    except OSError:
        return False


def tracked_lint_paths(repository_root: str | os.PathLike[str]) -> list[str]:
    """Return distinct tracked JSON and Markdown paths present as regular files.

    Git supplies index paths, while existence and file-type checks inspect the
    current working tree. Git failures intentionally propagate to the caller.
    """
    root = Path(repository_root).resolve()
    result = subprocess.run(
        ["git", "ls-files", "-z", "--", "*.json", "*.md"],
        cwd=root,
        check=True,
        stdout=subprocess.PIPE,
    )

    selected: list[str] = []
    seen: set[str] = set()
    for path_bytes in result.stdout.split(b"\0"):
        if not path_bytes:
            continue
        path = os.fsdecode(path_bytes)
        if path not in seen and _is_regular_lint_file(root, path):
            selected.append(path)
            seen.add(path)
    return selected


def lint_tracked_paths(
    repository_root: str | os.PathLike[str], paths: list[str]
) -> None:
    """Run the installed ESLint on validated working-tree paths exactly once."""
    if not paths:
        return

    root = Path(repository_root).resolve()
    for path in paths:
        if not _is_regular_lint_file(root, path):
            raise ValueError(f"ESLint input is not a regular file: {path}")

    subprocess.run(
        [
            "node",
            "node_modules/eslint/bin/eslint.js",
            "--config",
            "eslint.config.mjs",
            "--ignore-pattern",
            "!**/node_modules/",
            "--no-inline-config",
            "--max-warnings=0",
            "--",
            *paths,
        ],
        cwd=root,
        check=True,
    )
