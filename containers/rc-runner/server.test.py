#!/usr/bin/env python3
import sys
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))

import server
from server import _command_words, validate_command


class RunnerWorkspaceTest(unittest.TestCase):
    def test_empty_files_and_directories_count_toward_both_quotas(self) -> None:
        with (
            tempfile.TemporaryDirectory() as root,
            patch.object(server, "SESSION_ROOT", Path(root)),
            patch.object(server, "MAX_SESSION_ENTRIES", 2),
            patch.object(server, "MAX_RUNNER_ENTRIES", 5),
        ):
            work = Path(root) / "first" / "work"
            work.mkdir(parents=True)
            session = {"work": work}
            (work / "prefix").mkdir()
            self.assertFalse(server._quota_exceeded(session))
            (work / "prefix" / "empty").touch()
            self.assertTrue(server._quota_exceeded(session))
            server._drop_workspace_files(session)
            other = Path(root) / "second" / "work"
            other.mkdir(parents=True)
            (other / "empty").touch()
            self.assertFalse(server._quota_exceeded(session))
            (work / "empty").touch()
            self.assertTrue(server._quota_exceeded(session))

    def test_counts_allocated_blocks_and_preserves_logical_byte_limit(self) -> None:
        with tempfile.TemporaryDirectory() as root:
            path = Path(root) / "data"
            path.write_bytes(b"x")
            allocated = path.stat().st_blocks * 512
            self.assertGreater(allocated, 1)
            self.assertTrue(server._tree_over_quota(Path(root), allocated - 1, 1))
            self.assertFalse(server._tree_over_quota(Path(root), allocated, 1))
            with path.open("wb") as stream:
                stream.truncate(1024 * 1024)
            self.assertTrue(server._tree_over_quota(Path(root), 1024 * 1024 - 1, 1))

    def test_concurrent_setup_cannot_claim_the_same_slot(self) -> None:
        ready = threading.Barrier(2, timeout=5)

        def setup(args, session):
            ready.wait()
            return server.subprocess.CompletedProcess(args, 0)

        with (
            tempfile.TemporaryDirectory() as root,
            patch.object(server, "SESSION_ROOT", Path(root)),
            patch.object(server, "MAX_ACTIVE_SESSIONS", 1),
            patch.object(server, "_sessions", {}),
            patch.object(server, "_session_creates", []),
            patch.object(server, "_run_rc", side_effect=setup),
            ThreadPoolExecutor(max_workers=2) as pool,
        ):
            attempts = [pool.submit(server.create_session) for _ in range(2)]
            errors = [task.exception() for task in attempts if task.exception()]
            self.assertEqual(len(errors), 1)
            self.assertIsInstance(errors[0], server.RunnerBusy)
            self.assertEqual(len(server._sessions), 1)
            self.assertEqual({p.name for p in Path(root).iterdir()}, set(server._sessions))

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
