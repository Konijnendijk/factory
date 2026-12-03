"""Temporary-checkout tests for tracked lint path selection."""

from __future__ import annotations

import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from ci.check import lint_tracked_paths, tracked_lint_paths


class TrackedLintPathsTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary_directory.cleanup)
        self.root = Path(self.temporary_directory.name)
        self.git("init", "-q")
        self.git("config", "user.email", "test@example.invalid")
        self.git("config", "user.name", "Test")

    def git(self, *arguments: str) -> subprocess.CompletedProcess[bytes]:
        return subprocess.run(
            ["git", *arguments],
            cwd=self.root,
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )

    def add_file(self, name: str) -> Path:
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text("{}\n", encoding="utf-8")
        return path

    def test_selects_dotfiles_newly_staged_files_and_literal_names_only(self) -> None:
        names = [
            ".hidden/config.json",
            "space name.md",
            "[brackets].json",
            "café.md",
            "-leading.json",
        ]
        for name in names:
            self.add_file(name)
        self.git("add", ".")
        self.add_file("untracked.json")

        self.assertEqual(tracked_lint_paths(self.root), sorted(names, key=os.fsencode))

    def test_skips_missing_directories_symlinks_and_symlinked_parents(self) -> None:
        names = ["deleted.json", "directory.md", "linked.json", "parent/child.json"]
        for name in names:
            self.add_file(name)
        self.git("add", ".")

        (self.root / "deleted.json").unlink()
        directory = self.root / "directory.md"
        directory.unlink()
        directory.mkdir()
        target = self.root / "outside.json"
        target.write_text("{}\n", encoding="utf-8")
        self.assertEqual(
            tracked_lint_paths(self.root), ["linked.json", "parent/child.json"]
        )
        (self.root / "linked.json").unlink()
        try:
            (self.root / "linked.json").symlink_to(target)
        except (OSError, NotImplementedError) as error:
            self.skipTest(f"file symlink creation is unavailable: {error}")

        parent = self.root / "parent"
        parent.rename(self.root / "real-parent")
        try:
            parent.symlink_to(self.root / "real-parent", target_is_directory=True)
        except (OSError, NotImplementedError) as error:
            self.assertEqual(tracked_lint_paths(self.root), [])
            self.skipTest(f"directory symlink creation is unavailable: {error}")

        self.assertEqual(tracked_lint_paths(self.root), [])

    def test_empty_index_returns_empty_list(self) -> None:
        self.assertEqual(tracked_lint_paths(self.root), [])

    def test_git_failure_propagates(self) -> None:
        with patch(
            "ci.check.subprocess.run",
            side_effect=subprocess.CalledProcessError(128, ["git", "ls-files"]),
        ):
            with self.assertRaises(subprocess.CalledProcessError):
                tracked_lint_paths(self.root)

    def test_duplicate_git_output_is_returned_once_without_path_normalization(self) -> None:
        self.add_file("literal name.json")
        output = b"literal name.json\0literal name.json\0"
        completed = subprocess.CompletedProcess([], 0, stdout=output)
        with patch("ci.check.subprocess.run", return_value=completed) as run:
            self.assertEqual(tracked_lint_paths(self.root), ["literal name.json"])
        self.assertEqual(run.call_args.args[0], ["git", "ls-files", "-z", "--", "*.json", "*.md"])
        self.assertNotIn("shell", run.call_args.kwargs)


class LintTrackedPathsTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary_directory.cleanup)
        self.root = Path(self.temporary_directory.name)

    def test_runs_installed_eslint_once_with_literal_paths_from_root(self) -> None:
        paths = [".hidden/file [1].json", "-markdown.md"]
        for path in paths:
            destination = self.root / path
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_text("{}\n", encoding="utf-8")

        with patch("ci.check.subprocess.run") as run:
            lint_tracked_paths(self.root, paths)

        run.assert_called_once_with(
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
            cwd=self.root.resolve(),
            check=True,
        )

    def test_empty_input_skips_eslint(self) -> None:
        with patch("ci.check.subprocess.run") as run:
            lint_tracked_paths(self.root, [])
        run.assert_not_called()

    def test_rejects_missing_and_non_regular_paths_before_eslint(self) -> None:
        missing = "missing[glob].json"
        directory = self.root / "directory.md"
        directory.mkdir()
        for path in (missing, "directory.md"):
            with self.subTest(path=path), patch("ci.check.subprocess.run") as run:
                with self.assertRaises(ValueError) as raised:
                    lint_tracked_paths(self.root, [path])
                self.assertIn(path, str(raised.exception))
                run.assert_not_called()

    def test_eslint_failure_propagates(self) -> None:
        path = self.root / "valid.json"
        path.write_text("{}\n", encoding="utf-8")
        failure = subprocess.CalledProcessError(1, ["node", "eslint.js"])
        with patch("ci.check.subprocess.run", side_effect=failure):
            with self.assertRaises(subprocess.CalledProcessError) as raised:
                lint_tracked_paths(self.root, ["valid.json"])
        self.assertIs(raised.exception, failure)


if __name__ == "__main__":
    unittest.main()
