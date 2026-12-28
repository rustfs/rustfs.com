#!/usr/bin/env python3
import io
import sys
import tarfile
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))

from update_rc import TAG_RE, install_release, version_matches


class UpdateRcTest(unittest.TestCase):
    def test_accepts_release_tags(self) -> None:
        self.assertTrue(TAG_RE.match("v0.1.40"))
        self.assertFalse(TAG_RE.match("latest"))
        self.assertFalse(TAG_RE.match("v0.1.40-rc1"))

    def test_matches_installed_version(self) -> None:
        self.assertTrue(version_matches("rc 0.1.40", "v0.1.40"))
        self.assertFalse(version_matches("rc 0.1.39", "v0.1.40"))
        self.assertFalse(version_matches("", "v0.1.40"))

    def test_keeps_installed_binary_when_download_reports_the_wrong_version(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            dest = Path(tmp) / "rc"
            dest.write_text("#!/bin/sh\necho rc 0.1.40\n", encoding="utf-8")
            dest.chmod(0o755)

            archive = Path(tmp) / "bad.tar.gz"
            stub = Path(tmp) / "stub-rc"
            stub.write_text("#!/bin/sh\necho rc 0.0.1\n", encoding="utf-8")
            stub.chmod(0o755)
            with tarfile.open(archive, "w:gz") as tar:
                tar.add(stub, arcname="rc")

            class FakeResponse(io.BytesIO):
                def __enter__(self) -> "FakeResponse":
                    return self

                def __exit__(self, *args: object) -> None:
                    return None

            payload = archive.read_bytes()

            def fake_urlopen(url: str, timeout: int = 0) -> FakeResponse:
                self.assertGreater(timeout, 0)
                return FakeResponse(payload)

            with patch("update_rc.urllib.request.urlopen", side_effect=fake_urlopen):
                with self.assertRaises(RuntimeError):
                    install_release(dest, "v0.1.40")

            self.assertEqual(dest.read_text(encoding="utf-8"), "#!/bin/sh\necho rc 0.1.40\n")


if __name__ == "__main__":
    unittest.main()
