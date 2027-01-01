'use client'

import { dockerTrial, helmTrial } from '@/lib/install-commands'
import { Button } from '@/components/ui/button'
import { trackDownloadClick } from '@/lib/analytics'
import { cn, docs_url } from '@/lib/utils'
import { formatReleaseDate, formatVersion, getDownloadUrlForPlatform, type GitHubRelease } from '@/lib/github'
import AppleIcon from '@/public/svgs/brands/apple.svg'
import DockerIcon from '@/public/svgs/brands/docker.svg'
import KubernetesIcon from '@/public/svgs/brands/kubernetes.svg'
import LinuxIcon from '@/public/svgs/brands/linux.svg'
import WindowsIcon from '@/public/svgs/brands/windows.svg'
import Link from 'next/link'
import {
    ArrowLeftIcon,
    ArrowUpRightIcon,
    BookOpenIcon,
    DownloadIcon,
    LayersIcon,
    MessageCircleIcon,
    MonitorIcon,
    ServerIcon,
    TerminalIcon,
} from 'lucide-react'
import { useState, type ComponentType, type KeyboardEvent, type ReactNode } from 'react'
import CodeBlock from './code-block'
import Note from './common/note'
import InstallationTopology from './installation-topology'

interface ServerDownloadPageProps {
  release: GitHubRelease | null;
}

const linuxZipDownloadBase = 'https://dl.rustfs.com/artifacts/rustfs/release';
const linuxPackageDownloadBase = 'https://dl.rustfs.com/artifacts/rustfs/packages/release';

function findReleaseAsset(
  release: GitHubRelease | null,
  patterns: RegExp[],
  fallbackName: string,
  downloadBase: string,
) {
  const asset = release?.assets.find((candidate) =>
    patterns.some((pattern) => pattern.test(candidate.name))
  );
  const filename = asset?.name ?? fallbackName;

  return {
    url: `${downloadBase}/${filename}`,
    filename,
    isDirect: true,
  };
}

function SectionHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div>
      <div className="mb-8 max-w-4xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand">{eyebrow}</p>
        <h2 className="mt-4 max-w-3xl type-headline-md sm:type-headline-lg text-foreground">
          {title}
        </h2>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground">
          {description}
        </p>
      </div>
    </div>
  );
}

function ProductDownloadLink({
  href,
  eyebrow,
  title,
  description,
  methods,
  Icon,
}: {
  href: string;
  eyebrow: string;
  title: string;
  description: string;
  methods: string[];
  Icon: ComponentType<{ className?: string }>;
}) {
  return (
    <Link
      href={href}
      onClick={() => trackDownloadClick(href, title, "download_catalog")}
      className="motion-card group flex min-h-80 flex-col border border-border bg-card px-6 py-8 transition-colors hover:bg-muted/20 sm:px-8"
    >
      <div className="flex items-start justify-between gap-6">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-brand">{eyebrow}</p>
          <h2 className="mt-4 type-headline-md sm:type-headline-lg text-foreground">{title}</h2>
        </div>
        <span className="motion-icon-tile flex size-11 shrink-0 items-center justify-center text-brand">
          <Icon className="size-6" />
        </span>
      </div>

      <p className="mt-5 max-w-xl text-sm leading-7 text-muted-foreground">{description}</p>

      <div className="mt-8 flex flex-wrap gap-x-5 gap-y-3">
        {methods.map((method) => (
          <span key={method} className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {method}
          </span>
        ))}
      </div>

      <span className="mt-auto inline-flex items-center gap-2 pt-10 text-sm font-semibold text-brand">
        Choose install method
        <ArrowUpRightIcon className="motion-arrow size-4" />
      </span>
    </Link>
  );
}

function ReleasePanel({ release }: { release: GitHubRelease | null }) {
  const releaseUrl = release?.html_url ?? 'https://github.com/rustfs/rustfs/releases/latest';
  const publishedAt = release?.published_at ? formatReleaseDate(release.published_at, 'en-US') : 'GitHub latest';
  const version = release?.tag_name ? formatVersion(release.tag_name) : 'Latest';

  return (
    <a
      href={releaseUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="motion-card group relative block overflow-hidden border border-border bg-card/90 transition-colors hover:border-foreground/40"
      aria-label="Open current RustFS server release on GitHub"
    >
      <div className="relative p-5 sm:p-6">
        <div className="mb-5 grid grid-cols-[auto_1fr_auto] items-center gap-3 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          <span className="text-brand">Current version</span>
          <span className="h-px bg-border" />
          <span>{publishedAt}</span>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="type-display-md text-foreground">
              {version}
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              Server binaries, Docker images, and source archives.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-brand">
            View release
            <ArrowUpRightIcon className="motion-arrow size-4" />
          </span>
        </div>
      </div>
    </a>
  );
}

function ArtifactButton({
  href,
  label,
  icon,
}: {
  href: string;
  label: string;
  icon: ReactNode;
}) {
  return (
    <Button
      asChild
      variant="outline"
      size="lg"
      className="h-11 w-full justify-between border-border bg-card px-4 text-sm font-semibold text-foreground dark:border-border dark:bg-card"
    >
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackDownloadClick(href, label, "server_artifact")}
      >
        <span className="inline-flex items-center gap-2">
          {icon}
          {label}
        </span>
        <DownloadIcon data-icon="inline-end" className="size-4" />
      </a>
    </Button>
  );
}

type ServerInstallPath = {
  id: 'linux' | 'docker' | 'compose' | 'kubernetes' | 'workstation' | 'windows';
  label: string;
  title: string;
  summary: string;
  bestFor: string;
  Icon: ComponentType<{ className?: string }>;
  commandTitle?: string;
  command?: string[];
  chips: string[];
  actions?: {
    href: string;
    label: string;
    icon: ReactNode;
  }[];
};

const windowsLauncherInstallerUrl = 'https://github.com/rustfs/launcher/releases/latest/download/rustfs-launcher-windows-x86_64-latest-setup.exe';
const windowsLauncherRepositoryUrl = 'https://github.com/rustfs/launcher';
const windowsLauncherReleasesUrl = 'https://github.com/rustfs/launcher/releases';
const windowsLauncherChecksumsUrl = 'https://github.com/rustfs/launcher/releases/latest/download/SHA256SUMS';
const windowsLauncherInstallerFilename = 'rustfs-launcher-windows-x86_64-latest-setup.exe';

function WindowsLauncherInstall() {
  const steps = [
    {
      title: 'Download and install',
      body: 'Run the Windows installer. It installs for the current user and does not require administrator rights.',
    },
    {
      title: 'Choose a data folder',
      body: 'Choose an existing local folder for object data. Create the folder first if it does not already exist.',
    },
    {
      title: 'Launch RustFS',
      body: 'Click Launch RustFS. The app runs in the system tray and can update both RustFS Launcher and the bundled server.',
    },
  ];

  return (
    <div className="grid gap-5">
      <ol className="grid gap-3 sm:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.title} className="border border-border bg-background/50 p-5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-brand">
              {String(index + 1).padStart(2, '0')}
            </p>
            <h4 className="mt-3 text-base font-semibold text-foreground">{step.title}</h4>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">{step.body}</p>
          </li>
        ))}
      </ol>

      <dl className="grid gap-4 border border-border bg-background/50 p-5 sm:grid-cols-3 sm:p-6">
        <div>
          <dt className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">S3 API</dt>
          <dd className="mt-2 text-sm text-foreground">http://127.0.0.1:9000</dd>
          <dd className="mt-1 text-xs leading-5 text-muted-foreground">Listens on 0.0.0.0:9000</dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Web Console</dt>
          <dd className="mt-2 text-sm text-foreground">Port 9001</dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Default credentials</dt>
          <dd className="mt-2 text-sm text-foreground">rustfsadmin / rustfsadmin</dd>
        </div>
      </dl>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Button asChild size="lg" className="h-11 px-4 text-sm font-semibold">
          <a
            href={windowsLauncherInstallerUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackDownloadClick(windowsLauncherInstallerUrl, "Download for Windows", "windows_launcher")}
          >
            <DownloadIcon data-icon="inline-start" className="size-4" />
            Download for Windows
          </a>
        </Button>
        <Button asChild variant="outline" size="lg" className="h-11 px-4 text-sm font-semibold">
          <a
            href={windowsLauncherReleasesUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackDownloadClick(windowsLauncherReleasesUrl, "Releases", "windows_launcher_releases")}
          >
            Releases
            <ArrowUpRightIcon data-icon="inline-end" className="size-4" />
          </a>
        </Button>
        <Button asChild variant="outline" size="lg" className="h-11 px-4 text-sm font-semibold">
          <a
            href={windowsLauncherChecksumsUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackDownloadClick(windowsLauncherChecksumsUrl, "SHA256SUMS", "windows_launcher_checksums")}
          >
            SHA256SUMS
            <DownloadIcon data-icon="inline-end" className="size-4" />
          </a>
        </Button>
        <Button asChild variant="outline" size="lg" className="h-11 px-4 text-sm font-semibold">
          <a
            href={windowsLauncherRepositoryUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackDownloadClick(windowsLauncherRepositoryUrl, "GitHub", "windows_launcher_repo")}
          >
            GitHub
            <ArrowUpRightIcon data-icon="inline-end" className="size-4" />
          </a>
        </Button>
      </div>
      <p className="font-mono text-[11px] leading-5 text-muted-foreground">
        {windowsLauncherInstallerFilename}
      </p>
    </div>
  );
}

type ReleaseDownloadAsset = ReturnType<typeof findReleaseAsset>;

const linuxInstallScript = [
  'curl -O https://rustfs.com/install_rustfs.sh && bash install_rustfs.sh',
];

function ServerPackageCard({
  title,
  arch,
  asset,
}: {
  title: string;
  arch: string;
  asset: ReleaseDownloadAsset;
}) {
  return (
    <a
      href={asset.url}
      data-block-hover=""
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${title} package: ${asset.filename}`}
      title={asset.filename}
      onClick={() => trackDownloadClick(asset.url, title, "server_package")}
      className="motion-card group flex min-h-24 min-w-0 items-center justify-between gap-4 border border-border bg-card p-5 transition-colors hover:border-foreground/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{arch}</p>
        <h3 className="mt-2 truncate text-base font-semibold text-foreground">{title}</h3>
      </div>
      {asset.isDirect ? (
        <DownloadIcon className="motion-arrow size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
      ) : (
        <ArrowUpRightIcon className="motion-arrow size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
      )}
    </a>
  );
}

function ServerInstallCommandCard({
  method,
  title,
  summary,
  code,
}: {
  method: 'script' | 'rpm' | 'deb';
  title: string;
  summary: string;
  code: string[];
}) {
  return (
    <div className="border border-border bg-background/50 p-5 sm:p-6">
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-2 text-sm leading-7 text-muted-foreground">{summary}</p>
      <CodeBlock install={{ product: 'server', method }} code={code} title={title} className="mt-5" />
    </div>
  );
}

type LinuxServerMethod = {
  id: 'binary' | 'rpm' | 'deb';
  label: string;
};

function gnuPackageFallback(arch: 'x86_64' | 'aarch64', extension: 'deb' | 'rpm', release: GitHubRelease | null) {
  const tag = release?.tag_name.replace(/^v/, '');
  const versionLabel = tag ? `v${tag}` : 'latest';
  return `rustfs-linux-${arch}-gnu-${versionLabel}.${extension}`;
}

function LinuxServerInstall({ release }: { release: GitHubRelease | null }) {
  const x86Musl = findReleaseAsset(
    release,
    [/rustfs-linux-x86_64-musl.*\.zip/i],
    'rustfs-linux-x86_64-musl-latest.zip',
    linuxZipDownloadBase,
  );
  const x86Gnu = findReleaseAsset(
    release,
    [/rustfs-linux-x86_64-gnu.*\.zip/i],
    'rustfs-linux-x86_64-gnu-latest.zip',
    linuxZipDownloadBase,
  );
  const armMusl = findReleaseAsset(
    release,
    [/rustfs-linux-aarch64-musl.*\.zip/i],
    'rustfs-linux-aarch64-musl-latest.zip',
    linuxZipDownloadBase,
  );
  const armGnu = findReleaseAsset(
    release,
    [/rustfs-linux-aarch64-gnu.*\.zip/i],
    'rustfs-linux-aarch64-gnu-latest.zip',
    linuxZipDownloadBase,
  );
  const debAmd64 = findReleaseAsset(
    release,
    [/rustfs-linux-x86_64-gnu.*\.deb$/i],
    gnuPackageFallback('x86_64', 'deb', release),
    linuxPackageDownloadBase,
  );
  const debArm64 = findReleaseAsset(
    release,
    [/rustfs-linux-aarch64-gnu.*\.deb$/i],
    gnuPackageFallback('aarch64', 'deb', release),
    linuxPackageDownloadBase,
  );
  const rpmX86 = findReleaseAsset(
    release,
    [/rustfs-linux-x86_64-gnu.*\.rpm$/i],
    gnuPackageFallback('x86_64', 'rpm', release),
    linuxPackageDownloadBase,
  );
  const rpmArm64 = findReleaseAsset(
    release,
    [/rustfs-linux-aarch64-gnu.*\.rpm$/i],
    gnuPackageFallback('aarch64', 'rpm', release),
    linuxPackageDownloadBase,
  );
  const methods: LinuxServerMethod[] = [
    { id: 'binary', label: 'Binary' },
    { id: 'rpm', label: 'RPM' },
    { id: 'deb', label: 'DEB' },
  ];
  const [activeMethodId, setActiveMethodId] = useState<LinuxServerMethod['id']>(methods[0].id);
  const activeMethod = methods.find((method) => method.id === activeMethodId) ?? methods[0];

  const handleMethodKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index;

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % methods.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + methods.length) % methods.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = methods.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    setActiveMethodId(methods[nextIndex].id);
    event.currentTarget.parentElement
      ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
      [nextIndex]?.focus();
  };

  return (
    <div>
      <div className="overflow-x-auto border border-border bg-background/40">
        <div className="flex min-w-max" role="tablist" aria-label="Linux install methods">
          {methods.map((method, index) => {
            const isActive = method.id === activeMethod.id;

            return (
              <button
                key={method.id}
                type="button"
                role="tab"
                id={`server-linux-method-tab-${method.id}`}
                aria-selected={isActive}
                aria-controls={`server-linux-method-${method.id}`}
                onClick={() => setActiveMethodId(method.id)}
                onKeyDown={(event) => handleMethodKeyDown(event, index)}
                tabIndex={isActive ? 0 : -1}
                className={cn(
                  "flex min-h-12 items-center border-b-2 border-b-transparent px-5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted/30 hover:text-foreground",
                  isActive && "border-b-brand bg-brand/10 text-brand"
                )}
              >
                {method.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        id={`server-linux-method-${activeMethod.id}`}
        role="tabpanel"
        aria-labelledby={`server-linux-method-tab-${activeMethod.id}`}
        className="mt-6 min-w-0"
      >
        {activeMethod.id === 'binary' ? (
          <div>
            <ServerInstallCommandCard
              method="script"
              title="Install script"
              summary="Automated install script for Linux hosts. Selects the matching build and sets up the RustFS service."
              code={linuxInstallScript}
            />
            <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <ArtifactButton href={x86Musl.url} label="x86_64 MUSL" icon={<LinuxIcon className="size-4" />} />
              <ArtifactButton href={x86Gnu.url} label="x86_64 GNU" icon={<LinuxIcon className="size-4" />} />
              <ArtifactButton href={armMusl.url} label="ARM64 MUSL" icon={<LinuxIcon className="size-4" />} />
              <ArtifactButton href={armGnu.url} label="ARM64 GNU" icon={<LinuxIcon className="size-4" />} />
            </div>
          </div>
        ) : null}

        {activeMethod.id === 'rpm' ? (
          <div>
            <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
              <ServerPackageCard title="RPM x86_64" arch="x86_64 gnu rpm" asset={rpmX86} />
              <ServerPackageCard title="RPM aarch64" arch="aarch64 gnu rpm" asset={rpmArm64} />
            </div>
            <div className="mt-6 grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
              <ServerInstallCommandCard
                method="rpm"
                title="RPM x86_64"
                summary="Install the GNU RPM on RHEL, Rocky, AlmaLinux, Fedora, or compatible distributions."
                code={[
                  `curl -O ${rpmX86.url}`,
                  `sudo rpm -ivh ${rpmX86.filename}`,
                  'rustfs --version',
                ]}
              />
              <ServerInstallCommandCard
                method="rpm"
                title="RPM aarch64"
                summary="Use the aarch64 GNU RPM on 64-bit ARM hosts with glibc."
                code={[
                  `curl -O ${rpmArm64.url}`,
                  `sudo rpm -ivh ${rpmArm64.filename}`,
                  'rustfs --version',
                ]}
              />
            </div>
          </div>
        ) : null}

        {activeMethod.id === 'deb' ? (
          <div>
            <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
              <ServerPackageCard title="DEB amd64" arch="amd64 gnu deb" asset={debAmd64} />
              <ServerPackageCard title="DEB arm64" arch="arm64 gnu deb" asset={debArm64} />
            </div>
            <div className="mt-6 grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
              <ServerInstallCommandCard
                method="deb"
                title="DEB amd64"
                summary="Install the GNU DEB package on Debian, Ubuntu, and other Debian-based distributions."
                code={[
                  `curl -O ${debAmd64.url}`,
                  `sudo dpkg -i ${debAmd64.filename}`,
                  'rustfs --version',
                ]}
              />
              <ServerInstallCommandCard
                method="deb"
                title="DEB arm64"
                summary="Use the arm64 GNU DEB package on 64-bit ARM Debian or Ubuntu hosts."
                code={[
                  `curl -O ${debArm64.url}`,
                  `sudo dpkg -i ${debArm64.filename}`,
                  'rustfs --version',
                ]}
              />
            </div>
          </div>
        ) : null}

        <div className="mt-8">
          <Note type="info">
            Linux binaries and GNU DEB/RPM packages are served from dl.rustfs.com using filenames from the latest release.
          </Note>
        </div>
      </div>
    </div>
  );
}

function KubernetesInstallCommands() {
  const methods = [
    {
      id: 'helm-chart',
      label: 'Helm Chart',
      title: 'Helm Chart install',
      command: helmTrial,
    },
    {
      id: 'operator',
      label: 'Operator',
      title: 'Operator install',
      command: [
        'helm repo add operator https://operator.rustfs.com',
        'helm repo update',
        'helm install operator operator/rustfs-operator --namespace rustfs-system --create-namespace',
      ],
    },
  ];
  const [activeMethodId, setActiveMethodId] = useState(methods[0].id);
  const activeMethod = methods.find((method) => method.id === activeMethodId) ?? methods[0];

  return (
    <div>
      <div className="mb-3 flex border-b border-border" role="tablist" aria-label="Kubernetes install methods">
        {methods.map((method) => {
          const isActive = method.id === activeMethod.id;

          return (
            <button
              key={method.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveMethodId(method.id)}
              className={cn(
                "border-b-2 border-b-transparent px-4 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground",
                isActive && "border-b-brand text-brand"
              )}
            >
              {method.label}
            </button>
          );
        })}
      </div>
      <CodeBlock
        install={{ product: 'server', method: activeMethod.id === 'operator' ? 'operator' : 'helm' }}
        title={activeMethod.title}
        code={activeMethod.command}
        className="border-brand/60 shadow-[0_0_0_1px_rgba(39,112,246,0.18),0_18px_60px_rgba(39,112,246,0.12)]"
      />
    </div>
  );
}

function ServerInstallTabs({ release }: { release: GitHubRelease | null }) {
  const macArmUrl = release
    ? getDownloadUrlForPlatform(release, 'macos', 'aarch64')
    : null;
  const macX86Url = release
    ? getDownloadUrlForPlatform(release, 'macos', 'x86_64')
    : null;
  const fallbackUrl = release?.html_url ?? 'https://github.com/rustfs/rustfs/releases/latest';
  const paths: ServerInstallPath[] = [
    {
      id: 'linux',
      label: 'Linux binary',
      title: 'Install directly on a server',
      summary: 'Best when you want to run RustFS as a lightweight native service with direct control over drives and systemd.',
      bestFor: 'Production hosts, bare metal, VMs',
      Icon: LinuxIcon,
      commandTitle: 'Quick install',
      command: linuxInstallScript,
      chips: ['MUSL / GNU', 'DEB / RPM', 'x86_64 / ARM64', 'system service'],
    },
    {
      id: 'docker',
      label: 'Docker',
      title: 'Run a persistent container',
      summary: 'Use Docker for local development, S3 client testing, and a clean, disposable runtime.',
      bestFor: 'Local dev, demos, smoke tests',
      Icon: DockerIcon,
      commandTitle: 'Single-node container',
      command: dockerTrial,
      chips: ['9000 S3 API', '9001 Console', '/data volume'],
    },
    {
      id: 'compose',
      label: 'Compose',
      title: 'Run a repeatable lab stack',
      summary: 'Use Docker Compose when you want a version-controlled setup that teammates can reproduce consistently.',
      bestFor: 'Team labs, reproducible local stacks',
      Icon: LayersIcon,
      commandTitle: 'Compose stack',
      command: [
        'mkdir rustfs-compose && cd rustfs-compose',
        'curl -O https://rustfs.com/docker-compose.yml',
        'docker compose up -d',
      ],
      chips: ['compose.yml', 'named volume', 'fixed ports'],
    },
    {
      id: 'kubernetes',
      label: 'Kubernetes',
      title: 'Install with Helm',
      summary: 'Use Helm or the RustFS Operator for Kubernetes deployments, GitOps workflows, and repeatable cluster configuration.',
      bestFor: 'Kubernetes, GitOps, cluster rollout',
      Icon: KubernetesIcon,
      commandTitle: 'Helm install',
      command: helmTrial,
      chips: ['StatefulSet', 'PVC backed', 'Ingress ready'],
    },
    {
      id: 'workstation',
      label: 'macOS',
      title: 'Run locally on macOS',
      summary: 'Use native macOS binaries for local development, client testing, and demos.',
      bestFor: 'Client validation, isolated testing',
      Icon: MonitorIcon,
      commandTitle: 'macOS Homebrew',
      command: [
        'brew tap rustfs/homebrew-tap',
        'brew install rustfs',
        'rustfs --version',
      ],
      chips: ['macOS', 'Apple Silicon', 'Intel'],
      actions: [
        { href: macArmUrl ?? fallbackUrl, label: 'Apple Silicon', icon: <AppleIcon className="size-4" /> },
        { href: macX86Url ?? fallbackUrl, label: 'macOS Intel', icon: <AppleIcon className="size-4" /> },
      ],
    },
    {
      id: 'windows',
      label: 'Windows',
      title: 'Start with RustFS Launcher',
      summary: 'RustFS Launcher is a desktop app that bundles the RustFS server. Download the installer, choose a local data folder, and click Launch RustFS—no terminal or manual configuration required.',
      bestFor: 'Windows 10 and 11, 64-bit. Windows on ARM runs the same installer through emulation.',
      Icon: WindowsIcon,
      chips: ['Per-user install', 'System tray', 'In-app updates'],
    },
  ];
  const [activePathId, setActivePathId] = useState(paths[0].id);
  const activePath = paths.find((path) => path.id === activePathId) ?? paths[0];
  const ActiveIcon = activePath.Icon;

  const handlePathKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index;

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % paths.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + paths.length) % paths.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = paths.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    setActivePathId(paths[nextIndex].id);
    event.currentTarget.parentElement
      ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
      [nextIndex]?.focus();
  };

  return (
    <div className="overflow-hidden border border-border bg-card">
      <div className="overflow-x-auto border-b border-border bg-background/40">
        <div className="flex min-w-max" role="tablist" aria-label="Server install paths">
          {paths.map((path, index) => {
            const Icon = path.Icon;
            const isActive = path.id === activePath.id;

            return (
              <button
                key={path.id}
                type="button"
                role="tab"
                id={`install-path-tab-${path.id}`}
                aria-selected={isActive}
                aria-controls={`install-path-${path.id}`}
                onClick={() => setActivePathId(path.id)}
                onKeyDown={(event) => handlePathKeyDown(event, index)}
                tabIndex={isActive ? 0 : -1}
                className={cn(
                  "group flex min-h-14 items-center gap-2 border-b-2 border-b-transparent px-5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted/30 hover:text-foreground",
                  isActive && "border-b-brand bg-brand/10 text-brand"
                )}
              >
                <Icon className="size-4" />
                {path.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        id={`install-path-${activePath.id}`}
        role="tabpanel"
        aria-labelledby={`install-path-tab-${activePath.id}`}
        className="min-w-0"
      >
        <div className="grid gap-6 border-b border-border p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-start">
          <div>
            <div className="flex items-center gap-3">
              <span className="motion-icon-tile flex size-5 items-center justify-center text-brand">
                <ActiveIcon className="size-4" />
              </span>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-brand">{activePath.label}</p>
            </div>
            <h3 className="type-headline-md mt-6 text-foreground sm:type-headline-lg">{activePath.title}</h3>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">{activePath.summary}</p>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">{activePath.bestFor}</p>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-3 lg:max-w-72 lg:justify-end">
            {activePath.chips.map((chip) => (
              <span key={chip} className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {chip}
              </span>
            ))}
          </div>
        </div>

        <div className="grid gap-5 p-5 sm:p-6">
          {activePath.id === 'linux' ? (
            <LinuxServerInstall release={release} />
          ) : activePath.id === 'kubernetes' ? (
            <KubernetesInstallCommands />
          ) : activePath.id === 'windows' ? (
            <WindowsLauncherInstall />
          ) : activePath.command && activePath.commandTitle ? (
            <CodeBlock
              install={{ product: 'server', method: activePath.id === 'workstation' ? 'homebrew' : activePath.id }}
              title={activePath.commandTitle}
              code={activePath.command}
              className="border-brand/60 shadow-[0_0_0_1px_rgba(39,112,246,0.18),0_18px_60px_rgba(39,112,246,0.12)]"
            />
          ) : null}

          {activePath.actions ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {activePath.actions.map((action) => (
                <ArtifactButton
                  key={action.label}
                  href={action.href}
                  label={action.label}
                  icon={action.icon}
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function HelpPanel() {
  return (
    <section className="pb-20 sm:pb-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow="Need help?"
          title="Need a production deployment path?"
          description="Move from local validation to production with documentation, community help, or direct planning support."
        />

        <div className="grid gap-4 md:grid-cols-3">
          <a
            href="https://docs.rustfs.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="motion-card group flex min-h-72 flex-col border border-border bg-card p-6 transition-colors hover:bg-muted/30 sm:p-7"
          >
            <BookOpenIcon className="motion-icon-tile size-5 text-brand" />
            <h3 className="mt-6 text-xl font-semibold text-foreground">Read the docs</h3>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">Configuration, deployment, S3 clients, and operations guidance.</p>
            <ArrowUpRightIcon className="motion-arrow mt-auto size-5 text-brand" />
          </a>
          <a
            href="https://github.com/rustfs/rustfs/issues"
            target="_blank"
            rel="noopener noreferrer"
            className="motion-card group flex min-h-72 flex-col border border-border bg-card p-6 transition-colors hover:bg-muted/30 sm:p-7"
          >
            <MessageCircleIcon className="motion-icon-tile size-5 text-brand" />
            <h3 className="mt-6 text-xl font-semibold text-foreground">Report an issue</h3>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">Share compatibility feedback, installation friction, or operational questions.</p>
            <ArrowUpRightIcon className="motion-arrow mt-auto size-5 text-brand" />
          </a>
          <a
            href="https://discord.gg/NcKBCEJp6P"
            target="_blank"
            rel="noopener noreferrer"
            className="motion-card group flex min-h-72 flex-col border border-border bg-card p-6 transition-colors hover:bg-muted/30 sm:p-7"
          >
            <ServerIcon className="motion-icon-tile size-5 text-brand" />
            <h3 className="mt-6 text-xl font-semibold text-foreground">Join Discord</h3>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">Discuss installation, operations, and migration questions with the RustFS community.</p>
            <ArrowUpRightIcon className="motion-arrow mt-auto size-5 text-brand" />
          </a>
        </div>
      </div>
    </section>
  );
}

export default function DownloadPageClient() {
  return (
    <main className="relative z-10 min-h-[100dvh] text-foreground">
      <section className="pt-20 pb-12 sm:pt-28 sm:pb-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h1 className="w-full type-display-md sm:type-display-lg text-foreground">
              Download RustFS
            </h1>
            <p className="mt-5 w-full text-sm leading-7 text-muted-foreground">
              Choose a component below, then select the installation method that matches your environment.
            </p>
          </div>

          <div className="mt-14 grid gap-4 md:grid-cols-2">
            <ProductDownloadLink
              href="/download/server/"
              eyebrow="Data service"
              title="RustFS Server"
              description="Deploy the S3-compatible object storage server via binaries, containers, or Kubernetes."
              methods={['Linux', 'DEB / RPM', 'Docker', 'Compose', 'Kubernetes', 'macOS', 'Windows']}
              Icon={ServerIcon}
            />
            <ProductDownloadLink
              href="/download/cli/"
              eyebrow="Admin CLI"
              title="RustFS CLI Client (rc)"
              description="Use rc for bucket, object, cluster, identity, and operational workflows."
              methods={['Homebrew', 'Scoop', 'Linux', 'macOS', 'Windows', 'Docker', 'Source']}
              Icon={TerminalIcon}
            />
          </div>

          <p className="mt-8 text-center text-sm font-semibold text-muted-foreground">
            <a className="text-brand transition-colors hover:text-foreground" href="https://docs.rustfs.com/en/installation/container/docker">Docker quick start</a>{' · '}
            <a className="text-brand transition-colors hover:text-foreground" href="https://docs.rustfs.com/en/installation/cloud-native">Kubernetes setup</a>{' · '}
            <a className="text-brand transition-colors hover:text-foreground" href="https://docs.rustfs.com/en/reference/s3-compatibility">S3 compatibility matrix</a>{' · '}
            <a className="text-brand transition-colors hover:text-foreground" href="https://docs.rustfs.com/en/reference/minio-migration">MinIO migration requirements</a>{' · '}
            Need help?{' '}
            <Link href="/contact-us/" className="text-brand transition-colors hover:text-foreground">
              Talk to our team →
            </Link>
          </p>
        </div>
      </section>

      <HelpPanel />
    </main>
  );
}

export function ServerDownloadPage({ release }: ServerDownloadPageProps) {
  const releaseUrl = release?.html_url ?? 'https://github.com/rustfs/rustfs/releases/latest';

  return (
    <main className="relative z-10 min-h-[100dvh] text-foreground">
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Link
            href="/download"
            className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeftIcon className="size-4" />
            All downloads
          </Link>

          <div className="mx-auto mt-10 max-w-4xl text-center">
            <h1 className="type-display-md sm:type-display-lg text-foreground">
              RustFS Server
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-lg font-semibold leading-8 text-foreground sm:text-xl">
              Start small, then keep the same operating model.
            </p>
          </div>

          <div className="mt-12">
            <ReleasePanel release={release} />
          </div>
        </div>
      </section>

      <section className="pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ServerInstallTabs release={release} />

          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-foreground">Need a specific release artifact?</p>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">Browse GitHub Releases for previous versions, checksums, and platform packages.</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild variant="outline" size="lg" className="h-11 px-4 text-sm font-semibold">
                <a href={releaseUrl} target="_blank" rel="noopener noreferrer">
                  Release page
                  <ArrowUpRightIcon data-icon="inline-end" className="size-4" />
                </a>
              </Button>
              <Button asChild variant="outline" size="lg" className="h-11 px-4 text-sm font-semibold">
                <a href={docs_url('/en/installation')} target="_blank" rel="noopener noreferrer">
                  Documentation
                  <BookOpenIcon data-icon="inline-end" className="size-4" />
                </a>
              </Button>
            </div>
          </div>

          <aside className="mt-8 border border-border bg-muted/30 p-5 sm:p-6" aria-labelledby="server-install-notes">
            <h2 id="server-install-notes" className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-brand">
              Notes
            </h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-7 text-muted-foreground">
              <li>
                Change <code className="text-foreground">RUSTFS_ACCESS_KEY</code> and{' '}
                <code className="text-foreground">RUSTFS_SECRET_KEY</code> immediately—do not keep the default{' '}
                <code className="text-foreground">rustfsadmin</code> credentials. On Windows, update these credentials in RustFS Launcher after starting the server.
              </li>
              <li>
                For step-by-step instructions, see the{' '}
                <a
                  href={docs_url('/en/installation')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-brand hover:text-foreground"
                >
                  Installation Documentation
                </a>
                .
              </li>
              <li>
                Match the package to your CPU architecture and compare its SHA-256 digest with the published checksum for that release when available.
              </li>
              <li>
                Check that <code>GET /health/ready</code> returns HTTP 200 on the S3 endpoint. In the{" "}
                <a className="font-semibold text-brand hover:text-foreground" href="https://docs.rustfs.com/en/administration/console">Console</a>, upload a test object, download it and compare its contents.
              </li>
            </ul>
          </aside>
        </div>
      </section>

      <InstallationTopology />
    </main>
  );
}
