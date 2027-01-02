const NEW_ORIGIN = "https://rustfs.com";
const BLOG_HOME = `${NEW_ORIGIN}/blog/`;
const LEGACY_HOSTNAMES = new Set(["blog.rustfs.com", "rustfs.dev", "www.rustfs.dev"]);
const MIGRATED_ARTICLE_SLUGS = new Set([
  "a-safe-harbor-for-the-future-rustfss-unwavering-commitment-to-open-source",
  "announcing-rustfs-beta-the-high-performance-s3-compatible-open-source-storage-for-the-ai-era",
  "big-news-rustfs-joins-the-nvidia-inception-program",
  "big-news-rustfs-joins-the-runa-capital-ross-index-for-q4-2025",
  "binary-replacement-a-simple-way-to-migrate-from-minio-to-rustfs",
  "how-to-harden-your-rustfs-security-with-cloudflare-tunnel",
  "laravel-sail-integration-with-rustfs",
  "migrating-from-minio-to-rustfs-a-technical-guide",
  "patch-release-rustfs-1-0-0-alpha-79-released",
  "rustfs-1-0-0-beta-10-released-a-milestone-leap-forward-in-distributed-storage-performance",
  "rustfs-brings-native-support-for-s3-tables-upgrading-object-storage-to-ai-native-storage",
  "rustfs-helm-chart-is-available-on-artifacthub",
  "rustfs-x-distribution-registry-the-ssot-approach-to-building-a-private-image-registry"
]);
const MISSING_ARTICLE_SLUGS = new Set([
  "automq-rustfs-building-a-new-generation-of-low-cost-high-performance-diskless-kafka-based-object-storage",
  "hello-world-rustfs-and-our-journey-to-democratize-storage"
]);
const MEDIA_RULES = [
  {
    pattern: /^\/wp-content\/uploads\/2025\/11\/cropped-android-chrome-512x512-1-(?:180x180|192x192|270x270)\.png$/i,
    destination: "/apple-touch-icon.png"
  },
  {
    pattern: /^\/wp-content\/uploads\/2025\/11\/cropped-android-chrome-512x512-1-32x32\.png$/i,
    destination: "/favicon-32x32.png"
  },
  {
    pattern: /^\/wp-content\/uploads\/2025\/11\/ChatGPT-Image-2025年11月29日-21_10_52(?:-[0-9]+x[0-9]+)?\.png$/i,
    destination: "/images/blog/rustfs-helm-chart-is-available-on-artifacthub/chatgpt-image-2025-11-29-21_10_52.png"
  },
  {
    pattern: /^\/wp-content\/uploads\/2025\/11\/截屏2025-11-29-20\.33\.17(?:-[0-9]+x[0-9]+)?\.png$/i,
    destination: "/images/blog/rustfs-helm-chart-is-available-on-artifacthub/2025-11-29-20.33.17-1024x354.png"
  },
  {
    pattern: /^\/wp-content\/uploads\/2025\/12\/Gemini_Generated_Image_yo4l6ryo4l6ryo4l(?:-[0-9]+x[0-9]+)?\.png$/i,
    destination: "/images/blog/rustfs-x-distribution-registry-the-ssot-approach-to-building-a-private-image-registry/gemini_generated_image_yo4l6ryo4l6ryo4l.png"
  },
  {
    pattern: /^\/wp-content\/uploads\/2025\/12\/xsa(?:-[0-9]+x[0-9]+|-scaled)?\.png$/i,
    destination: "/images/blog/rustfs-x-distribution-registry-the-ssot-approach-to-building-a-private-image-registry/xsa-1024x192.png"
  },
  {
    pattern: /^\/wp-content\/uploads\/2025\/12\/RustFS-larvel(?:-[0-9]+x[0-9]+|-scaled)?\.jpg$/i,
    destination: "/images/blog/laravel-sail-integration-with-rustfs/rustfs-larvel-scaled.jpg"
  },
  {
    pattern: /^\/wp-content\/uploads\/2025\/12\/minio-to-rustfs(?:-[0-9]+x[0-9]+|-scaled)?\.png$/i,
    destination: "/images/blog/migrating-from-minio-to-rustfs-a-technical-guide/s3-to-rustfs.png"
  },
  {
    pattern: /^\/wp-content\/uploads\/2026\/01\/3c85a77087021f3d6e9ae28c24a455eb(?:-[0-9]+x[0-9]+|-scaled)?\.jpg$/i,
    destination: "/images/blog/big-news-rustfs-joins-the-runa-capital-ross-index-for-q4-2025/3c85a77087021f3d6e9ae28c24a455eb-1024x576.jpg"
  },
  {
    pattern: /^\/wp-content\/uploads\/2026\/01\/ross(?:-[0-9]+x[0-9]+|-scaled)?\.png$/i,
    destination: "/images/blog/big-news-rustfs-joins-the-runa-capital-ross-index-for-q4-2025/ross-scaled.png"
  },
  {
    pattern: /^\/wp-content\/uploads\/2026\/01\/alpha\.79(?:-[0-9]+x[0-9]+|-scaled)?\.png$/i,
    destination: "/images/blog/patch-release-rustfs-1-0-0-alpha-79-released/alpha.79.png"
  },
  {
    pattern: /^\/wp-content\/uploads\/2026\/01\/image-1(?:-[0-9]+x[0-9]+|-scaled)?\.png$/i,
    destination: "/images/blog/how-to-harden-your-rustfs-security-with-cloudflare-tunnel/image-1-1024x411.png"
  },
  {
    pattern: /^\/wp-content\/uploads\/2026\/01\/image-2(?:-[0-9]+x[0-9]+|-scaled)?\.png$/i,
    destination: "/images/blog/how-to-harden-your-rustfs-security-with-cloudflare-tunnel/image-2-1024x550.png"
  },
  {
    pattern: /^\/wp-content\/uploads\/2026\/01\/image(?:-[0-9]+x[0-9]+|-scaled)?\.png$/i,
    destination: "/images/blog/how-to-harden-your-rustfs-security-with-cloudflare-tunnel/image-1024x205.png"
  },
  {
    pattern: /^\/wp-content\/uploads\/2026\/01\/rustfs-with-cloudflare-2(?:-[0-9]+x[0-9]+|-scaled)?\.png$/i,
    destination: "/images/blog/how-to-harden-your-rustfs-security-with-cloudflare-tunnel/rustfs-with-cloudflare-2-1024x519.png"
  },
  {
    pattern: /^\/wp-content\/uploads\/2026\/02\/forever(?:-[0-9]+x[0-9]+|-scaled)?\.png$/i,
    destination: "/images/blog/a-safe-harbor-for-the-future-rustfss-unwavering-commitment-to-open-source/forever.png"
  },
  {
    pattern: /^\/wp-content\/uploads\/2026\/03\/minio-blog(?:-[0-9]+x[0-9]+|-scaled)?\.png$/i,
    destination: "/images/blog/binary-replacement-a-simple-way-to-migrate-from-minio-to-rustfs/s3-2-rustfs-migration.png"
  },
  {
    pattern: /^\/wp-content\/uploads\/2026\/04\/Gemini_Generated_Image_opotwvopotwvopot(?:-[0-9]+x[0-9]+)?\.png$/i,
    destination: "/images/blog/announcing-rustfs-beta-the-high-performance-s3-compatible-open-source-storage-for-the-ai-era/gemini_generated_image_opotwvopotwvopot.png"
  },
  {
    pattern: /^\/wp-content\/uploads\/2026\/04\/image-1(?:-[0-9]+x[0-9]+|-scaled)?\.png$/i,
    destination: "/images/blog/announcing-rustfs-beta-the-high-performance-s3-compatible-open-source-storage-for-the-ai-era/image-1-1024x662.png"
  },
  {
    pattern: /^\/wp-content\/uploads\/2026\/04\/rustfs-joins-nvidia-inception-program(?:-[0-9]+x[0-9]+|-scaled)?\.png$/i,
    destination: "/images/blog/big-news-rustfs-joins-the-nvidia-inception-program/rustfs-joins-nvidia-inception-program.png"
  },
  {
    pattern: /^\/wp-content\/uploads\/2026\/04\/rustfs-key-data-summary-1(?:-[0-9]+x[0-9]+|-scaled)?\.png$/i,
    destination: "/images/blog/big-news-rustfs-joins-the-nvidia-inception-program/rustfs-key-data-summary-1-1024x572.png"
  },
  {
    pattern: /^\/wp-content\/uploads\/2026\/06\/rustfs-s3-table-wordpress(?:-[0-9]+x[0-9]+|-scaled)?\.jpg$/i,
    destination: "/images/blog/rustfs-brings-native-support-for-s3-tables-upgrading-object-storage-to-ai-native-storage/cover.jpg"
  },
  {
    pattern: /^\/wp-content\/uploads\/2026\/07\/rustfs-1\.0\.0-beta\.10-new(?:-[0-9]+x[0-9]+|-scaled)?\.png$/i,
    destination: "/images/blog/rustfs-1-0-0-beta-10-released-a-milestone-leap-forward-in-distributed-storage-performance/cover.png"
  }
];
// This worker is deployed separately and also serves two older .dev domains.
// Only the former WordPress hostname uses the new archive aliases.
export const publishedRoutes = new Set([
  "a-safe-harbor-for-the-future-rustfss-unwavering-commitment-to-open-source",
  "announcing-rustfs-1-0-0-ga",
  "announcing-rustfs-beta-the-high-performance-s3-compatible-open-source-storage-for-the-ai-era",
  "big-news-rustfs-joins-the-nvidia-inception-program",
  "big-news-rustfs-joins-the-runa-capital-ross-index-for-q4-2025",
  "binary-replacement-a-simple-way-to-migrate-from-minio-to-rustfs",
  "cut-over-object-storage-reads-with-feature-flags",
  "deploy-and-scale-object-storage-on-kubernetes-with-the-rustfs-operator",
  "gitlab-rustfs-integration",
  "how-to-harden-your-rustfs-security-with-cloudflare-tunnel",
  "install-rustfs-with-rpm-and-deb-packages",
  "integration",
  "laravel-sail-integration-with-rustfs",
  "migrating-from-minio-to-rustfs-a-technical-guide",
  "nawat-ai-training-storage-with-rustfs",
  "on-demand-migration-from-external-object-storage",
  "page/2",
  "page/3",
  "page/4",
  "page/5",
  "patch-release-rustfs-1-0-0-alpha-79-released",
  "pool-expansion-cold-and-hot-expansion",
  "rustfs-1-0-0-beta-10-released-a-milestone-leap-forward-in-distributed-storage-performance",
  "rustfs-1-0-4-security-patch-emudhra-emsign-certificate-trust",
  "rustfs-brings-native-support-for-s3-tables-upgrading-object-storage-to-ai-native-storage",
  "rustfs-helm-chart-is-available-on-artifacthub",
  "rustfs-s3-over-rdma",
  "rustfs-s3-tables-iceberg-rest-catalog-quickstart",
  "rustfs-x-distribution-registry-the-ssot-approach-to-building-a-private-image-registry",
  "tag/ai",
  "tag/ai-infrastructure",
  "tag/announcements",
  "tag/apache-iceberg",
  "tag/artifacthub",
  "tag/backup",
  "tag/best-practices",
  "tag/cloud-native",
  "tag/distributed-storage",
  "tag/distribution-registry",
  "tag/general-usage",
  "tag/helm",
  "tag/installation",
  "tag/kubernetes",
  "tag/laravel",
  "tag/laravel-sail",
  "tag/linux",
  "tag/nvidia",
  "tag/object-storage",
  "tag/operator",
  "tag/performance",
  "tag/pool-expansion",
  "tag/rdma",
  "tag/release",
  "tag/rust",
  "tag/rustfs",
  "tag/s3",
  "tag/s3-over-rdma",
  "tag/s3-table",
  "tag/s3-tables",
  "tag/scaling",
  "tag/security",
  "tag/tls",
  "tag/tutorial",
  "tag/use-case",
  "tag/veeam",
  "two-ways-to-migrate-from-minio-to-rustfs",
  "veeam-backup-replication-with-rustfs"
]);

function archiveDestination(pathname) {
  const relative = pathname.replace(/^\/(?:blog(?:\/|$))?/, "")
    .replace(/(?:^|\/)index\.html$/, "").replace(/\/$/, "");
  if (relative === "docs") return "https://docs.rustfs.com/en";
  if (!relative || relative === "page/1") return BLOG_HOME;
  let route = relative.replace(/^(?:tags|topics)\//, "tag/");
  if (route === "tag/integration" || route === "tag/integrations") route = "integration";
  if (route === "announcing-rustfs-1.0.0-ga") route = "announcing-rustfs-1-0-0-ga";
  return publishedRoutes.has(route) ? `${BLOG_HOME}${route}/` : null;
}

function redirect(destination, status, search = "") {
  return new Response(null, {
    status,
    headers: {
      "Cache-Control": status === 301 ? "public, max-age=3600" : "public, max-age=300",
      Location: `${destination}${search}`
    }
  });
}
function gone() {
  return new Response("Gone", {
    status: 410,
    headers: {
      "Cache-Control": "public, max-age=3600",
      "Content-Type": "text/plain; charset=utf-8"
    }
  });
}
function safelyDecodePathname(pathname) {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}
function findMediaDestination(pathname) {
  return MEDIA_RULES.find(({ pattern }) => pattern.test(pathname))?.destination;
}
function singleSegmentSlug(pathname) {
  const match = pathname.match(/^\/([a-z0-9-]+)\/?$/);
  return match?.[1];
}
export function handleRequest(request) {
  const url = new URL(request.url);
  if (!LEGACY_HOSTNAMES.has(url.hostname)) {
    return new Response("Not Found", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8"
      }
    });
  }
  const pathname = safelyDecodePathname(url.pathname);
  if (pathname === "/") {
    return redirect(BLOG_HOME, 301, url.search);
  }
  if (url.hostname === "blog.rustfs.com") {
    const destination = archiveDestination(pathname);
    if (destination) return redirect(destination, 301, url.search);
  }
  const slug = singleSegmentSlug(pathname);
  if (slug !== void 0 && MIGRATED_ARTICLE_SLUGS.has(slug)) {
    return redirect(`${BLOG_HOME}${slug}/`, 301, url.search);
  }
  if (slug !== void 0 && MISSING_ARTICLE_SLUGS.has(slug)) {
    return redirect(BLOG_HOME, 301, url.search);
  }
  if (/^\/docs\/?$/.test(pathname)) {
    return redirect(`${NEW_ORIGIN}/docs/`, 301, url.search);
  }
  if (/^\/contacts\/?$/.test(pathname)) {
    return redirect(`${NEW_ORIGIN}/contact-us/`, 301, url.search);
  }
  if (/^\/about\/?$/.test(pathname)) {
    return redirect(`${NEW_ORIGIN}/about/`, 301, url.search);
  }
  if (pathname === "/robots.txt") {
    return redirect(`${NEW_ORIGIN}/robots.txt`, 301);
  }
  if (/^\/(?:wp-sitemap(?:-[a-z0-9-]+)?\.xml|sitemap_index\.xml)$/i.test(pathname)) {
    return redirect(`${NEW_ORIGIN}/sitemap.xml`, 301);
  }
  if (pathname.startsWith("/wp-content/uploads/")) {
    const mediaDestination = findMediaDestination(pathname);
    return mediaDestination === void 0 ? gone() : redirect(`${NEW_ORIGIN}${mediaDestination}`, 301);
  }
  if (/^\/(?:topics|tags|author)(?:\/|$)/.test(pathname) || /^\/20[0-9][0-9](?:\/[0-9][0-9])?(?:\/|$)/.test(pathname) || /^\/(?:page\/[0-9]+|feed|comments\/feed)(?:\/|$)/.test(pathname) || /^\/(?:sample-page|sample-page-2|categories)\/?$/.test(pathname)) {
    return redirect(BLOG_HOME, 301);
  }
  if (/^\/(?:wp-admin|wp-login\.php|wp-json|xmlrpc\.php|wp-cron\.php|wp-comments-post\.php|wp-includes|wp-content\/(?:plugins|themes|cache|languages))(?:\/|$)/.test(
    pathname
  )) {
    return gone();
  }
  return redirect(BLOG_HOME, 301);
}

const blogRedirect = { fetch: handleRequest };
export default blogRedirect;
