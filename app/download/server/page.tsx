import { ServerDownloadPage } from '../components/download-page-client';
import { getLatestRelease } from '@/lib/github';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: { canonical: "download/server/" },
  title: 'Download RustFS Server | Linux, Docker & Kubernetes',
  description: 'Install RustFS Server on Linux, Docker, Docker Compose, Kubernetes, macOS, or Windows (via RustFS Launcher).',
};

export default async function DownloadServerPage() {
  const release = await getLatestRelease();

  return <ServerDownloadPage release={release} />;
}
