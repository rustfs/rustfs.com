import { localizedAlternates } from "@/lib/localized-routes";
import RcDownloadSection from '../components/rc-download-section';
import { getLatestCliRelease } from '@/lib/github';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: localizedAlternates("download/cli/"),
  title: 'Download RustFS CLI Client (rc) | Multi-Platform Install',
  description: 'Install the RustFS rc CLI using a package manager, prebuilt binary, Docker image, or source build.',
};

export default async function DownloadCliPage() {
  const cliRelease = await getLatestCliRelease();

  return <RcDownloadSection cliRelease={cliRelease} />;
}
