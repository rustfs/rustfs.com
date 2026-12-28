#!/usr/bin/env python3
"""Refresh the official rc binary from the latest rustfs/cli release."""

from __future__ import annotations

import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
from pathlib import Path

RELEASES_LATEST = "https://github.com/rustfs/cli/releases/latest"
TAG_RE = re.compile(r"^v\d+\.\d+\.\d+$")
VERSION_RE = re.compile(r"\b(\d+\.\d+\.\d+)\b")
DOWNLOAD_TIMEOUT_SEC = 60


def resolve_latest_tag(opener: urllib.request.OpenerDirector | None = None) -> str:
    request = urllib.request.Request(RELEASES_LATEST, method="HEAD")
    open_url = opener.open if opener is not None else urllib.request.urlopen
    with open_url(request, timeout=20) as response:
        final_url = response.geturl()
    tag = final_url.rstrip("/").rsplit("/", 1)[-1]
    if not TAG_RE.match(tag):
        raise RuntimeError(f"Could not resolve the latest rustfs/cli release tag from {final_url}")
    return tag


def installed_version(rc_bin: Path) -> str:
    if not rc_bin.exists():
        return ""
    result = subprocess.run(
        [str(rc_bin), "--version"],
        check=False,
        capture_output=True,
        text=True,
        timeout=10,
    )
    return (result.stdout or result.stderr).strip()


def version_matches(version_text: str, tag: str) -> bool:
    match = VERSION_RE.search(version_text)
    return bool(match and match.group(1) == tag.lstrip("v"))


def install_release(rc_bin: Path, tag: str) -> None:
    if not TAG_RE.match(tag):
        raise RuntimeError(f"Refusing to install unexpected rc tag {tag}")

    asset = f"rustfs-cli-linux-amd64-{tag}.tar.gz"
    url = f"https://github.com/rustfs/cli/releases/download/{tag}/{asset}"
    rc_bin.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix="rc-update-") as tmp:
        archive = Path(tmp) / asset
        with urllib.request.urlopen(url, timeout=DOWNLOAD_TIMEOUT_SEC) as response:
            with archive.open("wb") as handle:
                shutil.copyfileobj(response, handle)
        with tarfile.open(archive, "r:gz") as tar:
            member = tar.getmember("rc")
            extracted = tar.extractfile(member)
            if extracted is None:
                raise RuntimeError(f"Release archive {asset} did not contain rc")
            staged = Path(tmp) / "rc"
            with staged.open("wb") as handle:
                shutil.copyfileobj(extracted, handle)
        staged.chmod(0o755)
        staged_version = installed_version(staged)
        if not version_matches(staged_version, tag):
            raise RuntimeError(
                f"Downloaded rc did not report {tag}: {staged_version or 'empty version'}"
            )
        incoming = rc_bin.with_name(f"{rc_bin.name}.new")
        shutil.copy2(staged, incoming)
        incoming.chmod(0o755)
        os.replace(incoming, rc_bin)


def refresh_rc(rc_bin: Path) -> str:
    tag = resolve_latest_tag()
    current = installed_version(rc_bin)
    if rc_bin.exists() and version_matches(current, tag):
        return current or f"rc {tag.lstrip('v')}"
    install_release(rc_bin, tag)
    updated = installed_version(rc_bin)
    if not version_matches(updated, tag):
        raise RuntimeError(f"Installed rc did not report {tag}: {updated or 'empty version'}")
    return updated


def main() -> None:
    dest = Path(sys.argv[1] if len(sys.argv) > 1 else os.environ.get("RC_BIN", "/usr/local/bin/rc"))
    print(refresh_rc(dest), flush=True)


if __name__ == "__main__":
    main()
