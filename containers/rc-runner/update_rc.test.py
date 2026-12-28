#!/usr/bin/env python3
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from update_rc import TAG_RE, version_matches


class UpdateRcTest(unittest.TestCase):
    def test_accepts_release_tags(self) -> None:
        self.assertTrue(TAG_RE.match("v0.1.40"))
        self.assertFalse(TAG_RE.match("latest"))
        self.assertFalse(TAG_RE.match("v0.1.40-rc1"))

    def test_matches_installed_version(self) -> None:
        self.assertTrue(version_matches("rc 0.1.40", "v0.1.40"))
        self.assertFalse(version_matches("rc 0.1.39", "v0.1.40"))
        self.assertFalse(version_matches("", "v0.1.40"))


if __name__ == "__main__":
    unittest.main()
