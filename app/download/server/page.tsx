import { pageSharing } from "@/lib/page-sharing";
import { ServerDownloadPage } from '../components/download-page-client';
import { getLatestRelease } from '@/lib/github';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  ...pageSharing("/download/server/"),
  title: 'RustFS Server Downloads | Linux, macOS, Docker & Kubernetes',
  description: 'Choose a RustFS Server release and CPU architecture. Check package integrity, start with Docker or Kubernetes, and verify readiness and S3 access.',
};

export default async function DownloadServerPage() {
  const release = await getLatestRelease();

  return <ServerDownloadPage release={release} />;
}
