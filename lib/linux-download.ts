import type { GitHubRelease } from './github';

const releaseBase = 'https://dl.rustfs.com/artifacts/rustfs/release';

// The CDN lists versioned DEB/RPM files, but only ZIP archives have latest aliases.
export const verifiedLinuxVersion = '1.1.0';

export function findLinuxReleaseAsset(
  release: GitHubRelease | null,
  arch: 'x86_64' | 'aarch64',
  variant: 'musl' | 'gnu',
  extension: 'zip' | 'deb' | 'rpm',
) {
  const version = release ? release.tag_name.replace(/^v/, '') : verifiedLinuxVersion;
  const filename = `rustfs-linux-${arch}-${variant}-v${version}.${extension}`;
  // Reject unrelated archives, checksum sidecars and inconsistent release tags.
  const available = (variant === 'gnu' || extension === 'zip')
    && /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(version)
    && (!release || release.assets.some(asset => asset.name === filename));
  if (!available) return null;
  return { filename, url: `${releaseBase}/${filename}` };
}
