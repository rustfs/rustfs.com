import { localizedAlternates } from "@/lib/localized-routes";
import { SITE_CONFIG } from '@/app.config';
import DownloadPageClient from './components/download-page-client';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: localizedAlternates("download/"),
  title: "Download & Install RustFS | Cross-Platform & Cloud-Native Deployment",
  description: 'Download RustFS Server and the rc CLI. Install on Linux, macOS, Windows, and NixOS using prebuilt binaries, Docker images, or Kubernetes.',
  keywords: 'download RustFS, install RustFS, RustFS binary, RustFS Docker, RustFS Kubernetes, RustFS CLI, RustFS command line, NixOS object storage, S3 server download, macOS, Linux, Windows, nixos',
  openGraph: {
    title: "Download & Install RustFS | Cross-Platform & Cloud-Native Deployment",
    description: 'Download RustFS Server and the rc CLI. Install on Linux, macOS, Windows, and NixOS using prebuilt binaries, Docker images, or Kubernetes.',
    type: "website",
    locale: 'en_US',
    url: `${SITE_CONFIG.primaryDomain}/download/`,
    images: [
      {
        url: `${SITE_CONFIG.primaryDomain}${SITE_CONFIG.ogImagePath}`,
        width: 1200,
        height: 630,
        alt: "RustFS — High-Performance S3 Object Storage",
      },
    ],
  },
};

export default function DownloadPage() {
  return <DownloadPageClient />;
}
