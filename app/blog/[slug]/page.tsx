import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SITE_CONFIG } from "@/app.config";
import { tagHref } from "@/lib/blog-tags";
import { getBlogPost, getBlogPosts, type BlogPostMeta } from "@/lib/mdx-blog";

const HISTORICAL_MINIO_MIGRATION_SLUG = "binary-replacement-a-simple-way-to-migrate-from-minio-to-rustfs";
const EVERGREEN_MINIO_MIGRATION_PATH = "/blog/migrating-from-minio-to-rustfs-a-technical-guide/";
const DEFAULT_OG_IMAGE_URL = `${SITE_CONFIG.primaryDomain}${SITE_CONFIG.ogImagePath}`;

function resolveSeoImage(image?: string): string {
  if (!image || image.trim().endsWith(".svg") || !shouldShowImage(image)) {
    return DEFAULT_OG_IMAGE_URL;
  }
  if (/^https?:\/\//i.test(image)) {
    return image;
  }
  return `${SITE_CONFIG.primaryDomain}${image.startsWith("/") ? image : `/${image}`}`;
}

type BlogPostPageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export async function generateStaticParams() {
  const posts = await getBlogPosts();

  return posts.map((post) => ({
    slug: post.slug,
  }));
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPost(slug);

  if (!post) {
    return {};
  }

  const url = `${SITE_CONFIG.primaryDomain}/blog/${post.slug}/`;
  const seoImage = resolveSeoImage(post.image);

  return {
    title: post.title.length > 55 ? post.title : `${post.title} | RustFS Blog`,
    description: post.description,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: post.title,
      description: post.description,
      type: "article",
      url,
      publishedTime: post.date,
      modifiedTime: post.updated,
      tags: post.tags,
      images: [{ url: seoImage, alt: post.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.description,
      images: [seoImage],
    },
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const [post, allPosts] = await Promise.all([getBlogPost(slug), getBlogPosts()]);

  if (!post) {
    notFound();
  }

  const relatedPosts = allPosts.filter((item) => item.slug !== post.slug).slice(0, 3);

  return (
    <main className="relative flex-1">
      <article className="border-b border-border text-foreground">
        <header className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="pt-8">
            <Link
              href="/blog/"
              className="inline-flex text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground"
            >
              ← All posts
            </Link>

            <div className="mt-8 max-w-5xl">
              <h1 className="type-display-md sm:type-display-lg text-foreground">
                {post.title}
              </h1>
              {post.slug === HISTORICAL_MINIO_MIGRATION_SLUG ? <HistoricalMigrationBanner /> : null}
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                <span>{post.author ?? "RustFS"}</span>
                <time dateTime={post.date}>{formatLongDate(post.date)}</time>
                {post.updated && <time dateTime={post.updated}>Updated {post.updated}</time>}
                <span>{post.readingMinutes} min read</span>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {post.tags.map((tag) => (
                  <Link
                    key={tag}
                    href={tagHref(tag)}
                    className="border border-border bg-card px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground hover:underline"
                  >
                    {tag}
                  </Link>
                ))}
              </div>
            </div>

            {shouldShowImage(post.image) ? (
              <div className="mt-12 overflow-hidden border border-border bg-card">
                <img
                  src={post.image}
                  alt={post.title}
                  className={
                    post.slug === "rustfs-s3-over-rdma"
                      ? "aspect-[1200/630] w-full object-contain"
                      : "aspect-[16/7] w-full object-cover"
                  }
                  loading="lazy"
                />
              </div>
            ) : null}
          </div>
        </header>

        <div className="border-t border-border">
          <div
            className={[
              "mx-auto grid max-w-7xl gap-12 px-4 py-12 sm:px-6 lg:px-8",
              relatedPosts.length ? "lg:grid-cols-[minmax(0,48rem)_1fr]" : "",
            ].join(" ")}
          >
            <div className="min-w-0 px-0 py-2 sm:px-2 lg:px-0">
              <div
                className={[
                  "prose prose-neutral dark:prose-invert mx-auto max-w-3xl",
                  "prose-headings:scroll-mt-24 prose-headings:font-semibold prose-headings:tracking-tight",
                  "prose-h2:border-t prose-h2:border-border prose-h2:pt-8",
                  "prose-a:text-brand prose-a:no-underline prose-a:hover:underline",
                  "prose-strong:text-foreground",
                  "prose-code:break-words prose-code:text-foreground",
                  "prose-code:before:content-none prose-code:after:content-none",
                  "prose-pre:rounded-none prose-pre:border prose-pre:border-border prose-pre:bg-muted/30",
                  "[&_pre_code]:border-0 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:shadow-none",
                  "[&_pre_code]:before:content-none [&_pre_code]:after:content-none",
                  "prose-blockquote:border-l-2 prose-blockquote:border-brand prose-blockquote:bg-transparent prose-blockquote:not-italic",
                  "prose-img:border prose-img:border-border prose-img:bg-transparent",
                  "prose-hr:border-border",
                ].join(" ")}
              >
                {post.content}
              </div>
            </div>

            {relatedPosts.length ? (
              <aside className="lg:sticky lg:top-8 lg:self-start">
                <div className="border-y border-border">
                  <div className="border-b border-border px-5 py-4 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                    Related posts
                  </div>
                  {relatedPosts.map((item) => (
                    <RelatedPost key={item.slug} post={item} />
                  ))}
                </div>
              </aside>
            ) : null}
          </div>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@graph": [
                  {
                    "@type": "BlogPosting",
                    headline: post.title,
                    description: post.description,
                    image: resolveSeoImage(post.image),
                    datePublished: post.date,
                    dateModified: post.updated ?? post.date,
                    author: post.author
                      ? { "@type": "Person", name: post.author }
                      : { "@type": "Organization", name: "RustFS", url: SITE_CONFIG.primaryDomain + "/about/" },
                    publisher: {
                      "@type": "Organization",
                      name: "RustFS",
                      logo: {
                        "@type": "ImageObject",
                        url: `${SITE_CONFIG.primaryDomain}${SITE_CONFIG.logoPath}`
                      }
                    },
                    mainEntityOfPage: {
                      "@type": "WebPage",
                      "@id": `${SITE_CONFIG.primaryDomain}/blog/${post.slug}/`
                    }
                  },
                  {
                    "@type": "BreadcrumbList",
                    itemListElement: [
                      {
                        "@type": "ListItem",
                        position: 1,
                        name: "Home",
                        item: `${SITE_CONFIG.primaryDomain}/`
                      },
                      {
                        "@type": "ListItem",
                        position: 2,
                        name: "Blog",
                        item: `${SITE_CONFIG.primaryDomain}/blog/`
                      },
                      {
                        "@type": "ListItem",
                        position: 3,
                        name: post.title,
                        item: `${SITE_CONFIG.primaryDomain}/blog/${post.slug}/`
                      }
                    ]
                  }
                ]
              })
            }}
          />
        </div>
      </article>
    </main>
  );
}

function HistoricalMigrationBanner() {
  return (
    <aside
      className="mt-6 border border-border bg-card px-5 py-4 text-sm leading-7 text-foreground"
      role="note"
    >
      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brand">
        Historical example · RustFS 1.0.0-alpha.89
      </p>
      <p className="mt-2">
        This post records an in-place binary replacement demonstrated with RustFS 1.0.0-alpha.89. It is not the current recommended migration path.
      </p>
      <p className="mt-2">
        <Link
          href={EVERGREEN_MINIO_MIGRATION_PATH}
          className="font-medium text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand"
        >
          Read the S3 copy and verification guide
        </Link>{" "}
        for a separate 1.0 deployment. Back up your data, stop writes, copy objects over S3, verify integrity, and retain the source for rollback.
      </p>
    </aside>
  );
}

function RelatedPost({ post }: { post: BlogPostMeta }) {
  return (
    <Link
      href={`/blog/${post.slug}`}
      className="group block border-b border-border px-5 py-5 last:border-b-0 hover:bg-muted/35"
    >
      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        {formatShortDate(post.date)}
      </p>
      <h2 className="mt-3 line-clamp-3 text-base font-semibold leading-tight text-foreground">
        {post.title}
      </h2>
      <span className="mt-4 inline-flex items-center text-sm font-semibold text-brand">
        Read
        <span className="motion-arrow ml-2 inline-block" aria-hidden="true">
          ↗
        </span>
      </span>
    </Link>
  );
}

function shouldShowImage(image?: string) {
  return Boolean(image);
}

function formatLongDate(date: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date));
}

function formatShortDate(date: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date));
}
