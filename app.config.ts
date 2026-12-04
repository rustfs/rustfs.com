// Site configuration
export const SITE_CONFIG = {
  primaryDomain: 'https://rustfs.com',
  secondaryDomain: 'https://rustfs.com.cn',
  docsDomain: 'https://docs.rustfs.com',
  ogImagePath: '/images/og/rustfs-og.png',
  logoPath: '/android-chrome-512x512.png',
  twitterHandle: '@rustfsofficial',
  discordUrl: 'https://discord.gg/NcKBCEJp6P',
} as const

// Site meta information
export const SITE_METADATA = {
  title: "RustFS | High-Performance S3 Object Storage for AI & Cloud-Native",
  description: 'RustFS is an open-source, Apache 2.0-licensed distributed object storage system built in Rust.',
  keywords: 'RustFS, object storage, distributed storage, open source, Rust, Amazon S3, Apache 2.0, cloud native storage, AI infrastructure',
} as const

// Download link configuration
export const DOWNLOAD_CONFIG = {
  GITHUB_REPO: 'rustfs/rustfs',
  GITHUB_API_BASE: 'https://api.github.com/repos/rustfs/rustfs',
  RELEASE_PAGE: 'https://github.com/rustfs/rustfs/releases'
} as const

// System identifier configuration
export const SYSTEM_CONFIG = {
  WINDOWS: 'windows',
  LINUX: 'linux',
  MACOS: 'macos',
  DOCKER: 'docker'
} as const

// Version selection options
export const VERSION_CONFIG = {
  LATEST: 'latest',
  STABLE: 'stable',
  ALPHA: 'alpha',
  NIGHTLY: 'nightly'
} as const

// Download option key type
export type DownloadOptionKey = 'windows' | 'macos' | 'linux' | 'docker' | 'fallback';

// Download option interface
export interface DownloadOption {
  key: DownloadOptionKey;
  label: string;
  description: string;
}

// App configuration
export const appConfig = {
  downloads: {
    windows: 'https://dl.rustfs.com/artifacts/rustfs/rustfs-windows-x86_64-latest.zip',
    macos: 'https://dl.rustfs.com/artifacts/rustfs/rustfs-macos-aarch64-latest.zip',
    linux: 'https://dl.rustfs.com/artifacts/rustfs/rustfs-linux-x86_64-musl-latest.zip',
    docker: 'https://hub.docker.com/r/rustfs/rustfs',
    fallback: 'https://github.com/rustfs/rustfs/releases'
  },
  downloadOptions: [
    {
      key: 'windows' as DownloadOptionKey,
      label: 'Windows',
      description: 'For Windows 10/11'
    },
    {
      key: 'macos' as DownloadOptionKey,
      label: 'macOS',
      description: 'For macOS 10.15+'
    },
    {
      key: 'linux' as DownloadOptionKey,
      label: 'Linux',
      description: 'For various Linux distributions'
    },
    {
      key: 'docker' as DownloadOptionKey,
      label: 'Docker',
      description: 'Deploy using Docker containers'
    },
    {
      key: 'fallback' as DownloadOptionKey,
      label: 'Other Platforms',
      description: 'View all available versions'
    }
  ]
} as const;
