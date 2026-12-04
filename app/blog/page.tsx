import type { Metadata } from "next";

import { SITE_CONFIG } from "@/app.config";
import BlogIndex from "./blog-index";

export const metadata: Metadata = {
  title: "RustFS Blog | Engineering posts for object storage",
  description:
    "RustFS engineering posts, product updates, and practical guides for S3-compatible object storage, AI infrastructure, and cloud-native deployments.",
  alternates: { canonical: `${SITE_CONFIG.primaryDomain}/blog/` },
  openGraph: {
    title: "RustFS Blog",
    description: "Engineering posts, product updates, and practical guides for RustFS object storage.",
    type: "website",
    url: `${SITE_CONFIG.primaryDomain}/blog/`,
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

export default function BlogPage() {
  return <BlogIndex />;
}
