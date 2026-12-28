#!/usr/bin/env python3
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from server import validate_command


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


if __name__ == "__main__":
    unittest.main()
