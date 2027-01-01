import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SITE_CONFIG } from "@/app.config";
import { archivePageCount, archivePath, LEAD_POSTS } from "@/lib/blog-pagination";
import { getBlogPosts } from "@/lib/mdx-blog";
import BlogArchive from "../../blog-archive";

type Props = { params: Promise<{ page: string }> };
export const dynamicParams = false;

export async function generateStaticParams() {
  const count = archivePageCount((await getBlogPosts()).length);
  return Array.from({ length: count - 1 }, (_, i) => ({ page: String(i + 2) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page } = await params;
  const url = SITE_CONFIG.primaryDomain + archivePath(Number(page));
  const title = `RustFS Blog, Page ${page} | Object Storage Engineering`;
  const description = `Browse page ${page} of RustFS deployment guides, release notes and S3 storage engineering articles.`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website", images: [SITE_CONFIG.ogImagePath] },
    twitter: { title, description, card: "summary_large_image", images: [SITE_CONFIG.ogImagePath] },
  };
}

export default async function ArchivePage({ params }: Props) {
  const page = Number((await params).page);
  const posts = await getBlogPosts();
  if (!Number.isInteger(page) || page < 2 || page > archivePageCount(posts.length)) notFound();

  return (
    <main className="relative flex-1">
      <h1 className="sr-only">RustFS Blog, page {page}</h1>
      <BlogArchive page={page} posts={posts.slice(LEAD_POSTS)} title={`Blog archive, page ${page}`} />
    </main>
  );
}
