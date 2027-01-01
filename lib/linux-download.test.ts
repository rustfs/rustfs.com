import assert from "node:assert/strict";
import test from "node:test";
import { findLinuxReleaseAsset, verifiedLinuxVersion } from "./linux-download.ts";
import type { GitHubRelease } from "./github";

function release(tag: string, ...names: string[]): GitHubRelease {
  return {
    tag_name: tag, name: tag, published_at: "", html_url: "", prerelease: false, draft: false,
    assets: names.map(name => ({ name, browser_download_url: "", size: 0 })),
  };
}

test("Linux packages use verified versioned CDN URLs", () => {
  for (const arch of ["x86_64", "aarch64"] as const) {
    for (const [variant, extension] of [["musl", "zip"], ["gnu", "zip"], ["gnu", "deb"], ["gnu", "rpm"]] as const) {
      const filename = `rustfs-linux-${arch}-${variant}-v${verifiedLinuxVersion}.${extension}`;
      const asset = { filename, url: "https://dl.rustfs.com/artifacts/rustfs/release/" + filename };
      assert.deepEqual(findLinuxReleaseAsset(null, arch, variant, extension), asset);
      const version = release("v" + verifiedLinuxVersion, filename + ".sha256", filename);
      assert.deepEqual(findLinuxReleaseAsset(version, arch, variant, extension), asset);
    }
    assert.equal(findLinuxReleaseAsset(null, arch, "musl", "deb"), null);
    assert.equal(findLinuxReleaseAsset(null, arch, "musl", "rpm"), null);
  }
});

test("missing, checksum-only and mismatched assets have no download URL", () => {
  const filename = "rustfs-linux-x86_64-gnu-v2.0.0.deb";
  const find = (item: GitHubRelease) => findLinuxReleaseAsset(item, "x86_64", "gnu", "deb");
  assert.equal(find(release("v2.0.0")), null);
  assert.equal(find(release("v2.0.0", filename + ".sha256")), null);
  assert.equal(find(release("v2.0.1", filename)), null);
  assert.equal(find(release("2.0.0", filename))?.filename, filename);
});
