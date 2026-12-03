"""Installed-ESLint tests against disposable Git checkouts."""

from __future__ import annotations

import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from ci.check import lint_tracked_paths, tracked_lint_paths


REPOSITORY_ROOT = Path(__file__).resolve().parents[1]


class InstalledEslintCheckoutTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.temporary_directory = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.temporary_directory.cleanup)
        cls.root = Path(cls.temporary_directory.name) / "checkout"
        cls.root.mkdir()
        for name in ("package.json", "package-lock.json", "eslint.config.mjs"):
            shutil.copy2(REPOSITORY_ROOT / name, cls.root / name)
        (cls.root / ".gitignore").write_text("node_modules/\n", encoding="utf-8")
        (cls.root / "ci").mkdir()
        shutil.copy2(REPOSITORY_ROOT / "ci" / "check.py", cls.root / "ci" / "check.py")
        subprocess.run(["git", "init", "-q"], cwd=cls.root, check=True)
        subprocess.run(
            ["git", "config", "user.email", "test@example.invalid"],
            cwd=cls.root,
            check=True,
        )
        subprocess.run(
            ["git", "config", "user.name", "Test"], cwd=cls.root, check=True
        )
        npm_ci = ["cmd.exe", "/c", "npm", "ci"]
        if os.name != "nt":
            npm_ci = ["npm", "ci"]
        subprocess.run(npm_ci, cwd=cls.root, check=True)

    def setUp(self) -> None:
        self.git("reset", "--quiet")
        shutil.rmtree(self.root / ".factory", ignore_errors=True)

    def write(self, name: str, content: str) -> bytes:
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        data = content.encode("utf-8")
        path.write_bytes(data)
        return data

    def git(self, *args: str) -> None:
        subprocess.run(["git", *args], cwd=self.root, check=True)

    def run_lint_capturing_output(self, paths: list[str]) -> subprocess.CompletedProcess[str]:
        original_run = subprocess.run

        def capture_eslint(*args: object, **kwargs: object) -> subprocess.CompletedProcess[str]:
            kwargs["capture_output"] = True
            kwargs["text"] = True
            return original_run(*args, **kwargs)  # type: ignore[arg-type]

        with patch("ci.check.subprocess.run", side_effect=capture_eslint):
            try:
                lint_tracked_paths(self.root, paths)
            except subprocess.CalledProcessError as error:
                return subprocess.CompletedProcess(
                    error.cmd, error.returncode, error.stdout, error.stderr
                )
        return subprocess.CompletedProcess([], 0, "", "")

    def test_dot_directory_json_and_front_matter_markdown_pass(self) -> None:
        json_name = ".factory/config.json"
        markdown_name = ".factory/guide.md"
        bracketed_name = ".factory/[tracked].json"
        self.write(json_name, '{"enabled": true}\n')
        self.write(
            markdown_name,
            "---\ntitle: Guide\n---\n\n[valid link](https://example.invalid)\n",
        )
        self.write(bracketed_name, '{"ok": true}\n')
        self.git("add", json_name, markdown_name, bracketed_name)

        paths = tracked_lint_paths(self.root)
        self.assertEqual(set(paths), {json_name, markdown_name, bracketed_name})
        result = self.run_lint_capturing_output(paths)
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_unstaged_violations_fail_without_rewriting_files(self) -> None:
        json_name = ".factory/config.json"
        markdown_name = ".factory/guide.md"
        valid_json = '{"enabled": true}\n'
        valid_markdown = "---\ntitle: Guide\n---\n\nA paragraph.\n"
        self.write(json_name, valid_json)
        self.write(markdown_name, valid_markdown)
        self.git("add", json_name, markdown_name)

        cases = (
            (json_name, '{"broken":\n', "Parsing error"),
            (json_name, '{"key": 1, "key": 2}\n', "duplicate"),
            (
                markdown_name,
                "---\ntitle: Guide\n---\n\n<!-- eslint-disable markdown/no-empty-links -->\n\n[empty]()\n",
                "markdown/no-empty-links",
            ),
        )
        for name, invalid_content, expected_message in cases:
            with self.subTest(path=name, diagnostic=expected_message):
                original = self.write(name, invalid_content)
                result = self.run_lint_capturing_output(tracked_lint_paths(self.root))
                output = f"{result.stdout}\n{result.stderr}"
                self.assertNotEqual(result.returncode, 0, output)
                self.assertIn(str((self.root / name).resolve()), output)
                self.assertIn(expected_message.casefold(), output.casefold())
                self.assertEqual((self.root / name).read_bytes(), original)
                self.write(name, valid_json if name == json_name else valid_markdown)

    def test_root_config_applies_despite_untracked_nested_config(self) -> None:
        name = "nested/data.json"
        self.write(name, '{"key": 1, "key": 2}\n')
        self.write(
            "nested/eslint.config.mjs",
            'export default [{ files: ["**/*.json"], rules: { "json/no-duplicate-keys": "off" } }];\n',
        )
        self.git("add", name)

        selected = tracked_lint_paths(self.root)
        self.assertEqual(selected, [name])
        result = self.run_lint_capturing_output(selected)
        output = f"{result.stdout}\n{result.stderr}"
        self.assertNotEqual(result.returncode, 0, output)
        self.assertIn("duplicate", output.casefold())

    def test_force_staged_node_modules_file_is_linted_but_untracked_sibling_is_not(self) -> None:
        selected_name = "node_modules/selected.json"
        untracked_name = "node_modules/untracked.json"
        self.write(selected_name, '{"valid": true}\n')
        self.write(untracked_name, '{"invalid":\n')
        self.git("add", "-f", selected_name)

        selected = tracked_lint_paths(self.root)
        self.assertEqual(selected, [selected_name])
        result = self.run_lint_capturing_output(selected)
        self.assertEqual(result.returncode, 0, f"{result.stdout}\n{result.stderr}")

        invalid = self.write(selected_name, '{"broken":\n')
        result = self.run_lint_capturing_output(tracked_lint_paths(self.root))
        output = f"{result.stdout}\n{result.stderr}"
        self.assertNotEqual(result.returncode, 0, output)
        self.assertIn(str((self.root / selected_name).resolve()), output)
        self.assertIn("Parsing error", output)
        self.assertEqual((self.root / selected_name).read_bytes(), invalid)

    @unittest.skipUnless(os.name == "nt", "directory junctions require Windows")
    def test_junction_parent_does_not_expose_untracked_lint_input(self) -> None:
        from _winapi import CreateJunction

        redirected = "junction-parent/data.json"
        safe = "regular.json"
        self.write(redirected, '{"valid": true}\n')
        self.write(safe, '{"valid": true}\n')
        self.git("add", redirected, safe)

        parent = self.root / "junction-parent"
        shutil.rmtree(parent)
        target = self.root / "untracked-target"
        invalid = self.write("untracked-target/data.json", '{"broken":\n')
        CreateJunction(str(target), str(parent))
        self.addCleanup(parent.rmdir)
        self.assertTrue(parent.is_junction())

        selected = tracked_lint_paths(self.root)
        self.assertEqual(selected, [safe])
        result = self.run_lint_capturing_output(selected)
        self.assertEqual(result.returncode, 0, f"{result.stdout}\n{result.stderr}")
        with patch("ci.check.subprocess.run") as run:
            with self.assertRaisesRegex(ValueError, redirected):
                lint_tracked_paths(self.root, [redirected])
            run.assert_not_called()
        self.assertEqual((target / "data.json").read_bytes(), invalid)

    def test_bracketed_untracked_invalid_file_is_linted_only_after_staging(self) -> None:
        tracked_name = ".factory/[tracked].json"
        lookalike_name = ".factory/[untracked].json"
        self.write(tracked_name, '{"valid": true}\n')
        self.write(lookalike_name, '{"invalid":\n')
        self.git("add", tracked_name)

        selected = tracked_lint_paths(self.root)
        self.assertEqual(selected, [tracked_name])
        self.assertEqual(self.run_lint_capturing_output(selected).returncode, 0)

        self.git("add", lookalike_name)
        selected = tracked_lint_paths(self.root)
        self.assertEqual(set(selected), {tracked_name, lookalike_name})
        result = self.run_lint_capturing_output(selected)
        output = f"{result.stdout}\n{result.stderr}"
        self.assertNotEqual(result.returncode, 0, output)
        self.assertIn(str((self.root / lookalike_name).resolve()), output)
        self.assertIn("Parsing error", output)
        self.assertEqual((self.root / lookalike_name).read_bytes(), b'{"invalid":\n')


if __name__ == "__main__":
    unittest.main()
