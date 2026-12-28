#!/usr/bin/env python3
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))

import server
from server import _command_words, validate_command


class RunnerWorkspaceTest(unittest.TestCase):
    def test_staged_files_are_scoped_to_the_command(self) -> None:
        with tempfile.TemporaryDirectory() as root, patch.object(server, "RC_BIN", sys.executable):
            work = Path(root).resolve() / "work"
            work.mkdir()
            session = {"home": root, "config": root, "work": work}
            existing = work / "existing"
            existing.touch()
            result = server._run_rc(
                ["-c", "import tempfile; print(tempfile.mkstemp()[1])"], session
            )
            result.check_returncode()
            staged = Path(result.stdout.strip())
            self.assertTrue(staged.is_relative_to(work))
            self.assertFalse(staged.exists())
            self.assertTrue(existing.exists())


class ValidateCommandTest(unittest.TestCase):
    def test_requires_rc_prefix(self) -> None:
        with self.assertRaises(ValueError):
            validate_command("ls rustfs")

    def test_accepts_ls(self) -> None:
        self.assertEqual(validate_command("rc ls rustfs"), ["ls", "rustfs"])

    def test_rejects_other_hosts(self) -> None:
        with self.assertRaises(ValueError):
            validate_command("rc alias set other https://example.com key secret")

    def test_rejects_parent_paths(self) -> None:
        with self.assertRaises(ValueError):
            validate_command("rc cp ../secret rustfs/bucket/")

    def test_rejects_exec(self) -> None:
        with self.assertRaises(ValueError):
            validate_command("rc find rustfs/demo --exec id")
        with self.assertRaises(ValueError):
            validate_command("rc object find rustfs/demo --exec=id")

    def test_rejects_attached_output_paths(self) -> None:
        with self.assertRaises(ValueError):
            validate_command("rc alias export --output=/tmp/outside.json")
        with self.assertRaises(ValueError):
            validate_command("rc alias export -o/tmp/outside.json")

    def test_rejects_alias_import(self) -> None:
        with self.assertRaises(ValueError):
            validate_command("rc alias import aliases.json")
        with self.assertRaises(ValueError):
            validate_command("rc --json alias import aliases.json")
        with self.assertRaises(ValueError):
            validate_command("rc alias --json import aliases.json")

    def test_skips_global_flags_when_reading_the_subcommand(self) -> None:
        self.assertEqual(
            _command_words(["--json", "alias", "import", "aliases.json"]),
            ["alias", "import", "aliases.json"],
        )
        self.assertEqual(
            _command_words(["alias", "--json", "import", "aliases.json"]),
            ["alias", "import", "aliases.json"],
        )

    def test_rejects_clustered_short_options(self) -> None:
        with self.assertRaises(ValueError):
            validate_command("rc alias export -qo/tmp/outside.json --force")
        with self.assertRaises(ValueError):
            validate_command("rc -qH x-amz-meta-probe:1 alias import aliases.json")

    def test_accepts_workspace_output(self) -> None:
        self.assertEqual(
            validate_command("rc alias export --output=aliases.json"),
            ["alias", "export", "--output=aliases.json"],
        )


if __name__ == "__main__":
    unittest.main()
